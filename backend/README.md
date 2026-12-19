# Backend API

Spring Boot REST API of Farmora: site configuration and users, entity verification (B0), production plans (B1), supply lots (B2), the lot market, notifications and the assistant proxy (chat, page actions, voice input).

## Requirements

- JDK 21
- Maven 3.9+
- Keycloak and PostgreSQL from `compose.yml` at the repository root

## Run

From this directory:

```powershell
Copy-Item .env.example .env   # optional: local settings, git-ignored
mvn spring-boot:run
```

The API starts at `http://localhost:8082`. Check it with `GET /api/health`. Settings come from environment variables, from `backend/.env` when present (see [.env.example](.env.example)). The API reads that file whether it is started from `backend/` or from the repository root.

Checks: `mvn -q test`. No database, Keycloak or AI service is needed. `target/site/jacoco/index.html` holds the coverage report.

## Endpoints

| Path | Who | What |
| --- | --- | --- |
| `/api/public/**` | Anyone | Site text, rules, products and announcements |
| `/api/me`, `/api/me/verification`, `/api/notifications` | Signed in | Sign-in record, verification status, server notices |
| `/api/supplier/**` | `SUPPLIER` | Profile and production areas (B0), plans (B1), lots (B2) |
| `/api/buyer/**` | `BUYER` | Business profile and verification (B0-Buyer) |
| `/api/market/lots` | Signed in | Lots open for sale |
| `/api/coordinator/verification/**` | `COORDINATOR` | Verification queue, review and decisions |
| `/api/geo/**` | Signed in | Address suggestions (Goong) |
| `/api/assistant/chat`, `/step`, `/transcribe` | Signed in | Proxy to the AI service. `transcribe` takes one recorded question (WAV, WebM, Ogg or MP4, up to 2 MB) and returns its text. |
| `/api/admin/**` | `ADMIN` | Site content, announcements, rules, products, users |

## Database

Flyway applies `src/main/resources/db/migration/` at start-up. Hibernate only validates the schema.

| Version | Adds |
| --- | --- |
| V1 `core` | `app_user` (with `phone`), site configuration, `product` and the M02 catalogs (+ seed) |
| V2 `entity_verification` | Supplier, production areas, buyer, documents, decisions and history (SRD-01) |
| V3 `declared_documents` | Documents declared as typed fields instead of files |
| V4 `area_essentials` | Production areas verified on their essentials. The crop calendar moves to planning. |
| V5 `supply_management` | `production_plan`, `supply_lot` with quality, terms, versions and quantity events, `notification` |

`db/seed/R__demo_data.sql` loads local demo data. Its accounts match the Keycloak test users. Leave the seed out in production with `FLYWAY_LOCATIONS=classpath:db/migration`.

**The migrations were rebuilt.** A database migrated with the earlier V1–V3 files (`site_configuration`, `app_user`, `app_user_keycloak_sync`) does not validate. Reset it before the first start: run `docker compose down -v` at the repository root (this also resets Keycloak), or use a new Neon branch.

Change the schema only with a new `V6__….sql`. Never edit an applied file.

Evidence files are stored on disk in `APP_STORAGE_DIR` (default `./data/uploads`), not in the database.

## Package layout

- `config`: security, role mapping, scheduling
- `controller`: REST endpoints
- `dto`: request and response models
- `domain`: entities and enums
- `exception`: problem details for validation errors
- `repository`: data access
- `service`: business rules (verification, plans, lots, assistant)

More: [docs/setup](docs/setup/README.md), [docs/auth](docs/auth/README.md), [docs/admin](docs/admin/README.md).
