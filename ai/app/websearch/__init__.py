"""Web search for Agent 4 (Web Research): facts from outside Farmora's documents, such as market news or the
weather. It is the "Web search" source in the MCP Server box of the agent architecture.

Status: skeleton; nothing calls out yet. The chosen way is an outside search API behind our own `search_web`
tool (not the search built into Gemini), so results can be filtered and cited like the policy passages.

Planned modules:
- search.py    search_web(query, role): pages with title, link, snippet and the time they were read

TODO, wiring it in once search.py works:
- app/config.py         web_search_enabled (off by default), web_search_provider, web_search_api_key (set in the
                        root .env, never committed), number of results, timeout
- app/agent/tools.py    a SEARCH_WEB declaration in TOOLS and AGENT_TOOLS; run_tool calls search_web; SourceBook
                        keeps each source's kind ("policy" or "web") and link
- app/agent/prompts.py  Farmora's own rules still come from search_policy only; the web is for outside facts, cited
                        with title, link and date and shown apart from the rules (report 8.2). The rule that makes the
                        assistant refuse market-price and weather questions changes with it.
- backend AiSource, frontend ChatSource   carry the kind and the link, so web sources are listed apart
- ai/eval               the 15 "out of scope" questions expect a refusal today and need new expectations
"""
