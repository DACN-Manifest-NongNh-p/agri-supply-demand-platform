# Policy knowledge base

User-facing policies the assistant answers from. Every `.md` file here (except this README and
anything under `_original/` or other `_` folders) is read by the indexing pipeline in `ai/app/ingest/`.

`business/` is generated from the `farmora_docs` repository (system overview and BRD B0 → B8) by
`ai/scripts/sync_farmora_docs.py`, for coordinators and admins only. Do not edit it by hand; the writing
rules below apply to the hand-written policies in this folder.

## File format

```markdown
---
id: auction-rules                 # stable, unique; used as the source id in citations
title: Quy chế đấu giá            # shown when the assistant cites the document
audience: [supplier, buyer]       # roles allowed to retrieve it: public, supplier, buyer, coordinator, admin
lang: vi
version: 1.0
effective_date: 2026-11-05
rules: [confirmationHours]        # live operating rules used in the text (see below)
---

# Title (one H1 per file)

## Section
### One question or one rule per H3
```

## Writing rules

- **Owner file per topic.** Each topic is written in full in one file; other files give a one-line summary
  and name the owner. When a number changes, change it in the owner and in the summaries.

  | Topic | Owner |
  |---|---|
  | Roles, platform scope, what Farmora does not do, data access | `terms-of-use.md` |
  | Supplier, production area and buyer verification (B0, B0-Buyer) | `verification.md` |
  | Procurement, auction and order matching (B3, B3.1–B3.3) | `trading-mechanisms.md` |
  | Term sheet, contract, transportation planning and tracking (B4–B6) | `contract-and-transport.md` |
  | Delivery, acceptance, discrepancies, settlement and payment (B7–B8) | `acceptance-and-settlement.md` |

- **Self-contained sections.** Each H3 is retrieved on its own, so name the subject again instead of
  writing "như trên" or "mục này".
- **Plain business language.** No internal technology names (databases, queues, locks, model names,
  table or event names), no LaTeX formulas, no `---` separators or callout blocks.
- **Admin-editable numbers are never written out.** Use `{{rule:<key>}}`; the pipeline fills in the
  current value from the API and re-indexes when an admin changes it. Keys:

  | Key | Meaning | Default |
  |---|---|---|
  | `confirmationHours` | Hours both sides have to confirm a match result, award or allocation | 24 |
  | `sessionCutoffMinutes` | Orders placed this close to a session run wait for the next one | 30 |
  | `termSheetReviewHours` | Hours to complete or review the term sheet | 48 |
  | `contractSigningDays` | Days both sides have to confirm the contract | 3 |
  | `transportPlanConfirmHours` | Hours to confirm or answer a transportation plan | 24 |
  | `acceptanceWindowHours` | Hours after arrival the buyer has to record acceptance | 24 |
  | `quantityTolerancePercent` | Shortfall allowed without a recorded discrepancy, % | 3 |
  | `discrepancyResponseHours` | Hours the supplier has to answer an acceptance result | 48 |
  | `settlementConfirmHours` | Hours both sides have to confirm the settlement | 72 |
  | `paymentReminderDays` | Days before a payment is due that both sides are reminded | 2 |
  | `maxEvidenceFileSizeMb` | Largest document or evidence file, MB | 10 |
