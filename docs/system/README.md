# Farmora: System Flow and Demo Script

How the roles work together, following the BRDs in `docs/analysis` (B0–B8), and a script to demo it. Each role's own screens are described in [supplier](../supplier/README.md), [buyer](../buyer/README.md), [coordinator](../coordinator/README.md) and [admin](../admin/README.md).

## 1. Roles

| Role | Area | Does |
| --- | --- | --- |
| Supplier (farm household, cooperative, business) | `/supplier` | Gets verified with production areas, plans production, creates supply lots, sells through proposals, auctions or sell orders, completes the term sheet, confirms payments received |
| Buyer (business) | `/buyer` | Gets verified, buys through demands, auction bids or buy orders, confirms term sheet and contract, records acceptance and payments |
| Coordinator (Farmora staff) | `/coordinator` | Verifies suppliers, production areas and buyers; monitors sessions and transactions; keeps the logistics directory; handles cases |
| Admin | `/admin` | Site content, announcements, operating rules, product catalog, user list |

Logistics partners have **no account**: they are entries in the coordinator's directory (BR-B5-06). Farmora does not dispatch carriers, hold stock, take deposits or move money.

## 2. End-to-end flow

```mermaid
flowchart TD
    B0["B0 / B0-Buyer<br/>Verification by the coordinator"] --> B1["B1 Production plan<br/>(supplier, on a verified area)"]
    B1 --> B2["B2 Supply lot"]
    B2 --> B3{"B3: the users choose<br/>the mechanism"}
    B3 --> P["B3.1 Buyer-led procurement<br/>demand → proposals → award"]
    B3 --> A["B3.2 Supplier-led auction<br/>bids → supplier allocates"]
    B3 --> M["B3.3 Order matching<br/>buy / sell orders → session → match results"]
    P --> C["Both sides confirm<br/>(confirmationHours)"]
    A --> C
    M --> C
    C --> TX["Transaction"]
    TX --> B4["B4 Term sheet → contract (both confirm)"]
    B4 --> B5["B5 Transportation plan<br/>(the side the contract names)"]
    B5 --> B6["B6 Shipment tracking and incidents"]
    B6 --> B7["B7 Delivery and acceptance (buyer)<br/>discrepancies answered by the supplier"]
    B7 --> B8["B8 Settlement (both confirm)<br/>→ payments recorded by the buyer, confirmed by the supplier"]
```

### What is real and what is demo

| Part | Where it lives |
| --- | --- |
| Verification of suppliers, production areas and buyers (B0, B0-Buyer) | **API and app database**: `/api/supplier/**`, `/api/buyer/**`, `/api/coordinator/verification/**` |
| Production plans and supply lots (B1, B2), the lot market, server notices | **API and app database**: `/api/supplier/plans`, `/api/supplier/lots`, `/api/market/lots`, `/api/notifications` |
| Demands, auctions, buy and sell orders, matching sessions (B3) | Demo stores in the browser: `Supplier/model/store.ts`, `Buyer/model/store.ts` |
| Each transaction's B4–B8 record and cases | Demo store shared by the three areas: `lib/fulfilmentStore.ts` |
| Messages, profiles, notification settings | Demo stores: `lib/messageStore.ts`, `components/profile/profileStore.ts` |

The demo stores are kept in localStorage, so they survive a reload and are shared between tabs. The other party in a trade (another supplier or buyer) is simulated: its answers arrive after a short delay. **Reset demo data** in the profile menu clears the demo stores; it does not touch what the API saved.

## 3. What the system decides and what people decide

| Decision | Who |
| --- | --- |
| Which mechanism to use | Buyer and supplier (BR-B3-01) |
| Who wins a demand | Buyer; the ranking is advice only (BR-B3.1-06) |
| Who wins an auction, and how much each gets | Supplier; not necessarily the highest bid (BR-B3.2-10) |
| Match results and clearing price | Matching engine, by published rules: uniform price per group, price–time priority (B3.3) |
| Whether a result becomes a transaction | Both sides confirm (BR-B3-06) |
| Commercial terms | Supplier writes, buyer confirms or asks for changes (B4) |
| Acceptance result | Buyer only; the supplier agrees or disputes (B7) |
| How a discrepancy is settled | Buyer and supplier agree; the coordinator may help (BR-B7-11) |
| Whether a payment arrived | Supplier confirms (BR-B8-09) |
| Verification | Coordinator (BR-B0B-06) |

## 4. Cases and where they land

| Raised by | When | Lands in |
| --- | --- | --- |
| Either side | Contract issue, rejected contract | `/coordinator/cases` |
| Either side | Transport incident escalated | `/coordinator/cases` |
| Supplier | Disputes an acceptance result | `/coordinator/cases`; resolving records the agreed accepted quantity |
| Either side | Disputes the settlement | `/coordinator/cases` |

