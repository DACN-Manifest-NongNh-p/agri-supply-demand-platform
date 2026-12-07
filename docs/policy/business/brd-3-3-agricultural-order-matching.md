---
# Generated from farmora_docs/analysis/3.3. analysis_agricultural_order_matching.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-3-3-agricultural-order-matching
title: "Quy trình B3.3. Giao dịch khớp lệnh nông sản"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-18
status: "Draft – chờ review"
---

# Quy trình B3.3. Giao dịch khớp lệnh nông sản

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này đặc tả cơ chế **khớp lệnh nông sản theo phiên** của Farmora: Buyer đặt lệnh mua (Buy Order), Supplier đặt lệnh bán (Sell Order) từ Supply Lot, Farmora lưu các lệnh trong Order Book và tự động khớp tại các thời điểm cố định trong ngày. Tài liệu là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động của Buyer, Supplier và hệ thống từ khi đặt lệnh đến khi tạo Transaction.
- Quy tắc của Matching Engine: kiểm tra tương thích, xác định giá khớp chung, phân bổ khối lượng, chuyển tiếp lệnh.
- Cách đồng bộ số lượng với Supply Lot để không bán trùng nguồn cung giữa các cơ chế.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

Các quy tắc chung của phân hệ (BR-B3-01 → BR-B3-07) được áp dụng và không nhắc lại – xem tài liệu B3.

### 1.2. Mô tả nghiệp vụ

Farmora xây dựng một **thị trường giao dịch nông sản vật lý (Physical Spot Market)** tập trung, dựa trên mô hình **Order Book** và **Periodic Double Auction** (khớp lệnh hai chiều theo phiên). Thay vì để hai bên tự tìm nhau và thương lượng, Farmora đóng vai trò điều phối cung – cầu thông qua **Matching Engine**.

**Phạm vi mô hình:** Farmora không phải sàn chứng khoán, thị trường hợp đồng tương lai hay nền tảng giao dịch phái sinh. Mỗi lệnh khớp tương ứng với hàng hoá thật trong một Supply Lot cụ thể.

| Loại lệnh | Người đặt | Nội dung | Giới hạn giá |
|---|---|---|---|
| **Buy Order – Lệnh mua** | Buyer | Sản phẩm, số lượng, chất lượng, địa điểm và thời gian nhận hàng | **Giá tối đa** Buyer chấp nhận |
| **Sell Order – Lệnh bán** | Supplier | Supply Lot, số lượng, thời gian và địa điểm xuất hàng | **Giá tối thiểu** Supplier chấp nhận |

Quy trình tổng quát:

1. Buyer và Supplier tạo Buy Order và Sell Order.
2. Farmora kiểm tra tính hợp lệ và đưa lệnh vào Order Book.
3. Đến thời điểm đóng sổ, hệ thống khoá và lấy snapshot các lệnh đủ điều kiện.
4. Matching Engine kiểm tra tính tương thích và xác định giá khớp chung.
5. Hệ thống phân bổ khối lượng và tạo kết quả khớp (Match Result).
6. Buyer và Supplier xác nhận kết quả.
7. Farmora tạo Transaction và chuyển sang Term Sheet & Contract.

### 1.3. Mục tiêu của cơ chế

- Tập trung thông tin cung và cầu nông sản trên một thị trường chung.
- Tự động tìm các cặp lệnh mua – bán có khả năng thực hiện giao dịch.
- Xác định giá giao dịch dựa trên cung và cầu trong từng phiên.
- Hỗ trợ khớp một phần và phân bổ một lệnh cho nhiều lệnh đối ứng.
- Giảm thời gian tìm đối tác và chi phí thương lượng.
- Tạo dữ liệu giao dịch phục vụ phân tích giá cả và tình hình cung – cầu.

### 1.4. Quyết định thiết kế đã chọn

| Vấn đề | Quyết định |
|---|---|
| Cơ chế khớp | Periodic Double Auction |
| Lịch khớp | 08:00, 11:00, 14:00 (UTC+7) |
| Loại lệnh | Limit Order (lệnh giới hạn giá) |
| Ưu tiên phân bổ | Giá → Thời gian (Price-Time Priority) |
| Giá khớp | Uniform Clearing Price – một giá chung cho mỗi nhóm hàng tương thích trong một phiên |
| Hiệu lực lệnh | `DAY` mặc định; `GTC` tuỳ chọn |
| Khớp một phần | Có |
| Chuyển tiếp lệnh | Có |
| Xác nhận kết quả | Cả hai bên xác nhận |
| Tạo Transaction | Sau khi cả hai bên xác nhận |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B3.3-01 | Tự động kết nối cung – cầu, giảm công sức tìm đối tác | Mỗi phiên khớp được mọi cặp lệnh tương thích có `P_buy ≥ P_sell` theo quy tắc đã công bố |
| BO-B3.3-02 | Hình thành giá minh bạch theo cung – cầu | 100% Match Result trong cùng nhóm hàng của một phiên có cùng giá khớp; giá được công bố sau phiên |
| BO-B3.3-03 | Không bán vượt khả năng cung ứng | Không Supply Lot nào bị cam kết vượt số lượng có thể phân bổ, kể cả khi chạy song song với Auction |
| BO-B3.3-04 | Công bằng và truy vết được | 100% phân bổ tuân thủ Price-Time Priority; mọi thao tác trên lệnh và kết quả khớp được lưu lịch sử |
| BO-B3.3-05 | Chỉ hình thành giao dịch khi hai bên đồng ý | 100% Transaction đến từ Match Result đã được cả Buyer và Supplier xác nhận |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Nghiệp vụ | Mô tả | Mã nguồn |
|---|---|---|---|
| B3.3.1 | Buy Order Management – Quản lý lệnh mua | Buyer tạo, sửa, huỷ Buy Order | B4.1 |
| B3.3.2 | Sell Order Management – Quản lý lệnh bán | Supplier tạo, sửa, huỷ Sell Order từ Supply Lot | B4.2 |
| B3.3.3 | Order Book Management – Quản lý sổ lệnh | Sắp xếp, phân nhóm, cập nhật số lượng còn lại, hết hạn, chuyển tiếp lệnh | B4.3 |
| B3.3.4 | Matching Session Execution – Thực hiện phiên khớp | Đóng sổ, snapshot, kiểm tra tương thích, xác định giá, phân bổ, tạo Match Result | B4.4 |
| B3.3.5 | Match Confirmation – Xác nhận kết quả khớp | Hai bên xác nhận hoặc từ chối; tạo Transaction | B4.5 |

### 3.2. Phạm vi MVP

| Chức năng | MVP | Ghi chú |
|---|---|---|
| Tạo Buy Order | Có | Buyer khai báo nhu cầu |
| Tạo Sell Order | Có | Từ Supply Lot |
| Quản lý Order Book | Có | Tách sổ mua và sổ bán |
| Khớp theo phiên | Có | 08:00, 11:00, 14:00 |
| Price-Time Priority | Có | Trong phân bổ |
| Uniform Clearing Price | Có | Theo nhóm hàng tương thích |
| Khớp một phần, nhiều lệnh đối ứng | Có | |
| Chuyển tiếp lệnh (Carry Forward) | Có | |
| Huỷ, hết hạn lệnh | Có | `DAY` mặc định |
| Xác nhận kết quả khớp | Có | Cả hai bên |
| Lịch sử lệnh và kết quả | Có | |
| Tối ưu logistics tự động | Chưa | Chỉ kiểm tra điều kiện cơ bản |
| AI dự đoán giá, AI đánh giá chất lượng | Chưa | |
| Khớp lệnh liên tục (Continuous Matching) | Chưa | Giai đoạn sau |
| Giao dịch Futures | Không | Ngoài phạm vi |
| Thanh toán trực tuyến | Không | Không thuộc phạm vi Farmora |

### 3.3. Ngoài phạm vi

- Thương lượng trực tiếp giữa Buyer và Supplier (cơ chế Marketplace đã bị loại bỏ).
- Lập Term Sheet, Contract, Fulfillment, Delivery & Inspection, Settlement Tracking – tài liệu này chỉ xác định dữ liệu bàn giao.
- Kiểm tra chất lượng hàng thực tế và xử lý tranh chấp (thuộc các quy trình sau giao dịch).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B3.3 |
|---|---|---|
| **Buyer** | Người dùng | Tạo, sửa, huỷ Buy Order; theo dõi trạng thái lệnh; xác nhận hoặc từ chối kết quả khớp |
| **Supplier** | Người dùng | Tạo, sửa, huỷ Sell Order từ Supply Lot; theo dõi trạng thái lệnh; xác nhận hoặc từ chối kết quả khớp |
| **Farmora System** | Hệ thống | Tiếp nhận và kiểm tra lệnh; quản lý Order Book và lịch phiên; đóng sổ, snapshot; giữ chỗ và giải phóng số lượng trên Supply Lot; quản lý trạng thái; gửi thông báo; tạo Transaction |
| **Matching Engine** | Thành phần hệ thống | Phân nhóm lệnh tương thích; xác định giá khớp chung; phân bổ khối lượng theo Price-Time Priority |
| **Coordinator** | Người dùng nội bộ | Xử lý ngoại lệ (phiên lỗi, chạy lại phiên, huỷ kết quả khớp bất thường), vi phạm và tranh chấp. **Không** quyết định kết quả khớp thông thường |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Buy Order | Lệnh mua giới hạn: Buyer sẵn sàng mua tối đa một số lượng với giá không vượt `maximum_price` |
| Sell Order | Lệnh bán giới hạn gắn với một Supply Lot: Supplier sẵn sàng bán tối đa một số lượng với giá không thấp hơn `minimum_price` |
| Order Book | Tập các lệnh còn hiệu lực, chưa khớp hết; gồm Buy Order Book và Sell Order Book |
| Matching Session | Một phiên khớp lệnh tại thời điểm cố định trong ngày |
| Cut-off | Thời điểm đóng sổ lệnh của phiên, 10 phút trước giờ khớp |
| Snapshot | Bản chụp tập lệnh hợp lệ tại thời điểm cut-off, là dữ liệu đầu vào của Matching Engine |
| Compatibility Group | Nhóm các lệnh có thể giao dịch với nhau về sản phẩm, chất lượng, khu vực và thời gian giao hàng |
| Uniform Clearing Price | Giá khớp chung áp dụng cho mọi Match Result của một Compatibility Group trong một phiên |
| Match Result | Kết quả khớp giữa **một** Buy Order và **một** Sell Order trong một phiên |
| Order Execution | Bản ghi một lần thực hiện (một phần) của một lệnh, gắn với một Match Result |
| Carry Forward | Chuyển phần chưa khớp của lệnh còn hiệu lực sang phiên tiếp theo |
| Time in Force | Thời hạn hiệu lực của lệnh: `DAY` (trong ngày giao dịch) hoặc `GTC` (đến khi huỷ hoặc đến ngày hết hạn khai báo) |
| Priority time | Thời điểm dùng để xếp hạng ưu tiên thời gian; không bị đặt lại khi chuyển phiên |

