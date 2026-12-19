---
# Generated from farmora_docs/analysis/7. analysis_delivery_and_acceptance.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-7-delivery-and-acceptance
title: "Quy trình B7. Giao nhận và nghiệm thu"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-21
status: "Draft – chờ review"
---

# Quy trình B7. Giao nhận và nghiệm thu

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B7 – Giao nhận và nghiệm thu (Delivery & Acceptance)** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Cách Buyer ghi nhận việc tiếp nhận hàng hóa thực tế (`DeliveryRecord`) sau khi chuyến hàng (`ShipmentTracking`) được đánh dấu đã đến địa điểm giao ở B6 (`ARRIVED` / `DELIVERED_PENDING_ACCEPTANCE`).
- Cách kế thừa hoặc thiết lập danh mục tiêu chí kiểm tra (`AcceptanceCriteria`) từ `TermSheet` / `Contract` của giao dịch để Buyer đối chiếu chủng loại, số lượng, quy cách đóng gói, hình thức, chất lượng và điều kiện bảo quản.
- Quy trình Buyer ghi nhận kết quả nghiệm thu (`AcceptanceRecord`) theo 3 mức: chấp nhận toàn bộ (`FULLY_ACCEPTED`), chấp nhận một phần (`PARTIALLY_ACCEPTED`) hoặc từ chối (`REJECTED`).
- Quy trình Buyer ghi nhận các sai lệch phát sinh (`DeliveryDiscrepancy`) kèm bằng chứng hình ảnh/chứng từ (`DeliveryEvidence`), phối hợp với Supplier phản hồi và thống nhất phương án xử lý sai lệch.
- Quy trình tổng hợp và xác nhận kết quả giao nhận cuối cùng của chuyến hàng và toàn bộ giao dịch để bàn giao dữ liệu sang B8 – Đối soát và theo dõi thanh toán.

### 1.2. Bối cảnh nghiệp vụ

Sau khi chuyến hàng hoàn tất hành trình ở **B6 – Theo dõi vận chuyển và xử lý sự cố** và đến địa điểm giao hàng, rủi ro thương mại lớn nhất trong giao dịch nông sản nằm ở khâu bàn giao và kiểm định thực tế: hao hụt trọng lượng tự nhiên, dập nát trong quá trình bốc xếp – vận chuyển, sai lệch quy cách đóng gói hoặc chất lượng không đồng đều so với cam kết trong `TermSheet` / `Contract`.

Trong mô hình của Farmora:

1. **Farmora không phải là tổ chức giám định độc lập và không tự đặt ra tiêu chuẩn chất lượng**: Các tiêu chí nghiệm thu phải căn cứ trực tiếp vào những điều khoản mà Buyer và Supplier đã thống nhất ở B4 (`TermSheet` / `Contract`). Nếu các bên thuê đơn vị kiểm định độc lập bên ngoài, chứng thư kiểm định sẽ được tải lên Farmora như một bằng chứng (`DeliveryEvidence`).
2. **Tách biệt giữa hành vi tiếp nhận vật lý và quyết định nghiệm thu chất lượng**: Việc Buyer ký/xác nhận đã nhận bàn giao hàng từ nhà xe tại kho (`B7.1`) chỉ xác nhận khối lượng và thời điểm hàng đến điểm giao, chưa đồng nghĩa với việc Buyer đã chấp nhận chất lượng toàn bộ lô hàng (`B7.3`).
3. **Hỗ trợ giao hàng nhiều chuyến và xử lý sai lệch linh hoạt**: Một `Transaction` có thể được giao qua nhiều chuyến (`ShipmentTracking`). Với mỗi chuyến, Buyer có thể chấp nhận toàn bộ, chấp nhận một phần hoặc từ chối. Khi có sai lệch (`DeliveryDiscrepancy`), hệ thống hỗ trợ hai bên trao đổi và ghi nhận phương án thống nhất; các khoản sai lệch chưa giải quyết xong vẫn được đánh dấu rõ ràng để chuyển sang B8 xử lý tiếp mà không làm tắc nghẽn toàn bộ luồng đối soát.

### 1.3. Vị trí của B7 trong chuỗi quy trình Farmora

## 2. Mục tiêu nghiệp vụ

| Mã mục tiêu | Mục tiêu nghiệp vụ | Giá trị mang lại |
|---|---|---|
| **BO-01** | Ghi nhận đầy đủ, chính xác thông tin tiếp nhận hàng hóa thực tế tại điểm giao (thời gian, địa điểm, người nhận, khối lượng thực nhận) theo từng chuyến hàng | Xác lập mốc bàn giao vật lý rõ ràng giữa vận chuyển (B6) và kiểm nhận tại kho Buyer |
| **BO-02** | Chuẩn hóa việc kiểm tra, đối chiếu hàng hóa dựa trên các tiêu chí nghiệm thu đã thỏa thuận trong `TermSheet` / `Contract` | Đảm bảo việc nghiệm thu có căn cứ hợp đồng minh bạch, hạn chế đánh giá cảm tính |
| **BO-03** | Hỗ trợ Buyer ghi nhận kết quả nghiệm thu rõ ràng (`FULLY_ACCEPTED`, `PARTIALLY_ACCEPTED`, `REJECTED`) với tách biệt số lượng chấp nhận và số lượng từ chối | Cung cấp số liệu định lượng chính xác để tính toán giá trị nghiệm thu và nghĩa vụ thanh toán ở B8 |
| **BO-04** | Cung cấp luồng ghi nhận sai lệch (`DeliveryDiscrepancy`), đính kèm bằng chứng (`DeliveryEvidence`) và trao đổi phương án xử lý giữa Buyer và Supplier | Tạo hồ sơ bằng chứng đầy đủ để hai bên thương lượng hướng khắc phục (giao bù, đổi hàng, giảm giá) hoặc làm căn cứ giải quyết tranh chấp |
| **BO-05** | Tổng hợp kết quả giao nhận của từng chuyến và toàn bộ giao dịch (kể cả các sai lệch đã giải quyết hoặc còn tranh chấp) | Làm đầu vào chuẩn hóa, nhất quán cho B8 – Đối soát và theo dõi thanh toán |

## 3. Phạm vi

### 3.1. Trong phạm vi (In Scope)

- Hiển thị thông tin giao dịch (`Transaction`), điều khoản chất lượng/nghiệm thu (`TermSheet` / `Contract` / `AcceptanceCriteria`) và thông tin chuyến hàng đã đến điểm giao (`ShipmentTracking`).
- Buyer ghi nhận thông tin tiếp nhận hàng hóa thực tế tại điểm giao (`DeliveryRecord`).
- Thiết lập/kế thừa danh mục tiêu chí kiểm tra (`AcceptanceCriteria`) của giao dịch và cho phép Buyer ghi nhận kết quả kiểm tra theo từng tiêu chí.
- Buyer ghi nhận kết quả nghiệm thu (`AcceptanceRecord`): chấp nhận toàn bộ (`FULLY_ACCEPTED`), chấp nhận một phần (`PARTIALLY_ACCEPTED`) hoặc từ chối toàn bộ (`REJECTED`), kèm số lượng chấp nhận và số lượng từ chối.
- Tải lên và quản lý các tệp bằng chứng giao nhận, nghiệm thu và sai lệch (`DeliveryEvidence`): ảnh chụp hàng hóa, biên bản giao nhận, phiếu cân, chứng thư giám định độc lập.
- Buyer ghi nhận sai lệch (`DeliveryDiscrepancy`) theo phân loại (`QUANTITY_DISCREPANCY`, `PRODUCT_DISCREPANCY`, `QUALITY_DEFECT`, `PACKAGING_DEFECT`, `DELIVERY_CONDITION_ISSUE`, `OTHER`) và mức độ ảnh hưởng.
- Supplier xem kết quả nghiệm thu, bằng chứng và phản hồi về sai lệch; hai bên trao đổi và cập nhật phương án, trạng thái xử lý sai lệch (`OPEN` → `UNDER_REVIEW` → `NEGOTIATING` → `RESOLVED` / `DISPUTED` → `CLOSED`).
- Tổng hợp và xác nhận kết quả giao nhận cuối cùng của chuyến hàng và giao dịch để chuyển sang B8.

