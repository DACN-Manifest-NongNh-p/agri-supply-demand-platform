# Evaluation

Question set with expected answers and sources, taken from the site's policies (`questions.jsonl`, 82 items).
Run it after every change to chunking, retrieval or prompts and compare:

- **Retrieval:** is the right chunk in the top 5?
- **Answer:** correct, and supported by the retrieved text?

> **Out of date.** `questions.jsonl` was written for the earlier policies (auction rules, holds and
> cancellation, freshness, delivery responsibility, producer FAQ; now in `docs/policy/_original/`) and the
> producer and logistics roles. About 170 of the 200 questions point at documents that are no longer indexed.
> Rewrite them for the BRD-based policies (verification, trading mechanisms, contract and transport,
> acceptance and settlement, supplier and buyer FAQ) before trusting the scores. `agent_tasks.py` is current.

## Layout

| File | Purpose |
|---|---|
| `questions.jsonl` | One question per line; 82 items: the 7 user-facing policy files, edge cases (greeting, out-of-scope, role-restricted access), no-diacritics (`nod-`), business documents (`brd-`), paraphrased (`sem-`) and regional dialects (`bac-`, `trung-`, `nam-`, the same 5 intents each). |
| `compare_retrieval.py` | Compares BM25, kNN and hybrid retrieval (`/search?mode=`): Hit@1, Recall@k, MRR, role leaks, latency. |
| `agent_tasks.py` | First-step check of the page-acting agent (`/agent/step`). |
| `run.py` | Runner: hits `/search` (always) and `/chat` (optional) on the AI service, prints per-question status and aggregate metrics. |

## Question schema

```jsonc
{
  "id": "auc-003",                           // unique, prefix groups the policy file
  "role": "buyer",                           // public | supplier | buyer | coordinator | admin
  "question": "Người thắng đấu giá từ chối ký hợp đồng thì bị xử lý thế nào?",
  "expected_chunks": [
    { "doc_id": "auction-rules", "heading_keywords": ["từ chối", "ký hợp đồng"] }
  ],
  "must_contain":    ["24 giờ", "100%", "30"],
  "must_not_contain":["..."],                // optional, catches hallucinated numbers/phrases
  "expect_refusal":  false,                  // true for out-of-scope questions
  "expect_empty":    false                   // true for role-restricted questions a buyer asks
}
```

- `expected_chunks` empty ⇒ question has no retrieval target (greeting, out-of-scope).
- `heading_keywords` empty ⇒ any chunk of that `doc_id` counts; otherwise all keywords (case-insensitive) must appear in the chunk's `heading_path` or `text`.
- `expect_refusal` ⇒ the answer must contain one of: *"chưa có thông tin"*, *"không có thông tin"*, *"liên hệ điều phối"* (phrases the system prompt suggests).
- `expect_empty` ⇒ retrieval should return zero hits (the caller's role must not see the document).

## Run

The AI service must already be running with a built index (`POST /ingest`, or `auto_ingest: always` in `ai/.env`).

```bash
# Retrieval only (no Gemini call, fast — usually <1s/question).
python -m eval.run

# Retrieval + answer (calls /chat; needs GEMINI_API_KEY on the AI service).
python -m eval.run --with-answer

# Filter by question prefix (handy when iterating on one policy).
python -m eval.run --id auc
python -m eval.run --id auc,hold,fresh

# Verbose (print every question + top hit) or quiet (summary only).
python -m eval.run -v
python -m eval.run --quiet

# Other AI service URL or custom dataset.
python -m eval.run --url http://localhost:8000 --questions eval/questions.jsonl
```

## What the summary means

```
Retrieval
  Recall@k: 90.5%  (38/42)        — at least one expected chunk in top 5
  MRR:      0.812                 — average 1/rank of first match
  By prefix: auc=6/6 del=5/5 …    — regression shows up under one prefix

Answer (only with --with-answer)
  Must-contain hit rate:  94%      — substring match of every must_contain item
  Refusal-correct:       5/5       — refused when expected_refusal, answered otherwise
  Source-ok:             36/42     — answer cited the expected doc
  All checks pass:       32/42     — every per-question check green
```

Exit code is non-zero when any retrieval miss happens — wire it into CI to gate merges after
chunking or prompt changes.

## Adding questions

Pick a free id in the existing prefix (`auc-`, `hold-`, `fresh-`, `del-`, `bfaq-`, `pf-`, `tou-`, `edge-`),
or start a new prefix when you index a new policy. Run `python -m eval.run -v --id <prefix>` to iterate
until the new question is green.
