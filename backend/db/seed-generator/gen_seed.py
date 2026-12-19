"""Generates the Farmora seed data (backend/src/main/resources/db/seed/R__seed_*.sql) from vocab.py.

Every row is checked against V1__farmora_schema.sql (NOT NULL, lengths, keys, foreign keys and CHECK constraints)
before anything is written; the run stops on the first problems. Output is deterministic (fixed random seed and
name-based UUIDs), so a rerun changes nothing unless this script or vocab.py changed.

Usage: py -3.13 gen_seed.py
"""
import collections
import datetime as dt
import decimal
import json
import os
import random
import sys
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import schema  # noqa: E402
import vocab as V  # noqa: E402

BACKEND = os.path.normpath(os.path.join(HERE, "..", ".."))
SCHEMA = os.path.join(BACKEND, "src", "main", "resources", "db", "migration", "V1__farmora_schema.sql")
OUT_DIR = os.path.join(BACKEND, "src", "main", "resources", "db", "seed")

R = random.Random(20261219)
NS = uuid.UUID("6f0e4c2a-5b1d-4c7e-9a3f-0d2b8e6a1c00")
VN = dt.timezone(dt.timedelta(hours=7))
TODAY = dt.date(2026, 12, 19)
NOW = dt.datetime(2026, 12, 19, 10, 0, tzinfo=VN)
Dec = decimal.Decimal

DATA = collections.OrderedDict()      # table -> rows, in insertion order
FILE_OF = {}                          # table -> seed file key


def uid(kind, key):
    return str(uuid.uuid5(NS, "%s:%s" % (kind, key)))


SERIAL_LOGS = {"production_plan_change", "supply_lot_quantity_event", "bid_history", "order_history",
               "transportation_event", "notification", "announcement"}


def add(table, row, file):
    """Adds a row. Log tables get an explicit id, so a rerun of the seed inserts nothing twice."""
    if table in SERIAL_LOGS and "id" not in row:
        row = dict(id=len(DATA.get(table, [])) + 1, **row)
    DATA.setdefault(table, []).append(row)
    FILE_OF.setdefault(table, file)
    return row


def at(day, hour=8, minute=0):
    """A Vietnam-time timestamp on a date."""
    return dt.datetime(day.year, day.month, day.day, hour, minute, tzinfo=VN)


def days(n):
    return dt.timedelta(days=n)


def hours(n):
    return dt.timedelta(hours=n)


def pick(seq):
    return seq[R.randrange(len(seq))]


def chance(p):
    return R.random() < p


def money(v, step=500):
    return Dec(int(round(v / step)) * step)


def qty(v, step=10):
    return Dec(int(round(v / step)) * step)


def day_between(a, b):
    return a + days(R.randint(0, max(0, (b - a).days)))


# ------------------------------------------------------------------------------------------------- people
def person(male=None):
    male = chance(0.55) if male is None else male
    family = pick(V.FAMILY)
    middle = pick(V.MALE_MIDDLE if male else V.FEMALE_MIDDLE)
    given = pick(V.MALE_GIVEN if male else V.FEMALE_GIVEN)
    return {"family": family, "middle": middle, "given": given, "male": male,
            "full": "%s %s %s" % (family, middle, given), "first": given, "last": "%s %s" % (family, middle)}


PHONE_PREFIX = ["090", "091", "093", "094", "096", "097", "098", "086", "088", "089", "070", "077", "079", "081",
                "083", "085", "032", "033", "034", "035", "036", "037", "038", "039", "056", "058"]
_phones = set()


def phone():
    while True:
        p = pick(PHONE_PREFIX) + "".join(str(R.randint(0, 9)) for _ in range(7))
        if p not in _phones:
            _phones.add(p)
            return p


_cccd = set()


def cccd(province, male, birth_year):
    code = V.PROVINCE[province][1]
    century = (0 if male else 1) if birth_year < 2000 else (2 if male else 3)
    while True:
        n = "%s%d%02d%06d" % (code, century, birth_year % 100, R.randint(0, 999999))
        if n not in _cccd:
            _cccd.add(n)
            return n


_tax = set()


def tax_code(province):
    prefix = V.PROVINCE[province][2]
    while True:
        n = prefix + "%06d" % R.randint(0, 999999)
        if n not in _tax:
            _tax.add(n)
            return n


def ascii_slug(text):
    import unicodedata
    t = unicodedata.normalize("NFD", text.replace("đ", "d").replace("Đ", "D"))
    t = "".join(ch for ch in t if unicodedata.category(ch) != "Mn")
    return "".join(ch if ch.isalnum() else "." for ch in t.lower()).strip(".").replace("..", ".")


def vn(province):
    return V.PROVINCE[province][0]


# ================================================================================================= 1. catalog
CAT_ID, UNIT_ID, PRODUCT_ID, STD_ID, ZONE_ID = {}, {}, {}, {}, {}
VARIETIES = collections.defaultdict(list)     # product key -> [(id, name)]
GRADES = collections.defaultdict(list)        # product key -> [(id, code, rank)]
ATTRS = collections.defaultdict(list)         # product key -> [(id, name, unit, kind, lo, hi)]
PRODUCT_KEY_OF = {}
GROWTH = {}                                   # variety id -> typical growth days


def catalog():
    F = "01_catalog"
    for i, (code, name, desc, storage) in enumerate(V.CATEGORY, 1):
        CAT_ID[code] = i
        add("crop_category", {"id": i, "code": code, "name": name, "description": desc,
                              "default_storage_type": storage, "is_active": True}, F)
    for i, (code, name, sym, cat, factor, prec, step, base) in enumerate(V.UNIT, 1):
        UNIT_ID[code] = i
        add("measurement_unit", {"id": i, "code": code, "name": name, "symbol": sym, "category": cat,
                                 "conversion_factor": Dec(factor), "decimal_precision": prec,
                                 "min_quantity_step": Dec(step), "is_base_unit": base, "is_active": True}, F)
    for i, (key, en, vi, cat, sci, season, shelf) in enumerate(V.PRODUCT, 1):
        PRODUCT_ID[key] = i
        PRODUCT_KEY_OF[i] = key
        add("product", {"id": i, "name": en, "name_vi": vi, "crop_category_id": CAT_ID[cat],
                        "default_unit_id": UNIT_ID["KG"], "scientific_name": sci, "default_season": season,
                        "shelf_life_days": shelf, "is_active": True, "sort_order": i * 10}, F)
    vid = 0
    for key, items in V.VARIETY.items():
        for name, origin, growth, desc in items:
            vid += 1
            VARIETIES[key].append((vid, name))
            GROWTH[vid] = growth
            add("variety", {"id": vid, "product_id": PRODUCT_ID[key], "name": name, "origin_region": origin,
                            "typical_growth_days": growth, "characteristics": desc, "is_active": True}, F)
    for i, (code, name, auth, scope, cert, months) in enumerate(V.STANDARD, 1):
        STD_ID[code] = i
        add("quality_standard", {"id": i, "code": code, "name": name, "issuing_authority": auth, "scope": scope,
                                 "is_certificate_required": cert, "validity_months": months, "is_active": True}, F)
    for i, (code, name, region, provs, dest, lead) in enumerate(V.ZONE, 1):
        ZONE_ID[code] = i
        add("delivery_zone", {"id": i, "code": code, "name": name, "region_group": region,
                              "provinces": ", ".join(vn(p) for p in provs), "allowed_destination_zones": dest,
                              "transit_lead_time_hours": lead, "is_active": True}, F)
    grades(F)
    attributes(F)
    # standards each traded product can be certified for
    for key in V.TRADED:
        cat = dict((p[0], p[3]) for p in V.PRODUCT)[key]
        stds = ["VIETGAP", "GLOBALGAP", "ORGANIC_VN"]
        if cat in ("TRAI_CAY", "RAU_AN_QUA", "RAU_AN_LA", "CU", "NAM"):
            stds += ["USDA_NOP", "EU_ORGANIC"]
        if key in ("robusta", "arabica"):
            stds += ["RAINFOREST", "C4", "FAIRTRADE", "EU_ORGANIC"]
        if key in ("black_pepper", "raw_cashew", "cocoa", "green_tea", "fragrant_rice", "glutinous_rice"):
            stds += ["HACCP", "OCOP"]
        if key in ("dragon_fruit", "mango", "durian", "banana", "pomelo"):
            stds += ["JAS_ORGANIC"]
        for s in dict.fromkeys(stds):
            add("product_standard", {"product_id": PRODUCT_ID[key], "quality_standard_id": STD_ID[s]}, F)
    # zones a traded product is usually bought in: where it grows, plus the two big city markets
    for key in V.TRADED:
        zones = {"NOI_THANH_HCM", "NOI_THANH_HN"}
        for prov, *_ in V.HUB[key]:
            for code, _, _, provs, _, _ in V.ZONE:
                if prov in provs and not code.startswith("NOI_THANH"):
                    zones.add(code)
        for z in sorted(zones):
            add("product_zone", {"product_id": PRODUCT_ID[key], "delivery_zone_id": ZONE_ID[z]}, F)


GRADE_SPEC = {
    # product: [(code, name, defect %, size/weight)] best first
    "dragon_fruit": [("XK", "Xuất khẩu", 2, "Quả ≥ 450 g, tai xanh tươi, không nám"), ("L1", "Loại 1", 5, "Quả 350–450 g"),
                     ("L2", "Loại 2", 10, "Quả 250–350 g, cho phép trầy nhẹ")],
    "durian": [("A", "Loại A", 3, "Trái 2,5–5 kg, ≥ 4 hộc đều"), ("B", "Loại B", 8, "Trái 1,8–2,5 kg hoặc 3 hộc"),
               ("C", "Loại C", 15, "Trái dưới 1,8 kg, hộc lép")],
    "robusta": [("S18", "Sàng 18 (R1)", 2, "Hạt trên sàng 18 ≥ 90%, ẩm ≤ 12,5%"), ("S16", "Sàng 16 (R1)", 3, "Hạt trên sàng 16 ≥ 90%"),
                ("S13", "Sàng 13 (R2)", 5, "Hạt trên sàng 13 ≥ 90%, đen vỡ ≤ 5%")],
    "arabica": [("SC", "Specialty", 1, "Cupping ≥ 80 điểm, sàng 16+"), ("G1", "Grade 1", 3, "Sàng 16+, lỗi ≤ 5%"),
                ("G2", "Grade 2", 6, "Sàng 14+")],
    "black_pepper": [("550", "Tiêu 550 g/l", 1, "Dung trọng ≥ 550 g/l, ẩm ≤ 13%"), ("500", "Tiêu 500 g/l", 2, "Dung trọng ≥ 500 g/l"),
                     ("FAQ", "Tiêu FAQ", 5, "Dung trọng ≥ 480 g/l, tạp chất ≤ 1%")],
    "raw_cashew": [("KOR50", "KOR ≥ 50 lbs", 3, "Tỷ lệ thu hồi nhân ≥ 50 lbs/80 kg, ≤ 180 hạt/kg"),
                   ("KOR47", "KOR 47–50 lbs", 5, "180–200 hạt/kg"), ("KOR44", "KOR 44–47 lbs", 8, "≤ 220 hạt/kg")],
    "fragrant_rice": [("5", "Gạo 5% tấm", 1, "Tấm ≤ 5%, hạt dài ≥ 7 mm"), ("10", "Gạo 10% tấm", 2, "Tấm ≤ 10%"),
                      ("25", "Gạo 25% tấm", 4, "Tấm ≤ 25%")],
    "glutinous_rice": [("5", "Nếp 5% tấm", 1, "Tấm ≤ 5%"), ("10", "Nếp 10% tấm", 3, "Tấm ≤ 10%")],
    "paddy": [("KHO", "Lúa khô", 2, "Ẩm ≤ 14%, lẫn tạp ≤ 1%"), ("TUOI", "Lúa tươi", 5, "Ẩm 22–28%, thu tại ruộng")],
    "green_tea": [("DB", "Đặc biệt (1 tôm 1 lá)", 1, "Búp 1 tôm 1 lá, cánh nhỏ đều"), ("L1", "Loại 1 (1 tôm 2 lá)", 3, "Búp 1 tôm 2 lá"),
                  ("L2", "Loại 2", 6, "Búp 1 tôm 3 lá, cánh to")],
    "cassava": [("T30", "Củ tươi ≥ 30% bột", 5, "Hàm lượng tinh bột ≥ 30%"), ("T26", "Củ tươi 26–30% bột", 8, "Tinh bột 26–30%")],
}