### 3.2. Ngoài phạm vi (Out of Scope)

- Trực tiếp kiểm định chất lượng tại hiện trường hoặc cấp chứng nhận chất lượng nông sản.
- Thay thế vai trò của đơn vị giám định độc lập hoặc cơ quan chứng nhận chất lượng.
- Tự động phân tích, chấm điểm chất lượng hoặc tỷ lệ hư hỏng nông sản bằng AI / Computer Vision qua hình ảnh.
- Tích hợp trực tiếp với cân điện tử tại kho hoặc hệ thống ERP/WMS bên ngoài trong phạm vi MVP.
- Tự động tính toán, phán quyết mức tiền phạt, mức bồi thường thiệt hại hoặc trách nhiệm pháp lý giữa Buyer và Supplier.
- Thực hiện giao dịch thanh toán, khấu trừ công nợ hoặc hoàn tiền trực tuyến (việc đối soát giá trị thanh toán thuộc phạm vi B8).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Vai trò trong quy trình B7 |
|---|---|
| **Buyer** | Tiếp nhận hàng hóa tại điểm giao; kiểm tra, đối chiếu hàng hóa theo tiêu chí đã thỏa thuận; tải lên bằng chứng giao nhận/kiểm tra; ghi nhận kết quả nghiệm thu (`FULLY_ACCEPTED` / `PARTIALLY_ACCEPTED` / `REJECTED`); báo cáo sai lệch, đề xuất và thống nhất phương án xử lý với Supplier; xác nhận kết quả giao nhận. |
| **Supplier** | Theo dõi thông tin hàng được tiếp nhận và kết quả nghiệm thu; xem bằng chứng kiểm tra/sai lệch; phản hồi các sai lệch do Buyer ghi nhận; trao đổi và thống nhất phương án xử lý sai lệch; phối hợp xác nhận kết quả giao nhận cuối cùng. |
| **Coordinator** | Theo dõi các giao dịch có sai lệch nghiêm trọng hoặc chuyển sang trạng thái tranh chấp (`DISPUTED`); hỗ trợ điều phối thông tin và hướng dẫn quy trình nghiệp vụ khi hai bên yêu cầu. |
| **Farmora System** | Kiểm tra điều kiện tiên quyết từ B6; kế thừa tiêu chí nghiệm thu từ B4; kiểm tra ràng buộc số lượng tiếp nhận – chấp nhận – từ chối; lưu trữ hồ sơ giao nhận, nghiệm thu, sai lệch và bằng chứng; gửi thông báo thời gian thực và tổng hợp số liệu giao nhận cho B8. |
| **Logistics Partner** | Đơn vị vận tải bên ngoài thực hiện bàn giao hàng hóa vật lý tại điểm giao; **không** có tài khoản trên hệ thống và **không** trực tiếp thao tác trên Farmora. |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| **Delivery Record** | Bản ghi tiếp nhận hàng hóa trên Farmora, phản ánh một lần Buyer thực tế nhận bàn giao hàng từ chuyến vận chuyển (`ShipmentTracking`) tại địa điểm giao. |
| **Acceptance Record** | Bản ghi kết quả kiểm tra và nghiệm thu hàng hóa của Buyer đối với một lần giao nhận (`DeliveryRecord`), bao gồm số lượng chấp nhận, số lượng từ chối và kết luận nghiệm thu. |
| **Acceptance Criteria** | Các tiêu chí kiểm tra hàng hóa (chủng loại, số lượng, quy cách đóng gói, ngoại quan, chất lượng, điều kiện bảo quản...) được xác lập dựa trên thỏa thuận trong `TermSheet` hoặc `Contract`. |
| **Full Acceptance** | Trường hợp hàng hóa đáp ứng đầy đủ thỏa thuận và Buyer chấp nhận toàn bộ số lượng thực tế tiếp nhận (`accepted_quantity = delivered_quantity`, `rejected_quantity = 0`). |
| **Partial Acceptance** | Trường hợp một phần hàng hóa đạt yêu cầu và một phần không đạt yêu cầu (`accepted_quantity > 0` và `rejected_quantity > 0`). |
| **Rejection** | Trường hợp hàng hóa không đáp ứng điều kiện nghiệm thu khiến Buyer từ chối toàn bộ lô hàng giao trong đợt đó (`accepted_quantity = 0`, `rejected_quantity = delivered_quantity`). |
| **Delivery Discrepancy** | Sai lệch phát sinh được phát hiện khi giao nhận và nghiệm thu (thiếu hụt khối lượng, sai chủng loại, lỗi chất lượng, rách hỏng bao bì, sai điều kiện bảo quản). |
| **Delivery Evidence** | Tệp bằng chứng (ảnh chụp hàng hóa, phiếu cân, biên bản bàn giao, báo cáo giám định độc lập) đính kèm vào lần giao nhận, bản ghi nghiệm thu hoặc bản ghi sai lệch. |

## 6. Tổng quan quy trình

### 6.1. Sơ đồ luồng nghiệp vụ tổng thể

### 6.2. Sơ đồ trình tự tương tác (Sequence Diagram)

### 6.3. Tóm tắt các bước quy trình

| Bước | Tên bước | Tác nhân chính | Đầu vào | Đầu ra |
|---|---|---|---|---|
| **B7.1** | Tiếp nhận hàng hóa (*Goods Reception*) | Buyer | `Transaction`, `ShipmentTracking` (`ARRIVED` / `DELIVERED_PENDING_ACCEPTANCE`) | Bản ghi `DeliveryRecord` ghi nhận thời gian, địa điểm, người nhận và khối lượng thực giao |
| **B7.2** | Kiểm tra và đối chiếu hàng hóa (*Goods Inspection & Verification*) | Buyer | `DeliveryRecord`, `AcceptanceCriteria` (từ `TermSheet` / `Contract`) | Kết quả đối chiếu theo từng tiêu chí và tệp bằng chứng kiểm tra (`DeliveryEvidence`) |
| **B7.3** | Ghi nhận kết quả nghiệm thu (*Acceptance Result Recording*) | Buyer | Kết quả kiểm tra từ B7.2 | Bản ghi `AcceptanceRecord` (`FULLY_ACCEPTED`, `PARTIALLY_ACCEPTED`, `REJECTED`) với số lượng chấp nhận và từ chối |
| **B7.4** | Xử lý sai lệch và khiếu nại (*Discrepancy & Claim Resolution*) | Buyer, Supplier (Coordinator hỗ trợ khi cần) | `AcceptanceRecord` có sai lệch, bằng chứng `DeliveryEvidence` | Bản ghi `DeliveryDiscrepancy` cùng lịch sử phản hồi và phương án xử lý (`RESOLVED`, `CLOSED` hoặc `DISPUTED`) |
| **B7.5** | Xác nhận kết quả giao nhận (*Delivery & Acceptance Confirmation*) | Buyer, Supplier, Farmora System | `DeliveryRecord`, `AcceptanceRecord`, `DeliveryDiscrepancy` | Kết quả giao nhận được xác nhận (`CONFIRMED`), tổng hợp số liệu bàn giao sang B8 |

## 7. Yêu cầu nghiệp vụ chi tiết

### 7.1. B7.1 – Tiếp nhận hàng hóa (Goods Reception)

