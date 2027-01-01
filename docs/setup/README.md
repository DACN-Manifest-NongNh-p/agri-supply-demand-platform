# Local Setup and Run

Use this guide to run the React app, Spring Boot API, local Keycloak + PostgreSQL stack and the AI assistant service on Windows/PowerShell.

## Requirements

- Docker Desktop using Linux containers, with Docker Compose available
- JDK 21
- Node.js supported by the installed Vite 8 release (Node 20.19+ or 22.12+)
- Maven 3.9+

## 1. Configure local environment

From the repository root, copy the example files once:

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item backend/.env.example backend/.env
```

The examples use local-only defaults. `.env` configures Docker Compose (Keycloak, PostgreSQL, MinIO, Elasticsearch, AI service); `backend/.env` configures the Spring Boot API (database, Keycloak issuer, CORS origin, AI service URL, MinIO); `frontend/.env.local` configures the Keycloak URL, realm, client ID and API URL. Do not commit real secrets or expose the default admin credentials outside local development.

## 2. Start Keycloak and PostgreSQL

From the repository root:

```powershell
docker compose up -d --build
docker compose ps
```

`--build` builds the Keycloak image with the Farmora role-assigner extension (`docker/keycloak/Dockerfile`). Rebuild after changing anything under `docker/keycloak/extensions/`. The image also contains the login theme, the realm import and `user-profile.json`; Compose mounts the local folders over them so theme edits show without a rebuild.

Wait until `keycloak-db` and `app-db` are `healthy` and `keycloak` is `Up`. `app-db` is the API's own PostgreSQL database (site content, announcements, operating rules, product catalog), published on host port 5433; the API creates its tables with Flyway on first start. On first startup, Keycloak imports `docker/keycloak/realms/agri-platform-realm.json`, replacing `${FRONTEND_URL}` and `${KEYCLOAK_SYNC_CLIENT_SECRET}` with the values from `.env`. Open the admin console at `http://localhost:8081/admin`; default local credentials are `admin` / `admin` unless overridden in `.env`.

### Object storage (MinIO)

`minio` stores the uploaded evidence files. `minio-init` creates the private bucket `farmora-evidence` and exits, so `docker compose ps -a` shows it as `Exited (0)`. Without MinIO the API runs, but uploads and downloads answer 503.

- **Console:** `http://localhost:9001`, with `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` from `.env` (default `farmora` / `farmora-local-secret`).
- **API settings:** `MINIO_*` in `backend/.env`; the defaults match the container. Outside local development, use a key limited to this bucket instead of the root account.
- **Image:** MinIO no longer publishes its own images, so Compose uses `pgsty/silo`, a community-maintained fork with the same S3 API. Set `MINIO_IMAGE` in `.env` to use another one.
- **Start it alone:** `docker compose up -d minio minio-init`.

### Registration profile: phone and account type

The realm import contains the registration profile: a required Vietnamese phone number and the required `account_type` choice (Buyer / Supplier). A new Keycloak database needs no extra step. The phone number reaches the API as the `phone` claim.

### Update a realm imported earlier

Keycloak imports the realm only into an empty database. A realm that already exists needs this once after pulling the new sign-up and log-in pages (safe to run again):

```powershell
docker compose cp docker/keycloak/update-realm.sh keycloak:/tmp/update-realm.sh
docker compose exec keycloak bash /tmp/update-realm.sh
```

It sets the one-page registration with the consent to the terms, the 8-character password rule, the two languages, the lock after five wrong passwords, no "Remember me", the 30-minute session, the Farmora mail theme, the address of the site and the profile from `docker/keycloak/user-profile.json`. Accounts stay as they are; people who log in with an old username still can. The mail server is not changed: set it under **Realm settings → Email**.

Such a realm may also lack the `phone-claim` mapper of the `farmora-web` client; the simplest fix locally is a reset (`docker compose down -v`, see below), after which the import provides everything.

### Create the user-sync client (realms imported before it existed)

The admin's Users page reads every account through the Keycloak Admin API as the `farmora-api` service account, which has only `realm-management` → `view-users`.

- **New Keycloak database:** the client and its `view-users` role come with the realm import.
- **Realm imported earlier:** create the client once:

```powershell
docker compose exec keycloak /opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user admin --password admin
docker compose exec keycloak /opt/keycloak/bin/kcadm.sh create clients -r agri-platform -s clientId=farmora-api -s "name=Farmora API" -s enabled=true -s publicClient=false -s serviceAccountsEnabled=true -s standardFlowEnabled=false -s directAccessGrantsEnabled=false -s secret=farmora-api-local-secret
docker compose exec keycloak /opt/keycloak/bin/kcadm.sh add-roles -r agri-platform --uusername service-account-farmora-api --cclientid realm-management --rolename view-users
```

The API uses `KEYCLOAK_SYNC_CLIENT_ID` / `KEYCLOAK_SYNC_CLIENT_SECRET`, defaulting to `farmora-api` / `farmora-api-local-secret`. Outside local development, give the client a new secret and set it in `backend/.env` (and in `.env` for a fresh realm import).

The login theme and realm/client are imported from files. Because the Keycloak database persists, editing the realm import JSON does not overwrite an existing realm. Use the Admin Console or `kcadm.sh` for live realm changes. The theme directory is mounted with caching disabled for local development, so CSS/JS edits can be checked by refreshing the browser.

### Resetting after the SRD-01 rebuild

