# Farmora: Agri Supply-Demand Platform

Farmora is a B2B platform that connects agricultural **supply** (supply lots from verified suppliers: farm households, cooperatives and businesses) with **demand** (businesses that buy produce). Buyers and suppliers choose how to trade: buyer-led procurement, supplier-led auction or order matching. Every confirmed result becomes a transaction that Farmora follows through term sheet, contract, transportation, acceptance, settlement and payment tracking. Coordinators verify participants and handle cases. Farmora does not move money and does not dispatch carriers. The business flows B0–B8 are specified in the BRDs in `../docs/analysis`.

This README is the handover entry point:

- [What exists today](#status-what-is-real-and-what-is-demo)
- [How to run it](#run-it-locally)
- [How it is built](#architecture)
- [What the database holds](#database)
- [Where to read next](#documentation)

## Status: what is real and what is demo

| Part | State |
| --- | --- |
| Sign-up, login, password reset, role-based routing | **Real**: Keycloak (realm `agri-platform`) |
| Admin area: page text, announcements, operating rules, product catalog | **Real**: Spring Boot API + PostgreSQL |
| User table (`app_user`): recorded at sign-in, synced from Keycloak | **Real**: API + PostgreSQL |
| Shared catalogs (M02): crop categories, units, varieties, grades, quality attributes, standards, delivery zones | **Real**: seeded tables, `GET /api/public/catalog` |
| Supplier, buyer and coordinator areas: verification, plans, lots, demands, auctions, order matching, transactions B4–B8, cases | **UI on demo data in the browser**, kept in localStorage and shared between tabs of one browser (verification queue, transactions, messages). Not yet in the database. |

The next big step is moving verification, supply lots, the three mechanisms and transactions into the database. See [Next steps](#next-steps).

## Roles

| Role | How you get it | Lands on | Does |
| --- | --- | --- | --- |
| Supplier | Sign-up (account type) | `/supplier` | Gets verified with production areas, plans production, creates supply lots, sells through proposals, auctions or sell orders, completes term sheets, confirms payments received |
| Buyer | Sign-up (account type) | `/buyer` | Gets verified, buys through demands, auction bids or buy orders, confirms contracts, records acceptance and payments |
| Coordinator | Granted by an admin in Keycloak | `/coordinator` | Verifies suppliers, production areas and buyers; monitors sessions and transactions; keeps the logistics directory; handles cases |
| Admin | Granted by an admin in Keycloak | `/admin` | Changes site text, announcements, rules and products; sees all users |

Logistics partners have no accounts; they are a reference directory kept by the coordinator.

The realm import creates demo accounts `farmora.supplier` / `Supplier@123`, `farmora.buyer` / `Buyer@123` and `farmora.coordinator` / `Coordinator@123`. The admin account is created with the commands in [docs/auth](docs/auth/README.md#pre-provisioned-admin-account). The Keycloak console itself (`http://localhost:8081`) uses `admin` / `admin` from `.env`.

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|"React SPA :5173"| FE[frontend/]
    FE -->|"login (OIDC + PKCE)"| KC[Keycloak :8081<br/>realm agri-platform]
    FE -->|"REST + Bearer JWT"| API[Spring Boot API :8082<br/>backend/]
    API -->|"validates JWT"| KC
    API -->|"Admin API, read-only<br/>(farmora-api service account)"| KC
    KC --- KDB[(keycloak-db<br/>PostgreSQL, Docker)]
    API --- ADB[(app database<br/>PostgreSQL: app-db :5433 or Neon)]
```

| Layer | Stack | Folder |
| --- | --- | --- |
| Frontend | React 19, Vite 8, TypeScript, React Router 7, keycloak-js | `frontend/` |
| API | Spring Boot 3.5 (Java 21), OAuth2 resource server, Spring Data JPA, Flyway | `backend/` |
| Identity | Keycloak 26 with the Farmora login theme and a role-assigner extension | `docker/keycloak/` |
| App database | PostgreSQL 16: local `app-db` container, or a shared Neon project | `backend/src/main/resources/db/migration/` |

Some rules hold across all layers:

- The API trusts **only the token** for who the user is (`sub`, `preferred_username`, realm roles). It never trusts ids sent in a request body.
- `/api/public/**` is open.
- `/api/admin/**` needs `ROLE_ADMIN`, checked twice: in `SecurityConfig` and with `@PreAuthorize`.
- Every other `/api/**` needs a valid token.
- Errors come back as problem details with a readable `detail`.

## Run it locally

You need Docker Desktop, JDK 21, Maven 3.9+ and Node 20.19+ (or 22.12+). The full guide, with troubleshooting, is in [docs/setup](docs/setup/README.md).

```powershell
# 1. Config
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item backend/.env.example backend/.env     # leave commented to use the local app-db

# 2. Keycloak + PostgreSQL
docker compose up -d --build
#    first time only: apply the account-type field and, for an older realm, the farmora-api client
#    (commands in docs/setup, "Apply the registration account-type field" and "Create the user-sync client")

# 3. API (from backend/)
mvn spring-boot:run

# 4. Frontend (from frontend/)
npm install
npm run dev
```

| URL | What |
| --- | --- |
| http://localhost:5173 | The app |
| http://localhost:8082/api/health | API health |
| http://localhost:8081 | Keycloak (its root opens the *master* console; that is normal) |

Checks: `mvn -q -f backend/pom.xml test`, then `npm run lint` and `npm run build` in `frontend/`.

## Database

There are **two separate PostgreSQL databases**. They are never joined.

| Database | Owner | Holds | Where |
| --- | --- | --- | --- |
| `keycloak-db` | Keycloak | Accounts, password hashes, roles, sessions, realm settings | Docker only (not published to the host) |
| App database (`farmora` locally, `neondb` on Neon) | Farmora API | Everything Farmora itself stores (below) | `app-db` container on port 5433, or Neon |

The app never reads Keycloak's tables. It gets users from tokens and from the Keycloak Admin API.

### Choosing the app database

The API reads `APP_DB_URL`, `APP_DB_USER` and `APP_DB_PASSWORD` from `backend/.env` (ignored by git) or from the environment.

- **Local (default):** leave them unset. The API uses `jdbc:postgresql://localhost:5433/farmora` (the `app-db` container).
- **Shared (Neon):** set the JDBC form of the Neon connection, with pooling turned off:
  `jdbc:postgresql://<host>.neon.tech/neondb?sslmode=require&channelBinding=require`, plus the user and password on their own lines.
  - Share the credentials privately and never commit them.
  - With Neon, only `keycloak-db` and `keycloak` need to run in Docker.

### Tables today

```mermaid
erDiagram
    app_user {
        varchar keycloak_id PK "token sub"
        varchar username
        varchar email
        varchar first_name
        varchar last_name
        boolean email_verified
        varchar account_type "BUYER | SUPPLIER"
        varchar roles "CSV of Farmora roles"
        boolean enabled
        timestamptz registered_at
        timestamptz first_seen_at "null until first visit"
        timestamptz last_seen_at
        timestamptz synced_at
    }
    product {
        bigserial id PK
        varchar name UK
        varchar name_vi
        varchar category FK "crop_category"
        bigint default_unit_id FK
        smallint shelf_life_days
        boolean active
        integer sort_order
    }
    announcement {
        bigserial id PK
        varchar message
        varchar tone "INFO | WARNING | URGENT"
        varchar audiences "CSV"
        timestamptz starts_at
        timestamptz ends_at
        boolean active
    }
    platform_setting {
        varchar setting_key PK
        numeric setting_value
    }
    site_content {
        varchar content_key PK
        text content_value
    }
```

| Table | Purpose | Written by |
| --- | --- | --- |
| `app_user` | Everyone with a Farmora account. Keyed by the **Keycloak id**, which stays the same if a username changes. No passwords. | `GET /api/me` at each sign-in; `POST /api/admin/users/sync` (Keycloak Admin API) |
| `product` | Crop catalog (M02 CROP_TYPE) used in plan, lot, demand and order forms and sheet imports. Products are switched off, never deleted. | Admin → Products |
| `crop_category`, `measurement_unit`, `variety`, `quality_standard`, `product_standard`, `quality_grade`, `quality_attribute`, `delivery_zone`, `product_zone` | M02 shared catalogs, seeded by V4 | Migrations (admin screens not built yet) |
| `announcement` | Messages from the admin, shown under the bell (on a banner for suppliers and the public site), with audience and time window | Admin → Announcements |
| `platform_setting` | Operating rules that differ from the default: confirmation window, session cut-off, B4–B8 deadlines, quantity tolerance, evidence size… | Admin → Operating rules |
| `site_content` | Landing-page text that differs from the default | Admin → Site content |

The configuration tables, along with the `updated_by` / `updated_at` columns they also carry, are described in [docs/admin](docs/admin/README.md#database).

Two design rules:

- `platform_setting` and `site_content` store **only overrides**. The defaults live in code (`PlatformRule.java`, `siteContent.ts`), so "restore default" deletes the row.
- `app_user` is the anchor for every future business table: anything owned by a person references `app_user.keycloak_id`.

### Migrations

Flyway applies the files in `backend/src/main/resources/db/migration/` when the API starts. Hibernate only checks the schema (`ddl-auto: validate`).

| Version | File | Adds |
| --- | --- | --- |
| V1 | `V1__site_configuration.sql` | `site_content`, `announcement`, `platform_setting`, `product` (+ seed) |
| V2 | `V2__app_user.sql` | `app_user` |
| V3 | `V3__app_user_keycloak_sync.sql` | Optional visit times; `enabled`, `registered_at`, `synced_at` |
| V4 | `V4__brd_alignment_and_catalogs.sql` | `PRODUCER` → `SUPPLIER`, `LOGISTICS` removed; old hold/deposit/cold-chain rule overrides deleted; `product.cold_chain` dropped; M02 catalogs with seed data |

Change the schema only with a **new** `V5__….sql`. Never edit an applied file: Flyway checksums them, and the API refuses to start. Never alter tables by hand on Neon either; the entity check fails at start-up. To try a migration safely, create a Neon branch and point `backend/.env` at it.

### Planned business tables

These are not built yet. The role areas still run on demo data.

| Table | For |
| --- | --- |
| `supplier_profile`, `production_area`, `buyer_profile`, verification history | B0 / B0-Buyer |
| `production_plan`, `supply_lot` (+ versions) | B1, B2 |
| `demand`, `proposal`, `award_allocation`; `auction`, `bid`, `auction_allocation`; `buy_order`, `sell_order`, `matching_session`, `match_result` | B3.1–B3.3 |
| `transaction`, `term_sheet` (+ versions), `contract`, `transportation_plan`, `shipment_tracking`, `incident`, `delivery_record`, `acceptance_record`, `discrepancy`, `settlement`, `payment_obligation`, `payment_record` | B4–B8 |
| `logistics_partner` | B5 directory |

The full model is in `../docs/data-specification`.

## Repository map

| Path | Contents |
| --- | --- |
| `frontend/src/components/screens/<Area>/` | One folder per area (Supplier, Buyer, Coordinator, Admin, LandingPage, Auth): pages, `sections/`, `data/` (demo data and logic), `styles/` |
| `frontend/src/lib/` | `keycloak.ts` (login, roles), `api.ts` (API calls), `verificationStore.ts` / `fulfilmentStore.ts` (shared demo state), `persist.ts` (localStorage), `site.ts` / `siteContent.ts` (admin configuration with defaults), `spreadsheet.ts` (Excel/CSV import) |
| `frontend/src/components/notifications/` | Notification bell and announcement banner, shared by all areas |
| `backend/src/main/java/com/agrisupply/platform/` | `config/` (security, role mapping), `controller/`, `service/`, `domain/` (entities), `repository/`, `dto/` |
| `backend/src/main/resources/` | `application.yml`, Flyway migrations |
| `docker/keycloak/` | Realm import, user profile, login theme, role-assigner extension |
| `compose.yml` | `keycloak-db`, `keycloak`, `app-db` |
| `docs/` | Handover documentation (below) |

## Documentation

| Doc | Read it for |
| --- | --- |
| [System flow and demo script](docs/system/README.md) | **Start here**: how the roles fit together and the order of the demo |
| [Local setup](docs/setup/README.md) | Running everything, ports, Keycloak first-time steps, Neon, troubleshooting |
| [Authentication](docs/auth/README.md) | Keycloak, tokens, role routing, the role-assigner extension |
| [Admin area](docs/admin/README.md) | Admin pages, the API, the database in detail, the user sync |
| [Supplier](docs/supplier/README.md) · [Buyer](docs/buyer/README.md) · [Coordinator](docs/coordinator/README.md) | Each role's screens and flow |
| [Policies](docs/policy/README.md) | The user-facing rules the AI assistant answers from |

## Next steps

1. **Verification and supply in the database.** APIs for B0, B1 and B2, then switch the supplier, buyer and coordinator areas from demo data to the API.
2. **The three mechanisms on the server**, including the matching engine and the confirmation deadlines.
3. **Transactions B4–B8** on the same model, with file storage for documents and evidence.
4. **Shared environments.** One Keycloak for the whole team; today each person's local Keycloak feeds the shared Neon `app_user` table. A hosted frontend and API.
5. Smaller items: admin screens for the M02 catalogs, history and undo for admin changes, a scheduled user sync, and marking users deleted in Keycloak.
