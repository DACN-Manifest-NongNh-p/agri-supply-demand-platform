---
# Generated from farmora_docs/analysis/3. analysis_trading_and_market_mechanisms.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-3-trading-and-market-mechanisms
title: "Quy trình B3. Cơ chế giao dịch và thị trường"
audience: [coordinator, admin]
lang: vi
version: "1.2"
effective_date: 2026-11-18
status: "Draft – chờ review"
---

# Quy trình B3. Cơ chế giao dịch và thị trường

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả **tổng quan** phân hệ **B3 – Cơ chế giao dịch và thị trường** của Farmora: các cơ chế giao dịch, quy trình giao dịch tổng quát, các nguyên tắc nghiệp vụ chung và yêu cầu áp dụng cho mọi cơ chế.

Mỗi cơ chế được đặc tả chi tiết trong một tài liệu riêng (xem mục 3.1). Khi có khác biệt, tài liệu chi tiết được ưu tiên cho phần riêng của cơ chế đó; tài liệu này được ưu tiên cho các quy tắc chung.

### 1.2. Bối cảnh

Sau B2, Farmora đã có các Supply Lot được công bố, truy xuất được về Production Plan và Production Area đã xác minh. B3 là nơi nguồn cung gặp nhu cầu và giá giao dịch được hình thành.

Farmora cung cấp ba cơ chế:

1. **Buyer-led Procurement:** Buyer tạo nhu cầu mua (Demand), công bố kèm thời hạn tiếp nhận; các Supplier gửi hồ sơ đề xuất cung ứng; Buyer đánh giá, lựa chọn một hoặc nhiều hồ sơ, thương thảo nếu cần và xác nhận kết quả.
2. **Supplier-led Auction:** Supplier đưa Supply Lot ra đấu giá; các Buyer gửi Bid (giá và số lượng); Supplier chọn một hoặc nhiều Bid, phân bổ số lượng; Buyer được chọn xác nhận kết quả.
3. **Agricultural Order Matching (kênh chính):** Buyer đặt lệnh mua, Supplier đặt lệnh bán từ Supply Lot; Farmora lưu lệnh trong Order Book và tự động khớp theo phiên (08:00, 11:00, 14:00) với một giá khớp chung cho mỗi nhóm hàng; hai bên xác nhận kết quả khớp.

Ba cơ chế có điểm khởi đầu và cách xác lập giá khác nhau, nhưng cùng dẫn đến một quy trình hoàn tất giao dịch thống nhất: **Transaction → Term Sheet → Contract → Fulfillment → Delivery & Inspection → Settlement Tracking**.

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B3-01 | Cho phép hai bên chọn phương thức giao dịch phù hợp | Cả ba cơ chế đều khởi tạo được từ phía người dùng tương ứng; hệ thống không tự chọn cơ chế thay người dùng |
| BO-B3-02 | Minh bạch hoá thông tin hàng hoá và điều kiện giao dịch | Mọi lệnh, hồ sơ, lượt trả giá, kết quả khớp và quyết định đều được ghi nhận, truy vết được |
| BO-B3-03 | Ngăn cam kết vượt khả năng cung ứng | Không Supply Lot nào bị cam kết vượt số lượng có thể phân bổ qua bất kỳ cơ chế nào |
| BO-B3-04 | Chuẩn hoá đầu ra cho bước hình thành giao dịch | 100% kết quả được hai bên xác nhận đều tạo một Transaction đủ dữ liệu cho Term Sheet |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Cơ chế | Mô tả | Tài liệu chi tiết |
|---|---|---|---|
| B3.1 | Buyer-led Procurement | Demand → công bố kèm thời hạn → Supplier Proposal → đóng tiếp nhận → đánh giá, lựa chọn → thương thảo và xác nhận Award | 3.1. analysis_buyer_led_procurement.md |
| B3.2 | Supplier-led Auction | Supplier tạo và công bố phiên từ Supply Lot → Buyer gửi Bid → kết thúc đúng hạn hoặc sớm → Supplier đánh giá, chọn Bid, phân bổ → Buyer xác nhận | 3.2. analysis_supplier_led_auction.md |
| B3.3 | Agricultural Order Matching | Buy Order / Sell Order → Order Book → đóng sổ và khớp theo phiên (Uniform Clearing Price, Price-Time Priority, khớp một phần) → hai bên xác nhận Match Result | 3.3. analysis_agricultural_order_matching.md |
| B3.0 | Yêu cầu chung | Kiểm soát số lượng, ghi nhận lịch sử, xác nhận giao dịch, tạo Transaction, bàn giao sang Term Sheet | Tài liệu này |