def grades(F):
    gid = 0
    for key in V.TRADED:
        cat = dict((p[0], p[3]) for p in V.PRODUCT)[key]
        spec = GRADE_SPEC.get(key)
        if not spec:
            if cat in ("TRAI_CAY",):
                spec = [("XK", "Xuất khẩu", 3, "Đồng đều kích cỡ, không dập, đạt dư lượng thị trường nhập khẩu"),
                        ("L1", "Loại 1", 6, "Kích cỡ đều, vỏ sáng, dập ≤ 5%"),
                        ("L2", "Loại 2", 12, "Cho phép lệch cỡ, trầy vỏ nhẹ")]
            elif cat in ("NAM", "RAU_AN_LA"):
                spec = [("L1", "Loại 1", 3, "Tươi, đều, không úng dập"), ("L2", "Loại 2", 8, "Lẫn lá già, cỡ không đều")]
            else:
                spec = [("L1", "Loại 1", 5, "Đều cỡ, không sâu bệnh"), ("L2", "Loại 2", 10, "Cỡ nhỏ hoặc lệch cỡ"),
                        ("CB", "Chế biến", 20, "Cho nhà máy chế biến, chấp nhận dị dạng")]
        for rank, (code, name, defect, size) in enumerate(spec, 1):
            gid += 1
            GRADES[key].append((gid, code, rank))
            add("quality_grade", {"id": gid, "product_id": PRODUCT_ID[key], "code": code, "name": name, "rank": rank,
                                  "defect_tolerance_percent": Dec(defect), "size_weight_spec": size,
                                  "criteria_summary": "%s: %s; lỗi/dập tối đa %d%%." % (name, size, defect),
                                  "is_active": True}, F)


BRIX = {"dragon_fruit": (14, 22), "mango": (14, 22), "durian": (25, 36), "pomelo": (9, 13), "avocado": (None, None),
        "lychee": (17, 22), "longan": (18, 24), "rambutan": (16, 22), "mangosteen": (15, 20), "banana": (18, 24),
        "pineapple": (12, 18), "orange": (10, 14), "king_orange": (9, 13), "passion_fruit": (13, 18),
        "coconut": (5, 8), "melon": (12, 17), "jackfruit": (18, 26), "guava": (8, 12), "grape": (16, 22),
        "strawberry": (7, 11), "persimmon": (15, 21)}
FRUIT_WEIGHT = {"dragon_fruit": (250, 800), "mango": (300, 900), "durian": (1500, 6000), "pomelo": (900, 2200),
                "avocado": (250, 700), "pineapple": (700, 1800), "orange": (180, 350), "king_orange": (150, 300),
                "melon": (1200, 2500), "coconut": (1000, 1800), "jackfruit": (5000, 15000), "mangosteen": (70, 130),
                "guava": (200, 500), "persimmon": (150, 300)}


def attributes(F):
    aid = 0

    def attr(key, unit, name, kind, lo, hi, required, method):
        nonlocal aid
        aid += 1
        ATTRS[key].append((aid, name, unit, kind, lo, hi))
        add("quality_attribute", {"id": aid, "product_id": PRODUCT_ID[key], "unit_id": UNIT_ID[unit] if unit else None,
                                  "name": name, "value_type": kind,
                                  "min_allowed_value": None if lo is None else Dec(lo),
                                  "max_allowed_value": None if hi is None else Dec(hi),
                                  "is_required": required, "evaluation_method": method}, F)

    cat_of = dict((p[0], p[3]) for p in V.PRODUCT)
    for key in V.TRADED:
        cat = cat_of[key]
        if key in ("robusta", "arabica"):
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 13, True, "Máy đo ẩm hạt theo TCVN 6928")
            attr(key, "PERCENT", "Tỷ lệ hạt đen, vỡ", "PERCENT", 0, 5, True, "Đếm trên mẫu 300 g")
            attr(key, "SCREEN_SIZE", "Cỡ sàng chủ đạo", "NUMBER", 12, 20, False, "Lắc sàng tròn theo TCVN 4807")
        elif key == "black_pepper":
            attr(key, "GRAM_PER_LITER", "Dung trọng", "NUMBER", 450, 600, True, "Cân 1 lít hạt theo ISO 959-1")
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 13, True, "Máy đo ẩm hạt")
            attr(key, "PERCENT", "Tạp chất", "PERCENT", 0, 1, False, "Sàng và nhặt tay mẫu 500 g")
        elif key == "raw_cashew":
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 10, True, "Máy đo ẩm hạt")
            attr(key, "FRUIT_PER_KG", "Số hạt trên kg", "NUMBER", 150, 230, True, "Đếm hạt trên 1 kg mẫu")
            attr(key, "PERCENT", "Tỷ lệ thu hồi nhân (KOR)", "PERCENT", 25, 35, False, "Cắt 1 kg mẫu, cân nhân")
        elif cat == "LUA_GAO":
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 28 if key == "paddy" else 14.5, True, "Máy đo ẩm hạt")
            if key != "paddy":
                attr(key, "PERCENT", "Tỷ lệ tấm", "PERCENT", 0, 25, True, "Sàng tấm theo TCVN 11888")
                attr(key, "MM", "Chiều dài hạt trung bình", "NUMBER", 5, 8, False, "Đo 100 hạt nguyên")
            else:
                attr(key, "PERCENT", "Tỷ lệ hạt lép, lửng", "PERCENT", 0, 10, False, "Quạt mẫu 1 kg")
        elif key in ("green_tea",):
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 7, True, "Sấy mẫu ở 103 °C")
            attr(key, None, "Ngoại hình cánh chè", "TEXT", None, None, False, "Cảm quan theo TCVN 3218")
        elif key in ("cassava",):
            attr(key, "PERCENT", "Hàm lượng tinh bột", "PERCENT", 20, 35, True, "Cân tỷ trọng củ tại cổng nhà máy")
            attr(key, None, "Thời gian từ khi nhổ", "TEXT", None, None, False, "Ghi nhận khi cân")
        elif key in ("cocoa", "macadamia"):
            attr(key, "PERCENT", "Độ ẩm", "PERCENT", 0, 8, True, "Máy đo ẩm hạt")
            attr(key, "PERCENT", "Tỷ lệ hạt lỗi", "PERCENT", 0, 5, False, "Cắt 100 hạt (cut test)")
        else:
            lo_hi = BRIX.get(key)
            if lo_hi and lo_hi[0] is not None:
                attr(key, "BRIX", "Độ ngọt (Brix)", "RANGE", lo_hi[0], lo_hi[1], True, "Khúc xạ kế cầm tay, 10 quả/lô")
            if key in FRUIT_WEIGHT:
                lo, hi = FRUIT_WEIGHT[key]
                attr(key, "GRAM_PER_FRUIT", "Khối lượng quả", "RANGE", lo, hi, False, "Cân ngẫu nhiên 20 quả")
            attr(key, "PERCENT", "Tỷ lệ dập, khuyết tật", "PERCENT", 0, 15, True, "Kiểm tra cảm quan 5% số kiện")
            if cat in ("RAU_AN_LA", "RAU_AN_QUA", "CU", "NAM", "GIA_VI_TUOI"):
                attr(key, None, "Dư lượng thuốc bảo vệ thực vật đạt MRL", "BOOLEAN", None, None, False,
                     "Test nhanh enzyme hoặc phiếu kiểm nghiệm")


# ================================================================================================= 2. accounts
USERS = {}            # id -> dict(kind, username, person...)
ADMINS, COORDS, SUPPLIERS, BUYERS = [], [], [], []

KC = {  # Keycloak test accounts (docker/keycloak/seed/test-users.json): username -> (id number, role)
    "admin.quan": (1, "ADMIN"), "coord.ha": (2, "COORDINATOR"), "coord.khoa": (3, "COORDINATOR"),
    "supplier.hoaphat": (4, "SUPPLIER"), "supplier.thuannam": (5, "SUPPLIER"), "supplier.lamha": (6, "SUPPLIER"),
    "buyer.greenbasket": (7, "BUYER"), "buyer.bepviet": (8, "BUYER"), "buyer.locked": (9, "BUYER"),
    "coop.mientay": (10, "SUPPLIER"), "pending.norole": (11, None),
    "ncc.nguyenvantam": (12, "SUPPLIER"), "ncc.xoaibahung": (13, "SUPPLIER"), "ncc.htxhamminh": (14, "SUPPLIER"),
    "ncc.xanhkrongpac": (15, "SUPPLIER"), "ncc.lethimydung": (16, "SUPPLIER"), "ncc.vuonlongkhanh": (17, "SUPPLIER"),
    "mua.phuongnamviet": (18, "BUYER"), "mua.cuulongvang": (19, "BUYER"), "mua.bepmoc": (20, "BUYER"),
    "mua.minhchau": (21, "BUYER"),
}
KC_NAME = {  # username -> (first, last, email, phone) as in Keycloak
    "admin.quan": ("Quân", "Trần", "quan.admin@farmora.local", "0902000001"),
    "coord.ha": ("Hà", "Nguyễn", "ha.coord@farmora.local", "0902000002"),
    "coord.khoa": ("Khoa", "Lê", "khoa.coord@farmora.local", "0902000003"),
    "supplier.hoaphat": ("Phát", "Võ", "hoaphat@farmora.local", "0902000004"),
    "supplier.thuannam": ("Nam", "Phạm", "thuannam@farmora.local", "0902000005"),
    "supplier.lamha": ("Hà", "Lâm", "lamha@farmora.local", "0902000006"),
    "buyer.greenbasket": ("Linh", "Đỗ", "greenbasket@farmora.local", "0902000007"),
    "buyer.bepviet": ("Tuấn", "Hoàng", "bepviet@farmora.local", "0902000008"),
    "buyer.locked": ("Khóa", "Tài Khoản", "locked@farmora.local", "0902000009"),
    "coop.mientay": ("Hợp tác xã", "Miền Tây", "mientay@farmora.local", "0902000010"),
    "pending.norole": ("Chưa", "Phân Vai", "pending@farmora.local", "0902000011"),
    "ncc.nguyenvantam": ("Tám", "Nguyễn Văn", "tam.nguyenvan@gmail.test", "0918235476"),
    "ncc.xoaibahung": ("Hùng", "Trần Văn", "xoaibahung.caolanh@gmail.test", "0939441208"),
    "ncc.htxhamminh": ("Lợi", "Phạm Văn", "htx.thanhlonghamminh@gmail.test", "0913726094"),
    "ncc.xanhkrongpac": ("Hạnh", "Y Niê", "lienhe@nongsanxanhkp.vn.test", "0905618342"),
    "ncc.lethimydung": ("Dung", "Lê Thị Mỹ", "mydung.mocay@gmail.test", "0987320516"),
    "ncc.vuonlongkhanh": ("Thắng", "Đỗ Đức", "saurieng.longkhanh@gmail.test", "0976154820"),
    "mua.phuongnamviet": ("Ngọc", "Võ Thị Bích", "thumua@phuongnamviet.vn.test", "02838621456"),
    "mua.cuulongvang": ("Khang", "Huỳnh Minh", "purchasing@cuulongvang.vn.test", "02923817740"),
    "mua.bepmoc": ("Thu", "Nguyễn Hoài", "bep@bepmoc.vn.test", "02437366209"),
    "mua.minhchau": ("Châu", "Lý Minh", "taphoaminhchau@gmail.test", "0934806217"),
}


def kc_id(n):
    return "f0a7a000-0000-4000-8000-%012d" % n


def user(username, role, first, last, email, ph, registered, enabled=True, verified=True, uid_=None, account=None):
    i = uid_ or uid("user", username)
    first_seen = registered + hours(R.randint(0, 6)) if enabled else None
    last_seen = None if not first_seen else min(NOW - hours(R.randint(1, 400)), max(first_seen, NOW - days(1)))
    if last_seen and last_seen < first_seen:
        last_seen = first_seen
    row = add("app_user", {
        "id": i, "username": username, "email": email, "phone": ph, "first_name": first, "last_name": last,
        "is_email_verified": verified, "account_type": account or (role if role in ("SUPPLIER", "BUYER") else None),
        "roles": role or "", "is_enabled": enabled, "registered_at": registered, "first_seen_at": first_seen,
        "last_seen_at": last_seen, "synced_at": NOW - hours(R.randint(1, 72)),
        "created_at": registered, "updated_at": last_seen or registered}, "02_accounts")
    USERS[i] = {"username": username, "role": role, "registered": registered, "first": first, "last": last}
    return row


