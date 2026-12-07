---
# Generated from farmora_docs/analysis/1. analysis_production_planning.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-1-production-planning
title: "Quy trình B1. Lập kế hoạch sản xuất"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-13
status: "Draft – chờ review"
---

# Quy trình B1. Lập kế hoạch sản xuất

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B1 – Lập kế hoạch sản xuất** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động nghiệp vụ mà Supplier thực hiện khi lập kế hoạch sản xuất.
- Các ràng buộc dữ liệu mà hệ thống phải tự động kiểm tra.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

### 1.2. Bối cảnh

Sau khi hoàn tất B0, Supplier đã có danh tính `VERIFIED` và ít nhất một Production Area `VERIFIED`. Để Farmora điều phối cung – cầu, nền tảng cần biết trước **nguồn cung dự kiến**: cây trồng gì, ở đâu, quy mô bao nhiêu, thu hoạch khi nào và sản lượng bao nhiêu.

B1 cho phép Supplier khai báo thông tin này dưới dạng **Production Plan** (kế hoạch sản xuất) gắn với một vùng sản xuất đã xác minh. Production Plan là đầu vào cho B2 (khai báo lô hàng).

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B1-01 | Ghi nhận nguồn cung dự kiến trước mùa thu hoạch | Mỗi Production Plan có đủ cây trồng, diện tích, thời gian thu hoạch và sản lượng dự kiến |
| BO-B1-02 | Bảo đảm kế hoạch sản xuất truy xuất được về vùng sản xuất đã xác minh | 100% Production Plan gắn với Production Area `VERIFIED` của chính Supplier |
| BO-B1-03 | Bảo đảm dữ liệu kế hoạch hợp lý và nhất quán | 100% Production Plan được lưu đều thỏa toàn bộ ràng buộc B1-VAL01 → B1-VAL10 |
| BO-B1-04 | Giảm công sức khai báo của Supplier | Thông tin vùng sản xuất đã khai báo ở B0 được hiển thị tự động, không phải nhập lại |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B1.1 | Khởi tạo và khai báo kế hoạch sản xuất | Chọn vùng sản xuất, cây trồng, giống; khai báo mùa vụ, quy mô, phương thức, thời gian và sản lượng dự kiến; hệ thống kiểm tra và tạo ProductionPlan ở trạng thái `DRAFT` |

### 3.2. Ngoài phạm vi

- Xác nhận, phê duyệt hoặc công bố kế hoạch sản xuất. B1 chỉ mô tả bước tạo và khai báo (xem Lưu ý thiết kế).
- Theo dõi tiến độ canh tác, nhật ký sản xuất trong kỳ.
- Khai báo và công bố Supply Lot (B2) và các quy trình sau.
- Khai báo và xác minh vùng sản xuất (B0).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B1 |
|---|---|---|
| **Supplier** (Nhà cung cấp) | Người dùng | Tạo kế hoạch sản xuất; chọn vùng sản xuất, cây trồng, giống; khai báo mùa vụ, quy mô, thời gian và sản lượng dự kiến. Chịu trách nhiệm về tính trung thực và hợp lý của thông tin |
| **Farmora System** | Hệ thống | Hiển thị danh sách vùng sản xuất hợp lệ; tự động điền thông tin vùng; kiểm tra ràng buộc dữ liệu; tạo ProductionPlan, sinh `plan_code`; liên kết với Supplier và Production Area; quản lý trạng thái |

