"""Last steps of the seed: replays each lot's ledger, adds the system tables' data and writes the SQL files."""
import collections
import datetime as dt
import decimal
import json
import os

from gen_seed import (ADMINS, BUY, DATA, FILE_OF, LEDGER, LOTS, NOW, OUT_DIR, R, SUP, TODAY, VN, AREAS, add, at,
                      chance, days, hours, pick)
from trading import TX

Dec = decimal.Decimal
ORDER = {"PUBLISH": 0, "RESERVE": 1, "COMMIT": 2, "RELEASE": 3, "CANCEL_TRANSACTION": 4, "COMPLETE": 5}


def derive(stored, avail, reserved, in_tx, available_to, completed, today):
    """LotStatusRules.derive of the backend."""
    if stored in ("DRAFT", "CANCELLED", "COMPLETED", "EXPIRED"):
        return stored
    expired = available_to is not None and available_to < today
    on_offer = Dec(0) if expired else avail
    committed = reserved > 0 or in_tx > 0
    if on_offer > 0:
        return "PARTIALLY_RESERVED" if committed else "PUBLISHED"
    if reserved > 0:
        return "FULLY_RESERVED"
    if in_tx > 0:
        return "COMPLETED" if completed else "IN_TRANSACTION"
    if expired:
        return "EXPIRED"
    return "PUBLISHED"


def replay_lots():
    for L in LOTS:
        row = L["row"]
        if row["status"] in ("DRAFT",):
            continue
        events = sorted(LEDGER[L["id"]], key=lambda e: (e[0], ORDER.get(e[1], 9)))
        avail = reserved = in_tx = Dec(0)
        status = "PUBLISHED"
        completed = False
        last = row["published_at"]
        for when, op, q, stype, sref, actor in events:
            if op == "CANCEL":
                continue
            if op == "PUBLISH":
                avail = L["total"]
            elif op == "RESERVE":
                avail, reserved = avail - q, reserved + q
            elif op == "RELEASE":
                avail, reserved = avail + q, reserved - q
            elif op == "COMMIT":
                reserved, in_tx = reserved - q, in_tx + q
            elif op == "CANCEL_TRANSACTION":
                avail, in_tx = avail + q, in_tx - q
            elif op == "COMPLETE":
                completed = True
            assert min(avail, reserved, in_tx) >= 0, (L["code"], op, avail, reserved, in_tx)
            status = derive(status, avail, reserved, in_tx, row["available_to"], completed, when.date())
            add("supply_lot_quantity_event", {"supply_lot_id": L["id"], "operation": op, "quantity": q,
                                              "source_type": stype, "source_ref": sref, "available_after": avail,
                                              "reserved_after": reserved, "in_transaction_after": in_tx,
                                              "status_after": status, "performed_by": actor, "created_at": when,
                                              "created_by": actor}, "04_supply")
            last = when
        if row["status"] == "CANCELLED":
            row.update(available_quantity=avail, reserved_quantity=reserved, in_transaction_quantity=in_tx)
            continue
        status = derive(status, avail, reserved, in_tx, row["available_to"], completed, TODAY)
        row.update(available_quantity=avail, reserved_quantity=reserved, in_transaction_quantity=in_tx, status=status,
                   is_transactions_completed=completed, updated_at=max(row["updated_at"], last))
    # quantity events are numbered in time order
    events = sorted(DATA["supply_lot_quantity_event"], key=lambda e: e["created_at"])
    for i, e in enumerate(events, 1):
        e["id"] = i
    DATA["supply_lot_quantity_event"] = events


# Rows an earlier version of this seed inserted and the demo no longer has: Admin announcements, landing page text
# that replaced the built-in introduction, and personal notifications. The DELETEs match those rows exactly, so a
# database seeded before keeps nothing of them and anything written in the app stays.
CLEANUP = collections.defaultdict(list)


