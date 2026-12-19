---
# Generated from farmora_docs/analysis/6. analysis_transportation_tracking_and_incident_management.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-6-transportation-tracking-and-incident-management
title: "Quy trình B6. Theo dõi vận chuyển và xử lý sự cố"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-21
status: "Draft – chờ review"
---

# Quy trình B6. Theo dõi vận chuyển và xử lý sự cố

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B6 – Theo dõi vận chuyển và xử lý sự cố (Transportation Tracking & Incident Management)** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Cách Farmora khởi tạo phiên theo dõi vận chuyển (`ShipmentTracking`) cho từng chuyến hàng dựa trên kế hoạch vận chuyển (`TransportationPlan`) đã được xác nhận ở B5.
- Quy trình Buyer và Supplier cập nhật tiến độ vận chuyển (`TransportationEvent`) để hình thành lịch sử hành trình minh bạch từ lúc khởi hành đến khi hàng tới địa điểm giao.
- Quy trình báo cáo sự cố phát sinh trên đường (`TransportationIncident`), đính kèm bằng chứng (`IncidentEvidence`) và phối hợp cập nhật phương án, kết quả giải quyết sự cố giữa các bên.
- Điều kiện ghi nhận hoàn tất vận chuyển (`ARRIVED`) để chuyển giao sang bước B7 – Xác nhận giao hàng và nghiệm thu.

### 1.2. Bối cảnh

Sau khi Buyer và Supplier đã thống nhất kế hoạch vận chuyển (`TransportationPlan` ở trạng thái `CONFIRMED`) tại B5, hàng hóa được bàn giao thực tế cho phương tiện vận chuyển để xuất phát từ điểm lấy hàng đến điểm giao hàng.

Do đặc thù của nông sản tươi là nhạy cảm với thời gian vận chuyển, nhiệt độ bảo quản và điều kiện bốc xếp, giai đoạn hàng đang trên đường thường tiềm ẩn các rủi ro như chậm tiến độ, hỏng xe, sự cố hệ thống làm lạnh hoặc hư hỏng bao bì/hàng hóa. Nếu không được ghi nhận và thông báo kịp thời, các sự cố này sẽ gây bị động tại điểm tiếp nhận và dẫn đến tranh chấp khi nghiệm thu.

**B6 – Theo dõi vận chuyển và xử lý sự cố** cung cấp không gian làm việc chung trên Farmora để Buyer và Supplier:

1. Ghi nhận thời điểm khởi hành thực tế và thông tin chuyến hàng khi bắt đầu vận chuyển.
2. Chia sẻ các mốc tiến độ và thay đổi thời gian đến dự kiến trong suốt hành trình.
3. Báo cáo ngay các sự cố phát sinh kèm hình ảnh/tài liệu chứng minh để các bên cùng nắm bắt và phối hợp xử lý.
4. Ghi nhận thời điểm hàng đến địa điểm giao (`ARRIVED`) làm mốc đầu vào cho quy trình kiểm tra và nghiệm thu tại B7.

### 1.3. Nguyên tắc

| Nguyên tắc | Nội dung |
|---|---|
| Theo dõi dựa trên cập nhật từ người dùng | Supplier và Buyer chủ động cập nhật tiến độ và sự cố dựa trên tình hình thực tế hoặc thông tin nhận được từ đơn vị vận tải; Farmora không yêu cầu đơn vị vận tải (`LogisticsPartner`) phải có tài khoản hay đăng nhập hệ thống |
| Theo dõi độc lập theo từng chuyến hàng | Một giao dịch (`Transaction`) có thể có nhiều `TransportationPlan` / nhiều chuyến hàng; mỗi chuyến hàng có một phiên theo dõi (`ShipmentTracking`) độc lập |
| Sự cố và phối hợp xử lý là trọng tâm | Ngoài trạng thái chuyến hàng, Farmora tập trung lưu vết toàn bộ các sự cố phát sinh, bằng chứng và phương án/kết quả xử lý giữa Buyer và Supplier để phục vụ đối chiếu về sau |
| Không xác minh thực địa hay phán quyết pháp lý | Việc ghi nhận tiến độ hoặc sự cố trên Farmora phản ánh thông tin do các bên khai báo; không đồng nghĩa với việc Farmora xác minh độc lập vị trí thực tế hay ấn định trách nhiệm pháp lý/bồi thường của bất kỳ bên nào |
| Không đồng nhất hàng đến nơi với nghiệm thu | Trạng thái `ARRIVED` tại B6 chỉ xác nhận chuyến hàng đã đến địa điểm giao theo thông tin cập nhật; chưa đồng nghĩa với việc Buyer đã nhận đủ số lượng hay chấp nhận chất lượng hàng hóa (hoạt động này thuộc B7) |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B6-01 | Minh bạch hóa hành trình của từng chuyến hàng từ lúc khởi hành đến khi tới điểm giao | 100% chuyến hàng bắt đầu vận chuyển đều có phiên `ShipmentTracking` liên kết với một `TransportationPlan` (`CONFIRMED`) và có chuỗi sự kiện `TransportationEvent` theo thứ tự thời gian |
| BO-B6-02 | Phát hiện sớm và chia sẻ tức thời các sự cố vận chuyển | 100% sự cố (`TransportationIncident`) khi được một bên tạo đều gửi thông báo ngay cho bên đối ứng và lưu trữ được bằng chứng đính kèm (`IncidentEvidence`) |
| BO-B6-03 | Lưu vết đầy đủ quá trình phối hợp và kết quả khắc phục sự cố | 100% sự cố chuyển sang `RESOLVED` đều bắt buộc có nội dung kết quả xử lý (`resolution_notes`) và thời điểm giải quyết (`resolved_at`) |
| BO-B6-04 | Cung cấp hồ sơ vận chuyển đầy đủ cho bước nghiệm thu và đối soát | 100% chuyến hàng chuyển sang B7 đều ở trạng thái `ARRIVED` với thời gian đến thực tế và giữ nguyên hồ sơ lịch sử sự kiện, sự cố (kể cả sự cố chưa đóng) để đối chiếu khi nghiệm thu |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B6.1 | Khởi tạo theo dõi vận chuyển (Transportation Tracking Initiation) | Supplier cập nhật thông tin khởi hành thực tế từ một `TransportationPlan` đã xác nhận; hệ thống tạo `ShipmentTracking` ở trạng thái `IN_TRANSIT` và sự kiện khởi hành đầu tiên |
| B6.2 | Cập nhật tiến độ vận chuyển (Transportation Progress Update) | Supplier hoặc Buyer cập nhật các mốc tiến độ trên đường (`IN_TRANSIT`, `STOPPED`, `DELAYED`, cập nhật ETA mới…), lưu thành lịch sử `TransportationEvent` |
| B6.3 | Ghi nhận sự cố vận chuyển (Transportation Incident Reporting) | Buyer hoặc Supplier tạo bản ghi `TransportationIncident` gắn với chuyến hàng (loại sự cố, mức độ ảnh hưởng, mô tả), đính kèm `IncidentEvidence` và thông báo cho các bên liên quan |
| B6.4 | Phối hợp xử lý sự cố (Incident Resolution Coordination) | Hai bên trao đổi, cập nhật phương án khắc phục, người phụ trách, kết quả xử lý (`resolution_notes`) và quản lý trạng thái sự cố (`OPEN` → `IN_PROGRESS` → `RESOLVED` → `CLOSED` / `CANCELLED`) |
| B6.5 | Cập nhật hoàn tất vận chuyển (Transportation Completion Update) | Supplier hoặc Buyer ghi nhận chuyến hàng đã đến địa điểm giao (thời gian đến thực tế, số lượng thông báo đến, ghi chú, hình ảnh/tài liệu); hệ thống chuyển `ShipmentTracking` sang `ARRIVED` |

### 3.2. Phạm vi MVP

| Nhóm chức năng | Phạm vi triển khai trong MVP |
|---|---|
| Khởi tạo theo dõi | Supplier cập nhật thông tin khởi hành từ `TransportationPlan` (`CONFIRMED`) để bắt đầu theo dõi (`IN_TRANSIT`) |
| Cập nhật tiến độ & Lịch sử | Buyer/Supplier cập nhật trạng thái, vị trí mô tả, ETA dự kiến mới và xem toàn bộ dòng thời gian `TransportationEvent` |
| Ghi nhận & Thông báo sự cố | Tạo `TransportationIncident`, tải lên `IncidentEvidence` (hình ảnh/tài liệu) và tự động thông báo cho Buyer, Supplier |
| Theo dõi xử lý sự cố | Cập nhật phương án, kết quả giải quyết (`resolution_notes`) và trạng thái sự cố |
| Hoàn tất vận chuyển | Cập nhật thời gian đến thực tế (`actual_arrival_time`) và chuyển trạng thái chuyến hàng sang `ARRIVED`, sẵn sàng cho B7 |

