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

| File | Holds |
| --- | --- |
| `V1__farmora_schema.sql` | The whole schema: each table with its keys, checks, triggers and indexes in one block |

`db/seed/R__seed_farmora.sql` loads local sample data for every table. Its accounts match the Keycloak test users ([docker/keycloak/seed](../docker/keycloak/seed/README.md)), and its files are the ones in `docker/minio/seed/`. Dates are relative to the day of loading, so open auctions and demands run out after a while; empty the database and restart the API to get them back. Leave the seed out in production with `FLYWAY_LOCATIONS=classpath:db/migration`.

A database migrated with older files does not validate. Empty it before the first start (from the repository root), or use a new Neon branch:

```powershell
docker compose exec app-db psql -U farmora -d farmora -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
```

Change the schema only with a new `V2__….sql`. Never edit an applied file.

Evidence files are stored in MinIO, not in the database; the database keeps their key.

## Object storage

`DocumentStorage` keeps evidence files in the private MinIO bucket of `compose.yml` (`MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`). Files have no public address: they are downloaded through the API after its permission checks. The API starts without MinIO, but uploads and downloads then answer 503. The files the seed data names are in `docker/minio/seed/`; `minio-init` copies them into the bucket (`docker compose up minio-init`).

Check it against the running container (stores, reads and deletes one small file), from `backend/` in PowerShell:

```powershell
docker compose up -d minio minio-init
$env:MINIO_LIVE_TEST = "true"
mvn test "-Dtest=DocumentStorageTest"
Remove-Item Env:MINIO_LIVE_TEST
```

## Package layout

- `config`: security, role mapping, scheduling
- `controller`: REST endpoints
- `dto`: request and response models
- `domain`: entities and enums
- `exception`: problem details for validation errors
- `repository`: data access
- `service`: business rules (verification, plans, lots, assistant)

More: [setup](../docs/setup/README.md), [auth](../docs/auth/README.md), [admin](../docs/admin/README.md).