The Flyway migrations and the realm import were rebuilt from scratch for entity verification (SRD-01). A local setup created with the earlier files must start empty:

```powershell
docker compose down -v
docker compose up -d --build
```

This deletes the local Keycloak users and the app database. On Neon, point `APP_DB_URL` at a new branch or an emptied database: Flyway refuses to start on a database that holds the earlier migration history.

## 3. Start the Spring Boot API

Open a terminal at `backend/` and run:

```powershell
mvn spring-boot:run
```

The API listens on `http://localhost:8082`.

The API connects to its database using `APP_DB_URL`, `APP_DB_USER` and `APP_DB_PASSWORD`, read from `backend/.env` or from real environment variables (environment variables take precedence).

- **Local database (default):** leave the three variables unset. The API then uses `app-db` from step 2 at `jdbc:postgresql://localhost:5433/farmora`.
- **Shared Neon database:** uncomment the three `APP_DB_*` lines in `backend/.env` and fill them in. Get the host, user and password from Neon → Connect, with pooling turned off.
  - Use the JDBC form: `jdbc:postgresql://<host>/neondb?sslmode=require&channelBinding=require`, with the user and password on their own lines. Do not paste Neon's `postgresql://user:pass@…` string as the URL.
  - With Neon, `app-db` is not needed: run `docker compose up -d keycloak-db keycloak`.
  - Flyway creates the tables on the first start.
  - Share the password privately. `backend/.env` is ignored by git.

Verify the API's public health endpoint from another terminal:

```powershell
Invoke-RestMethod http://localhost:8082/api/health
```

Expected response:

```json
{"status":"UP"}
```

Port `8080` is not the host API port: it is Keycloak's port inside the Docker network. The machine running this project already had another process on host `8080`, so the Spring API is configured for `8082`. Keep `VITE_API_URL` and `server.port` in sync if changing it.

## 4. Start the React frontend and the AI service

- **Frontend:** open another terminal at `frontend/` and run `npm install`, then `npm run dev`. Vite uses strict port `5173`; open `http://localhost:5173`. Keycloak's client only allows the origin in `FRONTEND_URL`, and the API only accepts CORS from `APP_CORS_ALLOWED_ORIGIN`. Both default to `http://localhost:5173`; change them together if the frontend runs elsewhere (`FRONTEND_URL` only applies to a fresh realm import; on an existing realm edit the `farmora-web` client).
- **AI service:** `docker compose up -d` also starts `elasticsearch` and `ai` (set `GEMINI_API_KEY` in `.env`). Optional: without it everything works except the assistant chat and voice input. The API calls it at `AI_SERVICE_URL` (default `http://localhost:8000`).

A Farmora admin account is pre-provisioned for local development: username `farmora.admin`, temporary password `Admin@123` (you must change it on first login). See [Pre-provisioned admin account](../auth/README.md#pre-provisioned-admin-account), including the commands to create it on an existing database.

From the landing page, **Log in** and **Sign Up** go directly to Keycloak. Registration includes the required choice to sell or to buy. Forgot password uses Keycloak's reset flow; actual email delivery needs the `SMTP_*` values in `.env`.

## Ports

| Host port | Service | Notes |
| --- | --- | --- |
| `5173` | React / Vite | Keycloak redirect URI and backend CORS origin |
| `8081` | Keycloak | Docker maps host `8081` to container `8080` |
| `8082` | Spring Boot API | `server.port` in `backend/src/main/resources/application.yml` (or the `SERVER_PORT` environment variable) |
| `5432` | PostgreSQL (Keycloak) | Internal to Compose; not published to the host |
| `5433` | PostgreSQL (app, `app-db`) | The API's database; `docker compose down -v` also deletes it |
| `9000` | MinIO S3 API | Reachable from this computer only; `http://minio:9000` from sibling containers |
| `9001` | MinIO web console | Reachable from this computer only |
| `8080` | Keycloak container port | Use `http://keycloak:8080` from sibling containers or `http://localhost:8081` from the host |

## Verify and stop

Useful checks from the repository root:

```powershell
docker compose config --quiet
docker compose ps
mvn -q -f backend/pom.xml test
```

Frontend checks from `frontend/`:

```powershell
npm run build
npm run lint
```

Stop services but keep the database volume with:

```powershell
docker compose down
```

`docker compose down -v` deletes the Keycloak, app database and MinIO volumes, including local users, realm state and stored files. Use it only when intentionally resetting local data; the next start imports the realm (with its registration profile) again.

## Troubleshooting

- **Spring Whitelabel page at `localhost:8081`:** the request reached Spring instead of Keycloak. Confirm Compose maps `8081:8080` and do not set Spring to host port `8081`.
- **Backend fails with “Port already in use”:** check host port `8082`. The API is configured for `8082`; stop the process using that port or update both the backend and `VITE_API_URL`.
- **Keycloak login says invalid redirect URI:** use the Vite origin `http://localhost:5173`; update the `farmora-web` client if intentionally using another port.
- **Signup has no phone or account-type field:** the realm was imported before the profile was part of the import. Run `update-realm.sh` as above, or reset locally.
- **Forgot Password does not send an email:** no local mail server is included. Set `SMTP_*` in `.env` before the first import, or the realm's email settings afterwards.
- **API returns 401:** ensure the backend is running, initialize/login through the SPA, and call protected APIs through `apiFetch()` so it attaches a current Bearer token.