def accounts():
    F = "02_accounts"
    start = dt.date(2026, 3, 1)
    # staff
    user("admin.quan", "ADMIN", *KC_NAME["admin.quan"], at(dt.date(2026, 2, 10), 9), uid_=kc_id(1))
    ADMINS.append(kc_id(1))
    for uname, (first, last) in (("admin.hoa", ("Hòa", "Phan Thị")), ("admin.binh", ("Bình", "Đặng Quốc"))):
        user(uname, "ADMIN", first, last, "%s@farmora.local" % uname, phone(), at(dt.date(2026, 2, 12), 9))
        ADMINS.append(uid("user", uname))
    for uname in ("coord.ha", "coord.khoa"):
        n, _ = KC[uname]
        user(uname, "COORDINATOR", *KC_NAME[uname], at(dt.date(2026, 2, 15), 9), uid_=kc_id(n))
        COORDS.append(kc_id(n))
    for k in range(10):
        p = person()
        uname = "coord.%s" % ascii_slug(p["given"] + "." + p["family"])
        if any(USERS[x]["username"] == uname for x in USERS):
            uname += str(k)
        user(uname, "COORDINATOR", p["first"], p["last"], "%s@farmora.local" % uname, phone(),
             at(dt.date(2026, 2, 20) + days(k * 3), 9))
        COORDS.append(uid("user", uname))
    for c in COORDS:
        add("coordinator", {"id": c, "created_at": USERS[c]["registered"], "updated_at": USERS[c]["registered"]}, F)
    # Keycloak supplier and buyer accounts first, then generated ones
    for uname, (n, role) in KC.items():
        if role not in ("SUPPLIER", "BUYER", None) or uname.startswith(("admin", "coord")):
            continue
        first, last, email, ph = KC_NAME[uname]
        reg = at(start + days(R.randint(0, 200)), R.randint(7, 21), R.randint(0, 59))
        user(uname, role, first, last, email, ph, reg, enabled=uname != "buyer.locked",
             verified=uname != "supplier.lamha", uid_=kc_id(n), account="BUYER" if role is None else None)
        if role == "SUPPLIER":
            SUPPLIERS.append(kc_id(n))
        elif role == "BUYER":
            BUYERS.append(kc_id(n))
    while len(SUPPLIERS) < 100:
        p = person()
        uname = "ncc.%s%s" % (ascii_slug(p["family"] + p["middle"] + p["given"]).replace(".", ""), len(SUPPLIERS))
        reg = at(start + days(R.randint(0, 250)), R.randint(6, 21), R.randint(0, 59))
        user(uname, "SUPPLIER", p["first"], p["last"], "%s@gmail.test" % uname.split(".", 1)[1], phone(), reg)
        USERS[uid("user", uname)]["person"] = p
        SUPPLIERS.append(uid("user", uname))
    while len(BUYERS) < 100:
        p = person()
        uname = "mua.%s%s" % (ascii_slug(p["given"] + p["family"]).replace(".", ""), len(BUYERS))
        reg = at(start + days(R.randint(0, 250)), R.randint(7, 20), R.randint(0, 59))
        user(uname, "BUYER", p["first"], p["last"], "%s@congty.vn.test" % uname.split(".", 1)[1], phone(), reg)
        USERS[uid("user", uname)]["person"] = p
        BUYERS.append(uid("user", uname))


# ================================================================================================= 3. verification
CAT_OF = dict((p[0], p[3]) for p in V.PRODUCT)
VI_OF = dict((p[0], p[2]) for p in V.PRODUCT)
EN_OF = dict((p[0], p[1]) for p in V.PRODUCT)
SUP = {}          # supplier id -> profile dict (type, product, hub, status, name, areas...)
BUY = {}          # buyer id -> profile dict
AREAS = []        # dicts: id, code, supplier, product, hub, status, ha, crops[(variety id, ha, method)]
YIELD_T_HA = {"durian": 12, "robusta": 3, "arabica": 2, "black_pepper": 3, "raw_cashew": 1.5, "fragrant_rice": 6.5,
              "glutinous_rice": 6, "paddy": 7, "green_tea": 10, "cassava": 30, "macadamia": 2, "cocoa": 1.2,
              "cabbage": 40, "potato": 25, "carrot": 35, "tomato": 60, "lettuce": 25, "straw_mushroom": 8,
              "king_oyster": 80, "strawberry": 15}
ISSUED_BY_CCCD = "Cục Cảnh sát quản lý hành chính về trật tự xã hội"
PUC_PREFIX = {"Lam Dong": "LD", "Tay Ninh": "TN", "Dong Thap": "DT", "Dak Lak": "DL", "Dong Nai": "DN",
              "Vinh Long": "VL", "Khanh Hoa": "KH", "Son La": "SL", "An Giang": "AG", "Bac Ninh": "BN",
              "Hai Phong": "HP", "Hung Yen": "HY", "Gia Lai": "GL", "Can Tho": "CT", "Ninh Binh": "NB",
              "Nghe An": "NA", "Ha Tinh": "HT", "Tuyen Quang": "TQ", "Quang Ngai": "QG", "Ha Noi": "HN",
              "Ho Chi Minh City": "HC", "Thai Nguyen": "TY", "Phu Tho": "PT", "Hue": "HU"}
FIXED_SUPPLIER = {
    12: ("INDIVIDUAL_FARMER", "durian", 4, "VERIFIED", "Ri6"),
    13: ("HOUSEHOLD_BUSINESS", "mango", 0, "UNDER_REVIEW", "Cát Chu"),
    14: ("COOPERATIVE", "dragon_fruit", 1, "VERIFIED", None),
    15: ("ENTERPRISE", "avocado", 0, "PENDING_VERIFICATION", "Booth 7"),
    16: ("INDIVIDUAL_FARMER", "pomelo", 0, "REJECTED", "Da xanh"),
    17: ("INDIVIDUAL_FARMER", "durian", 2, "NOT_SUBMITTED", None),
}
EMPTY_PROFILE = {4, 5, 6, 10}
_pa_no = [900100]


def coordinator():
    return pick(COORDS)


def supplier_name(stype, p, product, prov):
    brand = pick(V.BRAND)
    crop = VI_OF[product].lower()
    if stype == "INDIVIDUAL_FARMER":
        return p
    if stype == "HOUSEHOLD_BUSINESS":
        return "Hộ kinh doanh %s %s" % (pick(["Vườn", "Vựa", "Nhà vườn"]), "%s %s" % (crop, brand))
    if stype == "COOPERATIVE":
        return "Hợp tác xã %s %s" % (VI_OF[product], brand)
    return "Công ty TNHH %s %s" % (pick(["Nông sản", "Nông nghiệp", "Trang trại"]), brand)


def verifications():
    F = "03_verification"
    statuses = (["VERIFIED"] * 70 + ["PENDING_VERIFICATION"] * 6 + ["UNDER_REVIEW"] * 5 +
                ["NEEDS_ADDITIONAL_INFORMATION"] * 5 + ["REJECTED"] * 2 + ["NOT_SUBMITTED"] * 2)
    types = (["INDIVIDUAL_FARMER"] * 36 + ["HOUSEHOLD_BUSINESS"] * 22 + ["COOPERATIVE"] * 18 + ["ENTERPRISE"] * 14)
    R.shuffle(statuses)
    R.shuffle(types)
    products = list(V.TRADED)
    gen = 0
    for sid in SUPPLIERS:
        n = int(sid[-12:]) if sid.startswith("f0a7a000") else None
        u = USERS[sid]
        if n in EMPTY_PROFILE:
            add("supplier", {"id": sid, "status": "NOT_SUBMITTED", "review_round": 0,
                             "created_at": u["registered"], "updated_at": u["registered"]}, F)
            continue
        if n in FIXED_SUPPLIER:
            stype, product, hub_i, status, _ = FIXED_SUPPLIER[n]
            hub = V.HUB[product][hub_i % len(V.HUB[product])]
        else:
            stype, status = types[gen], statuses[gen]
            product = products[gen % len(products)] if gen < len(products) else pick(products)
            hub = pick(V.HUB[product])
            gen += 1
        prov = hub[0]
        full = "%s %s" % (u["last"], u["first"]) if n else u["person"]["full"]
        male = u.get("person", {}).get("male", n not in (16,))
        birth = R.randint(1962, 1995)
        rep = full if stype != "INDIVIDUAL_FARMER" else None
        legal = supplier_name(stype, full, product, prov)
        if n == 14:
            legal, rep = "Hợp tác xã Thanh long Hàm Minh", full
        if n == 15:
            legal, rep = "Công ty TNHH Nông sản Xanh Krông Pắc", full
        if n == 13:
            legal, rep = "Hộ kinh doanh Vườn xoài Ba Hùng", full
        reg = u["registered"]
        submitted = None if status == "NOT_SUBMITTED" else reg + days(R.randint(0, 3)) + hours(R.randint(1, 8))
        rounds = 0 if status == "NOT_SUBMITTED" else (2 if (status == "VERIFIED" and chance(0.2)) else 1)
        assigned = coordinator() if status == "UNDER_REVIEW" else None
        if n == 13:
            assigned = kc_id(2)
        verified_at = submitted + days(R.randint(1, 4) + (rounds - 1) * 5) if status == "VERIFIED" else None
        note = {"NEEDS_ADDITIONAL_INFORMATION": "Ảnh CCCD mặt sau bị mờ, không đọc được ngày cấp. Đề nghị chụp lại.",
                "REJECTED": "Số CCCD khai báo không khớp với họ tên trên giấy tờ; hồ sơ không được chấp nhận."}.get(status)
        if status == "VERIFIED" and rounds == 2:
            note = "Đã bổ sung đủ giấy tờ ở lượt thẩm định thứ hai."
        identity = cccd(prov, male, birth)
        row = {"id": sid, "type": stype, "legal_name": legal, "contact_name": full, "contact_phone": None,
               "contact_email": None, "representative": rep, "identity_doc_no": identity, "status": status,
               "review_round": rounds, "submitted_at": submitted, "assigned_coordinator_id": assigned,
               "assigned_at": submitted + hours(R.randint(2, 30)) if assigned else None, "verified_at": verified_at,
               "verification_note": note, "created_at": reg, "updated_at": verified_at or submitted or reg,
               "updated_by": sid}
        app = next(x for x in DATA["app_user"] if x["id"] == sid)
        row["contact_phone"], row["contact_email"] = app["phone"], app["email"]
        row["address"] = "%s, %s, %s" % (hub[2], hub[1], vn(prov))
        if stype == "HOUSEHOLD_BUSINESS":
            row["business_reg_no"] = "%s%s%06d" % (V.PROVINCE[prov][1][1:], pick("ABCDEFGH"), R.randint(1000, 999999))
            row["tax_code"] = tax_code(prov) if chance(0.6) else None
        elif stype in ("COOPERATIVE", "ENTERPRISE"):
            row["tax_code"] = tax_code(prov)
            row["business_reg_no"] = row["tax_code"]
        if status == "NOT_SUBMITTED" and n == 17:
            row["address"] = "ấp Bàu Sen, phường Long Khánh, Đồng Nai"
        add("supplier", row, F)
        SUP[sid] = {"type": stype, "product": product, "hub": hub, "status": status, "rounds": rounds,
                    "submitted": submitted, "verified_at": verified_at, "name": legal, "rep": full, "birth": birth,
                    "male": male, "identity": identity, "province": prov, "reg": reg}
        supplier_documents(sid, F)
        supplier_areas(sid, n, F)
    for sid, s in SUP.items():
        if s["status"] != "NOT_SUBMITTED":
            decisions_for("supplier", sid, s, F)


def doc_status(subject_status):
    return {"VERIFIED": "ACCEPTED", "REJECTED": "REJECTED", "NEEDS_ADDITIONAL_INFORMATION": "NEEDS_REPLACEMENT"}.get(
        subject_status, "PENDING")


DOCS_OF = collections.defaultdict(list)       # subject id -> [doc ids]


def document(table, owner_key, owner_id, dtype, details, status, submitted, reviewer, F, uploaded_by, file=None,
             note=None):
    did = uid(table, "%s:%s:%d" % (owner_id, dtype, len(DOCS_OF[owner_id])))
    reviewed = submitted + days(R.randint(1, 3)) if status != "PENDING" else None
    row = {"id": did, owner_key: owner_id, "type": dtype, "details": details, "uploaded_at": submitted,
           "status": status, "reviewed_by": reviewer if status != "PENDING" else None, "reviewed_at": reviewed,
           "review_note": note if status in ("NEEDS_REPLACEMENT", "REJECTED") else None,
           "created_at": submitted, "created_by": uploaded_by, "updated_at": reviewed or submitted,
           "updated_by": reviewer if status != "PENDING" else uploaded_by}
    if file:
        name, ctype, size = file
        row.update({"file_name": name, "file_url": "verification/%s/%s" % (owner_id, name), "content_type": ctype,
                    "size_bytes": size})
    add(table, row, F)
    DOCS_OF[owner_id].append(did)
    return did


