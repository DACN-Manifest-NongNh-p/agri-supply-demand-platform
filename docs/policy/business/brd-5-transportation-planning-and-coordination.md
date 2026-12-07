---
# Generated from farmora_docs/analysis/5. analysis_transportation_planning_and_coordination.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-5-transportation-planning-and-coordination
title: "Quy trình B5. Lập kế hoạch và điều phối vận chuyển"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-20
status: "Draft – chờ review"
---

# Quy trình B5. Lập kế hoạch và điều phối vận chuyển

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B5 – Lập kế hoạch và điều phối vận chuyển (Transportation Planning & Coordination)** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Cách Farmora tiếp nhận và hiển thị các điều khoản vận chuyển đã được thống nhất trong `TermSheet` / `Contract` tại B4 để làm cơ sở lập kế hoạch.
- Quy trình bên chịu trách nhiệm tổ chức vận chuyển (Supplier hoặc Buyer) khởi tạo một hoặc nhiều kế hoạch vận chuyển (`TransportationPlan`), chia sẻ để bên đối ứng xem xét, yêu cầu điều chỉnh hoặc xác nhận.
- Chức năng quản trị nội bộ và tra cứu danh bạ các đơn vị vận tải (**Logistics Partner Directory**) nhằm hỗ trợ người dùng chủ động tìm kiếm thông tin liên hệ đối tác vận tải khi cần.
- Các ràng buộc kiểm tra tự động, vòng đời trạng thái và tiêu chí nghiệm thu của phân hệ.

### 1.2. Bối cảnh

Sau khi hoàn tất B4, giao dịch (`Transaction`) và hợp đồng (`Contract`) đã ở trạng thái `ACTIVE`, trong đó các điều khoản thương mại và vận chuyển (trách nhiệm tổ chức vận chuyển, trách nhiệm chi phí, phương thức vận chuyển, địa điểm lấy/giao hàng, điều kiện bảo quản và đóng gói) đã được hai bên xác nhận và khóa.

Ở bước **B5 – Lập kế hoạch và điều phối vận chuyển**, Buyer và Supplier cần cụ thể hóa các điều khoản trên thành kế hoạch triển khai thực tế: vận chuyển bao nhiêu hàng trong từng chuyến, lấy hàng và giao hàng vào thời điểm nào, yêu cầu phương tiện và bảo quản ra sao.

Farmora đóng vai trò nền tảng ghi nhận kế hoạch phối hợp giữa Buyer và Supplier, đồng thời cung cấp **Logistics Partner Directory** (danh bạ đơn vị vận tải do Coordinator/Admin thu thập và quản lý) để hai bên tra cứu thông tin liên hệ. Việc lựa chọn đơn vị vận tải, thương lượng cước phí, đặt xe (booking), phân công tài xế và tổ chức vận chuyển thực tế diễn ra trực tiếp giữa các bên **bên ngoài nền tảng**.

### 1.3. Nguyên tắc

| Nguyên tắc | Nội dung |
|---|---|
| Kế thừa điều khoản hợp đồng | Kế hoạch vận chuyển bắt buộc bám sát các điều khoản đã thống nhất trong `TermSheet` / `Contract` (`ACTIVE`); không mở lại quá trình thương lượng điều khoản thương mại tại B5 |
| Tách biệt trách nhiệm tổ chức và chi phí | Bên chịu trách nhiệm tổ chức vận chuyển (`Transport Responsibility`) và bên chịu chi phí vận chuyển (`Transport Cost Responsibility`) được xác định độc lập theo hợp đồng, không nhất thiết là cùng một bên |
| Hỗ trợ vận chuyển nhiều chuyến | Một giao dịch có thể được chia thành một hoặc nhiều kế hoạch/đợt vận chuyển (`TransportationPlan`), miễn là tổng số lượng dự kiến vận chuyển không vượt số lượng giao dịch đã chốt |
| Danh bạ vận tải là nguồn tham khảo độc lập | **Logistics Partner Directory** chỉ cung cấp thông tin tham khảo và đầu mối liên hệ; `LogisticsPartner` không có tài khoản trên hệ thống và không có liên kết bắt buộc từ `TransportationPlan` tới `LogisticsPartner` |
| Không làm trung gian đặt xe hay vận tải | Farmora không phải là đơn vị vận tải, sàn gọi xe hay bên môi giới booking; hệ thống không báo giá cước, không đặt chỗ, không điều phối xe/tài xế, không theo dõi GPS thời gian thực và không thanh toán phí vận tải |
| Đồng thuận hai bên trên kế hoạch | Kế hoạch vận chuyển do bên chịu trách nhiệm lập phải được bên còn lại xem xét và xác nhận trên hệ thống (`CONFIRMED`) trước khi dùng làm căn cứ phối hợp giao nhận |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B5-01 | Chuyển hóa điều khoản vận chuyển trong hợp đồng thành kế hoạch triển khai cụ thể | 100% kế hoạch vận chuyển gắn với giao dịch có `Contract` hiệu lực và kế thừa đúng địa điểm, phương thức, trách nhiệm vận chuyển từ hợp đồng |
| BO-B5-02 | Bảo đảm sự đồng thuận giữa Buyer và Supplier trước khi giao hàng | 100% kế hoạch vận chuyển hoàn tất đều đi qua bước bên đối ứng xác nhận (`CONFIRMED`) trên hệ thống |
| BO-B5-03 | Kiểm soát số lượng vận chuyển nhất quán với giao dịch | Tổng `planned_quantity` của các kế hoạch vận chuyển còn hiệu lực trong cùng một `Transaction` không bao giờ vượt quá `Transaction.quantity` |
| BO-B5-04 | Hỗ trợ người dùng tiếp cận nhanh thông tin đơn vị vận tải phù hợp | Buyer và Supplier tra cứu, lọc được danh sách `LogisticsPartner` đang `PUBLISHED` theo khu vực, phương thức, loại xe, tải trọng, nhóm hàng và khả năng kiểm soát nhiệt độ |
| BO-B5-05 | Giữ rõ ranh giới trách nhiệm của nền tảng | Không phát sinh luồng đặt dịch vụ, báo giá hay tài khoản của đơn vị vận tải trên hệ thống; thông báo giới hạn trách nhiệm của Farmora được hiển thị rõ trên danh bạ |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B5.1 | Tiếp nhận và xác định phương án vận chuyển (Transportation Arrangement Review) | Hệ thống trích xuất và hiển thị các điều khoản vận chuyển đã chốt trong `TermSheet` / `Contract`, xác định rõ bên chịu trách nhiệm tổ chức vận chuyển, bên chịu chi phí và các điều kiện cần tuân thủ |
| B5.2 | Lập kế hoạch vận chuyển (Transportation Planning) | Bên chịu trách nhiệm tổ chức vận chuyển (Supplier hoặc Buyer) khởi tạo một hoặc nhiều `TransportationPlan` (số lượng dự kiến, địa điểm, thời gian lấy/giao dự kiến, phương thức, yêu cầu phương tiện, đóng gói, ghi chú) |
| B5.3 | Quản lý và tra cứu danh bạ đơn vị vận tải (Logistics Partner Directory) | Coordinator/Admin thu thập, tạo, cập nhật và công bố hồ sơ `LogisticsPartner` cùng năng lực dịch vụ (`LogisticsServiceCapability`); Buyer và Supplier tìm kiếm, lọc và xem thông tin liên hệ để chủ động liên hệ bên ngoài |
| B5.4 | Xác nhận và cập nhật kế hoạch vận chuyển (Transportation Plan Confirmation & Update) | Chia sẻ kế hoạch cho bên còn lại xem xét, xác nhận (`CONFIRMED`) hoặc yêu cầu điều chỉnh (`REVISION_REQUESTED`); cập nhật kế hoạch khi có thay đổi trong quá trình chuẩn bị |

### 3.2. Phạm vi MVP

| Nhóm chức năng | Phạm vi triển khai trong MVP |
|---|---|
| Xem điều khoản vận chuyển | Lấy và hiển thị thông tin vận chuyển từ `TermSheet` / `Contract` đã xác nhận (`ACTIVE`) |
| Tạo kế hoạch vận chuyển | Supplier hoặc Buyer chịu trách nhiệm tổ chức vận chuyển tạo một hoặc nhiều `TransportationPlan` cho giao dịch |
| Chia sẻ & Xác nhận kế hoạch | Bên lập kế hoạch gửi (`PENDING_CONFIRMATION`); bên còn lại xem xét, xác nhận (`CONFIRMED`) hoặc yêu cầu điều chỉnh (`REVISION_REQUESTED`) |
| Cập nhật kế hoạch | Cho phép cập nhật thông tin thời gian, số lượng, yêu cầu phương tiện, ghi chú và lưu lịch sử trạng thái |
| Quản lý danh bạ vận tải | Coordinator/Admin tạo, cập nhật, công bố (`PUBLISHED`), tạm ẩn (`INACTIVE`) hoặc lưu trữ (`ARCHIVED`) hồ sơ `LogisticsPartner` và năng lực dịch vụ |
| Tra cứu & Liên hệ đơn vị vận tải | Buyer/Supplier tìm kiếm, lọc theo các tiêu chí năng lực và xem thông tin liên hệ để tự liên hệ bên ngoài nền tảng |