| Thuật ngữ | Định nghĩa |
|---|---|
| Reference price | Giá khớp của cùng nhóm hàng ở phiên gần nhất, dùng để phân xử khi nhiều mức giá cho cùng khối lượng |
| Transaction | Giao dịch chính thức được tạo khi Match Result được hai bên xác nhận (entity chung của B3) |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Phiên khớp lệnh trong ngày

| Phiên | `session_type` | Cut-off | Giờ khớp |
|---|---|---|---|
| Phiên sáng | `MORNING` | 07:50 | 08:00 |
| Phiên trưa | `MIDDAY` | 10:50 | 11:00 |
| Phiên chiều | `AFTERNOON` | 13:50 | 14:00 |

**Quy định chung**

- 3 phiên mỗi ngày; nhận lệnh liên tục giữa các phiên.
- Đóng sổ lệnh 10 phút trước giờ khớp.
- Lệnh chưa khớp được chuyển sang phiên kế tiếp nếu còn hiệu lực.
- Mọi thời gian dùng múi giờ Việt Nam (UTC+7).

**Ba giai đoạn của một phiên**

| Giai đoạn | Hoạt động |
|---|---|
| 1. Order Submission | Tạo lệnh, kiểm tra hợp lệ, đưa vào Order Book. Người dùng sửa, huỷ được lệnh chưa bị khoá |
| 2. Order Book Cut-off | Đóng sổ; các lệnh hợp lệ tại thời điểm đóng sổ vào snapshot và bị khoá. Lệnh gửi sau cut-off tham gia phiên tiếp theo |
| 3. Matching Execution | Phân nhóm, kiểm tra điều kiện, xác định giá khớp, tính khối lượng, phân bổ, tạo Match Result, thông báo |