def supplier_documents(sid, F):
    s = SUP[sid]
    if s["status"] == "NOT_SUBMITTED":
        return
    st = doc_status(s["status"])
    reviewer = s.get("reviewer") or coordinator()
    s["reviewer"] = reviewer
    issue = dt.date(R.randint(2021, 2025), R.randint(1, 12), R.randint(1, 28))
    note = ("Ảnh mặt sau CCCD bị lóa, không đọc được ngày cấp." if st == "NEEDS_REPLACEMENT" else
            "Họ tên trên CCCD không trùng với họ tên khai báo.")
    document("verification_document", "supplier_id", sid, "IDENTITY_CARD",
             {"dateOfBirth": "%d-%02d-%02d" % (s["birth"], R.randint(1, 12), R.randint(1, 28)),
              "issueDate": issue.isoformat(), "issuedBy": ISSUED_BY_CCCD,
              "expiryDate": "%d-%02d-%02d" % (s["birth"] + 60, issue.month, issue.day) if s["birth"] > 1966 else ""},
             st, s["submitted"], reviewer, F, sid,
             file=("cccd-mat-truoc.jpg", "image/jpeg", R.randint(180_000, 900_000)) if chance(0.4) else None, note=note)
    prov = vn(s["province"])
    first = dt.date(R.randint(2012, 2024), R.randint(1, 12), R.randint(1, 28))
    lines = "Trồng và kinh doanh %s; sơ chế, đóng gói nông sản" % VI_OF[s["product"]].lower()
    if s["type"] == "HOUSEHOLD_BUSINESS":
        document("verification_document", "supplier_id", sid, "HOUSEHOLD_BUSINESS_CERT",
                 {"issuedBy": "UBND %s, %s" % (s["hub"][1].replace("Xã", "xã").replace("Phường", "phường"), prov),
                  "firstIssueDate": first.isoformat(), "businessLines": lines,
                  "capital": "%d000000" % R.choice([50, 100, 150, 200, 300])}, st,
                 s["submitted"], reviewer, F, sid, note=note)
    elif s["type"] == "COOPERATIVE":
        document("verification_document", "supplier_id", sid, "COOPERATIVE_CERT",
                 {"issuedBy": "Phòng Đăng ký kinh doanh - Sở Tài chính %s" % prov, "firstIssueDate": first.isoformat(),
                  "businessLines": lines + "; cung ứng vật tư, dịch vụ cho thành viên",
                  "charterCapital": "%d000000" % R.choice([500, 800, 1200, 2000, 3500]),
                  "memberCount": str(R.randint(12, 180))}, st, s["submitted"], reviewer, F, sid,
                 file=("giay-chung-nhan-dkhtx.pdf", "application/pdf", R.randint(250_000, 2_400_000)), note=note)
    elif s["type"] == "ENTERPRISE":
        document("verification_document", "supplier_id", sid, "BUSINESS_REGISTRATION_CERT",
                 {"enterpriseType": pick(["SOLE_LLC", "MULTI_LLC", "JOINT_STOCK"]),
                  "issuedBy": "Phòng Đăng ký kinh doanh - Sở Tài chính %s" % prov, "firstIssueDate": first.isoformat(),
                  "charterCapital": "%d000000000" % R.choice([2, 3, 5, 10, 15, 30])}, st, s["submitted"], reviewer, F,
                 sid, file=("giay-chung-nhan-dkdn.pdf", "application/pdf", R.randint(300_000, 2_000_000)), note=note)


def supplier_areas(sid, n, F):
    s = SUP[sid]
    count = 1
    if n == 14:
        count = 2
    elif s["status"] == "VERIFIED" and chance(0.3):
        count = 2
    elif s["status"] == "NOT_SUBMITTED" and n != 17:
        count = 0 if chance(0.5) else 1
    for k in range(count):
        _pa_no[0] += 1
        product = s["product"] if k == 0 else pick([p for p in V.TRADED if p != s["product"]] if chance(0.3)
                                                     else [s["product"]])
        hub = s["hub"] if k == 0 or product == s["product"] else pick(V.HUB[product])
        prov = hub[0]
        if s["status"] == "VERIFIED":
            status = "VERIFIED" if (k == 0 or chance(0.75)) else pick(["PENDING_VERIFICATION", "UNDER_REVIEW",
                                                                        "NEEDS_ADDITIONAL_INFORMATION"])
            if n == 14 and k == 1:
                status = "NEEDS_ADDITIONAL_INFORMATION"
        elif s["status"] in ("PENDING_VERIFICATION", "UNDER_REVIEW", "NEEDS_ADDITIONAL_INFORMATION"):
            status = "PENDING_VERIFICATION"
        else:
            status = "NOT_SUBMITTED"
        stype = s["type"]
        ha = {"INDIVIDUAL_FARMER": R.uniform(0.4, 4), "HOUSEHOLD_BUSINESS": R.uniform(1.5, 9),
              "COOPERATIVE": R.uniform(12, 85), "ENTERPRISE": R.uniform(20, 150)}[stype]
        if CAT_OF[product] == "NAM":
            ha = R.uniform(0.05, 0.6)
        ha = Dec("%.4f" % ha)
        ownership = {"INDIVIDUAL_FARMER": pick(["OWNED", "OWNED", "LEASED"]),
                     "HOUSEHOLD_BUSINESS": pick(["OWNED", "LEASED"]),
                     "COOPERATIVE": "COOPERATIVE_MANAGED", "ENTERPRISE": pick(["LEASED", "CONTRACT_FARMING", "OWNED"])}[stype]
        if n == 14 and k == 1:
            ownership = "LEASED"
        suggested = chance(0.8)
        lat = Dec("%.6f" % (hub[3] + R.uniform(-0.02, 0.02))) if suggested or chance(0.5) else None
        lon = Dec("%.6f" % (hub[4] + R.uniform(-0.02, 0.02))) if lat is not None else None
        has_puc = CAT_OF[product] in ("TRAI_CAY",) and status != "NOT_SUBMITTED" and chance(0.7)
        puc = "VN-%sOR-%04d" % (PUC_PREFIX.get(prov, "XX"), R.randint(1, 1500)) if has_puc else None
        submitted = None if status == "NOT_SUBMITTED" else (s["submitted"] or s["reg"]) + days(R.randint(0, 20)) + hours(3)
        if submitted and submitted > NOW - days(2):
            submitted = NOW - days(R.randint(2, 6))
        assigned = coordinator() if status == "UNDER_REVIEW" else None
        rounds = 0 if status == "NOT_SUBMITTED" else (2 if status == "VERIFIED" and chance(0.15) else 1)
        verified = submitted + days(R.randint(2, 6) + (rounds - 1) * 6) if status == "VERIFIED" else None
        if verified and verified > NOW:
            verified = NOW - days(1)
        inspect = status == "VERIFIED" and ha > 10 and chance(0.6)
        aid = uid("production_area", _pa_no[0])
        place = (pick(["Vườn", "Trang trại", "Cánh đồng"]) if CAT_OF[product] in ("TRAI_CAY", "CA_PHE_CA_CAO", "GIA_VI_KHO", "HAT_DIEU")
                 else pick(["Ruộng", "Cánh đồng", "Khu sản xuất"]))
        if CAT_OF[product] == "NAM":
            place = "Trại nấm"
        name = "%s %s %s" % (place, VI_OF[product].lower(), hub[2].split(" (")[0].replace("thôn ", "").replace("ấp ", "")
                             .replace("khu phố ", "").replace("bản ", "").replace("làng ", ""))
        note = None
        if status == "NEEDS_ADDITIONAL_INFORMATION":
            note = ("Hợp đồng thuê đất hết hạn trong năm nay; đề nghị bổ sung hợp đồng thuê mới." if ownership == "LEASED"
                    else "Ranh giới trên ảnh vệ tinh chưa khớp diện tích khai báo; đề nghị cập nhật vị trí.")
        row = {"id": aid, "code": "PA-2026-%06d" % _pa_no[0], "supplier_id": sid, "name": name[:255], "province": prov,
               "ward": hub[1], "detail_address": hub[2], "location_source": "SUGGESTION" if suggested and lat else "MANUAL",
               "place_ref": ("goong:%s" % uuid.uuid5(NS, aid).hex[:20]) if suggested and lat else None,
               "latitude": lat, "longitude": lon, "total_area_ha": ha, "ownership_type": ownership, "puc": puc,
               "is_puc_verified": bool(puc) and status == "VERIFIED", "is_location_confirmed": status == "VERIFIED",
               "status": status, "review_round": rounds, "submitted_at": submitted, "assigned_coordinator_id": assigned,
               "assigned_at": submitted + hours(R.randint(2, 20)) if assigned else None, "verified_at": verified,
               "verification_note": note, "is_inspection_requested": inspect,
               "inspection_requested_at": submitted + days(1) if inspect else None,
               "inspection_result": ("Đã kiểm tra thực địa: ranh giới, diện tích và cây trồng khớp hồ sơ; "
                                     "có sổ ghi chép nhật ký canh tác.") if inspect else None,
               "inspection_recorded_at": submitted + days(2) if inspect else None,
               "created_at": submitted or s["reg"], "created_by": sid, "updated_at": verified or submitted or s["reg"],
               "updated_by": sid}
        add("production_area", row, F)
        crops = []
        varieties = VARIETIES[product]
        main_v = varieties[0][0]
        fixed = FIXED_SUPPLIER.get(n)
        if fixed and fixed[4]:
            main_v = next((v for v, nm in varieties if fixed[4] in nm), main_v)
        elif len(varieties) > 1:
            main_v = pick(varieties)[0]
        method = pick(["VIETGAP", "VIETGAP", "CONVENTIONAL", "GLOBALGAP", "ORGANIC"]) if stype != "INDIVIDUAL_FARMER" \
            else pick(["CONVENTIONAL", "CONVENTIONAL", "VIETGAP"])
        crop_count = 2 if (len(varieties) > 1 and ha > 2 and chance(0.45)) else 1
        used = set()
        for c in range(crop_count):
            v = main_v if c == 0 else pick([x for x, _ in varieties if x != main_v])
            if v in used:
                continue
            used.add(v)
            part = ha if crop_count == 1 else Dec("%.4f" % (float(ha) * (0.65 if c == 0 else 0.35)))
            season = dict((p[0], p[5]) for p in V.PRODUCT)[product]
            growth = GROWTH[v]
            planting = dt.date(2026, 1, 1) + days(R.randint(0, 200)) if CAT_OF[product] not in ("TRAI_CAY", "CA_PHE_CA_CAO", "GIA_VI_KHO", "HAT_DIEU") \
                else dt.date(R.randint(2012, 2022), R.randint(1, 12), R.randint(1, 28))
            harvest = planting + days(growth) if CAT_OF[product] not in ("TRAI_CAY", "CA_PHE_CA_CAO", "GIA_VI_KHO", "HAT_DIEU") \
                else dt.date(2026, R.randint(4, 12), R.randint(1, 28))
            yield_kg = qty(float(part) * YIELD_T_HA.get(product, 15) * 1000, 100)
            add("production_area_crop", {"id": uid("production_area_crop", "%s:%d" % (aid, c + 1)),
                                         "production_area_id": aid, "no": c + 1, "variety_id": v,
                                         "cultivation_area_ha": part, "cultivation_method": method, "season": season,
                                         "planting_date": planting, "harvest_date": harvest,
                                         "expected_yield_kg": max(yield_kg, Dec(100)),
                                         "created_at": row["created_at"], "created_by": sid,
                                         "updated_at": row["created_at"], "updated_by": sid}, F)
            crops.append((v, part, method))
        area = {"id": aid, "code": row["code"], "supplier": sid, "product": product, "hub": hub, "status": status,
                "ha": ha, "crops": crops, "puc": puc, "submitted": submitted, "verified": verified, "rounds": rounds,
                "inspect": inspect, "ownership": ownership, "assigned": assigned}
        AREAS.append(area)
        area_documents(area, s, F)
        if status != "NOT_SUBMITTED":
            decisions_for("area", aid, area, F)


def area_documents(a, s, F):
    if a["status"] == "NOT_SUBMITTED":
        return
    st = doc_status(a["status"])
    reviewer = a.get("reviewer") or coordinator()
    a["reviewer"] = reviewer
    lease = a["ownership"] in ("LEASED", "CONTRACT_FARMING")
    number = ("%02d/%d/HĐTĐ" % (R.randint(1, 60), R.randint(2020, 2025))) if lease else \
        ("C%s %06d" % (pick("KLMNPQ"), R.randint(100000, 999999)))
    holder = s["rep"] if not lease else s["name"]
    note = ("Hợp đồng thuê đất đã hết hạn; đề nghị bổ sung hợp đồng mới." if lease else
            "Số giấy chứng nhận không đọc được trên bản chụp.")
    document("verification_document", "production_area_id", a["id"], "LAND_USE_PROOF",
             {"documentNo": number, "holderName": holder,
              "validUntil": "%d-12-31" % R.randint(2027, 2035) if lease else ""},
             st, a["submitted"], reviewer, F, a["supplier"],
             file=("hop-dong-thue-dat.pdf" if lease else "giay-chung-nhan-qsdd.jpg",
                   "application/pdf" if lease else "image/jpeg", R.randint(200_000, 3_000_000)) if chance(0.5) else None,
             note=note)
    method = a["crops"][0][2] if a["crops"] else "CONVENTIONAL"
    if method in ("VIETGAP", "GLOBALGAP", "ORGANIC"):
        body = {"VIETGAP": "Trung tâm Chứng nhận phù hợp (QUACERT)", "GLOBALGAP": "Control Union Việt Nam",
                "ORGANIC": "Tổ chức chứng nhận hữu cơ OCERT"}[method]
        document("verification_document", "production_area_id", a["id"], "PRODUCTION_STANDARD_CERT",
                 {"certificateNo": "%s-%s-%04d" % (method[:4], PUC_PREFIX.get(a["hub"][0], "XX"), R.randint(1, 9999)),
                  "certifiedBy": body, "validUntil": "%d-%02d-28" % (R.randint(2027, 2028), R.randint(1, 12))},
                 "ACCEPTED" if st == "NEEDS_REPLACEMENT" else st, a["submitted"], reviewer, F, a["supplier"])
    if a["puc"]:
        document("verification_document", "production_area_id", a["id"], "PUC_CERTIFICATE",
                 {"issuedBy": "Cục Bảo vệ thực vật", "issueDate": "%d-%02d-15" % (R.randint(2020, 2025), R.randint(1, 12))},
                 "ACCEPTED" if st == "NEEDS_REPLACEMENT" else st, a["submitted"], reviewer, F, a["supplier"])
    if a["inspect"]:
        document("verification_document", "production_area_id", a["id"], "FIELD_INSPECTION_REPORT",
                 {"inspector": USERS[reviewer]["last"] + " " + USERS[reviewer]["first"],
                  "inspectionDate": (a["submitted"] + days(2)).date().isoformat(),
                  "note": "Ranh giới, diện tích và cây trồng khớp hồ sơ; vườn có nhật ký canh tác."},
                 "ACCEPTED", a["submitted"] + days(2), reviewer, F, reviewer)


