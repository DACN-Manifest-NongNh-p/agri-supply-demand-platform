"""B3 trading of the seed: buyer-led procurement, supplier-led auctions and order matching.

Every hold and commitment on a lot goes to the lot's ledger (gen_seed.LEDGER); each trade takes its own part of
the lot, so the lot's counters never go below zero whatever order the events happen in.
"""
from gen_seed import (BUY, CAT_OF, Dec, DATA, GRADES, LEDGER, NOW, PRICE, PRODUCT_ID, R, STD_ID, TODAY, UNIT_ID,
                      V, VI_OF, VN, ZONE_ID, add, at, chance, days, dt, hours, live_lots, money, pick, qty, uid,
                      zone_of)
import collections

CONFIRM_H = 24                     # confirmationHours (operating rule)
CUTOFF_MIN = 10                    # orders stop this many minutes before a session (report: 10 minutes)
TX = []                            # transactions to carry through B4-B8
SESSIONS = []
NEGOTIATED = set()                 # proposals whose price changed by an accepted negotiation round
_seq = collections.Counter()
F = "05_trading"


def code(prefix):
    _seq[prefix] += 1
    return "%s-2026-%06d" % (prefix, 900000 + _seq[prefix])


def verified_buyers():
    return [b for b, x in BUY.items() if x["status"] == "VERIFIED"]


def take(L, share):
    """A part of the lot's quantity that no other trade uses."""
    q = qty(float(L["total"]) * share, 50 if L["total"] > 2000 else 10)
    q = min(q, L["free"])
    if q <= 0:
        return Dec(0)
    L["free"] -= q
    return q


def ledger(L, when, op, q, source_type=None, source_ref=None, actor=None):
    LEDGER[L["id"]].append((when, op, q, source_type, source_ref, actor or L["supplier"]))


def window_ok(L, when):
    return L["publish"] < when < at(L["available_to"], 23)


def clamp(when):
    return min(when, NOW - hours(1))


def grade_code(L):
    return next((c for g, c, _ in GRADES[L["product"]] if g == L["grade"]), "đã công bố")


def new_transaction(mech, link, buyer, L, q, price, buyer_at, supplier_at, source_ref):
    tid = uid("trade_transaction", link[1])
    confirmed = max(buyer_at, supplier_at)
    method = L["delivery_method"]
    row = {"id": tid, "code": code("TX"), "source_mechanism": mech, link[0]: link[1], "buyer_id": buyer,
           "supplier_id": L["supplier"], "supply_lot_id": L["id"], "quantity": q, "quantity_unit_id": UNIT_ID["KG"],
           "agreed_price": price, "price_unit_id": UNIT_ID["PER_KG"], "currency_unit_id": UNIT_ID["VND"],
           "total_amount": q * price,
           "quality_terms": "Hạng %s theo danh mục Farmora; chỉ tiêu theo phiếu chất lượng của lô %s." % (
               grade_code(L), L["code"]),
           "delivery_terms": "%s; tại %s; trong 3 ngày kể từ khi hợp đồng có hiệu lực." % (
               {"SUPPLIER_DELIVERY": "Bên bán giao hàng", "BUYER_PICKUP": "Bên mua nhận tại vườn",
                "THIRD_PARTY_LOGISTICS": "Giao qua đơn vị vận tải do hai bên thống nhất"}[method],
               L["address"] if method == "BUYER_PICKUP" else BUY[buyer]["address"]),
           "buyer_confirmed_at": buyer_at, "supplier_confirmed_at": supplier_at, "status": "CONFIRMED",
           "confirmed_at": confirmed, "created_at": confirmed, "updated_at": confirmed}
    add("trade_transaction", row, F)
    TX.append({"id": tid, "row": row, "lot": L, "buyer": buyer, "supplier": L["supplier"], "q": q, "price": price,
               "confirmed": confirmed, "mech": mech, "source_ref": source_ref})
    ledger(L, confirmed, "COMMIT", q, "TRANSACTION", row["code"])
    return tid