### 6.3. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Buyer có BuyerProfile `VERIFIED` (B0-Buyer). Supplier có danh tính `VERIFIED`, có Supply Lot thuộc Production Area `VERIFIED` và ở trạng thái cho phép giao dịch (B2) |
| Hậu điều kiện (thành công) | Match Result `CONFIRMED`; Transaction được tạo; số lượng tương ứng trên Supply Lot chuyển sang giao dịch; số lượng còn lại của lệnh được cập nhật |
| Hậu điều kiện (không thành) | Lệnh hết hạn hoặc bị huỷ; Match Result bị từ chối/hết hạn; số lượng giữ chỗ được giải phóng |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B3.3-xx` là yêu cầu chức năng; `B3.3-VALxx` là ràng buộc kiểm tra (mục 7.8). Mỗi yêu cầu có tiêu chí nghiệm thu ở mục 12.

### 7.1. B3.3.1 – Quản lý lệnh mua (Buy Order Management)

**Mục tiêu:** Buyer tạo và quản lý nhu cầu mua thông qua Buy Order.

**Thông tin Buy Order**

| Nhóm | Trường dữ liệu | Mô tả | Bắt buộc |
|---|---|---|---|
| Product Information | `crop_type_id` | Loại nông sản | Có |
| | `variety_id` | Giống nông sản | Không *(xem Q-01)* |
| | `required_quality_grade` | Hạng chất lượng yêu cầu (ví dụ Loại 1) – dữ liệu chuẩn hoá để so khớp | Có *(bổ sung – A-03)* |
| Quantity | `requested_quantity`, `quantity_unit` | Số lượng cần mua, đơn vị tính | Có |
| Price | `maximum_price`, `currency`, `price_unit` | Giá tối đa sẵn sàng thanh toán | Có |
| Quality Requirements | `quality_requirements` | Kích thước, độ chín, quy cách bổ sung | Không |
| | `certification_requirements` | Chứng nhận bắt buộc (VietGAP, GlobalG.A.P.…) | Không |
| Delivery Location | `delivery_location`, `delivery_zone` | Địa điểm nhận hàng và khu vực giao nhận chuẩn hoá | Có |
| Delivery Window | `delivery_start_date`, `delivery_end_date` | Khoảng thời gian mong muốn nhận hàng | Có |
| Delivery Conditions | `delivery_conditions` | Vận chuyển, đóng gói, giao nhận | Không |
| Validity | `time_in_force`, `valid_until` | `DAY` (mặc định) hoặc `GTC` kèm ngày hết hạn | Có |
| Additional | `additional_conditions` | Yêu cầu bổ sung | Không |

**Ví dụ:** Buy Order xoài cát Hoà Lộc, 5.000 kg, giá tối đa 30.000 VNĐ/kg, Loại 1, nhận tại TP.HCM trong vòng 3 ngày. Buyer sẵn sàng mua tối đa 5.000 kg với giá không vượt 30.000 VNĐ/kg và các điều kiện đã khai báo.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Truy cập chức năng Order Matching, chọn tạo Buy Order |
| 2 | System | Hiển thị biểu mẫu; danh mục loại, giống, hạng chất lượng, đơn vị, chứng nhận, khu vực giao nhận lấy từ danh mục Farmora |
| 3 | Buyer | Chọn loại nông sản, giống; khai báo số lượng, giá tối đa |
| 4 | Buyer | Khai báo chất lượng, chứng nhận, địa điểm, khoảng thời gian nhận hàng, điều kiện giao nhận |
| 5 | Buyer | Chọn hiệu lực lệnh (`DAY` / `GTC`) |
| 6 | Buyer | Kiểm tra lại và gửi Buy Order |
| 7 | System | Kiểm tra B3.3-VAL01 → B3.3-VAL10 |
| 8 | System | Tạo Buy Order, sinh `order_code`, `remaining_quantity` = `requested_quantity`, ghi `priority_time` = thời điểm gửi, trạng thái `OPEN`, đưa vào Buy Order Book; ghi OrderHistory `CREATED` |
| 9 | System | Thông báo lệnh sẽ tham gia phiên nào (phiên gần nhất chưa cut-off) |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.3.1-E1 | Dữ liệu không hợp lệ | Không tạo lệnh; chỉ rõ lỗi từng trường |
| B3.3.1-E2 | Buyer chưa `VERIFIED` | Chặn gửi lệnh; hiển thị điều kiện còn thiếu (BR-B0B-07) |
| B3.3.1-A1 | Gửi lệnh sau cut-off của phiên hiện tại | Lệnh vẫn được tạo `OPEN` và tham gia phiên kế tiếp |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-01 | Buyer `VERIFIED` tạo được Buy Order với các trường trên; loại, giống, hạng chất lượng, đơn vị, chứng nhận, khu vực lấy từ danh mục | Must |
| FR-B3.3-02 | Hệ thống kiểm tra B3.3-VAL01 → B3.3-VAL10 khi gửi và chỉ rõ lỗi theo từng trường | Must |
| FR-B3.3-03 | Khi hợp lệ, hệ thống tạo Buy Order `OPEN`, sinh `order_code` duy nhất, ghi `priority_time` và đưa vào Buy Order Book | Must |
| FR-B3.3-04 | Buyer chọn được `DAY` (mặc định) hoặc `GTC` kèm `valid_until` | Must |
| FR-B3.3-05 | Buyer xem được danh sách Buy Order của mình với trạng thái, số lượng còn lại, phiên sẽ tham gia, lịch sử khớp | Must |

**Đầu ra:** Buy Order `OPEN` trong Buy Order Book.

### 7.2. B3.3.2 – Quản lý lệnh bán (Sell Order Management)

**Mục tiêu:** Supplier đưa nguồn cung từ Supply Lot vào thị trường giao dịch. Supplier **không** khai báo nguồn cung mới mà phải chọn một Supply Lot đã tạo và công bố ở B2.

**Thông tin Sell Order**

| Nhóm | Trường dữ liệu | Mô tả | Bắt buộc |
|---|---|---|---|
| Supply Lot | `supply_lot_id` | Supply Lot dùng để giao dịch; loại, giống, nguồn gốc kế thừa từ lô | Có |
| Quantity | `offered_quantity`, `quantity_unit` | Số lượng muốn bán; đơn vị theo Supply Lot | Có |
| Minimum Price | `minimum_price`, `currency`, `price_unit` | Giá tối thiểu chấp nhận | Có |
| Quality Information | `quality_grade` | Hạng chất lượng chuẩn hoá của lô | Có *(bổ sung – A-03)* |
| | `quality_information` | Thông tin chất lượng, bằng chứng (kế thừa từ SupplyLotQuality, SupplyLotEvidence) | Kế thừa |
| Delivery Location | `delivery_location`, `delivery_zone` | Địa điểm xuất hàng và khu vực giao nhận chuẩn hoá | Có |
| Available Time | `available_from`, `available_until` | Thời gian có thể cung ứng | Có |
| Delivery Conditions | `delivery_conditions` | Điều kiện giao hàng, vận chuyển | Không |
| Validity | `time_in_force`, `valid_until` | `DAY` (mặc định) hoặc `GTC` | Có |
| Additional | `additional_conditions` | Điều kiện bổ sung | Không |

**Ví dụ:** Sell Order từ Supply Lot LOT-001 xoài cát Hoà Lộc, 3.000 kg, giá tối thiểu 27.000 VNĐ/kg, giao trong vòng 2 ngày, xuất hàng tại Đồng Tháp. Supplier sẵn sàng bán tối đa 3.000 kg với giá không thấp hơn 27.000 VNĐ/kg.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập chức năng Order Matching, chọn tạo Sell Order |
| 2 | System | Hiển thị các Supply Lot của Supplier đủ điều kiện giao dịch |
| 3 | Supplier | Chọn Supply Lot |
| 4 | System | Hiển thị sản phẩm, chất lượng, nguồn gốc, PUC (nếu đã xác minh) và **số lượng có thể phân bổ**; điền sẵn đơn vị, địa điểm, thời gian cung ứng, điều kiện giao hàng từ Supply Lot |
| 5 | Supplier | Khai báo số lượng muốn bán, giá tối thiểu, thời gian và điều kiện cung ứng, hiệu lực lệnh |
| 6 | Supplier | Kiểm tra và gửi Sell Order |
| 7 | System | Kiểm tra quyền sở hữu, số lượng và tính hợp lệ (B3.3-VAL11 → B3.3-VAL20) |
| 8 | System | **Giữ chỗ** `offered_quantity` trên Supply Lot (thao tác nguyên tử – xem mục 7.6) |
| 9 | System | Tạo Sell Order `OPEN`, sinh `order_code`, `remaining_quantity` = `offered_quantity`, ghi `priority_time`, đưa vào Sell Order Book; ghi OrderHistory `CREATED` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.3.2-E1 | `offered_quantity` vượt số lượng có thể phân bổ của Supply Lot (đã giữ chỗ cho Auction, Sell Order khác hoặc giao dịch) | Không tạo lệnh; hiển thị số lượng có thể phân bổ hiện tại |
| B3.3.2-E2 | Supply Lot không thuộc Supplier, không `VERIFIED`, hoặc không ở trạng thái cho phép giao dịch | Từ chối |
| B3.3.2-A1 | Supplier có nhiều Supply Lot | Mỗi Sell Order gắn đúng một Supply Lot; muốn bán từ nhiều lô thì tạo nhiều Sell Order |
| B3.3.2-A2 | Supply Lot bị giảm số lượng khả dụng, hết hạn hoặc bị huỷ sau khi có Sell Order | Hệ thống điều chỉnh giảm `remaining_quantity` hoặc huỷ phần Sell Order không còn đủ hàng; thông báo Supplier (FR-B3.3-12) |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-06 | Supplier `VERIFIED` tạo được Sell Order từ một Supply Lot của mình; hệ thống chỉ hiển thị Supply Lot đủ điều kiện | Must |
| FR-B3.3-07 | Hệ thống hiển thị thông tin Supply Lot và số lượng có thể phân bổ, điền sẵn các trường kế thừa | Must |
| FR-B3.3-08 | Hệ thống kiểm tra B3.3-VAL11 → B3.3-VAL20 khi gửi | Must |
| FR-B3.3-09 | Khi hợp lệ, hệ thống giữ chỗ `offered_quantity` trên Supply Lot và tạo Sell Order `OPEN` trong Sell Order Book | Must |
| FR-B3.3-10 | Tổng `remaining_quantity` của các Sell Order đang hoạt động cùng Supply Lot không vượt số lượng có thể phân bổ của lô | Must |
| FR-B3.3-11 | Supplier xem được danh sách Sell Order của mình với trạng thái, số lượng còn lại, lịch sử khớp | Must |
| FR-B3.3-12 | Khi Supply Lot giảm số lượng, hết hạn hoặc bị huỷ, hệ thống điều chỉnh hoặc huỷ phần Sell Order không còn đủ hàng (chỉ phần chưa nằm trong Match Result) và thông báo Supplier | Must |

**Đầu ra:** Sell Order `OPEN` trong Sell Order Book · Số lượng giữ chỗ trên Supply Lot.

### 7.3. B3.3.3 – Quản lý sổ lệnh (Order Book Management)

**Mục tiêu:** Tập hợp và duy trì các lệnh mua, bán còn hiệu lực đang chờ khớp.

**Thứ tự sắp xếp**

| Order Book | Nguyên tắc |
|---|---|
| Buy Order Book | Giá mua cao nhất đứng trước; cùng giá thì `priority_time` sớm hơn đứng trước |
| Sell Order Book | Giá bán thấp nhất đứng trước; cùng giá thì `priority_time` sớm hơn đứng trước |

**Ví dụ Order Book**

| Buy Order Book | Số lượng | Giá tối đa | | Sell Order Book | Số lượng | Giá tối thiểu |
|---|---|---|---|---|---|---|
| Buyer A | 2.000 kg | 30.000 | | Supplier A | 2.000 kg | 27.000 |
| Buyer B | 3.000 kg | 29.000 | | Supplier B | 3.000 kg | 28.000 |
| Buyer C | 1.000 kg | 28.000 | | Supplier C | 1.000 kg | 29.000 |

Điều kiện giá cơ bản để hai lệnh có thể khớp: **P_buy ≥ P_sell**. Ngoài ra hai lệnh còn phải tương thích về sản phẩm, chất lượng, số lượng, địa điểm và thời gian (mục 7.5.1).

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Tiếp nhận Buy Order và Sell Order hợp lệ |
| 2 | System | Phân loại lệnh theo Compatibility Group |
| 3 | System | Đưa lệnh vào sổ tương ứng, sắp xếp theo giá và thời gian |
| 4 | Buyer, Supplier | Xem trạng thái các lệnh của mình |
| 5 | Buyer, Supplier | Sửa hoặc huỷ lệnh khi lệnh chưa bị khoá cho phiên |
| 6 | System | Sau mỗi phiên: cập nhật `remaining_quantity`, trạng thái; chuyển tiếp phần chưa khớp |
| 7 | System | Chuyển lệnh hết hạn sang `EXPIRED`; loại lệnh không còn đủ điều kiện |

**Quy tắc sửa và huỷ lệnh**

| Thao tác | Điều kiện | Kết quả |
|---|---|---|
| Sửa giá, số lượng, điều kiện, hạn | Lệnh `OPEN` hoặc `PARTIALLY_FILLED`, **không** bị khoá | Kiểm tra lại ràng buộc; ghi OrderHistory `UPDATED`. Sửa giá hoặc tăng số lượng → đặt lại `priority_time`; giảm số lượng hoặc sửa điều kiện khác → giữ `priority_time` *(giả định – A-05)*. Tăng số lượng Sell Order phải giữ chỗ thêm trên Supply Lot |
| Huỷ | Lệnh `OPEN` hoặc `PARTIALLY_FILLED`, không bị khoá | Chỉ huỷ phần chưa nằm trong Match Result; lệnh → `CANCELLED`; Sell Order giải phóng phần giữ chỗ còn lại; Match Result đang chờ xác nhận không bị ảnh hưởng |
| Sửa/huỷ khi lệnh bị khoá | Từ cut-off đến khi phiên `COMPLETED`/`FAILED` | Từ chối; thông báo lệnh đang được xử lý |

**Chuyển tiếp lệnh qua các phiên (Carry Forward)**

| Kết quả phiên | Xử lý |
|---|---|
| Khớp toàn bộ | `FILLED` |
| Khớp một phần | `PARTIALLY_FILLED`; phần còn lại tham gia phiên sau |
| Không khớp | Giữ nguyên trong Order Book |
| Người dùng huỷ | `CANCELLED` |
| Hết hạn | `EXPIRED` |
| Không còn đủ số lượng khả dụng | Điều chỉnh hoặc huỷ phần không còn đáp ứng |

**Ví dụ:** Sell Order 5.000 kg xoài.

| Phiên | Đầu phiên | Khớp | Còn lại | Trạng thái |
|---|---|---|---|---|
| 08:00 | 5.000 kg | 2.000 kg | 3.000 kg | `PARTIALLY_FILLED` |
| 11:00 | 3.000 kg | 1.500 kg | 1.500 kg | `PARTIALLY_FILLED` |
| 14:00 | 1.500 kg | 1.500 kg | 0 kg | `FILLED` |

Quy tắc duy trì lệnh:

- Giá giới hạn ban đầu được giữ nguyên khi chuyển phiên.
- Thời điểm tạo lệnh ban đầu được giữ để truy vết; thứ tự ưu tiên thời gian **không** bị đặt lại khi chuyển phiên.
- Nếu người dùng đổi giá, lệnh được xếp lại theo quy tắc ưu tiên mới.
- Số lượng đã khớp không tham gia khớp tiếp.
- Phần còn lại chỉ được chuyển tiếp khi lệnh còn hiệu lực.

**Time in Force**

| Loại | Ý nghĩa |
|---|---|
| `DAY` (mặc định) | Hiệu lực trong ngày giao dịch; hết ngày tự động `EXPIRED` *(định nghĩa ngày giao dịch – A-06)* |
| `GTC` | Hiệu lực đến khi bị huỷ hoặc đến `valid_until`; phù hợp nông sản bảo quản lâu |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-13 | Hệ thống duy trì hai sổ lệnh riêng, sắp xếp theo giá rồi `priority_time` | Must |
| FR-B3.3-14 | Hệ thống phân loại mỗi lệnh vào Compatibility Group theo mục 7.5.1 | Must |
| FR-B3.3-15 | Người dùng sửa được lệnh chưa bị khoá; hệ thống kiểm tra lại ràng buộc, áp dụng quy tắc đặt lại `priority_time` và lưu lịch sử | Must |
| FR-B3.3-16 | Người dùng huỷ được phần chưa nằm trong Match Result của lệnh chưa bị khoá; Sell Order giải phóng giữ chỗ tương ứng | Must |
| FR-B3.3-17 | Hệ thống từ chối sửa, huỷ lệnh đang bị khoá cho phiên | Must |
| FR-B3.3-18 | Hệ thống tự động chuyển lệnh sang `EXPIRED` theo `time_in_force` / `valid_until` và giải phóng giữ chỗ của Sell Order | Must |
| FR-B3.3-19 | Sau mỗi phiên, hệ thống cập nhật `remaining_quantity`, trạng thái và chuyển tiếp phần chưa khớp còn hiệu lực, giữ nguyên `priority_time` | Must |
| FR-B3.3-20 | Hệ thống loại khỏi phiên các lệnh không còn đủ điều kiện (người đặt lệnh không còn `VERIFIED`, Supply Lot không còn hiệu lực) | Must |
| FR-B3.3-21 | Hệ thống ghi OrderHistory cho mọi thao tác: `CREATED`, `UPDATED`, `CANCELLED`, `PARTIALLY_FILLED`, `FILLED`, `EXPIRED` | Must |
| FR-B3.3-22 | Sau mỗi phiên, hệ thống công bố giá khớp và tổng khối lượng khớp theo nhóm hàng (dữ liệu thị trường, giá tham chiếu) | Should |

**Đầu ra:** Order Book được duy trì với các lệnh hợp lệ · OrderHistory.

### 7.4. B3.3.4 – Thực hiện phiên khớp lệnh (Matching Session Execution)

**Mục tiêu:** Tự động tìm và khớp các lệnh mua – bán tương thích.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Tạo trước các MatchingSession của ngày (`SCHEDULED`); khi bắt đầu nhận lệnh cho phiên → `COLLECTING` |
| 2 | System | Đến cut-off: khoá tập lệnh tham gia, tạo snapshot (ghi số lượng còn lại và giá giới hạn tại thời điểm cut-off); phiên → `CLOSED` |
| 3 | Matching Engine | Nhận snapshot; phiên → `PROCESSING` |
| 4 | Matching Engine | Kiểm tra tương thích, xác định Compatibility Group |
| 5 | Matching Engine | Tính Uniform Clearing Price cho từng nhóm |
| 6 | Matching Engine | Tính khối lượng khớp, phân bổ theo Price-Time Priority |
| 7 | System | Tạo Match Result cho từng cặp Buy Order – Sell Order; tạo hai Order Execution (phía mua, phía bán) |
| 8 | System | Tạm giữ số lượng của Match Result; cập nhật `remaining_quantity` và trạng thái lệnh |
| 9 | System | Thông báo kết quả cho Buyer và Supplier |
| 10 | System | Mở khoá lệnh; phần chưa khớp còn hiệu lực ở lại Order Book; phiên → `COMPLETED` kèm số liệu tổng hợp |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.3.4-A1 | Không có lệnh đối ứng phù hợp | Không tạo Match Result; lệnh còn hiệu lực ở lại Order Book |
| B3.3.4-A2 | Tổng cung < tổng cầu trong nhóm | Phân bổ theo thuật toán; phần cầu chưa khớp tiếp tục chờ |
| B3.3.4-A3 | Tổng cầu < tổng cung trong nhóm | Khớp một phần Sell Order; phần còn lại tiếp tục chờ |
| B3.3.4-A4 | Buy Order lớn hơn một Sell Order | Ghép nhiều Sell Order tương thích |
| B3.3.4-E1 | Matching Engine gặp lỗi | Phiên → `FAILED`; không ghi nhận kết quả chưa hoàn tất; Coordinator chạy lại từ snapshot hoặc huỷ phiên; lệnh được mở khoá khi phiên kết thúc xử lý |
| B3.3.4-E2 | Hai phiên xử lý đồng thời | Không cho phép: phiên sau chỉ bắt đầu khi phiên trước `COMPLETED`/`FAILED`; dùng khoá hoặc kiểm soát phiên bản dữ liệu |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-23 | Hệ thống lập lịch 3 phiên mỗi ngày (cấu hình được) và quản lý trạng thái phiên | Must |
| FR-B3.3-24 | Hệ thống tự động đóng sổ đúng cut-off, tạo snapshot và khoá các lệnh tham gia | Must |
| FR-B3.3-25 | Lệnh gửi sau cut-off tự động tham gia phiên kế tiếp | Must |
| FR-B3.3-26 | Matching Engine chỉ khớp các cặp lệnh thoả toàn bộ tiêu chí tương thích (mục 7.5.1) | Must |
| FR-B3.3-27 | Matching Engine xác định một Uniform Clearing Price cho mỗi Compatibility Group theo quy tắc mục 7.5.2 | Must |
| FR-B3.3-28 | Matching Engine phân bổ khối lượng theo Price-Time Priority, hỗ trợ khớp một phần và nhiều lệnh đối ứng (mục 7.5.3) | Must |
| FR-B3.3-29 | Hệ thống tạo một Match Result cho mỗi cặp Buy Order – Sell Order được khớp, kèm hai Order Execution | Must |
| FR-B3.3-30 | Hệ thống tạm giữ số lượng của Match Result và cập nhật số lượng còn lại của hai lệnh trong cùng một thao tác nguyên tử | Must |
| FR-B3.3-31 | Hệ thống thông báo Buyer và Supplier khi có Match Result, kèm thời hạn xác nhận | Must |
| FR-B3.3-32 | Khi phiên lỗi, hệ thống chuyển `FAILED`, huỷ toàn bộ kết quả chưa hoàn tất của phiên và cho phép Coordinator chạy lại từ snapshot | Must |
| FR-B3.3-33 | Hệ thống không cho hai phiên xử lý đồng thời và không phân bổ một lệnh vượt số lượng còn lại | Must |

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-34 | Hệ thống lưu số liệu phiên: số Buy Order, Sell Order tham gia, tổng khối lượng khớp, giá khớp theo nhóm | Should |

**Đầu ra:** Danh sách Match Result · Order Book cập nhật sau phiên · MatchingSession `COMPLETED`.

### 7.5. Matching Engine

Matching Engine thực hiện theo **hai lớp điều kiện** (tương thích, giá) và **một cơ chế xác định giá**, sau đó phân bổ.

**7.5.1. Kiểm tra tính tương thích (Order Compatibility)**

| Tiêu chí | Điều kiện |
|---|---|
| Product Compatibility | Cùng loại nông sản; nếu Buy Order chỉ định giống thì Sell Order phải cùng giống |
| Quality Compatibility | `quality_grade` của Sell Order đạt hoặc cao hơn `required_quality_grade` của Buy Order |
| Certification Requirements | Supply Lot có đủ chứng nhận Buy Order yêu cầu |
| Quantity Compatibility | Cả hai lệnh còn số lượng để phân bổ |
| Delivery Window | Khoảng `available_from` – `available_until` của Sell Order giao với khoảng `delivery_start_date` – `delivery_end_date` của Buy Order |
| Location Compatibility | Khu vực xuất hàng (`delivery_zone` của Sell Order) được phép giao đến khu vực nhận hàng của Buy Order theo bảng tuyến giao nhận do Farmora quản trị *(xem A-04)* |
| Order Validity | Cả hai lệnh còn hiệu lực tại cut-off |
| Participant Eligibility | Buyer và Supplier `VERIFIED`; Buyer không phải Supplier của lệnh đối ứng |

Các điều kiện chất lượng, khu vực và thời gian phải được **chuẩn hoá thành dữ liệu so sánh được** (hạng chất lượng, mã khu vực giao nhận, ngày) – không so khớp bằng văn bản tự do hay chỉ bằng tên tỉnh/thành.

**Compatibility Group (đề xuất MVP):** các lệnh được nhóm theo khoá `(loại nông sản, giống, hạng chất lượng, khu vực giao nhận)`. Giá khớp được tính trong từng nhóm; các tiêu chí còn lại (chứng nhận, khung thời gian) được kiểm tra theo **từng cặp** khi phân bổ. Đây là cách giản lược bài toán phân bổ có ràng buộc tương thích; thuật toán cần mô phỏng bằng dữ liệu thử trước khi chốt *(xem Q-02)*.

**7.5.2. Xác định giá khớp chung (Uniform Clearing Price)**

Mọi Match Result trong cùng một Compatibility Group của một phiên áp dụng **một** giá khớp chung.

**Nguyên tắc**

- Giá khớp nằm trong khoảng giá mua và giá bán có thể chấp nhận của các lệnh được khớp: `P_sell ≤ P_clearing ≤ P_buy` cho mọi cặp.
- Ưu tiên mức giá tối đa hoá tổng khối lượng giao dịch.
- Giá khớp **không** phải trung bình đơn giản của các giá mua và bán.

**Quy tắc xác định giá (MVP)**

1. Tập giá ứng viên = các mức giá giới hạn của mọi lệnh mua và bán trong nhóm.
2. Tại mỗi giá ứng viên `p`: Cầu `D(p)` = Σ số lượng còn lại của Buy Order có `maximum_price ≥ p`; Cung `S(p)` = Σ số lượng còn lại của Sell Order có `minimum_price ≤ p`.
3. Khối lượng có thể khớp `Q(p) = min(D(p), S(p))`.
4. Chọn các mức giá có `Q(p)` lớn nhất.
5. Nếu nhiều mức: chọn mức có chênh lệch `|D(p) − S(p)|` nhỏ nhất.
6. Nếu vẫn nhiều mức: chọn mức gần **giá tham chiếu** (giá khớp gần nhất của cùng nhóm). Nếu chưa có giá tham chiếu, chọn mức gần **trung điểm giá của hai lệnh biên** (Buy Order có giá thấp nhất và Sell Order có giá cao nhất được khớp).
7. Nếu vẫn không phân biệt được: chọn **mức giá thấp hơn**.

Giá tham chiếu và quy tắc phân xử phải được công bố trước khi vận hành.

**Ví dụ 1 – cung bằng cầu**

| Lệnh | Giá | Số lượng |
|---|---|---|
| Buy A | 30.000 | 2.000 kg |
| Buy B | 29.000 | 3.000 kg |
| Sell A | 27.000 | 2.000 kg |
| Sell B | 28.000 | 3.000 kg |

| Giá `p` | `D(p)` | `S(p)` | `Q(p)` | `\|D−S\|` |
|---|---|---|---|---|
| 27.000 | 5.000 | 2.000 | 2.000 | 3.000 |
| **28.000** | 5.000 | 5.000 | **5.000** | 0 |
| **29.000** | 5.000 | 5.000 | **5.000** | 0 |
| 30.000 | 2.000 | 5.000 | 2.000 | 3.000 |

28.000 và 29.000 cùng `Q` = 5.000 và chênh lệch 0. Chưa có giá tham chiếu → trung điểm hai lệnh biên (Buy B 29.000, Sell B 28.000) là 28.500, hai mức cách đều → quy tắc 7 chọn **28.000 VNĐ/kg**. Cả bốn lệnh được khớp toàn bộ.

**Ví dụ 2 – cầu lớn hơn cung** (dùng Order Book ở mục 7.3)

| Giá `p` | `D(p)` | `S(p)` | `Q(p)` | `\|D−S\|` |
|---|---|---|---|---|
| 27.000 | 6.000 | 2.000 | 2.000 | 4.000 |
| **28.000** | 6.000 | 5.000 | **5.000** | 1.000 |
| **29.000** | 5.000 | 6.000 | **5.000** | 1.000 |
| 30.000 | 2.000 | 6.000 | 2.000 | 4.000 |

Hoà ở bước 4 và 5; không có giá tham chiếu, hai mức cách đều trung điểm → chọn **28.000 VNĐ/kg**. Kết quả phân bổ xem ví dụ ở mục 7.5.3.

**Các trường hợp thuật toán phải xử lý:** tổng mua > tổng bán; tổng bán > tổng mua; nhiều mức giá cùng khối lượng tối đa; một số lệnh chỉ tương thích với một phần lệnh đối ứng trong nhóm.

**7.5.3. Phân bổ khối lượng (Order Allocation)**

**Nguyên tắc ưu tiên**

1. Lệnh có giá cạnh tranh hơn được ưu tiên (mua giá cao hơn, bán giá thấp hơn).
2. Cùng giá: `priority_time` sớm hơn được ưu tiên.
3. Không đủ số lượng cho toàn bộ lệnh đối ứng thì khớp một phần.
4. Một Buy Order có thể khớp với nhiều Sell Order và ngược lại.
5. Tổng phân bổ không vượt số lượng còn lại của từng lệnh.

**Cách ghép cặp đề xuất:** duyệt song song hai sổ đã sắp xếp (chỉ gồm lệnh tham gia được tại giá khớp); mỗi bước ghép lệnh mua đầu hàng với lệnh bán đầu hàng **tương thích theo cặp**, khớp `min(còn lại mua, còn lại bán)`, tạo một Match Result, rồi tiếp tục với phần còn lại.

**Tiếp ví dụ 2 – giá khớp 28.000 VNĐ/kg**

| Match Result | Buy Order | Sell Order | Số lượng | Giá |
|---|---|---|---|---|
| MR-1 | Buyer A (30.000) | Supplier A (27.000) | 2.000 kg | 28.000 |
| MR-2 | Buyer B (29.000) | Supplier B (28.000) | 3.000 kg | 28.000 |

Buyer C (28.000, 1.000 kg) không được phân bổ vì hết cung – chuyển sang phiên sau. Supplier C (29.000) không tham gia vì giá bán cao hơn giá khớp – chuyển sang phiên sau.

**Ví dụ nhiều đối ứng:** Buyer A cần 5.000 kg; Supplier A 2.000 kg, Supplier B 1.500 kg, Supplier C 1.500 kg cùng tương thích → ba Match Result riêng, mỗi kết quả có Supplier, Supply Lot, số lượng và cùng giá khớp.

### 7.6. Đồng bộ số lượng với Supply Lot

Phải phân biệt **số lượng khả dụng**, **số lượng giữ chỗ cho lệnh bán**, **số lượng tạm giữ cho Match Result** và **số lượng đã giao dịch**.

| Sự kiện | Tác động lên Supply Lot (B2) | Tác động lên Sell Order |
|---|---|---|
| Tạo Sell Order | Giữ chỗ `offered_quantity` (giảm `available_quantity`, tăng `reserved_quantity`) | `remaining_quantity` = `offered_quantity` |
| Sửa tăng / giảm số lượng Sell Order | Giữ chỗ thêm / giải phóng phần chênh lệch | Cập nhật |
| Tạo Match Result | Không đổi tổng giữ chỗ (chuyển từ "chờ khớp" sang "tạm giữ cho Match Result") | Giảm `remaining_quantity` |
| Match Result `CONFIRMED` → Transaction | Phần đó chuyển `IN_TRANSACTION` | Không đổi |
| Match Result `REJECTED` / `EXPIRED` / `CANCELLED` | Nếu Sell Order còn hiệu lực: không đổi; ngược lại: giải phóng về `available_quantity` | Nếu còn hiệu lực: cộng trả `remaining_quantity`, tham gia phiên sau; ngược lại: không |
| Huỷ / hết hạn Sell Order | Giải phóng phần `remaining_quantity` | `CANCELLED` / `EXPIRED` |

Buy Order cũng được cộng trả `remaining_quantity` khi Match Result bị từ chối/hết hạn nếu Buy Order còn hiệu lực *(xem Q-04)*.

Cách giữ chỗ khi tạo Sell Order thống nhất với Supplier-led Auction (giữ chỗ khi công bố phiên): mọi cơ chế dùng chung một bộ đếm số lượng trên Supply Lot, nên cùng một lượng hàng không thể vừa nằm trong Sell Order vừa nằm trong Auction.

### 7.7. B3.3.5 – Xác nhận kết quả khớp (Match Confirmation)

**Mục tiêu:** Buyer và Supplier xác nhận kết quả khớp trước khi chính thức hình thành giao dịch.

**Thông tin Match Result:** Buy Order, Sell Order, Buyer, Supplier, Supply Lot, số lượng khớp, giá khớp chung, tổng giá trị, phiên, thời điểm khớp, thời hạn xác nhận, trạng thái xác nhận từng bên.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer, Supplier | Nhận thông báo kết quả khớp |
| 2 | Buyer, Supplier | Xem sản phẩm, Supply Lot, số lượng, giá, tổng giá trị, điều kiện giao dịch |
| 3 | Mỗi bên | Xác nhận hoặc từ chối (kèm lý do) |
| 4 | System | Một bên xác nhận → `PARTIALLY_CONFIRMED` |
| 5 | System | Cả hai bên xác nhận → `CONFIRMED`, ghi `confirmed_at` |
| 6 | System | Tạo Transaction (`source_mechanism` = `ORDER_MATCHING`) liên kết Match Result; chuyển số lượng sang `IN_TRANSACTION`; tạo dữ liệu đầu vào Term Sheet (FR-B3-08) |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.3.5-A1 | Một bên từ chối | `REJECTED`; giải phóng số lượng tạm giữ theo mục 7.6; phần lệnh chưa khớp trở lại Order Book nếu còn hiệu lực |
| B3.3.5-A2 | Quá thời hạn xác nhận | `EXPIRED`; xử lý như A1 |
| B3.3.5-A3 | Coordinator huỷ kết quả bất thường (vi phạm, sai sót) | `CANCELLED`, bắt buộc lý do; xử lý như A1 |
| B3.3.5-A4 | Một lệnh có nhiều Match Result | Mỗi Match Result được xác nhận độc lập; một kết quả bị từ chối **không** huỷ các kết quả khác của cùng lệnh |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.3-35 | Buyer và Supplier xem được chi tiết Match Result và thời hạn xác nhận | Must |
| FR-B3.3-36 | Mỗi bên xác nhận hoặc từ chối được Match Result của mình trong thời hạn; số lượng và giá không sửa được | Must |
| FR-B3.3-37 | Khi cả hai bên xác nhận, hệ thống chuyển `CONFIRMED` và tạo đúng một Transaction cho Match Result | Must |
| FR-B3.3-38 | Khi bị từ chối, hết hạn hoặc huỷ, hệ thống giải phóng số lượng tạm giữ và trả phần chưa khớp về lệnh nếu lệnh còn hiệu lực | Must |
| FR-B3.3-39 | Hệ thống tự động chuyển Match Result sang `EXPIRED` khi quá `confirmation_deadline` | Must |
| FR-B3.3-40 | Các Match Result của cùng một lệnh được xử lý độc lập | Must |
| FR-B3.3-41 | Coordinator huỷ được Match Result chưa `CONFIRMED` trong trường hợp ngoại lệ, bắt buộc lý do | Should |

**Đầu ra:** Match Result `CONFIRMED` · Transaction · Dữ liệu đầu vào Term Sheet.

### 7.8. Ràng buộc kiểm tra của hệ thống

**Buy Order**

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B3.3-VAL01 | Buyer hợp lệ | Buyer có BuyerProfile `VERIFIED` |
| B3.3-VAL02 | Sản phẩm | Loại nông sản thuộc danh mục; giống (nếu có) thuộc loại đã chọn |
| B3.3-VAL03 | Chất lượng | Hạng chất lượng thuộc danh mục hạng của loại nông sản |
| B3.3-VAL04 | Số lượng | `requested_quantity` > 0; đơn vị thuộc danh mục |
| B3.3-VAL05 | Giá | `maximum_price` > 0; có `currency`, `price_unit` hợp lệ |
| B3.3-VAL06 | Khu vực giao nhận | `delivery_zone` thuộc danh mục khu vực |
| B3.3-VAL07 | Khung nhận hàng | `delivery_start_date` ≤ `delivery_end_date`; `delivery_end_date` ở tương lai |
| B3.3-VAL08 | Hiệu lực | `time_in_force` ∈ {`DAY`, `GTC`}; với `GTC`, `valid_until` ở tương lai |
| B3.3-VAL09 | Chứng nhận | Chứng nhận yêu cầu thuộc danh mục tiêu chuẩn |
| B3.3-VAL10 | Tính đầy đủ | Đủ các trường bắt buộc |

**Sell Order**

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B3.3-VAL11 | Supplier hợp lệ | Supplier có danh tính `VERIFIED` |
| B3.3-VAL12 | Quyền sở hữu | Supply Lot thuộc Supplier |
| B3.3-VAL13 | Production Area | Production Area của Supply Lot ở trạng thái `VERIFIED` |
| B3.3-VAL14 | Trạng thái Supply Lot | Supply Lot `PUBLISHED` hoặc `PARTIALLY_RESERVED` |
| B3.3-VAL15 | Số lượng | 0 < `offered_quantity` ≤ số lượng có thể phân bổ của Supply Lot |
| B3.3-VAL16 | Giá | `minimum_price` > 0; có `currency`, `price_unit` hợp lệ |
| B3.3-VAL17 | Đơn vị | Đơn vị số lượng trùng đơn vị Supply Lot; đơn vị giá tương thích |
| B3.3-VAL18 | Thời gian cung ứng | `available_from` ≤ `available_until` ≤ `available_until` của Supply Lot |
| B3.3-VAL19 | Hiệu lực | `time_in_force` hợp lệ; `valid_until` không sau `available_until` |
| B3.3-VAL20 | Tổng lệnh bán | Σ `remaining_quantity` các Sell Order hoạt động của Supply Lot ≤ số lượng có thể phân bổ |

**Order Book**

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B3.3-VAL21 | Quyền thao tác | Chỉ người đặt lệnh được sửa, huỷ lệnh |
| B3.3-VAL22 | Khoá phiên | Không sửa, huỷ lệnh đang nằm trong snapshot của phiên chưa kết thúc xử lý |
| B3.3-VAL23 | Huỷ một phần | Chỉ huỷ được phần chưa nằm trong Match Result |
| B3.3-VAL24 | Sửa số lượng | Số lượng mới ≥ số lượng đã khớp; với Sell Order phải đủ giữ chỗ thêm trên Supply Lot |

**Phiên khớp lệnh**

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B3.3-VAL25 | Lệnh tham gia | Chỉ lệnh `OPEN`/`PARTIALLY_FILLED`, còn hiệu lực, đã gửi trước cut-off vào snapshot |
| B3.3-VAL26 | Tương thích | Mỗi cặp khớp thoả toàn bộ tiêu chí ở mục 7.5.1 |
| B3.3-VAL27 | Giá khớp | `minimum_price` ≤ `clearing_price` ≤ `maximum_price` cho mọi cặp |
| B3.3-VAL28 | Số lượng khớp | Σ số lượng khớp của mỗi lệnh ≤ số lượng còn lại trong snapshot |
| B3.3-VAL29 | Một phiên một lúc | Không có hai phiên ở trạng thái `PROCESSING` cùng lúc |
| B3.3-VAL30 | Nguyên tử | Kết quả phiên chỉ được ghi khi toàn bộ phiên xử lý thành công |

**Xác nhận kết quả**

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B3.3-VAL31 | Đúng bên | Chỉ Buyer của Buy Order và Supplier của Sell Order xác nhận Match Result tương ứng |
| B3.3-VAL32 | Thời hạn | Chỉ xác nhận trước `confirmation_deadline` |
| B3.3-VAL33 | Không đổi điều khoản | Số lượng, giá của Match Result không thay đổi trong quá trình xác nhận |
| B3.3-VAL34 | Không trùng Transaction | Mỗi Match Result tạo tối đa một Transaction |
| B3.3-VAL35 | Trạng thái | Chỉ Match Result `PENDING_CONFIRMATION`/`PARTIALLY_CONFIRMED` được xác nhận hoặc từ chối |

## 8. Dữ liệu nghiệp vụ

### 8.1. Danh sách entity

| Entity | Vai trò |
|---|---|
| BuyOrder | Lệnh mua của Buyer |
| SellOrder | Lệnh bán của Supplier từ Supply Lot |
| MatchingSession | Phiên khớp lệnh |
| MatchResult | Kết quả khớp giữa một Buy Order và một Sell Order |
| OrderExecution | Lịch sử các lần khớp của một lệnh |
| OrderHistory | Lịch sử thay đổi của lệnh |
| Transaction | Giao dịch chung của B3, tạo sau khi Match Result được xác nhận (B3 mục 8.3) |

### 8.2. Quan hệ dữ liệu

**Lưu ý thiết kế:** `order_id` trong OrderExecution và OrderHistory là tham chiếu đa hình (Buy hoặc Sell). Để bảo đảm khoá ngoại ở cấp CSDL, có thể tách BuyOrderExecution / SellOrderExecution, hoặc thiết kế entity cha **Order** với hai entity con BuyOrder, SellOrder. ERD tổng thể dùng cách thứ hai (specialization ORDER → BUY_ORDER, SELL_ORDER).

### 8.3. BuyOrder

| Thuộc tính | Mô tả |
|---|---|
| `buy_order_id` | Khoá chính |
| `order_code` | Mã lệnh mua |
| `buyer_id` | Buyer tạo lệnh |
| `crop_type_id` | Loại nông sản |
| `variety_id` | Giống nông sản (có thể không bắt buộc) |
| `required_quality_grade` | Hạng chất lượng yêu cầu *(bổ sung)* |
| `requested_quantity` | Tổng số lượng muốn mua |
| `remaining_quantity` | Số lượng còn chờ khớp |
| `quantity_unit` | Đơn vị tính |
| `maximum_price` | Giá tối đa chấp nhận |
| `currency`, `price_unit` | Tiền tệ, đơn vị tính giá |
| `quality_requirements` | Yêu cầu chất lượng |
| `certification_requirements` | Yêu cầu chứng nhận |
| `delivery_location` | Địa điểm nhận hàng |
| `delivery_zone` | Khu vực giao nhận chuẩn hoá *(bổ sung)* |
| `delivery_start_date`, `delivery_end_date` | Khung nhận hàng |
| `delivery_conditions` | Điều kiện giao nhận |
| `additional_conditions` | Yêu cầu bổ sung *(bổ sung)* |
| `time_in_force` | `DAY` / `GTC` |
| `valid_until` | Thời điểm hết hạn |
| `priority_time` | Thời điểm xếp hạng ưu tiên *(bổ sung)* |
| `status` | Trạng thái lệnh |
| `created_at`, `updated_at` | Thời điểm tạo, cập nhật |

### 8.4. SellOrder

| Thuộc tính | Mô tả |
|---|---|
| `sell_order_id` | Khoá chính |
| `order_code` | Mã lệnh bán |
| `supplier_id` | Supplier tạo lệnh (suy ra được từ Supply Lot) |
| `supply_lot_id` | Supply Lot nguồn |
| `offered_quantity` | Tổng số lượng đưa ra bán |
| `remaining_quantity` | Số lượng còn chờ khớp |
| `quantity_unit` | Đơn vị tính |
| `minimum_price` | Giá tối thiểu chấp nhận |
| `currency`, `price_unit` | Tiền tệ, đơn vị tính giá |
| `quality_grade` | Hạng chất lượng chuẩn hoá *(bổ sung)* |
| `quality_information` | Thông tin chất lượng |
| `delivery_location` | Địa điểm xuất hàng |
| `delivery_zone` | Khu vực giao nhận chuẩn hoá *(bổ sung)* |
| `available_from`, `available_until` | Khả năng cung ứng |
| `delivery_conditions` | Điều kiện giao nhận |
| `additional_conditions` | Điều kiện bổ sung *(bổ sung)* |
| `time_in_force`, `valid_until` | Hiệu lực lệnh |
| `priority_time` | Thời điểm xếp hạng ưu tiên *(bổ sung)* |
| `status` | Trạng thái lệnh |
| `created_at`, `updated_at` | Thời điểm tạo, cập nhật |

### 8.5. MatchingSession

| Thuộc tính | Mô tả |
|---|---|
| `session_id` | Khoá chính |
| `session_code` | Mã phiên |
| `session_date` | Ngày giao dịch |
| `session_type` | `MORNING`, `MIDDAY`, `AFTERNOON` |
| `cutoff_time` | Thời điểm đóng sổ |
| `scheduled_time` | Thời điểm dự kiến khớp |
| `started_at`, `completed_at` | Bắt đầu, hoàn tất xử lý |
| `status` | Trạng thái phiên |
| `total_buy_orders`, `total_sell_orders` | Số lệnh tham gia |
| `total_matched_quantity` | Tổng số lượng khớp |
| `failure_reason` | Lý do lỗi *(bổ sung)* |
| `created_at` | Thời điểm tạo |

Snapshot của phiên (lệnh nào tham gia, số lượng còn lại và giá giới hạn tại cut-off) cần được lưu để chạy lại phiên khi `FAILED` và để truy vết. ERD biểu diễn bằng quan hệ M:N `INCLUDED_IN` giữa ORDER và MATCHING_SESSION với thuộc tính `Snapshot_quantity`, `Snapshot_price` *(bổ sung)*.

### 8.6. MatchResult

| Thuộc tính | Mô tả |
|---|---|
| `match_id` | Khoá chính |
| `match_code` | Mã kết quả khớp |
| `session_id` | Phiên khớp |
| `buy_order_id`, `sell_order_id` | Hai lệnh liên quan |
| `matched_quantity` | Số lượng khớp |
| `clearing_price` | Giá khớp chung |
| `currency`, `price_unit` | Tiền tệ, đơn vị tính giá |
| `total_amount` | Tổng giá trị = `matched_quantity` × `clearing_price` |
| `buyer_confirmation_status`, `supplier_confirmation_status` | Trạng thái xác nhận từng bên |
| `status` | Trạng thái kết quả |
| `confirmation_deadline` | Thời hạn xác nhận |
| `matched_at`, `confirmed_at` | Thời điểm khớp, xác nhận |
| `cancel_reason` | Lý do từ chối / huỷ *(bổ sung)* |

### 8.7. OrderExecution

Một lệnh có thể khớp nhiều lần ở nhiều phiên với nhiều đối tác; mỗi Match Result tạo hai Order Execution (phía mua và phía bán).

| Thuộc tính | Mô tả |
|---|---|
| `execution_id` | Khoá chính |
| `order_type` | `BUY` / `SELL` |
| `order_id` | Buy Order hoặc Sell Order |
| `match_id` | Match Result tương ứng |
| `executed_quantity` | Số lượng khớp |
| `execution_price` | Giá thực hiện |
| `execution_status` | Trạng thái thực hiện (theo trạng thái Match Result) |
| `executed_at` | Thời điểm thực hiện |

### 8.8. OrderHistory

| Thuộc tính | Mô tả |
|---|---|
| `history_id` | Khoá chính |
| `order_type`, `order_id` | Lệnh liên quan |
| `action_type` | `CREATED`, `UPDATED`, `CANCELLED`, `PARTIALLY_FILLED`, `FILLED`, `EXPIRED` |
| `old_values`, `new_values` | Giá trị trước, sau thay đổi |
| `changed_by` | Người thực hiện (hoặc hệ thống) |
| `created_at` | Thời điểm thay đổi |

### 8.9. Transaction

Entity chung của phân hệ B3 – thuộc tính và trạng thái xem B3 mục 8.3. Với cơ chế này: `source_mechanism` = `ORDER_MATCHING`, `source_reference_id` = `match_id`, `agreed_price` = `clearing_price`.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái Buy Order và Sell Order

| Trạng thái | Ý nghĩa | Tham gia phiên? |
|---|---|---|
| `OPEN` | Đang chờ khớp | Có |
| `PARTIALLY_FILLED` | Đã khớp một phần, còn số lượng chờ | Có (phần còn lại) |
| `FILLED` | Đã khớp toàn bộ | Không |
| `CANCELLED` | Bị người dùng huỷ | Không |
| `EXPIRED` | Hết thời hạn hiệu lực | Không |

Trạng thái "đang bị khoá cho phiên" không phải trạng thái riêng; hệ thống xác định qua việc lệnh có trong snapshot của phiên chưa kết thúc xử lý. Các chuyển trạng thái quay lại do Match Result bị từ chối là **đề xuất** – xem Q-04.

### 9.2. Trạng thái Matching Session

| Trạng thái | Ý nghĩa |
|---|---|
| `SCHEDULED` | Phiên được lên lịch |
| `COLLECTING` | Đang tiếp nhận lệnh |
| `CLOSED` | Đã đóng sổ lệnh |
| `PROCESSING` | Matching Engine đang xử lý |
| `COMPLETED` | Phiên hoàn tất |
| `FAILED` | Xử lý thất bại |

### 9.3. Trạng thái Match Result

| Trạng thái | Ý nghĩa | Số lượng trên Supply Lot |
|---|---|---|
| `PENDING_CONFIRMATION` | Chờ hai bên xác nhận | Tạm giữ |
| `PARTIALLY_CONFIRMED` | Mới có một bên xác nhận | Tạm giữ |
| `CONFIRMED` | Hai bên đã xác nhận → Transaction | `IN_TRANSACTION` |
| `REJECTED` | Một bên từ chối | Giải phóng / trả về lệnh |
| `EXPIRED` | Quá thời hạn xác nhận | Giải phóng / trả về lệnh |
| `CANCELLED` | Huỷ theo quy trình xử lý ngoại lệ | Giải phóng / trả về lệnh |

Trạng thái Transaction: xem B3 mục 9.3.

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B3.3-xx` tương ứng 1–1 với `BR-MAT-xx` trong tài liệu nguồn; từ BR-B3.3-25 là bổ sung.

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B3.3-01 | BR-MAT-01 | Chỉ Buyer đã xác minh mới được tạo Buy Order và tham gia giao dịch | FR-B3.3-01 |
| BR-B3.3-02 | BR-MAT-02 | Chỉ Supplier đã xác minh, có Production Area hợp lệ mới được tạo Sell Order | FR-B3.3-06 |
| BR-B3.3-03 | BR-MAT-03 | Sell Order phải tham chiếu Supply Lot thuộc quyền quản lý của Supplier | FR-B3.3-06 |
| BR-B3.3-04 | BR-MAT-04 | Supply Lot phải có đủ số lượng khả dụng để tạo Sell Order | FR-B3.3-09 |
| BR-B3.3-05 | BR-MAT-05 | Tổng số lượng Sell Order đang hoạt động không vượt số lượng Supply Lot có thể phân bổ | FR-B3.3-10 |
| BR-B3.3-06 | BR-MAT-06 | Giá Buy Order > 0, là giá tối đa Buyer chấp nhận | FR-B3.3-02 |
| BR-B3.3-07 | BR-MAT-07 | Giá Sell Order > 0, là giá tối thiểu Supplier chấp nhận | FR-B3.3-08 |
| BR-B3.3-08 | BR-MAT-08 | Số lượng Buy Order và Sell Order > 0 | FR-B3.3-02, FR-B3.3-08 |
| BR-B3.3-09 | BR-MAT-09 | Buy Order và Sell Order dùng đơn vị tính tương thích | FR-B3.3-26 |
| BR-B3.3-10 | BR-MAT-10 | Chỉ lệnh còn hiệu lực mới tham gia phiên khớp | FR-B3.3-24 |
| BR-B3.3-11 | BR-MAT-11 | Hai lệnh chỉ khớp khi đáp ứng điều kiện giá và điều kiện tương thích hàng hoá | FR-B3.3-26 |
| BR-B3.3-12 | BR-MAT-12 | Giá khớp nằm trong giới hạn giá của các lệnh được thực hiện | FR-B3.3-27 |
| BR-B3.3-13 | BR-MAT-13 | Matching Engine tuân thủ quy tắc xác định giá và phân bổ đã công bố | FR-B3.3-27, FR-B3.3-28 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B3.3-14 | BR-MAT-14 | Tổng số lượng khớp không vượt số lượng còn lại của mỗi lệnh | FR-B3.3-28 |
| BR-B3.3-15 | BR-MAT-15 | Một lệnh có thể khớp với nhiều lệnh đối ứng | FR-B3.3-28 |
| BR-B3.3-16 | BR-MAT-16 | Lệnh chưa khớp hoặc khớp một phần được chuyển sang phiên sau nếu còn hiệu lực | FR-B3.3-19 |
| BR-B3.3-17 | BR-MAT-17 | Lệnh đã vào snapshot không được sửa, huỷ trong khi Matching Engine thực thi | FR-B3.3-17 |
| BR-B3.3-18 | BR-MAT-18 | Số lượng của Match Result đang chờ xác nhận phải được tạm giữ để tránh giao dịch trùng | FR-B3.3-30 |
| BR-B3.3-19 | BR-MAT-19 | Chỉ khi cả Buyer và Supplier xác nhận Match Result mới tạo Transaction | FR-B3.3-37 |
| BR-B3.3-20 | BR-MAT-20 | Match Result bị từ chối hoặc hết hạn phải giải phóng số lượng tạm giữ | FR-B3.3-38 |
| BR-B3.3-21 | BR-MAT-21 | Lệnh hết hạn tự động chuyển `EXPIRED` | FR-B3.3-18 |
| BR-B3.3-22 | BR-MAT-22 | Mọi thao tác tạo, sửa, huỷ, khớp lệnh được ghi lịch sử | FR-B3.3-21 |
| BR-B3.3-23 | BR-MAT-23 | Một lệnh không bị phân bổ vượt số lượng khi nhiều phiên xử lý đồng thời | FR-B3.3-33 |
| BR-B3.3-24 | BR-MAT-24 | Farmora không xử lý thanh toán hoặc chuyển tiền giữa Buyer và Supplier | – |
| BR-B3.3-25 | Bổ sung | Mỗi cặp Buyer – Supplier được khớp có một Match Result riêng; từ chối một kết quả không huỷ các kết quả khác | FR-B3.3-29, FR-B3.3-40 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B3.3-26 | Bổ sung | Ưu tiên phân bổ: giá trước, thời gian sau; `priority_time` không bị đặt lại khi chuyển phiên | FR-B3.3-15, FR-B3.3-19 |
| BR-B3.3-27 | Bổ sung | Các Match Result cùng Compatibility Group trong một phiên dùng chung một giá khớp | FR-B3.3-27 |
| BR-B3.3-28 | Bổ sung | Tạo Sell Order giữ chỗ số lượng trên Supply Lot; mọi cơ chế giao dịch dùng chung bộ đếm số lượng của Supply Lot | FR-B3.3-09 |
| BR-B3.3-29 | Bổ sung | Coordinator không quyết định kết quả khớp thông thường; chỉ xử lý ngoại lệ có ghi lý do | FR-B3.3-32, FR-B3.3-41 |

