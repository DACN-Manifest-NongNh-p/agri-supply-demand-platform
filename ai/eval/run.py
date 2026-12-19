"""Run the eval suite against a live AI service.

Retrieval is always tested (hits /search, no Gemini cost). Pass --with-answer to also call /chat
and check the generated answer against must_contain/must_not_expect_refusal — that needs GEMINI_API_KEY
on the AI service side.

Examples:
    python -m eval.run                                  # retrieval only, default URL
    python -m eval.run --with-answer                    # also answer quality
    python -m eval.run --url http://localhost:8000       # custom service URL
    python -m eval.run --id auc                         # only questions starting with "auc"
    python -m eval.run --id auc,hold                    # only those two prefixes
    python -m eval.run --questions eval/extra.jsonl     # alternate dataset
    python -m eval.run --verbose                        # print every hit + answer snippet
"""
from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

import httpx

EVAL_DIR = Path(__file__).resolve().parent
DEFAULT_QUESTIONS = EVAL_DIR / "questions.jsonl"
DEFAULT_URL = "http://localhost:8000"
DEFAULT_K = 5

# Phrases the prompt says the model should use when it can't answer from the knowledge base.
REFUSAL_PHRASES = (
    "chưa có thông tin",
    "chưa có trong quy định",
    "không có thông tin",
    "không có câu trả lời",
    "liên hệ điều phối",
    "liên hệ Điều phối viên",
    "chưa được quy định",
)


# ---------- loading ----------

def load_questions(path: Path, id_filter: str | None) -> list[dict]:
    """Parse questions.jsonl. `id_filter` is a comma-separated list of prefixes to keep."""
    prefixes = [p.strip() for p in (id_filter or "").split(",") if p.strip()]
    items: list[dict] = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = line.strip()
        if not line:
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError as error:
            raise SystemExit(f"{path}:{line_number}: invalid JSON: {error}") from error
        if prefixes and not any(item["id"].startswith(prefix) for prefix in prefixes):
            continue
        items.append(item)
    return items


# ---------- scoring ----------

def _text_blob(hit: dict) -> str:
    """Lower-cased heading + text, for keyword matching."""
    return (hit.get("heading_path", "") + " " + hit.get("text", "")).lower()


def retrieval_match(question: dict, hits: list[dict]) -> dict:
    """Did an expected chunk appear in top-k? Returns the rank of the first match (1-based), or None.

    A chunk matches when its doc_id is one of the expected ones and every heading_keyword (lower-cased)
    appears somewhere in the chunk's heading_path or text. With no heading_keywords, any chunk with the
    expected doc_id counts.

    No expected_chunks (greeting, out-of-scope) → relevant=True, kind="no-target". These are not
    retrieval checks; they're tested by the answer layer instead.
    """
    expected = question.get("expected_chunks") or []
    if not expected:
        return {"relevant": True, "rank": None, "kind": "no-target"}

    for rank, hit in enumerate(hits, start=1):
        for exp in expected:
            if hit["doc_id"] != exp["doc_id"]:
                continue
            keywords = [kw.lower() for kw in exp.get("heading_keywords") or []]
            if keywords and not all(kw in _text_blob(hit) for kw in keywords):
                continue
            return {"relevant": True, "rank": rank, "kind": "doc+keywords" if keywords else "doc_id"}

    return {"relevant": False, "rank": None, "kind": "miss"}


def answer_check(question: dict, answer: str, sources: list[dict]) -> dict:
    """Keyword presence/absence, plus a refusal check when the question is out of scope."""
    text = (answer or "").lower()
    must_contain = [m.lower() for m in question.get("must_contain") or []]
    must_not = [m.lower() for m in question.get("must_not_contain") or []]

    must_hits = [m for m in must_contain if m in text]
    must_misses = [m for m in must_contain if m not in text]
    forbidden_hits = [m for m in must_not if m in text]

    expect_refusal = bool(question.get("expect_refusal"))
    says_refusal = any(phrase.lower() in text for phrase in REFUSAL_PHRASES)

    # Source coverage: did the answer cite a chunk from the expected doc?
    expected_doc = (question.get("expected_chunks") or [None])[0]
    expected_doc_id = expected_doc.get("doc_id") if expected_doc else None
    source_ok: bool | None
    if question.get("expect_empty"):
        source_ok = (len(sources) == 0)
    elif expected_doc_id:
        source_ok = any(s.get("doc_id") == expected_doc_id for s in sources)
    else:
        source_ok = None

    return {
        "must_hits": must_hits,
        "must_misses": must_misses,
        "forbidden_hits": forbidden_hits,
        "expects_refusal": expect_refusal,
        "says_refusal": says_refusal,
        "refusal_ok": (not expect_refusal) or says_refusal,
        "source_ok": source_ok,
    }


# ---------- run ----------