RECORDS_OF = collections.defaultdict(list)


def decisions_for(kind, subject_id, s, F):
    """Coordinator decisions (verification_record) and the history (verification_event) of one subject."""
    status = s["status"]
    submitted = s["submitted"]
    owner = subject_id if kind == "supplier" else s["supplier"]
    stype = "SUPPLIER_IDENTITY" if kind == "supplier" else "PRODUCTION_AREA"
    reviewer = s.get("reviewer") or coordinator()
    event(stype, subject_id, 1, "SUBMITTED", owner, "SUPPLIER", None, submitted, F)
    if status in ("PENDING_VERIFICATION",):
        return
    claimed = submitted + hours(R.randint(2, 24))
    if status == "UNDER_REVIEW":
        event(stype, subject_id, 1, "CLAIMED", s.get("assigned") or reviewer, "COORDINATOR", None, claimed, F)
        return
    rounds = s["rounds"] or 1
    t = claimed
    for rnd in range(1, rounds + 1):
        event(stype, subject_id, rnd, "CLAIMED", reviewer, "COORDINATOR", None, t, F)
        last = rnd == rounds
        decision = status if last else "NEEDS_ADDITIONAL_INFORMATION"
        if decision not in ("VERIFIED", "NEEDS_ADDITIONAL_INFORMATION", "REJECTED"):
            decision = "NEEDS_ADDITIONAL_INFORMATION"
        decided = t + hours(R.randint(2, 30))
        if last and s.get("verified_at" if kind == "supplier" else "verified"):
            decided = s["verified_at" if kind == "supplier" else "verified"]
        reason = None
        requested = None
        if decision == "NEEDS_ADDITIONAL_INFORMATION":
            reason = s.get("note") or ("Đề nghị bổ sung bản chụp rõ nét giấy tờ" if kind == "supplier"
                                       else "Đề nghị bổ sung giấy tờ chứng minh quyền sử dụng đất còn hiệu lực")
            requested = "IDENTITY_CARD" if kind == "supplier" else "LAND_USE_PROOF"
        elif decision == "REJECTED":
            reason = "Thông tin định danh không khớp giấy tờ; Supplier có thể gửi hồ sơ mới sau 72 giờ."
        field = kind == "area" and decision == "VERIFIED" and s.get("inspect")
        rid = uid("verification_record", "%s:%d" % (subject_id, rnd))
        row = {"id": rid, "supplier_id": subject_id if kind == "supplier" else None,
               "production_area_id": subject_id if kind == "area" else None, "review_round": rnd,
               "decided_by": reviewer, "decision": decision, "reason_or_request": reason,
               "requested_document_types": requested, "decided_at": decided, "is_field_inspected": bool(field),
               "inspection_result": "Kiểm tra thực địa đạt: diện tích và cây trồng khớp hồ sơ." if field else None,
               "is_puc_checked": kind == "area" and bool(s.get("puc")) and decision == "VERIFIED",
               "is_location_confirmed": kind == "area" and decision == "VERIFIED",
               "created_at": decided, "created_by": reviewer}
        add("verification_record", row, F)
        for did in DOCS_OF[subject_id][:3]:
            add("verification_record_document", {"verification_record_id": rid, "verification_document_id": did,
                                                 "created_at": decided, "created_by": reviewer}, F)
        if field and rnd == rounds:
            event(stype, subject_id, rnd, "INSPECTION_REQUESTED", reviewer, "COORDINATOR",
                  "Kiểm tra thực địa trước khi xác minh", decided - days(2), F)
            event(stype, subject_id, rnd, "INSPECTION_RECORDED", reviewer, "COORDINATOR",
                  "Kết quả kiểm tra thực địa: đạt", decided - days(1), F)
        for did in DOCS_OF[subject_id][:2]:
            dtype = next(r["type"] for r in DATA["verification_document"] if r["id"] == did)
            event(stype, subject_id, rnd, "DOCUMENT_REVIEWED", reviewer, "COORDINATOR", dtype, decided - hours(1), F)
        if not last:
            t = decided + days(R.randint(1, 4))
            event(stype, subject_id, rnd + 1, "RESUBMITTED", owner, "SUPPLIER", "Đã bổ sung giấy tờ theo yêu cầu", t, F)
            t += hours(R.randint(2, 20))


_event_no = [0]


def event(subject_type, subject_id, rnd, etype, actor, role, detail, when, F):
    _event_no[0] += 1
    add("verification_event", {"id": _event_no[0], "subject_type": subject_type, "subject_id": subject_id,
                               "review_round": rnd, "type": etype, "performed_by": actor, "performer_role": role,
                               "detail": detail, "created_at": when, "created_by": actor}, F)


BUYER_KIND = {
    "PROCESSING_COMPANY": ("Công ty Cổ phần Chế biến Nông sản %s", "Chế biến và bảo quản rau quả (VSIC 1030)",
                           "Nhà máy chế biến nước ép, trái cây sấy và đông lạnh", "MONTHLY", "80–150 tấn/tháng"),
    "DISTRIBUTOR": ("Công ty TNHH Phân phối Thực phẩm %s", "Bán buôn thực phẩm (VSIC 4632)",
                    "Phân phối rau quả tươi cho siêu thị, cửa hàng tiện lợi khu vực", "WEEKLY", "30–60 tấn/tháng"),
    "WHOLESALER": ("Công ty TNHH Thương mại Nông sản %s", "Bán buôn nông, lâm sản nguyên liệu (VSIC 4620)",
                   "Vựa đầu mối tại chợ nông sản, bán lại cho tiểu thương", "DAILY", "5–15 tấn/ngày"),
    "RETAILER": ("Công ty Cổ phần Bán lẻ Thực phẩm sạch %s",
                 "Bán lẻ lương thực, thực phẩm trong cửa hàng chuyên doanh (VSIC 4721)",
                 "Chuỗi cửa hàng thực phẩm sạch trong khu dân cư", "WEEKLY", "10–25 tấn/tháng"),
    "FOOD_SERVICE": ("Công ty TNHH Dịch vụ Ăn uống %s", "Dịch vụ phục vụ đồ ăn uống (VSIC 5610)",
                     "Chuỗi nhà hàng và bếp ăn công nghiệp cho khu công nghiệp", "WEEKLY", "8–20 tấn/tháng"),
    "EXPORTER": ("Công ty Cổ phần Xuất nhập khẩu Rau quả %s", "Bán buôn thực phẩm (VSIC 4632); xuất khẩu nông sản",
                 "Thu mua, sơ chế, đóng gói nông sản xuất khẩu đi Trung Quốc, Hàn Quốc, EU", "SEASONAL",
                 "200–500 tấn/vụ"),
    "COOPERATIVE": ("Hợp tác xã Dịch vụ Nông nghiệp %s", "Hoạt động dịch vụ sau thu hoạch (VSIC 0163)",
                    "Gom hàng của thành viên để cung ứng cho doanh nghiệp chế biến", "SEASONAL", "50–100 tấn/vụ"),
    "HOUSEHOLD_BUSINESS": ("Hộ kinh doanh Vựa trái cây %s", "Bán lẻ rau quả tươi (VSIC 4722)",
                           "Vựa bán sỉ và lẻ trái cây tại chợ địa phương", "DAILY", "300–800 kg/ngày"),
    "OTHER": ("Công ty TNHH Suất ăn Công nghiệp %s", "Cung cấp suất ăn theo hợp đồng (VSIC 5621)",
              "Nấu suất ăn cho nhà máy, trường học; mua rau củ hằng ngày", "DAILY", "1–2 tấn/ngày"),
}
FIXED_BUYER = {
    18: ("DISTRIBUTOR", "Công ty TNHH Phân phối Nông sản Phương Nam Việt", "Ho Chi Minh City", "VERIFIED", "LEGAL_REPRESENTATIVE"),
    19: ("EXPORTER", "Công ty Cổ phần Xuất khẩu Nông sản Cửu Long Vàng", "Can Tho", "UNDER_REVIEW", "AUTHORIZED_REPRESENTATIVE"),
    20: ("FOOD_SERVICE", "Công ty TNHH Bếp Mộc", "Ha Noi", "NEEDS_ADDITIONAL_INFORMATION", "LEGAL_REPRESENTATIVE"),
    21: ("HOUSEHOLD_BUSINESS", "Hộ kinh doanh Tạp hóa Minh Châu", "Can Tho", "PENDING_VERIFICATION", "LEGAL_REPRESENTATIVE"),
}
EMPTY_BUYER = {7, 8, 9}
BUYER_CITY = ["Ho Chi Minh City"] * 9 + ["Ha Noi"] * 7 + ["Da Nang", "Hai Phong", "Can Tho"] * 2 + \
             ["Dong Nai", "Bac Ninh", "Khanh Hoa", "Dak Lak", "Lam Dong", "An Giang", "Dong Thap", "Vinh Long",
              "Hung Yen", "Quang Ninh", "Nghe An", "Gia Lai", "Tay Ninh", "Thai Nguyen", "Hue"]


def buyers():
    F = "03_verification"
    statuses = (["VERIFIED"] * 75 + ["PENDING_VERIFICATION"] * 5 + ["UNDER_REVIEW"] * 5 +
                ["NEEDS_ADDITIONAL_INFORMATION"] * 4 + ["REJECTED"] * 2 + ["NOT_SUBMITTED"] * 2)
    kinds = (["DISTRIBUTOR"] * 16 + ["WHOLESALER"] * 14 + ["RETAILER"] * 12 + ["FOOD_SERVICE"] * 12 +
             ["EXPORTER"] * 12 + ["PROCESSING_COMPANY"] * 11 + ["COOPERATIVE"] * 5 + ["HOUSEHOLD_BUSINESS"] * 7 +
             ["OTHER"] * 4)
    R.shuffle(statuses)
    R.shuffle(kinds)
    used_names = set()
    gen = 0
    for bid in BUYERS:
        n = int(bid[-12:]) if bid.startswith("f0a7a000") else None
        u = USERS[bid]
        if n in EMPTY_BUYER:
            add("buyer", {"id": bid, "status": "NOT_SUBMITTED", "review_round": 0, "country": "VN",
                          "created_at": u["registered"], "updated_at": u["registered"]}, F)
            continue
        if n in FIXED_BUYER:
            kind, bname, prov, status, rep_type = FIXED_BUYER[n]
        else:
            kind, status = kinds[gen], statuses[gen]
            prov = pick(BUYER_CITY)
            rep_type = "AUTHORIZED_REPRESENTATIVE" if kind in ("EXPORTER", "PROCESSING_COMPANY", "DISTRIBUTOR") and chance(0.3) \
                else "LEGAL_REPRESENTATIVE"
            while True:
                bname = BUYER_KIND[kind][0] % pick(V.BRAND)
                if bname not in used_names:
                    break
            gen += 1
        used_names.add(bname)
        tpl, industry, desc, freq, volume = BUYER_KIND[kind]
        full = "%s %s" % (u["last"], u["first"])
        reg = u["registered"]
        submitted = None if status == "NOT_SUBMITTED" else reg + days(R.randint(0, 4)) + hours(R.randint(1, 6))
        rounds = 0 if status == "NOT_SUBMITTED" else (2 if status == "VERIFIED" and chance(0.15) else 1)
        assigned = (kc_id(2) if n == 19 else coordinator()) if status == "UNDER_REVIEW" else None
        verified = submitted + days(R.randint(1, 5) + (rounds - 1) * 5) if status == "VERIFIED" else None
        if verified and verified > NOW:
            verified = NOW - days(1)
        household = kind == "HOUSEHOLD_BUSINESS"
        tax = tax_code(prov)
        ward = pick(V.WARD_URBAN.get(prov, ["Phường Trung tâm"]))
        street = "%d %s" % (R.randint(5, 480), pick(V.STREET))
        slug = ascii_slug(bname.split(" ", 3)[-1]).replace(".", "")[:18]
        note = {"NEEDS_ADDITIONAL_INFORMATION": "Tên doanh nghiệp khai báo khác tên trên Giấy chứng nhận đăng ký doanh "
                                                "nghiệp; đề nghị sửa tên hoặc bổ sung quyết định đổi tên.",
                "REJECTED": "Mã số thuế đã ngừng hoạt động theo tra cứu của cơ quan thuế."}.get(status)
        rep_pos = "Giám đốc" if rep_type == "LEGAL_REPRESENTATIVE" else pick(["Trưởng phòng Thu mua", "Phó Giám đốc",
                                                                               "Trưởng bộ phận Cung ứng"])
        app = next(x for x in DATA["app_user"] if x["id"] == bid)
        landline = ("028" if prov == "Ho Chi Minh City" else "024" if prov == "Ha Noi" else "02%d" % R.randint(20, 99)) + \
            "".join(str(R.randint(0, 9)) for _ in range(8 if prov in ("Ho Chi Minh City", "Ha Noi") else 7))
        row = {"id": bid, "business_name": bname, "business_type": kind,
               "business_reg_no": ("%s%s%06d" % (V.PROVINCE[prov][1][1:], pick("ABCDEF"), R.randint(1000, 999999)))
               if household else tax,
               "tax_code": tax, "industry": industry, "business_description": desc,
               "website": None if household or kind == "OTHER" else "https://%s.vn.test" % slug,
               "business_email": "lienhe@%s.vn.test" % slug if not household else app["email"],
               "business_phone": landline if not household else app["phone"], "country": "VN", "province": prov,
               "ward": ward, "street_address": street,
               "address_place_ref": "goong:%s" % uuid.uuid5(NS, bid).hex[:20] if chance(0.7) else None,
               "rep_name": full, "rep_position": rep_pos if not household else "Chủ hộ kinh doanh",
               "rep_email": app["email"], "rep_phone": app["phone"], "rep_type": rep_type,
               "authorization_expiry_date": dt.date(2027, R.randint(1, 12), 28) if rep_type == "AUTHORIZED_REPRESENTATIVE" else None,
               "expected_purchase_volume": volume, "procurement_frequency": freq, "status": status,
               "review_round": rounds, "submitted_at": submitted, "assigned_coordinator_id": assigned,
               "assigned_at": submitted + hours(R.randint(2, 24)) if assigned else None, "verified_at": verified,
               "verification_note": note, "created_at": reg, "updated_at": verified or submitted or reg, "updated_by": bid}
        add("buyer", row, F)
        products = R.sample(V.TRADED, R.randint(1, 3))
        regions = R.sample(sorted({h[0] for p in products for h in V.HUB[p]} | {prov}), 2)
        for p in products:
            add("buyer_procurement_category", {"buyer_id": bid, "product_id": PRODUCT_ID[p],
                                               "created_at": reg, "created_by": bid}, F)
        for r in dict.fromkeys(regions):
            add("buyer_preferred_region", {"buyer_id": bid, "province": r, "created_at": reg, "created_by": bid}, F)
        b = {"kind": kind, "name": bname, "province": prov, "status": status, "rounds": rounds, "submitted": submitted,
             "verified": verified, "rep": full, "rep_type": rep_type, "products": products, "address": "%s, %s, %s" % (
                 street, ward, vn(prov)), "assigned": assigned, "note": note}
        BUY[bid] = b
        if status != "NOT_SUBMITTED":
            buyer_documents(bid, b, F)
            buyer_decisions(bid, b, F, n)