### 3.3. Ngoài phạm vi

- Đăng ký tài khoản hoặc cổng thao tác dành cho `LogisticsPartner` trên Farmora.
- Đăng tải biểu giá cước, gửi/nhận yêu cầu báo giá (freight RFQ) hoặc thương lượng giá vận tải.
- Đặt lịch, đặt xe (booking), ký hợp đồng vận tải hoặc bắt buộc gắn `LogisticsPartner` vào `TransportationPlan`.
- Phân công tài xế, biển số xe và điều phối chuyến xe chi tiết.
- Theo dõi định vị GPS hoặc hành trình phương tiện theo thời gian thực.
- Xử lý thanh toán cước vận tải, khiếu nại hoặc tranh chấp dịch vụ với đơn vị vận tải.
- Đánh giá, chấm điểm, xếp hạng hoặc bảo chứng chất lượng dịch vụ của `LogisticsPartner`.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B5 |
|---|---|---|
| **Supplier** (Nhà cung cấp) | Người dùng | Xem điều khoản vận chuyển của giao dịch; lập, cập nhật và gửi `TransportationPlan` khi là bên chịu trách nhiệm tổ chức vận chuyển; hoặc xem xét, yêu cầu điều chỉnh và xác nhận kế hoạch khi Buyer là bên lập; tra cứu danh bạ đơn vị vận tải khi cần |
| **Buyer** (Người mua) | Người dùng | Xem điều khoản vận chuyển của giao dịch; lập, cập nhật và gửi `TransportationPlan` khi là bên chịu trách nhiệm tổ chức vận chuyển; hoặc xem xét, yêu cầu điều chỉnh và xác nhận kế hoạch khi Supplier là bên lập; tra cứu danh bạ đơn vị vận tải khi cần |
| **Coordinator** (Điều phối viên) | Người dùng nội bộ | Thu thập thông tin đơn vị vận tải từ các nguồn hợp lệ bên ngoài; khởi tạo, kiểm tra, công bố, cập nhật và quản lý trạng thái hồ sơ trong **Logistics Partner Directory** |
| **Admin** (Quản trị viên) | Người dùng nội bộ | Quản lý tài khoản, phân quyền và cấu hình hệ thống; có thể được cấp quyền quản lý hồ sơ trong **Logistics Partner Directory** khi cần |
| **Logistics Partner** (Đơn vị vận tải) | Tác nhân bên ngoài | Đơn vị cung cấp dịch vụ vận tải ngoài thực tế; **không** có tài khoản và **không** trực tiếp tương tác với hệ thống Farmora |

| Tác nhân | Loại | Vai trò và trách nhiệm trong B5 |
|---|---|---|
| **Farmora System** | Hệ thống | Trích xuất điều khoản vận chuyển từ hợp đồng; kiểm tra ràng buộc dữ liệu và giới hạn số lượng của `TransportationPlan`; quản lý trạng thái xác nhận kế hoạch giữa hai bên; cung cấp công cụ quản trị và tìm kiếm/lọc **Logistics Partner Directory** |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Transportation Plan | Kế hoạch tổ chức vận chuyển cho toàn bộ hoặc một phần số lượng hàng hóa của một `Transaction` từ địa điểm lấy hàng đến địa điểm giao hàng |
| `transportation_plan_id` / `plan_code` | Định danh và mã kế hoạch vận chuyển trên Farmora |
| Transport Responsibility (`responsible_party`) | Bên chịu trách nhiệm đứng ra tổ chức việc vận chuyển (`SUPPLIER`, `BUYER`, hoặc `THIRD_PARTY` do một trong hai bên thuê theo thỏa thuận) |
| Transport Cost Responsibility | Bên chịu chi phí vận chuyển theo điều khoản hợp đồng (`SUPPLIER`, `BUYER`, hoặc `SHARED` – chia sẻ chi phí) |
| Planned Quantity (`planned_quantity`) | Số lượng nông sản dự kiến vận chuyển trong một `TransportationPlan` |
| Remaining Unplanned Quantity | Số lượng còn lại của `Transaction` chưa được đưa vào các `TransportationPlan` đang còn hiệu lực |
| Logistics Partner Directory | Danh bạ thông tin tham khảo về các đơn vị vận tải bên ngoài do Coordinator/Admin của Farmora thu thập và quản trị nội bộ |
| Logistics Partner | Hồ sơ một doanh nghiệp/đơn vị vận tải trong danh bạ (thông tin chung, liên hệ, nguồn thu thập, thời điểm kiểm tra gần nhất) |
| Logistics Service Capability | Bản ghi mô tả năng lực dịch vụ của một `LogisticsPartner` (phương thức vận tải, loại phương tiện, khoảng tải trọng, nhóm hàng hóa, khu vực phục vụ, khả năng kiểm soát nhiệt độ) |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

**Lưu ý:** **B5.3 – Logistics Partner Directory** là chức năng hỗ trợ tùy chọn và độc lập. Người dùng có thể tra cứu bất kỳ lúc nào hoặc bỏ qua bước tra cứu để tự thu xếp phương tiện vận chuyển.

### 6.2. Liên kết với các quy trình khác

### 6.3. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| **Tiền điều kiện** | 1. Giao dịch (`Transaction`) đã được xác nhận và hợp đồng (`Contract`) tương ứng đã đạt trạng thái `ACTIVE` tại B4.<br/>2. Các điều khoản vận chuyển (`transportation`), đóng gói (`packaging`) và bảo quản (`storage`) đã được thống nhất trong `TermSheet` / `Contract`.<br/>3. Đối với chức năng tra cứu danh bạ (B5.3): Coordinator/Admin đã tạo và công bố (`PUBLISHED`) các hồ sơ `LogisticsPartner`. |
| **Hậu điều kiện (thành công)** | 1. Một hoặc nhiều `TransportationPlan` của giao dịch được lập hợp lệ và được cả hai bên thống nhất ở trạng thái `CONFIRMED`.<br/>2. Thông tin kế hoạch vận chuyển được lưu trữ trên Farmora để hai bên tham chiếu khi phối hợp giao nhận thực tế tại B6. |
| **Hậu điều kiện (không thành / hủy)** | Nếu giao dịch hoặc hợp đồng bị hủy/chấm dứt, các `TransportationPlan` liên quan chuyển sang trạng thái `CANCELLED`. |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B5-xx` là yêu cầu chức năng; `B5-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.6). Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B5.1 – Tiếp nhận và xác định phương án vận chuyển (Transportation Arrangement Review)

**Mục tiêu:** Trích xuất và hiển thị rõ ràng phương án vận chuyển đã được Buyer và Supplier thống nhất trong `TermSheet` / `Contract` để làm cơ sở lập kế hoạch vận chuyển mà không mở lại thương lượng điều khoản thương mại.

**Tác nhân:** Buyer, Supplier, Farmora System.

**Thông tin điều khoản vận chuyển được tiếp nhận từ B4**

| Thông tin | Thuộc tính / Nội dung | Tập giá trị / Mô tả |
|---|---|---|
| Transport Responsibility | Bên chịu trách nhiệm tổ chức vận chuyển | `SUPPLIER` (Supplier tự vận chuyển hoặc thuê xe) · `BUYER` (Buyer tự bố trí xe đến nhận hoặc thuê xe) · `THIRD_PARTY` (Hai bên thống nhất thuê đơn vị vận tải bên ngoài; cần chỉ rõ bên đại diện lập kế hoạch trên hệ thống – *xem A-02*) |
| Transport Cost Responsibility | Bên chịu chi phí vận chuyển | `SUPPLIER` · `BUYER` · `SHARED` (chia sẻ theo tỷ lệ/thỏa thuận trong hợp đồng). Độc lập với bên tổ chức vận chuyển |
| Transport Method | Phương thức vận chuyển | Đường bộ (`ROAD`), đường thủy (`WATERWAY`) hoặc phương thức khác theo hợp đồng |
| Pickup Location | Địa điểm lấy hàng | Địa điểm bàn giao của Supplier đã thống nhất |
| Delivery Location | Địa điểm giao hàng | Địa điểm nhận hàng của Buyer đã thống nhất |
| Transport Conditions | Điều kiện vận chuyển & bảo quản | Yêu cầu bảo quản lạnh, kiểm soát nhiệt độ/độ ẩm, quy cách đóng gói và phương tiện từ `TermSheet.additional_terms` và `SupplyLot` |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer / Supplier | Truy cập chi tiết giao dịch đã có `Contract` ở trạng thái `ACTIVE` và mở mục Kế hoạch vận chuyển |
| 2 | System | Truy xuất dữ liệu từ `Transaction`, `Contract`, `TermSheetVersion` (`CONFIRMED`) và `SupplyLot` |
| 3 | System | Hiển thị tóm tắt phương án vận chuyển đã khóa: bên tổ chức vận chuyển, bên chịu chi phí, phương thức vận chuyển, địa điểm lấy/giao hàng, khung thời gian giao nhận theo hợp đồng, điều kiện đóng gói/bảo quản, tổng số lượng giao dịch và số lượng còn lại chưa lập kế hoạch |
| 4 | System | Xác định quyền tạo kế hoạch vận chuyển cho bên chịu trách nhiệm tổ chức vận chuyển |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B5-01 | Hệ thống tự động trích xuất và hiển thị các điều khoản vận chuyển đã thống nhất từ `TermSheet` / `Contract` (`ACTIVE`) của giao dịch (chế độ chỉ đọc) | Must |
| FR-B5-02 | Hệ thống phân biệt và hiển thị độc lập hai thông tin: bên chịu trách nhiệm tổ chức vận chuyển (`Transport Responsibility`) và bên chịu chi phí vận chuyển (`Transport Cost Responsibility`) | Must |
| FR-B5-03 | Hệ thống tính toán và hiển thị tổng số lượng giao dịch, tổng số lượng đã lập kế hoạch còn hiệu lực và số lượng còn lại chưa lập kế hoạch của `Transaction` | Must |