### 10.2. Trường hợp ngoại lệ

| Trường hợp | Cách xử lý | Tham chiếu |
|---|---|---|
| Không tìm thấy lệnh đối ứng | Giữ lệnh trong Order Book nếu còn hiệu lực | B3.3.4-A1 |
| Tổng cung < tổng cầu | Phân bổ theo thuật toán, phần chưa khớp tiếp tục chờ | B3.3.4-A2 |
| Tổng cầu < tổng cung | Khớp một phần Sell Order, phần còn lại chờ | B3.3.4-A3 |
| Buyer cần nhiều hơn một Sell Order | Ghép nhiều Sell Order tương thích | B3.3.4-A4 |
| Supplier có nhiều Supply Lot | Mỗi Sell Order gắn với một Supply Lot cụ thể | B3.3.2-A1 |
| Supply Lot bị giảm số lượng khả dụng | Điều chỉnh hoặc huỷ phần Sell Order không còn đủ hàng | FR-B3.3-12 |
| Supplier hoặc Buyer huỷ lệnh | Chỉ huỷ phần chưa phân bổ vào kết quả khớp | FR-B3.3-16 |
| Một bên từ chối Match Result | Giải phóng số lượng tạm giữ, xử lý lại phần lệnh chưa khớp | FR-B3.3-38 |
| Một bên không xác nhận đúng hạn | Match Result `EXPIRED` | FR-B3.3-39 |
| Matching Engine lỗi | Phiên `FAILED`, không ghi kết quả dở dang; chạy lại từ snapshot | FR-B3.3-32 |
| Hai phiên chạy đồng thời | Khoá hoặc kiểm soát phiên bản dữ liệu | FR-B3.3-33 |
| Chất lượng hàng thực tế không đạt | Chuyển sang quy trình kiểm tra, khiếu nại, tranh chấp ở bước sau | Ngoài phạm vi |