# ------------------------------------------------------------------------------------------------ B3.1 procurement
def procurement():
    buyers_ = verified_buyers()
    lots = [L for L in live_lots() if L["publish"] < NOW - days(2)]
    old = [L for L in lots if L["publish"] < NOW - days(12)]
    R.shuffle(lots)
    R.shuffle(old)
    statuses = (["AWARDED"] * 88 + ["PUBLISHED"] * 12 + ["UNDER_EVALUATION"] * 8 + ["DRAFT"] * 8 + ["CLOSED"] * 5 +
                ["NO_PROPOSAL"] * 4 + ["CANCELLED"] * 5)
    R.shuffle(statuses)
    for n, status in enumerate(statuses, 1):
        # a demand already past its deadline needs a lot that was on offer before it was published
        pool = lots if status in ("PUBLISHED", "DRAFT", "CANCELLED") else old
        L = pool[n % len(pool)]
        product = L["product"]
        buyer = pick([b for b in buyers_ if product in BUY[b]["products"]] or buyers_)
        b = BUY[buyer]
        did = uid("demand", n)
        base = L["publish"] + days(R.randint(0, 3)) + hours(R.randint(1, 6))
        if status in ("PUBLISHED", "DRAFT"):
            base = NOW - days(R.randint(1, 4))
        elif base > NOW - days(8):
            base = NOW - days(R.randint(8, 14))
        published = None if status == "DRAFT" else base
        due = (base + days(R.randint(4, 7))).replace(hour=17, minute=0)
        if status == "PUBLISHED" and due <= NOW:
            due = NOW + days(R.randint(1, 5))
        if status in ("CLOSED", "UNDER_EVALUATION", "AWARDED", "NO_PROPOSAL") and due > NOW - days(1):
            due = (NOW - days(R.randint(1, 3))).replace(hour=17, minute=0)
            if due <= base + days(2):
                base = max(L["publish"] + hours(3), due - days(5))
                published = base
        delivery_from = (due + days(R.randint(4, 8))).date()
        delivery_to = delivery_from + days(R.randint(10, 25))
        need = qty(float(L["total"]) * R.uniform(0.3, 0.8), 50)
        vi = VI_OF[product]
        row = {"id": did, "code": code("DM"), "buyer_id": buyer,
               "title": "Thu mua %s kg %s cho %s" % (format(int(need), ",").replace(",", "."), vi.lower(),
                                                    pick(["đơn hàng tháng 1/2027", "chuỗi cửa hàng", "nhà máy chế biến",
                                                          "lô xuất khẩu", "dịp Tết Nguyên đán 2027", "bếp ăn công nghiệp"])),
               "description": "Cần nguồn %s ổn định, có truy xuất nguồn gốc vùng trồng, giao theo đợt." % vi.lower(),
               "delivery_from": delivery_from, "delivery_to": delivery_to, "delivery_location": b["address"],
               "budget": money(float(need) * float(L["price"]) * R.uniform(0.95, 1.15), 100000),
               "currency_unit_id": UNIT_ID["VND"],
               "commercial_terms": "Thanh toán chuyển khoản: 30% sau khi ký hợp đồng, 70% sau nghiệm thu.",
               "additional_requirements": pick(["Có chứng nhận VietGAP còn hiệu lực.",
                                                "Kèm phiếu kiểm nghiệm dư lượng thuốc BVTV.", "Có mã số vùng trồng (PUC).",
                                                None]),
               "supplier_scope": "ALL_VERIFIED" if chance(0.8) else "RESTRICTED",
               "submission_due_at": None if status == "DRAFT" else due, "status": status, "published_at": published,
               "closed_at": None if status in ("DRAFT", "PUBLISHED", "CANCELLED") else due,
               "close_reason": None, "cancel_reason": None, "created_at": base - days(1), "created_by": buyer,
               "updated_at": due if status not in ("DRAFT", "PUBLISHED") and due < NOW else base, "updated_by": buyer}
        if status == "CANCELLED":
            row["cancel_reason"] = pick(["Kế hoạch sản xuất của nhà máy thay đổi, tạm dừng thu mua.",
                                         "Khách hàng hủy đơn đặt hàng đầu ra.", "Đã đủ nguồn hàng từ hợp đồng dài hạn."])
            row["updated_at"] = min(base + days(1), NOW - hours(2))
        add("demand", row, F)
        items = [(product, need)]
        other = pick([p for p in b["products"] if p != product] or [product])
        if other != product and chance(0.25):
            items.append((other, qty(float(need) * 0.4, 50)))
        for no, (prod, q) in enumerate(items, 1):
            add("demand_item", {"id": uid("demand_item", "%s:%d" % (did, no)), "demand_id": did, "no": no,
                                "product_id": PRODUCT_ID[prod],
                                "variety_id": L["row"]["variety_id"] if prod == product else None,
                                "product_description": "%s loại 1, đồng đều kích cỡ, không dập" % VI_OF[prod],
                                "required_quantity": q, "quantity_unit_id": UNIT_ID["KG"],
                                "quality_requirements": pick(["Tỷ lệ dập ≤ 5%.", "Đóng thùng 10 kg, dán nhãn truy xuất.",
                                                              "Hạng Loại 1 trở lên, kích cỡ đồng đều.",
                                                              "Đạt mức dư lượng tối đa (MRL) của thị trường EU."]),
                                "created_at": row["created_at"], "created_by": buyer, "updated_at": row["created_at"],
                                "updated_by": buyer}, F)
        criteria = []
        if status != "DRAFT" and chance(0.85):
            weights = pick([[("PRICE", 50), ("QUALITY", 30), ("DELIVERY_TIME", 20)],
                            [("PRICE", 40), ("QUALITY", 40), ("CAPACITY", 20)],
                            [("QUALITY", 50), ("PRICE", 30), ("DELIVERY_TIME", 20)], [("PRICE", 60), ("QUALITY", 40)]])
            for ctype, w in weights:
                add("demand_evaluation_criteria", {
                    "id": uid("demand_evaluation_criteria", "%s:%s" % (did, ctype)), "demand_id": did, "type": ctype,
                    "weight": Dec(w),
                    "description": {"PRICE": "Giá chào thấp nhất đạt điểm tối đa",
                                    "QUALITY": "Hạng chất lượng và bằng chứng kiểm nghiệm",
                                    "CAPACITY": "Khả năng cung ứng đủ số lượng",
                                    "DELIVERY_TIME": "Giao đúng hoặc sớm hơn ngày yêu cầu"}[ctype],
                    "created_at": base, "created_by": buyer, "updated_at": base, "updated_by": buyer}, F)
                criteria.append(ctype)
        if status in ("DRAFT", "NO_PROPOSAL") or (status == "CANCELLED" and chance(0.5)):
            continue
        proposals(did, row, L, criteria, status)