**Đầu ra:** Phương án vận chuyển và bên chịu trách nhiệm tổ chức vận chuyển được xác định rõ ràng làm đầu vào cho B5.2.

### 7.2. B5.2 – Lập kế hoạch vận chuyển (Transportation Planning)

**Mục tiêu:** Cho phép bên chịu trách nhiệm tổ chức vận chuyển ghi nhận một hoặc nhiều kế hoạch vận chuyển cho giao dịch dựa trên điều khoản hợp đồng và thông tin thực tế của lô hàng.

**Tác nhân:** Supplier hoặc Buyer (bên chịu trách nhiệm tổ chức vận chuyển), Farmora System.

**Thông tin khai báo trên Kế hoạch vận chuyển (`TransportationPlan`)**

| Trường thông tin | Mô tả | Bắt buộc | Nguồn mặc định |
|---|---|---|---|
| `transaction_id` | Giao dịch liên quan | Có | Hệ thống gán |
| `supply_lot_id` | Lô hàng cần vận chuyển | Có | Kế thừa từ `Transaction` (chỉ đọc) |
| `responsible_party` | Bên chịu trách nhiệm tổ chức vận chuyển | Có | Kế thừa từ điều khoản vận chuyển trong hợp đồng |
| `planned_quantity` | Số lượng hàng hóa dự kiến vận chuyển trong chuyến/kế hoạch này | Có | Mặc định bằng số lượng còn lại của giao dịch (người dùng sửa được để chia nhiều chuyến) |
| `quantity_unit` | Đơn vị tính số lượng | Có | Kế thừa từ `Transaction` (chỉ đọc) |
| `pickup_location` | Địa điểm lấy hàng | Có | Điền sẵn từ hợp đồng / `SupplyLot` |
| `delivery_location` | Địa điểm giao hàng | Có | Điền sẵn từ hợp đồng / `Transaction` |
| `planned_pickup_time` | Thời gian dự kiến lấy hàng | Có | Người dùng nhập |
| `planned_delivery_time` | Thời gian dự kiến giao hàng | Có | Người dùng nhập |
| `transport_method` | Phương thức vận chuyển | Có | Điền sẵn từ hợp đồng |
| `vehicle_requirements` | Yêu cầu về phương tiện, tải trọng hoặc khả năng bảo quản | Không *(Khuyến nghị có)* | Điền sẵn từ `TermSheet.additional_terms.transportation` |
| `packaging_requirements` | Yêu cầu đóng gói và bảo quản hàng hóa | Không *(Khuyến nghị có)* | Điền sẵn từ `TermSheet.additional_terms.packaging` & `storage` |
| `additional_notes` | Các thông tin hoặc lưu ý bổ sung | Không | Người dùng nhập |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Bên tổ chức vận chuyển | Chọn tạo Kế hoạch vận chuyển mới từ giao dịch đã có `Contract` ở trạng thái `ACTIVE` |
| 2 | System | Kiểm tra quyền lập kế hoạch (B5-VAL01, B5-VAL02) và số lượng còn lại của giao dịch; tự động điền sẵn địa điểm lấy/giao, phương thức vận chuyển, yêu cầu phương tiện, đóng gói từ hợp đồng và `SupplyLot` |
| 3 | Bên tổ chức vận chuyển | Nhập `planned_quantity`, `planned_pickup_time`, `planned_delivery_time`, rà soát/bổ sung yêu cầu phương tiện, đóng gói và ghi chú |
| 4 | Bên tổ chức vận chuyển | Chọn **Lưu nháp** (`DRAFT`) hoặc chuyển sang gửi xác nhận cho bên còn lại (B5.4) |
| 5 | System | Kiểm tra ràng buộc dữ liệu B5-VAL03 → B5-VAL08; tạo bản ghi `TransportationPlan` với mã định danh duy nhất và lưu vào hệ thống |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B5.2-A1 | Giao dịch có khối lượng lớn cần chia thành nhiều đợt/chuyến xe | Người dùng tạo nhiều `TransportationPlan` cho cùng một `Transaction`; mỗi kế hoạch ghi nhận `planned_quantity` của chuyến đó sao cho tổng không vượt `Transaction.quantity` |
| B5.2-A2 | Cần thay đổi vượt ra ngoài điều khoản đã thống nhất trong hợp đồng (ví dụ đổi địa điểm giao sang tỉnh khác làm phát sinh chi phí hoặc vượt khung thời gian hợp đồng) | Người dùng phải thực hiện điều chỉnh hợp đồng qua phụ lục (`ContractAmendment` ở B4) trước khi lập/cập nhật kế hoạch vận chuyển |
| B5.2-E1 | `planned_quantity` lớn hơn số lượng còn lại chưa lập kế hoạch của giao dịch, hoặc `planned_delivery_time` trước `planned_pickup_time` | Hệ thống không lưu hoàn tất, chỉ rõ trường lỗi để người dùng điều chỉnh |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B5-04 | Hệ thống chỉ cho phép lập `TransportationPlan` khi giao dịch đã có `Contract` ở trạng thái `ACTIVE` | Must |
| FR-B5-05 | Hệ thống tự động điền sẵn thông tin lô hàng, đơn vị tính, trách nhiệm vận chuyển, địa điểm lấy/giao, phương thức vận chuyển, yêu cầu phương tiện và đóng gói từ `Transaction` và `Contract` khi khởi tạo kế hoạch | Must |
| FR-B5-06 | Hệ thống cho phép tạo một hoặc nhiều `TransportationPlan` cho cùng một `Transaction` để hỗ trợ vận chuyển nhiều chuyến | Must |
| FR-B5-07 | Hệ thống kiểm tra tổng `planned_quantity` của tất cả `TransportationPlan` khác trạng thái `CANCELLED` thuộc cùng `Transaction` không vượt quá `Transaction.quantity` | Must |
| FR-B5-08 | Hệ thống cho phép bên lập kế hoạch lưu nháp (`DRAFT`) hoặc hủy kế hoạch nháp trước khi gửi xác nhận | Should |
| FR-B5-09 | Hệ thống không bắt buộc người dùng phải chọn hoặc gắn một `LogisticsPartner` từ danh bạ vào `TransportationPlan` | Must |

**Đầu ra:** Một hoặc nhiều bản ghi `TransportationPlan` gắn với `Transaction`.

### 7.3. B5.3 – Quản lý và tra cứu đơn vị vận tải (Logistics Partner Directory)

**Mục tiêu:** Duy trì danh bạ thông tin tham khảo các đơn vị vận tải bên ngoài do Coordinator/Admin quản trị để Buyer và Supplier chủ động tra cứu, lọc và lấy thông tin liên hệ khi cần thuê dịch vụ vận chuyển.

**Tác nhân:** Coordinator, Admin, Buyer, Supplier, Farmora System.

**7.3.1. Quản lý thông tin đơn vị vận tải (dành cho Coordinator / Admin)**

**Cấu trúc thông tin hồ sơ đơn vị vận tải**