**Mục tiêu**

Ghi nhận việc Buyer tiếp nhận hàng hóa thực tế tại địa điểm giao theo giao dịch và chuyến vận chuyển đã hoàn tất hành trình ở B6.

**Mô tả nghiệp vụ**

Khi chuyến hàng được ghi nhận đã đến địa điểm giao trong B6 (`ARRIVED` hoặc `DELIVERED_PENDING_ACCEPTANCE`), Buyer tiến hành đối chiếu thông tin chuyến hàng, nhận bàn giao hàng hóa từ đơn vị vận chuyển và cập nhật thông tin tiếp nhận thực tế lên Farmora.

Các thông tin cần ghi nhận khi tiếp nhận:

| Thông tin | Mô tả | Bắt buộc |
|---|---|---|
| **Transaction** | Giao dịch liên quan (`transaction_id`) | Có |
| **Shipment / Tracking** | Chuyến hàng được tiếp nhận (`tracking_id`) | Có |
| **Actual Arrival Time** | Thời gian phương tiện thực tế đến điểm giao (kế thừa từ B6 hoặc cập nhật chính xác) | Có |
| **Received Time (`delivery_time`)** | Thời điểm Buyer thực tế hoàn tất tiếp nhận bàn giao hàng | Có |
| **Receiving Location** | Địa điểm tiếp nhận thực tế | Có |
| **Received Quantity (`delivered_quantity`)** | Khối lượng / số lượng hàng thực tế được bàn giao tại điểm giao | Có |
| **Unit** | Đơn vị tính (`kg`, `tấn`...) | Có |
| **Received By** | Họ tên / chức danh người đại diện Buyer trực tiếp nhận hàng | Có |
| **Receiving Notes** | Ghi chú bổ sung về tình trạng bàn giao tại điểm nhận | Không |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B7-01** | Hệ thống chỉ cho phép khởi tạo bản ghi giao nhận (`DeliveryRecord`) cho chuyến hàng (`ShipmentTracking`) thuộc giao dịch tương ứng khi chuyến hàng đó đã ở trạng thái `ARRIVED` hoặc `DELIVERED_PENDING_ACCEPTANCE` tại B6. |
| **FR-B7-02** | Hệ thống tự động hiển thị thông tin đối chiếu từ `Transaction`, `TransportationPlan` và `ShipmentTracking` (sản phẩm, lô hàng, khối lượng dự kiến của chuyến, địa điểm giao, thời điểm xe đến) để Buyer kiểm tra trước khi nhập số liệu thực nhận. |
| **FR-B7-03** | Hệ thống yêu cầu Buyer nhập trực tiếp số lượng thực tế tiếp nhận (`delivered_quantity`), không tự động gán cứng bằng số lượng trong hợp đồng mà không qua xác nhận của Buyer. |
| **FR-B7-04** | Hệ thống cho phép một `Transaction` có nhiều `DeliveryRecord` tương ứng với nhiều chuyến hàng hoặc nhiều đợt giao nhận khác nhau. |
| **FR-B7-05** | Hệ thống cho phép Buyer đính kèm ngay chứng từ tiếp nhận ban đầu (phiếu cân tại kho, biên bản bàn giao của nhà xe, ảnh chụp lúc mở thùng xe) dưới dạng `DeliveryEvidence` gắn với `DeliveryRecord`. |
| **FR-B7-06** | Sau khi tạo `DeliveryRecord`, hệ thống đặt trạng thái giao nhận là `RECEIVED_PENDING_INSPECTION` (đã tiếp nhận, chờ kiểm tra nghiệm thu) và gửi thông báo cho Supplier. |

### 7.2. B7.2 – Kiểm tra và đối chiếu hàng hóa (Goods Inspection & Verification)

**Mục tiêu**

Đối chiếu hàng hóa thực tế tiếp nhận với các yêu cầu, quy cách và điều kiện chất lượng đã thống nhất trong `TermSheet` hoặc `Contract`.

**Mô tả nghiệp vụ**

Sau khi tiếp nhận hàng hóa, Buyer tiến hành kiểm tra chất lượng và quy cách lô hàng dựa trên các tiêu chí nghiệm thu (`AcceptanceCriteria`) đã thỏa thuận.

Các nhóm tiêu chí kiểm tra tiêu chuẩn bao gồm:

| Nhóm tiêu chí | Nội dung kiểm tra |
|---|---|
| **Product Identity** | Tên sản phẩm, chủng loại, giống hoặc phân hạng nông sản. |
| **Quantity** | Số lượng hoặc khối lượng thực tế đối chiếu qua cân đo tại điểm nhận. |
| **Packaging** | Quy cách đóng gói, loại bao bì/thùng chứa và tình trạng nguyên vẹn của bao bì. |
| **Appearance** | Hình thức bên ngoài, màu sắc, kích cỡ, tỷ lệ dập nát hoặc hư hỏng cơ học. |
| **Quality** | Các chỉ tiêu chất lượng cụ thể đã thỏa thuận (độ chín, độ Brix, độ ẩm, dư lượng...). |
| **Storage Condition** | Tình trạng bảo quản trong quá trình vận chuyển và giao nhận (nhiệt độ thùng xe, độ thông thoáng...), nếu có thể kiểm tra. |
| **Other Requirements** | Các tiêu chí đặc thù khác theo thỏa thuận trong hợp đồng. |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B7-07** | Hệ thống tự động trích xuất hoặc cho phép khởi tạo danh sách tiêu chí kiểm tra (`AcceptanceCriteria`) của giao dịch dựa trên các điều khoản chất lượng, quy cách đóng gói và dung sai đã xác nhận trong `TermSheet` / `Contract` ở B4. |
| **FR-B7-08** | Mỗi tiêu chí trong `AcceptanceCriteria` lưu trữ rõ: tên tiêu chí (`criteria_name`), mô tả (`criteria_description`), giá trị/yêu cầu kỳ vọng (`expected_value`), đơn vị tính (`unit`) và cờ bắt buộc (`is_mandatory`). |
| **FR-B7-09** | Hệ thống hỗ trợ Buyer ghi nhận kết quả kiểm tra thực tế và nhận xét đối với từng tiêu chí áp dụng cho lô hàng (không bắt buộc áp dụng mọi nhóm tiêu chí nếu đặc tính nông sản hoặc thỏa thuận hợp đồng không yêu cầu). |
| **FR-B7-10** | Hệ thống cho phép Buyer tải lên hình ảnh thực tế tại hiện trường hoặc tài liệu kiểm định từ đơn vị kiểm định độc lập (nếu hai bên có thuê giám định ngoài) làm bằng chứng (`DeliveryEvidence`). |

### 7.3. B7.3 – Ghi nhận kết quả nghiệm thu (Acceptance Result Recording)

**Mục tiêu**

Ghi nhận kết luận đánh giá hàng hóa chính thức của Buyer dựa trên kết quả kiểm tra thực tế đối với lần giao nhận.

**Mô tả nghiệp vụ**

Sau khi hoàn thành kiểm tra, Buyer tạo bản ghi nghiệm thu (`AcceptanceRecord`) cho `DeliveryRecord` theo một trong ba kết quả:

1. **Chấp nhận toàn bộ (`FULLY_ACCEPTED`)**: Hàng hóa đáp ứng các yêu cầu đã thống nhất. Buyer xác nhận chấp nhận toàn bộ khối lượng thực nhận (`accepted_quantity = delivered_quantity`, `rejected_quantity = 0`).
2. **Chấp nhận một phần (`PARTIALLY_ACCEPTED`)**: Một phần hàng hóa đạt yêu cầu, phần còn lại không đạt hoặc có sai lệch. Buyer ghi nhận rõ số lượng chấp nhận (`accepted_quantity > 0`), số lượng không chấp nhận (`rejected_quantity > 0`), lý do không chấp nhận và bằng chứng liên quan.
3. **Từ chối hàng hóa (`REJECTED`)**: Hàng hóa không đáp ứng các điều kiện nghiệm thu cốt lõi hoặc phát sinh vấn đề nghiêm trọng khiến Buyer từ chối toàn bộ lô hàng giao trong chuyến đó (`accepted_quantity = 0`, `rejected_quantity = delivered_quantity`), kèm lý do và bằng chứng cụ thể.