def buyer_documents(bid, b, F):
    st = doc_status(b["status"])
    reviewer = b["assigned"] or coordinator()
    b["reviewer"] = reviewer
    prov = vn(b["province"])
    note = b["note"] or "Bản chụp không rõ nét."

    def doc(dtype, details, status, file=None):
        did = uid("buyer_verification_document", "%s:%s" % (bid, dtype))
        reviewed = b["submitted"] + days(R.randint(1, 3)) if status != "PENDING" else None
        row = {"id": did, "buyer_id": bid, "type": dtype, "details": details, "uploaded_at": b["submitted"],
               "status": status, "reviewed_by": reviewer if status != "PENDING" else None, "reviewed_at": reviewed,
               "review_note": note if status in ("NEEDS_REPLACEMENT", "REJECTED") else None,
               "created_at": b["submitted"], "created_by": bid, "updated_at": reviewed or b["submitted"],
               "updated_by": reviewer if status != "PENDING" else bid}
        if file:
            row.update({"file_name": file[0], "file_url": "verification/buyer/%s/%s" % (bid, file[0]),
                        "content_type": file[1], "size_bytes": R.randint(200_000, 2_500_000)})
        add("buyer_verification_document", row, F)
        DOCS_OF[bid].append(did)

    first = dt.date(R.randint(2010, 2024), R.randint(1, 12), R.randint(1, 28))
    business_status = "ACCEPTED" if b["status"] in ("VERIFIED",) or (b["status"] == "UNDER_REVIEW" and b["rep_type"] == "AUTHORIZED_REPRESENTATIVE") else st
    if b["status"] == "UNDER_REVIEW":
        business_status = "ACCEPTED" if b["rep_type"] == "AUTHORIZED_REPRESENTATIVE" else "PENDING"
    doc("BUSINESS_REGISTRATION", {"issuedBy": "Phòng Đăng ký kinh doanh - Sở Tài chính %s" % prov,
                                  "firstIssueDate": first.isoformat(),
                                  "charterCapital": "%d000000000" % R.choice([1, 2, 5, 10, 20, 50])},
        business_status, file=("giay-chung-nhan-dkdn.pdf", "application/pdf") if chance(0.6) else None)
    birth = R.randint(1968, 1994)
    rep_status = st if b["status"] != "UNDER_REVIEW" else "PENDING"
    doc("REPRESENTATIVE_DOCUMENT", {"idNumber": cccd(b["province"], chance(0.5), birth),
                                    "dateOfBirth": "%d-%02d-%02d" % (birth, R.randint(1, 12), R.randint(1, 28)),
                                    "issueDate": "%d-%02d-%02d" % (R.randint(2021, 2025), R.randint(1, 12), R.randint(1, 28)),
                                    "issuedBy": ISSUED_BY_CCCD, "expiryDate": ""},
        "ACCEPTED" if rep_status == "NEEDS_REPLACEMENT" else rep_status)
    if b["rep_type"] == "AUTHORIZED_REPRESENTATIVE":
        doc("AUTHORIZATION_DOCUMENT", {"documentNo": "%02d/%d/GUQ" % (R.randint(1, 40), 2026),
                                       "authorizedBy": "Giám đốc %s" % pick(V.FAMILY) + " " + pick(V.MALE_GIVEN),
                                       "scope": "Ký kết và thực hiện hợp đồng mua bán nông sản trên nền tảng Farmora",
                                       "issueDate": "2026-%02d-%02d" % (R.randint(1, 9), R.randint(1, 28)),
                                       "validUntil": "2027-12-31"},
            rep_status, file=("giay-uy-quyen.pdf", "application/pdf"))


def buyer_decisions(bid, b, F, n):
    status = b["status"]
    reviewer = b["reviewer"]
    event("BUYER", bid, 1, "SUBMITTED", bid, "BUYER", None, b["submitted"], F)
    if status == "PENDING_VERIFICATION":
        return
    claimed = b["submitted"] + hours(R.randint(2, 24))
    event("BUYER", bid, 1, "CLAIMED", reviewer, "COORDINATOR", None, claimed, F)
    t = claimed

    def record(rnd, stage, result, note, requested, when):
        rid = uid("buyer_verification_record", "%s:%d:%s" % (bid, rnd, stage))
        add("buyer_verification_record", {"id": rid, "buyer_id": bid, "review_round": rnd, "reviewed_by": reviewer,
                                           "review_stage": stage, "result": result, "review_note": note,
                                           "requested_document_types": requested, "reviewed_at": when,
                                           "created_at": when, "created_by": reviewer}, F)
        docs = [d for d in DOCS_OF[bid] if (stage == "BUSINESS") == d.startswith(uid("buyer_verification_document",
                                                                                      "%s:BUSINESS_REGISTRATION" % bid)[:0])]
        for d in DOCS_OF[bid][:1] if stage == "BUSINESS" else DOCS_OF[bid][1:]:
            add("buyer_verification_record_document", {"buyer_verification_record_id": rid,
                                                       "buyer_verification_document_id": d, "created_at": when,
                                                       "created_by": reviewer}, F)

    if status == "UNDER_REVIEW":
        if b["rep_type"] == "AUTHORIZED_REPRESENTATIVE":
            record(1, "BUSINESS", "PASSED", None, None, t + hours(5))
        return
    rounds = b["rounds"] or 1
    for rnd in range(1, rounds + 1):
        last = rnd == rounds
        when = t + hours(R.randint(2, 20))
        if last and b["verified"]:
            when = b["verified"] - hours(2)
        if last and status == "VERIFIED":
            record(rnd, "BUSINESS", "PASSED", None, None, when)
            record(rnd, "REPRESENTATIVE", "PASSED", None, None, when + hours(1))
        elif last and status == "REJECTED":
            record(rnd, "BUSINESS", "REJECTED", b["note"], None, when)
        else:
            record(rnd, "BUSINESS", "NEEDS_ADDITIONAL_INFORMATION",
                   b["note"] or "Đề nghị bổ sung giấy chứng nhận đăng ký doanh nghiệp bản mới nhất.",
                   "BUSINESS_REGISTRATION", when)
        event("BUYER", bid, rnd, "DOCUMENT_REVIEWED", reviewer, "COORDINATOR", "BUSINESS_REGISTRATION", when, F)
        if not last:
            t = when + days(R.randint(1, 3))
            event("BUYER", bid, rnd + 1, "RESUBMITTED", bid, "BUYER", "Đã cập nhật giấy chứng nhận đăng ký mới", t, F)
            event("BUYER", bid, rnd + 1, "CLAIMED", reviewer, "COORDINATOR", None, t + hours(3), F)



# ================================================================================================= 4. supply
HARVEST_MONTHS = {
    "dragon_fruit": list(range(1, 13)), "mango": [2, 3, 4, 5, 8, 9, 10], "durian": [1, 2, 3, 5, 6, 7, 8, 9, 12],
    "pomelo": [1, 8, 9, 10, 11, 12], "avocado": [6, 7, 8, 9, 10], "lychee": [5, 6, 7], "longan": [7, 8, 9, 12, 1],
    "rambutan": [5, 6, 7, 8], "mangosteen": [5, 6, 7], "banana": list(range(1, 13)),
    "pineapple": list(range(1, 13)), "orange": [10, 11, 12, 1], "king_orange": [10, 11, 12, 1],
    "passion_fruit": list(range(1, 13)), "coconut": list(range(1, 13)), "melon": list(range(1, 13)),
    "lime": list(range(1, 13)), "jackfruit": list(range(1, 13)), "tomato": list(range(1, 13)),
    "cucumber": list(range(1, 13)), "chili": list(range(1, 13)), "cabbage": [11, 12, 1, 2, 6, 7, 8],
    "lettuce": list(range(1, 13)), "potato": [12, 1, 2, 3, 7, 8], "sweet_potato": list(range(1, 13)),
    "carrot": [12, 1, 2, 7, 8, 9], "onion": [1, 2, 3, 10, 11], "shallot": [1, 2, 3, 11, 12],
    "garlic": [2, 3, 4], "ginger": [11, 12, 1], "straw_mushroom": list(range(1, 13)),
    "king_oyster": list(range(1, 13)), "fragrant_rice": [2, 3, 6, 7, 10, 11], "glutinous_rice": [2, 3, 10, 11],
    "paddy": [2, 3, 6, 7, 10, 11], "robusta": [10, 11, 12, 1], "arabica": [11, 12, 1, 2],
    "black_pepper": [2, 3, 4], "raw_cashew": [2, 3, 4], "green_tea": [3, 4, 5, 6, 7, 8, 9, 10],
    "cassava": [11, 12, 1, 2, 3], "sweet_corn": list(range(1, 13)), "macadamia": [8, 9, 10],
    "cocoa": list(range(1, 13)), "guava": list(range(1, 13)), "grape": list(range(1, 13)),
    "strawberry": [12, 1, 2, 3, 4], "bell_pepper": list(range(1, 13)), "broccoli": list(range(1, 13)),
    "persimmon": [9, 10, 11],
}
PERENNIAL = {"TRAI_CAY", "CA_PHE_CA_CAO", "GIA_VI_KHO", "HAT_DIEU", "CHE"}
DRY = {"LUA_GAO", "DAU_HAT", "CA_PHE_CA_CAO", "GIA_VI_KHO", "HAT_DIEU", "CHE"}
PLANS, LOTS = [], []
PRICE = V.PRICE
LEDGER = collections.defaultdict(list)       # lot id -> [(time, operation, quantity, source type, source ref, actor)]
_pp_no, _lot_no = [900100], [900200]


def month_start(y, m):
    return dt.date(y, m, 1)


def supply():
    F = "04_supply"
    verified_areas = [a for a in AREAS if a["status"] == "VERIFIED" and SUP[a["supplier"]]["status"] == "VERIFIED"]
    for a in verified_areas:
        n_plans = 2 if chance(0.55) else 1
        for k in range(n_plans):
            plan(a, k, F)
    for p in PLANS:
        if p["status"] == "CANCELLED":
            continue
        if p["harvest_from"] > TODAY + days(45):
            continue
        n_lots = 2 if (p["status"] == "CLOSED" or chance(0.6)) else 1
        for k in range(n_lots):
            lot(p, k, F)


