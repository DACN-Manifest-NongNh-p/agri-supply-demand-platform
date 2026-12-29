"""B4-B8 of the seed: term sheet, contract, transportation, tracking, delivery and acceptance, settlement, payment.

How far a transaction got depends on how long ago it was confirmed; each step happens after the previous one and
never after NOW. The partner directory of the coordinator (B5) is filled here too.
"""
import collections

from gen_seed import (BUY, Dec, GRADES, LEDGER, NOW, R, SUP, TODAY, UNIT_ID, USERS, V, VI_OF, add, at, chance,
                      coordinator, days, dt, hours, money, phone, pick, qty, tax_code, uid, vn)
from trading import TX, code, ledger

F_CONTRACT, F_TRANSPORT, F_ACCEPT, F_SETTLE = "06_contract", "07_transport", "08_acceptance", "09_settlement"
PARTNERS = []
ZONE_HOURS = {z[0]: z[5] for z in V.ZONE}


def name_of(uid_):
    u = USERS[uid_]
    return "%s %s" % (u["last"], u["first"])


def lot_snapshot(t):
    L, row = t["lot"], t["row"]
    return {"transactionCode": row["code"], "sourceMechanism": row["source_mechanism"], "sourceRef": t["source_ref"],
            "confirmedAt": int(t["confirmed"].timestamp() * 1000), "buyerName": BUY[t["buyer"]]["name"],
            "supplierName": SUP[t["supplier"]]["name"], "lotCode": L["code"], "crop": VI_OF[L["product"]],
            "variety": L["row"]["name"].split(" – ")[0].replace(VI_OF[L["product"]] + " ", ""),
            "quantity": float(t["q"]), "quantityUnit": "KG", "agreedPrice": float(t["price"]), "priceUnit": "PER_KG",
            "currency": "VND", "totalAmount": float(t["q"] * t["price"]),
            "qualitySummary": row["quality_terms"], "basicDeliveryTerms": row["delivery_terms"]}


DELIVERY_FE = {"SUPPLIER_DELIVERY": "SUPPLIER_DELIVERS", "BUYER_PICKUP": "BUYER_PICKS_UP",
               "THIRD_PARTY_LOGISTICS": "AGREED_CARRIER"}


def additional_terms(t, revised=False):
    L = t["lot"]
    method = L["delivery_method"]
    start = (t["confirmed"] + days(3)).date()
    return {
        "packaging": {"specification": L["row"]["packaging_spec"], "material": "Carton 5 lớp / bao PP mới",
                      "unitWeight": "10 kg" if L["row"]["packaging_type"] == "CARTON" else "25–50 kg",
                      "labelling": "Ghi mã lô, ngày thu hoạch, mã vùng trồng"},
        "storage": {"temperature": L["row"]["storage_temperature"], "humidityAndVentilation": "Thông gió, ẩm 85–90%",
                    "preHandoverRequirement": "Hạ nhiệt sơ bộ trước khi xếp xe"},
        "transportation": {"deliveryLocation": BUY[t["buyer"]]["address"] if method != "BUYER_PICKUP" else L["address"],
                           "deliveryFrom": start.isoformat(),
                           "deliveryTo": (start + days(5 if revised else 3)).isoformat(),
                           "deliveryMethod": DELIVERY_FE[method],
                           "transportCostBy": "BUYER" if method == "BUYER_PICKUP" else "SUPPLIER",
                           "vehicleAndLoading": "Xe tải có bạt hoặc xe lạnh, xếp tối đa 6 tầng thùng"},
        "inspection": {"method": "Kiểm tra ngẫu nhiên 5% số kiện, cân toàn bộ",
                       "timingAndLocation": "Khi nhận hàng tại kho bên mua", "evaluationNotes": "Theo hạng đã thỏa thuận"},
        "acceptance": {"criteria": ["Đúng chủng loại và hạng", "Số lượng ±3%", "Bao bì nguyên vẹn"],
                       "tolerancePercent": 3, "acceptanceWindow": "24 giờ sau khi hàng đến"},
        "rejection": {"conditions": "Dập, thối trên 5% hoặc sai chủng loại",
                      "handlingProcedure": "Lập biên bản, chụp ảnh, hai bên thống nhất phương án trong 48 giờ"},
        "settlement": {"paymentMethod": "Chuyển khoản ngân hàng",
                       "instalments": [{"label": "Đặt cọc", "percent": 30, "dueDays": 3},
                                       {"label": "Sau nghiệm thu", "percent": 70, "dueDays": 7}]
                       if t["q"] * t["price"] > 200_000_000 else [{"label": "Một lần", "percent": 100, "dueDays": 7}],
                       "requiredDocuments": "Biên bản giao nhận, phiếu cân, hóa đơn điện tử"},
        "otherTerms": {"penalties": "Phạt 0,05%/ngày trên giá trị chậm thanh toán"},
    }