@dataclass
class Row:
    id: str
    role: str
    question: str
    retrieval: dict
    answer: dict | None = None
    searches: list[str] = field(default_factory=list)
    sources: list[dict] = field(default_factory=list)
    ms: float = 0.0
    error: str | None = None
    answer_text: str | None = None
    chat_ms: float | None = None


def _trim(s: str, n: int) -> str:
    s = re.sub(r"\s+", " ", s).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def run_one(client: httpx.Client, question: dict, with_answer: bool, k: int, verbose: bool) -> Row:
    role = question.get("role") or "public"
    started = time.perf_counter()

    # --- retrieval ---
    try:
        search_resp = client.get("/search", params={"q": question["question"], "role": role, "k": k})
        search_resp.raise_for_status()
        hits = search_resp.json().get("results", [])
    except httpx.HTTPError as error:
        return Row(id=question["id"], role=role, question=question["question"], retrieval={"relevant": None, "rank": None, "kind": "error"},
                   error=f"/search: {error}", ms=(time.perf_counter() - started) * 1000)

    retrieval = retrieval_match(question, hits)

    # Role-filter check: if the question expects no results (e.g. buyer asks about admin-only BRD),
    # treat getting no hits as a success.
    if question.get("expect_empty"):
        if not hits:
            retrieval = {"relevant": True, "rank": 0, "kind": "empty-ok"}
        else:
            retrieval = {"relevant": False, "rank": None, "kind": "leaked", "leaked": hits}

    answer = None
    searches: list[str] = []
    sources: list[dict] = []
    if with_answer:
        try:
            chat_started = time.perf_counter()
            for attempt in range(4):
                chat_resp = client.post("/chat", json={"message": question["question"], "history": [], "role": role})
                # The model API answers 429 when the per-minute quota is used up; wait and try again.
                if chat_resp.status_code == 502 and ("429" in chat_resp.text or "RESOURCE_EXHAUSTED" in chat_resp.text) and attempt < 3:
                    time.sleep(30)
                    chat_started = time.perf_counter()
                    continue
                break
            chat_ms = (time.perf_counter() - chat_started) * 1000
            chat_resp.raise_for_status()
            chat_json = chat_resp.json()
            answer = answer_check(question, chat_json.get("answer", ""), chat_json.get("sources", []))
            searches = chat_json.get("searches", [])
            sources = chat_json.get("sources", [])
        except httpx.HTTPError as error:
            return Row(id=question["id"], role=role, question=question["question"], retrieval=retrieval,
                       answer=None, error=f"/chat: {error}", ms=(time.perf_counter() - started) * 1000)

    if verbose:
        tag = "OK " if retrieval.get("relevant") else "MISS"
        print(f"  [{question['id']}] {tag}  role={role:<11}  rank={str(retrieval.get('rank')):<4}  {_trim(question['question'], 70)}")
        if hits:
            top = hits[0]
            print(f"          top: [{top['doc_id']}] {top.get('heading_path', '')[:80]}")
        if with_answer and answer is not None:
            print(f"          src: {len(sources)}  must_hit={len(answer['must_hits'])}/{len(answer['must_hits']) + len(answer['must_misses'])}  refusal={'ok' if answer['refusal_ok'] else 'NO'}")

    return Row(id=question["id"], role=role, question=question["question"], retrieval=retrieval, answer=answer,
               searches=searches, sources=sources, ms=(time.perf_counter() - started) * 1000,
               answer_text=chat_json.get("answer") if with_answer else None, chat_ms=chat_ms if with_answer else None)