Coordinator không tham gia B1. Việc kiểm tra dữ liệu là trách nhiệm nội bộ của Farmora System.

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| ProductionPlan | Kế hoạch sản xuất của một Supplier cho một loại cây trồng, tại một vùng sản xuất, trong một kỳ sản xuất |
| `plan_code` | Mã định danh nội bộ duy nhất do Farmora sinh cho mỗi ProductionPlan |
| Production Area | Vùng sản xuất đã khai báo ở B0 (xem BRD B0) |
| Danh mục cây trồng | Danh sách loại cây trồng và giống cây trồng được Farmora hỗ trợ |
| Danh mục đơn vị đo lường | Danh sách đơn vị tính sản lượng được Farmora hỗ trợ (kg, tạ, tấn…) |
| Mùa vụ | Kỳ canh tác trong năm (ví dụ: Đông Xuân, Hè Thu, Thu Đông) |
| Phương thức canh tác | Cách thức canh tác (ví dụ: truyền thống, VietGAP, hữu cơ…) |
| Hình thức sản xuất | Môi trường sản xuất: trồng ngoài trời, nhà kính, nhà lưới hoặc hình thức khác |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Supplier đã đăng nhập; danh tính Supplier `VERIFIED`; Supplier có ít nhất một Production Area `VERIFIED` (hoàn tất B0) |
| Hậu điều kiện (thành công) | Một ProductionPlan được tạo với `plan_code` duy nhất, liên kết với Supplier và Production Area, trạng thái `DRAFT` |
| Hậu điều kiện (thất bại) | Không có ProductionPlan nào được tạo; Supplier nhận thông báo lỗi để điều chỉnh |

### 6.3. Lưu ý thiết kế