def partners():
    regions = {z[0]: z[3] for z in V.ZONE}
    names = ["Vận tải", "Logistics", "Giao nhận", "Vận tải lạnh", "Chuyển phát nông sản", "Vận tải Bắc Nam"]
    used = set()
    for i in range(80):
        while True:
            brand = pick(V.BRAND)
            kind = pick(names)
            bname = "Công ty TNHH %s %s" % (kind, brand)
            if bname not in used:
                used.add(bname)
                break
        prov = pick(["Ho Chi Minh City", "Ha Noi", "Can Tho", "Da Nang", "Dong Nai", "Lam Dong", "Dak Lak", "Hai Phong",
                     "Bac Ninh", "Khanh Hoa", "Gia Lai", "Tay Ninh", "Vinh Long", "Nghe An"])
        cold = "lạnh" in kind or chance(0.3)
        pid = uid("logistics_partner", i)
        status = "PUBLISHED" if i < 66 else pick(["DRAFT", "INACTIVE", "ARCHIVED"])
        created = at(dt.date(2026, 4, 1) + days(R.randint(0, 200)), 10)
        slug = brand.lower().replace(" ", "")
        add("logistics_partner", {"id": pid, "code": "LP-%04d" % (i + 1), "business_name": bname,
                                  "business_reg_no": tax_code(prov),
                                  "business_address": "%d %s, %s" % (R.randint(10, 400), pick(V.STREET), vn(prov)),
                                  "description": "Vận chuyển nông sản %s, %s." % (
                                      "bằng xe lạnh 2–8 °C" if cold else "bằng xe tải thùng kín và mui bạt",
                                      pick(["tuyến miền Tây – TP. Hồ Chí Minh", "tuyến Tây Nguyên – Đông Nam Bộ",
                                            "tuyến Bắc – Nam", "nội vùng đồng bằng sông Hồng", "đi cửa khẩu Lạng Sơn"])),
                                  "contact_name": "%s %s %s" % (pick(V.FAMILY), pick(V.MALE_MIDDLE), pick(V.MALE_GIVEN)),
                                  "contact_phone": phone(), "contact_email": "dieuphoi@%s.vn.test" % slug,
                                  "website": "https://%s.vn.test" % slug if chance(0.6) else None,
                                  "information_source": pick(["Hồ sơ năng lực do doanh nghiệp gửi",
                                                              "Hội chợ nông sản 2026", "Giới thiệu từ hợp tác xã",
                                                              "Trang thông tin của Hiệp hội Vận tải"]),
                                  "last_verified_at": created + days(R.randint(5, 60)) if status == "PUBLISHED" else None,
                                  "status": status, "created_at": created, "created_by": coordinator(),
                                  "updated_at": created + days(3), "updated_by": coordinator()}, F_TRANSPORT)
        methods = ["ROAD"] + (["MULTIMODAL"] if chance(0.2) else []) + (["WATERWAY"] if chance(0.1) else [])
        for m in methods:
            cid = uid("logistics_service_capability", "%s:%s" % (pid, m))
            add("logistics_service_capability", {"id": cid, "logistics_partner_id": pid, "transport_method": m,
                                                 "vehicle_capacity_range": pick(["1,5–5 tấn", "5–15 tấn", "15–30 tấn",
                                                                                 "Container 20/40 feet"]),
                                                 "is_temperature_controlled": cold and m == "ROAD",
                                                 "description": "Xe có định vị GPS, nhiệt kế tự ghi" if cold else
                                                 "Thùng kín có bạt chống mưa",
                                                 "created_at": created, "created_by": None, "updated_at": created}, F_TRANSPORT)
            vehicles = (["REFRIGERATED_TRUCK"] if cold else []) + R.sample(["BOX_TRUCK", "TARP_TRUCK", "CONTAINER_TRUCK",
                                                                            "PICKUP_TRUCK"], 2)
            if m == "WATERWAY":
                vehicles = ["BARGE"]
            for vt in dict.fromkeys(vehicles):
                add("capability_vehicle_type", {"logistics_service_capability_id": cid, "vehicle_type": vt,
                                                "created_at": created}, F_TRANSPORT)
            for cg in R.sample(["FRESH_FRUIT", "VEGETABLE", "GRAIN", "COFFEE_PEPPER", "FROZEN", "DRY_GOODS"], 2):
                add("capability_cargo_category", {"logistics_service_capability_id": cid, "cargo_category": cg,
                                                  "created_at": created}, F_TRANSPORT)
            zone = pick(list(regions))
            for p in regions[zone][:3]:
                add("capability_service_region", {"logistics_service_capability_id": cid, "province": p,
                                                  "created_at": created}, F_TRANSPORT)
        PARTNERS.append(bname)


def fulfil():
    partners()
    by_lot = collections.defaultdict(list)
    for t in TX:
        by_lot[t["lot"]["id"]].append(t)
    paid_at = {}
    for t in TX:
        done = carry(t)
        paid_at[t["id"]] = done
    # a lot whose transactions are all paid is complete
    for lot_id, txs in by_lot.items():
        if all(paid_at[t["id"]] for t in txs):
            L = txs[0]["lot"]
            if L["free"] == 0 or L["available_to"] < TODAY:
                ledger(L, max(paid_at[t["id"]] for t in txs) + hours(1), "COMPLETE", Dec(0), None, None)


