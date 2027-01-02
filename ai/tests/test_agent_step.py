"""Unit tests for the browser-agent tool declarations and stale snapshot compaction."""
from google.genai import types  # type: ignore

from app.agent.step import PAGE_PREFIX, SUPERSEDED_PAGE, _compact_stale_snapshots, _page
from app.agent.tools import BROWSER_TOOLS


def test_browser_tools_expose_v2_actions():
    assert BROWSER_TOOLS == {
        "navigate",
        "click",
        "type",
        "select",
        "set_checked",
        "press_key",
        "scroll",
        "handover",
    }


def test_compact_stale_snapshots_prunes_earlier_snapshots_only():
    snap0 = _page('Page: /supplier/lots\n[1] link "New"')
    snap1 = _page('Page: /supplier/lots/new\n[1] input:text "Lot name"')
    first_prompt = types.Content(
        role="user",
        parts=[types.Part.from_text(text=f"Điền lô xoài\n\n{snap0}")],
    )
    first_tool_reply = types.Content(
        role="user",
        parts=[
            types.Part(
                function_response=types.FunctionResponse(
                    id="c1",
                    name="navigate",
                    response={"ok": True, "summary": "Went to /supplier/lots/new", "page": snap1},
                )
            )
        ],
    )
    contents = [first_prompt, first_tool_reply]

    _compact_stale_snapshots(contents)

    assert PAGE_PREFIX not in (contents[0].parts[0].text or "")
    assert "Điền lô xoài" in (contents[0].parts[0].text or "")
    assert SUPERSEDED_PAGE in (contents[0].parts[0].text or "")
    assert contents[1].parts[0].function_response.response["page"] == SUPERSEDED_PAGE
    assert contents[1].parts[0].function_response.response["summary"] == "Went to /supplier/lots/new"