def proposals(did, demand, anchor, criteria, status):
    product = anchor["product"]
    others = [L for L in live_lots() if L is not anchor and L["product"] == product
              and L["supplier"] != anchor["supplier"] and window_ok(L, demand["published_at"] + hours(12))]
    R.shuffle(others)
    chosen = [anchor] + others[:R.randint(0, 2)]
    props, seen = [], set()
    for L in chosen:
        if L["supplier"] in seen:
            continue
        seen.add(L["supplier"])
        submitted = min(max(demand["published_at"], L["publish"]) + hours(R.randint(4, 72)),
                        demand["submission_due_at"] - hours(2))
        if submitted <= L["publish"]:
            continue
        offered = qty(float(L["total"]) * R.uniform(0.25, 0.5), 50)
        price = money(float(L["price"]) * R.uniform(0.95, 1.08), 100)
        pid = uid("supplier_proposal", "%s:%s" % (did, L["id"]))
        p_status = {"PUBLISHED": "SUBMITTED", "CLOSED": "SUBMITTED", "UNDER_EVALUATION": "UNDER_REVIEW",
                    "AWARDED": "NOT_SELECTED", "CANCELLED": "NOT_SELECTED"}[status]
        if status == "PUBLISHED" and len(chosen) > 1 and chance(0.12):
            p_status = "WITHDRAWN"
        row = {"id": pid, "code": code("PR"), "demand_id": did, "supplier_id": L["supplier"], "supply_lot_id": L["id"],
               "offered_quantity": offered, "quantity_unit_id": UNIT_ID["KG"], "unit_price": price,
               "price_unit_id": UNIT_ID["PER_KG"], "currency_unit_id": UNIT_ID["VND"],
               "quality_description": "Lô %s, %s; có ảnh và phiếu chất lượng đính kèm." % (L["code"],
                                                                                         L["row"]["packaging_spec"]),
               "delivery_date": demand["delivery_from"] + days(R.randint(0, 5)),
               "delivery_location": demand["delivery_location"], "delivery_method": L["delivery_method"],
               "additional_terms": pick([None, "Giao 2 đợt cách nhau 5 ngày.",
                                         "Hỗ trợ phí vận chuyển trong bán kính 50 km."]),
               "status": p_status, "submitted_at": submitted,
               "withdrawn_at": clamp(submitted + hours(20)) if p_status == "WITHDRAWN" else None,
               "created_at": submitted, "created_by": L["supplier"], "updated_at": submitted,
               "updated_by": L["supplier"]}
        add("supplier_proposal", row, F)
        add("proposal_evidence", {"id": uid("proposal_evidence", pid), "supplier_proposal_id": pid,
                                  "type": pick(["PRODUCT_IMAGE", "TEST_RESULT", "STANDARD_CERTIFICATE"]),
                                  "file_name": "ho-so-%s.pdf" % row["code"].lower(),
                                  "file_url": "proposals/%s/ho-so.pdf" % row["code"],
                                  "description": "Ảnh lô hàng và phiếu chất lượng gửi kèm hồ sơ", "uploaded_at": submitted,
                                  "created_at": submitted, "created_by": L["supplier"], "updated_at": submitted,
                                  "updated_by": L["supplier"]}, F)
        props.append((row, L))
    if status in ("UNDER_EVALUATION", "AWARDED") and criteria:
        weight = {r["type"]: r["weight"] for r in DATA["demand_evaluation_criteria"] if r["demand_id"] == did}
        scored = []
        when = clamp(demand["submission_due_at"] + hours(R.randint(4, 30)))
        for row, L in props:
            scores = {c: Dec(R.randint(62, 98)) for c in criteria}
            total = sum(scores[c] * weight[c] for c in criteria) / 100
            eid = uid("proposal_evaluation", row["id"])
            ev = add("proposal_evaluation", {"id": eid, "supplier_proposal_id": row["id"],
                                             "total_score": Dec("%.2f" % total), "evaluated_at": when,
                                             "created_at": when, "created_by": demand["buyer_id"], "updated_at": when,
                                             "updated_by": demand["buyer_id"]}, F)
            scored.append((total, ev))
            for c, sc in scores.items():
                add("proposal_criteria_score", {"proposal_evaluation_id": eid, "criteria_type": c, "score": sc,
                                                "created_at": when, "created_by": demand["buyer_id"],
                                                "updated_at": when, "updated_by": demand["buyer_id"]}, F)
        for rank, (_, ev) in enumerate(sorted(scored, key=lambda x: -x[0]), 1):
            ev["rank"] = rank
        props.sort(key=lambda rl: -next(t for t, ev in scored if ev["supplier_proposal_id"] == rl[0]["id"]))
    for row, L in props:
        if status in ("UNDER_EVALUATION", "AWARDED") and chance(0.45):
            negotiate(row, demand, status)
    if status == "AWARDED":
        award(did, demand, props)


