# Farmora: Agri Supply-Demand Platform

Farmora is a B2B platform that connects agricultural **supply** (supply lots from verified suppliers: farm households, cooperatives, businesses) with **demand** (businesses that buy produce).

- Buyers and suppliers trade through three mechanisms: buyer-led procurement, supplier-led auction, or order matching by session.
- Every confirmed result becomes a transaction. It is followed through term sheet, contract, transportation, acceptance, settlement and payment tracking.
- Coordinators verify the parties, follow the transactions and handle the cases.

The business flows B0–B8 are specified in the BRDs (`docs/analysis` of the Farmora documentation).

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
| Admin area: page text, announcements, operating rules, product catalog, users | **Real**: Spring Boot API + PostgreSQL |
| Verification of suppliers, production areas and buyers (B0, B0-Buyer), with documents, coordinator decisions and history | **Real**: API + PostgreSQL |
| Production plans (B1), supply lots (B2), the lot market, server notices | **Real**: API + PostgreSQL |
| Demands, auctions, buy and sell orders, matching sessions (B3), transactions B4–B8, cases | **UI on demo data in the browser**, kept in localStorage and shared between tabs of one browser |
| Assistant chat, page actions and voice input | **Real** when the API and the AI service are running |

## Roles

| Role | How you get it | Lands on | Does |
| --- | --- | --- | --- |
| Supplier | Sign-up (account type) | `/supplier` | Gets verified with production areas, plans production, creates supply lots, sells through proposals, auctions or sell orders, completes term sheets, confirms payments received |
| Buyer | Sign-up (account type) | `/buyer` | Gets verified, buys through demands, auction bids or buy orders, confirms contracts, records acceptance and payments |
| Coordinator | Granted by an admin in Keycloak | `/coordinator` | Verifies suppliers, production areas and buyers; monitors sessions and transactions; keeps the logistics directory; handles cases |
| Admin | Granted by an admin in Keycloak | `/admin` | Changes site text, announcements, rules and products; sees all users |

Logistics partners have no account: they are entries in the coordinator's directory. Old `/producer/*` links redirect to `/supplier`.

