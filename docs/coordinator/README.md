# Coordinator Flow

How this role fits into the whole system, and the demo order for all roles: [system flow and demo script](../system/README.md).

Access: all `/coordinator` routes require the Keycloak `COORDINATOR` role (see [auth](../auth/README.md#frontend-routing-by-role)).

## The coordinator's job

The coordinator is Farmora staff. Following the BRDs in `docs/analysis`, the coordinator:

- **Verifies** supplier identities, production areas (including PUC) and buyer business profiles (B0, B0-Buyer). Only a coordinator decides a verification: verify, ask for more information, or reject, always with a note (BR-B0B-06, BR-B0B-09).
- **Monitors matching sessions** (B3.3): session results, clearing prices and the order book. The coordinator does not decide normal match results; only exceptions, with a reason (BR-B3.3-29).
- **Follows transactions** through term sheet, contract, transportation, tracking, acceptance and settlement (B4–B8), and steps in when a deadline passes or a side asks for help.
- **Keeps the logistics partner directory** (B5, BR-B5-07). The directory is reference and contact information only: no quotes, no booking, and partners have no accounts (BR-B5-05, BR-B5-06).
- **Handles cases** the two sides raise: term sheet disagreements, rejected contracts, transport incidents, acceptance disputes, settlement and payment problems.

The coordinator does **not** choose mechanisms or partners for users, match trades by hand, hold stock, take deposits or dispatch carriers. There is no rescue or redistribution flow.

## Pages

| Route | Page |
|---|---|
| `/coordinator` | Overview: open verification requests, open cases, today's sessions, transactions that need attention |
| `/coordinator/verification/profiles` | Queue of supplier identities and buyer profiles: to review, mine, waiting on the party, decided |
| `/coordinator/verification/areas` | Queue of production areas |
| `/coordinator/verification/:kind/:id` | One request (`suppliers`, `buyers` or `areas`): take it, check each document and field, then verify, ask for more information or reject, with a note. Areas include the PUC and the field check; buyers are checked business first, then representative. |
| `/coordinator/sessions` | Today's session slots, match results from both sides, clearing prices per group, the order book |
| `/coordinator/transactions` | Every transaction with its B4–B8 step, who must act next, and its history |
| `/coordinator/cases` | Open and resolved cases; resolving an acceptance case records the agreed accepted quantity |
| `/coordinator/logistics` | Logistics partner directory: add, edit, activate or deactivate partners |

## Navigation

The coordinator keeps the sidebar of the earlier design (`AreaSidebar`, as in the admin area): Overview, Profiles and Production areas (with the number waiting), Matching sessions, Transactions, Cases, Logistics directory. Requests waiting for verification also appear under the bell. The coordinator area has no dark mode: the verification pages are made for light surfaces only.

## Where the data comes from

- **Verification:** the API (`/api/coordinator/verification/**`, `lib/verification/api.ts`). Suppliers and buyers submit from their own areas; decisions, notes and the full history are stored in the app database, and the records are append-only. Two coordinators share one queue: a request is taken before it is decided.
- **Transactions and cases:** `lib/fulfilmentStore.ts`, shared with the buyer and supplier areas. A case opens when a side reports a contract issue, escalates a transport incident, disputes an acceptance result or disputes a settlement. Overdue payment obligations are flagged on the transaction.
- **Sessions:** the buyer and supplier stores and the matching engine in `Buyer/model/engine.ts`.

Sessions, transactions and cases are demo state kept in localStorage; **Reset demo data** in the profile menu of the supplier and buyer areas clears it.

## Code map

```
Coordinator/
  CoordinatorLayout.tsx   sidebar, notifications (requests waiting), PartyDrawer
  CoordinatorPages.tsx    Home, SessionsPage, TransactionsMonitorPage, CasesPage, LogisticsDirectoryPage
  verification/           HomePage, QueuePage, ReviewPage, openQueue (API)
  sections/AreaSidebar.tsx   sidebar shared with the admin area
  data/theme.ts              light/dark switch (admin area)
  styles/Coordinator.css
```