### 10.3. Điều kiện hoàn tất B3.3

Một giao dịch khớp lệnh hoàn tất khi:

1. Buy Order và Sell Order hợp lệ đã vào snapshot của một phiên.
2. Matching Engine tạo Match Result thoả B3.3-VAL25 → B3.3-VAL30.
3. Cả Buyer và Supplier xác nhận; Match Result `CONFIRMED`.
4. Transaction được tạo; số lượng tương ứng trên Supply Lot chuyển `IN_TRANSACTION`; dữ liệu Term Sheet được tạo.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B3.3-01 | Thời gian | Cut-off và giờ khớp chính xác theo đồng hồ máy chủ (UTC+7); lệnh đến sau cut-off thuộc phiên sau |
| NFR-B3.3-02 | Hiệu năng | Mỗi phiên xử lý xong trong thời gian giới hạn cấu hình (ví dụ trước giờ khớp + 5 phút) với khối lượng lệnh dự kiến *(ngưỡng – Q-08)* |
| NFR-B3.3-03 | Toàn vẹn dữ liệu | Kết quả phiên được ghi nguyên tử; giữ chỗ và cập nhật số lượng an toàn khi có giao dịch đồng thời từ Auction hoặc Buyer-led Procurement |
| NFR-B3.3-04 | Tái lập | Chạy lại cùng snapshot với cùng cấu hình cho ra cùng kết quả (thuật toán tất định) |
| NFR-B3.3-05 | Kiểm toán | Snapshot, Match Result, Order Execution, OrderHistory không được sửa, xoá |
| NFR-B3.3-06 | Bảo mật | Người dùng chỉ thấy lệnh của mình; giá giới hạn của người khác không công khai *(xem Q-07)*; giá khớp và khối lượng tổng hợp sau phiên được công bố |
| NFR-B3.3-07 | Minh bạch | Quy tắc xác định giá, phân xử, ưu tiên và lịch phiên được công bố cho người dùng |
| NFR-B3.3-08 | Khả dụng | Đặt lệnh, theo dõi và xác nhận kết quả dùng được trên thiết bị di động |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B3.3.1 – Buy Order

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-01 | FR-B3.3-01, FR-B3.3-03 | **Given** Buyer `VERIFIED` · **When** gửi Buy Order xoài cát Hoà Lộc 5.000 kg, giá tối đa 30.000, Loại 1, TP.HCM, nhận trong 3 ngày, `DAY` · **Then** lệnh `OPEN`, có `order_code` duy nhất, `remaining_quantity` = 5.000, vào Buy Order Book |
| AC-B3.3-02 | FR-B3.3-01 | **Given** Buyer chưa `VERIFIED` · **When** gửi Buy Order · **Then** bị chặn, hiển thị điều kiện còn thiếu |
| AC-B3.3-03 | FR-B3.3-02 | **Given** giá tối đa bằng 0 hoặc khung nhận hàng ở quá khứ · **When** gửi · **Then** báo lỗi tại trường tương ứng (B3.3-VAL05 / VAL07) |
| AC-B3.3-04 | FR-B3.3-04 | **Given** Buyer chọn `GTC` không nhập `valid_until` · **When** gửi · **Then** báo lỗi (B3.3-VAL08) |
| AC-B3.3-05 | FR-B3.3-03 | **Given** đã qua cut-off 10:50 · **When** Buyer gửi lệnh lúc 10:55 · **Then** lệnh `OPEN` và tham gia phiên 14:00 |