def carry(t):
    """Runs one transaction through B4-B8 as far as time allows; returns when it was fully paid, else None."""
    row, L = t["row"], t["lot"]
    buyer, supplier = t["buyer"], t["supplier"]
    t0 = t["confirmed"]
    ts_id = uid("term_sheet", t["id"])
    snap = lot_snapshot(t)
    submitted1 = t0 + hours(R.randint(2, 20))
    review1 = submitted1 + hours(R.randint(3, 30))
    revise = chance(0.2)
    cancelled = chance(0.03) and submitted1 < NOW - days(2)
    status = "PENDING_SUPPLIER_INPUT"
    versions = []
    if submitted1 <= NOW:
        versions.append((1, submitted1, additional_terms(t)))
        status = "PENDING_BUYER_REVIEW"
    confirmed_ts = None
    reviews = []
    if versions and review1 <= NOW:
        if cancelled:
            status = "CANCELLED"
        elif revise:
            reviews.append((1, review1, "REVISION_REQUESTED", "Đề nghị kéo dài thời gian giao hàng thêm 2 ngày "
                                                              "do kho nhận đang bảo trì."))
            status = "REVISION_REQUESTED"
            submitted2 = review1 + hours(R.randint(3, 12))
            if submitted2 <= NOW:
                versions.append((2, submitted2, additional_terms(t, revised=True)))
                status = "PENDING_BUYER_REVIEW"
                review2 = submitted2 + hours(R.randint(2, 12))
                if review2 <= NOW:
                    reviews.append((2, review2, "CONFIRMED", "Đồng ý với điều khoản đã điều chỉnh."))
                    status, confirmed_ts = "CONFIRMED", review2
        else:
            reviews.append((1, review1, "CONFIRMED", None))
            status, confirmed_ts = "CONFIRMED", review1
    current = versions[-1] if versions else None
    add("term_sheet", {"id": ts_id, "code": code("TS"), "trade_transaction_id": t["id"],
                       "current_version": current[0] if current else None, "transaction_snapshot": snap,
                       "additional_terms": current[2] if current else None, "status": status,
                       "generated_at": t0 + dt.timedelta(minutes=5), "submitted_at": current[1] if current else None,
                       "confirmed_at": confirmed_ts, "created_at": t0 + dt.timedelta(minutes=5), "created_by": None,
                       "updated_at": confirmed_ts or (reviews[-1][1] if reviews else (current[1] if current else t0)),
                       "updated_by": buyer if reviews else (supplier if current else None)}, F_CONTRACT)
    version_ids = {}
    for no, when, terms in versions:
        vid = uid("term_sheet_version", "%s:%d" % (ts_id, no))
        version_ids[no] = vid
        last = no == versions[-1][0]
        vst = ("CONFIRMED" if status == "CONFIRMED" else "SUBMITTED") if last else "SUPERSEDED"
        add("term_sheet_version", {"id": vid, "term_sheet_id": ts_id, "version_no": no, "transaction_snapshot": snap,
                                   "additional_terms": terms,
                                   "change_reason": None if no == 1 else "Kéo dài khung giao hàng theo đề nghị của bên mua",
                                   "status": vst, "submitted_by": supplier, "created_at": when, "created_by": supplier},
            F_CONTRACT)
    for no, when, result, comment in reviews:
        add("term_sheet_review", {"id": uid("term_sheet_review", "%s:%d" % (ts_id, no)),
                                  "term_sheet_version_id": version_ids[no], "term_sheet_id": ts_id, "reviewed_by": buyer,
                                  "result": result, "comment": comment, "reviewed_at": when, "created_at": when,
                                  "created_by": buyer}, F_CONTRACT)
    if status == "CANCELLED":
        when = review1
        ledger(L, when, "CANCEL_TRANSACTION", t["q"], "TRANSACTION", row["code"])
        return None
    if not confirmed_ts:
        return None
    # ---------------------------------------------------------------- contract
    cid = uid("contract", t["id"])
    sign_b = confirmed_ts + hours(R.randint(1, 20))
    sign_s = confirmed_ts + hours(R.randint(1, 30))
    signed = [p for p, w in (("BUYER", sign_b), ("SUPPLIER", sign_s)) if w <= NOW]
    activated = max(sign_b, sign_s) if len(signed) == 2 else None
    effective = (activated or confirmed_ts).date()
    expiry = effective + days(R.randint(30, 60))
    cstatus = "ACTIVE" if activated else ("PARTIALLY_SIGNED" if signed else "PENDING_SIGNING")
    if activated and expiry < TODAY:
        cstatus = "EXPIRED"
    ccode = code("CT")
    add("contract", {"id": cid, "code": ccode, "term_sheet_version_id": version_ids[max(version_ids)],
                     "term_sheet_id": ts_id, "trade_transaction_id": t["id"], "type": "SPOT_SUPPLY_CONTRACT",
                     "file_url": "contracts/%s/hop-dong-%s.pdf" % (ccode, ccode.lower()), "effective_date": effective,
                     "expiry_date": expiry, "status": cstatus, "activated_at": activated,
                     "created_at": confirmed_ts + dt.timedelta(minutes=2), "created_by": None,
                     "updated_at": activated or confirmed_ts + dt.timedelta(minutes=2)}, F_CONTRACT)
    for role, who, when in (("BUYER", buyer, sign_b), ("SUPPLIER", supplier, sign_s)):
        done = when <= NOW
        add("contract_signing", {"id": uid("contract_signing", "%s:%s" % (cid, role)), "contract_id": cid,
                                 "party_role": role, "signed_by": who if done else None,
                                 "method": "PLATFORM_CONFIRMATION", "status": "SIGNED" if done else "PENDING",
                                 "signed_at": when if done else None, "confirmed_at": when if done else None,
                                 "created_at": confirmed_ts, "created_by": None, "updated_at": when if done else confirmed_ts,
                                 "updated_by": who if done else None}, F_CONTRACT)
    if not activated:
        return None
    if chance(0.12) and activated + days(2) < NOW:
        when = activated + days(R.randint(1, 3))
        add("contract_amendment", {"id": uid("contract_amendment", cid), "code": code("CA"), "contract_id": cid,
                                   "description": pick(["Điều chỉnh ngày giao hàng từ đợt 1 sang đợt 2 do mưa lớn kéo dài.",
                                                        "Bổ sung điểm giao hàng thứ hai tại kho trung chuyển.",
                                                        "Điều chỉnh số lượng giao giảm 5% do hao hụt sau sơ chế."]),
                                   "document_url": "contracts/%s/phu-luc-01.pdf" % ccode,
                                   "status": pick(["APPROVED", "APPROVED", "PENDING_APPROVAL", "REJECTED"]),
                                   "approved_at": when + hours(6), "created_at": when, "created_by": supplier,
                                   "updated_at": when + hours(6), "updated_by": buyer}, F_CONTRACT)
        amend = DATA_last("contract_amendment")
        if amend["status"] != "APPROVED":
            amend["approved_at"] = None
    return transport(t, activated)