Các thông tin trong bản ghi kết quả nghiệm thu:

| Thông tin | Mô tả | Bắt buộc |
|---|---|---|
| **Acceptance Result** | Kết quả nghiệm thu (`FULLY_ACCEPTED`, `PARTIALLY_ACCEPTED`, `REJECTED`) | Có |
| **Accepted Quantity** | Khối lượng / số lượng hàng hóa được Buyer chấp nhận | Có |
| **Rejected Quantity** | Khối lượng / số lượng hàng hóa không được chấp nhận | Có |
| **Rejection Reason** | Lý do từ chối hoặc không đạt yêu cầu | Bắt buộc khi `rejected_quantity > 0` |
| **Inspection Notes** | Ghi chú tổng hợp về kết quả kiểm tra | Không |
| **Evidence** | Hình ảnh, phiếu cân, biên bản hoặc chứng thư kiểm định đính kèm | Bắt buộc khi `PARTIALLY_ACCEPTED` hoặc `REJECTED` |
| **Inspected By** | Người thực hiện kiểm tra và ghi nhận nghiệm thu | Có |
| **Inspected At** | Thời điểm hoàn tất kiểm tra nghiệm thu | Có |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B7-11** | Hệ thống chỉ cho phép Buyer (hoặc đại diện được phân quyền của Buyer trong giao dịch) tạo và gửi bản ghi kết quả nghiệm thu (`AcceptanceRecord`). Supplier không có quyền tự tạo hoặc chỉnh sửa kết quả nghiệm thu của Buyer. |
| **FR-B7-12** | Hệ thống kiểm tra ràng buộc toán học: `accepted_quantity >= 0`, `rejected_quantity >= 0`, và `accepted_quantity + rejected_quantity <= delivered_quantity` (trong trường hợp thông thường `accepted_quantity + rejected_quantity = delivered_quantity`). |
| **FR-B7-13** | Khi kết quả nghiệm thu là `PARTIALLY_ACCEPTED` hoặc `REJECTED` (tức `rejected_quantity > 0`), hệ thống bắt buộc Buyer phải nhập lý do từ chối (`rejection_reason`) và đính kèm ít nhất một bằng chứng (`DeliveryEvidence`) hoặc khởi tạo bản ghi sai lệch (`DeliveryDiscrepancy`). |
| **FR-B7-14** | Ngay sau khi Buyer lưu kết quả nghiệm thu, hệ thống chia sẻ toàn bộ thông tin `AcceptanceRecord` và các `DeliveryEvidence` cho Supplier, đồng thời gửi thông báo tức thời cho Supplier. |

### 7.4. B7.4 – Xử lý sai lệch và khiếu nại (Discrepancy & Claim Resolution)

**Mục tiêu**

Hỗ trợ Buyer và Supplier phối hợp ghi nhận, trao đổi và thống nhất phương án xử lý đối với các sai lệch phát sinh trong quá trình giao nhận và nghiệm thu.

**Mô tả nghiệp vụ**

Khi phát hiện hàng hóa có sai lệch so với thỏa thuận (về khối lượng, chủng loại, chất lượng, bao bì hoặc điều kiện giao hàng), Buyer tạo một hoặc nhiều bản ghi sai lệch (`DeliveryDiscrepancy`) gắn với `AcceptanceRecord`.

**Phân loại sai lệch (`discrepancy_type`)**

| Mã loại sai lệch | Tên loại sai lệch | Ví dụ điển hình |
|---|---|---|
| `QUANTITY_DISCREPANCY` | Sai lệch số lượng / khối lượng | Khối lượng thực nhận tại kho thấp hơn số lượng trên kế hoạch giao hoặc hợp đồng vượt quá dung sai cho phép. |
| `PRODUCT_DISCREPANCY` | Sai lệch chủng loại sản phẩm | Giao sai giống nông sản, sai phân hạng kích cỡ (size) hoặc lẫn tạp chất/loại khác. |
| `QUALITY_DEFECT` | Lỗi chất lượng nông sản | Nông sản bị dập nát, thối hỏng, quá chín/chưa đủ độ chín hoặc không đạt chỉ tiêu chất lượng đã cam kết. |
| `PACKAGING_DEFECT` | Lỗi quy cách / tình trạng bao bì | Thùng carton/sọt nhựa bị rách, vỡ, ẩm ướt hoặc đóng gói không đúng quy cách trọng lượng mỗi kiện. |
| `DELIVERY_CONDITION_ISSUE` | Vi phạm điều kiện bảo quản / giao nhận | Nhiệt độ thùng xe lạnh không đạt ngưỡng cam kết, xe không che chắn gây hư hại hàng hóa. |
| `OTHER` | Sai lệch khác | Các sai lệch khác so với điều khoản đặc thù trong `TermSheet` / `Contract`. |

**Các phương án xử lý sai lệch thường gặp (`proposed_resolution` / `agreed_resolution`)**

| Mã phương án | Mô tả phương án xử lý |
|---|---|
| `COMMERCIAL_ADJUSTMENT` | Chấp nhận nhận phần hàng có sai lệch đi kèm điều kiện hoặc điều chỉnh giảm giá/thương mại do hai bên thống nhất. |
| `SUPPLEMENTARY_DELIVERY` | Supplier giao bổ sung phần khối lượng hàng còn thiếu trong đợt tiếp theo. |
| `REPLACEMENT` | Supplier đổi/thay thế phần hàng hóa không đạt yêu cầu bằng lô hàng đạt chuẩn. |
| `RETURN_GOODS` | Buyer trả lại một phần hoặc toàn bộ hàng hóa bị từ chối cho Supplier. |
| `PAYMENT_ADJUSTMENT` | Giữ nguyên số lượng đã nghiệm thu thực tế và điều chỉnh giá trị thanh toán tương ứng ở bước đối soát B8. |
| `OTHER_AGREEMENT` | Phương án xử lý khác theo thỏa thuận trực tiếp giữa Buyer và Supplier. |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B7-15** | Hệ thống cho phép Buyer tạo một hoặc nhiều bản ghi `DeliveryDiscrepancy` cho một `AcceptanceRecord`, ghi nhận rõ: loại sai lệch (`discrepancy_type`), mô tả chi tiết (`description`), số lượng bị ảnh hưởng (`affected_quantity`), mức độ ảnh hưởng (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) và phương án đề xuất ban đầu. |
| **FR-B7-16** | Hệ thống tự động thông báo cho Supplier ngay khi `DeliveryDiscrepancy` được tạo (trạng thái `OPEN`). |
| **FR-B7-17** | Hệ thống cho phép Supplier xem chi tiết sai lệch, chuyển trạng thái sang đang xem xét (`UNDER_REVIEW`), gửi phản hồi hoặc đề xuất phương án ngược lại (`NEGOTIATING`), và đính kèm thêm bằng chứng từ phía Supplier nếu có (`DeliveryEvidence`). |
| **FR-B7-18** | Khi hai bên đạt được thỏa thuận, hệ thống cho phép ghi nhận phương án thống nhất vào `resolution_notes`, cập nhật trạng thái sai lệch sang `RESOLVED` (đã thống nhất phương án) và `CLOSED` (khi việc xử lý tại bước giao nhận đã hoàn tất). |
| **FR-B7-19** | Trường hợp hai bên không thống nhất được phương án xử lý sau khi trao đổi, hệ thống cho phép đánh dấu sai lệch sang trạng thái `DISPUTED` (đang tranh chấp) và gửi thông báo cho Coordinator để hỗ trợ điều phối. |

