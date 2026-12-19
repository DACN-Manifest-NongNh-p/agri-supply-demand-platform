---
# Generated from farmora_docs/README.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: farmora-overview
title: "Farmora – Tổng quan Nghiệp vụ Hệ thống & Chỉ dẫn Tài liệu"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-21
---

# Farmora – Tổng quan Nghiệp vụ Hệ thống & Chỉ dẫn Tài liệu

## 1. Bối cảnh, Mục đích và Mục tiêu hệ thống

### 1.1. Bối cảnh thực tiễn và Bài toán nghiệp vụ

Chuỗi cung ứng nông sản B2B truyền thống giữa vùng sản xuất (nông hộ, hợp tác xã, doanh nghiệp nông nghiệp) và khối thu mua (nhà máy chế biến, doanh nghiệp xuất khẩu, chuỗi siêu thị, thương nhân phân phối) thường gặp phải **5 điểm nghẽn cốt lõi**:

1. **Thiếu minh bạch về chủ thể và nguồn gốc vùng trồng**: Người mua khó kiểm chứng năng lực pháp lý của nhà cung cấp, vị trí/diện tích vùng trồng thực tế, mã số vùng trồng (`PUC`) và lịch sử canh tác trước khi đặt hàng.
2. **Nguồn cung phân mảnh và không được chuẩn hóa theo lô**: Sản lượng dự kiến từ kế hoạch mùa vụ không được số hóa thành các lô hàng (`Supply Lot`) có quy cách, chỉ tiêu chất lượng, chứng nhận (`VietGAP`, `GlobalG.A.P.`, `Organic`...) và bằng chứng rõ ràng, dẫn đến rủi ro chào bán trùng lặp một lô hàng cho nhiều người mua.
3. **Cơ chế kết nối và hình thành giá cứng nhắc**: Giao dịch nông sản B2B trong thực tế có nhiều hình thái khác nhau (thu mua theo hồ sơ yêu cầu riêng của Buyer, đấu giá lô hàng chất lượng cao/khan hiếm của Supplier, hoặc khớp lệnh nhanh đối với nông sản đã chuẩn hóa phẩm cấp), nhưng thiếu một nền tảng hỗ trợ linh hoạt cả ba cơ chế trên cùng một nguồn dữ liệu lô hàng.
4. **Đứt gãy thông tin sau khi chốt giao dịch**: Sau khi hai bên đồng ý giá và số lượng, quá trình hoàn thiện điều khoản thương mại (`Term Sheet`), ký kết hợp đồng (`Contract`), lập kế hoạch vận chuyển (`Transportation Plan`) và theo dõi hành trình – sự cố trên đường (`Shipment Tracking & Incident`) thường diễn ra rời rạc qua điện thoại/tin nhắn, không có hồ sơ lưu vết thống nhất.
5. **Tranh chấp khi giao nhận, nghiệm thu và đối soát công nợ**: Nông sản là mặt hàng dễ hao hụt, hư hỏng cơ học hoặc biến đổi chất lượng khi vận chuyển. Khi thiếu quy trình ghi nhận tiếp nhận – nghiệm thu (`Delivery & Acceptance`) kèm bằng chứng tại điểm giao và công thức đối soát (`Settlement`) chuẩn hóa, hai bên rất dễ phát sinh tranh chấp về số tiền thực tế phải thanh toán.

### 1.2. Mục đích của Farmora

**Farmora** được xây dựng như một **nền tảng điều phối cung – cầu và quản trị vòng đời giao dịch nông sản B2B xuyên suốt (End-to-End)**:

- Kết nối các nhà cung cấp (`Supplier`) và đơn vị thu mua (`Buyer`) đã được xác minh danh tính và năng lực (`VERIFIED`).
- Số hóa nguồn cung từ vùng sản xuất (`Production Area`) → kế hoạch sản xuất (`Production Plan`) → lô hàng thương mại (`Supply Lot`).
- Cung cấp **3 cơ chế giao dịch** linh hoạt nhưng hội tụ về một cấu trúc giao dịch chuẩn hóa (`Transaction`).
- Đồng hành cùng hai bên trong toàn bộ khâu thực thi hậu giao dịch: lập điều khoản & hợp đồng (`B4`) → lập kế hoạch vận chuyển (`B5`) → theo dõi vận chuyển & sự cố (`B6`) → giao nhận & nghiệm thu (`B7`) → đối soát & theo dõi nghĩa vụ thanh toán (`B8`).

### 1.3. Mục tiêu nghiệp vụ cốt lõi (Business Objectives)

| Mã | Mục tiêu chiến lược | Kết quả đo lường trên hệ thống |
|---|---|---|
| **OBJ-01** | **Chuẩn hóa & xác thực chủ thể, nguồn gốc** | 100% `Supply Lot` công bố trên sàn đều truy xuất ngược được về `Production Plan`, `Production Area` (`VERIFIED`, tọa độ, `PUC`) và `Supplier` (`VERIFIED`). |
| **OBJ-02** | **Kiểm soát tồn kho lô hàng tập trung, chống cam kết trùng** | Duy trì bộ đếm số lượng nguyên tử duy nhất trên `Supply Lot` (`Total = Available + Reserved + In_Transaction`) xuyên suốt cả 3 cơ chế giao dịch. |
| **OBJ-03** | **Đa dạng hóa cơ chế khớp nối cung – cầu** | Hỗ trợ đồng thời: Thu mua do Buyer khởi xướng (`B3.1`), Đấu giá tăng giá do Supplier tổ chức (`B3.2`) và Khớp lệnh hai chiều theo phiên với giá khớp thống nhất (`B3.3`). |
| **OBJ-04** | **Minh bạch hóa thực thi hợp đồng & logistics** | Chuẩn hóa 8 nhóm điều khoản thương mại trên `Term Sheet`/`Contract`; theo dõi xuyên suốt kế hoạch vận chuyển, lịch sử hành trình và bằng chứng sự cố/nghiệm thu. |
| **OBJ-05** | **Khép kín đối soát tài chính & truy vết kiểm toán** | Tính toán chính xác giá trị đối soát từ khối lượng thực tế được nghiệm thu (`Accepted Quantity`) và các khoản điều chỉnh đồng thuận; theo dõi công nợ đến khi hoàn tất thanh toán (`PAID`). |