### 3.3. Ngoài phạm vi

- Theo dõi định vị GPS theo thời gian thực (real-time GPS tracking) hoặc bản đồ hành trình tự động.
- Tích hợp API trực tiếp với hệ thống quản lý vận tải (TMS) của đơn vị vận tải bên ngoài.
- Tích hợp thiết bị IoT, cảm biến nhiệt độ/độ ẩm tự động trên xe.
- Tự động phát hiện sự cố hoặc tự động tính toán/dự đoán thời gian đến (AI/automated ETA).
- Điều phối phương tiện, phân công tài xế hoặc yêu cầu `LogisticsPartner` đăng nhập cập nhật trạng thái.
- Kiểm tra số lượng thực nhận, đánh giá chất lượng thực tế và nghiệm thu hàng hóa (thuộc B7).
- Xác định trách nhiệm bồi thường pháp lý hoặc xử lý thanh toán (thuộc các bước sau).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B6 |
|---|---|---|
| **Supplier** (Nhà cung cấp) | Người dùng | Khởi tạo theo dõi vận chuyển khi bàn giao hàng và xe xuất phát (B6.1); cập nhật tiến độ vận chuyển (B6.2); báo cáo sự cố và tải bằng chứng (B6.3); phối hợp cập nhật phương án và kết quả xử lý sự cố (B6.4); cập nhật thông tin khi hàng đến địa điểm giao (B6.5). Chịu trách nhiệm về tính trung thực của thông tin mình cập nhật |
| **Buyer** (Người mua) | Người dùng | Theo dõi lịch sử tiến độ chuyến hàng; cập nhật thông tin tiến độ khi nắm thông tin từ nhà xe/điểm nhận (B6.2); báo cáo sự cố và tải bằng chứng (B6.3); phối hợp xử lý và xác nhận đóng sự cố (B6.4); cập nhật khi hàng đã đến địa điểm giao hàng của mình (B6.5) |
| **Coordinator** (Điều phối viên) | Người dùng nội bộ | Theo dõi, hỗ trợ Buyer và Supplier trao đổi khi phát sinh sự cố nghiêm trọng hoặc bất đồng trong quá trình xử lý sự cố; **không** tự quyết định phương án xử lý thay cho Buyer hoặc Supplier |
| **Logistics Partner** (Đơn vị vận tải) | Tác nhân bên ngoài | Thực hiện vận chuyển ngoài thực tế và cung cấp thông tin tiến độ/sự cố cho Buyer hoặc Supplier qua các kênh liên lạc bên ngoài; **không** có tài khoản và **không** trực tiếp cập nhật trên Farmora |