### 7.5. B7.5 – Xác nhận kết quả giao nhận (Delivery & Acceptance Confirmation)

**Mục tiêu**

Tổng hợp và xác nhận kết quả giao nhận, nghiệm thu của chuyến hàng và toàn bộ giao dịch để làm cơ sở dữ liệu đầu vào cho B8 – Đối soát và theo dõi thanh toán.

**Mô tả nghiệp vụ**

Sau khi Buyer hoàn tất kiểm tra nghiệm thu và các sai lệch (nếu có) đã được thống nhất phương án xử lý (`RESOLVED` / `CLOSED`) hoặc được ghi nhận rõ ở trạng thái tranh chấp (`DISPUTED`), hệ thống tổng hợp kết quả giao nhận:

- Tổng số lượng đã giao thực tế (`total_delivered_quantity`).
- Tổng số lượng Buyer đã chấp nhận (`total_accepted_quantity`).
- Tổng số lượng Buyer đã từ chối (`total_rejected_quantity`).
- Danh sách các sai lệch đã phát sinh cùng kết quả xử lý hoặc trạng thái còn tranh chấp.
- Toàn bộ bộ hồ sơ chứng từ và bằng chứng liên quan (`DeliveryEvidence`).

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B7-20** | Đối với lần giao nhận có kết quả `FULLY_ACCEPTED` (không phát sinh sai lệch), hệ thống cho phép chuyển thẳng sang xác nhận kết quả giao nhận (`CONFIRMED`) mà không cần đi qua bước B7.4. |
| **FR-B7-21** | Đối với lần giao nhận có phát sinh `DeliveryDiscrepancy`, hệ thống cho phép xác nhận kết quả giao nhận khi tất cả sai lệch đã ở trạng thái `RESOLVED` / `CLOSED`, hoặc khi các sai lệch chưa giải quyết xong đã được đánh dấu rõ ràng là `DISPUTED` (không chặn cứng quy trình chuyển sang B8, nhưng phải tách bạch phần đã chấp nhận và phần còn tranh chấp). |
| **FR-B7-22** | Khi một giao dịch có nhiều chuyến hàng (`ShipmentTracking` / `DeliveryRecord`), hệ thống tự động cộng dồn số lượng đã giao, số lượng được chấp nhận và số lượng bị từ chối của tất cả các lần giao nhận thuộc giao dịch đó. |
| **FR-B7-23** | Khi kết quả giao nhận của chuyến hàng được xác nhận, hệ thống cập nhật trạng thái `DeliveryRecord` sang `CONFIRMED` (hoặc `CONFIRMED_WITH_DISPUTE` nếu còn sai lệch `DISPUTED`), đồng bộ trạng thái `ShipmentTracking` sang `COMPLETED`, và mở khóa dữ liệu giao nhận cho quy trình **B8 – Đối soát và theo dõi thanh toán**. |

## 8. Dữ liệu nghiệp vụ

### 8.1. Sơ đồ thực thể dữ liệu cốt lõi (B7 Domain Model)

### 8.2. Đặc tả chi tiết các thực thể dữ liệu

**8.2.1. Thực thể `DeliveryRecord` (Bản ghi giao nhận hàng hóa)**

Lưu thông tin về một lần Buyer tiếp nhận hàng hóa thực tế tại địa điểm giao từ một chuyến vận chuyển.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `delivery_id` | UUID / String | Có | Khóa chính, mã định danh lần giao nhận. |
| `delivery_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `DLV-2026-00001`). |
| `transaction_id` | UUID / String | Có | Khóa ngoại tham chiếu `Transaction`. |
| `tracking_id` | UUID / String | Có | Khóa ngoại tham chiếu `ShipmentTracking` (chuyến hàng được giao). |
| `actual_arrival_time` | DateTime | Có | Thời điểm phương tiện vận chuyển thực tế đến địa điểm giao. |
| `delivery_time` | DateTime | Có | Thời điểm Buyer thực tế tiếp nhận bàn giao hàng hóa (`Received Time`). |
| `receiving_location` | String(500) | Có | Địa điểm tiếp nhận hàng hóa thực tế. |
| `received_by_user_id` | UUID / String | Có | Tài khoản người dùng phía Buyer ghi nhận tiếp nhận trên hệ thống. |
| `received_by_name` | String(200) | Có | Họ tên / chức danh người đại diện Buyer trực tiếp nhận hàng tại hiện trường. |
| `delivered_quantity` | Decimal(15,2) | Có | Số lượng / khối lượng hàng hóa thực tế được bàn giao (`> 0`). |
| `unit` | String(30) | Có | Đơn vị tính (`kg`, `tấn`, `thùng`...). |
| `status` | Enum | Có | Trạng thái giao nhận: `RECEIVED_PENDING_INSPECTION`, `INSPECTED`, `DISCREPANCY_PROCESSING`, `CONFIRMED`, `CONFIRMED_WITH_DISPUTE`. |
| `notes` | Text | Không | Ghi chú bổ sung về quá trình tiếp nhận hàng hóa. |
| `confirmed_at` | DateTime | Không | Thời điểm chốt kết quả giao nhận cuối cùng (ở B7.5). |
| `created_at` | DateTime | Có | Thời điểm tạo bản ghi. |

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `updated_at` | DateTime | Có | Thời điểm cập nhật bản ghi gần nhất. |

**8.2.2. Thực thể `AcceptanceRecord` (Bản ghi kết quả nghiệm thu)**

Lưu kết quả kiểm tra và nghiệm thu hàng hóa của Buyer đối với một lần giao nhận (`DeliveryRecord`).

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `acceptance_id` | UUID / String | Có | Khóa chính, mã định danh bản ghi nghiệm thu. |
| `acceptance_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `ACC-2026-00001`). |
| `delivery_id` | UUID / String | Có | Khóa ngoại tham chiếu `DeliveryRecord`. |
| `inspected_by_user_id` | UUID / String | Có | Tài khoản phía Buyer thực hiện ghi nhận nghiệm thu. |
| `inspected_by_name` | String(200) | Có | Họ tên người/đơn vị trực tiếp thực hiện kiểm tra hàng hóa. |
| `inspected_at` | DateTime | Có | Thời điểm thực hiện và ghi nhận kết quả kiểm tra. |
| `acceptance_result` | Enum | Có | Kết luận nghiệm thu: `FULLY_ACCEPTED`, `PARTIALLY_ACCEPTED`, `REJECTED`. |
| `accepted_quantity` | Decimal(15,2) | Có | Số lượng / khối lượng hàng hóa được Buyer chấp nhận (`>= 0`). |
| `rejected_quantity` | Decimal(15,2) | Có | Số lượng / khối lượng hàng hóa không được chấp nhận (`>= 0`). |
| `unit` | String(30) | Có | Đơn vị tính (đồng nhất với `DeliveryRecord.unit`). |
| `rejection_reason` | Text | Không | Lý do từ chối hoặc không chấp nhận một phần/toàn bộ hàng hóa (bắt buộc khi `rejected_quantity > 0`). |
| `inspection_notes` | Text | Không | Ghi chú chi tiết kết quả đối chiếu các tiêu chí kiểm tra. |
| `created_at` | DateTime | Có | Thời điểm tạo bản ghi. |
| `updated_at` | DateTime | Có | Thời điểm cập nhật gần nhất. |

**8.2.3. Thực thể `AcceptanceCriteria` (Tiêu chí kiểm tra nghiệm thu)**