## 2. Định vị vai trò và Ranh giới hệ thống (System Positioning & Scope)

Một nguyên tắc kiến trúc quan trọng xuyên suốt bộ BRD `B0 → B8` là định vị rõ **Farmora là nền tảng điều phối thông tin, quy trình và hồ sơ giao dịch (Coordination & Ledger Platform)**, không làm thay chức năng vận hành vật lý hay tài chính của các bên chuyên trách:

| Lĩnh vực | Vai trò của Farmora (Trong phạm vi – In Scope) | Ngoài phạm vi của Farmora (Out of Scope trong MVP) |
|---|---|---|
| **1. Chủ thể & Nguồn cung (`B0–B2`)** | Tiếp nhận hồ sơ, kiểm tra tự động và hỗ trợ Coordinator thẩm định KYC/KYB, xác minh vùng trồng & `PUC`; quản lý kế hoạch mùa vụ, thông tin lô hàng, bằng chứng chất lượng và bộ đếm số lượng khả dụng/giữ chỗ. | Không trực tiếp sở hữu vùng trồng, không tự mua đứt bán đoạn nông sản như một thương lái. |
| **2. Giao dịch & Hình thành giá (`B3`)** | Cung cấp công cụ đăng nhu cầu, nộp đề xuất, chấm điểm tham khảo (`B3.1`), tổ chức phiên đấu giá (`B3.2`), vận hành Matching Engine khớp lệnh theo phiên (`B3.3`) và chuẩn hóa kết quả thành `Transaction`. | Không áp đặt giá trần/giá sàn thương mại thay cho thị trường; trong `B3.1` điểm chấm là công cụ hỗ trợ quyết định, quyền chọn cuối cùng thuộc về Buyer. |
| **3. Điều khoản & Hợp đồng (`B4`)** | Tự động sinh `Term Sheet` từ `Transaction` (khóa cứng giá & số lượng đã chốt), quản lý phiên bản thương thảo điều khoản phụ, sinh `Contract Draft` và ghi nhận xác nhận ký kết hai chiều cùng phụ lục sửa đổi (`Contract Amendment`). | Không cung cấp dịch vụ tư vấn/thẩm định pháp lý hợp đồng; không tích hợp chữ ký số CA bên thứ ba trong MVP. |

| Lĩnh vực | Vai trò của Farmora (Trong phạm vi – In Scope) | Ngoài phạm vi của Farmora (Out of Scope trong MVP) |
|---|---|---|
| **4. Vận chuyển & Hành trình (`B5–B6`)** | Ghi nhận kế hoạch vận chuyển (`Transportation Plan`) do hai bên thống nhất; cung cấp danh bạ đơn vị vận tải tham khảo (`Logistics Partner Directory`); ghi nhận nhật ký tiến độ (`Transportation Event`) và sự cố kèm bằng chứng (`Transportation Incident`). | Không đóng vai trò công ty vận tải hay sàn môi giới đặt xe (booking/dispatch); không phân công tài xế; không theo dõi GPS/IoT thời gian thực từ thiết bị trên xe. |
| **5. Giao nhận & Nghiệm thu (`B7`)** | Kế thừa tiêu chí kiểm tra (`Acceptance Criteria`) từ hợp đồng; ghi nhận khối lượng tiếp nhận thực tế (`Delivery Record`), kết luận nghiệm thu (`Acceptance Record`: chấp nhận toàn bộ/một phần/từ chối), sai lệch (`Delivery Discrepancy`) và bằng chứng (`Delivery Evidence`). | Không trực tiếp kiểm định thực địa hay cấp chứng nhận chất lượng; không chấm điểm chất lượng tự động bằng AI/Computer Vision; không tự động phán quyết mức bồi thường pháp lý. |
| **6. Đối soát & Thanh toán (`B8`)** | Tổng hợp số lượng nghiệm thu và đơn giá để tính `Gross Amount`, quản lý các khoản cộng/trừ đồng thuận (`Settlement Adjustment`), chốt bản đối soát (`Settlement`), theo dõi nghĩa vụ thanh toán theo đợt (`Payment Obligation`) và lưu vết khai báo – xác nhận nhận tiền (`Payment Record` & `Payment Evidence`). | Không trực tiếp xử lý dòng tiền, không giữ tiền ký quỹ (Escrow); không tích hợp cổng thanh toán trực tuyến hay API ngân hàng; không phát hành hóa đơn điện tử/kê khai thuế. |

## 3. Các tác nhân tham gia hệ sinh thái (Actors & Stakeholders)

| Tác nhân | Mô tả và Trách nhiệm chính xuyên suốt `B0 → B8` |
|---|---|
| **Supplier** (*Nhà cung cấp*) | Đăng ký và xác minh danh tính, vùng sản xuất (`B0`); lập kế hoạch sản xuất (`B1`); khai báo và công bố lô hàng `Supply Lot` (`B2`); gửi đề xuất cung ứng (`B3.1`), tổ chức đấu giá (`B3.2`) hoặc đặt lệnh bán `Sell Order` (`B3.3`); bổ sung điều khoản `Term Sheet` và xác nhận hợp đồng (`B4`); lập/xác nhận kế hoạch vận chuyển (`B5`); cập nhật khởi hành, tiến độ và sự cố vận chuyển (`B6`); phản hồi và thống nhất phương án xử lý sai lệch nghiệm thu (`B7`); đối chiếu kết quả đối soát và xác nhận đã nhận tiền thanh toán (`B8`). |
| **Buyer** (*Đơn vị thu mua*) | Đăng ký và xác minh hồ sơ doanh nghiệp, người đại diện (`B0-Buyer`); đăng nhu cầu thu mua `Demand`, đánh giá đề xuất và chọn nhà cung cấp (`B3.1`), đặt giá thầu `Bid` (`B3.2`) hoặc đặt lệnh mua `Buy Order` (`B3.3`); xem xét, yêu cầu chỉnh sửa hoặc xác nhận `Term Sheet` và hợp đồng (`B4`); lập/xác nhận kế hoạch vận chuyển (`B5`); theo dõi hành trình, cập nhật sự kiện/sự cố (`B6`); tiếp nhận hàng hóa, kiểm tra tiêu chí, ghi nhận kết quả nghiệm thu và báo cáo sai lệch (`B7`); xác nhận đối soát, chuyển tiền ngoài hệ thống và khai báo thanh toán kèm chứng từ (`B8`). |