### 3.2. Ngoài phạm vi

- Thương lượng tự do giữa Buyer và Supplier ngoài khuôn khổ các cơ chế trên (Marketplace đã bị loại bỏ).
- Thanh toán, thu tiền, giải ngân giữa Buyer và Supplier (BR-B3-07).
- Nghiệp vụ chi tiết của Term Sheet, Contract, Fulfillment, Delivery & Inspection, Settlement Tracking. B3 chỉ xác định dữ liệu bàn giao.
- Khai báo và công bố Supply Lot (B2).
- Đăng ký và xác minh Buyer – xem BRD B0-Buyer.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò trong B3 |
|---|---|---|
| **Buyer** (Người mua) | Người dùng | Tạo và công bố Demand; đánh giá, lựa chọn hồ sơ, thương thảo với Supplier; tham gia đấu giá; đặt Buy Order; xác nhận kết quả |
| **Supplier** (Nhà cung cấp) | Người dùng | Gửi hồ sơ đề xuất cho Demand; tổ chức đấu giá, chọn Bid và phân bổ; đặt Sell Order từ Supply Lot; xác nhận kết quả |
| **Farmora System** | Hệ thống | Quản lý thông tin giao dịch; kiểm tra điều kiện hợp lệ; vận hành thời hạn, phiên đấu giá và phiên khớp lệnh; kiểm soát số lượng khả dụng và giữ chỗ; tạo Transaction; ghi nhận lịch sử |
| **Matching Engine** | Thành phần hệ thống | Xác định giá khớp chung và phân bổ khối lượng cho cơ chế Order Matching |
| **Coordinator** | Người dùng nội bộ | Xử lý ngoại lệ, vi phạm, tranh chấp; không quyết định kết quả giao dịch thông thường |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Demand | Nhu cầu mua nông sản do Buyer tạo trong Buyer-led Procurement |
| Supply Lot | Lô nông sản đã công bố tại B2 (xem BRD B2) |
| Supplier Proposal | Hồ sơ đề xuất cung ứng của Supplier cho một Demand, tham chiếu một Supply Lot |
| Award / AwardAllocation | Kết quả lựa chọn Supplier của một Demand / một hồ sơ được chọn kèm điều kiện đã thống nhất |
| Auction / Bid / AuctionAllocation | Phiên đấu giá do Supplier tổ chức / giá thầu của Buyer / số lượng Supplier phân bổ cho một Bid được chọn |
| Buy Order / Sell Order | Lệnh mua giới hạn (giá tối đa) của Buyer / lệnh bán giới hạn (giá tối thiểu) của Supplier gắn với Supply Lot |
| Order Book | Tập các lệnh mua và bán còn hiệu lực đang chờ khớp |
| Matching Session | Phiên khớp lệnh tại thời điểm cố định trong ngày |
| Match Result | Kết quả khớp giữa một Buy Order và một Sell Order |
| Uniform Clearing Price | Giá khớp chung cho mọi Match Result cùng nhóm hàng trong một phiên |
| Transaction | Giao dịch chính thức, tạo khi kết quả của một cơ chế được cả hai bên xác nhận; đầu vào cho Term Sheet |
| Term Sheet | Bản tóm tắt điều kiện giao dịch đã thống nhất, làm cơ sở lập Contract |

## 6. Tổng quan quy trình

### 6.1. Ba cơ chế giao dịch