| Nhóm thông tin | Trường / Nội dung chi tiết | Bắt buộc khi công bố (`PUBLISHED`) |
|---|---|---|
| General Information | Tên doanh nghiệp (`business_name`), mã số ĐKDN (`business_registration_number` – nếu có), địa chỉ (`business_address`), mô tả dịch vụ (`description`) | Tên, địa chỉ: Có |
| Contact Information | Người liên hệ (`contact_name` – nếu có), số điện thoại (`contact_phone`), email (`contact_email`), website (`website`) | Ít nhất số điện thoại hoặc email: Có |
| Service Regions | Các tỉnh/thành phố hoặc khu vực đơn vị cung cấp dịch vụ (`service_regions`) | Có |
| Transport Methods | Phương thức vận tải: đường bộ, đường thủy… (`transport_method`) | Có |
| Vehicle Types | Các loại phương tiện: xe tải thường, xe tải lạnh, container lạnh… (`vehicle_types`) | Có |
| Vehicle Capacity | Khoảng tải trọng hoặc sức chứa phương tiện (`vehicle_capacity_range`) | Không *(Khuyến nghị có)* |
| Cargo Categories | Nhóm hàng hóa phục vụ: rau củ, trái cây, nông sản tươi, hàng khô… (`cargo_categories`) | Có |
| Temperature Control | Khả năng kiểm soát nhiệt độ (`temperature_controlled`: Có / Không) | Có |
| Information Source & Verification | Nguồn thu thập thông tin (`information_source`), thời điểm kiểm tra/cập nhật gần nhất (`last_verified_at`) | Có |

**Luồng chính – Quản trị danh bạ**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Coordinator / Admin | Thu thập thông tin đơn vị vận tải từ website chính thức, hồ sơ doanh nghiệp hoặc nguồn thông tin hợp lệ bên ngoài |
| 2 | Coordinator / Admin | Vào chức năng quản trị **Logistics Partner Directory**, chọn tạo hồ sơ `LogisticsPartner` mới |
| 3 | Coordinator / Admin | Nhập thông tin chung, thông tin liên hệ, nguồn thông tin và khai báo một hoặc nhiều dòng năng lực dịch vụ (`LogisticsServiceCapability`); lưu nháp (`DRAFT`) |
| 4 | Coordinator / Admin | Kiểm tra tính đầy đủ của hồ sơ và chọn **Công bố lên danh bạ** (`PUBLISHED`) |
| 5 | System | Kiểm tra B5-VAL11 → B5-VAL14; cập nhật `status` = `PUBLISHED`, ghi `last_verified_at`, `created_by`/`updated_by` và hiển thị hồ sơ trên danh bạ tra cứu |
| 6 | Coordinator / Admin | Khi thông tin thay đổi hoặc đơn vị ngừng hoạt động: cập nhật lại hồ sơ, hoặc chuyển trạng thái sang `INACTIVE` (tạm ẩn) / `ARCHIVED` (lưu trữ) |

**7.3.2. Tra cứu đơn vị vận tải (dành cho Buyer và Supplier)**

**Luồng chính – Tra cứu và liên hệ**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer / Supplier | Truy cập **Logistics Partner Directory** (từ menu chung hoặc từ màn hình lập kế hoạch vận chuyển B5.2) |
| 2 | Buyer / Supplier | Tìm kiếm theo từ khóa tên đơn vị hoặc kết hợp các bộ lọc: khu vực phục vụ (`service_regions`), phương thức vận tải (`transport_method`), loại phương tiện (`vehicle_types`), nhóm hàng hóa (`cargo_categories`), khả năng kiểm soát nhiệt độ (`temperature_controlled`), khoảng tải trọng (`vehicle_capacity_range`) |
| 3 | System | Truy vấn và trả về danh sách các `LogisticsPartner` đang ở trạng thái `PUBLISHED` thỏa mãn điều kiện lọc |
| 4 | Buyer / Supplier | Mở xem chi tiết hồ sơ đơn vị vận tải: thông tin doanh nghiệp, năng lực dịch vụ, nguồn thông tin, thời điểm cập nhật gần nhất (`last_verified_at`) và thông tin liên hệ |
| 5 | System | Hiển thị rõ thông báo **Giới hạn trách nhiệm của Farmora** trên màn hình danh bạ và chi tiết hồ sơ |
| 6 | Buyer / Supplier | Sử dụng số điện thoại / email / website để chủ động liên hệ, xác minh năng lực, thương lượng giá và đặt dịch vụ trực tiếp bên ngoài nền tảng |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B5-10 | Hệ thống cho phép Coordinator và Admin được phân quyền tạo, xem, cập nhật hồ sơ `LogisticsPartner` và các dòng năng lực dịch vụ `LogisticsServiceCapability` | Must |
| FR-B5-11 | Hệ thống quản lý vòng đời trạng thái hồ sơ `LogisticsPartner` gồm `DRAFT`, `PUBLISHED`, `INACTIVE`, `ARCHIVED`; chỉ hồ sơ `PUBLISHED` mới hiển thị cho Buyer và Supplier | Must |
| FR-B5-12 | Hệ thống bắt buộc ghi nhận nguồn thu thập thông tin (`information_source`) và thời điểm kiểm tra gần nhất (`last_verified_at`) khi công bố hồ sơ lên danh bạ | Must |
| FR-B5-13 | Hệ thống cho phép Buyer và Supplier tìm kiếm và lọc `LogisticsPartner` (`PUBLISHED`) theo: tên đơn vị, khu vực cung cấp dịch vụ, phương thức vận tải, loại phương tiện, nhóm hàng hóa, khả năng kiểm soát nhiệt độ và khoảng tải trọng | Must |
| FR-B5-14 | Khi xem chi tiết `LogisticsPartner`, hệ thống hiển thị đầy đủ thông tin liên hệ, năng lực dịch vụ, nguồn thông tin, `last_verified_at` kèm tuyên bố giới hạn trách nhiệm của Farmora (chỉ cung cấp thông tin tham khảo, không bảo chứng năng lực hay tình trạng sẵn có của xe) | Must |

**Đầu ra:** Hồ sơ `LogisticsPartner` (`PUBLISHED`) trên danh bạ · Buyer/Supplier tra cứu được thông tin liên hệ đối tác vận tải phù hợp.

### 7.4. B5.4 – Xác nhận và cập nhật kế hoạch vận chuyển (Transportation Plan Confirmation & Update)

**Mục tiêu:** Đảm bảo Buyer và Supplier cùng xem xét và thống nhất về thông tin kế hoạch vận chuyển trước khi triển khai thực tế, đồng thời kiểm soát việc cập nhật kế hoạch khi có thay đổi phát sinh.

**Tác nhân:** Supplier, Buyer, Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Bên lập kế hoạch | Sau khi hoàn thiện thông tin `TransportationPlan` (ở trạng thái `DRAFT` hoặc `REVISION_REQUESTED`), chọn **Gửi xác nhận** |
| 2 | System | Kiểm tra B5-VAL03 → B5-VAL08; chuyển `TransportationPlan.status` sang `PENDING_CONFIRMATION` và gửi thông báo cho bên còn lại |
| 3 | Bên đối ứng | Mở xem chi tiết `TransportationPlan`: số lượng dự kiến, thời gian lấy/giao hàng, địa điểm lấy/giao hàng, phương thức vận chuyển, yêu cầu phương tiện, đóng gói/bảo quản và ghi chú; đối chiếu với điều khoản hợp đồng |
| 4 | Bên đối ứng | Lựa chọn một trong hai hành động: **Xác nhận kế hoạch** (`CONFIRMED`) hoặc **Yêu cầu điều chỉnh** (`REVISION_REQUESTED`) |
| 5a | System | **Nếu chọn Xác nhận:** cập nhật `TransportationPlan.status` = `CONFIRMED`, ghi nhận người xác nhận và thời điểm xác nhận; thông báo cho bên lập kế hoạch |
| 5b | System | **Nếu chọn Yêu cầu điều chỉnh:** bắt buộc nhập lý do/nội dung cần điều chỉnh (B5-VAL10); cập nhật `TransportationPlan.status` = `REVISION_REQUESTED` và thông báo cho bên lập kế hoạch cập nhật lại |
| 6 | Bên lập kế hoạch | Khi ở `REVISION_REQUESTED`: chỉnh sửa thông tin kế hoạch theo phản hồi và gửi lại (quay về bước 1) |

