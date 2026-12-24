"""Tests for app/websearch, to write together with search.py. The search provider is replaced by a fake, so they
run offline and cost nothing.

TODO:
- each result carries a title, a link, a snippet and the time it was read; never more than k results
- a provider that finds nothing or fails gives an empty list or a clear error, never made-up results
- personal data in a query (a phone number, an email address) is removed or the query is refused
- page fetching, if added, refuses links that are not http(s) and private or local addresses
"""
