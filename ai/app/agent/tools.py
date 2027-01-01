"""Tools the model may call: policy search, task planning, and browser co-browsing actions."""
from google.genai import types  # type: ignore

from app.retrieval.search import search

SEARCH_POLICY = types.FunctionDeclaration(
    name="search_policy",
    description=(
        "Tìm trong quy định chính thức của Farmora (xác minh, vùng sản xuất PUC, kế hoạch, lô cung ứng, "
        "thu mua, đấu giá, khớp lệnh, điều khoản, hợp đồng, vận chuyển, nghiệm thu, đối soát thanh toán). "
        "Trả về các đoạn đánh số để trích nguồn."
    ),
    parameters={
        "type": "OBJECT",
        "properties": {
            "query": {"type": "STRING", "description": "Câu hỏi hoặc từ khóa cần tìm, bằng tiếng Việt."},
        },
        "required": ["query"],
    },
)

TOOLS = [types.Tool(function_declarations=[SEARCH_POLICY])]


class SourceBook:
    """Numbers every passage the model has seen in this turn, so [n] in the answer maps to a source."""

    def __init__(self):
        self.sources: list[dict] = []
        self._by_id: dict[str, int] = {}

    def add(self, hit: dict) -> int:
        if hit["id"] not in self._by_id:
            self.sources.append(
                {
                    "n": len(self.sources) + 1,
                    "id": hit["id"],
                    "doc_id": hit["doc_id"],
                    "title": hit["title"],
                    "heading_path": hit["heading_path"],
                    "text": hit["text"],
                }
            )
            self._by_id[hit["id"]] = len(self.sources)
        return self._by_id[hit["id"]]


def run_tool(name: str, args: dict, role: str | None, book: SourceBook) -> dict:
    if name == "search_policy":
        hits = search(str(args.get("query", "")), role, k=5)
        if not hits:
            return {"results": [], "note": "Không tìm thấy đoạn nào phù hợp."}
        return {
            "results": [
                {"n": book.add(hit), "source": hit["heading_path"], "text": hit["text"]}
                for hit in hits
            ]
        }
    return {"error": f"Unknown tool {name}"}


def _browser(name: str, description: str, properties: dict, required: list[str]) -> types.FunctionDeclaration:
    # Every page action may say which plan step it belongs to.
    props = {**properties, "step": {"type": "INTEGER", "description": "Số thứ tự bước trong plan (bắt đầu từ 1)."}}
    return types.FunctionDeclaration(
        name=name, description=description, parameters={"type": "OBJECT", "properties": props, "required": required}
    )


CAPTION = {"type": "STRING", "description": "Câu ngắn tiếng Việt hiện cạnh con trỏ trước khi làm: làm gì và vì sao."}

PLAN = types.FunctionDeclaration(
    name="plan",
    description="Công bố kế hoạch 2–6 bước trước khi thao tác; người dùng thấy dạng danh sách đánh dấu.",
    parameters={
        "type": "OBJECT",
        "properties": {"steps": {"type": "ARRAY", "items": {"type": "STRING"}, "description": "Các bước, mỗi bước một câu ngắn."}},
        "required": ["steps"],
    },
)

# Run in the user's browser by the frontend (chatbot/agent/actions.ts), not here.
BROWSER_DECLARATIONS = [
    _browser(
        "navigate",
        "Chuyển tới một trang của ứng dụng theo đường dẫn, ví dụ /supplier/lots/new hoặc /buyer/orders.",
        {"path": {"type": "STRING", "description": "Đường dẫn bắt đầu bằng /."}, "caption": CAPTION},
        ["path", "caption"],
    ),
    _browser(
        "click",
        "Nhấp vào phần tử [ref] (button, link, tab, option, hoặc dòng bảng row) không mang nhãn (commit).",
        {"ref": {"type": "INTEGER"}, "caption": CAPTION},
        ["ref", "caption"],
    ),
    _browser(
        "type",
        "Xóa nội dung cũ rồi nhập chữ/số/ngày vào ô [ref] (hỗ trợ cả input, textarea và DateField).",
        {
            "ref": {"type": "INTEGER"},
            "text": {"type": "STRING"},
            "press_enter": {
                "type": "BOOLEAN",
                "description": "Đặt true nếu cần nhấn Enter ngay sau khi gõ (ví dụ ô thêm thẻ/sản phẩm hoặc ô tìm kiếm).",
            },
            "caption": CAPTION,
        },
        ["ref", "text", "caption"],
    ),
    _browser(
        "select",
        "Chọn một giá trị trong ô chọn [ref] — dùng được cho cả <select> lẫn combobox (tự mở, lọc và bấm chọn gọn trong 1 bước).",
        {"ref": {"type": "INTEGER"}, "option": {"type": "STRING"}, "caption": CAPTION},
        ["ref", "option", "caption"],
    ),
    _browser(
        "set_checked",
        "Đặt trạng thái bật (checked=true) hoặc tắt (checked=false) cho checkbox, radio hoặc switch [ref].",
        {"ref": {"type": "INTEGER"}, "checked": {"type": "BOOLEAN"}, "caption": CAPTION},
        ["ref", "checked", "caption"],
    ),
    _browser(
        "press_key",
        "Nhấn phím điều khiển (Enter, Escape, Tab, ArrowDown, ArrowUp), tùy chọn trên phần tử [ref].",
        {
            "key": {"type": "STRING", "enum": ["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp"]},
            "ref": {"type": "INTEGER", "description": "Phần tử cần nhận phím (bỏ trống nếu nhấn trên phần tử đang focus)."},
            "caption": CAPTION,
        },
        ["key"],
    ),
    _browser(
        "scroll",
        "Cuộn trang hoặc hộp thoại/ngăn kéo hiện tại để xem thêm phần tử.",
        {
            "direction": {"type": "STRING", "enum": ["up", "down", "top", "bottom"]},
            "ref": {"type": "INTEGER", "description": "Tùy chọn: phần tử nằm trong vùng cuộn riêng cần cuộn."},
        },
        ["direction"],
    ),
    _browser(
        "handover",
        "Trỏ con trỏ tới nút chốt có trạng thái (commit) [ref], khoanh sáng nút đó và bàn giao để người dùng kiểm tra rồi tự bấm.",
        {"ref": {"type": "INTEGER"}, "caption": CAPTION},
        ["ref", "caption"],
    ),
]
BROWSER_TOOLS = {declaration.name for declaration in BROWSER_DECLARATIONS}

AGENT_TOOLS = [types.Tool(function_declarations=[SEARCH_POLICY, PLAN, *BROWSER_DECLARATIONS])]
