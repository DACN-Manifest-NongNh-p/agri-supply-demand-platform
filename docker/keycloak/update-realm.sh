#!/bin/bash
# Brings a realm imported earlier up to date with realms/agri-platform-realm.json (PUB-02 sign-up, PUB-03 log-in).
# A new Keycloak database does not need it: the import already has these settings. Safe to run again.
#   docker compose cp docker/keycloak/update-realm.sh keycloak:/tmp/update-realm.sh
#   docker compose exec keycloak bash /tmp/update-realm.sh
# Mail settings (SMTP_*) are not touched: set them in the Admin Console, Realm settings, Email.
set -euo pipefail

REALM=agri-platform
FLOW="farmora registration"
FLOW_PATH="authentication/flows/farmora%20registration"
KC=/opt/keycloak/bin/kcadm.sh

"$KC" config credentials --server http://localhost:8080 --realm master \
  --user "${KC_BOOTSTRAP_ADMIN_USERNAME:-admin}" --password "${KC_BOOTSTRAP_ADMIN_PASSWORD:-admin}"

# Registration flow: a copy of the built-in one, with the consent to the terms checked by the server.
if ! "$KC" get authentication/flows -r "$REALM" --fields alias | grep -q "\"$FLOW\""; then
  "$KC" create authentication/flows/registration/copy -r "$REALM" -s "newName=$FLOW"
fi
terms=$("$KC" get "$FLOW_PATH/executions" -r "$REALM" --fields id,providerId --format csv --noquotes |
  grep ',registration-terms-and-conditions' | cut -d, -f1)
# Priority 70 keeps it after the step that creates the user, on whom the time of the consent is stored.
"$KC" update "$FLOW_PATH/executions" -r "$REALM" -b "{\"id\": \"$terms\", \"requirement\": \"REQUIRED\", \"priority\": 70}"

# The time of the consent is stored only while this action is on; it is not asked again after sign-up.
"$KC" update authentication/required-actions/TERMS_AND_CONDITIONS -r "$REALM" -s enabled=true -s defaultAction=false

"$KC" update "realms/$REALM" \
  -s registrationEmailAsUsername=true -s 'passwordPolicy=length(8)' -s "registrationFlow=$FLOW" \
  -s internationalizationEnabled=true -s 'supportedLocales=["vi","en"]' -s defaultLocale=vi \
  -s rememberMe=false -s bruteForceProtected=true -s permanentLockout=false -s failureFactor=5 \
  -s waitIncrementSeconds=900 -s maxFailureWaitSeconds=900 -s ssoSessionIdleTimeout=1800 \
  -s loginTheme=farmora -s emailTheme=farmora

"$KC" update users/profile -r "$REALM" -f /opt/keycloak/user-profile.json

client=$("$KC" get clients -r "$REALM" -q clientId=farmora-web --fields id --format csv --noquotes)
"$KC" update "clients/$client" -r "$REALM" -s "baseUrl=${FRONTEND_URL:-http://localhost:5173}"

echo "Realm $REALM is up to date."