| Tác nhân | Mô tả và Trách nhiệm chính xuyên suốt `B0 → B8` |
|---|---|
| **Coordinator** (*Điều phối viên nội bộ*) | Thẩm định hồ sơ xác minh danh tính Supplier, vùng sản xuất (`B0`) và hồ sơ doanh nghiệp/người đại diện Buyer (`B0-Buyer`); giám sát và xử lý ngoại lệ phiên khớp lệnh (`B3.3`); quản trị thông tin đơn vị vận tải trong `Logistics Partner Directory` (`B5`); hỗ trợ điều phối khi phát sinh ngoại lệ hợp đồng (`B4`), sự cố vận chuyển (`B6`), tranh chấp sai lệch nghiệm thu (`B7`) hoặc tranh chấp đối soát – thanh toán (`B8`). |
| **Admin** (*Quản trị viên*) | Quản lý tài khoản nội bộ, phân quyền, quản trị bộ danh mục dùng chung (`CROP_CATEGORY`, `CROP_TYPE`, `VARIETY`, `MEASUREMENT_UNIT`, `QUALITY_STANDARD`, `QUALITY_ATTRIBUTE`, `QUALITY_GRADE`, `DELIVERY_ZONE`) và cấu hình tham số vận hành hệ thống (`SYSTEM_CONFIGURATION`). |
| **Farmora System** (*Hệ thống tự động*) | Thực thi quy tắc kiểm tra dữ liệu (`Validation`); quản lý bộ đếm số lượng `Supply Lot` nguyên tử; chấm điểm hồ sơ (`B3.1`), quản lý thời gian phiên đấu giá (`B3.2`), chạy thuật toán khớp lệnh theo phiên (`B3.3`); tự động sinh `Transaction`, `Term Sheet`, `Contract`, `Settlement`, `Payment Obligation`; theo dõi hạn SLA/quá hạn (`OVERDUE`) và gửi thông báo thời gian thực. |
| **Logistics Partner** (*Đơn vị vận tải ngoài*) | Thực hiện vận chuyển và giao hàng vật lý bên ngoài nền tảng. Thông tin giới thiệu và năng lực dịch vụ được Coordinator đăng tải trong danh bạ `B5` để Buyer/Supplier tra cứu liên hệ; không có tài khoản đăng nhập hệ thống. |

## 4. Kiến trúc Quy trình Nghiệp vụ Tổng thể (B0 → B8)

### 4.1. Sơ đồ luồng nghiệp vụ End-to-End

## 5. Chi tiết từng Giai đoạn và Bước Nghiệp vụ

### 5.1. Giai đoạn 1 – Xác lập chủ thể & Hình thành nguồn cung (`B0`, `B0-Buyer`, `B1`, `B2`)

****B0 – Tiếp nhận và xác minh Nhà cung cấp (`Supplier Onboarding & Verification`)****

- **Tài liệu chi tiết:** 0. analysis_supplier_onboarding_and_verification.md
- **Mục tiêu:** Đảm bảo mọi nhà cung cấp và vùng sản xuất trên Farmora đều có danh tính rõ ràng, hồ sơ minh chứng hợp lệ và truy xuất được nguồn gốc địa lý trước khi tạo nguồn cung.
- **Quy trình chính (`B0.1 → B0.4`):**
  1. **B0.1 Đăng ký Supplier**: Tạo tài khoản (`USER_ACCOUNT`) và hồ sơ nhà cung cấp (`SUPPLIER`) theo 4 loại hình (*Cá nhân/hộ nông dân*, *Hộ kinh doanh*, *Hợp tác xã*, *Doanh nghiệp*).
  2. **B0.2 Xác minh danh tính**: Tải giấy tờ định danh/pháp lý (`VERIFICATION_DOCUMENT`); hệ thống kiểm tra tự động và Coordinator thẩm định (`VERIFICATION_RECORD`) để cấp trạng thái `VERIFIED`.
  3. **B0.3 Khai báo vùng sản xuất**: Chỉ khi danh tính đã `VERIFIED`, Supplier mới được khai báo vùng sản xuất (`PRODUCTION_AREA`: diện tích, địa chỉ, tọa độ/ranh giới, quyền sử dụng, mã vùng trồng `PUC` nếu có) và danh sách cây trồng trong vùng (`PRODUCTION_AREA_CROP`).
  4. **B0.4 Xác minh vùng sản xuất**: Coordinator đối chiếu tài liệu, kiểm tra trùng lặp vùng, xác thực `PUC` (nếu khai báo) và kiểm tra thực địa (khi rủi ro cao) để duyệt vùng sang `VERIFIED`.

****B0-Buyer – Đăng ký và xác minh Người mua (`Buyer Registration & Verification`)****

- **Tài liệu chi tiết:** 0.1. analysis_buyer_registration_and_verification.md
- **Mục tiêu:** Xác thực tư cách pháp nhân doanh nghiệp thu mua và thẩm quyền của người đại diện trước khi cho phép tạo cam kết mua hàng trên hệ thống.
- **Quy trình chính (`B0B.1 → B0B.4`):**
  1. **B0B.1 Tạo tài khoản Buyer** & xác thực email.
  2. **B0B.2 Khai báo hồ sơ Buyer (`BUYER`)**: Thông tin pháp lý doanh nghiệp, địa chỉ trụ sở, thông tin người đại diện (`LEGAL_REPRESENTATIVE` hoặc `AUTHORIZED_REPRESENTATIVE`), nhu cầu thu mua dự kiến và tải tài liệu chứng minh (`BUYER_VERIFICATION_DOCUMENT`).
  3. **B0B.3 Xác minh doanh nghiệp** & **B0B.4 Xác minh người đại diện**: Coordinator thẩm định tuần tự tư cách pháp nhân doanh nghiệp rồi đến quyền đại diện (`BUYER_VERIFICATION_RECORD`). Khi cả hai bước đạt yêu cầu, Buyer chuyển sang `VERIFIED` và được mở khóa quyền giao dịch ở `B3`.