def DATA_last(table):
    from gen_seed import DATA
    return DATA[table][-1]


def transport(t, activated):
    L, row = t["lot"], t["row"]
    buyer, supplier = t["buyer"], t["supplier"]
    method = L["delivery_method"]
    responsible = {"SUPPLIER_DELIVERY": "SUPPLIER", "BUYER_PICKUP": "BUYER", "THIRD_PARTY_LOGISTICS": "THIRD_PARTY"}[method]
    proposer = buyer if responsible == "BUYER" else supplier
    other = supplier if proposer == buyer else buyer
    created = activated + hours(R.randint(2, 12))
    if created > NOW:
        return None
    pickup = at((activated + days(R.randint(1, 2))).date(), R.randint(5, 9))
    lead = ZONE_HOURS.get(L["zone"], 12) + R.randint(0, 6)
    delivery = pickup + hours(lead)
    submitted = created + hours(1)
    revision = chance(0.15)
    confirmed = submitted + hours(R.randint(2, 10)) + (hours(8) if revision else hours(0))
    if confirmed > NOW:
        status = "REVISION_REQUESTED" if revision else "PENDING_CONFIRMATION"
        confirmed = None
    else:
        status = "CONFIRMED"
    pid = uid("transportation_plan", t["id"])
    add("transportation_plan", {"id": pid, "code": code("TP"), "trade_transaction_id": t["id"], "supply_lot_id": L["id"],
                                "responsible_party": responsible,
                                "cost_responsible_party": "BUYER" if responsible == "BUYER" else pick(["SUPPLIER", "SHARED"]),
                                "planned_quantity": t["q"], "quantity_unit_id": UNIT_ID["KG"], "transport_method": "ROAD",
                                "pickup_location": L["address"], "delivery_location": BUY[buyer]["address"],
                                "planned_pickup_at": pickup, "planned_delivery_at": delivery,
                                "vehicle_requirements": "Xe lạnh 2–8 °C" if "°C" in L["row"]["storage_temperature"]
                                and L["row"]["storage_temperature"].startswith("2") else "Xe tải thùng kín, có bạt",
                                "packaging_requirements": L["row"]["packaging_spec"],
                                "note": pick([None, "Liên hệ thủ kho trước 30 phút khi xe tới.",
                                              "Xe vào cổng số 2, cân xe tại trạm cân của bên mua."]),
                                "revision_comment": "Đề nghị lùi giờ lấy hàng sang 7 giờ sáng." if revision else None,
                                "status": status, "confirmed_by": other if confirmed else None, "confirmed_at": confirmed,
                                "created_at": created, "created_by": proposer, "updated_at": confirmed or submitted,
                                "updated_by": other if confirmed else proposer}, F_TRANSPORT)
    if status != "CONFIRMED":
        return None
    departed = pickup + dt.timedelta(minutes=R.randint(-40, 120))
    if departed > NOW:
        return None
    provider = "Xe nhà vườn của bên bán" if responsible == "SUPPLIER" and chance(0.5) else \
        "Xe của bên mua" if responsible == "BUYER" else pick(PARTNERS)
    plate = "%02d%s-%03d.%02d" % (R.choice([51, 61, 62, 63, 64, 65, 66, 67, 68, 71, 72, 81, 83, 29, 30, 49, 47]),
                                  pick(["C", "D", "H", "LD"]), R.randint(100, 999), R.randint(10, 99))
    driver = "%s %s %s" % (pick(V.FAMILY), pick(V.MALE_MIDDLE), pick(V.MALE_GIVEN))
    eta = departed + hours(lead)
    delay = chance(0.15)
    arrived = eta + (hours(R.randint(2, 6)) if delay else dt.timedelta(minutes=R.randint(-30, 40)))
    has_arrived = arrived <= NOW
    sid = uid("shipment_tracking", t["id"])
    arrived_q = qty(float(t["q"]) * R.uniform(0.985, 1.0), 10) if has_arrived else None
    add("shipment_tracking", {"id": sid, "code": code("SH"), "transportation_plan_id": pid, "trade_transaction_id": t["id"],
                              "pickup_location": L["address"], "arrival_location": BUY[buyer]["address"] if has_arrived else None,
                              "transport_provider_name": provider,
                              "vehicle_information": "Xe tải %s – tài xế %s, %s" % (plate, driver, phone()),
                              "departed_at": departed, "estimated_arrival_at": eta + (hours(4) if delay else hours(0)),
                              "arrived_at": arrived if has_arrived else None, "reported_arrived_quantity": arrived_q,
                              "departure_note": "Đã niêm phong thùng xe, nhiệt độ lúc xuất %s." % L["row"]["storage_temperature"],
                              "completion_note": "Hàng tới kho đầy đủ, chờ nghiệm thu." if has_arrived else None,
                              "status": ("ARRIVED" if has_arrived else ("DELAYED" if delay and eta < NOW else "IN_TRANSIT")),
                              "created_at": departed, "created_by": supplier if responsible != "BUYER" else buyer,
                              "updated_at": arrived if has_arrived else departed, "updated_by": supplier}, F_TRANSPORT)
    reporter = supplier if responsible != "BUYER" else buyer
    events = [("DEPARTED", departed, "Xe rời %s" % L["address"].split(",")[0], L["address"])]
    mid = departed + hours(lead // 2)
    if mid <= NOW:
        events.append(("IN_TRANSIT", mid, "Qua trạm thu phí, nhiệt độ thùng ổn định", pick(
            ["Trạm thu phí Long Thành – Dầu Giây", "Trạm thu phí cầu Mỹ Thuận", "Quốc lộ 14, Buôn Ma Thuột",
             "Quốc lộ 1A, Phan Thiết", "Cao tốc Pháp Vân – Cầu Giẽ", "Cao tốc Trung Lương – Mỹ Thuận"])))
    if delay and eta <= NOW:
        events.append(("DELAYED", eta - hours(1), "Kẹt xe do tai nạn trên tuyến, dự kiến trễ 3–5 giờ", None))
        events.append(("ETA_UPDATED", eta - hours(1), "Cập nhật giờ đến dự kiến", None))
    if has_arrived:
        events.append(("ARRIVED", arrived, "Xe đến kho bên mua", BUY[buyer]["address"]))
    for etype, when, desc, loc in events:
        add("transportation_event", {"shipment_tracking_id": sid, "type": etype, "description": desc, "occurred_at": when,
                                     "location_description": loc, "reported_by": reporter, "created_at": when,
                                     "created_by": reporter}, F_TRANSPORT)
    if delay or chance(0.06):
        reported = min(eta - hours(1), NOW - hours(1)) if delay else departed + hours(2)
        if reported <= NOW:
            itype = "DELIVERY_DELAY" if delay else pick(["VEHICLE_BREAKDOWN", "TEMPERATURE_ISSUE", "CARGO_DAMAGE"])
            resolved = has_arrived
            iid = uid("transportation_incident", sid)
            add("transportation_incident", {
                "id": iid, "code": code("IC"), "shipment_tracking_id": sid, "type": itype,
                "description": {"DELIVERY_DELAY": "Ùn tắc kéo dài trên tuyến, xe đến trễ so với kế hoạch.",
                                "VEHICLE_BREAKDOWN": "Xe hỏng máy nén lạnh, phải chuyển tải sang xe khác.",
                                "TEMPERATURE_ISSUE": "Nhiệt độ thùng tăng lên 11 °C trong 40 phút.",
                                "CARGO_DAMAGE": "Một số thùng phía trên bị móp do phanh gấp."}[itype],
                "impact_level": pick(["LOW", "MEDIUM", "MEDIUM", "HIGH"]),
                "status": "RESOLVED" if resolved else "IN_PROGRESS", "reported_by": reporter, "reported_at": reported,
                "assignee_id": coordinator(), "resolved_at": arrived if resolved else None,
                "resolution_note": "Hai bên thống nhất nhận hàng, ghi nhận vào biên bản giao nhận." if resolved else None,
                "created_at": reported, "created_by": reporter, "updated_at": arrived if resolved else reported,
                "updated_by": reporter}, F_TRANSPORT)
            add("incident_evidence", {"id": uid("incident_evidence", iid), "transportation_incident_id": iid,
                                      "file_name": "hien-truong.jpg", "file_url": "incidents/%s/hien-truong.jpg" % iid[:8],
                                      "file_type": "IMAGE", "description": "Ảnh hiện trường do tài xế chụp",
                                      "uploaded_by": reporter, "uploaded_at": reported, "created_at": reported,
                                      "created_by": reporter, "updated_at": reported, "updated_by": reporter}, F_TRANSPORT)
    if not has_arrived:
        return None
    return acceptance(t, sid, arrived, arrived_q)


def acceptance(t, sid, arrived, arrived_q):
    L = t["lot"]
    buyer, supplier = t["buyer"], t["supplier"]
    delivered = arrived + dt.timedelta(minutes=R.randint(20, 120))
    if delivered > NOW:
        return None
    drid = uid("delivery_record", t["id"])
    receiver = "%s %s %s" % (pick(V.FAMILY), pick(V.FEMALE_MIDDLE + V.MALE_MIDDLE), pick(V.FEMALE_GIVEN + V.MALE_GIVEN))
    inspected = delivered + hours(R.randint(1, 20))
    has_acceptance = inspected <= NOW
    roll = R.random()
    result = "FULLY_ACCEPTED" if roll < 0.75 else ("PARTIALLY_ACCEPTED" if roll < 0.97 else "REJECTED")
    if result == "FULLY_ACCEPTED":
        accepted, rejected = arrived_q, Dec(0)
    elif result == "PARTIALLY_ACCEPTED":
        rejected = qty(float(arrived_q) * R.uniform(0.03, 0.12), 10)
        accepted = arrived_q - rejected
    else:
        accepted, rejected = Dec(0), arrived_q
    dr_status = "RECEIVED_PENDING_INSPECTION"
    if has_acceptance:
        dr_status = "CONFIRMED" if result == "FULLY_ACCEPTED" else "DISCREPANCY_PROCESSING"
    add("delivery_record", {"id": drid, "code": code("DR"), "shipment_tracking_id": sid, "trade_transaction_id": t["id"],
                            "arrived_at": arrived, "delivered_at": delivered,
                            "receiving_location": BUY[buyer]["address"], "received_by": buyer, "receiver_name": receiver,
                            "delivered_quantity": arrived_q, "quantity_unit_id": UNIT_ID["KG"], "status": dr_status,
                            "note": "Hàng xếp ngay ngắn, niêm phong còn nguyên." if chance(0.6) else None,
                            "confirmed_at": inspected if dr_status == "CONFIRMED" else None,
                            "created_at": delivered, "created_by": buyer, "updated_at": inspected if has_acceptance else delivered,
                            "updated_by": buyer}, F_ACCEPT)
    add("delivery_evidence", {"id": uid("delivery_evidence", "%s:slip" % drid), "delivery_record_id": drid,
                              "category": "WEIGHT_SLIP", "file_name": "phieu-can.jpg",
                              "file_url": "deliveries/%s/phieu-can.jpg" % drid[:8], "file_type": "IMAGE",
                              "description": "Phiếu cân xe tại trạm cân kho nhận", "uploaded_by": buyer,
                              "uploaded_at": delivered, "created_at": delivered, "created_by": buyer,
                              "updated_at": delivered, "updated_by": buyer}, F_ACCEPT)
    grade = next((c for g, c, _ in GRADES[L["product"]] if g == L["grade"]), "Loại 1")
    criteria = [("PRODUCT_IDENTITY", "Đúng chủng loại, giống", "%s %s" % (VI_OF[L["product"]], L["row"]["name"].split(" – ")[0]
                                                                         .replace(VI_OF[L["product"]] + " ", "")), None),
                ("QUANTITY", "Số lượng giao", "%s kg ±3%%" % format(int(t["q"]), ",").replace(",", "."), UNIT_ID["KG"]),
                ("QUALITY", "Hạng chất lượng", "Hạng %s" % grade, None),
                ("PACKAGING", "Bao bì, nhãn", L["row"]["packaging_spec"], None)]
    for no, (cat, name, expected, unit) in enumerate(criteria, 1):
        passed = None
        observed = None
        if has_acceptance:
            passed = not (cat == "QUALITY" and result != "FULLY_ACCEPTED")
            observed = {"QUANTITY": "%s kg" % format(int(arrived_q), ",").replace(",", "."),
                        "QUALITY": "Đạt hạng %s" % grade if passed else "%s%% số kiện dập, chín quá" % R.randint(4, 12),
                        }.get(cat, "Đạt")
        add("acceptance_criteria", {"id": uid("acceptance_criteria", "%s:%d" % (t["id"], no)),
                                    "trade_transaction_id": t["id"], "category": cat, "name": name,
                                    "description": None, "expected_value": expected[:300], "unit_id": unit,
                                    "is_mandatory": cat != "PACKAGING", "observed_value": observed, "is_passed": passed,
                                    "created_at": t["confirmed"] + hours(1), "created_by": None,
                                    "updated_at": inspected if has_acceptance else t["confirmed"] + hours(1),
                                    "updated_by": buyer if has_acceptance else None}, F_ACCEPT)
    if not has_acceptance:
        return None
    arid = uid("acceptance_record", t["id"])
    add("acceptance_record", {"id": arid, "code": code("AR"), "delivery_record_id": drid, "inspected_by": buyer,
                              "inspector_name": receiver, "inspected_at": inspected, "result": result,
                              "accepted_quantity": accepted, "rejected_quantity": rejected, "quantity_unit_id": UNIT_ID["KG"],
                              "rejection_reason": None if result == "FULLY_ACCEPTED" else
                              "Một phần hàng dập, chín quá mức so với hạng đã thỏa thuận.",
                              "inspection_note": "Kiểm tra 5% số kiện, cân lại toàn bộ.",
                              "created_at": inspected, "created_by": buyer, "updated_at": inspected,
                              "updated_by": buyer}, F_ACCEPT)
    add("delivery_evidence", {"id": uid("delivery_evidence", "%s:photo" % drid), "acceptance_record_id": arid,
                              "category": "RECEIVING_PHOTO", "file_name": "nghiem-thu.jpg",
                              "file_url": "deliveries/%s/nghiem-thu.jpg" % drid[:8], "file_type": "IMAGE",
                              "description": "Ảnh kiện hàng khi mở kiểm tra", "uploaded_by": buyer, "uploaded_at": inspected,
                              "created_at": inspected, "created_by": buyer, "updated_at": inspected, "updated_by": buyer},
        F_ACCEPT)
    discrepancy = None
    settle_from = inspected
    if result != "FULLY_ACCEPTED":
        reply = inspected + hours(R.randint(4, 40))
        dstatus = "RESOLVED" if reply + hours(12) <= NOW else ("NEGOTIATING" if reply <= NOW else "OPEN")
        if result == "REJECTED" and dstatus == "RESOLVED":
            dstatus = pick(["RESOLVED", "DISPUTED"])
        did = uid("delivery_discrepancy", arid)
        add("delivery_discrepancy", {"id": did, "code": code("DD"), "acceptance_record_id": arid,
                                     "type": "QUALITY_DEFECT" if result == "PARTIALLY_ACCEPTED" else "PRODUCT_DISCREPANCY",
                                     "description": "Phát hiện %s kg không đạt hạng khi nghiệm thu." % format(int(rejected), ",").replace(",", "."),
                                     "affected_quantity": rejected, "quantity_unit_id": UNIT_ID["KG"],
                                     "impact_level": "MEDIUM" if result == "PARTIALLY_ACCEPTED" else "HIGH",
                                     "proposed_resolution_type": "PRICE_REDUCTION" if result == "PARTIALLY_ACCEPTED" else "RETURN",
                                     "supplier_response": "Đồng ý giảm trừ phần không đạt." if reply <= NOW else None,
                                     "agreed_resolution_type": "PRICE_REDUCTION" if dstatus == "RESOLVED" else None,
                                     "resolution_note": "Trừ phần không đạt vào bản đối soát." if dstatus == "RESOLVED" else
                                     ("Bên bán không đồng ý kết quả, chuyển điều phối viên hỗ trợ." if dstatus == "DISPUTED" else None),
                                     "status": dstatus, "reported_by": buyer, "reported_at": inspected,
                                     "resolved_at": reply + hours(12) if dstatus == "RESOLVED" else None,
                                     "created_at": inspected, "created_by": buyer,
                                     "updated_at": min(reply, NOW - hours(1)) if reply <= NOW else inspected,
                                     "updated_by": supplier if reply <= NOW else buyer}, F_ACCEPT)
        add("delivery_evidence", {"id": uid("delivery_evidence", "%s:defect" % drid), "delivery_discrepancy_id": did,
                                  "category": "DEFECT_PHOTO", "file_name": "hang-loi.jpg",
                                  "file_url": "deliveries/%s/hang-loi.jpg" % drid[:8], "file_type": "IMAGE",
                                  "description": "Ảnh hàng dập, không đạt hạng", "uploaded_by": buyer,
                                  "uploaded_at": inspected, "created_at": inspected, "created_by": buyer,
                                  "updated_at": inspected, "updated_by": buyer}, F_ACCEPT)
        if dstatus != "RESOLVED":
            return None
        discrepancy = (did, rejected)
        settle_from = reply + hours(12)
        for r in __import__("gen_seed").DATA["delivery_record"]:
            if r["id"] == drid:
                r["status"], r["confirmed_at"] = "CONFIRMED_WITH_DISPUTE" if result == "REJECTED" else "CONFIRMED", settle_from
    if accepted <= 0:
        return None
    return settlement(t, accepted, settle_from, discrepancy)


def settlement(t, accepted, start, discrepancy):
    buyer, supplier = t["buyer"], t["supplier"]
    created = start + hours(R.randint(4, 30))
    if created > NOW:
        return None
    price = t["price"]
    gross = accepted * price
    charges = money(float(gross) * 0.01, 1000) if chance(0.3) else Dec(0)
    deduction = money(float(discrepancy[1] * price) * 0.2, 1000) if discrepancy else Dec(0)
    amount = gross + charges - deduction
    b_conf = created + hours(R.randint(2, 40))
    s_conf = created + hours(R.randint(2, 50))
    both = max(b_conf, s_conf) <= NOW
    status = "CONFIRMED" if both else "PENDING_CONFIRMATION"
    if status == "CONFIRMED" and chance(0.05):
        status, both = "REVISION_REQUESTED", False
    sid = uid("settlement", t["id"])
    add("settlement", {"id": sid, "code": code("ST"), "trade_transaction_id": t["id"],
                       "total_accepted_quantity": accepted, "unit_price": price, "gross_amount": gross,
                       "additional_charges": charges, "total_deductions": deduction, "amount": amount,
                       "currency_unit_id": UNIT_ID["VND"], "status": status,
                       "revision_note": "Đề nghị tính lại phí vận chuyển theo hóa đơn thực tế." if status == "REVISION_REQUESTED" else None,
                       "buyer_confirmed_at": b_conf if b_conf <= NOW and status != "REVISION_REQUESTED" else None,
                       "supplier_confirmed_at": s_conf if s_conf <= NOW and status != "REVISION_REQUESTED" else None,
                       "created_at": created, "created_by": supplier, "updated_at": min(max(b_conf, s_conf), NOW - hours(1)),
                       "updated_by": buyer}, F_SETTLE)
    if charges:
        add("settlement_adjustment", {"id": uid("settlement_adjustment", "%s:charge" % sid), "settlement_id": sid,
                                      "type": "TRANSPORTATION_COST", "direction": "ADDITION", "amount": charges,
                                      "description": "Phí bốc xếp tại kho bên mua", "reason": "Theo điều khoản vận chuyển của hợp đồng",
                                      "is_buyer_agreed": both, "is_supplier_agreed": True, "created_at": created,
                                      "created_by": supplier, "updated_at": created, "updated_by": supplier}, F_SETTLE)
    if deduction:
        add("settlement_adjustment", {"id": uid("settlement_adjustment", "%s:quality" % sid), "settlement_id": sid,
                                      "delivery_discrepancy_id": discrepancy[0], "type": "QUALITY_ADJUSTMENT",
                                      "direction": "DEDUCTION", "amount": deduction,
                                      "description": "Giảm trừ do hàng không đạt hạng khi nghiệm thu",
                                      "reason": "Theo biên bản xử lý sai lệch đã thống nhất", "is_buyer_agreed": True,
                                      "is_supplier_agreed": True, "created_at": created, "created_by": buyer,
                                      "updated_at": created, "updated_by": buyer}, F_SETTLE)
    if not both:
        return None
    confirmed = max(b_conf, s_conf)
    split = [(1, amount)] if amount <= 200_000_000 else [(1, money(float(amount) * 0.3, 1000)),
                                                         (2, amount - money(float(amount) * 0.3, 1000))]
    all_paid = confirmed
    fully = True
    for no, part in split:
        due = (confirmed + days(7 * no)).date()
        oid = uid("payment_obligation", "%s:%d" % (sid, no))
        pay_at = confirmed + days(R.randint(1, 8) * no) + hours(R.randint(1, 8))
        paid = pay_at <= NOW and not (chance(0.08))
        confirm_at = pay_at + hours(R.randint(2, 30))
        conf = paid and confirm_at <= NOW
        status = "PAID" if conf else ("OVERDUE" if due < TODAY and not paid else "PENDING")
        add("payment_obligation", {"id": oid, "code": code("PO"), "settlement_id": sid, "installment_no": no,
                                   "payer_id": buyer, "payee_id": supplier, "amount": part, "currency_unit_id": UNIT_ID["VND"],
                                   "method": "BANK_TRANSFER", "due_date": due,
                                   "terms": "Thanh toán đợt %d trong 7 ngày kể từ ngày xác nhận đối soát." % no,
                                   "paid_amount": part if conf else Dec(0), "outstanding_amount": Dec(0) if conf else part,
                                   "status": status, "created_at": confirmed, "created_by": None,
                                   "updated_at": confirm_at if conf else confirmed, "updated_by": supplier if conf else None},
            F_SETTLE)
        if not paid:
            fully = False
            continue
        rid = uid("payment_record", oid)
        add("payment_record", {"id": rid, "code": code("PM"), "payment_obligation_id": oid, "amount": part,
                               "paid_at": pay_at, "method": "BANK_TRANSFER",
                               "reference_no": "FT26%s%08d" % (pick(["VCB", "BIDV", "AGR", "TCB", "MB"]), R.randint(0, 99999999)),
                               "note": "Chuyển khoản đợt %d hợp đồng" % no, "reported_by": buyer,
                               "confirmed_by": supplier if conf else None, "confirmed_at": confirm_at if conf else None,
                               "status": "CONFIRMED" if conf else "PENDING_VERIFICATION", "created_at": pay_at,
                               "created_by": buyer, "updated_at": confirm_at if conf else pay_at,
                               "updated_by": supplier if conf else buyer}, F_SETTLE)
        add("payment_evidence", {"id": uid("payment_evidence", rid), "payment_record_id": rid,
                                 "file_name": "uy-nhiem-chi.pdf", "file_url": "payments/%s/uy-nhiem-chi.pdf" % rid[:8],
                                 "file_type": "PDF", "description": "Ủy nhiệm chi của ngân hàng", "uploaded_by": buyer,
                                 "uploaded_at": pay_at, "created_at": pay_at, "created_by": buyer, "updated_at": pay_at,
                                 "updated_by": buyer}, F_SETTLE)
        if not conf:
            fully = False
        all_paid = max(all_paid, confirm_at)
    return all_paid if fully else None