| Tiêu chí | Buyer-led Procurement | Supplier-led Auction | Agricultural Order Matching |
|---|---|---|---|
| Vai trò | Kênh bổ sung *(xem Q-04)* | Kênh bổ sung | **Kênh chính** |
| Bên khởi tạo | Buyer | Supplier | Cả hai, độc lập (Buy Order / Sell Order) |
| Đối tượng cơ sở | Demand | Supply Lot | Buy Order (nhu cầu) · Sell Order (Supply Lot) |
| Bên cạnh tranh | Các Supplier | Các Buyer | Hai chiều (Double Auction) |
| Cách xác lập giá | Supplier chào giá; Buyer chọn và có thể thương thảo | Buyer Bid ≥ giá khởi điểm; Supplier chọn | Matching Engine tính giá khớp chung từ cung – cầu của phiên |
| Giới hạn thời gian | Submission Deadline | Thời gian phiên đấu giá; được kết thúc sớm | Phiên cố định 08:00 / 11:00 / 14:00; hiệu lực lệnh `DAY` / `GTC` |
| Người quyết định kết quả | Buyer | Supplier | Hệ thống theo quy tắc công bố; hai bên xác nhận |
| Số đối tác | Một hoặc nhiều Supplier (không phân bổ) | Một hoặc nhiều Buyer (Supplier phân bổ) | Mỗi lệnh khớp được với nhiều lệnh đối ứng; mỗi cặp một Match Result |

### 6.2. Mô tả từng cơ chế

**6.2.1. Buyer-led Procurement – Giao dịch khởi tạo bởi Buyer**

Buyer tạo **Demand** và công bố kèm **thời hạn tiếp nhận hồ sơ**, phạm vi Supplier và tiêu chí lựa chọn. Các Supplier gửi **Supplier Proposal**, mỗi hồ sơ tham chiếu một Supply Lot. Khi đến hạn, Farmora đóng tiếp nhận; Buyer đánh giá thủ công hoặc theo tiêu chí, chọn một hoặc nhiều hồ sơ (hệ thống không phân bổ số lượng), thương thảo nếu cần, rồi xác nhận **Award**. Supplier xác nhận lại, sau đó tạo Transaction.

Chi tiết: 3.1. analysis_buyer_led_procurement.md.

**6.2.2. Supplier-led Auction – Đấu giá khởi tạo bởi Supplier**

Supplier chọn Supply Lot, thiết lập giá khởi điểm, số lượng, số lượng Bid tối thiểu, thời gian và điều kiện giao hàng. Khi công bố, Farmora giữ chỗ số lượng đấu giá. Buyer gửi **Bid** (giá ≥ giá khởi điểm, số lượng), được cập nhật hoặc rút trước khi phiên kết thúc. Sau khi phiên kết thúc (đúng hạn hoặc sớm), Supplier chọn một hoặc nhiều Bid, phân bổ số lượng; Buyer được chọn xác nhận kết quả, sau đó tạo Transaction.

Chi tiết: 3.2. analysis_supplier_led_auction.md.

**6.2.3. Agricultural Order Matching – Khớp lệnh nông sản theo phiên**

Buyer đặt **Buy Order** (sản phẩm, số lượng, giá tối đa, chất lượng, địa điểm và khung nhận hàng, hiệu lực). Supplier đặt **Sell Order** từ một Supply Lot (số lượng, giá tối thiểu, thời gian cung ứng, hiệu lực); khi tạo Sell Order, Farmora giữ chỗ số lượng trên Supply Lot. Lệnh được lưu trong **Order Book**, xếp theo giá rồi thời gian.

Mỗi ngày có 3 phiên; sổ lệnh đóng 10 phút trước giờ khớp. **Matching Engine** nhóm các lệnh tương thích, xác định **Uniform Clearing Price** cho từng nhóm (tối đa hoá khối lượng khớp), phân bổ theo **Price-Time Priority**, hỗ trợ khớp một phần và nhiều lệnh đối ứng. Mỗi cặp lệnh khớp tạo một **Match Result**; khi cả hai bên xác nhận, hệ thống tạo Transaction. Phần lệnh chưa khớp được chuyển sang phiên sau nếu còn hiệu lực.

Chi tiết: 3.3. analysis_agricultural_order_matching.md.

### 6.3. Quy trình giao dịch tổng quát