**Cập nhật kế hoạch sau khi đã xác nhận**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B5.4-A1 | Trong quá trình chuẩn bị, phát sinh thay đổi về thời gian lấy/giao, số lượng chuyến hoặc thông tin phương tiện/ghi chú (nhưng vẫn nằm trong phạm vi điều khoản hợp đồng) | Bên tổ chức vận chuyển cập nhật `TransportationPlan`; hệ thống chuyển trạng thái kế hoạch về `PENDING_CONFIRMATION` để bên còn lại xác nhận lại và gửi thông báo cho bên còn lại *(giả định – xem A-05)* |
| B5.4-A2 | Hủy một chuyến/kế hoạch vận chuyển để lập kế hoạch khác | Bên tổ chức vận chuyển chuyển `TransportationPlan` sang `CANCELLED` kèm lý do; phần `planned_quantity` của kế hoạch bị hủy được giải phóng về số lượng chưa lập kế hoạch của `Transaction` và thông báo cho bên còn lại |
| B5.4-E1 | Bên đối ứng yêu cầu điều chỉnh kế hoạch nhưng không nhập lý do | Hệ thống từ chối thao tác và yêu cầu nhập nội dung cần điều chỉnh |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B5-15 | Khi bên lập kế hoạch gửi kế hoạch, hệ thống chuyển `TransportationPlan` sang `PENDING_CONFIRMATION` và thông báo cho bên đối ứng của giao dịch | Must |
| FR-B5-16 | Hệ thống chỉ cho phép bên đối ứng của giao dịch (Buyer nếu Supplier lập, hoặc Supplier nếu Buyer lập) thực hiện xác nhận (`CONFIRMED`) hoặc yêu cầu điều chỉnh (`REVISION_REQUESTED`) trên `TransportationPlan` đang ở `PENDING_CONFIRMATION` | Must |
| FR-B5-17 | Khi bên đối ứng yêu cầu điều chỉnh, hệ thống bắt buộc nhập nội dung/lý do yêu cầu điều chỉnh, chuyển trạng thái kế hoạch sang `REVISION_REQUESTED` và thông báo cho bên lập kế hoạch | Must |
| FR-B5-18 | Khi bên đối ứng xác nhận, hệ thống chuyển `TransportationPlan` sang `CONFIRMED`, lưu người xác nhận, thời điểm xác nhận và thông báo cho hai bên | Must |
| FR-B5-19 | Khi bên tổ chức vận chuyển cập nhật các thông tin cốt lõi của một `TransportationPlan` đã `CONFIRMED` (số lượng, thời gian lấy/giao, địa điểm, phương thức), hệ thống yêu cầu bên đối ứng xác nhận lại (`PENDING_CONFIRMATION`) và gửi thông báo | Must |
| FR-B5-20 | Hệ thống cho phép hủy (`CANCELLED`) một `TransportationPlan` chưa thực hiện giao nhận, giải phóng `planned_quantity` đó để có thể lập kế hoạch thay thế và thông báo cho bên còn lại | Should |

**Đầu ra:** `TransportationPlan` ở trạng thái `CONFIRMED` được cả hai bên thống nhất và lưu trữ trên Farmora.

### 7.5. Yêu cầu xuyên suốt B5

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B5-21 | Chỉ Buyer và Supplier là chủ thể của `Transaction` (và Coordinator khi hỗ trợ) mới được xem và thao tác trên các `TransportationPlan` của giao dịch đó | Must |
| FR-B5-22 | Mọi thao tác tạo, gửi, yêu cầu điều chỉnh, xác nhận, cập nhật và hủy `TransportationPlan`, cũng như tạo/sửa/công bố `LogisticsPartner` đều phải ghi nhận người thực hiện và thời điểm | Must |
| FR-B5-23 | Nếu `Transaction` hoặc `Contract` chuyển sang `CANCELLED` / `TERMINATED`, hệ thống tự động chuyển các `TransportationPlan` chưa hoàn tất của giao dịch đó sang `CANCELLED` | Must |

### 7.6. Ràng buộc kiểm tra của hệ thống

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B5-VAL01 | Giao dịch và hợp đồng hợp lệ | `Transaction` và `Contract` liên kết phải đang ở trạng thái `ACTIVE` | B5.1, B5.2, B5.4 |
| B5-VAL02 | Quyền lập và sửa kế hoạch | Người tạo/chỉnh sửa `TransportationPlan` phải là bên chịu trách nhiệm tổ chức vận chuyển theo hợp đồng (hoặc Buyer/Supplier của giao dịch khi `responsible_party` = `THIRD_PARTY` – *xem A-02*) | B5.2, B5.4 |
| B5-VAL03 | Tính đầy đủ của kế hoạch | Khi gửi xác nhận, phải có đầy đủ: `transaction_id`, `responsible_party`, `planned_quantity`, `pickup_location`, `delivery_location`, `planned_pickup_time`, `planned_delivery_time`, `transport_method` | B5.2, B5.4 |
| B5-VAL04 | Số lượng dự kiến hợp lệ | `planned_quantity` > 0 | B5.2, B5.4 |
| B5-VAL05 | Giới hạn tổng số lượng vận chuyển | Tổng `planned_quantity` của mọi `TransportationPlan` có `status` ≠ `CANCELLED` thuộc cùng `Transaction` phải ≤ `Transaction.quantity` | B5.2, B5.4 |
| B5-VAL06 | Thứ tự thời gian lấy và giao hàng | `planned_pickup_time` < `planned_delivery_time` | B5.2, B5.4 |
| B5-VAL07 | Phù hợp với thời hạn hợp đồng / lô hàng | `planned_pickup_time` và `planned_delivery_time` phải nằm trong phạm vi hiệu lực của `Contract` / khung giao hàng đã thống nhất *(cảnh báo hoặc chặn – xem Q-02)* | B5.2, B5.4 |
| B5-VAL08 | Nhất quán điều khoản hợp đồng | `pickup_location`, `delivery_location` và `transport_method` phải phù hợp với điều khoản đã khóa trong `TermSheet` / `Contract` | B5.2, B5.4 |
| B5-VAL09 | Quyền xác nhận kế hoạch | Người thực hiện xác nhận hoặc yêu cầu điều chỉnh một `TransportationPlan` đang `PENDING_CONFIRMATION` phải là **bên đối ứng** trong `Transaction` (không phải người vừa gửi kế hoạch đó) | B5.4 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B5-VAL10 | Lý do yêu cầu điều chỉnh | Khi chuyển `TransportationPlan` sang `REVISION_REQUESTED`, bắt buộc phải nhập lý do / nội dung yêu cầu điều chỉnh | B5.4 |
| B5-VAL11 | Quyền quản trị danh bạ | Chỉ `Coordinator` hoặc `Admin` được cấp quyền mới được tạo, sửa, đổi trạng thái `LogisticsPartner` và `LogisticsServiceCapability` | B5.3 |
| B5-VAL12 | Điều kiện công bố Logistics Partner | Để chuyển `LogisticsPartner` sang `PUBLISHED`, bắt buộc có: `business_name`, `business_address`, ít nhất một thông tin liên hệ (`contact_phone` hoặc `contact_email`), `information_source`, `last_verified_at` và ít nhất một bản ghi `LogisticsServiceCapability` | B5.3 |
| B5-VAL13 | Định dạng thông tin liên hệ | `contact_email`, `contact_phone`, `website` (nếu có) của `LogisticsPartner` phải đúng định dạng chuẩn | B5.3 |
| B5-VAL14 | Tính đầy đủ của năng lực dịch vụ | Mỗi bản ghi `LogisticsServiceCapability` phải có `transport_method`, ít nhất một `vehicle_types`, một `cargo_categories`, một `service_regions` và cờ `temperature_controlled` | B5.3 |

## 8. Dữ liệu nghiệp vụ

### 8.1. Danh sách đối tượng

| Entity | Vai trò trong B5 |
|---|---|
| **TransportationPlan** | Lưu trữ một kế hoạch/đợt vận chuyển của một `Transaction`, từ lúc soạn thảo đến khi được hai bên xác nhận |
| **LogisticsPartner** | Lưu thông tin cơ bản, liên hệ, nguồn thu thập và trạng thái hiển thị của một đơn vị vận tải trong danh bạ tham khảo |
| **LogisticsServiceCapability** | Lưu thông tin năng lực dịch vụ (phương thức, loại xe, tải trọng, nhóm hàng, khu vực phục vụ, kiểm soát nhiệt độ) của một `LogisticsPartner` |

### 8.2. Quan hệ dữ liệu

**Lưu ý thiết kế quan trọng:**
- Một `Transaction` có thể có một hoặc nhiều `TransportationPlan` (1:N) để phục vụ trường hợp chia nhiều chuyến vận chuyển.
- **Không** tạo khóa ngoại bắt buộc từ `TransportationPlan` sang `LogisticsPartner`. Nhóm thực thể `LogisticsPartner` / `LogisticsServiceCapability` là danh bạ tra cứu độc lập do Coordinator/Admin quản trị; Buyer và Supplier tự liên hệ đơn vị vận tải bên ngoài mà không cần hệ thống ghi nhận booking trên `TransportationPlan`.

### 8.3. TransportationPlan