def system_data():
    F = "10_system"
    admin = "farmora.admin"
    items = [
        ("Phiên khớp lệnh 14:00 ngày 24/12 dời sang 15:00 để bảo trì hệ thống.", "WARNING", "SUPPLIER,BUYER",
         at(dt.date(2026, 12, 18), 8), at(dt.date(2026, 12, 24), 16), True),
        ("Từ 01/01/2027, lô trái cây xuất khẩu cần mã số vùng trồng (PUC) trước khi công bố.", "INFO", "SUPPLIER",
         at(dt.date(2026, 12, 10), 8), at(dt.date(2027, 1, 31), 23), True),
        ("Mưa lớn tại Tây Nguyên: kiểm tra lại thời gian giao hàng các tuyến QL14, QL20.", "URGENT", "SUPPLIER,BUYER,COORDINATOR",
         at(dt.date(2026, 12, 16), 6), at(dt.date(2026, 12, 21), 23), True),
        ("Farmora nghỉ Tết Dương lịch 01/01/2027; các phiên khớp lệnh tạm dừng trong ngày.", "INFO", "PUBLIC,SUPPLIER,BUYER",
         at(dt.date(2026, 12, 20), 8), at(dt.date(2027, 1, 2), 8), True),
        ("Hướng dẫn khai báo giấy chứng nhận VietGAP theo mẫu mới đã có trong mục Trợ giúp.", "INFO", "SUPPLIER",
         at(dt.date(2026, 11, 20), 8), None, True),
        ("Đợt cao điểm thu mua Tết: Buyer nên đăng nhu cầu trước 10/01/2027 để có đủ hồ sơ chào hàng.", "INFO", "BUYER",
         at(dt.date(2026, 12, 15), 8), at(dt.date(2027, 1, 10), 23), True),
        ("Hàng đợi xác minh tăng cao: mục tiêu xử lý hồ sơ trong 48 giờ.", "WARNING", "COORDINATOR",
         at(dt.date(2026, 12, 12), 8), at(dt.date(2026, 12, 31), 23), True),
        ("Đã cập nhật danh mục giống sầu riêng và tiêu chuẩn hạng chất lượng.", "INFO", "PUBLIC,SUPPLIER,BUYER",
         at(dt.date(2026, 11, 5), 8), at(dt.date(2026, 11, 30), 23), False),
        ("Bảo trì máy chủ từ 23:00 ngày 30/11 đến 01:00 ngày 01/12.", "WARNING", "PUBLIC,SUPPLIER,BUYER,COORDINATOR",
         at(dt.date(2026, 11, 28), 8), at(dt.date(2026, 12, 1), 1), False),
        ("Chương trình kết nối tiêu thụ bưởi da xanh vụ Tết cho hợp tác xã miền Tây.", "INFO", "PUBLIC,SUPPLIER",
         at(dt.date(2026, 12, 1), 8), at(dt.date(2027, 1, 25), 23), True),
    ]
    CLEANUP[F].append("DELETE FROM announcement WHERE updated_by = 'farmora.admin' AND message IN (\n%s);"
                      % ",\n".join("\t%s" % literal(msg) for msg, *_ in items))
    for key, value in (("sessionCutoffMinutes", "10"), ("acceptanceWindowHours", "24"),
                       ("maxEvidenceFileSizeMb", "15")):
        add("platform_setting", {"setting_key": key, "setting_value": Dec(value), "updated_at": at(dt.date(2026, 11, 2), 9),
                                 "updated_by": admin}, F)
    CLEANUP[F].append("DELETE FROM site_content WHERE content_key IN ('landing.hero.title', 'landing.hero.subtitle') "
                      "AND updated_by = 'farmora.admin' AND updated_at = %s;" % literal(at(dt.date(2026, 11, 2), 9)))
    # notifications of what happened in the last weeks
    notes = []
    for a in AREAS:
        if a["status"] == "VERIFIED" and a["verified"] and a["verified"] > NOW - days(30):
            notes.append((a["supplier"], "Vùng sản xuất %s đã được xác minh" % a["code"],
                          "Bạn có thể lập kế hoạch sản xuất và công bố lô từ vùng này.", "/supplier/areas", a["verified"]))
        if a["status"] == "NEEDS_ADDITIONAL_INFORMATION":
            notes.append((a["supplier"], "Vùng %s cần bổ sung thông tin" % a["code"],
                          "Điều phối viên yêu cầu bổ sung giấy tờ chứng minh quyền sử dụng đất.", "/supplier/areas",
                          (a["submitted"] or NOW) + days(2)))
    for t in TX:
        if t["confirmed"] > NOW - days(20):
            notes.append((t["supplier"], "Giao dịch %s đã hình thành" % t["row"]["code"],
                          "Hãy hoàn thiện bảng điều khoản giao dịch trong 48 giờ.",
                          "/supplier/transactions/%s" % t["row"]["code"], t["confirmed"]))
            notes.append((t["buyer"], "Giao dịch %s đã hình thành" % t["row"]["code"],
                          "Bên bán đang hoàn thiện bảng điều khoản; bạn sẽ được báo khi cần xem xét.",
                          "/buyer/transactions/%s" % t["row"]["code"], t["confirmed"]))
    for L in LOTS:
        if L["row"]["status"] == "EXPIRED":
            notes.append((L["supplier"], "Lô %s đã hết hạn chào bán" % L["code"],
                          "Số lượng chưa bán không còn hiển thị trên chợ.", "/supplier/lots/%s" % L["id"],
                          at(L["available_to"] + days(1), 0, 5)))
    notes.sort(key=lambda n: n[4])
    old = ["\t(%d, %s, %s)" % (i, literal(who), literal(title[:200])) for i, (who, title, *_) in enumerate(notes, 1)]
    if old:
        CLEANUP[F].append("DELETE FROM notification n USING (VALUES\n%s) AS old (id, recipient_id, title)\n"
                          "WHERE n.id = old.id AND n.recipient_id = old.recipient_id AND n.title = old.title;" % ",\n".join(old))


