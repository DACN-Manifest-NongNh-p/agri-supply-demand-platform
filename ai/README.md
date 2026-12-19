# Farmora AI service

Python (FastAPI) service behind the Spring Boot API (`backend/`): builds the knowledge index the assistant
answers from, searches it, runs the Gemini agent and transcribes voice input. The browser never calls it
directly — the API checks the Keycloak token, applies the rate limit and forwards.

```
Frontend chat ─▶ Spring Boot (JWT, rate limit, user role) ─▶ ai service ─▶ Elasticsearch
                                                                     ├─▶ Gemini
                                                                     └─▶ Whisper (local, voice input)
```

The backend and frontend work without this service; only the assistant chat and voice input fail.

## Layout

| Path | Purpose |
|---|---|
| `app/main.py` | FastAPI app and endpoints: `/health`, `/ingest`, `/search`, `/chat`, `/agent/step`, `/transcribe` |
| `app/config.py` | Settings from environment variables |
| `app/es.py` | Shared Elasticsearch client |
| `app/ingest/` | Knowledge pipeline: load → chunk → embed → index |
| `app/retrieval/` | Hybrid search filtered by role |
| `app/agent/` | Gemini prompts, tools and tool-calling loop |
| `app/speech/` | Speech to text with a local Whisper model (faster-whisper); the audio is not stored |
| `eval/` | Question set for measuring retrieval and answers, and the agent's first-step check |
| `scripts/sync_farmora_docs.py` | Copies the BRDs into `docs/policy/business/` (coordinators and admins only) |
| `tests/` | `pytest` tests (`pip install -r requirements-dev.txt`) |

The indexed policies live in the repository's `docs/policy/` (`README.md` and `_original/` are skipped). The Elasticsearch image with the `analysis-icu` plugin is `docker/elasticsearch/`.

What goes where: written guides and policies are indexed here. Numbers an admin can change
(operating rules) are read live from the API, and per-user data (orders, bids) is
never indexed — the agent reads it through API tools.

## Run with Docker

From the repository root (copy `.env.example` to `.env` and add `GEMINI_API_KEY` first):

```bash
docker compose up -d --build elasticsearch ai
curl http://localhost:8000/health
```

Elasticsearch is on `http://localhost:9200`. To browse it in Kibana: `docker compose --profile dev up -d kibana`,
then open `http://localhost:5601`.

The first start downloads the embedding model (about 2 GB, kept in the `ai-models` volume or in `HF_CACHE_DIR`)
and indexes `docs/policy`. The Whisper model is downloaded on the first voice question. Elasticsearch needs about
1 GB of memory (`ES_JAVA_OPTS`).

Start the API (`backend/`) too if the live operating rules should be indexed; the container reaches it at
`SITE_API_URL` (default `http://host.docker.internal:8082`).

## Run on the host

```bash
cd ai
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

Run it from `ai/`: `.env` and `DOCS_DIR=../docs` are relative to the working directory.
Elasticsearch still runs in Docker (`docker compose up -d elasticsearch`).

## Configuration

| Variable | Meaning | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini key (secret) | — |
| `GEMINI_MODEL` | Gemini model | `gemini-3.5-flash-lite` |
| `ES_URL`, `ES_INDEX` | Elasticsearch and the index alias | `http://localhost:9200`, `policy` |
| `EMBEDDING_MODEL` | sentence-transformers model; changing it needs `POST /ingest` | `BAAI/bge-m3` |
| `DOCS_DIR` | Folder whose `policy/` subfolder is indexed | `../docs` (compose: `/knowledge/docs`) |
| `SITE_API_URL` | Spring API, for `GET /api/public/site` | `http://localhost:8082` |
| `AUTO_INGEST` | `always`, `missing` or `off`: index on start-up | `off` in the app, `missing` in compose |
| `STT_MODEL`, `STT_COMPUTE_TYPE`, `STT_MAX_SECONDS` | Whisper model, precision and longest recording | `small`, `int8`, `30` |

## Deployment

`Dockerfile` builds an image with `app/`. Mount the repository's `docs/` at `/knowledge/docs`, as `compose.yml` does.
Give it `ES_URL` (an Elasticsearch 8.x with the `analysis-icu` plugin, e.g. the image from `elasticsearch/`),
`GEMINI_API_KEY`, `SITE_API_URL` and a persistent volume at `/models` for the embedding model.

**Security:** do not publish this service to the internet. Its endpoints, `/ingest` included, have no
authentication; only the Spring API should reach it, on a private network, through its `AI_SERVICE_URL`.
The single-node Elasticsearch in `compose.yml` has security switched off and is for local development only.

Resources: CPU-only torch; plan for roughly 3 GB of memory for the service with the model loaded, plus Elasticsearch.