Lưu các tiêu chí kiểm tra hàng hóa theo thỏa thuận trong `TermSheet` hoặc `Contract` của giao dịch.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `criteria_id` | UUID / String | Có | Khóa chính, mã định danh tiêu chí kiểm tra. |
| `transaction_id` | UUID / String | Có | Khóa ngoại tham chiếu `Transaction`. |
| `criteria_category` | Enum | Có | Nhóm tiêu chí: `PRODUCT_IDENTITY`, `QUANTITY`, `PACKAGING`, `APPEARANCE`, `QUALITY`, `STORAGE_CONDITION`, `OTHER`. |
| `criteria_name` | String(200) | Có | Tên tiêu chí kiểm tra (ví dụ: *Độ Brix*, *Tỷ lệ quả dập tối đa*, *Quy cách thùng carton*). |
| `criteria_description` | Text | Không | Mô tả chi tiết phương pháp hoặc nội dung kiểm tra. |
| `expected_value` | String(300) | Có | Giá trị hoặc ngưỡng yêu cầu đã thống nhất trong hợp đồng (ví dụ: `>= 12%`, `<= 3%`, `Thùng 10kg có lót xốp`). |
| `unit` | String(50) | Không | Đơn vị tính của chỉ tiêu (nếu có, ví dụ: `%`, `°Brix`, `°C`, `kg`). |
| `is_mandatory` | Boolean | Có | Tiêu chí bắt buộc (`true`) hay khuyến nghị (`false`). |
| `actual_observed_value` | String(300) | Không | Giá trị/tình trạng thực tế ghi nhận khi kiểm tra (hoặc ghi nhận trong kết quả kiểm tra). |
| `is_passed` | Boolean | Không | Kết quả đánh giá tiêu chí (`true` = Đạt, `false` = Không đạt). |
| `created_at` | DateTime | Có | Thời điểm tạo tiêu chí. |

**8.2.4. Thực thể `DeliveryDiscrepancy` (Sai lệch giao nhận & nghiệm thu)**

Lưu thông tin sai lệch phát hiện trong quá trình nghiệm thu và quá trình phối hợp xử lý giữa Buyer và Supplier.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `discrepancy_id` | UUID / String | Có | Khóa chính, mã định danh bản ghi sai lệch. |
| `discrepancy_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `DSC-2026-00001`). |
| `acceptance_id` | UUID / String | Có | Khóa ngoại tham chiếu `AcceptanceRecord` liên quan. |
| `discrepancy_type` | Enum | Có | Loại sai lệch: `QUANTITY_DISCREPANCY`, `PRODUCT_DISCREPANCY`, `QUALITY_DEFECT`, `PACKAGING_DEFECT`, `DELIVERY_CONDITION_ISSUE`, `OTHER`. |
| `description` | Text | Có | Mô tả chi tiết biểu hiện và nguyên nhân sai lệch. |
| `affected_quantity` | Decimal(15,2) | Không | Số lượng / khối lượng hàng hóa bị ảnh hưởng bởi sai lệch (nếu xác định được). |
| `unit` | String(30) | Không | Đơn vị tính của khối lượng bị ảnh hưởng. |
| `impact_level` | Enum | Có | Mức độ ảnh hưởng: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`. |
| `proposed_resolution_type` | Enum | Không | Phương án xử lý đề xuất: `COMMERCIAL_ADJUSTMENT`, `SUPPLEMENTARY_DELIVERY`, `REPLACEMENT`, `RETURN_GOODS`, `PAYMENT_ADJUSTMENT`, `OTHER_AGREEMENT`. |
| `supplier_response` | Text | Không | Nội dung phản hồi của Supplier đối với sai lệch. |
| `agreed_resolution_type` | Enum | Không | Phương án xử lý được hai bên thống nhất. |
| `resolution_notes` | Text | Không | Chi tiết nội dung phương án xử lý đã thống nhất hoặc ghi chú tranh chấp. |
| `status` | Enum | Có | Trạng thái xử lý: `OPEN`, `UNDER_REVIEW`, `NEGOTIATING`, `RESOLVED`, `CLOSED`, `DISPUTED`. |
| `reported_by_user_id` | UUID / String | Có | Tài khoản phía Buyer ghi nhận sai lệch. |
| `reported_at` | DateTime | Có | Thời điểm ghi nhận sai lệch. |

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `resolved_at` | DateTime | Không | Thời điểm hai bên thống nhất phương án giải quyết (`RESOLVED` / `CLOSED`). |
| `updated_at` | DateTime | Có | Thời điểm cập nhật gần nhất. |

**8.2.5. Thực thể `DeliveryEvidence` (Bằng chứng giao nhận, nghiệm thu & sai lệch)**

Lưu trữ tệp hình ảnh, chứng từ và tài liệu liên quan đến quá trình tiếp nhận, nghiệm thu và xử lý sai lệch.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `evidence_id` | UUID / String | Có | Khóa chính, mã định danh bằng chứng. |
| `delivery_id` | UUID / String | Không | Khóa ngoại tham chiếu `DeliveryRecord` (ít nhất một trong 3 khóa `delivery_id`, `acceptance_id`, `discrepancy_id` phải khác null). |
| `acceptance_id` | UUID / String | Không | Khóa ngoại tham chiếu `AcceptanceRecord` (nếu bằng chứng gắn với kết quả nghiệm thu). |
| `discrepancy_id` | UUID / String | Không | Khóa ngoại tham chiếu `DeliveryDiscrepancy` (nếu bằng chứng minh họa cho một sai lệch cụ thể). |
| `evidence_category` | Enum | Có | Phân loại chứng từ: `RECEIVING_PHOTO`, `DEFECT_PHOTO`, `HANDOVER_MINUTE`, `WEIGHT_SLIP`, `INDEPENDENT_INSPECTION_REPORT`, `OTHER_DOCUMENT`. |
| `file_url` | String(1000) | Có | Đường dẫn lưu trữ tệp tài liệu/hình ảnh. |
| `file_type` | Enum | Có | Định dạng tệp: `IMAGE`, `PDF`, `DOCUMENT`, `VIDEO`. |
| `description` | String(500) | Không | Mô tả nội dung bằng chứng. |
| `uploaded_by_user_id` | UUID / String | Có | Tài khoản người tải lên (Buyer hoặc Supplier). |
| `uploaded_at` | DateTime | Có | Thời điểm tải lên hệ thống. |

## 9. Vòng đời trạng thái

### 9.1. Vòng đời trạng thái Bản ghi giao nhận (`DeliveryRecord.status`)

| Trạng thái | Ý nghĩa | Điều kiện chuyển trạng thái |
|---|---|---|
| `RECEIVED_PENDING_INSPECTION` | Đã tiếp nhận hàng vật lý, đang chờ kiểm tra nghiệm thu | Khởi tạo khi Buyer lưu thông tin tiếp nhận tại B7.1. |
| `INSPECTED` | Đã kiểm tra và chấp nhận toàn bộ | Buyer hoàn tất `AcceptanceRecord` với kết quả `FULLY_ACCEPTED`. |
| `DISCREPANCY_PROCESSING` | Đang xử lý sai lệch nghiệm thu | Buyer hoàn tất `AcceptanceRecord` với kết quả `PARTIALLY_ACCEPTED` hoặc `REJECTED` và phát sinh `DeliveryDiscrepancy`. |
| `CONFIRMED` | Đã xác nhận kết quả giao nhận hoàn tất | Kết quả giao nhận được chốt ở B7.5 mà không còn sai lệch nào ở trạng thái tranh chấp. |
| `CONFIRMED_WITH_DISPUTE` | Đã chốt số liệu giao nhận nhưng còn khoản tranh chấp | Kết quả giao nhận được chốt ở B7.5 để chuyển sang B8 với một phần khối lượng/sai lệch được đánh dấu `DISPUTED`. |

