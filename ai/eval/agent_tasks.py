"""First-step check of the page-acting agent, without a browser.

    python -m eval.agent_tasks [--url http://localhost:8000] [--pause 4] [--out results.json]

Each task sends a request and a small page snapshot to /agent/step, as the browser would, and checks the
actions of the first reply: the task passes when the agent navigates to the expected page (path and, when
given, query). It does not run the actions, so it measures the agent's choice of page, not the whole task.
"""
import argparse
import json
import statistics
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import httpx

# role, request, expected path (query optional)
TASKS = [
    ("buyer", "Mở các lệnh mua của tôi", "/buyer/orders"),
    ("buyer", "Cho tôi xem các đơn đang giao", "/buyer/transactions"),
    ("buyer", "Tôi muốn đăng nhu cầu mua xoài mới", "/buyer/demands/new"),
    ("buyer", "Tìm nguồn hàng đang bán", "/buyer/market"),
    ("buyer", "Xem các hợp đồng của tôi", "/buyer/contracts"),
    ("supplier", "Tạo lô cung ứng mới", "/supplier/lots/new"),
    ("supplier", "Mở một phiên đấu giá mới", "/supplier/auctions/new"),
    ("supplier", "Xem nhu cầu thu mua của người mua", "/supplier/demands"),
    ("supplier", "Lập kế hoạch sản xuất mới", "/supplier/plans/new"),
    ("supplier", "Tôi muốn xác minh vùng trồng", "/supplier/areas"),
    ("coordinator", "Mở hàng chờ xác minh vùng sản xuất", "/coordinator/verification/areas"),
    ("coordinator", "Cho tôi xem danh bạ đơn vị vận tải", "/coordinator/logistics"),
    ("admin", "Tôi muốn sửa thông số vận hành", "/admin/rules"),
    ("admin", "Quản lý danh mục sản phẩm", "/admin/products"),
]

HOME = {"buyer": "/buyer", "supplier": "/supplier", "coordinator": "/coordinator", "admin": "/admin"}


def snapshot(role: str) -> str:
    """The home page of the role, in the browser's format (formatSnapshot in frontend/.../agent/snapshot.ts)."""
    return f'Page: {HOME[role]}\n[1] link "Trang chủ"\n[2] button "Thông báo"\n[3] button "Tài khoản"'


def first_navigation(reply: dict) -> str | None:
    for action in reply.get("actions") or []:
        if action.get("name") == "navigate":
            return str(action.get("args", {}).get("path", ""))
    return None


def matches(path: str | None, expected: str) -> bool:
    if not path:
        return False
    got, want = urlparse(path), urlparse(expected)
    return got.path.rstrip("/") == want.path.rstrip("/") and (not want.query or got.query == want.query)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--url", default="http://localhost:8000")
    parser.add_argument("--pause", type=float, default=4.0)
    parser.add_argument("--out", default=None)
    args = parser.parse_args(argv)

    rows = []
    with httpx.Client(base_url=args.url, timeout=120) as client:
        for number, (role, request, expected) in enumerate(TASKS, start=1):
            body = {"user": f"eval-{number}", "role": role, "message": request, "history": [], "page": snapshot(role)}
            started = time.perf_counter()
            for attempt in range(4):
                response = client.post("/agent/step", json=body)
                if response.status_code == 502 and ("429" in response.text or "RESOURCE_EXHAUSTED" in response.text) and attempt < 3:
                    time.sleep(30)
                    started = time.perf_counter()
                    continue
                break
            ms = (time.perf_counter() - started) * 1000
            reply = response.json() if response.status_code == 200 else {"error": response.text[:200]}
            path = first_navigation(reply)
            rows.append({"role": role, "request": request, "expected": expected, "type": reply.get("type"), "navigate": path,
                         "plan": reply.get("plan"), "actions": reply.get("actions"), "ok": matches(path, expected),
                         "ms": round(ms), "status": response.status_code})
            print(f"{'OK  ' if rows[-1]['ok'] else 'MISS'} {role:<11} {request:<38} -> {path}  ({rows[-1]['ms']} ms)")
            time.sleep(args.pause)

    ok = sum(row["ok"] for row in rows)
    times = [row["ms"] for row in rows if row["status"] == 200]
    print(f"\nFirst step on the expected page: {ok}/{len(rows)}; latency median {statistics.median(times):.0f} ms, max {max(times)} ms")
    if args.out:
        Path(args.out).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
