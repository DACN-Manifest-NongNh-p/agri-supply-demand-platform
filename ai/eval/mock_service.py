"""Tiny in-process mock of the AI service for smoke-testing eval/run.py without Elasticsearch.

Reads docs/policy/*.md, splits by H3, and answers /search by BM25 over the headings + text.
The chunk id and doc_id mirror what the real indexer produces (so retrieval_match in run.py
can score against it). /chat is not implemented here (run without --with-answer).

Run with:
    python -m eval.mock_service
"""
from __future__ import annotations

import re
from pathlib import Path
from collections import Counter
from fastapi import FastAPI, HTTPException, Query
import uvicorn

REPO = Path(__file__).resolve().parents[2]
DOCS = REPO / "docs" / "policy"

app = FastAPI(title="Mock AI service")

# --- index built once at startup ---

def slug(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    import unicodedata
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60] or "intro"

FRONTMATTER = re.compile(r"---\n(.*?)\n---\n", re.S)
HEADING = re.compile(r"^(#{1,3})\s+(.*)")

# Vietnamese stopwords to down-weight (very small set; just enough to make BM25 discriminating).
STOP = {"của", "và", "là", "có", "cho", "trên", "trong", "một", "những", "các", "được", "với", "không", "này", "khi", "đến", "từ", "để"}

def tokenize(text: str) -> list[str]:
    text = text.lower()
    # split on anything that isn't a letter/digit (Vietnamese keeps diacritics, ascii folding optional)
    return [t for t in re.split(r"[^a-z0-9áàảãạâấầẩẫậăắằẳẵặéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụướừửữựýỳỷỹỵđ]+", text) if t and t not in STOP]


def build_index() -> list[dict]:
    chunks: list[dict] = []
    for path in sorted(DOCS.rglob("*.md")):
        if path.name == "README.md" or any(part.startswith("_") for part in path.relative_to(DOCS).parts):
            continue
        text = path.read_text(encoding="utf-8")
        m = FRONTMATTER.match(text)
        if not m:
            continue
        # Tiny YAML parser: only need `id`, `title`, `audience`.
        meta = {}
        for line in m.group(1).splitlines():
            if ":" in line and not line.lstrip().startswith("#"):
                k, _, v = line.partition(":")
                meta[k.strip()] = v.strip()
        doc_id = meta.get("id", path.stem)
        audience = [a.strip() for a in meta.get("audience", "").strip("[]").split(",") if a.strip()]
        title = meta.get("title", path.stem)
        body = text[m.end():]

        title_h1, section, heading = "", "", ""
        buffer: list[str] = []
        def flush():
            chunk_text = "\n".join(buffer).strip()
            if chunk_text:
                head = " > ".join(p for p in (title_h1, section, heading) if p)
                chunks.append({
                    "id": f"{doc_id}#{slug(section)}/{slug(heading)}",
                    "doc_id": doc_id,
                    "title": title_h1 or title,
                    "section": section,
                    "heading": heading,
                    "heading_path": head,
                    "text": chunk_text,
                    "audience": audience,
                })
            buffer.clear()

        for line in body.splitlines():
            hm = HEADING.match(line)
            if hm:
                flush()
                level, htext = len(hm.group(1)), hm.group(2).strip()
                if level == 1:
                    title_h1, section, heading = htext, "", ""
                elif level == 2:
                    section, heading = htext, ""
                else:
                    heading = htext
            else:
                buffer.append(line)
        flush()
    return chunks


INDEX: list[dict] = build_index()


def bm25_score(query_tokens: list[str], doc_tokens: list[str], avg_dl: float, k1: float = 1.5, b: float = 0.75) -> float:
    if not query_tokens or not doc_tokens:
        return 0.0
    tf = Counter(doc_tokens)
    dl = len(doc_tokens)
    score = 0.0
    for qt in set(query_tokens):
        if qt not in tf:
            continue
        # idf (BM25+); +1 to avoid negative for tiny corpora.
        idf = 1.0
        denom = tf[qt] + k1 * (1 - b + b * dl / avg_dl)
        score += idf * tf[qt] * (k1 + 1) / denom
    return score


def heading_boost(query_tokens: list[str], heading_tokens: list[str]) -> float:
    """Crude stand-in for kNN: a chunk whose heading shares more unique tokens with the query wins.

    The real system does kNN over BAAI/bge-m3 embeddings; this boost is the simplest local
    proxy that keeps docs whose H3 heading echoes the question's wording above ones that
    only happen to repeat the same nouns in passing.
    """
    if not query_tokens or not heading_tokens:
        return 0.0
    q = set(query_tokens)
    h = set(heading_tokens)
    # Each shared unique token +1; bonus for exact bigram match.
    overlap = len(q & h)
    bigrams_q = {(query_tokens[i], query_tokens[i + 1]) for i in range(len(query_tokens) - 1)}
    bigrams_h = {(heading_tokens[i], heading_tokens[i + 1]) for i in range(len(heading_tokens) - 1)}
    return overlap + 2.0 * len(bigrams_q & bigrams_h)


@app.get("/health")
def health():
    return {"status": "ok", "indexed": bool(INDEX), "embedding_model": "mock"}


@app.get("/search")
def search(q: str = Query(min_length=1), role: str | None = None, k: int = Query(default=5, ge=1, le=20)):
    # Role filter
    if role and role != "admin":
        allowed = {"public", role}
    else:
        allowed = None

    pool = [c for c in INDEX if allowed is None or any(a in allowed for a in c.get("audience", []))]
    if not pool:
        raise HTTPException(status_code=409, detail="No chunks for role.")

    tokens = tokenize(q)
    if not tokens:
        return {"query": q, "role": role, "results": []}

    avg_dl = sum(len(tokenize(c["heading_path"] + " " + c["text"])) for c in pool) / len(pool)
    scored = []
    for chunk in pool:
        doc_tokens = tokenize(chunk["heading_path"] + " " + chunk["text"])
        heading_tokens = tokenize(chunk["heading_path"])
        bm = bm25_score(tokens, doc_tokens, avg_dl)
        boost = heading_boost(tokens, heading_tokens)
        # Hybrid stand-in: BM25 dominates, heading boost re-ranks when the right H3 echoes the question.
        scored.append((bm + 6.0 * boost, chunk))
    scored = [s for s in scored if s[0] > 0]
    scored.sort(key=lambda x: x[0], reverse=True)

    return {
        "query": q,
        "role": role,
        "results": [
            {
                "id": chunk["id"],
                "doc_id": chunk["doc_id"],
                "title": chunk["title"],
                "heading_path": chunk["heading_path"],
                "text": chunk["text"],
                "score": round(score, 5),
            }
            for score, chunk in scored[:k]
        ],
    }


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="warning")