## 5. Demo script

### Before the demo

1. Start everything (see [local setup](../setup/README.md)): `docker compose up -d --build` at the repository root (Keycloak, PostgreSQL, Elasticsearch and the AI service), the API with `mvn spring-boot:run` in `backend/`, then `npm run dev` in `frontend/`.
2. The realm import creates one account per role: `farmora.supplier` / `Supplier@123`, `farmora.buyer` / `Buyer@123`, `farmora.coordinator` / `Coordinator@123`. Load the test accounts too ([seed](../../docker/keycloak/seed/README.md), password `Test@1234`): they match the verification profiles in the backend's demo data, e.g. `ncc.nguyenvantam` (verified supplier, can sell) and `ncc.xanhkrongpac` (waiting in the queue).
3. Sign each account in once in its own browser profile or private window.
4. Click **Reset demo data** in the supplier and buyer profile menus just before you start.

### 0. Landing and login (2 min)

| Do | Say / point at |
| --- | --- |
| Open the landing page, click **Sign Up** | Registration asks Buyer or Supplier; Keycloak grants the matching role. Coordinator and admin cannot be self-chosen |
| Log in as the supplier | Lands on `/supplier` |
| Open `/buyer` with the supplier still signed in | No-access page: areas are separated by role |

### 1. Supplier (6 min)

Verification, plans and lots are saved by the API for the signed-in account. Demands, auctions and sell orders show the demo cooperative Hoa Phat Dragon Fruit Cooperative.


| Do | Say / point at |
| --- | --- |
| Signed in as `ncc.nguyenvantam`: **Identity verification** and **Production areas** (account menu): show the verified identity and area `PA-2026-900101`; declare a new area and submit it | Selling needs a verified identity and lots from verified areas (B0) |
| **Supply ▾ → Production plans** → create a plan | Plans sit on a verified area; hectares cannot exceed the area (B1) |
| **Supply ▾ → Supply lots** → create a lot from the plan, add quality evidence, publish | Self-declared vs evidenced quality is shown separately (B2) |
| **Sales ▾ → Buyer demands** → open `DM-0598`, submit a proposal from a lot | Proposals reserve nothing until the buyer awards (B3.1) |
| **Sales ▾ → Auctions** → `AU-311` | Bids are sealed; the supplier picks winners, possibly partial (B3.2) |
| **Sales ▾ → Sell orders** → place one, then the demo button that runs a matching session now | Match results wait for both sides' confirmation (B3.3) |

### 2. Coordinator (4 min)

| Do | Say / point at |
| --- | --- |
| **Production areas** → open the area the supplier just submitted; take it, check the PUC and the field, verify with a note | The supplier sees the result on the next page change |
| **Matching sessions** | Clearing price per group, order book; the coordinator does not pick results |
| **Logistics directory** | Reference contacts only: no quotes, no booking |

### 3. Buyer: GreenBasket Supermarkets (5 min)

| Do | Say / point at |
| --- | --- |
| **Market ▾ → Supply lots** → the lot the supplier published | Quality evidence and PUC, read from the API |
| **Trading ▾ → Buy orders** → place one, run the next session with the demo button, confirm a match result | One price per group; both confirm → transaction |
| **Trading ▾ → Demands** → evaluate proposals, negotiate, award | Ranking is advice; the buyer decides |
| **Transactions** → open one | Term sheet → contract → transport plan → tracking → acceptance → settlement → payments |

### 4. Close the loop (3 min)

| Do | Say / point at |
| --- | --- |
| Buyer records acceptance with a rejected quantity and a reason | Buyer alone records acceptance (B7) |
| Supplier disputes it | A case opens for the coordinator |
| Coordinator resolves the case with the agreed accepted quantity | Settlement is computed from accepted quantity × agreed price (B8) |
| Buyer records a payment; supplier confirms receipt | Paid only when the supplier confirms; money moves outside Farmora |

### If something goes wrong

| Problem | Fix |
| --- | --- |
| Landed on the wrong area | The account has more than one role; routing prefers Supplier, then Buyer, then Coordinator, then Admin |
| Demo data looks off | **Reset demo data** in the profile menu |
| Lists of plans, lots or the verification queue stay empty or fail | The API is not running on 8082, or the database was migrated with the earlier files (reset: `docker compose down -v`) |
| Login loops back to the landing page | Keycloak not running or the frontend is not on port 5173 |

## 6. Not built yet

- Backend APIs and tables for demands, auctions, buy and sell orders, matching sessions, transactions and B4–B8, so those actions reach other browsers and machines. The demo stores keep the shape an API would return.
- The matching engine running on the server. The deadline job for lots (expiry) already runs there.
- Sending email, SMS and Zalo for real (the settings and the outbox exist).
- Admin screens for the M02 catalogs (they are seeded and readable through `GET /api/public/catalog`).