- B1 chỉ có **một bước nghiệp vụ** dành cho Supplier: tạo và khai báo Production Plan.
- Việc kiểm tra dữ liệu là trách nhiệm nội bộ của Farmora System, không tách thành bước thao tác riêng của người dùng.
- Các bước xác nhận và công bố kế hoạch không được mô tả thành công đoạn độc lập trong luồng nghiệp vụ này.

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B1-xx` là yêu cầu chức năng; `B1-VALxx` là ràng buộc kiểm tra của hệ thống. Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B1.1 – Khởi tạo và khai báo kế hoạch sản xuất

**Mục tiêu:** Cho phép Supplier tạo kế hoạch sản xuất mới dựa trên vùng sản xuất đã được xác minh tại B0, đồng thời khai báo đầy đủ thông tin về cây trồng, quy mô canh tác, phương thức sản xuất, sản lượng và thời gian thu hoạch dự kiến.

**Tác nhân:** Supplier, Farmora System.

**Tiền điều kiện:** Xem mục 6.2.

**Thông tin cần khai báo**

| Nhóm | Trường thông tin | Bắt buộc |
|---|---|---|
| Lựa chọn ban đầu | Production Area | Có |
| | Loại cây trồng | Có |
| | Giống cây trồng | Có |
| Thông tin vùng (tự động hiển thị) | Tên vùng, địa chỉ, tổng diện tích | Chỉ đọc |
| Thông tin mùa vụ | Năm sản xuất | Có |
| | Mùa vụ | Có |
| | Thời gian bắt đầu sản xuất dự kiến | Có |
| | Thời gian kết thúc sản xuất dự kiến | Có |
| Thông tin quy mô sản xuất | Diện tích dự kiến sử dụng để canh tác | Có |
| | Phương thức canh tác | Có |
| | Hình thức sản xuất (ngoài trời, nhà kính hoặc khác) | Có |
| | Thông tin kỹ thuật sản xuất liên quan | Không |
| Thông tin thời gian và sản lượng | Ngày bắt đầu gieo trồng hoặc xuống giống | Có *(giả định – xem A-04)* |
| | Thời gian sinh trưởng dự kiến | Không |
| | Thời gian thu hoạch dự kiến (bắt đầu – kết thúc) | Có |
| | Tổng sản lượng dự kiến trong kỳ sản xuất | Có |
| | Đơn vị tính sản lượng (kg, tạ, tấn…) | Có |
| Thông tin bổ sung | Ghi chú về điều kiện sản xuất | Không |
| | Các yếu tố có thể ảnh hưởng đến sản lượng dự kiến | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Đăng nhập Farmora và truy cập chức năng quản lý kế hoạch sản xuất |
| 2 | Supplier | Chọn chức năng tạo kế hoạch sản xuất mới |
| 3 | System | Hiển thị danh sách Production Area thuộc Supplier và có trạng thái `VERIFIED` |
| 4 | Supplier | Chọn vùng sản xuất muốn lập kế hoạch |
| 5 | Supplier | Chọn loại cây trồng và giống cây trồng dự kiến canh tác tại vùng sản xuất đó |
| 6 | System | Tự động hiển thị thông tin vùng sản xuất đã khai báo tại B0: tên vùng, địa chỉ, tổng diện tích |
| 7 | Supplier | Khai báo thông tin mùa vụ, quy mô sản xuất, thời gian và sản lượng, thông tin bổ sung (theo bảng trên) |
| 8 | Supplier | Lưu kế hoạch sản xuất |
| 9 | System | Kiểm tra dữ liệu theo B1-VAL01 → B1-VAL10 (xem mục 7.2) |
| 10 | System | Tạo ProductionPlan, sinh `plan_code`, liên kết với Supplier và Production Area, đặt trạng thái `DRAFT` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B1.1-E1 | Supplier chưa có Production Area nào ở trạng thái `VERIFIED` | Không cho tạo kế hoạch; thông báo Supplier cần hoàn tất xác minh vùng sản xuất tại B0 |
| B1.1-E2 | Dữ liệu không thỏa một hoặc nhiều ràng buộc B1-VAL01 → B1-VAL10 | Không tạo ProductionPlan; thông báo lỗi tương ứng với từng trường; giữ nguyên dữ liệu đã nhập để Supplier điều chỉnh và lưu lại |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B1-01 | Hệ thống cung cấp chức năng quản lý kế hoạch sản xuất và cho phép Supplier tạo kế hoạch mới | Must |
| FR-B1-02 | Hệ thống chỉ hiển thị để lựa chọn các Production Area thuộc Supplier đang đăng nhập và có trạng thái `VERIFIED` | Must |
| FR-B1-03 | Hệ thống cho phép chọn loại cây trồng từ danh mục được Farmora hỗ trợ và chỉ hiển thị các giống thuộc loại cây trồng đã chọn | Must |
| FR-B1-04 | Khi Supplier chọn vùng sản xuất, hệ thống tự động hiển thị tên vùng, địa chỉ và tổng diện tích đã khai báo tại B0 (chỉ đọc) | Must |
| FR-B1-05 | Hệ thống cho phép Supplier khai báo đủ các nhóm thông tin: mùa vụ, quy mô sản xuất, thời gian và sản lượng, thông tin bổ sung | Must |
| FR-B1-06 | Hệ thống cho phép chọn đơn vị tính sản lượng từ danh mục đơn vị đo lường được Farmora hỗ trợ | Must |
| FR-B1-07 | Hệ thống kiểm tra toàn bộ ràng buộc B1-VAL01 → B1-VAL10 khi Supplier lưu kế hoạch | Must |
| FR-B1-08 | Khi dữ liệu không hợp lệ, hệ thống không lưu kế hoạch, chỉ rõ lỗi theo từng trường và giữ nguyên dữ liệu đã nhập | Must |
| FR-B1-09 | Khi dữ liệu hợp lệ, hệ thống tạo ProductionPlan, sinh `plan_code` duy nhất, liên kết với Supplier và Production Area, đặt trạng thái `DRAFT` | Must |
| FR-B1-10 | Supplier tạo được nhiều ProductionPlan, trên cùng hoặc khác Production Area | Must |

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B1-11 | Hệ thống chặn chức năng tạo kế hoạch khi Supplier chưa có Production Area `VERIFIED` và thông báo điều kiện còn thiếu | Must |

**Đầu ra**

- Hồ sơ kế hoạch sản xuất (ProductionPlan).
- Thông tin cây trồng và giống cây trồng.
- Thông tin diện tích, phương thức và hình thức sản xuất.
- Thông tin mùa vụ, thời gian sản xuất và thu hoạch dự kiến.
- Tổng sản lượng dự kiến và đơn vị tính.
- Trạng thái khởi tạo: `DRAFT`.

### 7.2. Ràng buộc kiểm tra của hệ thống

Farmora tự động kiểm tra các điều kiện sau trong quá trình Supplier nhập và lưu kế hoạch:

| ID | Điều kiện kiểm tra | Mô tả |
|---|---|---|
| B1-VAL01 | Production Area hợp lệ | Chỉ cho phép lựa chọn Production Area thuộc Supplier và có trạng thái `VERIFIED` |
| B1-VAL02 | Loại cây trồng hợp lệ | Loại cây trồng phải nằm trong danh mục cây trồng được Farmora hỗ trợ và phù hợp với thông tin vùng sản xuất đã khai báo |
| B1-VAL03 | Giống cây trồng hợp lệ | Giống cây trồng phải thuộc loại cây trồng đã lựa chọn |
| B1-VAL04 | Diện tích canh tác | Diện tích canh tác phải lớn hơn 0 và không vượt quá diện tích vùng sản xuất có thể sử dụng |
| B1-VAL05 | Thông tin mùa vụ | Năm sản xuất và mùa vụ phải được khai báo hợp lệ |
| B1-VAL06 | Thời gian sản xuất | Ngày kết thúc sản xuất phải sau ngày bắt đầu sản xuất |
| B1-VAL07 | Thời gian thu hoạch | Thời gian thu hoạch dự kiến phải phù hợp với khoảng thời gian sản xuất đã khai báo |
| B1-VAL08 | Sản lượng dự kiến | Tổng sản lượng dự kiến phải lớn hơn 0 |
| B1-VAL09 | Đơn vị sản lượng | Đơn vị tính phải thuộc danh mục đơn vị đo lường được Farmora hỗ trợ |
| B1-VAL10 | Tính đầy đủ dữ liệu | Các trường thông tin bắt buộc phải được cung cấp trước khi lưu kế hoạch |

Nếu dữ liệu không đáp ứng các điều kiện trên, hệ thống thông báo lỗi tương ứng và yêu cầu Supplier điều chỉnh trước khi lưu thành công.

**Diễn giải đề xuất cho các ràng buộc còn mở**

| Ràng buộc | Cách hiểu đề xuất | Trạng thái |
|---|---|---|
| B1-VAL02 | "Phù hợp với vùng sản xuất" = loại cây trồng đã được khai báo trong ProductionAreaCrop của vùng tại B0 | Giả định A-02 · cần xác nhận Q-02 |
| B1-VAL04 | "Diện tích có thể sử dụng" = tổng diện tích vùng trừ đi diện tích của các kế hoạch khác trên cùng vùng có khoảng thời gian sản xuất chồng lấn | Giả định A-03 · cần xác nhận Q-03 |
| B1-VAL05 | Năm sản xuất là năm hiện tại hoặc tương lai; mùa vụ thuộc danh mục mùa vụ của Farmora | Cần xác nhận Q-04 |
| B1-VAL07 | `production_start_date` ≤ ngày gieo trồng ≤ `expected_harvest_start` ≤ `expected_harvest_end` ≤ `production_end_date` | Giả định A-05 |

## 8. Dữ liệu nghiệp vụ

### 8.1. Cấu trúc dữ liệu ProductionPlan

| Field | Mô tả | Bắt buộc |
|---|---|---|
| `production_plan_id` | ID kế hoạch sản xuất | Hệ thống sinh |
| `plan_code` | Mã kế hoạch nội bộ Farmora | Hệ thống sinh |
| `supplier_id` | Nhà cung cấp lập kế hoạch | Hệ thống gán |
| `production_area_id` | Vùng sản xuất | Có |
| `crop_type_id` | Loại cây trồng | Có |
| `variety_id` | Giống cây trồng | Có |
| `season` | Mùa vụ | Có |
| `production_year` | Năm sản xuất | Có |
| `cultivation_area` | Diện tích canh tác dự kiến | Có |
| `cultivation_method` | Phương thức canh tác | Có |
| `production_type` | Hình thức sản xuất | Có |
| `production_start_date` | Ngày bắt đầu sản xuất dự kiến | Có |
| `production_end_date` | Ngày kết thúc sản xuất dự kiến | Có |
| `expected_harvest_start` | Thời gian bắt đầu thu hoạch dự kiến | Có |
| `expected_harvest_end` | Thời gian kết thúc thu hoạch dự kiến | Có |
| `expected_total_quantity` | Tổng sản lượng dự kiến | Có |
| `quantity_unit` | Đơn vị sản lượng | Có |
| `notes` | Ghi chú bổ sung | Không |
| `status` | Trạng thái kế hoạch | Hệ thống gán |
| `created_at` | Thời điểm tạo | Hệ thống gán |
| `updated_at` | Thời điểm cập nhật | Hệ thống gán |

Một số trường trên biểu mẫu (ngày gieo trồng, thời gian sinh trưởng, thông tin kỹ thuật, yếu tố ảnh hưởng sản lượng) chưa có field tương ứng trong cấu trúc dữ liệu – xem Q-01.

### 8.2. Quan hệ với các đối tượng khác

| Đối tượng | Quan hệ với ProductionPlan | Nguồn |
|---|---|---|
| **SupplierProfile** | 1 Supplier – n ProductionPlan | B0 |
| **ProductionArea** | 1 Production Area – n ProductionPlan | B0 |
| **ProductionAreaCrop** | Tham chiếu để kiểm tra B1-VAL02 | B0 |
| **CropType** | 1 loại cây trồng – n ProductionPlan; 1 CropType – n Variety | Danh mục |
| **Variety** | 1 giống – n ProductionPlan | Danh mục |
| **QuantityUnit** | 1 đơn vị – n ProductionPlan | Danh mục |

## 9. Vòng đời trạng thái

### 9.1. Trạng thái ProductionPlan

| Trạng thái | Ý nghĩa |
|---|---|
| `DRAFT` | Kế hoạch đã được tạo và lưu hợp lệ, liên kết với Supplier và Production Area |

Trong phạm vi B1, ProductionPlan chỉ có trạng thái khởi tạo `DRAFT`. Các trạng thái tiếp theo (xác nhận, công bố, đang sản xuất, hoàn thành, hủy…) sẽ được định nghĩa khi đặc tả các quy trình liên quan – xem Q-05.

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B1-01 | Supplier chỉ được lập kế hoạch sản xuất trên Production Area thuộc mình và có trạng thái `VERIFIED` | FR-B1-02, FR-B1-11 |
| BR-B1-02 | Mỗi ProductionPlan gắn với đúng một Supplier, một Production Area, một loại cây trồng và một giống cây trồng | FR-B1-03, FR-B1-09 |
| BR-B1-03 | Mỗi ProductionPlan có một `plan_code` nội bộ duy nhất | FR-B1-09 |
| BR-B1-04 | Loại cây trồng, giống cây trồng và đơn vị tính phải lấy từ danh mục do Farmora quản lý | FR-B1-03, FR-B1-06 |
| BR-B1-05 | Diện tích canh tác của kế hoạch không vượt quá diện tích vùng sản xuất có thể sử dụng | FR-B1-07 |
| BR-B1-06 | Thời gian thu hoạch dự kiến phải nằm trong khoảng thời gian sản xuất đã khai báo | FR-B1-07 |
| BR-B1-07 | Kế hoạch chỉ được lưu khi thỏa toàn bộ ràng buộc B1-VAL01 → B1-VAL10 | FR-B1-07, FR-B1-08 |
| BR-B1-08 | Kế hoạch mới tạo luôn có trạng thái `DRAFT` | FR-B1-09 |
| BR-B1-09 | Thông tin vùng sản xuất hiển thị trong kế hoạch được lấy từ dữ liệu B0, Supplier không chỉnh sửa tại B1 | FR-B1-04 |
| BR-B1-10 | Supplier chịu trách nhiệm về tính trung thực và hợp lý của thông tin kế hoạch đã khai báo | FR-B1-05 |

### 10.2. Điều kiện hoàn tất B1

B1 hoàn tất đối với một kế hoạch sản xuất khi **đồng thời** đáp ứng:

1. ProductionPlan được tạo thành công với `plan_code` duy nhất.
2. ProductionPlan liên kết với Supplier và một Production Area `VERIFIED`.
3. Dữ liệu kế hoạch thỏa toàn bộ ràng buộc B1-VAL01 → B1-VAL10.
4. ProductionPlan ở trạng thái `DRAFT`.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B1-01 | Phân quyền | Supplier chỉ xem và thao tác được kế hoạch sản xuất của chính mình |
| NFR-B1-02 | Khả dụng | Biểu mẫu lập kế hoạch dùng được trên thiết bị di động, do phần lớn nông hộ thao tác qua điện thoại |
| NFR-B1-03 | Khả dụng | Lỗi kiểm tra dữ liệu được hiển thị ngay tại trường tương ứng, bằng ngôn ngữ dễ hiểu với nông hộ |
| NFR-B1-04 | Toàn vẹn dữ liệu | `plan_code` là duy nhất trên toàn hệ thống, kể cả khi nhiều kế hoạch được tạo đồng thời |
| NFR-B1-05 | Kiểm toán | Hệ thống ghi nhận `created_at` và `updated_at` cho mọi ProductionPlan |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B1.1 – Khởi tạo và khai báo kế hoạch sản xuất

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B1-01 | FR-B1-01 | **Given** Supplier đã hoàn tất B0 · **When** vào chức năng quản lý kế hoạch sản xuất · **Then** thấy được chức năng tạo kế hoạch sản xuất mới |
| AC-B1-02 | FR-B1-02 | **Given** Supplier có vùng A `VERIFIED`, vùng B `PENDING_VERIFICATION`, vùng C `REJECTED` · **When** mở danh sách chọn vùng sản xuất · **Then** chỉ vùng A được hiển thị để lựa chọn |
| AC-B1-03 | FR-B1-02 | **Given** vùng X thuộc Supplier khác · **When** Supplier gửi kế hoạch với `production_area_id` của vùng X · **Then** hệ thống từ chối và không tạo kế hoạch |
| AC-B1-04 | FR-B1-03 | **Given** Supplier đã chọn loại cây trồng "Xoài" · **When** mở danh sách giống · **Then** chỉ các giống thuộc "Xoài" được hiển thị |
| AC-B1-05 | FR-B1-04 | **Given** Supplier chọn một vùng sản xuất · **When** vùng được chọn · **Then** tên vùng, địa chỉ và tổng diện tích hiển thị đúng như dữ liệu B0 và không chỉnh sửa được |
| AC-B1-06 | FR-B1-07 | **Given** vùng có diện tích có thể sử dụng là 5 ha · **When** Supplier khai báo diện tích canh tác 6 ha hoặc 0 ha và lưu · **Then** hệ thống báo lỗi tại trường diện tích và không lưu kế hoạch |
| AC-B1-07 | FR-B1-07 | **Given** ngày kết thúc sản xuất trước hoặc bằng ngày bắt đầu sản xuất · **When** lưu · **Then** hệ thống báo lỗi thời gian sản xuất và không lưu kế hoạch |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B1-08 | FR-B1-07 | **Given** thời gian thu hoạch dự kiến nằm ngoài khoảng thời gian sản xuất · **When** lưu · **Then** hệ thống báo lỗi thời gian thu hoạch và không lưu kế hoạch |
| AC-B1-09 | FR-B1-07 | **Given** tổng sản lượng dự kiến ≤ 0 · **When** lưu · **Then** hệ thống báo lỗi sản lượng và không lưu kế hoạch |
| AC-B1-10 | FR-B1-06 | **Given** biểu mẫu kế hoạch · **When** Supplier chọn đơn vị tính · **Then** chỉ các đơn vị thuộc danh mục Farmora được hiển thị; giá trị ngoài danh mục gửi lên bị từ chối |
| AC-B1-11 | FR-B1-08 | **Given** biểu mẫu thiếu trường bắt buộc · **When** lưu · **Then** kế hoạch không được tạo, từng trường thiếu được chỉ rõ và dữ liệu đã nhập được giữ nguyên |
| AC-B1-12 | FR-B1-09 | **Given** dữ liệu hợp lệ · **When** lưu · **Then** ProductionPlan được tạo, có `plan_code` duy nhất, liên kết đúng Supplier và Production Area, trạng thái `DRAFT` |
| AC-B1-13 | FR-B1-10 | **Given** Supplier đã có một kế hoạch · **When** tạo thêm kế hoạch mới hợp lệ · **Then** kế hoạch mới được tạo thành hồ sơ riêng với `plan_code` khác |
| AC-B1-14 | FR-B1-11 | **Given** Supplier không có Production Area nào `VERIFIED` · **When** chọn tạo kế hoạch sản xuất mới · **Then** hệ thống chặn thao tác và thông báo cần hoàn tất xác minh vùng sản xuất tại B0 |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B1-15 | FR-B1-07 | **Given** loại cây trồng không thuộc danh mục hoặc giống không thuộc loại cây đã chọn · **When** lưu · **Then** hệ thống báo lỗi tương ứng và không lưu kế hoạch |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Mỗi ProductionPlan chỉ áp dụng cho một loại cây trồng và một giống cây trồng |
| A-02 | B1-VAL02 "phù hợp với vùng sản xuất" được hiểu là loại cây trồng đã khai báo trong ProductionAreaCrop của vùng tại B0 |
| A-03 | B1-VAL04 "diện tích có thể sử dụng" được hiểu là tổng diện tích vùng trừ diện tích của các kế hoạch khác trên cùng vùng có thời gian sản xuất chồng lấn |
| A-04 | Ngày bắt đầu gieo trồng/xuống giống là trường bắt buộc (tài liệu nguồn không ghi "nếu có" cho trường này) |
| A-05 | B1-VAL07 được hiểu: `production_start_date` ≤ ngày gieo trồng ≤ `expected_harvest_start` ≤ `expected_harvest_end` ≤ `production_end_date` |
| A-06 | Danh mục cây trồng, giống, mùa vụ, phương thức canh tác, hình thức sản xuất và đơn vị đo lường do Farmora quản trị |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | B1 phụ thuộc kết quả B0: chỉ Production Area `VERIFIED` mới được dùng để lập kế hoạch |
| C-02 | Sản lượng và thời gian trong kế hoạch là **dự kiến**, không phải cam kết cung ứng |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Ngày gieo trồng, thời gian sinh trưởng, thông tin kỹ thuật và yếu tố ảnh hưởng sản lượng có trên biểu mẫu nhưng chưa có field trong ProductionPlan. Bổ sung field riêng hay gộp vào `notes`? | Mục 8.1, FR-B1-05 |
| Q-02 | Loại cây trồng trong kế hoạch có bắt buộc phải nằm trong danh sách cây trồng đã khai báo cho vùng tại B0 không? | B1-VAL02 |
| Q-03 | "Diện tích vùng sản xuất có thể sử dụng" tính theo tổng diện tích vùng hay trừ diện tích các kế hoạch khác đang chồng lấn thời gian? | B1-VAL04 |
| Q-04 | Quy tắc hợp lệ của năm sản xuất (được phép năm quá khứ không?) và danh mục mùa vụ cụ thể? | B1-VAL05 |
| Q-05 | Vòng đời đầy đủ của ProductionPlan sau `DRAFT` (xác nhận, công bố, hủy, hoàn thành) được đặc tả ở quy trình nào? | Mục 9 |
| Q-06 | Supplier có được chỉnh sửa hoặc xóa kế hoạch ở trạng thái `DRAFT` không? | Phạm vi B1 |
| Q-07 | Định dạng `plan_code` (tiền tố, cấu trúc) có cần chứa thông tin vùng, năm hoặc mùa vụ không? | FR-B1-09 |
| Q-08 | Có cho phép nhiều kế hoạch cùng loại cây, cùng vùng, cùng mùa vụ trong một năm không (kiểm tra trùng lặp)? | FR-B1-10 |
| Q-09 | Khi Production Area chuyển khỏi trạng thái `VERIFIED` (ví dụ do chỉnh sửa – Q-07 của B0), các kế hoạch `DRAFT` liên quan xử lý thế nào? | BR-B1-01 |