****B1 – Lập kế hoạch sản xuất (`Production Planning`)****

- **Tài liệu chi tiết:** 1. analysis_production_planning.md
- **Mục tiêu:** Ghi nhận kế hoạch canh tác và dự báo sản lượng thu hoạch theo mùa vụ tại từng vùng sản xuất đã xác minh, làm cầu nối truy xuất nguồn gốc giữa vùng trồng (`B0`) và lô hàng thương mại (`B2`).
- **Nội dung chính:** Supplier lập `PRODUCTION_PLAN` gắn với một `PRODUCTION_AREA` (`VERIFIED`) và một giống nông sản (`VARIETY` → `CROP_TYPE`), khai báo mùa vụ, năm sản xuất, diện tích canh tác (`<= diện tích vùng`), phương thức canh tác, thời gian canh tác, khung thời gian thu hoạch dự kiến và sản lượng dự kiến.

****B2 – Khai báo và công bố Lô hàng cung ứng (`Supply Lot Creation`)****

- **Tài liệu chi tiết:** 2. analysis_supply_lot_creation.md
- **Mục tiêu:** Chuyển hóa sản lượng từ kế hoạch sản xuất thành đơn vị hàng hóa thương mại chuẩn hóa (`SUPPLY_LOT`) sẵn sàng tham gia các cơ chế giao dịch ở `B3`.
- **Quy trình chính (`B2.1 → B2.5`):**
  1. **B2.1 Tạo Supply Lot**: Liên kết với `PRODUCTION_PLAN`, khai báo khối lượng tổng (`total_quantity`), số lượng đặt tối thiểu (`minimum_order_quantity`), ngày thu hoạch, thời hạn cung ứng và quy cách đóng gói – bảo quản.
  2. **B2.2 Khai báo chất lượng & bằng chứng**: Nhập các chỉ tiêu chất lượng theo loại nông sản (`SUPPLY_LOT_QUALITY` gắn với `QUALITY_ATTRIBUTE` và `QUALITY_STANDARD`) và tải lên hình ảnh/chứng nhận (`SUPPLY_LOT_EVIDENCE`).
  3. **B2.3 Thiết lập điều kiện thương mại & logistics (`SUPPLY_LOT_TERMS`)**: Giá chào tham khảo, địa điểm/phương thức giao hàng, điều kiện vận chuyển và cho phép giao từng phần hay không.
  4. **B2.4 Công bố & quản lý phiên bản**: Khi công bố (`PUBLISHED`), mọi chỉnh sửa sau đó đều được lưu snapshot vào `SUPPLY_LOT_VERSION`.
  5. **B2.5 Quản lý trạng thái & bộ đếm tồn kho**: Hệ thống duy trì bất biến:
     $$\text{Total Quantity} = \text{Available Quantity} + \text{Reserved Quantity} + \text{In-Transaction Quantity}$$

### 5.2. Giai đoạn 2 – Cơ chế Giao dịch & Khớp nối thị trường (`B3`: `B3.1`, `B3.2`, `B3.3`)

- **Tài liệu khung tổng quát:** 3. analysis_trading_and_market_mechanisms.md

Farmora cung cấp **3 cơ chế giao dịch chuyên biệt** phù hợp với từng hoàn cảnh thương mại, cùng sử dụng chung nguồn `Supply Lot` (`B2`) và cùng kết thúc bằng việc sinh ra bản ghi giao dịch chuẩn hóa **`TRANSACTION`**:

| Tiêu chí so sánh | **B3.1 – Buyer-led Procurement** (*Thu mua do Buyer khởi xướng*) | **B3.2 – Supplier-led Auction** (*Đấu giá do Supplier tổ chức*) | **B3.3 – Agricultural Order Matching** (*Khớp lệnh hai chiều theo phiên*) |
|---|---|---|---|
| **Tài liệu BRD** | 3.1. analysis_buyer_led_procurement.md | 3.2. analysis_supplier_led_auction.md | 3.3. analysis_agricultural_order_matching.md |
| **Bên khởi xướng** | **Buyer** đăng nhu cầu thu mua (`DEMAND`, `DEMAND_ITEM`, `DEMAND_EVALUATION_CRITERIA`). | **Supplier** mở phiên đấu giá tăng giá (`AUCTION`) từ `SUPPLY_LOT`. | **Cả hai bên**: Buyer đặt lệnh mua giới hạn (`BUY_ORDER`), Supplier đặt lệnh bán giới hạn (`SELL_ORDER`). |
| **Khi nào sử dụng?** | Buyer cần mua số lượng lớn, có yêu cầu quy cách/lịch giao đặc thù, muốn thu thập nhiều hồ sơ chào hàng để chấm điểm, thương lượng và chia đơn cho một hoặc nhiều Supplier. | Supplier có lô hàng chất lượng đặc biệt, hàng đầu mùa hoặc nguồn cung khan hiếm, muốn các Buyer cạnh tranh trả giá cao nhất. | Nông sản đã chuẩn hóa theo loại, giống, hạng chất lượng (`QUALITY_GRADE`) và vùng giao nhận (`DELIVERY_ZONE`), cần khớp nối tự động, nhanh chóng theo giá thị trường. |
| **Cơ chế giữ chỗ trên `Supply Lot`** | Không giữ chỗ khi mới nộp `SUPPLIER_PROPOSAL`; chỉ giữ chỗ (`Reserved`) khi Buyer chọn trao thầu (`AWARD_ALLOCATION`). | Giữ chỗ (`Reserved`) ngay trên `SUPPLY_LOT` bằng `auction_quantity` khi phiên đấu giá được công bố. | Giữ chỗ (`Reserved`) ngay trên `SUPPLY_LOT` bằng khối lượng lệnh bán (`SELL_ORDER`) khi lệnh được gửi vào sổ lệnh. |