### 9.2. Vòng đời trạng thái Xử lý sai lệch (`DeliveryDiscrepancy.status`)

| Trạng thái | Ý nghĩa | Quyền cập nhật |
|---|---|---|
| `OPEN` | Sai lệch mới được Buyer ghi nhận, chờ Supplier xem xét | Buyer tạo mới. |
| `UNDER_REVIEW` | Supplier đã tiếp nhận và đang xem xét thông tin, bằng chứng | Supplier (hoặc hệ thống tự động chuyển khi Supplier xác nhận đã xem). |
| `NEGOTIATING` | Buyer và Supplier đang trao đổi, thương lượng phương án xử lý | Buyer, Supplier. |
| `RESOLVED` | Hai bên đã thống nhất được phương án xử lý sai lệch | Buyer và Supplier cùng xác nhận phương án thống nhất. |
| `CLOSED` | Việc ghi nhận và xử lý sai lệch tại bước giao nhận đã hoàn tất | Buyer (hoặc hệ thống khi xác nhận kết quả giao nhận ở B7.5). |
| `DISPUTED` | Hai bên chưa thống nhất được phương án xử lý, ghi nhận tranh chấp để Coordinator hỗ trợ hoặc chuyển sang B8 theo dõi riêng | Buyer, Supplier, Coordinator. |

## 10. Quy tắc nghiệp vụ

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B7-01** | Điều kiện tiên quyết để giao nhận | Chỉ được phép thực hiện ghi nhận giao nhận (`DeliveryRecord`) khi chuyến hàng (`ShipmentTracking`) đã được ghi nhận đến địa điểm giao (`ARRIVED` hoặc `DELIVERED_PENDING_ACCEPTANCE`) trong B6. |
| **BR-B7-02** | Liên kết bắt buộc với Giao dịch và Chuyến hàng | Mỗi `DeliveryRecord` phải liên kết xác định với một `Transaction` và một `ShipmentTracking` cụ thể thuộc giao dịch đó. |
| **BR-B7-03** | Hỗ trợ giao nhận nhiều đợt | Một `Transaction` có thể có nhiều lần giao nhận (`DeliveryRecord`) và nhiều bản ghi nghiệm thu (`AcceptanceRecord`) tương ứng với các chuyến hàng khác nhau. |
| **BR-B7-04** | Ràng buộc số lượng thực tế tiếp nhận | Số lượng thực tế được giao (`delivered_quantity`) phải lớn hơn `0`. Nếu khối lượng giao vượt quá số lượng còn lại của giao dịch, hệ thống phải hiển thị cảnh báo rõ ràng để Buyer xác nhận trước khi lưu. |
| **BR-B7-05** | Thẩm quyền ghi nhận nghiệm thu | Buyer là bên duy nhất có trách nhiệm và thẩm quyền ghi nhận kết quả kiểm tra và nghiệm thu hàng hóa (`AcceptanceRecord`). Supplier không được tự ý sửa đổi kết luận nghiệm thu của Buyer. |
| **BR-B7-06** | Căn cứ tiêu chí nghiệm thu | Các tiêu chí nghiệm thu (`AcceptanceCriteria`) phải căn cứ vào các điều khoản đã được hai bên xác nhận trong `TermSheet` hoặc `Contract`; Farmora không tự đặt ra tiêu chuẩn chất lượng áp đặt cho giao dịch. |

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B7-07** | Ràng buộc cân bằng số lượng nghiệm thu | Tổng số lượng được chấp nhận (`accepted_quantity`) và số lượng không được chấp nhận (`rejected_quantity`) không được vượt quá số lượng thực tế tiếp nhận (`delivered_quantity`): `accepted_quantity + rejected_quantity <= delivered_quantity`. Trong trường hợp hoàn tất nghiệm thu toàn bộ chuyến hàng, `accepted_quantity + rejected_quantity = delivered_quantity`. |
| **BR-B7-08** | Bắt buộc nêu lý do khi từ chối hàng | Khi ghi nhận hàng hóa không đạt yêu cầu hoặc bị từ chối (`rejected_quantity > 0`, tức `PARTIALLY_ACCEPTED` hoặc `REJECTED`), Buyer bắt buộc phải cung cấp lý do (`rejection_reason`). |
| **BR-B7-09** | Quyền tiếp cận và phản hồi của Supplier | Supplier có toàn quyền xem kết quả nghiệm thu (`AcceptanceRecord`), các bằng chứng đính kèm (`DeliveryEvidence`) và gửi phản hồi chính thức đối với các sai lệch (`DeliveryDiscrepancy`) do Buyer ghi nhận. |
| **BR-B7-10** | Bắt buộc lưu trữ sai lệch kèm bằng chứng | Mọi sai lệch (`DeliveryDiscrepancy`) khi được báo cáo phải được lưu trữ kèm thông tin phân loại, mức độ ảnh hưởng và bằng chứng minh chứng (`DeliveryEvidence`). |
| **BR-B7-11** | Nguyên tắc đồng thuận khi xử lý sai lệch | Phương án xử lý sai lệch phải do Buyer và Supplier trao đổi và thống nhất; Farmora chỉ ghi nhận quá trình trao đổi và kết quả thỏa thuận, không tự động áp đặt phương án xử lý. |
| **BR-B7-12** | Không tự động phán quyết bồi thường | Kết quả nghiệm thu và bản ghi sai lệch trên hệ thống không tự động xác định trách nhiệm bồi thường pháp lý hoặc tự động khấu trừ/hoàn tiền. |

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B7-13** | Minh bạch hóa các sai lệch chưa giải quyết | Các sai lệch chưa được giải quyết (`OPEN`, `UNDER_REVIEW`, `NEGOTIATING`, `DISPUTED`) phải được thể hiện rõ ràng trong kết quả tổng hợp giao nhận, tuyệt đối không được mặc định gộp vào phần khối lượng đã chấp nhận. |
| **BR-B7-14** | Miễn trừ vai trò giám định của nền tảng | Farmora không trực tiếp kiểm định thực địa và không bảo đảm chất lượng hàng hóa; nếu có kết quả từ đơn vị kiểm định độc lập, tài liệu đó được lưu trữ dưới dạng bằng chứng do các bên cung cấp. |
| **BR-B7-15** | Tách biệt xác nhận giao nhận và hoàn tất thanh toán | Việc xác nhận kết quả giao nhận (`CONFIRMED`) chỉ chốt số liệu thực hiện giao hàng và nghiệm thu, không đồng nghĩa với việc các bên đã hoàn tất nghĩa vụ thanh toán (nghĩa vụ thanh toán và đối soát được thực hiện ở B8). |

## 11. Yêu cầu phi chức năng

