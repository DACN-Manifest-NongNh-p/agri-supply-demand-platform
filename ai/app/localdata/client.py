"""Calls to the Spring business API on behalf of one user.

TODO:
- How the AI service acts for the user. Spring sends only `user` and `role` today, no token. Options to decide:
  (a) Spring forwards the user's access token with each step, and this client sends it on;
  (b) an internal Spring endpoint that takes a service secret plus the user id and applies the same checks;
  (c) Spring runs the lookup itself and returns the rows, the way the browser runs the page actions.
- Endpoints: none yet (the B0–B8 modules are not on the server); list them here once they exist.
- Base URL: settings.site_api_url. Short timeout; on an error, say so instead of guessing.
"""


def fetch_records(kind: str, filters: dict, user: str) -> list[dict]:
    """The records of one kind that belong to `user`, as the business API returns them."""
    raise NotImplementedError("The Spring business API for local search does not exist yet.")