| Field | Data Type | Description |
|---|---|---|
| `transportation_plan_id` | UUID | Định danh kế hoạch vận chuyển (khóa chính) |
| `plan_code` | VARCHAR | Mã kế hoạch vận chuyển nội bộ duy nhất *(đề xuất để dễ tra cứu)* |
| `transaction_id` | UUID | Giao dịch liên quan (`Transaction`) |
| `supply_lot_id` | UUID | Lô hàng cần vận chuyển (kế thừa từ `Transaction`) *(bổ sung theo mục 2 – B5.2)* |
| `responsible_party` | ENUM | Bên chịu trách nhiệm tổ chức vận chuyển: `SUPPLIER` / `BUYER` / `THIRD_PARTY` |
| `cost_responsible_party` | ENUM | Bên chịu chi phí vận chuyển kế thừa từ hợp đồng: `SUPPLIER` / `BUYER` / `SHARED` *(đề xuất để hiển thị đầy đủ B5.1)* |
| `planned_quantity` | DECIMAL | Số lượng hàng hóa dự kiến vận chuyển trong kế hoạch này *(bổ sung theo mục 2 – B5.2)* |
| `quantity_unit` | VARCHAR | Đơn vị tính số lượng (kế thừa từ `Transaction`) |
| `transport_method` | ENUM | Phương thức vận tải (`ROAD`, `WATERWAY`, `OTHER`) |
| `pickup_location` | TEXT | Địa điểm lấy hàng |
| `delivery_location` | TEXT | Địa điểm giao hàng |
| `planned_pickup_time` | TIMESTAMP | Thời gian lấy hàng dự kiến |
| `planned_delivery_time` | TIMESTAMP | Thời gian giao hàng dự kiến |
| `vehicle_requirements` | TEXT | Yêu cầu về phương tiện, tải trọng hoặc khả năng bảo quản |
| `packaging_requirements` | TEXT | Yêu cầu đóng gói và bảo quản hàng hóa |
| `additional_notes` | TEXT | Ghi chú bổ sung |
| `revision_comment` | TEXT | Nội dung/lý do yêu cầu điều chỉnh gần nhất từ bên đối ứng *(bổ sung cho luồng B5.4)* |

| Field | Data Type | Description |
|---|---|---|
| `status` | ENUM | Trạng thái kế hoạch (mục 9.1) |
| `created_by` | UUID | Người tạo kế hoạch |
| `confirmed_by` | UUID | Người dùng phía bên đối ứng xác nhận kế hoạch *(bổ sung cho B5.4)* |
| `confirmed_at` | TIMESTAMP | Thời điểm xác nhận kế hoạch *(bổ sung cho B5.4)* |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.4. LogisticsPartner

| Field | Data Type | Description |
|---|---|---|
| `partner_id` | UUID | Định danh đơn vị vận tải (khóa chính) |
| `partner_code` | VARCHAR | Mã đơn vị vận tải nội bộ duy nhất *(đề xuất)* |
| `business_name` | VARCHAR | Tên doanh nghiệp / đơn vị vận tải |
| `business_registration_number` | VARCHAR | Mã số đăng ký doanh nghiệp (nếu có) |
| `business_address` | TEXT | Địa chỉ doanh nghiệp |
| `description` | TEXT | Mô tả tổng quan dịch vụ |
| `contact_name` | VARCHAR | Tên người liên hệ (nếu có) |
| `contact_phone` | VARCHAR | Số điện thoại liên hệ |
| `contact_email` | VARCHAR | Email liên hệ |
| `website` | VARCHAR | Website chính thức |
| `information_source` | TEXT | Nguồn thu thập thông tin |
| `last_verified_at` | TIMESTAMP | Thời điểm Coordinator kiểm tra thông tin gần nhất |
| `status` | ENUM | Trạng thái hiển thị trên danh bạ (mục 9.2) |
| `created_by` | UUID | Coordinator / Admin tạo hồ sơ |
| `updated_by` | UUID | Coordinator / Admin cập nhật hồ sơ gần nhất |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.5. LogisticsServiceCapability

Lưu thông tin về năng lực dịch vụ được khai báo trong hồ sơ đơn vị vận tải. Một `LogisticsPartner` có thể có một hoặc nhiều dòng năng lực theo từng phương thức vận tải.

| Field | Data Type | Description |
|---|---|---|
| `capability_id` | UUID | Định danh thông tin năng lực dịch vụ (khóa chính) |
| `partner_id` | UUID | Đơn vị vận tải sở hữu thông tin (`LogisticsPartner`) |
| `transport_method` | ENUM | Phương thức vận tải (`ROAD`, `WATERWAY`, `RAIL`, `AIR`, `MULTIMODAL`) |
| `vehicle_types` | MULTI-VALUE / JSON | Các loại phương tiện (ví dụ: `STANDARD_TRUCK`, `REFRIGERATED_TRUCK`, `REFRIGERATED_CONTAINER`, `BARGE`…) |
| `vehicle_capacity_range` | VARCHAR | Khoảng tải trọng hoặc sức chứa phương tiện (ví dụ: `1.5 – 15 tấn`) |
| `cargo_categories` | MULTI-VALUE / JSON | Nhóm hàng hóa phục vụ (ví dụ: `FRESH_FRUIT`, `VEGETABLES`, `TUBERS`, `DRY_AGRI_PRODUCTS`…) |
| `service_regions` | MULTI-VALUE / JSON | Danh sách tỉnh/thành phố hoặc khu vực cung cấp dịch vụ |
| `temperature_controlled` | BOOLEAN | Có hỗ trợ kiểm soát nhiệt độ (xe lạnh/container lạnh) hay không |
| `service_description` | TEXT | Mô tả chi tiết khả năng cung cấp dịch vụ |

Trong ERD khái niệm (ký hiệu Chen), `{Vehicle_types}`, `{Cargo_categories}` và `{Service_regions}` được biểu diễn là **thuộc tính đa trị (multivalued)**; khi triển khai cơ sở dữ liệu quan hệ ở mức logic/vật lý, chúng được chuẩn hóa thành các bảng con liên kết hoặc cột mảng/JSON có đánh chỉ mục để phục vụ bộ lọc tìm kiếm.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái TransportationPlan (`status`)

| Trạng thái | Ý nghĩa | Tính vào tổng số lượng đã lập kế hoạch? | Bên lập kế hoạch sửa được? | Bên đối ứng xác nhận? |
|---|---|---|---|---|
| `DRAFT` | Đang lập kế hoạch (lưu nháp), chưa chia sẻ cho bên còn lại | **Có** *(để giữ hạn mức khi đang soạn)* | **Có** | Không |
| `PENDING_CONFIRMATION` | Đã gửi, đang chờ bên còn lại xem xét và xác nhận | **Có** | Không (chờ phản hồi) | **Có** |
| `REVISION_REQUESTED` | Bên còn lại yêu cầu điều chỉnh kèm lý do | **Có** | **Có** | Không |
| `CONFIRMED` | Đã được cả hai bên thống nhất; dùng làm căn cứ phối hợp giao nhận | **Có** | Cập nhật sẽ chuyển về `PENDING_CONFIRMATION` | Không |
| `CANCELLED` | Kế hoạch bị hủy; giải phóng `planned_quantity` | **Không** | Không | Không |

### 9.2. Trạng thái LogisticsPartner (`status`)