| Mã yêu cầu | Nhóm yêu cầu | Mô tả chi tiết |
|---|---|---|
| **NFR-B7-01** | Tính toàn vẹn và bất biến dữ liệu (Auditability) | Mọi bản ghi `AcceptanceRecord`, `DeliveryDiscrepancy` và `DeliveryEvidence` sau khi đã gửi/xác nhận phải lưu vết lịch sử chỉnh sửa (người thực hiện, thời điểm, giá trị cũ/mới) để đảm bảo giá trị làm bằng chứng đối soát ở B8. |
| **NFR-B7-02** | Dung lượng và định dạng bằng chứng | Hệ thống hỗ trợ tải lên nhiều tệp bằng chứng (`JPG`, `PNG`, `WEBP`, `PDF`, `DOCX`, `MP4`) với dung lượng tối đa 20MB/tệp cho ảnh/tài liệu và 50MB/tệp cho video quay tình trạng hàng hóa lúc mở niêm phong/nhận hàng. |
| **NFR-B7-03** | Thông báo thời gian thực (Real-time Notification) | Khi Buyer ghi nhận đã nhận hàng (`B7.1`), công bố kết quả nghiệm thu (`B7.3`) hoặc tạo báo cáo sai lệch (`B7.4`), thông báo phải được gửi tới Supplier trong vòng ≤ 5 giây. |
| **NFR-B7-04** | Khả năng sử dụng trên thiết bị di động (Mobile Usability) | Giao diện tiếp nhận hàng hóa, chụp ảnh bằng chứng trực tiếp từ camera và nhập số lượng nghiệm thu phải tương thích tốt với trình duyệt di động để nhân viên kho của Buyer thao tác ngay tại bãi bốc dỡ. |
| **NFR-B7-05** | Bảo mật quyền truy cập | Chỉ Buyer, Supplier thuộc `Transaction` đó và Coordinator/Admin được phân quyền mới được xem thông tin nghiệm thu, sai lệch và tệp bằng chứng (`DeliveryEvidence`). |

## 12. Tiêu chí nghiệm thu

| Mã AC | Kịch bản kiểm thử | Kết quả mong đợi |
|---|---|---|
| **AC-B7-01** | Buyer ghi nhận tiếp nhận hàng hóa cho chuyến hàng đã `ARRIVED` ở B6 | Hệ thống cho phép nhập thời gian nhận, địa điểm, người nhận, khối lượng thực nhận (`delivered_quantity > 0`), tạo `DeliveryRecord` ở trạng thái `RECEIVED_PENDING_INSPECTION` và thông báo cho Supplier. |
| **AC-B7-02** | Buyer cố gắng tạo `DeliveryRecord` khi chuyến hàng ở B6 vẫn đang `IN_TRANSIT` (chưa đến điểm giao) | Hệ thống từ chối thao tác và hiển thị thông báo yêu cầu chuyến hàng phải được xác nhận đã đến điểm giao (`ARRIVED`) trước khi tiếp nhận. |
| **AC-B7-03** | Buyer ghi nhận nghiệm thu chấp nhận toàn bộ (`FULLY_ACCEPTED`) | Hệ thống ghi nhận `accepted_quantity = delivered_quantity`, `rejected_quantity = 0`, cho phép Buyer xác nhận kết quả giao nhận (`CONFIRMED`) mà không cần qua bước xử lý sai lệch B7.4. |
| **AC-B7-04** | Buyer ghi nhận nghiệm thu chấp nhận một phần (`PARTIALLY_ACCEPTED`) hoặc từ chối (`REJECTED`) nhưng bỏ trống lý do hoặc tổng `accepted_quantity + rejected_quantity > delivered_quantity` | Hệ thống chặn lưu bản ghi và báo lỗi yêu cầu tổng số lượng chấp nhận + từ chối không vượt quá số lượng thực nhận, đồng thời bắt buộc nhập lý do từ chối và bằng chứng. |
| **AC-B7-05** | Buyer tạo báo cáo sai lệch (`DeliveryDiscrepancy`) cho phần hàng không đạt yêu cầu | Hệ thống lưu bản ghi sai lệch ở trạng thái `OPEN`, liên kết với `AcceptanceRecord` và `DeliveryEvidence`, đồng thời gửi thông báo cho Supplier. |

| Mã AC | Kịch bản kiểm thử | Kết quả mong đợi |
|---|---|---|
| **AC-B7-06** | Supplier đăng nhập và thử chỉnh sửa trực tiếp `accepted_quantity` trong `AcceptanceRecord` của Buyer | Hệ thống từ chối quyền chỉnh sửa; Supplier chỉ được phép xem `AcceptanceRecord` và gửi phản hồi trong mục `DeliveryDiscrepancy`. |
| **AC-B7-07** | Buyer và Supplier trao đổi trên `DeliveryDiscrepancy` và thống nhất phương án giảm trừ thanh toán / giao bù | Trạng thái sai lệch chuyển qua `UNDER_REVIEW` → `NEGOTIATING` → `RESOLVED` → `CLOSED`; nội dung thỏa thuận được lưu vào `resolution_notes`. |
| **AC-B7-08** | Hai bên không thống nhất được phương án xử lý cho 500 kg hàng bị lỗi, Buyer đánh dấu `DISPUTED` và xác nhận kết quả giao nhận để chuyển sang B8 | Hệ thống cho phép chốt kết quả giao nhận ở trạng thái `CONFIRMED_WITH_DISPUTE`, chuyển sang B8 với số liệu tách bạch rõ: 9.500 kg đã chấp nhận và 500 kg đang tranh chấp (`DISPUTED`). |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định (Assumptions)

1. Nhân sự tiếp nhận hàng tại kho của Buyer có thiết bị kết nối Internet (điện thoại hoặc máy tính bảng/máy tính) để cập nhật số lượng thực nhận và tải ảnh chụp bằng chứng/phiếu cân lên hệ thống.
2. Các tiêu chí chất lượng và quy cách đóng gói đã được mô tả đủ rõ trong `TermSheet` hoặc `Contract` ở B4 để làm căn cứ đối chiếu tại B7.2.

### 13.2. Ràng buộc (Constraints)

1. Trong phạm vi MVP, Farmora không kết nối tự động với cân điện tử hay phần mềm quản lý kho (WMS) của Buyer; số liệu khối lượng được nhập thủ công kèm ảnh chụp phiếu cân/biên bản làm bằng chứng.
2. Farmora không có thẩm quyền pháp lý hay chuyên môn kiểm định để tự phân xử chất lượng nông sản đạt hay không đạt khi hai bên bất đồng.

### 13.3. Quyết định thiết kế nghiệp vụ đã chốt (Key Business Decisions)

| STT | Vấn đề nghiệp vụ | Quyết định thiết kế trong BRD | Lý do |
|---|---|---|---|
| **1** | Ai có quyền xác nhận kết quả nghiệm thu (`AcceptanceRecord`)? | **Buyer** là bên thực hiện và ghi nhận kết quả nghiệm thu. Supplier có quyền xem, phản hồi và thống nhất cách xử lý sai lệch (`DeliveryDiscrepancy`), nhưng không được tự sửa kết quả nghiệm thu do Buyer ghi nhận. | Buyer là bên tiếp nhận hàng hóa và chịu trách nhiệm kiểm tra hàng trước khi nhận vào kho. |
| **2** | Có bắt buộc phải giải quyết xong toàn bộ sai lệch (`RESOLVED`/`CLOSED`) mới được chuyển sang bước đối soát B8 không? | **Không bắt buộc chặn cứng.** Cho phép chuyển sang B8 ngay cả khi vẫn còn sai lệch chưa thống nhất (`DISPUTED`), với điều kiện phần khối lượng đã chấp nhận và phần khối lượng còn tranh chấp phải được tách bạch rõ ràng. | Trong thực tế thương mại nông sản, hai bên có thể đối soát và thanh toán trước cho phần khối lượng đạt chuẩn (ví dụ 9.500 kg) trong khi tiếp tục giải quyết riêng phần hàng lỗi (500 kg), tránh làm đình trệ toàn bộ dòng tiền giao dịch. |
| **3** | Có cần quản lý đơn vị kiểm định chất lượng độc lập như một tác nhân (Actor) trên hệ thống không? | **Không bắt buộc trong MVP.** Nếu hai bên thuê đơn vị giám định độc lập, kết quả/chứng thư giám định được tải lên Farmora dưới dạng bằng chứng (`DeliveryEvidence`). | Giữ kiến trúc MVP tinh gọn, không phát sinh luồng quản lý tài khoản cho bên thứ ba ngoài nền tảng. |