### 12.2. B3.3.2 – Sell Order

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-06 | FR-B3.3-06, FR-B3.3-09 | **Given** Supply Lot LOT-001 còn 5.000 kg khả dụng · **When** Supplier tạo Sell Order 3.000 kg giá tối thiểu 27.000 · **Then** lệnh `OPEN`; Supply Lot giữ chỗ 3.000 kg, còn 2.000 kg khả dụng |
| AC-B3.3-07 | FR-B3.3-10 | **Given** Supply Lot 5.000 kg đã có Sell Order 3.000 kg và Auction giữ chỗ 1.500 kg · **When** tạo Sell Order 1.000 kg · **Then** bị từ chối, chỉ còn 500 kg có thể phân bổ |
| AC-B3.3-08 | FR-B3.3-06 | **Given** Supply Lot của Supplier khác hoặc ở trạng thái `DRAFT` · **When** tạo Sell Order · **Then** bị từ chối |
| AC-B3.3-09 | FR-B3.3-08 | **Given** `available_until` của Sell Order sau `available_until` của Supply Lot · **When** gửi · **Then** báo lỗi (B3.3-VAL18) |
| AC-B3.3-10 | FR-B3.3-12 | **Given** Sell Order còn 3.000 kg chưa khớp · **When** Supply Lot hết hạn · **Then** phần 3.000 kg bị huỷ, giữ chỗ được giải phóng, Supplier được thông báo; Match Result đang chờ xác nhận không bị ảnh hưởng |