| Tiêu chí so sánh | **B3.1 – Buyer-led Procurement** (*Thu mua do Buyer khởi xướng*) | **B3.2 – Supplier-led Auction** (*Đấu giá do Supplier tổ chức*) | **B3.3 – Agricultural Order Matching** (*Khớp lệnh hai chiều theo phiên*) |
|---|---|---|---|
| **Cơ chế hình thành giá & lựa chọn** | Hệ thống chấm điểm & xếp hạng hồ sơ (`PROPOSAL_EVALUATION`); Buyer có thể thương thảo nhiều vòng (`PROPOSAL_NEGOTIATION`) và quyết định phân bổ (`AWARD`, `AWARD_ALLOCATION`). | Buyer đặt giá thầu tăng dần (`BID`, lưu lịch sử `BID_HISTORY`); khi kết thúc phiên, Supplier chọn và phân bổ cho một hoặc nhiều Bid thắng (`AUCTION_ALLOCATION`). | Matching Engine chạy theo 3 phiên cố định/ngày (`08:00`, `11:00`, `14:00` – `MATCHING_SESSION`), xác định một **Giá khớp thống nhất (Uniform Clearing Price)** tối đa hóa khối lượng khớp và phân bổ theo ưu tiên **Giá – Thời gian** (`MATCH_RESULT`, `ORDER_EXECUTION`). |
| **Xác nhận tạo `Transaction`** | Supplier xác nhận đồng ý `AWARD_ALLOCATION` → Sinh `TRANSACTION`. | Buyer thắng thầu xác nhận `AUCTION_ALLOCATION` trước hạn → Sinh `TRANSACTION`. | Cả Buyer và Supplier cùng xác nhận `MATCH_RESULT` trước hạn → Sinh `TRANSACTION`. |

### 5.3. Giai đoạn 3 – Chuẩn hóa Điều khoản & Xác lập Hợp đồng (`B4`)

- **Tài liệu chi tiết:** 4. analysis_term_sheet_and_contract_management.md
- **Mục tiêu:** Chuyển hóa giao dịch đã xác nhận (`TRANSACTION`) thành bản điều khoản thương mại đầy đủ (`TERM_SHEET`) và hợp đồng có hiệu lực (`CONTRACT`) mà không làm thay đổi các thông tin cốt lõi (đơn giá, số lượng, lô hàng, đối tác) đã chốt ở `B3`.
- **Quy trình chính (`B4.1 → B4.4`):**
  1. **B4.1 Tự động tạo Term Sheet**: Ngay khi `TRANSACTION` đạt trạng thái `CONFIRMED`, hệ thống tự động sinh `TERM_SHEET` với vùng `Transaction_snapshot` **bất biến (chỉ đọc)**.
  2. **B4.2 Bổ sung điều khoản thương mại**: Supplier điền 8 nhóm điều khoản thực thi (`Additional_terms`: *Đóng gói*, *Bảo quản*, *Vận chuyển*, *Kiểm tra hàng*, *Tiêu chí nghiệm thu*, *Điều kiện từ chối & xử lý sai lệch*, *Đối soát & thanh toán*, *Điều khoản khác*) và gửi cho Buyer. Mỗi lần gửi tạo một phiên bản lịch sử `TERM_SHEET_VERSION`.
  3. **B4.3 Xem xét và xác nhận Term Sheet**: Buyer đánh giá phiên bản mới nhất qua `TERM_SHEET_REVIEW` (*Xác nhận `CONFIRMED`* hoặc *Yêu cầu chỉnh sửa `REVISION_REQUESTED` kèm lý do*).
  4. **B4.4 Tạo và xác nhận Hợp đồng**: Khi `TERM_SHEET_VERSION` được Buyer xác nhận, hệ thống tự động sinh `CONTRACT` kèm 2 bản ghi xác nhận ký kết `CONTRACT_SIGNING` cho `BUYER` và `SUPPLIER`. Khi **cả hai bên** đều xác nhận trên hệ thống (`Signing_status = SIGNED`), hợp đồng chính thức có hiệu lực (`ACTIVE`). Mọi sửa đổi sau khi `ACTIVE` được quản lý qua phụ lục `CONTRACT_AMENDMENT`.

### 5.4. Giai đoạn 4 – Tổ chức Vận chuyển, Giám sát Hành trình & Giao nhận Nghiệm thu (`B5`, `B6`, `B7`)

****B5 – Lập kế hoạch và điều phối vận chuyển (`Transportation Planning & Coordination`)****

- **Tài liệu chi tiết:** 5. analysis_transportation_planning_and_coordination.md
- **Mục tiêu:** Hỗ trợ hai bên thống nhất kế hoạch vận chuyển chi tiết cho từng chuyến hàng và cung cấp danh bạ đơn vị vận tải để tra cứu liên hệ khi cần.
- **Quy trình chính (`B5.1 → B5.4`):**
  1. **B5.1 Tiếp nhận phương án vận chuyển**: Hệ thống trích xuất điều khoản vận chuyển từ `TERM_SHEET` / `CONTRACT` (bên chịu trách nhiệm tổ chức vận chuyển, bên chịu chi phí, địa điểm, khung thời gian).
  2. **B5.2 Lập kế hoạch vận chuyển (`TRANSPORTATION_PLAN`)**: Bên phụ trách lập kế hoạch cho một hoặc nhiều chuyến hàng của giao dịch (số lượng vận chuyển của chuyến, phương thức vận chuyển, điểm lấy/giao, thời gian dự kiến, yêu cầu phương tiện/đóng gói).
  3. **B5.3 Tra cứu Danh bạ đơn vị vận tải (`Logistics Partner Directory`)**: Buyer/Supplier có thể tìm kiếm, lọc thông tin liên hệ và năng lực dịch vụ của các đơn vị vận tải bên ngoài (`LOGISTICS_PARTNER`, `LOGISTICS_SERVICE_CAPABILITY`) do Coordinator quản trị để chủ động liên hệ thuê xe bên ngoài nền tảng.
  4. **B5.4 Xem xét và xác nhận kế hoạch**: Bên đối ứng xem xét, yêu cầu chỉnh sửa (`REVISION_REQUESTED`) hoặc xác nhận kế hoạch (`CONFIRMED`) để sẵn sàng xuất phát.