def negotiate(row, demand, status):
    start = demand["submission_due_at"] + hours(R.randint(2, 20))
    for rnd in (1, 2) if chance(0.5) else (1,):
        by = "BUYER" if rnd == 1 else "SUPPLIER"
        proposed = money(float(row["unit_price"]) * (0.95 if by == "BUYER" else 0.98), 100)
        last = rnd == 2 or chance(0.6)
        st = ("ACCEPTED" if chance(0.6) else "REJECTED") if last else "COUNTERED"
        if status == "UNDER_EVALUATION" and last and chance(0.4):
            st = "PENDING"
        when = clamp(start + hours(6 * rnd))
        actor = demand["buyer_id"] if by == "BUYER" else row["supplier_id"]
        add("proposal_negotiation", {"id": uid("proposal_negotiation", "%s:%d" % (row["id"], rnd)),
                                     "supplier_proposal_id": row["id"], "round_no": rnd, "initiator_role": by,
                                     "proposed_unit_price": proposed, "proposed_quantity": row["offered_quantity"],
                                     "proposed_terms": "Giao tại kho bên mua, giữ nguyên ngày giao.",
                                     "note": "Đề nghị điều chỉnh giá theo giá thị trường tuần này." if by == "BUYER"
                                     else "Chấp nhận giảm một phần nếu nhận đủ số lượng.",
                                     "status": st, "responded_at": None if st == "PENDING" else clamp(when + hours(5)),
                                     "created_at": when, "created_by": actor, "updated_at": when, "updated_by": actor}, F)
        if st == "ACCEPTED":
            row["unit_price"] = proposed
            NEGOTIATED.add(row["id"])
        if st != "COUNTERED":
            break


def award(did, demand, props):
    if not props:
        return
    confirmed = clamp(demand["submission_due_at"] + hours(R.randint(30, 96)))
    aid = uid("award", did)
    picked = props[:2] if len(props) > 1 and chance(0.35) else props[:1]
    allocations, total = [], Dec(0)
    for row, L in picked:
        q = min(row["offered_quantity"], L["free"])
        if q <= 0:
            continue
        L["free"] -= q
        row["status"] = "SELECTED"
        total += q
        allocations.append((row, L, q))
    add("award", {"id": aid, "demand_id": did, "confirmed_at": confirmed, "total_selected_quantity": total,
                  "status": "CONFIRMED", "created_at": confirmed, "created_by": demand["buyer_id"],
                  "updated_at": confirmed, "updated_by": demand["buyer_id"]}, F)
    for row, L, q in allocations:
        alid = uid("award_allocation", "%s:%s" % (aid, row["id"]))
        due = confirmed + hours(CONFIRM_H)
        if due > NOW:
            st, responded = "PENDING_SUPPLIER_CONFIRMATION", None
        else:
            st = "DECLINED" if chance(0.08) else "CONFIRMED"
            responded = confirmed + hours(R.randint(1, CONFIRM_H - 1))
        add("award_allocation", {"id": alid, "award_id": aid, "supplier_proposal_id": row["id"], "agreed_quantity": q,
                                 "quantity_unit_id": UNIT_ID["KG"], "agreed_unit_price": row["unit_price"],
                                 "price_unit_id": UNIT_ID["PER_KG"], "currency_unit_id": UNIT_ID["VND"],
                                 "agreed_terms": "Theo hồ sơ %s và điều kiện thương mại của nhu cầu %s." % (
                                     row["code"], demand["code"]),
                                 "is_negotiated": row["id"] in NEGOTIATED, "status": st,
                                 "supplier_responded_at": responded,
                                 "decline_reason": "Lô đã bán hết cho khách quen trước khi có kết quả."
                                 if st == "DECLINED" else None,
                                 "confirmation_due_at": due, "created_at": confirmed, "created_by": demand["buyer_id"],
                                 "updated_at": responded or confirmed,
                                 "updated_by": L["supplier"] if responded else demand["buyer_id"]}, F)
        ledger(L, confirmed, "RESERVE", q, "AWARD", demand["code"], demand["buyer_id"])
        if st == "CONFIRMED":
            new_transaction("BUYER_LED_PROCUREMENT", ("award_allocation_id", alid), demand["buyer_id"], L, q,
                            row["unit_price"], confirmed, responded, demand["code"])
        elif st == "DECLINED":
            ledger(L, responded, "RELEASE", q, "AWARD", demand["code"])