### 12.3. B3.3.3 – Order Book

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-11 | FR-B3.3-13 | **Given** ba Buy Order giá 28.000, 30.000, 29.000 · **When** xem thứ tự sổ mua · **Then** 30.000 → 29.000 → 28.000; cùng giá thì lệnh có `priority_time` sớm hơn đứng trước |
| AC-B3.3-12 | FR-B3.3-15 | **Given** lệnh `OPEN` chưa bị khoá · **When** người dùng đổi giá · **Then** lệnh cập nhật, `priority_time` đặt lại, OrderHistory có bản ghi `UPDATED` với giá trị cũ và mới |
| AC-B3.3-13 | FR-B3.3-15 | **Given** lệnh `OPEN` · **When** giảm số lượng · **Then** `priority_time` giữ nguyên; Sell Order giải phóng phần giữ chỗ chênh lệch |
| AC-B3.3-14 | FR-B3.3-17 | **Given** lệnh đã vào snapshot lúc 07:50 · **When** người dùng sửa hoặc huỷ lúc 07:55 · **Then** bị từ chối, thông báo lệnh đang xử lý |
| AC-B3.3-15 | FR-B3.3-16 | **Given** Buy Order 5.000 kg đã khớp 2.000 kg (chờ xác nhận) · **When** Buyer huỷ · **Then** chỉ huỷ 3.000 kg còn lại; Match Result 2.000 kg vẫn chờ xác nhận |
| AC-B3.3-16 | FR-B3.3-18 | **Given** lệnh `DAY` chưa khớp hết · **When** kết thúc ngày giao dịch · **Then** lệnh `EXPIRED`; Sell Order giải phóng giữ chỗ phần còn lại |
| AC-B3.3-17 | FR-B3.3-19 | **Given** Sell Order 5.000 kg `GTC` · **When** khớp 2.000 kg phiên 08:00, 1.500 kg phiên 11:00, 1.500 kg phiên 14:00 · **Then** trạng thái lần lượt `PARTIALLY_FILLED`, `PARTIALLY_FILLED`, `FILLED`; `priority_time` không đổi qua các phiên |
| AC-B3.3-18 | FR-B3.3-21 | **Given** bất kỳ thao tác tạo, sửa, huỷ, khớp, hết hạn · **When** xảy ra · **Then** OrderHistory ghi `action_type`, giá trị cũ/mới, người thực hiện, thời điểm |