| Trạng thái | Ý nghĩa | Buyer / Supplier tra cứu thấy? | Coordinator / Admin sửa được? |
|---|---|---|---|
| `DRAFT` | Hồ sơ đang được Coordinator/Admin chuẩn bị | Không | **Có** |
| `PUBLISHED` | Hồ sơ đang công khai trên danh bạ **Logistics Partner Directory** | **Có** | **Có** |
| `INACTIVE` | Hồ sơ tạm thời không hiển thị hoặc thông tin chưa còn phù hợp | Không | **Có** |
| `ARCHIVED` | Hồ sơ đã đóng và lưu trữ lịch sử | Không | Không |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B5-01` → `BR-B5-12` tương ứng 1–1 với `BR-01` → `BR-12` trong tài liệu nguồn; `BR-B5-13` → `BR-B5-15` là các quy tắc chi tiết hóa từ mục 2.2 và 2.4 của tài liệu nguồn.

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B5-01 | BR-01 | Kế hoạch vận chuyển chỉ được lập sau khi giao dịch đã được xác nhận và hợp đồng (`Contract`) đã có hiệu lực (`ACTIVE`) với đầy đủ điều khoản liên quan | FR-B5-01, FR-B5-04 |
| BR-B5-02 | BR-02 | Bên chịu trách nhiệm tổ chức vận chuyển (`responsible_party`) và bên chịu chi phí vận chuyển được xác định theo `TermSheet` hoặc `Contract`, không nhất thiết là cùng một bên | FR-B5-01, FR-B5-02 |
| BR-B5-03 | BR-03 | Bên tổ chức vận chuyển có thể tự bố trí phương tiện vận chuyển hoặc thuê đơn vị vận tải bên ngoài | FR-B5-05, FR-B5-09 |
| BR-B5-04 | BR-04 | Buyer và Supplier có thể tự tìm hoặc sử dụng đơn vị vận tải bên ngoài mà không bắt buộc phải tra cứu **Logistics Partner Directory** | FR-B5-09 |
| BR-B5-05 | BR-05 | **Logistics Partner Directory** chỉ cung cấp thông tin tham khảo và thông tin liên hệ; không hỗ trợ báo giá, thương lượng hay đặt dịch vụ (booking) | FR-B5-13, FR-B5-14 |
| BR-B5-06 | BR-06 | `LogisticsPartner` không có tài khoản người dùng và không trực tiếp thao tác hay xác nhận kế hoạch trên Farmora | FR-B5-10, FR-B5-16 |
| BR-B5-07 | BR-07 | Coordinator (và Admin được phân quyền) chịu trách nhiệm thu thập, kiểm tra và quản lý thông tin **Logistics Partner Directory** | FR-B5-10, FR-B5-11, FR-B5-12 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B5-08 | BR-08 | Farmora không bảo đảm tính chính xác tuyệt đối, năng lực thực tế, chất lượng dịch vụ hoặc tình trạng sẵn có phương tiện của các đơn vị trong danh bạ; Buyer và Supplier tự chịu trách nhiệm xác minh và thỏa thuận khi thuê dịch vụ | FR-B5-14 |
| BR-B5-09 | BR-09 | Kế hoạch vận chuyển phải tuân thủ các điều kiện vận chuyển, địa điểm và bảo quản đã thống nhất trong hợp đồng | FR-B5-05, B5-VAL08 |
| BR-B5-10 | BR-10 | Việc xác nhận hoặc thay đổi kế hoạch vận chuyển không thay thế hợp đồng và không được tự ý làm thay đổi các điều khoản thương mại hoặc vận chuyển đã khóa trong hợp đồng | FR-B5-05, FR-B5-19 |
| BR-B5-11 | BR-11 | Không bắt buộc phải có `LogisticsPartner` được chọn hoặc được ghi nhận trên Farmora để hoàn thành và xác nhận `TransportationPlan` | FR-B5-09 |
| BR-B5-12 | BR-12 | Farmora chỉ ghi nhận kế hoạch và trạng thái xác nhận do Buyer/Supplier cung cấp; không xác nhận xe đã được đặt và không theo dõi hành trình vận chuyển thực tế | FR-B5-18 |
| BR-B5-13 | Mục 2.2 | Một giao dịch có thể được vận chuyển bằng nhiều chuyến (`TransportationPlan`), nhưng tổng `planned_quantity` của các kế hoạch còn hiệu lực không được vượt quá tổng số lượng của giao dịch (`Transaction.quantity`) | FR-B5-03, FR-B5-06, FR-B5-07 |
| BR-B5-14 | Mục 2.4 | Mọi `TransportationPlan` do bên tổ chức vận chuyển lập hoặc cập nhật lại đều phải được bên còn lại của giao dịch xác nhận (`CONFIRMED`) | FR-B5-15 → FR-B5-19 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B5-15 | Mục 2.2 | Nếu phát sinh thay đổi làm ảnh hưởng đến các điều khoản đã thống nhất trong hợp đồng, hai bên phải thực hiện phụ lục điều chỉnh hợp đồng (`ContractAmendment` ở B4) trước khi cập nhật kế hoạch vận chuyển | B5.2-A2 |

### 10.2. Xử lý tình huống ngoại lệ

| Tình huống | Cách xử lý | Tham chiếu |
|---|---|---|
| Giao dịch chưa có `Contract` ở trạng thái `ACTIVE` | Hệ thống chặn tạo `TransportationPlan` và yêu cầu hoàn tất B4 trước | FR-B5-04, B5-VAL01 |
| Tổng số lượng dự kiến của các kế hoạch vượt số lượng giao dịch | Hệ thống từ chối lưu/gửi kế hoạch, hiển thị rõ số lượng còn lại có thể lập kế hoạch | B5.2-E1, FR-B5-07, B5-VAL05 |
| Bên đối ứng không đồng ý với thời gian lấy/giao hoặc phương án phương tiện | Bên đối ứng chọn `REVISION_REQUESTED` kèm lý do; bên lập kế hoạch điều chỉnh và gửi lại | FR-B5-17 |
| Thay đổi lịch trình hoặc số lượng sau khi kế hoạch đã `CONFIRMED` | Bên tổ chức vận chuyển cập nhật kế hoạch; trạng thái chuyển về `PENDING_CONFIRMATION` để bên còn lại xác nhận lại | B5.4-A1, FR-B5-19 |
| Thay đổi vượt phạm vi điều khoản hợp đồng đã ký | Chuyển sang lập `ContractAmendment` tại B4 trước khi cập nhật kế hoạch | B5.2-A2, BR-B5-15 |
| Không tìm thấy đơn vị vận tải phù hợp trong danh bạ | Người dùng tự liên hệ đơn vị vận tải ngoài danh bạ hoặc tự bố trí phương tiện và vẫn lập, xác nhận `TransportationPlan` bình thường | BR-B5-04, BR-B5-11 |
| Thông tin đơn vị vận tải trong danh bạ hết hiệu lực hoặc ngừng hoạt động | Coordinator chuyển hồ sơ `LogisticsPartner` sang `INACTIVE` hoặc `ARCHIVED` để gỡ khỏi kết quả tra cứu | FR-B5-11 |

### 10.3. Điều kiện hoàn tất B5

B5 hoàn tất đối với một chuyến/đợt vận chuyển (hoặc toàn bộ giao dịch) khi **đồng thời** đáp ứng:

1. Phương án và trách nhiệm vận chuyển đã được tiếp nhận từ `Contract` (`ACTIVE`).
2. Ít nhất một `TransportationPlan` đã được bên chịu trách nhiệm tổ chức vận chuyển khởi tạo hợp lệ (thỏa `B5-VAL01` → `B5-VAL08`).
3. Bên đối ứng đã xem xét và xác nhận kế hoạch, đưa `TransportationPlan.status` sang `CONFIRMED`.

Sau khi có `TransportationPlan` ở trạng thái `CONFIRMED`, hai bên sử dụng kế hoạch này để phối hợp giao nhận và nghiệm thu ở bước tiếp theo (**B6 – Delivery & Inspection**).

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B5-01 | Phân quyền | Chỉ Buyer và Supplier của `Transaction` mới xem và thao tác được trên `TransportationPlan` của giao dịch đó; chỉ Coordinator và Admin được cấp quyền mới tạo/sửa/đổi trạng thái `LogisticsPartner` |
| NFR-B5-02 | Toàn vẹn dữ liệu | Kiểm tra tổng `planned_quantity` của các `TransportationPlan` thuộc cùng `Transaction` phải an toàn đồng thời, không cho phép tạo vượt `Transaction.quantity` |
| NFR-B5-03 | Kiểm toán (Auditability) | Lưu đầy đủ người tạo, người cập nhật, người xác nhận và thời điểm cho cả `TransportationPlan` và `LogisticsPartner` |
| NFR-B5-04 | Hiệu năng tra cứu | Tìm kiếm và lọc **Logistics Partner Directory** kết hợp nhiều tiêu chí (khu vực, phương thức, loại xe, nhóm hàng, nhiệt độ) phản hồi nhanh (mục tiêu ≤ 2 giây) |
| NFR-B5-05 | Minh bạch pháp lý | Màn hình danh bạ và màn hình chi tiết `LogisticsPartner` luôn hiển thị rõ thông báo giới hạn trách nhiệm của Farmora (BR-B5-05, BR-B5-08) |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B5.1 & B5.2 – Tiếp nhận điều khoản và lập kế hoạch vận chuyển

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B5-01 | FR-B5-01, FR-B5-02, FR-B5-03 | **Given** `Transaction` TX-01 (10 tấn) đã có `Contract` ở trạng thái `ACTIVE`, quy định Supplier tổ chức vận chuyển và Buyer chịu chi phí · **When** Buyer hoặc Supplier mở mục Kế hoạch vận chuyển · **Then** hệ thống hiển thị đúng trách nhiệm tổ chức = `SUPPLIER`, trách nhiệm chi phí = `BUYER`, địa điểm lấy/giao, phương thức vận chuyển và số lượng còn lại chưa lập kế hoạch = 10 tấn |
| AC-B5-02 | FR-B5-04 | **Given** `Transaction` TX-02 có `Contract` đang ở `PARTIALLY_SIGNED` (chưa `ACTIVE`) · **When** người dùng chọn tạo `TransportationPlan` · **Then** hệ thống chặn thao tác và thông báo hợp đồng chưa có hiệu lực (B5-VAL01) |
| AC-B5-03 | FR-B5-05, FR-B5-08, FR-B5-09 | **Given** Supplier là bên tổ chức vận chuyển của TX-01 · **When** Supplier tạo `TransportationPlan` 6 tấn với đầy đủ địa điểm, thời gian lấy/giao hợp lệ mà không chọn đơn vị vận tải nào từ danh bạ và bấm Lưu nháp · **Then** hệ thống tạo thành công `TransportationPlan` ở trạng thái `DRAFT` |
| AC-B5-04 | FR-B5-06, FR-B5-07 | **Given** TX-01 (10 tấn) đã có Plan 1 với `planned_quantity` = 6 tấn (`CONFIRMED`) · **When** Supplier tạo thêm Plan 2 với `planned_quantity` = 4 tấn · **Then** hệ thống cho phép lưu hợp lệ; nếu nhập Plan 2 = 5 tấn (tổng 11 tấn > 10 tấn) thì hệ thống từ chối và báo lỗi vượt số lượng giao dịch còn lại (B5-VAL05) |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B5-05 | B5-VAL06 | **Given** biểu mẫu lập kế hoạch vận chuyển · **When** người dùng nhập `planned_delivery_time` sớm hơn hoặc bằng `planned_pickup_time` · **Then** hệ thống từ chối lưu và báo lỗi thời gian không hợp lệ |

### 12.2. B5.3 – Quản lý và tra cứu Logistics Partner Directory

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B5-06 | FR-B5-10, FR-B5-11, FR-B5-12 | **Given** Coordinator tạo hồ sơ `LogisticsPartner` với đủ tên, địa chỉ, số điện thoại, nguồn thông tin, `last_verified_at` và 1 dòng `LogisticsServiceCapability` · **When** Coordinator chọn Công bố · **Then** hồ sơ chuyển sang `PUBLISHED` và xuất hiện trên danh bạ tra cứu của Buyer/Supplier |
| AC-B5-07 | B5-VAL12 | **Given** hồ sơ `LogisticsPartner` ở `DRAFT` nhưng chưa khai báo `information_source` hoặc chưa có `LogisticsServiceCapability` nào · **When** Coordinator chọn Công bố · **Then** hệ thống chặn công bố và chỉ rõ thông tin còn thiếu |
| AC-B5-08 | FR-B5-11, FR-B5-13 | **Given** danh bạ có Partner A (`PUBLISHED`, đường bộ, xe tải lạnh, khu vực Đồng Tháp & TP.HCM, `temperature_controlled` = `true`), Partner B (`PUBLISHED`, xe tải thường, `temperature_controlled` = `false`) và Partner C (`INACTIVE`) · **When** Supplier lọc theo khu vực = Đồng Tháp và kiểm soát nhiệt độ = Có · **Then** kết quả chỉ hiển thị Partner A |
| AC-B5-09 | FR-B5-14 | **Given** Buyer mở xem chi tiết Partner A trên danh bạ · **When** màn hình chi tiết hiển thị · **Then** người dùng thấy đầy đủ thông tin liên hệ, năng lực dịch vụ, nguồn thông tin, thời điểm kiểm tra gần nhất và thông báo giới hạn trách nhiệm của Farmora |

### 12.3. B5.4 – Xác nhận và cập nhật kế hoạch vận chuyển

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B5-10 | FR-B5-15, FR-B5-16 | **Given** Supplier đã lập xong `TransportationPlan` ở trạng thái `DRAFT` · **When** Supplier bấm Gửi xác nhận · **Then** kế hoạch chuyển sang `PENDING_CONFIRMATION`, Buyer nhận được thông báo và chỉ Buyer mới thấy nút Xác nhận / Yêu cầu điều chỉnh |
| AC-B5-11 | FR-B5-17 | **Given** `TransportationPlan` đang ở `PENDING_CONFIRMATION` · **When** Buyer chọn Yêu cầu điều chỉnh và nhập lý do "Đề nghị lùi giờ giao hàng sang 08:00 sáng hôm sau" · **Then** kế hoạch chuyển sang `REVISION_REQUESTED`, lưu lại lý do và gửi thông báo cho Supplier; nếu Buyer để trống lý do thì hệ thống từ chối (B5-VAL10) |
| AC-B5-12 | FR-B5-18 | **Given** `TransportationPlan` đang ở `PENDING_CONFIRMATION` · **When** Buyer bấm Xác nhận kế hoạch · **Then** kế hoạch chuyển sang `CONFIRMED`, ghi nhận `confirmed_by`, `confirmed_at` và thông báo cho Supplier |
| AC-B5-13 | FR-B5-19 | **Given** `TransportationPlan` đã ở trạng thái `CONFIRMED` · **When** Supplier cập nhật lại `planned_pickup_time` hoặc `planned_quantity` · **Then** kế hoạch chuyển về `PENDING_CONFIRMATION` và hệ thống thông báo cho Buyer vào xác nhận lại |
| AC-B5-14 | FR-B5-20 | **Given** TX-01 (10 tấn) có Plan 1 (6 tấn, `CONFIRMED`) · **When** Supplier hủy Plan 1 (`CANCELLED`) kèm lý do · **Then** số lượng còn lại chưa lập kế hoạch của TX-01 khôi phục về 10 tấn và Buyer nhận được thông báo |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Mã quy trình trong bộ BRD được giữ là **B5** (nối tiếp ngay sau `B4 – Quản lý điều khoản giao dịch và hợp đồng`), tương ứng với bước *B7 – Lập kế hoạch và điều phối vận chuyển* trên slide quy trình tổng thể |
| A-02 | Khi hợp đồng quy định `responsible_party` = `THIRD_PARTY` (hai bên thống nhất thuê đơn vị vận tải bên ngoài), điều khoản vận chuyển trong `TermSheet` / `Contract` sẽ chỉ định rõ bên nào (Supplier hoặc Buyer) là đầu mối đứng ra lập `TransportationPlan` trên hệ thống; nếu không chỉ định riêng thì mặc định cả Supplier hoặc Buyer của giao dịch đều có thể khởi tạo kế hoạch để bên kia xác nhận |
| A-03 | Bảng `TransportationPlan` được bổ sung các trường `supply_lot_id`, `planned_quantity`, `quantity_unit`, `cost_responsible_party`, `revision_comment`, `confirmed_by`, `confirmed_at` để đáp ứng đầy đủ các yêu cầu nghiệp vụ nêu tại mục 2.1, 2.2 và 2.4 của tài liệu nguồn |
| A-04 | Giữa `TransportationPlan` và `LogisticsPartner` **không** có khóa ngoại bắt buộc (theo đúng khuyến nghị thiết kế ở cuối tài liệu nguồn) để giữ mô hình dữ liệu gọn và tách biệt rõ danh bạ tham khảo với kế hoạch vận chuyển |
| A-05 | Khi một `TransportationPlan` đã `CONFIRMED` bị chỉnh sửa các thông tin cốt lõi (số lượng, thời gian lấy/giao, địa điểm, phương thức vận chuyển), trạng thái sẽ tự động quay về `PENDING_CONFIRMATION` để bên đối ứng xác nhận lại |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | B5 phụ thuộc vào việc giao dịch đã hoàn tất B4 với `Contract` ở trạng thái `ACTIVE` |
| C-02 | Farmora không phải là nền tảng đặt xe/vận tải; mọi hoạt động liên hệ, báo giá, đặt dịch vụ và điều hành phương tiện với `LogisticsPartner` diễn ra bên ngoài hệ thống |
| C-03 | `LogisticsPartner` không có tài khoản đăng nhập trên Farmora trong phạm vi MVP |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Trong trường hợp `responsible_party` = `THIRD_PARTY`, có cần thêm một trường chỉ định tường minh `planner_role` (`SUPPLIER` / `BUYER`) ngay trong `TermSheet.additional_terms.transportation` ở B4 để hệ thống phân quyền chính xác ai là người tạo kế hoạch và ai là người xác nhận không? | B5-VAL02, B5-VAL09 |
| Q-02 | Khi `planned_delivery_time` của `TransportationPlan` nằm ngoài khung thời gian giao hàng đã cam kết trong `Transaction` / `Contract`, hệ thống sẽ **chặn cứng** (bắt buộc lập `ContractAmendment` ở B4 trước) hay **cảnh báo** và vẫn cho phép nếu bên đối ứng bấm `CONFIRMED`? | B5-VAL07, BR-B5-10, BR-B5-15 |
| Q-03 | Có cho phép người lập kế hoạch ghi chú tên đơn vị vận tải bên ngoài (dạng văn bản tự do, không liên kết khóa ngoại) vào `TransportationPlan` để hai bên tiện phối hợp khi giao nhận không? | Mục 8.3 (`additional_notes` hoặc trường `carrier_note`) |
| Q-04 | Chu kỳ Coordinator phải kiểm tra và cập nhật lại thông tin `LogisticsPartner` (`last_verified_at`) là bao lâu? Hồ sơ quá hạn kiểm tra có tự động chuyển sang `INACTIVE` hoặc hiển thị nhãn cảnh báo không? | B5.3, FR-B5-12 |
| Q-05 | Danh mục chuẩn cho các trường đa trị trong `LogisticsServiceCapability` (`vehicle_types`, `cargo_categories`, `service_regions`) sẽ dùng chung bảng danh mục `lookup_value` / `crop_type` của hệ thống hay tách danh mục riêng cho vận tải? | Mục 8.5, FR-B5-13 |