# ------------------------------------------------------------------------------------------------ B3.2 auctions
def auctions():
    buyers_ = verified_buyers()
    lots = [L for L in live_lots() if L["free"] > L["total"] * Dec("0.25")]
    R.shuffle(lots)
    plan = (["COMPLETED"] * 45 + ["PENDING_CONFIRMATION"] * 12 + ["ACTIVE"] * 12 + ["SCHEDULED"] * 8 +
            ["NO_WINNER"] * 8 + ["ENDED"] * 5 + ["CANCELLED"] * 5 + ["DRAFT"] * 5)
    R.shuffle(plan)
    for k, status in enumerate(plan, 1):
        L = lots[k % len(lots)]
        q = take(L, R.uniform(0.2, 0.35))
        if q <= 0:
            continue
        aid = uid("auction", k)
        acode = code("AU")
        if status in ("COMPLETED", "NO_WINNER", "CANCELLED"):
            end = max(L["publish"] + days(4), NOW - days(R.randint(3, 25)))
            end = min(end, NOW - days(2))
        elif status == "PENDING_CONFIRMATION":
            end = NOW - hours(R.randint(3, 20))
        elif status == "ENDED":
            end = NOW - hours(R.randint(1, 10))
        elif status == "ACTIVE":
            end = NOW + hours(R.randint(10, 70))
        else:
            end = NOW + days(R.randint(4, 8))
        start = end - days(R.randint(2, 3))
        if status in ("SCHEDULED", "DRAFT"):
            start = NOW + days(R.randint(1, 3))
            end = start + days(R.randint(2, 4))
        published = None if status == "DRAFT" else max(L["publish"] + hours(2), start - days(R.randint(1, 2)))
        if published and published > NOW - hours(1):
            published = NOW - hours(3)
        if published and published >= start:
            start = published + hours(1)
            if start >= end:
                end = start + days(1)
        starting = money(float(L["price"]) * R.uniform(0.88, 0.97), 100)
        min_bid = qty(float(q) * 0.2, 10)
        ended = status in ("COMPLETED", "PENDING_CONFIRMATION", "ENDED", "NO_WINNER")
        row = {"id": aid, "code": acode, "supply_lot_id": L["id"], "supplier_id": L["supplier"],
               "name": "Đấu giá %s kg %s – %s" % (format(int(q), ",").replace(",", "."), VI_OF[L["product"]].lower(),
                                                 L["code"]),
               "description": "Lô %s tại %s; giá khởi điểm tính theo kg, giao trong 3 ngày sau xác nhận." % (
                   L["code"], V.PROVINCE[L["province"]][0]),
               "starting_price": starting, "currency_unit_id": UNIT_ID["VND"], "price_unit_id": UNIT_ID["PER_KG"],
               "quantity": q, "minimum_bid_quantity": min_bid, "start_at": start, "end_at": end,
               "ended_at": end if ended else None, "end_reason": "SCHEDULED_END" if ended else None,
               "delivery_location": L["address"],
               "delivery_terms": "Bên mua nhận tại kho của bên bán" if L["delivery_method"] == "BUYER_PICKUP"
               else "Bên bán giao tới kho bên mua trong bán kính 200 km",
               "additional_conditions": "Mỗi Buyer một giá đặt; giá đặt kín đến khi kết thúc." if chance(0.5) else None,
               "status": status,
               "cancel_reason": "Lô bị ảnh hưởng mưa đá, không đủ hàng đạt loại." if status == "CANCELLED" else None,
               "published_at": published, "created_at": (published or NOW - hours(5)) - days(1),
               "created_by": L["supplier"], "updated_at": min(end, NOW - hours(1)) if ended else (published or NOW - hours(5)),
               "updated_by": L["supplier"]}
        add("auction", row, F)
        if status == "DRAFT":
            L["free"] += q
            continue
        ledger(L, published, "RESERVE", q, "AUCTION", acode)
        if status == "CANCELLED":
            row["end_at"] = max(row["end_at"], published + days(2))
            ledger(L, clamp(published + hours(R.randint(5, 30))), "RELEASE", q, "AUCTION", acode)
            continue
        if status == "SCHEDULED":
            continue
        n_bids = 0 if status == "NO_WINNER" else R.randint(1, 3)
        bids = []
        for j, bid_buyer in enumerate(R.sample(buyers_, n_bids)):
            price = money(float(starting) * R.uniform(1.0, 1.12), 100)
            bq = max(min_bid, qty(R.uniform(float(min_bid), float(q)), 10))
            span = max(2, int((min(end, NOW) - start).total_seconds() // 3600) - 1)
            submitted = start + hours(R.randint(1, span))
            bidid = uid("bid", "%s:%d" % (aid, j))
            brow = add("bid", {"id": bidid, "auction_id": aid, "buyer_id": bid_buyer, "price": price, "quantity": bq,
                               "delivery_preference": pick(["Giao buổi sáng trước 9 giờ",
                                                            "Nhận tại vườn, tự bố trí xe lạnh", None]),
                               "status": "SUBMITTED", "submitted_at": submitted, "created_at": submitted,
                               "created_by": bid_buyer, "updated_at": submitted, "updated_by": bid_buyer}, F)
            bids.append(brow)
            if chance(0.4):
                for no in (1, 2) if chance(0.3) else (1,):
                    t = min(submitted + hours(2 * no), NOW - hours(1))
                    add("bid_history", {"bid_id": bidid, "no": no,
                                        "old_price": money(float(price) * (0.97 - 0.02 * no), 100),
                                        "old_quantity": bq, "changed_at": t, "created_at": t,
                                        "created_by": bid_buyer}, F)
        if status == "NO_WINNER":
            ledger(L, end + hours(1), "RELEASE", q, "AUCTION", acode)
            continue
        if status in ("ACTIVE", "ENDED"):
            if status == "ACTIVE" and len(bids) > 1 and chance(0.2):
                bids[-1]["status"] = "WITHDRAWN"
            continue
        allocated_at = end + hours(R.randint(1, 3))
        remaining, committed = q, Dec(0)
        for brow in sorted(bids, key=lambda x: -x["price"]):
            if remaining <= 0:
                brow["status"] = "REJECTED"
                continue
            aq = min(brow["quantity"], remaining)
            remaining -= aq
            due = allocated_at + hours(CONFIRM_H)
            if status == "PENDING_CONFIRMATION" or due > NOW:
                st, confirmed = "PENDING_CONFIRMATION", None
                brow["status"] = "ACCEPTED"
            else:
                st = pick(["CONFIRMED"] * 8 + ["DECLINED", "EXPIRED"])
                confirmed = allocated_at + hours(R.randint(1, CONFIRM_H - 1)) if st == "CONFIRMED" else None
                brow["status"] = st
            alid = uid("auction_allocation", "%s:%s" % (aid, brow["id"]))
            add("auction_allocation", {"id": alid, "bid_id": brow["id"], "auction_id": aid,
                                       "buyer_id": brow["buyer_id"], "allocated_quantity": aq,
                                       "accepted_price": brow["price"], "status": st, "confirmation_due_at": due,
                                       "confirmed_at": confirmed, "created_at": allocated_at,
                                       "created_by": L["supplier"], "updated_at": confirmed or allocated_at,
                                       "updated_by": brow["buyer_id"] if confirmed else L["supplier"]}, F)
            if st == "CONFIRMED":
                new_transaction("SUPPLIER_LED_AUCTION", ("auction_allocation_id", alid), brow["buyer_id"], L, aq,
                                brow["price"], confirmed, allocated_at, acode)
                committed += aq
        if status == "COMPLETED" and q - committed > 0:
            ledger(L, allocated_at + hours(CONFIRM_H + 1), "RELEASE", q - committed, "AUCTION", acode)


# ------------------------------------------------------------------------------------------------ B3.3 matching
def sessions():
    first = dt.date(2026, 11, 11)
    for d in range(40):
        day = first + days(d)
        for stype, hh in (("MORNING", 8), ("MIDDAY", 11), ("AFTERNOON", 14)):
            if len(SESSIONS) >= 120:
                break
            sched = at(day, hh)
            cutoff = sched - dt.timedelta(minutes=CUTOFF_MIN)
            if sched + hours(1) <= NOW:
                status = "FAILED" if (d, stype) in ((9, "AFTERNOON"), (27, "MORNING")) else "COMPLETED"
            elif cutoff <= NOW < sched:
                status = "CLOSED"
            elif sched <= NOW:
                status = "PROCESSING"
            elif day == TODAY:
                status = "COLLECTING"
            else:
                status = "SCHEDULED"
            row = add("matching_session", {
                "id": uid("matching_session", "%s:%s" % (day, stype)),
                "code": "MS-%s-%s" % (day.strftime("%Y%m%d"), stype[:3]), "trade_date": day, "type": stype,
                "cutoff_at": cutoff, "scheduled_at": sched,
                "started_at": sched if status in ("COMPLETED", "FAILED", "PROCESSING") else None,
                "completed_at": sched + dt.timedelta(minutes=R.randint(1, 4)) if status == "COMPLETED" else None,
                "status": status,
                "failure_reason": "Mất kết nối cơ sở dữ liệu khi chụp sổ lệnh; lệnh được chuyển sang phiên kế tiếp."
                if status == "FAILED" else None,
                "total_buy_orders": None, "total_sell_orders": None, "total_matched_quantity": None,
                "created_at": at(day - days(1), 0, 5), "updated_at": min(sched, NOW) if sched < NOW else at(day - days(1), 0, 5)}, F)
            SESSIONS.append(row)


def session_after(t, until):
    for sx in SESSIONS:
        if sx["cutoff_at"] > t and sx["status"] == "COMPLETED" and sx["scheduled_at"] <= until:
            return sx
    return None


SNAPSHOT = set()
HISTORY_NO = collections.Counter()


def trade_order(kind, owner, when, q, price, zone, dfrom, dto, tif, expires, location, extra):
    oid = uid("trade_order", "%s:%s:%s" % (kind, owner, when.isoformat()))
    row = add("trade_order", {
        "id": oid, "code": code("BO" if kind == "BUY" else "SO"), "type": kind, "quantity": q, "remaining_quantity": q,
        "quantity_unit_id": UNIT_ID["KG"], "limit_price": price, "currency_unit_id": UNIT_ID["VND"],
        "price_unit_id": UNIT_ID["PER_KG"], "delivery_location": location, "delivery_zone_id": ZONE_ID[zone],
        "delivery_from": dfrom, "delivery_to": dto,
        "delivery_conditions": pick(["Giao tại kho trong giờ hành chính", "Nhận hàng 6–10 giờ sáng", None]),
        "time_in_force": tif, "expires_at": expires, "priority_at": when, "status": "OPEN", "submitted_at": when,
        "created_at": when, "created_by": owner, "updated_at": when, "updated_by": owner}, F)
    add("buy_order" if kind == "BUY" else "sell_order",
        dict(id=oid, created_at=when, created_by=owner, updated_at=when, updated_by=owner, **extra), F)
    history(oid, "CREATED", None, {"quantity": str(q), "limitPrice": str(price), "timeInForce": tif}, owner, when)
    return row


def history(oid, action, old, new, by, when):
    HISTORY_NO[oid] += 1
    add("order_history", {"trade_order_id": oid, "no": HISTORY_NO[oid], "action_type": action, "old_values": old,
                          "new_values": new, "changed_by": by, "changed_at": when, "created_at": when,
                          "created_by": by}, F)


def expiry(when, tif):
    if tif == "DAY":
        return at(when.date(), 23, 59)
    return at(when.date() + days(R.randint(5, 14)), 23, 59)


def snapshot(sx, order, q):
    key = (sx["id"], order["id"])
    if key in SNAPSHOT or q <= 0:
        return
    SNAPSHOT.add(key)
    add("matching_session_order", {"matching_session_id": sx["id"], "trade_order_id": order["id"],
                                   "snapshot_quantity": q, "snapshot_price": order["limit_price"],
                                   "snapshot_priority_time": order["priority_at"], "created_at": sx["cutoff_at"]}, F)


def finish(order, status, when, by=None, note=None):
    order["status"] = status
    order["updated_at"] = when
    history(order["id"], status, None, dict({"remaining": str(order["remaining_quantity"])},
                                            **({"reason": note} if note else {})), by, when)


def matching():
    sessions()
    buyers_ = verified_buyers()
    start = at(dt.date(2026, 11, 11), 6)
    graded = [L for L in live_lots() if L["grade"] and at(L["available_to"], 7) > start + days(1)]
    R.shuffle(graded)
    matches = sells = buys = 0
    k = 0
    while (matches < 100 or sells < 150) and k < 3000:
        k += 1
        L = graded[k % len(graded)]
        if L["free"] < L["total"] * Dec("0.1"):
            continue
        lo_t = max(L["publish"] + hours(2), start)
        hi_t = min(at(L["available_to"], 7), NOW - hours(2))
        if lo_t >= hi_t:
            continue
        when = lo_t + dt.timedelta(seconds=R.randint(0, int((hi_t - lo_t).total_seconds())))
        q = take(L, R.uniform(0.15, 0.3))
        if q <= 0:
            continue
        sells += 1
        tif = "DAY" if chance(0.6) else "GTC"
        exp = min(expiry(when, tif), at(L["available_to"], 23, 59))
        sprice = money(float(L["price"]) * R.uniform(0.95, 1.03), 100)
        rank = next(r for g, c, r in GRADES[L["product"]] if g == L["grade"])
        srow = trade_order("SELL", L["supplier"], when, q, sprice, L["zone"], L["row"]["available_from"],
                           L["available_to"], tif, exp, L["address"],
                           {"supply_lot_id": L["id"], "supplier_id": L["supplier"], "quality_grade_id": L["grade"],
                            "quality_information": "Hạng %s; %s" % (grade_code(L), L["row"]["packaging_spec"])})
        ledger(L, when, "RESERVE", q, "SELL_ORDER", srow["code"])
        sold = pending = Dec(0)
        n_buyers = 0 if (matches >= 100 or chance(0.25)) else (2 if chance(0.12) else 1)
        for _ in range(n_buyers):
            buyer = pick(buyers_)
            bwhen = min(when + hours(R.randint(-20, 6)), NOW - hours(2))
            sx = session_after(max(when, bwhen), exp)
            if not sx:
                break
            bq = qty(float(q) * (R.uniform(0.4, 0.6) if n_buyers == 2 else R.uniform(0.6, 1.2)), 10)
            mq = min(bq, q - sold - pending)
            if mq <= 0:
                break
            bprice = money(float(sprice) * R.uniform(1.0, 1.08), 100)
            btif = "DAY" if chance(0.5) else "GTC"
            bexp = max(expiry(bwhen, btif), at(sx["trade_date"], 23, 59))
            worse = [g for g, c, r in GRADES[L["product"]] if r >= rank]
            brow = trade_order("BUY", buyer, bwhen, bq, bprice, L["zone"], L["row"]["available_from"],
                               L["available_to"] + days(5), btif, bexp, BUY[buyer]["address"],
                               {"buyer_id": buyer, "product_id": PRODUCT_ID[L["product"]],
                                "variety_id": L["row"]["variety_id"] if chance(0.4) else None,
                                "required_grade_id": pick(worse),
                                "quality_requirements": pick(["Không dập, đồng đều kích cỡ",
                                                              "Có PUC và nhật ký canh tác", None])})
            buys += 1
            if chance(0.3):
                add("buy_order_certification", {"buy_order_id": brow["id"], "quality_standard_id": STD_ID["VIETGAP"],
                                                "created_at": bwhen, "created_by": buyer}, F)
            snapshot(sx, brow, bq)
            snapshot(sx, srow, q - sold - pending)
            clearing = money((float(sprice) + float(bprice)) / 2, 100)
            mid = uid("match_result", "%s:%s" % (srow["id"], brow["id"]))
            matched_at = sx["scheduled_at"] + dt.timedelta(minutes=2)
            due = matched_at + hours(CONFIRM_H)
            if due > NOW:
                st = pick(["PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"])
                bst, sst = ("CONFIRMED", "PENDING") if st == "PARTIALLY_CONFIRMED" else ("PENDING", "PENDING")
                if st == "PARTIALLY_CONFIRMED" and chance(0.5):
                    bst, sst = sst, bst
                confirmed = None
            else:
                st = pick(["CONFIRMED"] * 17 + ["REJECTED", "REJECTED", "EXPIRED"])
                bst = sst = "CONFIRMED" if st == "CONFIRMED" else "PENDING"
                if st == "REJECTED":
                    bst, sst = pick([("REJECTED", "CONFIRMED"), ("CONFIRMED", "REJECTED")])
                confirmed = matched_at + hours(R.randint(1, CONFIRM_H - 1)) if st == "CONFIRMED" else None
            add("match_result", {"id": mid, "code": code("MR"), "matching_session_id": sx["id"],
                                 "buy_order_id": brow["id"], "sell_order_id": srow["id"], "matched_quantity": mq,
                                 "clearing_price": clearing, "currency_unit_id": UNIT_ID["VND"],
                                 "price_unit_id": UNIT_ID["PER_KG"], "total_amount": mq * clearing,
                                 "buyer_status": bst, "supplier_status": sst, "status": st,
                                 "confirmation_due_at": due, "matched_at": matched_at, "confirmed_at": confirmed,
                                 "cancel_reason": {"REJECTED": "Một bên từ chối kết quả khớp trong hạn xác nhận.",
                                                   "EXPIRED": "Hết hạn xác nhận 24 giờ."}.get(st),
                                 "created_at": matched_at}, F)
            matches += 1
            ex = {"CONFIRMED": "CONFIRMED", "REJECTED": "CANCELLED", "EXPIRED": "CANCELLED"}.get(st, "PENDING_CONFIRMATION")
            for o in (brow, srow):
                add("order_execution", {"id": uid("order_execution", "%s:%s" % (o["id"], mid)),
                                        "trade_order_id": o["id"], "match_result_id": mid, "executed_quantity": mq,
                                        "price": clearing, "status": ex, "executed_at": matched_at,
                                        "created_at": matched_at}, F)
            sx["_matched"] = sx.get("_matched", Dec(0)) + mq
            if st == "CONFIRMED":
                sold += mq
                brow["remaining_quantity"] = bq - mq
                finish(brow, "FILLED" if bq == mq else "PARTIALLY_FILLED", confirmed)
                if bq > mq and brow["expires_at"] < NOW:
                    finish(brow, "EXPIRED", brow["expires_at"])
                new_transaction("ORDER_MATCHING", ("match_result_id", mid), buyer, L, mq, clearing, confirmed,
                                confirmed, srow["code"])
            elif st in ("PENDING_CONFIRMATION", "PARTIALLY_CONFIRMED"):
                pending += mq
                brow["remaining_quantity"] = bq - mq
                if bq > mq:
                    brow["status"] = "PARTIALLY_FILLED"
            elif brow["expires_at"] < NOW:
                finish(brow, "EXPIRED", brow["expires_at"])
        left = q - sold - pending
        srow["remaining_quantity"] = left
        if sold > 0:
            last_commit = max(t for t, op, *_ in LEDGER[L["id"]] if op == "COMMIT")
            finish(srow, "FILLED" if left == 0 and pending == 0 else "PARTIALLY_FILLED", last_commit)
        elif pending > 0:
            srow["status"] = "PARTIALLY_FILLED" if left > 0 else "OPEN"
        if left > 0 and pending == 0 and srow["expires_at"] < NOW:
            finish(srow, "EXPIRED", srow["expires_at"])
            ledger(L, srow["expires_at"], "RELEASE", left, "SELL_ORDER", srow["code"])
        elif left > 0 and pending == 0 and srow["status"] == "OPEN" and chance(0.08):
            t = clamp(when + hours(R.randint(2, 10)))
            finish(srow, "CANCELLED", t, L["supplier"], "Bán trực tiếp cho khách tại vườn")
            ledger(L, t, "RELEASE", left, "SELL_ORDER", srow["code"])
        for sx in SESSIONS:
            if sx["status"] == "COMPLETED" and when < sx["cutoff_at"] < min(srow["expires_at"], NOW) and chance(0.3):
                snapshot(sx, srow, srow["remaining_quantity"] or q)
    # buy orders that found no seller: still open, expired or cancelled
    while buys < 150:
        buyer = pick(buyers_)
        product = pick([p for p in V.TRADED if GRADES[p]])
        when = min(at(dt.date(2026, 11, 15) + days(R.randint(0, 34)), R.randint(6, 17), R.randint(0, 59)),
                   NOW - hours(2))
        tif = "DAY" if chance(0.5) else "GTC"
        exp = expiry(when, tif)
        q = qty(R.uniform(PRICE[product][2], PRICE[product][3]) * 0.3, 50)
        price = money(R.uniform(PRICE[product][0], PRICE[product][1]) * 0.85, 100)
        zone = zone_of(pick(V.HUB[product])[0])
        brow = trade_order("BUY", buyer, when, q, price, zone, when.date() + days(2), when.date() + days(20), tif, exp,
                           BUY[buyer]["address"], {"buyer_id": buyer, "product_id": PRODUCT_ID[product],
                                                   "required_grade_id": GRADES[product][-1][0]})
        buys += 1
        if exp < NOW:
            finish(brow, "EXPIRED", exp)
        elif chance(0.15):
            finish(brow, "CANCELLED", clamp(when + hours(3)), buyer, "Đã mua đủ qua nhu cầu thu mua")
        for sx in SESSIONS:
            if sx["status"] == "COMPLETED" and when < sx["cutoff_at"] < min(exp, NOW) and chance(0.5):
                snapshot(sx, brow, q)
    kinds = {r["id"]: r["type"] for r in DATA["trade_order"]}
    count = collections.Counter()
    for r in DATA.get("matching_session_order", []):
        count[(r["matching_session_id"], kinds[r["trade_order_id"]])] += 1
    for sx in SESSIONS:
        if sx["status"] in ("COMPLETED", "FAILED"):
            sx["total_buy_orders"] = count[(sx["id"], "BUY")]
            sx["total_sell_orders"] = count[(sx["id"], "SELL")]
            sx["total_matched_quantity"] = sx.pop("_matched", Dec(0)) if sx["status"] == "COMPLETED" else Dec(0)
        sx.pop("_matched", None)