### 12.4. B3.3.4 – Phiên khớp lệnh và Matching Engine

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-19 | FR-B3.3-24 | **Given** phiên 08:00 `COLLECTING` · **When** đến 07:50 · **Then** phiên `CLOSED`, snapshot ghi các lệnh hợp lệ cùng số lượng còn lại và giá giới hạn |
| AC-B3.3-20 | FR-B3.3-26 | **Given** Buy Order yêu cầu VietGAP và Sell Order giá thấp nhưng lô không có VietGAP · **When** khớp · **Then** hai lệnh không được ghép |
| AC-B3.3-21 | FR-B3.3-26 | **Given** khung nhận hàng của Buy Order không giao với thời gian cung ứng của Sell Order · **When** khớp · **Then** không ghép |
| AC-B3.3-22 | FR-B3.3-27 | **Given** Ví dụ 1 (mục 7.5.2), chưa có giá tham chiếu · **When** khớp · **Then** giá khớp 28.000; cả bốn lệnh `FILLED`; 2 Match Result 2.000 kg và 3.000 kg |
| AC-B3.3-23 | FR-B3.3-27, FR-B3.3-28 | **Given** Ví dụ 2 · **When** khớp · **Then** giá 28.000; MR-1 Buyer A – Supplier A 2.000 kg; MR-2 Buyer B – Supplier B 3.000 kg; Buyer C và Supplier C giữ nguyên `OPEN` cho phiên sau |
| AC-B3.3-24 | FR-B3.3-27 | **Given** hai mức giá cùng khối lượng và chênh lệch, có giá tham chiếu 28.800 · **When** khớp · **Then** chọn mức gần 28.800 hơn |
| AC-B3.3-25 | FR-B3.3-28 | **Given** Buyer A cần 5.000 kg; Supplier A 2.000, B 1.500, C 1.500 cùng tương thích · **When** khớp · **Then** 3 Match Result cho Buyer A với cùng giá khớp; Buyer A `FILLED` |
| AC-B3.3-26 | FR-B3.3-28 | **Given** hai Sell Order cùng giá, A gửi trước B · **When** cung vượt cầu · **Then** A được phân bổ trước |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-27 | FR-B3.3-29, FR-B3.3-30 | **Given** một Match Result 2.000 kg được tạo · **When** phiên hoàn tất · **Then** có 2 Order Execution (mua, bán); `remaining_quantity` hai lệnh giảm 2.000 kg; số lượng được tạm giữ |
| AC-B3.3-28 | FR-B3.3-32 | **Given** Matching Engine lỗi giữa chừng · **When** xử lý · **Then** phiên `FAILED`, không có Match Result nào được ghi; chạy lại từ snapshot cho kết quả như chạy một lần thành công |
| AC-B3.3-29 | FR-B3.3-33 | **Given** phiên 08:00 còn `PROCESSING` · **When** đến lúc xử lý phiên kế tiếp · **Then** phiên kế tiếp chờ, không xử lý song song |
| AC-B3.3-30 | FR-B3.3-31 | **Given** Match Result được tạo · **When** phiên hoàn tất · **Then** Buyer và Supplier được thông báo kèm thời hạn xác nhận |

### 12.5. B3.3.5 – Xác nhận kết quả

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.3-31 | FR-B3.3-36 | **Given** Match Result `PENDING_CONFIRMATION` · **When** Supplier xác nhận · **Then** `PARTIALLY_CONFIRMED`; chưa tạo Transaction |
| AC-B3.3-32 | FR-B3.3-37 | **Given** `PARTIALLY_CONFIRMED` · **When** Buyer xác nhận · **Then** `CONFIRMED`; tạo đúng một Transaction (`ORDER_MATCHING`, giá = giá khớp); số lượng chuyển `IN_TRANSACTION` |
| AC-B3.3-33 | FR-B3.3-38 | **Given** MR 2.000 kg của Sell Order `GTC` còn hiệu lực · **When** Buyer từ chối · **Then** `REJECTED`; `remaining_quantity` Sell Order tăng 2.000 kg và tham gia phiên sau; Buy Order cũng được cộng trả nếu còn hiệu lực |
| AC-B3.3-34 | FR-B3.3-38 | **Given** MR bị từ chối khi Sell Order đã `EXPIRED` · **When** xử lý · **Then** 2.000 kg được giải phóng về `available_quantity` của Supply Lot |
| AC-B3.3-35 | FR-B3.3-39 | **Given** MR quá `confirmation_deadline` · **When** hệ thống kiểm tra · **Then** `EXPIRED`, xử lý như từ chối |
| AC-B3.3-36 | FR-B3.3-40 | **Given** Buyer A có 3 MR với Supplier A, B, C · **When** Supplier B từ chối · **Then** chỉ MR với B bị `REJECTED`; MR với A và C không đổi |
| AC-B3.3-37 | FR-B3.3-36 | **Given** MR của Buyer A · **When** Buyer khác cố xác nhận, hoặc A cố sửa số lượng · **Then** bị từ chối (B3.3-VAL31 / VAL33) |
| AC-B3.3-38 | FR-B3.3-41 | **Given** MR `PENDING_CONFIRMATION` · **When** Coordinator huỷ không nhập lý do · **Then** không cho huỷ; có lý do thì `CANCELLED` và số lượng được giải phóng |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Cơ chế Marketplace bị loại bỏ; Order Matching là kênh giao dịch chính. Buyer-led Procurement (B3.1) và Supplier-led Auction (B3.2) tạm giữ nguyên chờ quyết định (Q-09) |
| A-02 | Tạo Sell Order giữ chỗ `offered_quantity` trên Supply Lot (mục 7.6), thống nhất với cách giữ chỗ của Auction |
| A-03 | Bổ sung `quality_grade` / `required_quality_grade` (hạng chất lượng chuẩn hoá theo loại nông sản) để so khớp chất lượng; danh mục hạng do Farmora quản trị |
| A-04 | Bổ sung `delivery_zone` và bảng tuyến giao nhận (khu vực xuất → khu vực nhận được phép) do Farmora quản trị để so khớp địa điểm |
| A-05 | Đổi giá hoặc tăng số lượng thì đặt lại `priority_time`; giảm số lượng hoặc sửa điều kiện khác thì giữ nguyên |
| A-06 | Ngày giao dịch kết thúc sau khi phiên 14:00 hoàn tất; lệnh `DAY` gửi sau cut-off 13:50 thuộc ngày giao dịch kế tiếp |
| A-07 | `confirmation_deadline` mặc định là cut-off của phiên kế tiếp (cấu hình được) |
| A-08 | Đơn vị số lượng của hai lệnh phải trùng nhau trong MVP (không quy đổi); tiền tệ mặc định VNĐ |
| A-09 | Lệnh không có giai đoạn nháp: gửi hợp lệ là `OPEN` ngay |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Thị trường giao dịch hàng vật lý giao ngay; không phải chứng khoán, futures hay phái sinh |
| C-02 | Farmora không xử lý thanh toán (BR-B3.3-24) |
| C-03 | Trạng thái và số lượng Supply Lot theo BRD B2; mọi cơ chế B3 dùng chung bộ đếm số lượng |
| C-04 | Quy tắc Uniform Clearing Price và phân bổ đa đối tác phải được mô phỏng bằng dữ liệu thử nghiệm trước khi chốt thuật toán triển khai |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Buy Order không chỉ định giống thì thuộc Compatibility Group nào? Đề xuất MVP bắt buộc chỉ định giống | Mục 7.5.1 |
| Q-02 | Khoá Compatibility Group `(loại, giống, hạng, khu vực)` và việc kiểm tra chứng nhận, khung thời gian theo từng cặp có đủ không, hay cần giải bài toán phân bổ có ràng buộc đầy đủ? | FR-B3.3-26 → 28 |
| Q-03 | Khi phân bổ theo cặp không dùng hết khối lượng `Q(p)` (do ràng buộc theo cặp), có tính lại giá khớp không? | Mục 7.5.2, 7.5.3 |
| Q-04 | Khi Match Result bị từ chối: trả số lượng về lệnh để khớp phiên sau (đề xuất), hay huỷ phần đó khỏi lệnh? Bên từ chối có bị hạn chế không? | Mục 7.6, 9.1 |
| Q-05 | Thời hạn xác nhận Match Result bao lâu (A-07)? | FR-B3.3-39 |
| Q-06 | Có giới hạn giá trần/sàn theo giá tham chiếu (biên độ dao động) để tránh giá bất thường không? | Mục 7.5.2 |
| Q-07 | Order Book có công khai (độ sâu thị trường, giá chào tốt nhất) hay chỉ công bố giá khớp sau phiên? | NFR-B3.3-06 |
| Q-08 | Khối lượng lệnh dự kiến mỗi phiên và thời gian xử lý tối đa cho phép? | NFR-B3.3-02 |
| Q-10 | Có cho phép Supplier đặt Sell Order "chưa thu hoạch" (Supply Lot có ngày thu hoạch dự kiến) không? | B3.3-VAL14, VAL18 |