# ------------------------------------------------------------------------------------------------ SQL writer
FILES = {
    "01_catalog": "Danh mục: nhóm ngành hàng, đơn vị đo, loại nông sản, giống, tiêu chuẩn, hạng, chỉ tiêu, khu vực giao nhận.",
    "02_accounts": "Tài khoản (trùng mã người dùng Keycloak với các tài khoản test) và điều phối viên.",
    "03_verification": "Hồ sơ Supplier, vùng sản xuất, hồ sơ Buyer, tài liệu, quyết định thẩm định và nhật ký xác minh.",
    "04_supply": "Kế hoạch sản xuất, lô nguồn cung với chất lượng, tiêu chuẩn, bằng chứng, điều kiện, phiên bản và biến động số lượng.",
    "05_trading": "Thu mua theo nhu cầu, đấu giá, khớp lệnh theo phiên và các giao dịch hình thành.",
    "06_contract": "Bảng điều khoản giao dịch, phiên bản, đánh giá, hợp đồng, xác nhận ký và phụ lục.",
    "07_transport": "Danh bạ đơn vị vận tải, kế hoạch vận chuyển, chuyến hàng, sự kiện và sự cố.",
    "08_acceptance": "Tiêu chí nghiệm thu, giao nhận, nghiệm thu, sai lệch và bằng chứng.",
    "09_settlement": "Đối soát, khoản điều chỉnh, nghĩa vụ thanh toán, thanh toán và chứng từ.",
    "10_system": "Quy tắc vận hành khác mặc định; dọn thông báo và nội dung trang của bản seed cũ.",
}


def literal(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (int, Dec)):
        return str(v)
    if isinstance(v, float):
        return repr(v)
    if isinstance(v, dt.datetime):
        return "'%s'" % v.astimezone(VN).strftime("%Y-%m-%d %H:%M:%S+07")
    if isinstance(v, dt.date):
        return "'%s'" % v.isoformat()
    if isinstance(v, (dict, list)):
        return "'%s'::jsonb" % json.dumps(v, ensure_ascii=False, default=str).replace("'", "''")
    return "'%s'" % str(v).replace("'", "''")


def topo(tables, names):
    deps = {n: {t for c, t in tables[n].fks if t in names and t != n} for n in names}
    out, done = [], set()
    while len(out) < len(names):
        ready = [n for n in names if n not in done and deps[n] <= done]
        if not ready:
            raise SystemExit("FK cycle among %s" % [n for n in names if n not in done])
        for n in ready:
            out.append(n)
            done.add(n)
    return out


def write(tables):
    os.makedirs(OUT_DIR, exist_ok=True)
    by_file = collections.defaultdict(list)
    for t in DATA:
        by_file[FILE_OF[t]].append(t)
    written = []
    for file, desc in FILES.items():
        names = topo(tables, by_file[file])
        lines = ["-- =====================================================================================================================",
                 "-- Farmora seed %s: %s" % (file[:2], desc),
                 "-- =====================================================================================================================",
                 "-- Sinh bởi backend/db/seed-generator/gen_seed.py; không sửa tay. Mỗi dòng có khóa cố định và chèn với",
                 "-- ON CONFLICT DO NOTHING, nên chạy lại không tạo dòng trùng và không ghi đè dữ liệu đã sửa trong ứng dụng.",
                 "-- Thời điểm ghi theo giờ Việt Nam (+07); ngày hiện tại của bộ dữ liệu: %s." % TODAY.isoformat(), ""]
        if CLEANUP[file]:
            lines.append("-- Dòng của bản seed cũ không còn dùng")
            lines.extend(CLEANUP[file] + [""])
        for name in names:
            rows = DATA[name]
            t = tables[name]
            cols = [c for c in t.order if any(c in r for r in rows)]
            lines.append("-- %s: %d dòng" % (name, len(rows)))
            for k in range(0, len(rows), 100):
                chunk = rows[k:k + 100]
                lines.append("INSERT INTO %s (%s) VALUES" % (name, ", ".join(cols)))
                vals = []
                for r in chunk:
                    vals.append("\t(%s)" % ", ".join(literal(r[c]) if c in r else "DEFAULT" for c in cols))
                lines.append(",\n".join(vals))
                lines.append("ON CONFLICT DO NOTHING;")
            if t.cols.get("id") is not None and t.cols["id"].type == "bigserial":
                lines.append("SELECT setval(pg_get_serial_sequence('%s', 'id'), (SELECT max(id) FROM %s));" % (name, name))
            lines.append("")
        path = os.path.join(OUT_DIR, "R__seed_%s.sql" % file)
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines))
        written.append((path, sum(len(DATA[n]) for n in names)))
    return written