****B6 – Theo dõi vận chuyển và xử lý sự cố (`Transportation Tracking & Incident Management`)****

- **Tài liệu chi tiết:** 6. analysis_transportation_tracking_and_incident_management.md
- **Mục tiêu:** Theo dõi hành trình thực tế của từng chuyến hàng từ lúc xuất phát đến khi tới địa điểm giao và ghi nhận minh bạch các sự cố phát sinh trên đường.
- **Quy trình chính (`B6.1 → B6.5`):**
  1. **B6.1 Khởi tạo theo dõi vận chuyển**: Khi bàn giao hàng cho nhà xe, Supplier cập nhật thời điểm khởi hành thực tế, thông tin nhà xe/phương tiện để tạo phiên theo dõi `SHIPMENT_TRACKING` (`IN_TRANSIT`).
  2. **B6.2 Cập nhật tiến độ vận chuyển**: Buyer hoặc Supplier cập nhật các mốc sự kiện hành trình bất biến (`TRANSPORTATION_EVENT`: *Khởi hành*, *Đang di chuyển*, *Tạm dừng trung gian*, *Cập nhật ETA*, *Chậm tiến độ*...).
  3. **B6.3 Báo cáo sự cố** & **B6.4 Phối hợp xử lý sự cố**: Khi có rủi ro trên đường (hỏng xe, kẹt tuyến, sự cố nhiệt độ bảo quản, hư hỏng hàng hóa), các bên tạo báo cáo `TRANSPORTATION_INCIDENT` kèm tệp minh chứng `INCIDENT_EVIDENCE`, trao đổi phương án khắc phục và cập nhật kết quả giải quyết (`RESOLVED`).
  4. **B6.5 Ghi nhận hoàn tất vận chuyển**: Khi xe đến điểm giao, chuyến hàng được cập nhật thời điểm đến thực tế và chuyển sang trạng thái `ARRIVED` để bàn giao sang bước nghiệm thu `B7`.

****B7 – Giao nhận và nghiệm thu (`Delivery & Acceptance`)****

- **Tài liệu chi tiết:** 7. analysis_delivery_and_acceptance.md
- **Mục tiêu:** Tách bạch rõ mốc bàn giao hàng hóa vật lý tại kho Buyer và quyết định nghiệm thu chất lượng – số lượng theo tiêu chí hợp đồng, đồng thời lưu trữ hồ sơ bằng chứng và phương án xử lý sai lệch.
- **Quy trình chính (`B7.1 → B7.5`):**
  1. **B7.1 Tiếp nhận hàng hóa**: Buyer nhận hàng từ chuyến vận chuyển đã `ARRIVED` và tạo `DELIVERY_RECORD` ghi nhận thời gian nhận, địa điểm, người đại diện nhận và khối lượng thực tế bàn giao (`delivered_quantity`).
  2. **B7.2 Kiểm tra và đối chiếu hàng hóa**: Buyer đối chiếu lô hàng thực tế với danh sách tiêu chí kiểm tra `ACCEPTANCE_CRITERIA` (kế thừa từ `Term Sheet`/`Contract`: chủng loại, số lượng, bao bì, ngoại quan, chất lượng, điều kiện bảo quản) và tải lên bằng chứng `DELIVERY_EVIDENCE` (ảnh chụp, phiếu cân, biên bản bàn giao, báo cáo giám định độc lập).
  3. **B7.3 Ghi nhận kết quả nghiệm thu**: Buyer lập `ACCEPTANCE_RECORD` theo 1 trong 3 kết luận: *Chấp nhận toàn bộ (`FULLY_ACCEPTED`)*, *Chấp nhận một phần (`PARTIALLY_ACCEPTED`)* hoặc *Từ chối toàn bộ (`REJECTED`)*, tách rõ khối lượng chấp nhận (`accepted_quantity`) và khối lượng từ chối (`rejected_quantity`).
  4. **B7.4 Xử lý sai lệch và khiếu nại**: Khi có hàng không đạt yêu cầu, Buyer tạo `DELIVERY_DISCREPANCY` kèm bằng chứng; Supplier phản hồi và hai bên thương lượng phương án xử lý (*điều chỉnh thương mại/giảm giá*, *giao bổ sung*, *đổi hàng*, *trả hàng*...) để chuyển sang `RESOLVED`/`CLOSED` hoặc đánh dấu tranh chấp `DISPUTED`.
  5. **B7.5 Xác nhận kết quả giao nhận**: Tổng hợp tổng khối lượng thực giao, chấp nhận, từ chối và trạng thái sai lệch (`CONFIRMED` hoặc `CONFIRMED_WITH_DISPUTE`) để chuyển sang bước đối soát `B8`.

### 5.5. Giai đoạn 5 – Đối soát Tài chính & Theo dõi Nghĩa vụ Thanh toán (`B8`)

