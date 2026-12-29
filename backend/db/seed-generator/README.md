# Seed generator

Builds the demo data in `backend/src/main/resources/db/seed/R__seed_*.sql` from the schema in `db/migration/V1__farmora_schema.sql`.

```
cd backend/db/seed-generator
PYTHONIOENCODING=utf-8 py -3.13 gen_seed.py
```

- `vocab.py`: provinces, products, varieties, units, standards, names and price ranges.
- `gen_seed.py`: catalogs, accounts, verification, supply plans and lots.
- `trading.py`: demands and proposals, auctions, matching sessions and orders.
- `fulfilment.py`: term sheets, contracts, transport, delivery, acceptance and settlement.
- `finish.py`: lot quantity replay, system data and the SQL writer.
- `schema.py`: reads the DDL and checks every row (columns, NOT NULL, lengths, types, keys, foreign keys, CHECK rules) before the files are written.

Output is deterministic (fixed ids from `uuid5`). Accounts with ids `f0a7a000-0000-4000-8000-0000000000NN` match the Keycloak test users.
