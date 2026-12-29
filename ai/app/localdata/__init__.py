"""Local search for Agent 3 (Data): the signed-in user's own records (lots, orders, bids, deliveries) read through
the Spring business API with the user's identity, so Spring's own checks decide what they may see. Personal data
never goes into the shared knowledge index. It is the "Local data" source in the MCP Server box of the agent
architecture.

Status: skeleton. Spring has no business-data endpoints yet (only site, products, announcements, users and the
assistant), so there is nothing to call until the B0–B8 APIs exist (report chapter 9 plans the data agent after
the business functions).

Planned modules:
- client.py    the HTTP calls to the Spring business API, on behalf of one user
- search.py    search_local(kind, filters, user, role): the user's records of one kind, made short for the model

TODO, wiring it in once the API exists:
- app/config.py         local_search_enabled (off by default); the API address is the existing site_api_url
- app/agent/tools.py    a SEARCH_LOCAL declaration; run_tool needs the user as well as the role
- app/agent/step.py     pass turn.user to run_tool. /chat (loop.py) gets no user from Spring today, so local search
                        works only in /agent/step unless AiChatRequest gains the user too
- app/agent/prompts.py  when to look up the user's own data rather than the policies
"""