- **Tài liệu chi tiết:** 8. analysis_settlement_and_payment_tracking.md
- **Mục tiêu:** Xác định giá trị thanh toán cuối cùng của giao dịch dựa trên khối lượng hàng hóa thực tế được nghiệm thu cùng các khoản điều chỉnh đồng thuận, và theo dõi việc thực hiện nghĩa vụ thanh toán giữa Buyer và Supplier cho đến khi hoàn tất.
- **Quy trình chính (`B8.1 → B8.6`):**
  1. **B8.1 Tổng hợp dữ liệu giao dịch**: Hệ thống tự động tổng hợp đơn giá và điều khoản thanh toán từ `Transaction`/`Contract`, chi phí vận chuyển thỏa thuận từ `Transportation Plan` và khối lượng chấp nhận cùng kết quả xử lý sai lệch từ `Acceptance Record`/`Delivery Discrepancy`.
  2. **B8.2 Xác định giá trị đối soát**: Hệ thống khởi tạo bản đối soát `SETTLEMENT` và tính toán theo công thức chuẩn:
     $$\text{Gross Amount} = \text{Total Accepted Quantity} \times \text{Unit Price}$$
     $$\text{Settlement Amount} = \text{Gross Amount} + \text{Additional Charges} - \text{Total Deductions}$$
     Trong đó mỗi khoản cộng/trừ được ghi nhận chi tiết qua `SETTLEMENT_ADJUSTMENT` và phải được cả Buyer lẫn Supplier đồng ý (`agreed_by_buyer = true`, `agreed_by_supplier = true`).
  3. **B8.3 Đối chiếu và xác nhận kết quả đối soát**: Buyer và Supplier kiểm tra bảng kê đối soát, yêu cầu điều chỉnh (`REVISION_REQUESTED`) nếu có sai sót, hoặc cùng xác nhận (`CONFIRMED`) để khóa số liệu đối soát.
  4. **B8.4 Ghi nhận nghĩa vụ thanh toán**: Từ `SETTLEMENT` đã `CONFIRMED`, hệ thống sinh một hoặc nhiều đợt/nghĩa vụ thanh toán `PAYMENT_OBLIGATION` theo điều khoản hợp đồng (số tiền phải trả, hạn thanh toán `due_date`, phương thức thanh toán, theo dõi `paid_amount` và `outstanding_amount`).
  5. **B8.5 Cập nhật và theo dõi trạng thái thanh toán**: Buyer chuyển tiền bên ngoài nền tảng, sau đó khai báo lần thanh toán `PAYMENT_RECORD` kèm chứng từ ủy nhiệm chi/biên lai `PAYMENT_EVIDENCE` (`PENDING_VERIFICATION`). Supplier kiểm tra tài khoản thực tế và xác nhận đã nhận tiền (`CONFIRMED`) để hệ thống khấu trừ dư nợ (`PARTIALLY_PAID` → `PAID`). Nếu quá hạn `due_date`, hệ thống tự động cảnh báo `OVERDUE`.
  6. **B8.6 Xác nhận hoàn tất nghĩa vụ tài chính**: Khi tất cả `PAYMENT_OBLIGATION` của giao dịch đều đạt trạng thái `PAID`, giao dịch được đánh dấu hoàn tất toàn bộ nghĩa vụ tài chính (`COMPLETED`).

## 6. Kiến trúc Dữ liệu & Các Nguyên tắc Thiết kế Cốt lõi

### 6.1. Tổng quan 15 Phân hệ Dữ liệu (`M01` – `M15`)

Toàn bộ mô hình dữ liệu của Farmora gồm **69 thực thể (Entities)** và **108 mối quan hệ (Relationships)**, được chia thành **15 phân hệ chức năng** trong farmora_data_specification.md và thể hiện trực quan qua **13 tab** trong sơ đồ farmora_erd.drawio:

| Mã phân hệ | Tên phân hệ dữ liệu | Bước quy trình | Tab tương ứng trong `farmora_erd.drawio` | Số thực thể | Các thực thể cốt lõi (ERD Entities) |
|---|---|---|---|---|---|
| **M01** | Tài khoản & Vai trò (`ACC`) | Dùng chung (`B0`, `B0-Buyer`) | `1. Tài khoản & vai trò` | 2 | `USER_ACCOUNT`, `COORDINATOR` *(cùng chuyên biệt hóa sang `SUPPLIER`, `BUYER`)* |
| **M02** | Danh mục & Cấu hình hệ thống (`CAT`) | Dùng chung (`B0 → B8`) | `2. Danh mục & cấu hình hệ thống` | 9 | `CROP_CATEGORY`, `CROP_TYPE`, `VARIETY`, `MEASUREMENT_UNIT`, `QUALITY_STANDARD`, `QUALITY_ATTRIBUTE`, `QUALITY_GRADE`, `DELIVERY_ZONE`, `SYSTEM_CONFIGURATION` |
| **M03** | Supplier & Vùng sản xuất (`B0`) | `B0` | `0. Tổng quan` & `1. Tài khoản & vai trò` | 5 | `SUPPLIER`, `PRODUCTION_AREA`, `PRODUCTION_AREA_CROP`, `VERIFICATION_DOCUMENT`, `VERIFICATION_RECORD` |
| **M04** | Đăng ký & Xác minh Buyer (`B0-Buyer`) | `B0-Buyer` | `0. Tổng quan` & `1. Tài khoản & vai trò` | 3 | `BUYER`, `BUYER_VERIFICATION_DOCUMENT`, `BUYER_VERIFICATION_RECORD` |
| **M05** | Kế hoạch sản xuất (`B1`) | `B1` | `3. B1 – Kế hoạch sản xuất` | 1 | `PRODUCTION_PLAN` |
| **M06** | Lô hàng cung ứng (`B2`) | `B2` | `4. B2 – Supply Lot` | 5 | `SUPPLY_LOT`, `SUPPLY_LOT_QUALITY`, `SUPPLY_LOT_EVIDENCE`, `SUPPLY_LOT_TERMS`, `SUPPLY_LOT_VERSION` |
| **M07** | Thu mua do Buyer khởi xướng (`B3.1`) | `B3.1` | `5. B3.1 – Buyer-led Procurement` | 9 | `DEMAND`, `DEMAND_ITEM`, `DEMAND_EVALUATION_CRITERIA`, `SUPPLIER_PROPOSAL`, `PROPOSAL_EVIDENCE`, `PROPOSAL_EVALUATION`, `PROPOSAL_NEGOTIATION`, `AWARD`, `AWARD_ALLOCATION` |
| **M08** | Đấu giá do Supplier tổ chức (`B3.2`) | `B3.2` | `6. B3.2 – Supplier-led Auction` | 4 | `AUCTION`, `BID`, `BID_HISTORY`, `AUCTION_ALLOCATION` |