def plan(a, k, F):
    product = a["product"]
    months = HARVEST_MONTHS[product]
    cat = CAT_OF[product]
    earliest = (a["verified"].date() if a["verified"] else dt.date(2026, 4, 1)) + days(45)
    candidates = [(y, m) for y, m in [(2026, m) for m in range(5, 13)] + [(2027, m) for m in range(1, 5)]
                  if m in months and dt.date(y, m, 28) >= earliest] or [(2027, months[0] if months[0] <= 4 else 4)]
    # first plan of an area: mostly harvests around now, so there is live supply; second: earlier or later
    if k == 0:
        near = [c for c in candidates if dt.date(c[0], c[1], 1) >= dt.date(2026, 9, 1)] or candidates
        y, m = pick(near)
    else:
        y, m = pick(candidates)
    harvest_from = month_start(y, m) + days(R.randint(0, 20))
    window = 15 if cat in ("RAU_AN_LA", "NAM") else 30 if cat in ("RAU_AN_QUA", "CU", "GIA_VI_TUOI") else 45
    harvest_to = harvest_from + days(R.randint(window // 2, window))
    if cat in PERENNIAL:
        sowing = harvest_from - days(R.randint(90, 150))        # flower induction / end of the previous harvest
        growth = (harvest_from - sowing).days
    else:
        growth = GROWTH[a["crops"][0][0]] if a["crops"] else 90
        sowing = harvest_from - days(growth)
    period_from = sowing - days(R.randint(7, 30))
    period_to = harvest_to + days(R.randint(5, 20))
    crop = a["crops"][0]
    ha = Dec("%.4f" % (float(crop[1]) * R.uniform(0.6, 1.0))) if len(a["crops"]) == 1 else crop[1]
    expected = qty(float(ha) * YIELD_T_HA.get(product, 15) * 1000 * R.uniform(0.85, 1.05), 100)
    if harvest_to < dt.date(2026, 11, 10):
        status = "CANCELLED" if chance(0.05) else "CLOSED"
    else:
        status = "CANCELLED" if chance(0.04) else "ACTIVE"
    if a["verified"] and harvest_from < a["verified"].date() + days(30):
        harvest_from = a["verified"].date() + days(30)
        harvest_to = harvest_from + days(R.randint(window // 2, window))
        period_to = harvest_to + days(R.randint(5, 20))
    # the plan is registered once the area is verified; production may have started before (perennial crops)
    created = at(max(period_from - days(R.randint(3, 20)), dt.date(2026, 3, 5)), R.randint(7, 20))
    if a["verified"] and created < a["verified"]:
        created = a["verified"] + hours(R.randint(2, 48))
    if created.date() >= harvest_from:
        created = at(harvest_from - days(5), 9)
    _pp_no[0] += 1
    pid = uid("production_plan", _pp_no[0])
    house = cat in ("RAU_AN_LA", "RAU_AN_QUA") and a["hub"][0] == "Lam Dong" and chance(0.7)
    if product in ("king_oyster", "straw_mushroom", "strawberry", "melon"):
        house = True
    closed = at(period_to + days(R.randint(1, 10)), 17) if status == "CLOSED" else None
    if closed and closed > NOW:
        closed = NOW - days(1)
    cancelled = created + days(R.randint(5, 40)) if status == "CANCELLED" else None
    if cancelled and cancelled > NOW:
        cancelled = NOW - days(2)
    row = {"id": pid, "code": "PP-2026-%06d" % _pp_no[0], "supplier_id": a["supplier"], "production_area_id": a["id"],
           "product_id": PRODUCT_ID[product], "variety_id": crop[0], "year": harvest_from.year,
           "season": SEASON_OF.get(m) if cat not in PERENNIAL and product not in ("cabbage", "potato") else
           dict((pp[0], pp[5]) for pp in V.PRODUCT)[product],
           "period_from": period_from, "period_to": period_to, "sowing_date": sowing, "growth_days": growth,
           "harvest_from": harvest_from, "harvest_to": harvest_to, "cultivation_area_ha": ha,
           "cultivation_method": crop[2], "type": "GREENHOUSE" if house else "OUTDOOR", "expected_quantity": expected,
           "quantity_unit_id": UNIT_ID["KG"],
           "technical_info": TECH.get(cat, "Bón phân theo quy trình của hợp tác xã, ghi nhật ký canh tác đầy đủ."),
           "note": "Tưới nhỏ giọt, có kho sơ chế tại vườn." if chance(0.4) else None,
           "yield_factors": pick(["Mưa trái mùa có thể làm nứt quả, rụng hoa.", "Nắng nóng kéo dài làm giảm kích cỡ.",
                                  "Sâu bệnh giai đoạn ra hoa.", "Thiếu nước tưới cuối mùa khô.",
                                  "Giá vật tư phân bón tăng làm giảm mức đầu tư."]),
           "status": status, "closed_at": closed, "cancelled_at": cancelled,
           "created_at": created, "created_by": a["supplier"], "updated_at": closed or cancelled or created,
           "updated_by": a["supplier"]}
    add("production_plan", row, F)
    p = dict(row, area=a, product_key=product, created=created)
    PLANS.append(p)
    if chance(0.6):
        when = created + days(R.randint(3, 40))
        if when < NOW:
            new_qty = qty(float(expected) * R.uniform(0.85, 1.15), 100)
            changes = {"expectedQuantity": {"from": str(expected), "to": str(new_qty)}}
            if chance(0.4):
                changes["harvestEnd"] = {"from": (harvest_to - days(7)).isoformat(), "to": harvest_to.isoformat()}
            add("production_plan_change", {"production_plan_id": pid, "changes": changes, "changed_by": a["supplier"],
                                           "changed_at": when, "created_at": when, "created_by": a["supplier"]}, F)


SEASON_OF = {1: "DONG_XUAN", 2: "DONG_XUAN", 3: "DONG_XUAN", 4: "DONG_XUAN", 5: "HE_THU", 6: "HE_THU", 7: "HE_THU",
             8: "HE_THU", 9: "THU_DONG", 10: "THU_DONG", 11: "THU_DONG", 12: "DONG_XUAN"}
TECH = {
    "TRAI_CAY": "Xử lý ra hoa bằng đèn/hoá chất theo quy trình, tỉa cành tạo tán, bao trái chống sâu đục quả.",
    "RAU_AN_LA": "Gieo khay, trồng luống phủ màng, tưới phun sương; cách ly thuốc BVTV tối thiểu 7 ngày.",
    "RAU_AN_QUA": "Trồng trên giá thể xơ dừa, tưới nhỏ giọt kèm phân; tỉa nhánh, bắt mồi sâu bệnh sinh học.",
    "CU": "Lên luống cao, bón lót phân hữu cơ hoai, vun gốc hai lần trước khi thu hoạch.",
    "GIA_VI_TUOI": "Bón lót phân chuồng, tưới rãnh; ngưng tưới 10 ngày trước thu hoạch để củ chắc.",
    "NAM": "Ủ cơ chất đã xử lý nhiệt, cấy giống trong phòng sạch, giữ ẩm 80–90%.",
    "LUA_GAO": "Sạ hàng 80–100 kg giống/ha, 1 phải 5 giảm, quản lý nước theo phương pháp tưới ướt khô xen kẽ.",
    "CA_PHE_CA_CAO": "Tưới 3–4 đợt mùa khô, bón NPK theo năm, hái chín ≥ 90% và phơi trên sân xi măng/nhà kính.",
    "GIA_VI_KHO": "Trụ sống, tưới gốc mùa khô, phơi tiêu trên bạt đạt ẩm ≤ 13%.",
    "HAT_DIEU": "Tỉa cành sau thu hoạch, phun phòng bọ xít muỗi giai đoạn ra hoa, nhặt hạt rụng hằng ngày.",
    "CHE": "Hái búp theo lứa 30–35 ngày, bón phân hữu cơ, che bóng một phần.",
}


def lot(p, k, F):
    product = p["product_key"]
    cat = CAT_OF[product]
    a = p["area"]
    sid = p["supplier_id"]
    lo, hi = PRICE[product][2], PRICE[product][3]
    total = qty(min(float(p["expected_quantity"]) * R.uniform(0.25, 0.6), R.uniform(lo, hi)), 50 if hi < 5000 else 100)
    total = max(total, Dec(lo // 2 or 100))
    harvested = p["harvest_from"] + days(k * 10 + R.randint(0, 6))
    available_from = harvested if harvested <= TODAY else p["harvest_from"]
    keep = 60 if cat in DRY else min(dict((pp[0], pp[6]) for pp in V.PRODUCT)[product], 30)
    available_to = available_from + days(max(5, keep))
    publish = at(available_from - days(R.randint(0, 10)), R.randint(7, 18), R.randint(0, 59))
    if publish < p["created"] + days(1):
        publish = p["created"] + days(1)
    if publish > NOW:
        publish = NOW - hours(R.randint(4, 48))
    created = publish - days(R.randint(0, 3)) - hours(R.randint(1, 5))
    status = "PUBLISHED"
    roll = R.random()
    if roll < 0.07:
        status = "DRAFT"
    elif roll < 0.11:
        status = "CANCELLED"
    _lot_no[0] += 1
    lid = uid("supply_lot", _lot_no[0])
    grade = GRADES[product][0 if chance(0.45) else min(1, len(GRADES[product]) - 1)][0] if GRADES[product] else None
    price = money(R.uniform(PRICE[product][0], PRICE[product][1]), 500)
    pack = {"TRAI_CAY": ("CARTON", "Thùng carton 5 lớp 10 kg, lót xốp"), "RAU_AN_LA": ("CRATE", "Sọt nhựa 15 kg, lót giấy"),
            "RAU_AN_QUA": ("CRATE", "Sọt nhựa 20 kg"), "CU": ("BAG", "Bao lưới 25 kg"), "GIA_VI_TUOI": ("BAG", "Bao lưới 20 kg"),
            "NAM": ("CARTON", "Khay xốp 300 g bọc màng, thùng 6 kg"), "LUA_GAO": ("BAG", "Bao PP 50 kg in nhãn"),
            "DAU_HAT": ("BAG", "Bao PP 50 kg"), "CA_PHE_CA_CAO": ("BAG", "Bao đay 60 kg"),
            "GIA_VI_KHO": ("BAG", "Bao PP 2 lớp 50 kg"), "HAT_DIEU": ("BAG", "Bao đay 80 kg"),
            "CHE": ("CARTON", "Túi PE hút chân không 1 kg, thùng 20 kg")}[cat]
    if product in ("durian", "jackfruit", "pomelo", "coconut", "pineapple", "watermelon"):
        pack = ("BULK", "Xếp rời trên xe có lót rơm, phân loại theo cỡ")
    storage = {"COOL": ("Kho mát thông gió", "12–15 °C"), "COLD_CHAIN": ("Kho lạnh", "2–6 °C"),
               "AMBIENT": ("Kho khô thoáng, tránh nắng", "25–30 °C"), "DRY": ("Kho khô, kê pallet, ẩm < 65%", "≤ 30 °C")}[
        dict((c[0], c[3]) for c in V.CATEGORY)[cat]]
    if product == "durian":
        storage = ("Kho mát, xếp cuống hướng lên", "15–18 °C")
    vi_name = VI_OF[product]
    variety = next(nm for v, nm in VARIETIES[product] if v == p["variety_id"])
    confirmed = publish - hours(1) if status != "DRAFT" else None
    label = variety if variety.lower().startswith(vi_name.lower()) else "%s %s" % (vi_name, variety)
    row = {"id": lid, "code": "LOT-2026-%06d" % _lot_no[0], "production_plan_id": p["id"], "supplier_id": sid,
           "production_area_id": a["id"], "product_id": PRODUCT_ID[product], "variety_id": p["variety_id"],
           "name": "%s – đợt %d" % (label, k + 1),
           "description": "%s, thu hoạch tại %s, %s." % (label, a["hub"][2].split(" (")[0], vn(a["hub"][0])),
           "additional_info": "Có PUC %s." % a["puc"] if a["puc"] else None,
           "additional_supply": "Có thể cung ứng thêm khoảng %s kg trong 2 tuần." % format(int(total * Dec("0.3")), ",").replace(",", ".")
           if chance(0.3) else None,
           "harvest_date": harvested if harvested <= TODAY else None,
           "expected_harvest_date": None if harvested <= TODAY else harvested,
           "available_from": available_from, "available_to": available_to, "total_quantity": total,
           "available_quantity": total, "reserved_quantity": Dec(0), "in_transaction_quantity": Dec(0),
           "quantity_unit_id": UNIT_ID["KG"],
           "minimum_order_quantity": qty(float(total) * 0.1, 50 if total > 1000 else 10),
           "quality_grade_id": grade, "packaging_type": pack[0], "packaging_spec": pack[1],
           "storage_condition": storage[0], "storage_temperature": storage[1],
           "accuracy_confirmed_at": confirmed, "accuracy_confirmed_by": sid if confirmed else None,
           "over_plan_reason": None, "status": status, "is_transactions_completed": False,
           "current_version": 0 if status == "DRAFT" else 1,
           "published_at": None if status == "DRAFT" else publish,
           "cancelled_at": None, "cancel_reason": None,
           "created_at": created, "created_by": sid, "updated_at": publish, "updated_by": sid}
    if status == "CANCELLED":
        row["cancelled_at"] = min(publish + days(R.randint(1, 5)), NOW - hours(2))
        row["cancel_reason"] = pick(["Mưa lớn làm dập trái, không đảm bảo chất lượng chào bán.",
                                     "Đã bán cho thương lái tại vườn trước khi có người mua trên sàn.",
                                     "Kết quả kiểm nghiệm dư lượng chưa đạt, hủy để xử lý lại."])
    add("supply_lot", row, F)
    L = {"id": lid, "code": row["code"], "row": row, "plan": p, "product": product, "supplier": sid, "total": total,
         "free": total, "price": price, "publish": publish, "available_to": available_to, "grade": grade,
         "zone": zone_of(a["hub"][0]), "province": a["hub"][0], "address": "%s, %s, %s" % (a["hub"][2], a["hub"][1],
                                                                                             vn(a["hub"][0])),
         "status": status}
    LOTS.append(L)
    lot_details(L, F)
    if status != "DRAFT":
        LEDGER[lid].append((publish, "PUBLISH", total, None, None, sid))
        if status == "CANCELLED":
            LEDGER[lid].append((row["cancelled_at"], "CANCEL", Dec(0), None, None, sid))


def live_lots():
    return [L for L in LOTS if L["status"] not in ("DRAFT", "CANCELLED")]


def zone_of(province):
    for code, _, _, provs, _, _ in V.ZONE:
        if province in provs and not code.startswith("NOI_THANH"):
            return code
    return "DNB"


def lot_details(L, F):
    row = L["row"]
    product = L["product"]
    lid = L["id"]
    sid = L["supplier"]
    a = L["plan"]["area"]
    when = row["created_at"]
    # quality values for the product's attributes
    for aid, name, unit, kind, lo, hi in ATTRS[product]:
        if kind == "BOOLEAN":
            value = "Đạt"
        elif kind == "TEXT":
            value = pick(["Cánh chè xoăn đều, màu xanh đen", "Củ nhổ trong 24 giờ"]) if product in ("green_tea", "cassava") \
                else "Đạt yêu cầu"
        elif lo is not None and hi is not None:
            lo_f, hi_f = float(lo), float(hi)
            if kind == "RANGE":
                a1 = round(lo_f + (hi_f - lo_f) * R.uniform(0.3, 0.55), 0 if hi_f > 100 else 1)
                a2 = round(a1 + (hi_f - lo_f) * R.uniform(0.15, 0.3), 0 if hi_f > 100 else 1)
                value = "%s–%s" % (fmt(a1), fmt(min(a2, hi_f)))
            else:
                v = lo_f + (hi_f - lo_f) * R.uniform(0.1, 0.6) if name.startswith(("Độ ẩm", "Tỷ lệ", "Tạp")) \
                    else lo_f + (hi_f - lo_f) * R.uniform(0.4, 0.9)
                value = fmt(round(v, 1 if hi_f < 100 else 0))
        else:
            value = "Đạt"
        add("supply_lot_quality", {"id": uid("supply_lot_quality", "%s:%d" % (lid, aid)), "supply_lot_id": lid,
                                   "quality_attribute_id": aid, "value": value,
                                   "declaration_type": "DOCUMENT_VERIFIED" if chance(0.35) else "SELF_DECLARED",
                                   "created_at": when, "created_by": sid, "updated_at": when, "updated_by": sid}, F)
    # evidence: product photos, and the certificate when the plan follows a standard
    ev = []
    n_photos = 1 + (1 if chance(0.5) else 0)
    for i in range(n_photos):
        eid = uid("supply_lot_evidence", "%s:photo:%d" % (lid, i))
        ev.append(eid)
        add("supply_lot_evidence", {"id": eid, "supply_lot_id": lid, "type": "PRODUCT_IMAGE" if i == 0 else "HARVEST_MEDIA",
                                    "file_name": "%s-%d.jpg" % (ascii_slug(VI_OF[product]).replace(".", "-"), i + 1),
                                    "file_url": "lots/%s/%s-%d.jpg" % (row["code"], "anh" if i == 0 else "thu-hoach", i + 1),
                                    "content_type": "image/jpeg", "size_bytes": R.randint(350_000, 4_200_000),
                                    "description": "Ảnh %s tại %s" % ("sản phẩm đã phân loại" if i == 0 else "thu hoạch",
                                                                       a["hub"][2].split(" (")[0]),
                                    "uploaded_by": sid, "uploaded_at": when + hours(i),
                                    "first_version": None if row["status"] == "DRAFT" else 1,
                                    "created_at": when + hours(i), "created_by": sid, "updated_at": when + hours(i),
                                    "updated_by": sid}, F)
    method = L["plan"]["cultivation_method"]
    if CAT_OF[product] in ("RAU_AN_LA", "RAU_AN_QUA", "TRAI_CAY") and chance(0.35):
        eid = uid("supply_lot_evidence", "%s:test" % lid)
        add("supply_lot_evidence", {"id": eid, "supply_lot_id": lid, "type": "TEST_RESULT",
                                    "file_name": "phieu-ket-qua-thu-nghiem.pdf",
                                    "file_url": "lots/%s/phieu-ket-qua-thu-nghiem.pdf" % row["code"],
                                    "content_type": "application/pdf", "size_bytes": R.randint(150_000, 900_000),
                                    "description": "Phiếu kiểm nghiệm dư lượng thuốc BVTV (Trung tâm Kỹ thuật Tiêu chuẩn Đo lường Chất lượng)",
                                    "uploaded_by": sid, "uploaded_at": when + hours(3),
                                    "first_version": None if row["status"] == "DRAFT" else 1,
                                    "created_at": when + hours(3), "created_by": sid, "updated_at": when + hours(3),
                                    "updated_by": sid}, F)
    if method in ("VIETGAP", "GLOBALGAP", "ORGANIC"):
        std = {"VIETGAP": "VIETGAP", "GLOBALGAP": "GLOBALGAP", "ORGANIC": "ORGANIC_VN"}[method]
        eid = uid("supply_lot_evidence", "%s:cert" % lid)
        add("supply_lot_evidence", {"id": eid, "supply_lot_id": lid, "type": "STANDARD_CERTIFICATE",
                                    "file_name": "chung-nhan-%s.pdf" % std.lower().replace("_", "-"),
                                    "file_url": "lots/%s/chung-nhan-%s.pdf" % (row["code"], std.lower()),
                                    "content_type": "application/pdf", "size_bytes": R.randint(200_000, 1_500_000),
                                    "description": "Giấy chứng nhận %s còn hiệu lực" % dict((x[0], x[1]) for x in V.STANDARD)[std],
                                    "uploaded_by": sid, "uploaded_at": when + hours(2),
                                    "first_version": None if row["status"] == "DRAFT" else 1,
                                    "created_at": when + hours(2), "created_by": sid, "updated_at": when + hours(2),
                                    "updated_by": sid}, F)
        add("supply_lot_standard", {"id": uid("supply_lot_standard", "%s:%s" % (lid, std)), "supply_lot_id": lid,
                                    "quality_standard_id": STD_ID[std], "certificate_evidence_id": eid,
                                    "created_at": when, "created_by": sid, "updated_at": when, "updated_by": sid}, F)
    elif chance(0.12):
        add("supply_lot_standard", {"id": uid("supply_lot_standard", "%s:other" % lid), "supply_lot_id": lid,
                                    "other_name": pick(["Chỉ dẫn địa lý của tỉnh", "Sản phẩm OCOP 3 sao cấp tỉnh",
                                                        "Nhãn hiệu tập thể của hợp tác xã"]),
                                    "created_at": when, "created_by": sid, "updated_at": when, "updated_by": sid}, F)
    # terms
    hub = a["hub"]
    method_delivery = pick(["SUPPLIER_DELIVERY", "BUYER_PICKUP", "BUYER_PICKUP", "THIRD_PARTY_LOGISTICS"])
    add("supply_lot_terms", {"id": uid("supply_lot_terms", lid), "supply_lot_id": lid, "asking_price": L["price"],
                             "currency_unit_id": UNIT_ID["VND"], "price_unit_id": UNIT_ID["PER_KG"],
                             "price_note": pick(["Giá tại vườn, chưa gồm vận chuyển.", "Giá đã gồm phân loại và đóng thùng.",
                                                 "Giá tham khảo, thương lượng theo số lượng."]),
                             "delivery_province": hub[0], "delivery_ward": hub[1], "delivery_address": hub[2],
                             "delivery_location_source": "SUGGESTION", "delivery_place_ref": "goong:%s" % uuid.uuid5(NS, lid).hex[:20],
                             "delivery_latitude": Dec("%.6f" % hub[3]), "delivery_longitude": Dec("%.6f" % hub[4]),
                             "delivery_zone_id": ZONE_ID[L["zone"]], "delivery_method": method_delivery,
                             "transport_conditions": "Xe tải có bạt che, giao trong 24 giờ sau khi xuất kho."
                             if method_delivery != "BUYER_PICKUP" else "Bên mua tự bố trí xe, điểm nhận tại vườn.",
                             "transit_storage_conditions": "Giữ %s trong suốt hành trình." % row["storage_temperature"],
                             "is_partial_supply_allowed": chance(0.8),
                             "offer_expiry_date": L["available_to"], "description": None,
                             "created_at": when, "created_by": sid, "updated_at": when, "updated_by": sid}, F)
    L["delivery_method"] = method_delivery
    if row["status"] != "DRAFT":
        # Same shape as the backend's LotView, as the lot stood when the version was published.
        grade = next((g for g in DATA["quality_grade"] if g["id"] == row["quality_grade_id"]), None)
        terms = DATA["supply_lot_terms"][-1]
        iso = lambda d: d.isoformat() if d else None
        snapshot = {
            "id": lid, "lotCode": row["code"], "status": "PUBLISHED",
            "origin": {"planId": row["production_plan_id"], "planCode": L["plan"]["code"],
                       "areaId": row["production_area_id"], "areaCode": a["code"]},
            "productId": PRODUCT_ID[product], "productName": EN_OF[product], "productNameVi": VI_OF[product],
            "varietyId": row["variety_id"],
            "varietyName": next(nm for v, nm in VARIETIES[product] if v == row["variety_id"]),
            "lotName": row["name"], "description": row.get("description"),
            "harvestDate": iso(row.get("harvest_date")), "expectedHarvestDate": iso(row.get("expected_harvest_date")),
            "availableFrom": iso(row["available_from"]), "availableUntil": iso(row["available_to"]),
            "totalQuantity": str(L["total"]), "availableQuantity": str(L["total"]),
            "reservedQuantity": "0", "inTransactionQuantity": "0", "quantityUnit": "KG",
            "minimumOrderQuantity": str(row["minimum_order_quantity"]) if row.get("minimum_order_quantity") else None,
            "grade": {"code": grade["code"], "name": grade["name"], "rank": grade["rank"]} if grade else None,
            "packagingType": row.get("packaging_type"), "packagingSpec": row.get("packaging_spec"),
            "storageCondition": row.get("storage_condition"), "storageTemperature": row.get("storage_temperature"),
            "terms": {"askingPrice": str(L["price"]), "currency": "VND", "priceUnit": "PER_KG",
                      "priceNote": terms["price_note"], "deliveryProvince": hub[0], "deliveryWard": hub[1],
                      "deliveryAddress": hub[2], "deliveryZoneCode": L["zone"], "deliveryMethod": method_delivery,
                      "transportConditions": terms["transport_conditions"],
                      "partialSupplyAllowed": terms["is_partial_supply_allowed"],
                      "offerValidUntil": iso(L["available_to"])},
            "currentVersion": 1, "publishedAt": L["publish"].isoformat(),
        }
        add("supply_lot_version", {"id": uid("supply_lot_version", "%s:1" % lid), "supply_lot_id": lid, "version_no": 1,
                                   "snapshot": snapshot, "change_reason": None, "created_at": L["publish"],
                                   "created_by": sid}, F)
        if chance(0.2) and L["publish"] + days(3) < NOW and row["status"] != "CANCELLED":
            snapshot2 = dict(snapshot, currentVersion=2, packagingSpec="Thùng carton 8 kg in logo hợp tác xã"
                             if row["packaging_type"] == "CARTON" else snapshot["packagingSpec"])
            add("supply_lot_version", {"id": uid("supply_lot_version", "%s:2" % lid), "supply_lot_id": lid,
                                       "version_no": 2, "snapshot": snapshot2,
                                       "change_reason": "Cập nhật quy cách đóng gói theo yêu cầu của người mua",
                                       "created_at": L["publish"] + days(3), "created_by": sid}, F)
            row["current_version"] = 2


def fmt(v):
    s = ("%.1f" % v) if isinstance(v, float) and v != int(v) else "%d" % v
    return s.replace(".", ",")


# ================================================================================================= output
def check():
    tables = schema.parse(SCHEMA)
    errs = schema.validate(tables, DATA)
    return tables, errs


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.modules["gen_seed"] = sys.modules[__name__]      # the step modules import this one by name
    import trading
    catalog()
    accounts()
    verifications()
    buyers()
    supply()
    trading.procurement()
    trading.auctions()
    trading.matching()
    import fulfilment
    import finish
    fulfilment.fulfil()
    finish.replay_lots()
    finish.system_data()
    tables, errs = check()
    for e in errs[:40]:
        print("ERROR", e)
    print("errors:", len(errs))
    if errs:
        sys.exit(1)
    for t, rows in DATA.items():
        print("%-36s %5d" % (t, len(rows)))
    for path, n in finish.write(tables):
        print("wrote %s (%d rows)" % (os.path.relpath(path, BACKEND), n))


if __name__ == "__main__":
    main()