### 6.4. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Người dùng đã đăng nhập với vai trò Buyer hoặc Supplier. Buyer tạo cam kết giao dịch phải có BuyerProfile `VERIFIED` (B0-Buyer, BR-B0B-07). Supplier tham gia bằng Supply Lot phải có danh tính `VERIFIED` và Supply Lot ở trạng thái cho phép giao dịch (B2, BR-B2-12) |
| Hậu điều kiện (thành công) | Có Transaction được tạo từ kết quả đã được hai bên xác nhận; số lượng tương ứng trên Supply Lot chuyển `IN_TRANSACTION`; đủ dữ liệu để tạo Term Sheet |
| Hậu điều kiện (không thành) | Demand / phiên đấu giá / lệnh kết thúc không có kết quả; mọi số lượng giữ chỗ được giải phóng |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B3-xx` là yêu cầu chức năng **chung** cho mọi cơ chế. Yêu cầu riêng của từng cơ chế dùng tiền tố riêng trong tài liệu chi tiết (ví dụ `FR-B3.3-xx`).

### 7.1. Yêu cầu chung cho mọi cơ chế

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3-01 | Hệ thống cung cấp các cơ chế giao dịch đã định nghĩa; người dùng tự chọn cơ chế, hệ thống không tự chọn hoặc tự chuyển cơ chế thay người dùng | Must |
| FR-B3-02 | Chỉ Supply Lot ở trạng thái cho phép giao dịch (theo B2) mới được dùng trong hồ sơ đề xuất, phiên đấu giá hoặc lệnh bán | Must |
| FR-B3-03 | Trước khi ghi nhận bất kỳ cam kết hay giữ chỗ nào, hệ thống kiểm tra số lượng không vượt số lượng có thể phân bổ của Supply Lot tại thời điểm đó | Must |
| FR-B3-04 | Mọi cơ chế dùng chung một bộ đếm số lượng trên Supply Lot (khả dụng, giữ chỗ, đang giao dịch) và đồng bộ trạng thái Supply Lot theo vòng đời B2 | Must |
| FR-B3-05 | Khi kết quả bị huỷ, từ chối hoặc hết hạn, hệ thống giải phóng số lượng giữ chỗ tương ứng | Must |
| FR-B3-06 | Hệ thống ghi nhận lịch sử các thay đổi quan trọng (lệnh, hồ sơ, lượt trả giá, kết quả khớp, quyết định, số lượng, huỷ/đóng kèm lý do) gồm người thực hiện và thời điểm | Must |
| FR-B3-07 | Kết quả của mọi cơ chế chỉ trở thành giao dịch chính thức sau khi cả hai bên xác nhận | Must |

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3-08 | Khi kết quả được hai bên xác nhận, hệ thống tạo một **Transaction** gồm: Buyer, Supplier, Supply Lot, sản phẩm, số lượng, giá, đơn vị, tiền tệ, tổng giá trị, chất lượng, thời gian và địa điểm giao hàng, điều kiện bổ sung, cơ chế nguồn và tham chiếu kết quả nguồn | Must |
| FR-B3-09 | Hệ thống không thực hiện thanh toán; chỉ ghi nhận trạng thái giao dịch, giao hàng, kiểm tra và đối soát | Must |
| FR-B3-10 | Hệ thống gửi thông báo cho các bên liên quan khi có kết quả mới hoặc thay đổi trạng thái | Should |

### 7.2. Yêu cầu riêng theo cơ chế

| Cơ chế | Tóm tắt yêu cầu | Tài liệu |
|---|---|---|
| B3.1 Buyer-led Procurement | Tạo, công bố Demand; tiếp nhận Supplier Proposal; đóng tiếp nhận; đánh giá thủ công hoặc theo tiêu chí; chọn hồ sơ; thương thảo; xác nhận Award | 3.1 |
| B3.2 Supplier-led Auction | Tạo, công bố phiên (giữ chỗ); tiếp nhận, cập nhật, rút Bid; kết thúc đúng hạn hoặc sớm; chọn Bid, phân bổ; Buyer xác nhận; Bid thay thế | 3.2 |
| B3.3 Order Matching | Đặt, sửa, huỷ Buy Order / Sell Order (giữ chỗ); Order Book; phiên khớp, snapshot; Uniform Clearing Price; phân bổ Price-Time; chuyển tiếp lệnh; xác nhận Match Result | 3.3 |

## 8. Dữ liệu nghiệp vụ

### 8.1. Đối tượng dùng chung

| Đối tượng | Vai trò trong B3 | Nguồn |
|---|---|---|
| **SupplierProfile** | Bên bán | B0 |
| **BuyerProfile** | Bên mua | B0-Buyer |
| **SupplyLot** | Cơ sở số lượng, chất lượng, nguồn gốc cho mọi cơ chế; quản lý `available_quantity`, `reserved_quantity` | B2 |
| **Transaction** | Giao dịch chính thức được tạo từ kết quả đã xác nhận, đầu vào cho Term Sheet | B3 chung |

### 8.2. Đối tượng theo cơ chế

| Cơ chế | Đối tượng |
|---|---|
| B3.1 Buyer-led Procurement | Demand, DemandItem, DemandEvaluationCriteria, SupplierProposal, ProposalEvidence, ProposalEvaluation, ProposalNegotiation, Award, AwardAllocation |
| B3.2 Supplier-led Auction | Auction, Bid, AuctionAllocation |
| B3.3 Order Matching | BuyOrder, SellOrder, MatchingSession, MatchResult, OrderExecution, OrderHistory |

### 8.3. Transaction

| Thuộc tính | Mô tả |
|---|---|
| `transaction_id` | Khoá chính |
| `transaction_code` | Mã giao dịch |
| `source_mechanism` | `BUYER_LED_PROCUREMENT` / `SUPPLIER_LED_AUCTION` / `ORDER_MATCHING` |
| `source_reference_id` | Kết quả nguồn: AwardAllocation, AuctionAllocation hoặc MatchResult |
| `buyer_id`, `supplier_id`, `supply_lot_id` | Các bên và lô hàng |
| `quantity`, `quantity_unit` | Số lượng giao dịch |
| `agreed_price`, `price_unit`, `currency` | Giá giao dịch |
| `total_amount` | Tổng giá trị = số lượng × giá |
| `quality_terms`, `delivery_terms`, `additional_terms` | Điều kiện chất lượng, giao hàng, bổ sung |
| `buyer_confirmed_at`, `supplier_confirmed_at` | Thời điểm từng bên xác nhận kết quả nguồn |
| `status` | Trạng thái giao dịch (mục 9.3) |
| `confirmed_at`, `created_at` | Thời điểm xác nhận, tạo |

## 9. Vòng đời trạng thái

### 9.1. Đồng bộ với trạng thái Supply Lot

| Sự kiện trong B3 | Tác động lên Supply Lot |
|---|---|
| Supplier gửi hồ sơ đề xuất (B3.1) | Không giữ chỗ; chỉ kiểm tra số lượng khả dụng |
| Supplier công bố phiên đấu giá (B3.2) | Giữ chỗ `auction_quantity`; phần không phân bổ được trả lại khi phiên kết thúc xử lý |
| Supplier tạo Sell Order (B3.3) | Giữ chỗ `offered_quantity`; phần chưa khớp được trả lại khi lệnh bị huỷ hoặc hết hạn |
| Bên quyết định chốt kết quả (Award, phân bổ đấu giá) hoặc Matching Engine tạo Match Result | Giữ chỗ (hoặc giữ nguyên phần đã giữ) cho số lượng của kết quả → `PARTIALLY_RESERVED` / `FULLY_RESERVED` |
| Cả hai bên xác nhận → Transaction | `IN_TRANSACTION` cho phần số lượng đó |
| Từ chối, huỷ hoặc quá hạn xác nhận | Giải phóng phần giữ chỗ (với B3.3: trả về lệnh nếu lệnh còn hiệu lực) |

### 9.2. Trạng thái theo cơ chế

| Cơ chế | Trạng thái |
|---|---|
| B3.1 | Demand, SupplierProposal, AwardAllocation – xem 3.1 mục 9 |
| B3.2 | Auction, Bid, AuctionAllocation – xem 3.2 mục 9 |
| B3.3 | Buy/Sell Order, MatchingSession, MatchResult – xem 3.3 mục 9 |

### 9.3. Trạng thái Transaction

| Trạng thái | Ý nghĩa |
|---|---|
| `CONFIRMED` | Giao dịch đã được xác nhận |
| `PENDING_TERM_SHEET` | Chờ hoàn thiện Term Sheet |
| `PENDING_CONTRACT` | Chờ hoàn tất hợp đồng |
| `ACTIVE` | Giao dịch sẵn sàng thực hiện |
| `CANCELLED` | Giao dịch bị huỷ |
| `COMPLETED` | Giao dịch hoàn tất |

Điều kiện chuyển trạng thái chi tiết sẽ được đặc tả trong BRD Term Sheet & Contract và các bước sau.

## 10. Quy tắc nghiệp vụ

### 10.1. Nguyên tắc nghiệp vụ chung

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B3-01 | **Chủ động lựa chọn phương thức giao dịch.** Buyer và Supplier tự quyết định cơ chế; Farmora không tự chọn cơ chế thay người dùng | FR-B3-01 |
| BR-B3-02 | **Phân biệt chiều giao dịch.** Buyer-led Procurement: các Supplier cạnh tranh để cung cấp cho Buyer. Supplier-led Auction: các Buyer cạnh tranh để mua từ Supplier. Order Matching: cung và cầu cạnh tranh hai chiều, giá do Matching Engine xác định theo quy tắc công bố | FR-B3-01 |
| BR-B3-03 | **Nguồn dữ liệu giao dịch.** Demand / Buy Order là cơ sở nhu cầu của Buyer; Supply Lot là cơ sở nguồn cung cho hồ sơ đề xuất, đấu giá và Sell Order. Một Supply Lot có thể dùng trong nhiều cơ chế nhưng không được phát sinh cam kết trùng lặp | FR-B3-02, FR-B3-03 |
| BR-B3-04 | **Minh bạch thông tin.** Thông tin sản phẩm, số lượng, chất lượng, giá và điều kiện được công bố theo quy tắc từng cơ chế; thay đổi quan trọng được ghi nhận để đối soát và truy vết | FR-B3-06 |
| BR-B3-05 | **Kiểm soát số lượng cung ứng.** Farmora quản lý số lượng khả dụng, giữ chỗ và đang giao dịch bằng một bộ đếm chung; một lượng hàng không được cam kết cho nhiều giao dịch vượt khả năng cung ứng thực tế | FR-B3-03, FR-B3-04, FR-B3-05 |
| BR-B3-06 | **Xác nhận giao dịch.** Kết quả lựa chọn, đấu giá hoặc khớp lệnh chưa đồng nghĩa với việc hàng đã được giao hoặc thanh toán; hai bên phải xác nhận trước khi tạo Transaction | FR-B3-07, FR-B3-08 |

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B3-07 | **Không xử lý thanh toán trực tiếp.** Farmora không thanh toán, thu tiền hoặc giải ngân; chỉ ghi nhận trạng thái giao dịch, giao hàng, kiểm tra và đối soát | FR-B3-09 |

### 10.2. Kết quả đầu ra của phân hệ

- Các Demand cùng hồ sơ đề xuất, kết quả đánh giá và Award/AwardAllocation.
- Các phiên đấu giá cùng lịch sử Bid và kết quả phân bổ.
- Các Buy Order, Sell Order, phiên khớp lệnh, Match Result, giá khớp theo phiên và lịch sử lệnh.
- Các Transaction và dữ liệu đầu vào cho Term Sheet, Contract và thực hiện giao dịch.
- Dữ liệu giá và cung – cầu phục vụ phân tích thị trường.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B3-01 | Toàn vẹn dữ liệu | Giữ chỗ số lượng trên Supply Lot phải an toàn khi nhiều cơ chế/giao dịch tác động đồng thời; không bao giờ vượt số lượng có thể phân bổ |
| NFR-B3-02 | Thời gian | Thời hạn tiếp nhận hồ sơ, thời gian phiên đấu giá, cut-off và giờ khớp được xác định theo đồng hồ máy chủ, múi giờ Asia/Ho_Chi_Minh |
| NFR-B3-03 | Kiểm toán | Lịch sử lệnh, hồ sơ, lượt trả giá, kết quả khớp và quyết định không được sửa hoặc xoá sau khi ghi nhận |
| NFR-B3-04 | Phân quyền | Mỗi bên chỉ thấy thông tin được phép theo quy tắc từng cơ chế (ví dụ Supplier không thấy giá đề xuất của Supplier khác; người dùng không thấy giá giới hạn lệnh của người khác) |
| NFR-B3-05 | Khả dụng | Các thao tác gửi hồ sơ, Bid, đặt lệnh và xác nhận kết quả dùng được trên thiết bị di động |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi). Tiêu chí riêng của từng cơ chế nằm trong tài liệu chi tiết.

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3-01 | FR-B3-01 | **Given** người dùng có vai trò tương ứng · **When** mở phân hệ giao dịch · **Then** thấy được các cơ chế mình được phép dùng; hệ thống không tự chọn cơ chế |
| AC-B3-02 | FR-B3-02 | **Given** Supply Lot ở trạng thái `DRAFT`, `EXPIRED` hoặc `CANCELLED` · **When** Supplier dùng lô đó để gửi hồ sơ, tạo phiên đấu giá hoặc đặt Sell Order · **Then** hệ thống từ chối |
| AC-B3-03 | FR-B3-03, FR-B3-04 | **Given** Supply Lot 5 tấn, đã có Sell Order giữ chỗ 3 tấn · **When** Supplier công bố phiên đấu giá 3 tấn từ cùng lô · **Then** hệ thống từ chối vì chỉ còn 2 tấn có thể phân bổ |
| AC-B3-04 | FR-B3-04, NFR-B3-01 | **Given** Supply Lot còn 5 tấn và hai cơ chế cùng giữ chỗ 3 tấn tại cùng thời điểm · **When** hệ thống xử lý · **Then** chỉ một thao tác thành công, thao tác còn lại bị từ chối |
| AC-B3-05 | FR-B3-05 | **Given** số lượng đã giữ chỗ cho một kết quả · **When** bên còn lại từ chối xác nhận · **Then** số lượng được giải phóng và trạng thái Supply Lot được tính lại |
| AC-B3-06 | FR-B3-07 | **Given** kết quả mới được một bên xác nhận · **When** bên còn lại chưa xác nhận · **Then** chưa tạo Transaction |
| AC-B3-07 | FR-B3-08 | **Given** cả hai bên xác nhận · **When** Transaction được tạo · **Then** có đủ các trường tại FR-B3-08, `source_mechanism` và tham chiếu kết quả nguồn đúng, trạng thái `CONFIRMED` |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3-08 | FR-B3-06 | **Given** bất kỳ quyết định, lệnh hoặc thay đổi số lượng nào · **When** được lưu · **Then** lịch sử ghi người thực hiện, thời điểm, nội dung và không chỉnh sửa được |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Một tài khoản có một vai trò giao dịch (Buyer hoặc Supplier) tại một thời điểm |
| A-02 | Giữ chỗ số lượng phát sinh khi: công bố phiên đấu giá, tạo Sell Order, hoặc chốt kết quả (Award). Gửi hồ sơ đề xuất (B3.1) không giữ chỗ |
| A-03 | Đơn vị tiền tệ mặc định là VNĐ |
| A-04 | Marketplace bị loại bỏ; Order Matching là kênh giao dịch chính; Buyer-led Procurement và Supplier-led Auction là kênh bổ sung |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Farmora không xử lý thanh toán (BR-B3-07) |
| C-02 | Trạng thái và số lượng Supply Lot do B2 định nghĩa; B3 chỉ phát sinh sự kiện giữ chỗ, giải phóng, chuyển sang giao dịch |
| C-03 | Farmora là thị trường hàng vật lý giao ngay, không phải sàn chứng khoán, futures hay phái sinh |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | ~~Buyer có cần quy trình đăng ký và xác minh?~~ **Đã giải quyết:** BRD B0-Buyer | – |
| Q-02 | Một Supply Lot được đồng thời tham gia nhiều cơ chế (hồ sơ cho Demand, đấu giá, Sell Order) – có cần giới hạn thêm ngoài bộ đếm số lượng chung không? | BR-B3-03, BR-B3-05 |
| Q-03 | Thời hạn tối đa để bên còn lại xác nhận kết quả là bao lâu cho từng cơ chế? | FR-B3-05, FR-B3-07 |
| Q-04 | Tài liệu Order Matching đề xuất **loại bỏ Buyer-led Procurement** (thay Demand bằng Buy Order). Có loại bỏ B3.1 không? | Phạm vi B3, BRD B3.1 |
| Q-05 | Phí giao dịch / hoa hồng nền tảng có áp dụng ở B3 không? | Dữ liệu Transaction |