def summarise(rows: list[Row], with_answer: bool) -> None:
    n = len(rows)
    if not n:
        print("\nNo questions ran.")
        return

    # --- retrieval ---
    relevant = [r for r in rows if r.retrieval.get("relevant")]
    recall_at_k = len(relevant) / n
    ranks = [r.retrieval["rank"] for r in relevant if r.retrieval.get("rank")]
    mrr = statistics.mean(1 / rank for rank in ranks) if ranks else 0.0

    # Per-doc breakdown so regressions in one policy are visible.
    by_doc: dict[str, list[bool]] = {}
    for r in rows:
        for expected in ((r.retrieval.get("expected_docs")) or []):  # placeholder, real key below
            pass
    # Re-derive: walk the original questions to bucket by expected doc.
    # (We don't carry that on Row to keep it small; instead, bucket by id prefix for visibility.)
    by_prefix: dict[str, list[bool]] = {}
    for r in rows:
        prefix = r.id.split("-", 1)[0]
        by_prefix.setdefault(prefix, []).append(bool(r.retrieval.get("relevant")))

    print()
    print("=" * 60)
    print(f"Retrieval (k={rows[0].retrieval.get('rank') is not None and 'see per-row' or '?'})")
    print(f"  Total: {n}")
    print(f"  Recall@k: {recall_at_k:.1%}  ({len(relevant)}/{n})")
    print(f"  MRR:      {mrr:.3f}")
    print(f"  By prefix: " + "  ".join(f"{p}={sum(v)}/{len(v)}" for p, v in sorted(by_prefix.items())))

    misses = [r for r in rows if not r.retrieval.get("relevant")]
    if misses:
        print(f"\n  Misses ({len(misses)}):")
        for r in misses[:10]:
            print(f"    - [{r.id}] ({r.role}) {r.question}")
        if len(misses) > 10:
            print(f"    ... and {len(misses) - 10} more")

    # --- answer ---
    if with_answer:
        answered = [r for r in rows if r.answer is not None]
        if answered:
            full_match = [r for r in answered
                          if not r.answer["must_misses"]
                          and not r.answer["forbidden_hits"]
                          and r.answer["refusal_ok"]
                          and (r.answer["source_ok"] is not False)]
            must_total = sum(len(r.answer["must_hits"]) + len(r.answer["must_misses"]) for r in answered)
            must_hit = sum(len(r.answer["must_hits"]) for r in answered)
            refusal_correct = sum(1 for r in answered if r.answer["refusal_ok"])
            source_ok = sum(1 for r in answered if r.answer["source_ok"] is True)

            print()
            print("Answer")
            print(f"  Questions answered:     {len(answered)}")
            print(f"  Must-contain hit rate:  {must_hit / must_total:.1%}  ({must_hit}/{must_total})" if must_total else "  Must-contain hit rate:  n/a")
            print(f"  Refusal-correct:       {refusal_correct}/{len(answered)}")
            print(f"  Source-ok:             {source_ok}/{len(answered)}")
            print(f"  All checks pass:       {len(full_match)}/{len(answered)} = {len(full_match) / len(answered):.1%}")

            bad = [r for r in answered if r not in full_match]
            if bad:
                print(f"\n  Answer failures ({len(bad)}):")
                for r in bad[:10]:
                    issues = []
                    if r.answer["must_misses"]:
                        issues.append(f"missing={r.answer['must_misses']}")
                    if r.answer["forbidden_hits"]:
                        issues.append(f"forbidden={r.answer['forbidden_hits']}")
                    if not r.answer["refusal_ok"]:
                        issues.append("refusal-wrong")
                    if r.answer["source_ok"] is False:
                        issues.append("source-missing")
                    print(f"    - [{r.id}] ({', '.join(issues) or 'unknown'})")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default=DEFAULT_URL, help=f"AI service base URL (default {DEFAULT_URL})")
    parser.add_argument("--questions", default=str(DEFAULT_QUESTIONS), help="Path to questions.jsonl")
    parser.add_argument("--id", default=None,  help="Comma-separated id prefixes to run (e.g. 'auc,hold')")
    parser.add_argument("--k", type=int, default=DEFAULT_K, help="top-k for retrieval (default 5)")
    parser.add_argument("--with-answer", action="store_true", help="Also call /chat and check the answer (needs GEMINI_API_KEY on the service)")
    parser.add_argument("--timeout", type=float, default=60.0, help="HTTP timeout per request (s)")
    parser.add_argument("--verbose", "-v", action="store_true", help="Print every question and top hit")
    parser.add_argument("--quiet", action="store_true", help="Only print the summary table")
    parser.add_argument("--pause", type=float, default=0.0, help="Seconds to wait between questions (model quota)")
    parser.add_argument("--out", default=None, help="Write every row (checks, answer text, timings) as JSON")
    args = parser.parse_args(argv)

    questions_path = Path(args.questions)
    if not questions_path.is_file():
        print(f"FAIL: questions file not found: {questions_path}")
        return 2

    questions = load_questions(questions_path, args.id)
    if not questions:
        print(f"No questions matched (file={questions_path}, filter={args.id!r}).")
        return 2

    if not args.quiet:
        print(f"Loaded {len(questions)} question(s) from {questions_path}")
        print(f"AI service: {args.url}  k={args.k}  with_answer={args.with_answer}")

    rows: list[Row] = []
    with httpx.Client(base_url=args.url, timeout=args.timeout) as client:
        try:
            client.get("/health")
        except httpx.HTTPError as error:
            print(f"FAIL: AI service unreachable at {args.url}: {error}")
            return 1

        for question in questions:
            row = run_one(client, question, args.with_answer, args.k, args.verbose)
            rows.append(row)
            if row.error and not args.quiet:
                print(f"  [{row.id}] ERROR: {row.error}")
            if args.pause:
                time.sleep(args.pause)

    if args.out:
        Path(args.out).write_text(json.dumps([asdict(row) for row in rows], ensure_ascii=False, indent=1), encoding="utf-8")

    summarise(rows, args.with_answer)
    # Exit non-zero if any retrieval miss, so CI can gate merges.
    misses = sum(1 for r in rows if not r.retrieval.get("relevant"))
    return 1 if misses else 0


if __name__ == "__main__":
    sys.exit(main())
