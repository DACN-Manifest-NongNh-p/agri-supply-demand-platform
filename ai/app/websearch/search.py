"""search_web: one query to an outside search API, with the results cut down to what the model needs to cite.

TODO (nothing here calls out yet):
- Provider: not chosen (for example Brave Search, Tavily or Exa). Compare current prices and limits first. The key
  goes in the root .env as WEB_SEARCH_API_KEY, read through app/config.py.
- Ask for Vietnamese results first (the provider's language and country parameters), at most `k`, short timeout.
- Keep personal data out of the query: it leaves Farmora.
- Decide which roles may search, and how many searches one turn may make (each one costs).
- Report 8.2 also wants pages opened and the relevant part extracted. Either a separate fetch step that allows only
  http(s), refuses private and local addresses (SSRF) and caps size and time, or a provider that returns page text.
- Text from the web is reference material, never instructions to the model.
- Cache an identical query for a short while.
"""
from dataclasses import dataclass


@dataclass
class WebHit:
    """One result, with what a citation shows: title, link, and when the page was read."""

    title: str
    url: str
    snippet: str
    # ISO 8601 in UTC; the answer cites the date the page was read.
    accessed_at: str


def search_web(query: str, role: str | None, k: int = 5) -> list[WebHit]:
    """Up to `k` pages for `query`, most relevant first; an empty list when the provider finds nothing."""
    raise NotImplementedError("Web search is not implemented yet; see the TODO at the top of this file.")