| Tác nhân | Loại | Vai trò và trách nhiệm trong B6 |
|---|---|---|
| **Farmora System** | Hệ thống | Khởi tạo và quản lý trạng thái `ShipmentTracking`; ghi nhận bất biến chuỗi sự kiện `TransportationEvent`; quản lý hồ sơ `TransportationIncident` và `IncidentEvidence`; gửi thông báo khi có cập nhật tiến độ, sự cố mới hoặc khi hàng đến nơi; bàn giao dữ liệu chuyến hàng `ARRIVED` sang B7 |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Shipment Tracking | Phiên theo dõi một chuyến hàng cụ thể trên Farmora, gắn với một `TransportationPlan` đã được xác nhận và một `Transaction` |
| `tracking_id` / `shipment_reference` | Định danh hệ thống và mã tham chiếu chuyến hàng của một phiên theo dõi vận chuyển |
| Transportation Event | Một bản ghi sự kiện tiến độ trên dòng thời gian vận chuyển của chuyến hàng (`DEPARTED`, `IN_TRANSIT`, `STOPPED`, `DELAYED`, `ARRIVED`…) |
| Transportation Incident | Một sự cố bất thường phát sinh trong quá trình vận chuyển có nguy cơ ảnh hưởng đến thời gian giao hàng hoặc số lượng, chất lượng nông sản |
| Incident Type (`incident_type`) | Phân loại sự cố: chậm giao hàng (`DELIVERY_DELAY`), hỏng xe (`VEHICLE_BREAKDOWN`), hư hỏng hàng (`CARGO_DAMAGE`), sự cố nhiệt độ/bảo quản (`TEMPERATURE_ISSUE`), gián đoạn tuyến đường (`ROUTE_DISRUPTION`), hoặc khác (`OTHER`) |
| Impact Level (`impact_level`) | Mức độ ảnh hưởng dự kiến của sự cố đối với chuyến hàng (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`) |
| Incident Evidence | Tệp hình ảnh, video hoặc tài liệu chứng minh đính kèm cho một `TransportationIncident` (hoặc sự kiện hoàn tất vận chuyển) |
| `IN_TRANSIT` | Trạng thái chuyến hàng đã khởi hành và đang trên đường vận chuyển |
| `DELAYED` | Trạng thái chuyến hàng đang bị chậm so với thời gian giao hàng dự kiến trong kế hoạch |
| `ARRIVED` | Trạng thái chuyến hàng đã đến địa điểm giao hàng theo thông tin cập nhật của người dùng, sẵn sàng chuyển sang bước nghiệm thu tại B7 |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Liên kết với các quy trình khác

### 6.3. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| **Tiền điều kiện** | 1. Giao dịch (`Transaction`) và hợp đồng (`Contract`) đang ở trạng thái `ACTIVE`.<br/>2. Kế hoạch vận chuyển (`TransportationPlan`) tương ứng với chuyến hàng đã được cả hai bên xác nhận tại B5 (`status` = `CONFIRMED`).<br/>3. Hàng hóa đã được bàn giao thực tế cho phương tiện vận chuyển để bắt đầu xuất phát. |
| **Hậu điều kiện (thành công)** | 1. Phiên theo dõi `ShipmentTracking` đạt trạng thái `ARRIVED` với đầy đủ thời gian khởi hành thực tế (`actual_departure_time`) và thời gian đến thực tế (`actual_arrival_time`).<br/>2. Toàn bộ lịch sử sự kiện tiến độ (`TransportationEvent`) và hồ sơ sự cố (`TransportationIncident`, `IncidentEvidence`) của chuyến hàng được lưu trữ đầy đủ để chuyển sang B7. |
| **Hậu điều kiện (hủy chuyến)** | Nếu chuyến hàng bị hủy trước khi hoàn tất, `ShipmentTracking` chuyển sang `CANCELLED` kèm lý do và sự kiện ghi nhận trong lịch sử. |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B6-xx` là yêu cầu chức năng; `B6-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.6). Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B6.1 – Khởi tạo theo dõi vận chuyển (Transportation Tracking Initiation)

**Mục tiêu:** Ghi nhận thời điểm hàng hóa thực tế khởi hành theo kế hoạch vận chuyển đã xác nhận và mở phiên theo dõi vận chuyển ở trạng thái `IN_TRANSIT`.

**Tác nhân:** Supplier *(hoặc Buyer nếu được phân quyền khi Buyer tự đến lấy hàng – xem A-02)*, Farmora System.

**Thông tin cần ghi nhận khi khởi tạo theo dõi**

| Trường thông tin | Mô tả | Bắt buộc | Nguồn dữ liệu |
|---|---|---|---|
| `transaction_id` | Giao dịch liên quan đến chuyến hàng | Có | Kế thừa từ `TransportationPlan` |
| `transportation_plan_id` | Kế hoạch vận chuyển đã được xác nhận (`CONFIRMED`) | Có | Người dùng chọn |
| `shipment_reference` | Mã chuyến hàng nội bộ (do hệ thống sinh hoặc người dùng đặt thêm mã vận đơn tham chiếu) | Hệ thống sinh | Hệ thống |
| `actual_departure_time` | Thời gian khởi hành thực tế | Có | Người dùng nhập |
| `pickup_location` | Địa điểm xuất phát thực tế | Có | Mặc định lấy từ `TransportationPlan.pickup_location` |
| `transport_provider_name` | Tên đơn vị vận tải thực hiện vận chuyển (nếu có, văn bản tự do) | Không | Người dùng nhập |
| `vehicle_information` | Thông tin phương tiện vận chuyển: loại xe, biển số, tên/SĐT tài xế (nếu có) | Không | Người dùng nhập |
| `initial_notes` | Ghi chú ban đầu về tình trạng hàng hóa/đóng gói hoặc chuyến hàng lúc khởi hành | Không | Người dùng nhập |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Sau khi hoàn tất bàn giao hàng hóa lên phương tiện theo một `TransportationPlan` đã `CONFIRMED`, mở kế hoạch đó và chọn **Bắt đầu vận chuyển / Khởi tạo theo dõi** |
| 2 | System | Kiểm tra điều kiện khởi tạo (B6-VAL01, B6-VAL02) và điền sẵn thông tin giao dịch, kế hoạch vận chuyển, địa điểm xuất phát |
| 3 | Supplier | Nhập `actual_departure_time`, kiểm tra `pickup_location`, bổ sung tên đơn vị vận tải, thông tin phương tiện và ghi chú ban đầu (nếu có), sau đó xác nhận |
| 4 | System | Kiểm tra B6-VAL03, B6-VAL04; tạo bản ghi `ShipmentTracking` với `shipment_reference` duy nhất, đặt `current_status` = `IN_TRANSIT`, ghi `last_updated_at` |
| 5 | System | Tự động tạo bản ghi sự kiện đầu tiên trong `TransportationEvent` với `event_type` = `DEPARTED`, `event_time` = `actual_departure_time`, `location_description` = `pickup_location`, `event_description` = `initial_notes` |
| 6 | System | Gửi thông báo cho Buyer rằng chuyến hàng đã khởi hành |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B6.1-A1 | Phiên `ShipmentTracking` được hệ thống tạo sẵn ở trạng thái `PENDING` ngay khi `TransportationPlan` chuyển sang `CONFIRMED` | Khi Supplier cập nhật thông tin khởi hành, hệ thống chuyển `ShipmentTracking.current_status` từ `PENDING` sang `IN_TRANSIT` thay vì tạo bản ghi mới |
| B6.1-E1 | `TransportationPlan` chưa ở trạng thái `CONFIRMED` hoặc đã có một phiên `ShipmentTracking` đang hoạt động | Hệ thống từ chối khởi tạo và thông báo lỗi tương ứng |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-01 | Hệ thống chỉ cho phép khởi tạo (hoặc kích hoạt `IN_TRANSIT`) một phiên `ShipmentTracking` từ một `TransportationPlan` đã ở trạng thái `CONFIRMED` | Must |
| FR-B6-02 | Hệ thống hỗ trợ theo dõi độc lập nhiều chuyến hàng (`ShipmentTracking`) trong cùng một `Transaction` tương ứng với các `TransportationPlan` của giao dịch đó | Must |
| FR-B6-03 | Khi khởi tạo theo dõi, hệ thống ghi nhận `actual_departure_time`, `pickup_location`, thông tin đơn vị vận tải, thông tin phương tiện, ghi chú ban đầu, đặt `current_status` = `IN_TRANSIT`, tự động sinh sự kiện `TransportationEvent` (`DEPARTED`) và thông báo cho Buyer | Must |
| FR-B6-04 | Hệ thống cho phép người dùng của giao dịch nhập thông tin đơn vị vận tải và phương tiện dưới dạng thông tin mô tả mà không yêu cầu `LogisticsPartner` phải có tài khoản hoặc đăng nhập | Must |

**Đầu ra:** Bản ghi `ShipmentTracking` (`current_status` = `IN_TRANSIT`) · Sự kiện `TransportationEvent` (`DEPARTED`).

### 7.2. B6.2 – Cập nhật tiến độ vận chuyển (Transportation Progress Update)

**Mục tiêu:** Ghi nhận và chia sẻ tình trạng di chuyển thực tế của chuyến hàng trong suốt quá trình vận chuyển thông qua chuỗi sự kiện lịch sử.

**Tác nhân:** Supplier, Buyer, Farmora System.

**Các loại sự kiện tiến độ vận chuyển (`TransportationEvent.event_type`)**

| Mã sự kiện | Ý nghĩa | Tác động lên `ShipmentTracking.current_status` |
|---|---|---|
| `DEPARTED` | Hàng hóa đã khởi hành khỏi địa điểm lấy hàng | `IN_TRANSIT` |
| `IN_TRANSIT` | Hàng hóa đang trên đường vận chuyển bình thường | `IN_TRANSIT` |
| `STOPPED` | Phương tiện đang tạm dừng tại một địa điểm trung gian / trạm nghỉ / trạm kiểm dịch | Giữ `IN_TRANSIT` (hoặc `DELAYED` nếu đang trễ) |
| `DELAYED` | Chuyến hàng bị chậm tiến độ, thời gian giao hàng dự kiến bị lùi lại so với kế hoạch | `DELAYED` |
| `ETA_UPDATED` | Cập nhật lại thời gian giao hàng dự kiến mới (`updated_estimated_arrival_time`) | Giữ `IN_TRANSIT` hoặc `DELAYED` |
| `ARRIVED` | Hàng hóa đã đến địa điểm giao hàng (thực hiện qua B6.5) | `ARRIVED` |
| `NOTE` | Thông tin cập nhật khác liên quan đến chuyến hàng | Không đổi trạng thái hiện tại |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier / Buyer | Mở phiên `ShipmentTracking` đang ở trạng thái `IN_TRANSIT` hoặc `DELAYED`, chọn **Cập nhật tiến độ** |
| 2 | Supplier / Buyer | Chọn loại sự kiện (`event_type`), nhập thời điểm xảy ra (`event_time`), địa điểm liên quan (`location_description` – nếu có), nội dung chi tiết (`event_description`) và thời gian giao hàng dự kiến mới (nếu có thay đổi) |
| 3 | System | Kiểm tra B6-VAL05, B6-VAL06 |
| 4 | System | Tạo bản ghi `TransportationEvent` bất biến (ghi `reported_by` = người cập nhật, `created_at` = thời điểm hệ thống ghi nhận) |
| 5 | System | Đồng bộ `ShipmentTracking.current_status` (ví dụ chuyển sang `DELAYED` nếu sự kiện là `DELAYED`, hoặc quay lại `IN_TRANSIT` nếu đã khắc phục và tiếp tục di chuyển), cập nhật `estimated_arrival_time` (nếu có) và `last_updated_at` |
| 6 | System | Hiển thị sự kiện mới lên dòng thời gian của chuyến hàng và gửi thông báo cho bên còn lại |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-05 | Hệ thống cho phép cả Supplier và Buyer của giao dịch cập nhật sự kiện tiến độ (`TransportationEvent`) cho chuyến hàng đang vận chuyển (`IN_TRANSIT` / `DELAYED`) | Must |
| FR-B6-06 | Mỗi lần cập nhật tiến độ, hệ thống lưu một bản ghi `TransportationEvent` gồm loại sự kiện, mô tả, thời điểm sự kiện, địa điểm liên quan, người cập nhật và thời điểm tạo bản ghi | Must |
| FR-B6-07 | Hệ thống cho phép cập nhật lại thời gian giao hàng dự kiến mới (`estimated_arrival_time`) khi tiến độ chuyến hàng thay đổi so với `planned_delivery_time` ban đầu | Should |
| FR-B6-08 | Hệ thống tự động cập nhật `ShipmentTracking.current_status` và `last_updated_at` theo sự kiện tiến độ mới nhất và hiển thị toàn bộ lịch sử sự kiện theo thứ tự thời gian cho cả Buyer và Supplier | Must |

**Đầu ra:** Bản ghi `TransportationEvent` mới · `ShipmentTracking.current_status` và `last_updated_at` được cập nhật.

### 7.3. B6.3 – Ghi nhận sự cố vận chuyển (Transportation Incident Reporting)

**Mục tiêu:** Cho phép Buyer hoặc Supplier ghi nhận kịp thời các sự cố phát sinh có thể ảnh hưởng đến tiến độ giao hàng hoặc số lượng, chất lượng nông sản, kèm theo bằng chứng và thông báo ngay cho các bên liên quan.

**Tác nhân:** Supplier, Buyer, Farmora System.

**Phân loại sự cố vận chuyển (`incident_type`)**

| Mã loại sự cố | Mô tả | Ví dụ thực tế |
|---|---|---|
| `DELIVERY_DELAY` | Chậm tiến độ giao hàng | Phương tiện gặp ùn tắc nghiêm trọng, thời tiết xấu làm trễ giờ giao |
| `VEHICLE_BREAKDOWN` | Phương tiện gặp sự cố kỹ thuật | Xe tải bị hỏng máy, nổ lốp giữa đường cần sửa chữa hoặc đổi xe |
| `CARGO_DAMAGE` | Hàng hóa / bao bì bị hư hỏng | Thùng/bao bị rách, đổ vỡ, nông sản bị dập trong quá trình vận chuyển |
| `TEMPERATURE_ISSUE` | Điều kiện bảo quản không đảm bảo | Hệ thống làm lạnh của xe lạnh gặp sự cố, nhiệt độ thùng xe vượt ngưỡng |
| `ROUTE_DISRUPTION` | Tuyến đường bị gián đoạn | Sạt lở, ngập lụt, đường bị phong tỏa phải đổi lộ trình |
| `OTHER` | Sự cố khác | Các tình huống bất thường khác ảnh hưởng đến việc giao hàng |

**Thông tin ghi nhận khi tạo sự cố (`TransportationIncident`)**

| Trường thông tin | Mô tả | Bắt buộc |
|---|---|---|
| `tracking_id` | Chuyến hàng (`ShipmentTracking`) bị ảnh hưởng | Có |
| `incident_type` | Loại sự cố (theo bảng trên) | Có |
| `impact_level` | Mức độ ảnh hưởng: `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` | Có |
| `description` | Mô tả chi tiết diễn biến và tình trạng sự cố | Có |
| `reported_by` | Người ghi nhận sự cố | Hệ thống gán |
| `reported_at` | Thời điểm phát hiện / ghi nhận sự cố | Hệ thống / Người dùng |
| `attachments` (`IncidentEvidence`) | Hình ảnh, video hoặc tài liệu chứng minh tình trạng sự cố | Không *(Khuyến khích)* |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier / Buyer | Khi phát hiện sự cố trên một chuyến hàng, mở phiên `ShipmentTracking` tương ứng và chọn **Báo cáo sự cố** |
| 2 | Supplier / Buyer | Chọn `incident_type`, `impact_level`, nhập `description` chi tiết và tải lên các hình ảnh/tài liệu bằng chứng (`IncidentEvidence` – nếu có) |
| 3 | System | Kiểm tra B6-VAL07 → B6-VAL09 |
| 4 | System | Tạo bản ghi `TransportationIncident` ở trạng thái `OPEN`, lưu các tệp đính kèm vào `IncidentEvidence` (ghi `uploaded_by`, `uploaded_at`) |
| 5 | System | Nếu sự cố làm chậm tiến độ (ví dụ `DELIVERY_DELAY`, `VEHICLE_BREAKDOWN`, `ROUTE_DISRUPTION`), cho phép đồng thời chuyển `ShipmentTracking.current_status` sang `DELAYED` và ghi nhận một `TransportationEvent` tương ứng |
| 6 | System | Gửi thông báo ưu tiên đến bên còn lại của giao dịch (và Coordinator nếu mức độ ảnh hưởng cao) để nắm bắt tình hình |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-09 | Hệ thống cho phép Buyer hoặc Supplier tạo một hoặc nhiều bản ghi `TransportationIncident` gắn với một phiên `ShipmentTracking` cụ thể | Must |
| FR-B6-10 | Khi tạo sự cố, hệ thống bắt buộc khai báo `incident_type` (trong 6 nhóm chuẩn), `impact_level` và `description` | Must |
| FR-B6-11 | Hệ thống cho phép tải lên một hoặc nhiều tệp hình ảnh, video hoặc tài liệu chứng minh (`IncidentEvidence`) gắn với sự cố (tùy chọn nhưng khuyến khích) | Must |
| FR-B6-12 | Ngay khi bản ghi `TransportationIncident` mới được tạo, hệ thống đặt trạng thái sự cố là `OPEN` và gửi thông báo cho các bên liên quan của giao dịch | Must |

**Đầu ra:** Bản ghi `TransportationIncident` (`status` = `OPEN`) · Các bản ghi `IncidentEvidence` (nếu có) · Thông báo gửi đến các bên.

### 7.4. B6.4 – Phối hợp xử lý sự cố (Incident Resolution Coordination)

**Mục tiêu:** Hỗ trợ Buyer và Supplier cập nhật phương án khắc phục, theo dõi tiến trình xử lý và ghi nhận kết quả giải quyết đối với từng sự cố đã báo cáo.

**Tác nhân:** Supplier, Buyer, Coordinator (hỗ trợ khi cần), Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer / Supplier | Nhận thông báo sự cố, mở chi tiết `TransportationIncident` để xem mô tả, mức độ ảnh hưởng và bằng chứng đính kèm |
| 2 | Buyer, Supplier | Phối hợp với đơn vị vận tải bên ngoài để xác định nguyên nhân và thống nhất phương án khắc phục (ví dụ: bố trí xe thay thế, cập nhật giờ giao mới, thống nhất hướng kiểm tra phần hàng bị ảnh hưởng khi đến nơi) |
| 3 | Buyer / Supplier | Cập nhật trạng thái sự cố sang `IN_PROGRESS`, ghi nhận phương án đang triển khai, người phụ trách phối hợp và bổ sung thêm bằng chứng `IncidentEvidence` (nếu có) |
| 4 | Buyer / Supplier | Khi sự cố đã được xử lý: nhập nội dung và kết quả xử lý vào `resolution_notes`, chuyển trạng thái sự cố sang `RESOLVED` |
| 5 | System | Kiểm tra B6-VAL10 (bắt buộc có `resolution_notes` khi chuyển `RESOLVED`), ghi nhận `resolved_at` và thông báo cho bên còn lại |
| 6 | Buyer / Supplier | Sau khi hai bên hoàn tất ghi nhận đối với sự cố đó, chuyển trạng thái sự cố sang `CLOSED` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B6.4-A1 | Bản ghi sự cố bị tạo nhầm hoặc trùng lặp với một sự cố đã có | Người tạo (hoặc hai bên thống nhất) chuyển trạng thái sự cố sang `CANCELLED` kèm lý do ghi trong `resolution_notes` |
| B6.4-A2 | Hai bên gặp khó khăn trong việc thống nhất hướng xử lý sự cố nghiêm trọng | Coordinator tham gia hỗ trợ trao đổi và ghi nhận thông tin điều phối, nhưng không tự quyết định thay cho Buyer và Supplier |
| B6.4-A3 | Hàng đã đến nơi (`ARRIVED`) nhưng sự cố (ví dụ `CARGO_DAMAGE`, `TEMPERATURE_ISSUE`) vẫn cần kiểm tra thực tế tại điểm giao mới kết luận được | Sự cố tiếp tục được giữ ở trạng thái `OPEN` hoặc `IN_PROGRESS` trong hồ sơ chuyến hàng để chuyển tiếp sang bước nghiệm thu ở B7 |
| B6.4-E1 | Người dùng chọn chuyển sự cố sang `RESOLVED` nhưng để trống `resolution_notes` | Hệ thống từ chối chuyển trạng thái và yêu cầu nhập kết quả xử lý |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-13 | Hệ thống cho phép Buyer và Supplier cập nhật tiến trình xử lý, bổ sung bằng chứng và chuyển đổi trạng thái của `TransportationIncident` theo vòng đời (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `CANCELLED`) | Must |
| FR-B6-14 | Hệ thống bắt buộc phải có nội dung kết quả xử lý (`resolution_notes`) trước khi cho phép chuyển trạng thái sự cố sang `RESOLVED`, đồng thời tự động ghi nhận `resolved_at` | Must |
| FR-B6-15 | Hệ thống lưu trữ toàn bộ lịch sử cập nhật và xử lý sự cố (người cập nhật, thời điểm, trạng thái, nội dung) để phục vụ tra cứu và đối chiếu | Must |
| FR-B6-16 | Hệ thống cho phép Coordinator xem hồ sơ sự cố và ghi chú hỗ trợ điều phối khi cần thiết mà không thay quyền quyết định của Buyer/Supplier | Should |

**Đầu ra:** `TransportationIncident` được cập nhật phương án, kết quả giải quyết (`resolution_notes`, `resolved_at`) và trạng thái xử lý.

### 7.5. B6.5 – Cập nhật hoàn tất vận chuyển (Transportation Completion Update)

**Mục tiêu:** Ghi nhận thời điểm chuyến hàng thực tế đã đến địa điểm giao hàng, chuyển trạng thái `ShipmentTracking` sang `ARRIVED` để bàn giao sang quy trình xác nhận giao hàng và nghiệm thu tại B7.

**Tác nhân:** Supplier hoặc Buyer, Farmora System.

**Thông tin ghi nhận khi hoàn tất vận chuyển**

| Trường thông tin | Mô tả | Bắt buộc |
|---|---|---|
| `actual_arrival_time` | Thời gian phương tiện/hàng hóa đến địa điểm giao hàng thực tế | Có |
| `arrival_location` | Địa điểm đến thực tế (mặc định theo `TransportationPlan.delivery_location`) | Có |
| `reported_arrived_quantity` | Số lượng hàng hóa được thông báo đã chở đến nơi (nếu có – chỉ mang tính thông báo ban đầu, chưa phải số lượng nghiệm thu) | Không |
| `completion_notes` | Ghi chú về tình trạng chuyến hàng khi đến nơi hoặc các sự cố còn tồn tại | Không |
| `attachments` | Hình ảnh phương tiện/hàng hóa khi đến điểm giao hoặc phiếu giao hàng ban đầu (nếu có) | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier / Buyer | Khi chuyến hàng đến địa điểm giao hàng, mở phiên `ShipmentTracking` (`IN_TRANSIT` / `DELAYED`) và chọn **Cập nhật hàng đã đến nơi** |
| 2 | Supplier / Buyer | Nhập `actual_arrival_time`, xác nhận địa điểm đến, nhập số lượng hàng thông báo đến (nếu có), ghi chú tình trạng và đính kèm hình ảnh/tài liệu (nếu có) |
| 3 | System | Kiểm tra B6-VAL11, B6-VAL12 (`actual_arrival_time` ≥ `actual_departure_time`) |
| 4 | System | Cập nhật `ShipmentTracking.actual_arrival_time`, chuyển `current_status` sang `ARRIVED` và cập nhật `last_updated_at` |
| 5 | System | Tự động tạo bản ghi `TransportationEvent` với `event_type` = `ARRIVED`, `event_time` = `actual_arrival_time`, `location_description` = địa điểm đến, `event_description` = ghi chú khi đến nơi |
| 6 | System | Giữ nguyên trạng thái hiện tại của mọi `TransportationIncident` thuộc chuyến hàng (kể cả các sự cố còn `OPEN` / `IN_PROGRESS`) để chuyển tiếp sang B7 |
| 7 | System | Gửi thông báo cho cả hai bên rằng chuyến hàng đã đến điểm giao và sẵn sàng thực hiện kiểm tra, nghiệm thu tại B7 |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-17 | Hệ thống cho phép Supplier hoặc Buyer cập nhật hoàn tất vận chuyển cho chuyến hàng đang `IN_TRANSIT` hoặc `DELAYED`, gồm thời gian đến thực tế (`actual_arrival_time`), địa điểm đến, số lượng thông báo đến (tùy chọn), ghi chú và hình ảnh/tài liệu đính kèm | Must |
| FR-B6-18 | Khi hoàn tất vận chuyển, hệ thống chuyển `ShipmentTracking.current_status` sang `ARRIVED`, tự động ghi nhận sự kiện `TransportationEvent` (`ARRIVED`) và thông báo cho hai bên chuyển sang bước nghiệm thu (B7) | Must |
| FR-B6-19 | Hệ thống bảo toàn và chuyển tiếp toàn bộ các `TransportationIncident` (bao gồm cả sự cố chưa giải quyết xong) trong hồ sơ chuyến hàng `ARRIVED` để phục vụ đối chiếu nghiệm thu tại B7 | Must |
| FR-B6-20 | Hệ thống hiển thị rõ trạng thái `ARRIVED` chỉ là xác nhận hàng đã tới địa điểm giao, chưa phải là xác nhận Buyer đã nhận đủ hàng hay hoàn tất nghiệm thu | Must |

**Đầu ra:** `ShipmentTracking` ở trạng thái `ARRIVED` kèm `actual_arrival_time` · Sự kiện `TransportationEvent` (`ARRIVED`) · Hồ sơ vận chuyển và sự cố sẵn sàng cho B7.

### 7.6. Yêu cầu xuyên suốt B6 và Ràng buộc kiểm tra của hệ thống

**Yêu cầu xuyên suốt**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B6-21 | Chỉ Buyer và Supplier của `Transaction` (và Coordinator khi hỗ trợ) mới được xem và cập nhật thông tin trên `ShipmentTracking`, `TransportationEvent` và `TransportationIncident` của giao dịch đó | Must |
| FR-B6-22 | Mọi bản ghi `TransportationEvent`, `TransportationIncident` và `IncidentEvidence` đã tạo đều phải ghi nhận chính xác `user_id` thực hiện và dấu thời gian hệ thống | Must |

**Ràng buộc kiểm tra tự động**

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B6-VAL01 | Kế hoạch vận chuyển hợp lệ | `TransportationPlan` liên kết phải tồn tại, thuộc đúng `Transaction` và đang ở trạng thái `CONFIRMED` | B6.1 |
| B6-VAL02 | Không trùng phiên theo dõi chuyến hàng | Mỗi `TransportationPlan` chỉ có tối đa một phiên `ShipmentTracking` đang hoạt động (khác `CANCELLED`) *(xem A-01)* | B6.1 |
| B6-VAL03 | Thông tin khởi hành bắt buộc | Phải có `actual_departure_time` và `pickup_location` hợp lệ khi khởi tạo theo dõi (`IN_TRANSIT`) | B6.1 |
| B6-VAL04 | Quyền thao tác theo giao dịch | Người dùng thực hiện khởi tạo, cập nhật tiến độ, báo cáo/xử lý sự cố hoặc hoàn tất vận chuyển phải là `Supplier` hoặc `Buyer` của `Transaction` | B6.1 → B6.5 |
| B6-VAL05 | Trạng thái cho phép cập nhật tiến độ | Chỉ cho phép thêm `TransportationEvent` tiến độ mới khi `ShipmentTracking.current_status` ∈ {`IN_TRANSIT`, `DELAYED`} | B6.2 |
| B6-VAL06 | Tính đầy đủ của sự kiện tiến độ | Mỗi `TransportationEvent` phải có `event_type`, `event_time` (≥ `actual_departure_time`), `event_description` và `reported_by` | B6.2 |
| B6-VAL07 | Liên kết chuyến hàng của sự cố | Mỗi `TransportationIncident` phải gắn với một `tracking_id` (`ShipmentTracking`) tồn tại và khác trạng thái `CANCELLED` | B6.3 |
| B6-VAL08 | Tính đầy đủ khi tạo sự cố | Phải có đầy đủ `incident_type`, `impact_level` và `description` không rỗng | B6.3 |
| B6-VAL09 | Tệp bằng chứng hợp lệ | Tệp tải lên trong `IncidentEvidence` phải đúng định dạng cho phép (ảnh/video/PDF), truy cập được và không vượt dung lượng tối đa | B6.3, B6.4, B6.5 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B6-VAL10 | Điều kiện giải quyết sự cố | Khi chuyển `TransportationIncident.status` sang `RESOLVED` (hoặc `CANCELLED`), trường `resolution_notes` bắt buộc không được để trống | B6.4 |
| B6-VAL11 | Thời gian đến thực tế hợp lệ | Khi cập nhật hoàn tất vận chuyển (`ARRIVED`), bắt buộc có `actual_arrival_time` và `actual_arrival_time` ≥ `actual_departure_time` | B6.5 |
| B6-VAL12 | Số lượng thông báo đến hợp lệ | Nếu người dùng có nhập `reported_arrived_quantity` tại B6.5 thì giá trị phải ≥ 0 | B6.5 |

## 8. Dữ liệu nghiệp vụ

### 8.1. Danh sách đối tượng

| Entity | Vai trò trong B6 |
|---|---|
| **ShipmentTracking** | Lưu thông tin tổng thể phiên theo dõi của một chuyến hàng gắn với một `TransportationPlan` và `Transaction` |
| **TransportationEvent** | Lưu lịch sử bất biến các sự kiện tiến độ xảy ra từ lúc khởi hành đến khi hàng tới địa điểm giao |
| **TransportationIncident** | Lưu thông tin sự cố bất thường phát sinh trong chuyến hàng cùng trạng thái và kết quả xử lý |
| **IncidentEvidence** | Lưu trữ các tệp hình ảnh, video hoặc tài liệu bằng chứng đính kèm cho một `TransportationIncident` |

### 8.2. Quan hệ dữ liệu

**Lưu ý thiết kế:**
- Một `Transaction` có thể có nhiều `TransportationPlan` (1:N từ B5), và mỗi `TransportationPlan` đã xác nhận tương ứng với một chuyến hàng được theo dõi bởi một phiên `ShipmentTracking` (1:1 đang hoạt động; nếu chia nhiều chuyến thì mỗi chuyến là một `TransportationPlan`).
- Một `ShipmentTracking` có nhiều `TransportationEvent` (1:N) ghi lại dòng thời gian hành trình và có thể có không, một hoặc nhiều `TransportationIncident` (1:N).
- Mỗi `TransportationIncident` có thể đính kèm nhiều `IncidentEvidence` (1:N).

### 8.3. ShipmentTracking

| Field | Data Type | Description |
|---|---|---|
| `tracking_id` | UUID | Định danh phiên theo dõi vận chuyển (khóa chính) |
| `transaction_id` | UUID | Giao dịch liên quan (`Transaction`) |
| `transportation_plan_id` | UUID | Kế hoạch vận chuyển liên quan (`TransportationPlan`) |
| `shipment_reference` | VARCHAR | Mã tham chiếu chuyến hàng nội bộ duy nhất |
| `pickup_location` | TEXT | Địa điểm xuất phát thực tế *(bổ sung theo mục 2 – B6.1)* |
| `arrival_location` | TEXT | Địa điểm đến thực tế *(bổ sung theo mục 2 – B6.5)* |
| `transport_provider_name` | VARCHAR | Tên đơn vị vận tải thực hiện vận chuyển (nếu có – văn bản tự do, theo B6.1) |
| `vehicle_information` | VARCHAR | Thông tin phương tiện / biển số / tài xế (nếu có, theo B6.1) |
| `actual_departure_time` | TIMESTAMP | Thời gian khởi hành thực tế |
| `estimated_arrival_time` | TIMESTAMP | Thời gian đến dự kiến hiện tại (mặc định theo `planned_delivery_time`, cập nhật được tại B6.2) |
| `actual_arrival_time` | TIMESTAMP | Thời gian đến địa điểm giao thực tế (ghi nhận tại B6.5) |
| `reported_arrived_quantity` | DECIMAL | Số lượng hàng hóa được thông báo đã đến nơi (tùy chọn tại B6.5) |
| `initial_notes` | TEXT | Ghi chú ban đầu lúc khởi hành (B6.1) |
| `completion_notes` | TEXT | Ghi chú khi hoàn tất vận chuyển đến nơi (B6.5) |
| `current_status` | ENUM | Trạng thái hiện tại của chuyến hàng (mục 9.1) |
| `last_updated_at` | TIMESTAMP | Thời điểm cập nhật tiến độ gần nhất |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.4. TransportationEvent

Lưu lịch sử bất biến các sự kiện phát sinh trong quá trình vận chuyển.

| Field | Data Type | Description |
|---|---|---|
| `event_id` | UUID | Định danh sự kiện (khóa chính) |
| `tracking_id` | UUID | Phiên theo dõi chuyến hàng liên quan (`ShipmentTracking`) |
| `event_type` | ENUM | Loại sự kiện: `DEPARTED` / `IN_TRANSIT` / `STOPPED` / `DELAYED` / `ETA_UPDATED` / `ARRIVED` / `NOTE` |
| `event_description` | TEXT | Nội dung mô tả chi tiết sự kiện |
| `event_time` | TIMESTAMP | Thời điểm sự kiện xảy ra hoặc được ghi nhận |
| `location_description` | VARCHAR | Địa điểm liên quan tại thời điểm sự kiện (nếu có) |
| `reported_by` | UUID | Người dùng cập nhật sự kiện (`UserAccount`) |
| `created_at` | TIMESTAMP | Thời điểm tạo bản ghi trên hệ thống |

### 8.5. TransportationIncident

Lưu thông tin sự cố phát sinh và kết quả phối hợp xử lý trong quá trình vận chuyển.

| Field | Data Type | Description |
|---|---|---|
| `incident_id` | UUID | Định danh sự cố (khóa chính) |
| `incident_code` | VARCHAR | Mã sự cố nội bộ *(đề xuất để dễ tra cứu)* |
| `tracking_id` | UUID | Phiên theo dõi chuyến hàng bị ảnh hưởng (`ShipmentTracking`) |
| `incident_type` | ENUM | Loại sự cố: `DELIVERY_DELAY` / `VEHICLE_BREAKDOWN` / `CARGO_DAMAGE` / `TEMPERATURE_ISSUE` / `ROUTE_DISRUPTION` / `OTHER` |
| `description` | TEXT | Mô tả chi tiết sự cố |
| `impact_level` | ENUM | Mức độ ảnh hưởng: `LOW` / `MEDIUM` / `HIGH` / `CRITICAL` |
| `status` | ENUM | Trạng thái xử lý sự cố (mục 9.2) |
| `reported_by` | UUID | Người ghi nhận sự cố (`UserAccount`) |
| `reported_at` | TIMESTAMP | Thời điểm ghi nhận sự cố |
| `assigned_to` | UUID | Người phụ trách phối hợp xử lý (nếu có – theo B6.4) |
| `resolved_at` | TIMESTAMP | Thời điểm sự cố được giải quyết (`RESOLVED`) |
| `resolution_notes` | TEXT | Phương án và kết quả xử lý sự cố (bắt buộc khi `RESOLVED`) |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.6. IncidentEvidence

Lưu trữ hình ảnh, video và tài liệu chứng minh liên quan đến sự cố vận chuyển.

| Field | Data Type | Description |
|---|---|---|
| `evidence_id` | UUID | Định danh bằng chứng (khóa chính) |
| `incident_id` | UUID | Sự cố liên quan (`TransportationIncident`) |
| `file_name` | VARCHAR | Tên tệp tài liệu *(đề xuất bổ sung cho đồng bộ với các bảng Evidence khác)* |
| `file_url` | VARCHAR | Đường dẫn lưu trữ tệp tài liệu |
| `file_type` | ENUM | Loại tệp tài liệu (`IMAGE`, `VIDEO`, `DOCUMENT`, `OTHER`) |
| `description` | TEXT | Mô tả nội dung bằng chứng |
| `uploaded_by` | UUID | Người tải lên (`UserAccount`) |
| `uploaded_at` | TIMESTAMP | Thời điểm tải lên |

## 9. Vòng đời trạng thái

### 9.1. Trạng thái ShipmentTracking (`current_status`)

| Trạng thái | Ý nghĩa | Cập nhật tiến độ (B6.2)? | Báo cáo sự cố (B6.3)? | Chuyển sang B7 Nghiệm thu? |
|---|---|---|---|---|
| `PENDING` | Đã có kế hoạch vận chuyển xác nhận nhưng chuyến hàng chưa bắt đầu xuất phát | Không | Không | Không |
| `IN_TRANSIT` | Hàng hóa đã khởi hành và đang trong quá trình vận chuyển | **Có** | **Có** | Không |
| `DELAYED` | Chuyến hàng đang bị chậm so với thời gian dự kiến của kế hoạch | **Có** | **Có** | Không |
| `ARRIVED` | Chuyến hàng đã đến địa điểm giao hàng theo thông tin cập nhật | Không | Xem/xử lý tiếp sự cố tồn đọng | **Có** |
| `CANCELLED` | Chuyến vận chuyển bị hủy | Không | Không | Không |

### 9.2. Trạng thái TransportationIncident (`status`)

| Trạng thái | Ý nghĩa | Yêu cầu bắt buộc khi chuyển vào |
|---|---|---|
| `OPEN` | Sự cố mới được ghi nhận, chờ các bên tiếp nhận và đánh giá | Có đủ `incident_type`, `impact_level`, `description` |
| `IN_PROGRESS` | Buyer, Supplier và đơn vị vận tải đang phối hợp triển khai phương án xử lý | – |
| `RESOLVED` | Sự cố đã có phương án và kết quả xử lý thực tế | Bắt buộc có `resolution_notes` và ghi `resolved_at` |
| `CLOSED` | Các bên đã hoàn tất việc ghi nhận và đóng hồ sơ sự cố | Đã qua trạng thái `RESOLVED` |
| `CANCELLED` | Bản ghi sự cố bị hủy do tạo nhầm hoặc trùng lặp | Ghi lý do hủy vào `resolution_notes` |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B6-01` → `BR-B6-14` tương ứng 1–1 với `BR-01` → `BR-14` trong tài liệu nguồn; `BR-B6-15` → `BR-B6-17` chi tiết hóa các quy tắc tại mục 2.4 và 2.5.

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B6-01 | BR-01 | Chỉ khởi tạo theo dõi vận chuyển (`IN_TRANSIT`) khi hàng hóa đã được bàn giao và bắt đầu vận chuyển theo một `TransportationPlan` đã được xác nhận (`CONFIRMED`) | FR-B6-01, FR-B6-03 |
| BR-B6-02 | BR-02 | Mỗi phiên theo dõi vận chuyển (`ShipmentTracking`) phải liên kết với một `TransportationPlan` và một `Transaction` cụ thể | FR-B6-01, B6-VAL01 |
| BR-B6-03 | BR-03 | Một giao dịch có thể có nhiều chuyến hàng và mỗi chuyến hàng có một phiên theo dõi `ShipmentTracking` độc lập | FR-B6-02 |
| BR-B6-04 | BR-04 | Buyer và Supplier chỉ được phép xem và thao tác trên lịch sử theo dõi của các chuyến hàng thuộc giao dịch mà họ tham gia | FR-B6-08, FR-B6-21 |
| BR-B6-05 | BR-05 | Supplier hoặc Buyer có thể cập nhật tiến độ vận chuyển (`TransportationEvent`) dựa trên thông tin thực tế nhận được từ chuyến hàng hoặc đơn vị vận tải | FR-B6-05 |
| BR-B6-06 | BR-06 | Mỗi lần cập nhật trạng thái hoặc sự kiện vận chuyển phải lưu lại người cập nhật (`reported_by`), thời điểm sự kiện (`event_time`) và thời điểm hệ thống ghi nhận (`created_at`) | FR-B6-06, FR-B6-22 |
| BR-B6-07 | BR-07 | Một chuyến hàng (`ShipmentTracking`) có thể phát sinh nhiều sự cố (`TransportationIncident`) trong suốt quá trình vận chuyển | FR-B6-09 |
| BR-B6-08 | BR-08 | Mỗi sự cố (`TransportationIncident`) phải được liên kết với một phiên theo dõi vận chuyển (`ShipmentTracking`) cụ thể | FR-B6-09, B6-VAL07 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B6-09 | BR-09 | Khi tạo sự cố, bắt buộc phải cung cấp loại sự cố (`incident_type`), mức độ ảnh hưởng (`impact_level`) và mô tả chi tiết (`description`); hình ảnh/tài liệu bằng chứng (`IncidentEvidence`) không bắt buộc nhưng được khuyến khích | FR-B6-10, FR-B6-11 |
| BR-B6-10 | BR-10 | Các bên liên quan trong giao dịch phải được thông báo ngay khi có sự cố mới được ghi nhận | FR-B6-12 |
| BR-B6-11 | BR-11 | Toàn bộ lịch sử cập nhật tiến độ (`TransportationEvent`) và lịch sử xử lý sự cố (`TransportationIncident`) phải được lưu trữ để phục vụ tra cứu, nghiệm thu và đối chiếu tranh chấp | FR-B6-06, FR-B6-15 |
| BR-B6-12 | BR-12 | Trạng thái `ARRIVED` của chuyến hàng chỉ thể hiện hàng đã đến địa điểm giao theo thông tin cập nhật, **không** đồng nghĩa với việc Buyer đã nhận đủ hàng hoặc đã hoàn tất nghiệm thu chất lượng | FR-B6-18, FR-B6-20 |
| BR-B6-13 | BR-13 | Farmora không xác minh độc lập tính chính xác thực địa của thông tin tiến độ/phương tiện và không ấn định trách nhiệm pháp lý hay trách nhiệm bồi thường khi ghi nhận sự cố | FR-B6-08, FR-B6-13 |
| BR-B6-14 | BR-14 | `LogisticsPartner` không cần tài khoản và không trực tiếp cập nhật thông tin khởi hành, tiến độ hay sự cố trên Farmora | FR-B6-04 |
| BR-B6-15 | Mục 2.4 | Một sự cố chỉ được chuyển sang trạng thái `RESOLVED` khi đã cập nhật thông tin về phương án và kết quả xử lý (`resolution_notes`) | FR-B6-14, B6-VAL10 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B6-16 | Mục 2.4 | Coordinator có thể hỗ trợ các bên trao đổi khi xử lý sự cố nhưng không tự quyết định phương án xử lý thay cho Buyer hoặc Supplier; việc đóng sự cố (`CLOSED`) không thay thế nghiệm thu hay giải quyết nghĩa vụ bồi thường | FR-B6-16 |
| BR-B6-17 | Mục 2.5 | Khi chuyến hàng chuyển sang `ARRIVED`, các sự cố phát sinh trên đường chưa được giải quyết xong vẫn phải được giữ nguyên trạng thái trong hồ sơ chuyến hàng để xử lý tiếp ở B7 | FR-B6-19 |

### 10.2. Xử lý tình huống ngoại lệ

| Tình huống | Cách xử lý | Tham chiếu |
|---|---|---|
| Khởi tạo theo dõi cho kế hoạch vận chuyển chưa `CONFIRMED` | Hệ thống chặn thao tác và yêu cầu hai bên hoàn tất xác nhận kế hoạch ở B5 trước | B6.1-E1, B6-VAL01 |
| Chuyến hàng bị trễ so với giờ giao dự kiến ban đầu | Buyer/Supplier cập nhật sự kiện `DELAYED` (hoặc tạo sự cố `DELIVERY_DELAY`) và cập nhật `estimated_arrival_time` mới; hệ thống thông báo cho bên còn lại | FR-B6-07, FR-B6-08 |
| Xe hỏng giữa đường phải đổi sang phương tiện thay thế | Ghi nhận `TransportationIncident` loại `VEHICLE_BREAKDOWN`, cập nhật thông tin xe thay thế trong `resolution_notes` / `vehicle_information` và chuyển sự cố sang `RESOLVED` khi xe mới tiếp tục hành trình | B6.3, B6.4 |
| Báo cáo sự cố nhầm hoặc trùng lặp | Người dùng chuyển trạng thái sự cố sang `CANCELLED` kèm lý do, không xóa vật lý bản ghi | B6.4-A1, FR-B6-13 |
| Hàng đến điểm giao nhưng đang có sự cố hư hỏng/nhiệt độ chưa kết luận được | Vẫn cho phép cập nhật chuyến hàng sang `ARRIVED` tại B6.5; sự cố giữ nguyên trạng thái `OPEN`/`IN_PROGRESS` để hai bên kiểm tra thực tế và kết luận tại bước nghiệm thu B7 | B6.4-A3, FR-B6-19, BR-B6-17 |
| Sự cố nghiêm trọng làm chuyến hàng không thể tiếp tục giao | Ghi nhận sự cố mức `CRITICAL`, cập nhật `ShipmentTracking` sang `CANCELLED` và chuyển sang quy trình xử lý ngoại lệ / tranh chấp của giao dịch | Mục 9.1 |

### 10.3. Điều kiện hoàn tất B6

B6 hoàn tất đối với một chuyến hàng (`ShipmentTracking`) khi **đồng thời** đáp ứng:

1. Phiên `ShipmentTracking` đã được khởi tạo hợp lệ từ một `TransportationPlan` (`CONFIRMED`) với đầy đủ thời gian khởi hành thực tế (`actual_departure_time`).
2. Các sự kiện tiến độ và mọi sự cố phát sinh trong quá trình vận chuyển (nếu có) đã được ghi nhận vào `TransportationEvent` và `TransportationIncident`.
3. Chuyến hàng đã được cập nhật hoàn tất vận chuyển với thời gian đến thực tế (`actual_arrival_time` ≥ `actual_departure_time`) và `ShipmentTracking.current_status` = `ARRIVED`.

Sau khi hoàn tất B6, chuyến hàng chuyển sang **B7 – Xác nhận giao hàng và nghiệm thu (Delivery Confirmation & Acceptance Inspection)**.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B6-01 | Phân quyền | Chỉ Buyer, Supplier của `Transaction` và Coordinator mới xem được dữ liệu `ShipmentTracking`, `TransportationEvent`, `TransportationIncident` và `IncidentEvidence` của giao dịch đó |
| NFR-B6-02 | Bất biến lịch sử (Auditability) | Các bản ghi `TransportationEvent` là nhật ký sự kiện bất biến (chỉ thêm mới, không sửa/xóa); mọi cập nhật trên `TransportationIncident` phải lưu vết người thực hiện và thời điểm |
| NFR-B6-03 | Khả dụng trên thiết bị di động | Giao diện cập nhật tiến độ, báo cáo sự cố, chụp/tải ảnh bằng chứng (`IncidentEvidence`) và xác nhận hàng đến nơi phải tối ưu cho thiết bị di động tại hiện trường |
| NFR-B6-04 | Thông báo kịp thời | Khi có sự cố mới (`TransportationIncident`) hoặc khi chuyến hàng chuyển sang `DELAYED` / `ARRIVED`, hệ thống phải đẩy thông báo cho bên đối ứng gần như tức thời |
| NFR-B6-05 | Lưu trữ bằng chứng | Hình ảnh, video và tài liệu trong `IncidentEvidence` phải được lưu trữ bền vững, toàn vẹn để phục vụ nghiệm thu ở B7 và đối soát/xử lý tranh chấp ở B8 |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B6.1 – Khởi tạo theo dõi vận chuyển

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B6-01 | FR-B6-01, FR-B6-03, FR-B6-04 | **Given** `TransportationPlan` TP-01 đã ở trạng thái `CONFIRMED` · **When** Supplier nhập `actual_departure_time`, địa điểm xuất phát, thông tin xe/nhà xe (văn bản tự do) và bấm Khởi tạo theo dõi · **Then** hệ thống tạo `ShipmentTracking` với `current_status` = `IN_TRANSIT`, tự động sinh 1 bản ghi `TransportationEvent` (`event_type` = `DEPARTED`) và gửi thông báo cho Buyer |
| AC-B6-02 | FR-B6-01, B6-VAL01 | **Given** `TransportationPlan` TP-02 đang ở trạng thái `PENDING_CONFIRMATION` (chưa `CONFIRMED`) · **When** Supplier chọn khởi tạo theo dõi vận chuyển cho TP-02 · **Then** hệ thống chặn thao tác và báo lỗi kế hoạch chưa được xác nhận |
| AC-B6-03 | FR-B6-02 | **Given** `Transaction` TX-01 có 2 kế hoạch vận chuyển đã xác nhận là TP-01 (6 tấn) và TP-02 (4 tấn) · **When** Supplier khởi tạo theo dõi cho từng kế hoạch · **Then** hệ thống tạo 2 phiên `ShipmentTracking` độc lập, mỗi phiên có dòng sự kiện và trạng thái riêng |

### 12.2. B6.2 – Cập nhật tiến độ vận chuyển

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B6-04 | FR-B6-05, FR-B6-06, FR-B6-08 | **Given** `ShipmentTracking` ST-01 đang ở `IN_TRANSIT` · **When** Supplier hoặc Buyer thêm sự kiện `STOPPED` tại "Trạm dừng Tiền Giang" lúc 09:30 · **Then** hệ thống lưu bản ghi `TransportationEvent` mới với đúng người cập nhật, thời điểm và hiển thị lên lịch sử chuyến hàng cho cả hai bên |
| AC-B6-05 | FR-B6-07, FR-B6-08 | **Given** ST-01 đang ở `IN_TRANSIT` · **When** người dùng cập nhật sự kiện `DELAYED` kèm lý do "Ùn tắc quốc lộ" và thời gian đến dự kiến mới lùi 2 giờ · **Then** `ShipmentTracking.current_status` chuyển sang `DELAYED`, `estimated_arrival_time` được cập nhật và bên còn lại nhận được thông báo |

### 12.3. B6.3 & B6.4 – Ghi nhận và phối hợp xử lý sự cố

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B6-06 | FR-B6-09 → FR-B6-12 | **Given** ST-01 đang vận chuyển · **When** Supplier tạo sự cố với `incident_type` = `TEMPERATURE_ISSUE`, `impact_level` = `HIGH`, nhập mô tả chi tiết và tải lên 2 ảnh chụp đồng hồ nhiệt độ · **Then** hệ thống tạo `TransportationIncident` ở trạng thái `OPEN`, lưu 2 bản ghi `IncidentEvidence` và gửi thông báo ngay cho Buyer |
| AC-B6-07 | FR-B6-10, B6-VAL08 | **Given** biểu mẫu tạo sự cố · **When** người dùng bỏ trống `incident_type` hoặc `description` · **Then** hệ thống từ chối lưu và chỉ rõ trường bắt buộc còn thiếu |
| AC-B6-08 | FR-B6-13, FR-B6-14, B6-VAL10 | **Given** sự cố INC-01 đang ở trạng thái `IN_PROGRESS` · **When** người dùng chọn chuyển sang `RESOLVED` nhưng để trống `resolution_notes` · **Then** hệ thống chặn thao tác; khi nhập `resolution_notes` = "Đã khắc phục quạt dàn lạnh, nhiệt độ ổn định lại ở 10°C" thì hệ thống chuyển sang `RESOLVED`, ghi `resolved_at` và lưu lịch sử |
| AC-B6-09 | FR-B6-13 | **Given** sự cố INC-02 bị tạo trùng · **When** người tạo chọn hủy sự cố kèm lý do · **Then** `TransportationIncident.status` chuyển sang `CANCELLED` và vẫn giữ trong lịch sử để kiểm toán |

### 12.4. B6.5 – Cập nhật hoàn tất vận chuyển

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B6-10 | FR-B6-17, FR-B6-18, FR-B6-20 | **Given** ST-01 đang ở `IN_TRANSIT` (khởi hành lúc 08:00) · **When** Buyer hoặc Supplier cập nhật hàng đã đến nơi với `actual_arrival_time` = 11:30 cùng ngày · **Then** `ShipmentTracking.current_status` chuyển sang `ARRIVED`, sự kiện `TransportationEvent` (`ARRIVED`) được tạo tự động, hai bên nhận thông báo chuyển sang B7 và giao diện hiển thị rõ chuyến hàng đang chờ nghiệm thu tại B7 |
| AC-B6-11 | B6-VAL11 | **Given** ST-01 khởi hành lúc 08:00 · **When** người dùng nhập `actual_arrival_time` = 07:30 cùng ngày (trước giờ khởi hành) · **Then** hệ thống từ chối và báo lỗi thời gian đến không hợp lệ |
| AC-B6-12 | FR-B6-19 | **Given** ST-01 có 1 sự cố `CARGO_DAMAGE` đang ở trạng thái `IN_PROGRESS` · **When** chuyến hàng được cập nhật sang `ARRIVED` · **Then** hệ thống vẫn cho phép chuyển ST-01 sang `ARRIVED` và giữ nguyên sự cố `CARGO_DAMAGE` (`IN_PROGRESS`) gắn với chuyến hàng để chuyển tiếp sang màn hình nghiệm thu ở B7 |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Mỗi `TransportationPlan` (`CONFIRMED`) ở B5 đại diện cho một chuyến/đợt vận chuyển cụ thể và ánh xạ 1–1 với một phiên `ShipmentTracking` đang hoạt động ở B6; nếu một giao dịch chia làm nhiều chuyến xe thì ở B5 sẽ có nhiều `TransportationPlan` (hoặc tách thêm chuyến từ kế hoạch) |
| A-02 | Ở bước B6.1, Supplier là người mặc định cập nhật thông tin khởi hành sau khi bàn giao hàng tại kho/vùng trồng; trong trường hợp Buyer tự tổ chức phương tiện đến lấy hàng (`responsible_party` = `BUYER`), hệ thống có thể cho phép cả Supplier hoặc Buyer khởi tạo thông tin khởi hành |
| A-03 | Bảng `ShipmentTracking` được bổ sung các trường `pickup_location`, `arrival_location`, `transport_provider_name`, `vehicle_information`, `estimated_arrival_time`, `reported_arrived_quantity`, `initial_notes`, `completion_notes` để lưu đầy đủ các trường thông tin được mô tả tại mục 2 (B6.1, B6.2 và B6.5) của tài liệu nguồn |
| A-04 | Các tệp hình ảnh/tài liệu đính kèm lúc cập nhật hoàn tất vận chuyển (B6.5) có thể được lưu chung vào cơ chế tài liệu của chuyến hàng hoặc đính kèm vào sự kiện `ARRIVED` |
| A-05 | Để lưu vết chi tiết từng lần trao đổi và chuyển trạng thái trong B6.4 (FR-B6-15, BR-B6-11), hệ thống có thể ghi nhật ký thay đổi của `TransportationIncident` (hoặc lưu chuỗi cập nhật trong lịch sử xử lý sự cố) |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | B6 chỉ bắt đầu sau khi đã có ít nhất một `TransportationPlan` ở trạng thái `CONFIRMED` từ B5 |
| C-02 | Trong phạm vi MVP, mọi dữ liệu tiến độ và sự cố đều do người dùng (Buyer/Supplier) nhập thủ công; không có dữ liệu tự động từ GPS, IoT hay hệ thống của đơn vị vận tải |
| C-03 | B6 kết thúc tại mốc `ARRIVED`; việc xác nhận số lượng thực nhận, kiểm tra chất lượng và kết luận đạt/từ chối thuộc toàn quyền của quy trình B7 |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Một `TransportationPlan` (`CONFIRMED`) ở B5 có thể sinh ra nhiều `ShipmentTracking` (ví dụ 1 kế hoạch 10 tấn nhưng lúc chạy thực tế chia làm 2 xe khởi hành lệch giờ nhau), hay bắt buộc 1 `TransportationPlan` = 1 `ShipmentTracking`? | Quan hệ `TRANSPORTATION_PLAN` – `SHIPMENT_TRACKING` (1:1 hay 1:N) tại mục 8.2 và B6-VAL02 |
| Q-02 | Ai là người có quyền chuyển trạng thái `TransportationIncident` sang `CLOSED`: chỉ người đã báo cáo sự cố (`reported_by`), bắt buộc cả hai bên cùng xác nhận, hay bất kỳ bên nào trong giao dịch sau khi đã `RESOLVED`? | B6.4, FR-B6-13 |
| Q-03 | Khi một bên cập nhật tiến độ hoặc phương án xử lý sự cố ở B6.4, có cần tách thêm một bảng nhật ký con `IncidentUpdateHistory` (lưu từng lượt bình luận/cập nhật trạng thái của Buyer, Supplier, Coordinator) hay chỉ cập nhật trực tiếp trên bản ghi `TransportationIncident`? | Mục 8.5, FR-B6-15, BR-B6-11 |
| Q-04 | Hình ảnh/tài liệu tải lên ở bước hoàn tất vận chuyển B6.5 (khi không có sự cố) sẽ lưu vào bảng nào: mở rộng `IncidentEvidence` để cho phép gắn với `tracking_id`, hay thêm cột/bảng `ShipmentAttachment` gắn với `ShipmentTracking`? | Mục 7.5, 8.3, 8.6 |