| Mã phân hệ | Tên phân hệ dữ liệu | Bước quy trình | Tab tương ứng trong `farmora_erd.drawio` | Số thực thể | Các thực thể cốt lõi (ERD Entities) |
|---|---|---|---|---|---|
| **M09** | Khớp lệnh nông sản theo phiên (`B3.3`) | `B3.3` | `7. B3.3 – Order Matching` | 7 | `ORDER`, `BUY_ORDER`, `SELL_ORDER`, `ORDER_HISTORY`, `ORDER_EXECUTION`, `MATCHING_SESSION`, `MATCH_RESULT` |
| **M10** | Giao dịch chuẩn hóa (`B3 Chung`) | `B3` | `0. Tổng quan` & các tab `B3.1–B8` | 1 | `TRANSACTION` |
| **M11** | Điều khoản & Hợp đồng (`B4`) | `B4` | `8. B4 – Term Sheet & Contract` | 6 | `TERM_SHEET`, `TERM_SHEET_VERSION`, `TERM_SHEET_REVIEW`, `CONTRACT`, `CONTRACT_SIGNING`, `CONTRACT_AMENDMENT` |
| **M12** | Kế hoạch vận chuyển & Danh bạ vận tải (`B5`) | `B5` | `9. B5 – Vận chuyển & danh bạ vận tải` | 3 | `TRANSPORTATION_PLAN`, `LOGISTICS_PARTNER`, `LOGISTICS_SERVICE_CAPABILITY` |
| **M13** | Theo dõi vận chuyển & Sự cố (`B6`) | `B6` | `10. B6 – Theo dõi vận chuyển & sự cố` | 4 | `SHIPMENT_TRACKING`, `TRANSPORTATION_EVENT`, `TRANSPORTATION_INCIDENT`, `INCIDENT_EVIDENCE` |
| **M14** | Giao nhận & Nghiệm thu (`B7`) | `B7` | `11. B7 – Giao nhận & nghiệm thu` | 5 | `ACCEPTANCE_CRITERIA`, `DELIVERY_RECORD`, `ACCEPTANCE_RECORD`, `DELIVERY_DISCREPANCY`, `DELIVERY_EVIDENCE` |
| **M15** | Đối soát & Theo dõi thanh toán (`B8`) | `B8` | `12. B8 – Đối soát & thanh toán` | 5 | `SETTLEMENT`, `SETTLEMENT_ADJUSTMENT`, `PAYMENT_OBLIGATION`, `PAYMENT_RECORD`, `PAYMENT_EVIDENCE` |
| | **Tổng cộng toàn hệ thống** | **`B0 → B8`** | **13 Tabs (`0. Tổng quan` + 12 tab phân hệ)** | **69** | **69 Entities (10 Weak Entities) · 108 Relationships (10 Identifying)** |

### 6.2. Bốn nguyên tắc thiết kế dữ liệu cốt lõi

1. **Chuỗi truy xuất nguồn gốc bất biến (End-to-End Traceability Chain)**:
   Từ bất kỳ chứng từ thanh toán (`PAYMENT_RECORD`) hay biên bản nghiệm thu (`ACCEPTANCE_RECORD`) nào, hệ thống đều truy vết ngược được về:
   `PAYMENT_RECORD` → `PAYMENT_OBLIGATION` → `SETTLEMENT` → `DELIVERY_RECORD` / `ACCEPTANCE_RECORD` → `SHIPMENT_TRACKING` → `TRANSPORTATION_PLAN` → `CONTRACT` → `TERM_SHEET_VERSION` → `TRANSACTION` → Kết quả khớp nối (`AWARD_ALLOCATION` / `AUCTION_ALLOCATION` / `MATCH_RESULT`) → `SUPPLY_LOT` (kèm bằng chứng chất lượng) → `PRODUCTION_PLAN` → `PRODUCTION_AREA` (tọa độ, mã vùng trồng `PUC`, hồ sơ xác minh `VERIFICATION_RECORD`) → `SUPPLIER`.
2. **Xác nhận kép hai chiều (Dual Confirmation Pattern)**:
   Mọi cam kết làm phát sinh quyền và nghĩa vụ giữa Buyer và Supplier đều yêu cầu xác nhận hai chiều có lưu dấu thời gian:
   - Xác nhận giao dịch (`TRANSACTION`: `buyer_confirmed_at`, `supplier_confirmed_at`).
   - Xác nhận điều khoản (`TERM_SHEET_VERSION` do Supplier gửi – `TERM_SHEET_REVIEW` do Buyer xác nhận) và ký kết hợp đồng (`CONTRACT_SIGNING` cho cả `BUYER` và `SUPPLIER`).
   - Xác nhận kế hoạch vận chuyển (`TRANSPORTATION_PLAN`: `created_by` bên tổ chức – `confirmed_by` bên đối ứng).
   - Xác nhận đối soát (`SETTLEMENT`: `confirmed_by_buyer_at`, `confirmed_by_supplier_at`) và xác nhận thanh toán (`PAYMENT_RECORD`: Buyer `reported_by` – Supplier `confirmed_by`).
3. **Nhật ký lịch sử và kiểm toán bất biến (Immutable Audit Logs)**:
   Các thực thể lưu lịch sử quyết định và phiên bản (`VERIFICATION_RECORD`, `BUYER_VERIFICATION_RECORD`, `SUPPLY_LOT_VERSION`, `BID_HISTORY`, `ORDER_HISTORY`, `ORDER_EXECUTION`, `TERM_SHEET_VERSION`, `TERM_SHEET_REVIEW`, `TRANSPORTATION_EVENT`) chỉ cho phép thêm mới (`Append-only`), không cho phép sửa đè hoặc xóa vật lý nhằm bảo toàn bằng chứng khi đối soát và giải quyết tranh chấp.
4. **Tách biệt phần đã thống nhất và phần đang tranh chấp (Non-blocking Dispute Isolation)**:
   Khi phát sinh sai lệch một phần tại bước nghiệm thu (`B7`) hoặc đối soát (`B8`), hệ thống cho phép hai bên tiếp tục chốt và thanh toán cho phần khối lượng/giá trị đã thống nhất (`CONFIRMED_WITH_DISPUTE`), đồng thời tách riêng phần còn tranh chấp (`DISPUTED`) để theo dõi xử lý độc lập, tránh làm đóng băng toàn bộ dòng chảy thương mại.
