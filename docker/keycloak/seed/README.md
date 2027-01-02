# Test accounts

`test-users.json` adds the accounts of the seed data to the `agri-platform` realm, on top of the three demo accounts of
the realm import. Each holds one Farmora role (one account, one role) and has the same fixed id as its row in the app
database, so the sample data belongs to it.

| Role | Accounts | Sign in with (all end in `@farmora.local`) |
| --- | --- | --- |
| ADMIN | 1 | `tien.admin` |
| COORDINATOR | 50 | `tien.dieuphoi`, `dp02` to `dp50` |
| SUPPLIER | 50 | `tien.ncc`, `ncc02` to `ncc50` |
| BUYER | 50 | `tien.mua`, `mua02` to `mua50` |

The realm uses the email address as the username.

Passwords: the four `tien.*` demo accounts have the password written in `test-users.json`; all the others use
`Test@1234`. These are local sample accounts only: never load this file into a server that other people can reach.

The four demo accounts are the ones to show the product with: `tien.ncc` (verified supplier) and `tien.mua` (verified
buyer) each have about twenty orders and trade with each other, `tien.dieuphoi` has a queue of profiles waiting for a
decision. Suppliers and buyers `02` to `36` are verified, `37` to `43` are waiting, `44` to `46` were sent back,
`47` and `48` were rejected, `49` and `50` have not sent a profile.

Load the accounts once the realm exists, from the repository root:

```powershell
docker compose cp docker/keycloak/seed/test-users.json keycloak:/tmp/test-users.json
docker compose exec keycloak /opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user admin --password admin
docker compose exec keycloak /opt/keycloak/bin/kcadm.sh create partialImport -r agri-platform -s ifResourceExists=SKIP -o -f /tmp/test-users.json
```

The app database already has these accounts (the Flyway seed inserts them), so no sync is needed.