Accounts:
- **Demo accounts** from the realm import: `farmora.supplier` / `Supplier@123`, `farmora.buyer` / `Buyer@123`, `farmora.coordinator` / `Coordinator@123`.
- **Admin account**: created with the commands in [docs/auth](docs/auth/README.md#pre-provisioned-admin-account).
- **Test accounts** matching the backend's demo verification data: [docker/keycloak/seed](docker/keycloak/seed/README.md) (password `Test@1234`).
- **Keycloak console** (`http://localhost:8081`): `admin` / `admin` from `.env`.

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|"React SPA :5173"| FE[frontend/]
    FE -->|"login (OIDC + PKCE)"| KC[Keycloak :8081<br/>docker/keycloak]
    FE -->|"REST + Bearer JWT"| API[Spring Boot API :8082<br/>backend/]
    API -->|"validates JWT"| KC
    API -->|"Admin API, read-only<br/>(farmora-api service account)"| KC
    API -->|"chat, page actions, voice"| AI[AI service :8000<br/>ai/]
    AI -->|"GET /api/public/site"| API
    AI --- ES[(Elasticsearch :9200)]
    KC --- KDB[(keycloak-db<br/>PostgreSQL)]
    API --- ADB[(app database<br/>app-db :5433 or Neon)]
    API --- S3[(MinIO :9000<br/>evidence files)]
```

| Layer | Stack | Folder |
| --- | --- | --- |
| Frontend | React 19, Vite 8, TypeScript, React Router 7, keycloak-js | `frontend/` |
| API | Spring Boot 3.5 (Java 21), OAuth2 resource server, Spring Data JPA, Flyway | `backend/` |
| Identity | Keycloak 26 with the Farmora login theme and a role-assigner extension | `docker/keycloak/` |
| App database | PostgreSQL 16: local `app-db` container, or a shared Neon project | `backend/src/main/resources/db/` |
| Object storage | MinIO (Silo, a maintained fork) for evidence files | `compose.yml`, `DocumentStorage` |
| Assistant | FastAPI, Elasticsearch, Gemini, local Whisper for voice input | `ai/`, policies in `docs/policy/` |

Some rules hold across all layers:

- The API trusts **only the token** for who the user is (`sub`, `preferred_username`, realm roles). It never trusts ids sent in a request body.
- `/api/public/**` is open.
- `/api/admin/**` needs `ROLE_ADMIN`, checked twice: in `SecurityConfig` and with `@PreAuthorize`.
- `/api/supplier/**`, `/api/buyer/**` and `/api/coordinator/**` need the matching role.
- Every other `/api/**` needs a valid token.
- Errors come back as problem details with a readable `detail`.
- The browser never calls the AI service; `/api/assistant/**` proxies it with authentication and rate limiting.

## Run it locally

You need Docker Desktop, JDK 21, Maven 3.9+ and Node 20.19+ (or 22.12+). The full guide, with troubleshooting, is in [docs/setup](docs/setup/README.md).

```powershell
# 1. Config
Copy-Item .env.example .env                       # add GEMINI_API_KEY for the assistant
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item backend/.env.example backend/.env       # leave the APP_DB_* lines commented to use the local app-db

# 2. Keycloak, PostgreSQL, MinIO, Elasticsearch and the AI service
docker compose up -d --build

# 3. API (from backend/)
mvn spring-boot:run

# 4. Frontend (from frontend/)
npm install
npm run dev
```

**Coming from the earlier version of this repository:** the Flyway migrations and the realm import were rebuilt for the BRD roles. Reset the local data once with `docker compose down -v` before step 2. This deletes the local Keycloak users and the app database.

| URL | What |
| --- | --- |
| http://localhost:5173 | The app |
| http://localhost:8082/api/health | API health |
| http://localhost:8081 | Keycloak (its root opens the *master* console; that is normal) |
| http://localhost:8000/health | AI service health |
| http://localhost:9001 | MinIO console (`farmora` / `farmora-local-secret` unless changed in `.env`) |

`docker compose --profile app up -d --build` also builds and starts the API (`api`) and the production frontend (`web`, nginx) in containers.

Checks: `mvn -q -f backend/pom.xml test`, then `npm run lint`, `npm run build` and `npm test` in `frontend/`.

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

| Group | Tables | Written by |
| --- | --- | --- |
| Users | `app_user`: everyone with a Farmora account, keyed by the **Keycloak id**, with phone. No passwords. | `GET /api/me` at each sign-in; `POST /api/admin/users/sync` |
| Site configuration | `site_content`, `announcement`, `platform_setting` | Admin pages |
| M02 catalogs | `product`, `crop_category`, `measurement_unit`, `variety`, `quality_standard`, `product_standard`, `quality_grade`, `quality_attribute`, `delivery_zone`, `product_zone` | Migrations (seed); Admin → Products |
| M03 supplier | `supplier`, `production_area`, `production_area_crop`, `verification_document`, `verification_record` (+ `_document`) | `/api/supplier/**`, `/api/coordinator/verification/**` |
| M04 buyer | `buyer`, `buyer_procurement_category`, `buyer_preferred_region`, `buyer_verification_document`, `buyer_verification_record` (+ `_document`) | `/api/buyer/**`, `/api/coordinator/verification/**` |
| Verification history | `coordinator`, `verification_event` | Verification services |
| Supply | `production_plan`, `production_plan_change`, `supply_lot` with `_quality`, `_standard`, `_evidence`, `_terms`, `_version`, `_quantity_event` | `/api/supplier/plans`, `/api/supplier/lots`, lot expiry job |
| Notices | `notification` | Supply and verification services; `/api/notifications` |

Three design rules:

- `platform_setting` and `site_content` store **only overrides**. The defaults live in code (`PlatformRule.java`, `siteContent.ts`), so "restore default" deletes the row.
- `app_user` is the anchor for every business table: anything owned by a person references `app_user.keycloak_id`.
- Decision records and the verification history are append-only: database triggers refuse UPDATE and DELETE on them. Evidence files are kept in MinIO, not in the database.

Details: [docs/admin](docs/admin/README.md#database) and [backend/README.md](backend/README.md#database).

### Migrations

Flyway applies `backend/src/main/resources/db/migration/` when the API starts, then the local demo data in `db/seed/` (leave it out in production with `FLYWAY_LOCATIONS=classpath:db/migration`). Hibernate only checks the schema (`ddl-auto: validate`).

| File | Holds |
| --- | --- |
| `db/migration/V1__farmora_schema.sql` | The whole schema: each table with its keys, checks, triggers and indexes in one block |
| `db/seed/R__seed_farmora.sql` | Local sample data for every table, with fixed ids and dates relative to the day it is loaded |

Change the schema only with a **new** `V2__….sql`. Never edit an applied file: Flyway checksums them, and the API refuses to start. A database migrated with older files has to be emptied first:

```powershell
docker compose exec app-db psql -U farmora -d farmora -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
```

Never alter tables by hand on Neon; the entity check fails at start-up. To try a migration safely, create a Neon branch and point `backend/.env` at it.

Load the sample accounts into Keycloak with [docker/keycloak/seed](docker/keycloak/seed/README.md). The sample photos and documents in `docker/minio/seed/` are copied into MinIO by `minio-init`.

## Repository map

| Path | Contents |
| --- | --- |
| `frontend/src/components/screens/<Area>/` | One folder per area (Supplier, Buyer, Coordinator, Admin, LandingPage, Auth): pages, `sections/`, `model/` or `data/` (demo data and rules), `styles/` |
| `frontend/src/components/workspace/` | `AreaTopBar`: the top bar of the supplier and buyer areas, with menus for groups of pages |
| `frontend/src/components/lifecycle/` | Transaction lifecycle, term sheet and contract pages (B4–B8) |
| `frontend/src/components/chatbot/` | Assistant chat, page actions and voice input |
| `frontend/src/lib/` | `keycloak.ts` (login, roles), `api.ts` (API calls), `verification/` and `supply/` (API clients), `fulfilmentStore.ts` (shared demo state of transactions), `site.ts` / `siteContent.ts` (admin configuration with defaults) |
| `backend/src/main/java/com/agrisupply/platform/` | `config/` (security, role mapping), `controller/`, `service/`, `domain/`, `repository/`, `dto/`, `exception/` |
| `backend/src/main/resources/` | `application.yml`, Flyway migrations, demo seed |
| `ai/` | AI service: ingest, retrieval, Gemini agent, speech to text, evaluation |
| `docker/keycloak/` | Realm import, user profile, login theme, role-assigner extension, test accounts |
| `docker/elasticsearch/` | Elasticsearch image with the `analysis-icu` plugin |
| `compose.yml` | `keycloak-db`, `keycloak`, `app-db`, `minio`, `minio-init`, `elasticsearch`, `ai`; `api` and `web` with profile `app`; `kibana` with profile `dev` |
| `docs/` | Handover documentation (below) and `docs/policy/`, the policies the assistant answers from |

## Documentation

| Doc | Read it for |
| --- | --- |
| [System flow and demo script](docs/system/README.md) | **Start here**: how the roles fit together and the order of the demo |
| [Local setup](docs/setup/README.md) | Running everything, ports, Keycloak first-time steps, Neon, troubleshooting |
| [Authentication](docs/auth/README.md) | Keycloak, tokens, role routing, the role-assigner extension |
| [Admin area](docs/admin/README.md) | Admin pages, the API, the database in detail, the user sync |
| [Supplier](docs/supplier/README.md) · [Buyer](docs/buyer/README.md) · [Coordinator](docs/coordinator/README.md) | Each role's screens and flow |
| [AI service](ai/README.md) · [Policies](docs/policy/README.md) | The assistant, its knowledge base and how to write a policy |
| [Backend](backend/README.md) | Endpoints, migrations, package layout |

## Next steps

1. **Trading in the database.** Tables and APIs for demands and proposals, auctions and bids, buy and sell orders (B3), then switch the supplier and buyer areas from demo stores to the API.
2. **Matching on the server.** Sessions at the configured times, uniform clearing price per group, price–time priority, match results with their confirmation deadline.
3. **Transactions B4–B8** on the same model: term sheet, contract, transportation plan and tracking, acceptance, settlement and payment records.
4. **Shared environments.** One Keycloak for the whole team, a hosted frontend and API.
5. Smaller items:
   - a new evaluation set for the assistant (`ai/eval/questions.jsonl` was written for the earlier policies);
   - dark mode for the verification pages;
   - a scheduled user sync.
