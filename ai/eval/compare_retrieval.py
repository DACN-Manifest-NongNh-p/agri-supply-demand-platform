"""Compares the retrievers: BM25 alone, kNN alone, and the hybrid (RRF) that the assistant uses.

    python -m eval.compare_retrieval [--url http://localhost:8000] [--repeat 3] [--out results.json]

For every question with an expected chunk, each mode is asked for the top k chunks (/search?mode=...).
Reported per mode and per question group:

- Hit@1     the first chunk is an expected one
- Recall@k  an expected chunk is in the top k
- MRR       mean of 1/rank of the first expected chunk (0 when missed)
- Leaks     chunks returned that the caller's role may not read (must be 0), over every question
- Latency   /search time, p50 and p95 over all calls

Matching uses retrieval_match() from eval.run, so both scripts score a hit the same way.
"""
import argparse
import json
import statistics
import sys
import time
from pathlib import Path

import httpx

from eval.run import DEFAULT_QUESTIONS, load_questions, retrieval_match

MODES = ("bm25", "knn", "hybrid")


def group_of(question_id: str) -> str:
    for prefix, name in (("odd-", "odd wording"), ("out-", "out of scope"), ("leak-", "leak checks"), ("chat-", "chit-chat")):
        if question_id.startswith(prefix):
            return name
    if question_id.startswith("sem-"):
        return "paraphrased"
    if question_id.startswith("bac-"):
        return "dialect: north"
    if question_id.startswith("trung-"):
        return "dialect: centre"
    if question_id.startswith("nam-"):
        return "dialect: south"
    if question_id.startswith("nod-"):
        return "no diacritics"
    if question_id.startswith("brd-"):
        return "business documents"
    if question_id.startswith("edge-"):
        return "edge cases"
    return "policies"


def allowed(hit: dict, role: str) -> bool:
    if role == "admin":
        return True
    audience = hit.get("audience") or []
    return "public" in audience or role in audience


def percentile(values: list[float], p: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(p / 100 * (len(ordered) - 1)))]


def evaluate(client: httpx.Client, questions: list[dict], k: int, repeat: int) -> dict:
    report: dict = {}
    for mode in MODES:
        per_question, timings, leaks = [], [], []
        for question in questions:
            role = question.get("role") or "public"
            hits = []
            for _ in range(repeat):
                started = time.perf_counter()
                response = client.get("/search", params={"q": question["question"], "role": role, "k": k, "mode": mode})
                timings.append((time.perf_counter() - started) * 1000)
                response.raise_for_status()
                hits = response.json()["results"]
            leaks += [{"id": question["id"], "role": role, "doc_id": hit["doc_id"]} for hit in hits if not allowed(hit, role)]
            if not question.get("expected_chunks"):
                continue
            match = retrieval_match(question, hits)
            rank = match["rank"] if match["relevant"] else None
            per_question.append({"id": question["id"], "group": group_of(question["id"]), "rank": rank,
                                 "top": hits[0]["heading_path"] if hits else None})
        groups: dict = {}
        for name in sorted({row["group"] for row in per_question}) + ["all"]:
            rows = [row for row in per_question if name == "all" or row["group"] == name]
            groups[name] = {
                "n": len(rows),
                "hit@1": sum(1 for row in rows if row["rank"] == 1),
                f"recall@{k}": sum(1 for row in rows if row["rank"]),
                "mrr": round(statistics.mean(1 / row["rank"] if row["rank"] else 0 for row in rows), 3),
            }
        report[mode] = {"groups": groups, "leaks": leaks, "latency_ms": {"p50": round(percentile(timings, 50), 1),
                        "p95": round(percentile(timings, 95), 1), "calls": len(timings)}, "questions": per_question}
    return report


def print_table(report: dict, k: int) -> None:
    groups = list(report["hybrid"]["groups"])
    print(f"{'mode':<7} {'group':<20} {'n':>3} {'hit@1':>6} {'recall@' + str(k):>9} {'MRR':>6}")
    for mode in MODES:
        for name in groups:
            g = report[mode]["groups"][name]
            print(f"{mode:<7} {name:<20} {g['n']:>3} {g['hit@1']:>6} {g[f'recall@{k}']:>9} {g['mrr']:>6}")
        lat = report[mode]["latency_ms"]
        print(f"{mode:<7} leaks={len(report[mode]['leaks'])}  latency p50={lat['p50']} ms p95={lat['p95']} ms ({lat['calls']} calls)")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--questions", default=str(DEFAULT_QUESTIONS))
    parser.add_argument("--k", type=int, default=5)
    parser.add_argument("--repeat", type=int, default=3, help="calls per question and mode, for the latency figures")
    parser.add_argument("--out", default=None, help="write the full report as JSON")
    args = parser.parse_args(argv)

    questions = load_questions(Path(args.questions), None)
    with httpx.Client(base_url=args.url, timeout=60) as client:
        client.get("/search", params={"q": "khởi động", "k": 1})  # load the embedding model before timing
        report = evaluate(client, questions, args.k, args.repeat)
    print_table(report, args.k)
    if args.out:
        Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
