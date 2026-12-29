"""search_local: the user's own records of one kind, filtered and cut down for the model to read and cite.

TODO:
- Which kinds each role may ask for (to decide). The role areas of the web app show, for producers: batches,
  auctions, orders and deliveries; for buyers: buy orders, demands, auctions, transactions and deliveries;
  coordinators, logistics and admins have their own pages.
- Filters the model may pass (product, status, date range) and how they map to the API's parameters.
- Keep only the fields needed to answer, and cap the number of rows, so the prompt stays small.
- Number each record so the answer can cite it, as SourceBook does for policy passages.
"""


def search_local(kind: str, filters: dict, user: str, role: str | None) -> list[dict]:
    """The records of `kind` that belong to `user`, newest first."""
    raise NotImplementedError("Local search is not implemented yet; see the TODO at the top of this file.")
