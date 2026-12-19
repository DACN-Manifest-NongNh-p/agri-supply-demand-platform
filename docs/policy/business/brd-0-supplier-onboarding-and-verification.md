---
# Generated from farmora_docs/analysis/0. analysis_supplier_onboarding_and_verification.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-0-supplier-onboarding-and-verification
title: "Quy trình B0. Xác minh nhà cung cấp và vùng sản xuất"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-13
status: "Draft – chờ review"
---

# Quy trình B0. Xác minh nhà cung cấp và vùng sản xuất

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B0 – Xác minh nhà cung cấp và vùng sản xuất** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động nghiệp vụ mà mỗi tác nhân thực hiện.
- Yêu cầu hệ thống phải đáp ứng.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

### 1.2. Bối cảnh

Farmora quản lý nguồn cung theo từng lô hàng (Supply Lot) và cam kết truy xuất được nguồn gốc của từng lô. Để làm được điều này, mọi lô hàng phải gắn với:

1. Một **chủ thể chịu trách nhiệm** đã được xác minh danh tính (Supplier).
2. Một **vùng sản xuất** đã được xác minh (Production Area).

B0 là quy trình đầu vào bắt buộc trước khi nhà cung cấp tham gia các quy trình B1, B2 và đăng bán Supply Lot.

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-01 | Bảo đảm mọi nguồn cung trên Farmora có chủ thể chịu trách nhiệm rõ ràng | 100% Supply Lot được đăng bán thuộc Supplier có danh tính `VERIFIED` |
| BO-02 | Bảo đảm mọi Supply Lot truy xuất được về một vùng sản xuất cụ thể | 100% Supply Lot gắn với Production Area `VERIFIED` |
| BO-03 | Giảm rào cản gia nhập cho nhà cung cấp | Supplier sử dụng được chức năng cơ bản ngay sau khi đăng ký, chưa cần xác minh |
| BO-04 | Minh bạch và kiểm toán được quá trình xác minh | 100% quyết định xác minh có người thực hiện, thời điểm, kết quả và lý do |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B0.1 | Đăng ký nhà cung cấp | Tạo tài khoản, chọn loại hình, tạo hồ sơ Supplier |
| B0.2 | Xác minh danh tính nhà cung cấp | Thu thập giấy tờ định danh, kiểm tra tự động, Coordinator xét duyệt |
| B0.3 | Khai báo vùng sản xuất | Khai báo thông tin vùng, cây trồng, mùa vụ, PUC, tài liệu bằng chứng |
| B0.4 | Xác minh vùng sản xuất | Kiểm tra tự động, Coordinator xét duyệt, kiểm tra thực tế khi cần |

### 3.2. Ngoài phạm vi

- Cấp Mã số vùng trồng (PUC), chứng nhận pháp lý hoặc chứng nhận chất lượng. Đây là thẩm quyền của cơ quan nhà nước; Farmora chỉ ghi nhận và kiểm tra.
- Lập kế hoạch sản xuất (B1), tạo Supply Lot (B2) và các quy trình sau.
- Quy trình nghiệp vụ chi tiết của việc kiểm tra thực tế tại vùng sản xuất. B0 chỉ ghi nhận quyết định tổ chức kiểm tra và kết quả.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B0 |
|---|---|---|
| **Supplier** (Nhà cung cấp) | Người dùng | Đăng ký tài khoản; cung cấp thông tin định danh; khai báo vùng sản xuất; tải lên tài liệu; phản hồi yêu cầu bổ sung. Chịu trách nhiệm về tính trung thực của thông tin |
| **Farmora System** | Hệ thống | Tiếp nhận dữ liệu; kiểm tra tính đầy đủ, định dạng và trùng lặp; tạo hồ sơ và sinh mã; điều phối hàng đợi xác minh; quản lý trạng thái; lưu lịch sử |
| **Coordinator** (Điều phối viên) | Người dùng nội bộ | Xét duyệt hồ sơ danh tính và vùng sản xuất; yêu cầu bổ sung; đề xuất kiểm tra thực tế; ghi nhận kết quả và lý do |
| **Đối tác kiểm tra thực tế** | Bên ngoài / được ủy quyền | Thực hiện kiểm tra tại vùng sản xuất khi được Farmora chỉ định |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| SupplierProfile | Hồ sơ nhà cung cấp, chứa thông tin liên hệ, loại hình và thông tin định danh |
| Production Area | Vùng sản xuất mà Supplier sở hữu, quản lý hoặc trực tiếp canh tác |
| ProductionAreaCrop | Thông tin một loại cây trồng tại một vùng sản xuất |
| VerificationDocument | Tài liệu hoặc bằng chứng được tải lên để phục vụ xác minh |
| `area_code` | Mã định danh nội bộ duy nhất do Farmora sinh cho mỗi Production Area |
| PUC | Mã số vùng trồng (Production Unit Code) do cơ quan có thẩm quyền cấp; không bắt buộc |
| Hàng đợi xác minh | Danh sách hồ sơ đang chờ Coordinator xét duyệt |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

Quy trình diễn ra **tuần tự**: Supplier phải hoàn tất xác minh danh tính (B0.2) và đạt trạng thái `VERIFIED` rồi mới được khai báo và xác minh vùng sản xuất (B0.3–B0.4) (BR-B0-14). Sau khi đã xác minh, trạng thái danh tính và trạng thái từng vùng sản xuất vẫn được quản lý riêng (BR-B0-10).

### 6.2. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Người dùng có số điện thoại hoặc email hợp lệ và truy cập được nền tảng |
| Hậu điều kiện (thành công) | Supplier có danh tính `VERIFIED` và ít nhất một Production Area `VERIFIED` |
| Hậu điều kiện (chưa hoàn tất) | Supplier vẫn có tài khoản và dùng được chức năng cơ bản, nhưng không được đăng bán Supply Lot |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B0-xx` là yêu cầu chức năng. Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B0.1 – Đăng ký nhà cung cấp

**Mục tiêu:** Tiếp nhận thông tin ban đầu và tạo hồ sơ nhà cung cấp.

**Tác nhân:** Supplier, Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập Farmora, chọn đăng ký tài khoản |
| 2 | Supplier | Nhập họ tên, số điện thoại, email, mật khẩu |
| 3 | Supplier | Chọn loại hình: Cá nhân/hộ nông dân, Hộ kinh doanh, Hợp tác xã, Doanh nghiệp |
| 4 | System | Hiển thị biểu mẫu hồ sơ tương ứng với loại hình |
| 5 | Supplier | Nhập tên cá nhân/tổ chức, địa chỉ, người đại diện (nếu có) và gửi |
| 6 | System | Kiểm tra trường bắt buộc, định dạng, trùng lặp |
| 7 | System | Tạo tài khoản và SupplierProfile, đặt trạng thái danh tính `PENDING_VERIFICATION` |
| 8 | Supplier | Truy cập nền tảng, tiếp tục hoàn thiện xác minh |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0.1-E1 | Thiếu trường bắt buộc hoặc sai định dạng | Không tạo hồ sơ; chỉ rõ từng trường lỗi |
| B0.1-E2 | Phát hiện trùng lặp với hồ sơ đã tồn tại | Không tạo hồ sơ mới; thông báo cho Supplier |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0-01 | Hệ thống cho phép Supplier đăng ký tài khoản bằng họ tên, số điện thoại, email và mật khẩu | Must |
| FR-B0-02 | Hệ thống cho phép chọn một trong bốn loại hình nhà cung cấp và hiển thị biểu mẫu tương ứng | Must |
| FR-B0-03 | Hệ thống kiểm tra trường bắt buộc, định dạng dữ liệu và trùng lặp hồ sơ trước khi tạo tài khoản | Must |
| FR-B0-04 | Hệ thống tạo tài khoản và SupplierProfile với trạng thái danh tính `PENDING_VERIFICATION` | Must |
| FR-B0-05 | Supplier đã đăng ký nhưng chưa xác minh vẫn đăng nhập và dùng được chức năng cơ bản | Must |

**Đầu ra:** Tài khoản Supplier · SupplierProfile · Trạng thái danh tính `PENDING_VERIFICATION`.

### 7.2. B0.2 – Xác minh danh tính nhà cung cấp

**Mục tiêu:** Xác minh tính chính xác của thông tin định danh để chủ thể tham gia có thông tin rõ ràng và truy xuất được khi phát sinh giao dịch.

**Tác nhân:** Supplier, Farmora System, Coordinator.

**Thông tin và tài liệu theo loại hình**

| Loại hình | Thông tin và tài liệu |
|---|---|
| Cá nhân/hộ nông dân | Họ tên, số CCCD hoặc giấy tờ định danh hợp lệ, địa chỉ liên hệ |
| Hộ kinh doanh | Tên hộ kinh doanh, mã số thuế (nếu có), giấy chứng nhận đăng ký hộ kinh doanh (nếu có), người đại diện |
| Hợp tác xã | Tên hợp tác xã, mã số thuế, giấy chứng nhận đăng ký hợp tác xã, người đại diện |
| Doanh nghiệp | Tên pháp lý, mã số doanh nghiệp, mã số thuế, giấy chứng nhận đăng ký doanh nghiệp, người đại diện |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Vào hồ sơ, chọn chức năng xác minh danh tính |
| 2 | System | Hiển thị danh sách thông tin và giấy tờ cần nộp theo loại hình |
| 3 | Supplier | Bổ sung thông tin định danh, tải tài liệu, gửi hồ sơ |
| 4 | System | Kiểm tra tự động: trường bắt buộc, định dạng và khả năng đọc tài liệu, đối chiếu khai báo với tài liệu, trùng lặp |
| 5 | System | Chuyển hồ sơ đạt kiểm tra tự động vào hàng đợi của Coordinator |
| 6 | Coordinator | Kiểm tra thông tin, đối chiếu tài liệu, đánh giá tính nhất quán |
| 7 | Coordinator | Ra quyết định: Đạt / Cần bổ sung / Từ chối |
| 8 | System | Cập nhật trạng thái, lưu kết quả và lịch sử xử lý |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0.2-A1 | Coordinator yêu cầu bổ sung | Gửi yêu cầu nêu rõ nội dung cần sửa hoặc tài liệu cần nộp; Supplier cập nhật và gửi lại; Coordinator xét duyệt lại |
| B0.2-A2 | Coordinator từ chối | Ghi nhận lý do; trạng thái `REJECTED` |
| B0.2-E1 | Hồ sơ không đạt kiểm tra tự động | Không chuyển cho Coordinator; trả về Supplier kèm lý do để chỉnh sửa *(giả định – xem A-03)* |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0-06 | Hệ thống hiển thị danh mục thông tin và giấy tờ cần nộp theo đúng loại hình nhà cung cấp | Must |
| FR-B0-07 | Supplier tải lên được tài liệu định danh và liên kết chúng với SupplierProfile | Must |
| FR-B0-08 | Hệ thống kiểm tra tự động trường bắt buộc, định dạng và khả năng đọc tài liệu, trùng lặp hồ sơ, và đối chiếu thông tin khai báo với tài liệu | Must |
| FR-B0-09 | Chỉ hồ sơ đạt kiểm tra tự động mới được chuyển vào hàng đợi xác minh của Coordinator | Must |
| FR-B0-10 | Coordinator ghi nhận được một trong ba quyết định: Đạt, Cần bổ sung, Từ chối | Must |
| FR-B0-11 | Khi yêu cầu bổ sung, Coordinator phải nêu nội dung cần chỉnh sửa hoặc tài liệu cần cung cấp; Supplier nhận được thông báo và gửi lại được hồ sơ | Must |
| FR-B0-12 | Khi Coordinator xác nhận đạt, trạng thái danh tính chuyển thành `VERIFIED` | Must |
| FR-B0-13 | Khi từ chối, hệ thống bắt buộc nhập lý do và chuyển trạng thái thành `REJECTED` | Must |

**Đầu ra:** Hồ sơ định danh · Tài liệu xác minh được liên kết · Lịch sử xử lý · Trạng thái danh tính cập nhật.

### 7.3. B0.3 – Khai báo vùng sản xuất

**Mục tiêu:** Thu thập thông tin vùng sản xuất làm cơ sở xác định nguồn gốc của nguồn cung được đăng bán.

**Tác nhân:** Supplier, Farmora System.

**Tiền điều kiện:** Danh tính Supplier ở trạng thái `VERIFIED` (hoàn tất B0.2).

**Thông tin cần khai báo**

| Nhóm | Trường thông tin | Bắt buộc |
|---|---|---|
| Thông tin vùng | Tên vùng sản xuất | Có |
| | Tỉnh/thành phố, xã/phường, địa chỉ chi tiết | Có |
| | Tọa độ hoặc vị trí chọn trên bản đồ | Có |
| | Ranh giới vùng sản xuất | Không |
| | Tổng diện tích | Có |
| | Quyền sở hữu hoặc hình thức quản lý, canh tác | Có |
| Cây trồng (mỗi loại) | Loại cây, giống, diện tích canh tác, phương thức canh tác, mùa vụ, thời gian gieo trồng dự kiến, thời gian thu hoạch dự kiến, sản lượng dự kiến | Có |
| Mã vùng trồng | PUC | Không |
| Tài liệu | Chứng minh quyền sử dụng/quản lý (nếu có); hình ảnh thực tế; chứng minh hoạt động canh tác; chứng nhận tiêu chuẩn sản xuất (nếu có); chứng minh PUC (bắt buộc nếu khai báo PUC) | Theo điều kiện |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Vào chức năng quản lý vùng sản xuất, chọn tạo hồ sơ mới |
| 2 | System | Hiển thị biểu mẫu khai báo |
| 3 | Supplier | Nhập thông tin vùng, thông tin từng loại cây trồng, PUC (nếu có) |
| 4 | Supplier | Tải tài liệu, bằng chứng và gửi hồ sơ |
| 5 | System | Kiểm tra: trường bắt buộc; định dạng tọa độ và địa chỉ; tổng diện tích canh tác ≤ tổng diện tích vùng; cây trồng và mùa vụ đầy đủ; tài liệu truy cập được và đúng định dạng |
| 6 | System | Tạo Production Area, sinh `area_code`, liên kết với Supplier |
| 7 | System | Đặt trạng thái vùng `PENDING_VERIFICATION` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0.3-A1 | Supplier chưa có PUC | Bỏ qua trường PUC; hồ sơ vẫn được tạo |
| B0.3-E1 | Dữ liệu không hợp lệ (thiếu trường, sai định dạng, diện tích vượt quá, tài liệu lỗi) | Không tạo hồ sơ; chỉ rõ từng lỗi để Supplier sửa |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0-14 | Supplier tạo được nhiều hồ sơ vùng sản xuất | Must |
| FR-B0-15 | Hệ thống cho phép xác định vị trí bằng tọa độ hoặc chọn trên bản đồ, và khai báo ranh giới (tùy chọn) | Must |
| FR-B0-16 | Supplier khai báo được một hoặc nhiều loại cây trồng cho mỗi vùng, đủ các trường thông tin ở bảng trên | Must |
| FR-B0-17 | Trường PUC là tùy chọn; nếu khai báo PUC thì bắt buộc tải tài liệu chứng minh PUC | Must |
| FR-B0-18 | Hệ thống từ chối hồ sơ có tổng diện tích canh tác vượt quá tổng diện tích vùng sản xuất | Must |
| FR-B0-19 | Hệ thống kiểm tra tài liệu đính kèm truy cập được và đúng định dạng cho phép | Must |
| FR-B0-20 | Khi dữ liệu hợp lệ, hệ thống tạo Production Area, sinh `area_code` duy nhất, liên kết với Supplier và đặt trạng thái `PENDING_VERIFICATION` | Must |

**Đầu ra:** ProductionArea · ProductionAreaCrop · VerificationDocument · Trạng thái vùng `PENDING_VERIFICATION`.

### 7.4. B0.4 – Xác minh vùng sản xuất

**Mục tiêu:** Đánh giá tính nhất quán, độ tin cậy và khả năng truy xuất của vùng sản xuất trước khi dùng làm nguồn gốc cho Supply Lot.

**Tác nhân:** Farmora System, Coordinator, Supplier, Đối tác kiểm tra thực tế.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Kiểm tra tự động: tính đầy đủ; địa chỉ và tọa độ hợp lệ; diện tích hợp lý; nhất quán giữa cây trồng, giống, mùa vụ, sản lượng; dấu hiệu trùng lặp vùng; sự hiện diện và tính nhất quán của tài liệu; thông tin PUC (nếu có) |
| 2 | System | Đưa hồ sơ vào hàng đợi xác minh của Coordinator kèm kết quả kiểm tra tự động |
| 3 | Coordinator | Xem toàn bộ thông tin vùng, cây trồng và bằng chứng |
| 4 | Coordinator | Đối chiếu và đánh giá: vị trí, đặc điểm nhận diện; tính hợp lý của diện tích và canh tác; mối liên hệ Supplier – vùng; nhất quán cây trồng – mùa vụ; tính hợp lệ của PUC |
| 5 | Coordinator | Ra quyết định: `VERIFIED` / `NEEDS_ADDITIONAL_INFORMATION` / `REJECTED` |
| 6 | System | Lưu kết quả, thời điểm, người thực hiện và bằng chứng đã dùng |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0.4-A1 | Chưa đủ cơ sở xác minh | Trạng thái `NEEDS_ADDITIONAL_INFORMATION`; gửi yêu cầu nêu rõ nội dung chưa rõ và loại bằng chứng cần nộp; Supplier cập nhật, gửi lại; Coordinator xét duyệt lại |
| B0.4-A2 | Rủi ro cao hoặc không xác minh đủ qua tài liệu | Farmora tổ chức kiểm tra thực tế qua nhân sự hoặc đối tác được ủy quyền; kết quả được đính kèm hồ sơ trước khi Coordinator ra quyết định |
| B0.4-A3 | Hồ sơ không đáp ứng yêu cầu | Trạng thái `REJECTED`, bắt buộc ghi lý do |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0-21 | Hệ thống thực hiện bộ kiểm tra tự động cho vùng sản xuất và hiển thị kết quả cho Coordinator | Must |
| FR-B0-22 | Hệ thống phát hiện và gắn cờ hồ sơ vùng sản xuất có dấu hiệu trùng lặp | Must |
| FR-B0-23 | Coordinator xem được trong một màn hình toàn bộ thông tin vùng, cây trồng, tài liệu và kết quả kiểm tra tự động | Should |
| FR-B0-24 | Coordinator cập nhật được ba trạng thái: `VERIFIED`, `NEEDS_ADDITIONAL_INFORMATION`, `REJECTED` | Must |
| FR-B0-25 | Khi `NEEDS_ADDITIONAL_INFORMATION`, yêu cầu phải nêu nội dung chưa rõ và loại bằng chứng cần nộp; Supplier được thông báo và gửi lại được hồ sơ | Must |
| FR-B0-26 | Coordinator ghi nhận được việc chỉ định kiểm tra thực tế và kết quả kiểm tra thực tế | Should |
| FR-B0-27 | Mỗi Production Area được xác minh độc lập; kết quả của vùng này không ảnh hưởng đến vùng khác | Must |
| FR-B0-28 | PUC chỉ hiển thị là "đã xác minh" khi Coordinator đã kiểm tra và ghi nhận kết quả phù hợp | Must |

**Đầu ra:** Production Area đã kiểm tra · Kết quả xác minh · Trạng thái cập nhật · Lịch sử và bằng chứng xác minh.

### 7.5. Yêu cầu xuyên suốt B0

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0-29 | Hệ thống lưu lịch sử mọi quyết định xác minh: người thực hiện, thời điểm, kết quả, lý do từ chối hoặc nội dung yêu cầu bổ sung | Must |
| FR-B0-30 | Hệ thống chặn chức năng đăng bán Supply Lot khi danh tính Supplier chưa `VERIFIED` | Must |
| FR-B0-31 | Hệ thống chặn việc chọn một Production Area chưa `VERIFIED` làm nguồn gốc cho Supply Lot | Must |
| FR-B0-32 | Hệ thống xác định và hiển thị cho Supplier trạng thái hoàn tất B0 theo bốn điều kiện tại mục 10.2 | Should |
| FR-B0-33 | Hệ thống gửi thông báo cho Supplier khi trạng thái xác minh danh tính hoặc vùng sản xuất thay đổi | Should |
| FR-B0-34 | Hệ thống chỉ cho phép Supplier khai báo vùng sản xuất khi danh tính đã ở trạng thái `VERIFIED` | Must |

## 8. Dữ liệu nghiệp vụ

| Đối tượng | Thuộc tính chính | Quan hệ |
|---|---|---|
| **SupplierAccount** | id, họ tên người đăng ký, số điện thoại, email, mật khẩu (đã băm) | 1–1 SupplierProfile |
| **SupplierProfile** | id, loại hình, tên cá nhân/tổ chức, địa chỉ, người đại diện, mã số thuế/mã số doanh nghiệp, số giấy tờ định danh, `identity_status` | 1–n VerificationDocument · 1–n ProductionArea |
| **ProductionArea** | id, `area_code`, tên vùng, tỉnh/thành, xã/phường, địa chỉ chi tiết, tọa độ, ranh giới, tổng diện tích, hình thức sở hữu/quản lý, PUC, `puc_verified`, `area_status` | n–1 SupplierProfile · 1–n ProductionAreaCrop · 1–n VerificationDocument |
| **ProductionAreaCrop** | id, loại cây, giống, diện tích canh tác, phương thức canh tác, mùa vụ, thời gian gieo trồng dự kiến, thời gian thu hoạch dự kiến, sản lượng dự kiến | n–1 ProductionArea |
| **VerificationDocument** | id, loại tài liệu, tệp, thời điểm tải lên, đối tượng liên kết (Supplier/Area) | n–1 SupplierProfile hoặc ProductionArea |
| **VerificationRecord** | id, đối tượng xác minh, quyết định, lý do / nội dung yêu cầu, người thực hiện, thời điểm, tài liệu đã sử dụng, có kiểm tra thực tế hay không | n–1 SupplierProfile hoặc ProductionArea |

## 9. Vòng đời trạng thái

### 9.1. Trạng thái danh tính Supplier

Tài liệu nguồn chỉ nêu ba trạng thái `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED` cho danh tính. Trạng thái `NEEDS_ADDITIONAL_INFORMATION` được **đề xuất** để thống nhất với B0.4 – xem Q-01.

### 9.2. Trạng thái Production Area

| Trạng thái | Ý nghĩa | Dùng làm nguồn gốc Supply Lot? |
|---|---|---|
| `PENDING_VERIFICATION` | Chờ xác minh | Không |
| `NEEDS_ADDITIONAL_INFORMATION` | Cần Supplier bổ sung | Không |
| `VERIFIED` | Đáp ứng yêu cầu xác minh nội bộ của Farmora | **Có** |
| `REJECTED` | Không đáp ứng yêu cầu xác minh | Không |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B0-01 | Supplier được đăng ký tài khoản và dùng chức năng cơ bản trước khi hoàn tất xác minh | FR-B0-05 |
| BR-B0-02 | Supplier phải hoàn tất xác minh danh tính trước khi được đăng bán Supply Lot | FR-B0-30 |
| BR-B0-03 | Supplier phải khai báo ít nhất một Production Area trước khi tạo Supply Lot | FR-B0-31 |
| BR-B0-04 | Mỗi Production Area có một `area_code` nội bộ duy nhất | FR-B0-20 |
| BR-B0-05 | PUC không bắt buộc với mọi Production Area | FR-B0-17 |
| BR-B0-06 | PUC chỉ hiển thị "đã xác minh" khi Farmora đã kiểm tra và ghi nhận kết quả phù hợp | FR-B0-28 |
| BR-B0-07 | Một Supplier có thể khai báo nhiều Production Area; mỗi vùng được xác minh độc lập | FR-B0-14, FR-B0-27 |
| BR-B0-08 | Supplier chịu trách nhiệm về tính chính xác và trung thực của thông tin, tài liệu đã cung cấp | FR-B0-07, FR-B0-16 |
| BR-B0-09 | Farmora lưu lịch sử xác minh: người thực hiện, thời điểm, kết quả, lý do từ chối hoặc yêu cầu bổ sung | FR-B0-29 |
| BR-B0-10 | Trạng thái xác minh danh tính và trạng thái xác minh Production Area được quản lý độc lập | FR-B0-12, FR-B0-24 |
| BR-B0-11 | Xác minh của Farmora không thay thế việc cấp mã số vùng trồng, chứng nhận pháp lý hoặc chất lượng của cơ quan có thẩm quyền | FR-B0-28 |
| BR-B0-12 | Production Area chưa `VERIFIED` không được dùng làm nguồn gốc cho Supply Lot | FR-B0-31 |

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B0-13 | Tổng diện tích canh tác của các cây trồng không vượt quá tổng diện tích vùng sản xuất | FR-B0-18 |
| BR-B0-14 | Supplier chỉ được khai báo vùng sản xuất (B0.3) sau khi danh tính đã được xác minh (`VERIFIED`) | FR-B0-34 |

### 10.2. Điều kiện hoàn tất B0

B0 hoàn tất đối với một Supplier khi **đồng thời** đáp ứng:

1. Tài khoản Supplier đã được tạo thành công.
2. Danh tính Supplier ở trạng thái `VERIFIED`.
3. Supplier đã khai báo ít nhất một Production Area.
4. Ít nhất một Production Area ở trạng thái `VERIFIED`.

Các vùng sản xuất chưa được xác minh vẫn tiếp tục được bổ sung và xử lý độc lập, nhưng không được dùng làm nguồn gốc cho Supply Lot cho đến khi hoàn tất xác minh.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B0-01 | Bảo mật | Giấy tờ định danh (CCCD, giấy phép kinh doanh…) và thông tin cá nhân chỉ được truy cập bởi chính Supplier và Coordinator có quyền xét duyệt |
| NFR-B0-02 | Bảo mật | Mật khẩu được lưu dưới dạng băm, không lưu dạng rõ |
| NFR-B0-02 | Kiểm toán | Lịch sử xác minh không được sửa hoặc xóa sau khi đã ghi nhận |
| NFR-B0-03 | Phân quyền | Chỉ tài khoản vai trò Coordinator được ra quyết định xác minh |
| NFR-B0-04 | Khả dụng | Biểu mẫu khai báo dùng được trên thiết bị di động, do phần lớn nông hộ thao tác qua điện thoại |
| NFR-B0-05 | Tuân thủ | Việc thu thập và xử lý dữ liệu cá nhân tuân thủ quy định pháp luật Việt Nam về bảo vệ dữ liệu cá nhân |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B0.1 – Đăng ký nhà cung cấp

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0-01 | FR-B0-01 | **Given** người dùng nhập đủ họ tên, số điện thoại, email, mật khẩu hợp lệ · **When** gửi đăng ký · **Then** hệ thống chuyển sang bước chọn loại hình nhà cung cấp |
| AC-B0-02 | FR-B0-02 | **Given** đã nhập thông tin liên hệ hợp lệ · **When** chọn từng loại hình (Cá nhân/hộ nông dân, Hộ kinh doanh, Hợp tác xã, Doanh nghiệp) · **Then** hệ thống hiển thị đúng biểu mẫu tương ứng với loại hình đó |
| AC-B0-03 | FR-B0-03 | **Given** biểu mẫu thiếu trường bắt buộc hoặc sai định dạng · **When** gửi · **Then** hồ sơ không được tạo và từng trường lỗi được chỉ rõ |
| AC-B0-04 | FR-B0-03 | **Given** thông tin trùng với một hồ sơ Supplier đã tồn tại · **When** gửi · **Then** hệ thống không tạo hồ sơ mới và thông báo trùng lặp |
| AC-B0-05 | FR-B0-04 | **Given** dữ liệu hợp lệ · **When** gửi · **Then** tài khoản và SupplierProfile được tạo, trạng thái danh tính là `PENDING_VERIFICATION` |
| AC-B0-06 | FR-B0-05 | **Given** Supplier có danh tính `PENDING_VERIFICATION` · **When** đăng nhập · **Then** truy cập được chức năng cơ bản nhưng không thấy hoặc không dùng được chức năng đăng bán Supply Lot |

### 12.2. B0.2 – Xác minh danh tính

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0-07 | FR-B0-06 | **Given** Supplier thuộc một loại hình · **When** mở chức năng xác minh danh tính · **Then** danh mục giấy tờ hiển thị khớp với bảng tại mục 7.2 cho đúng loại hình đó |
| AC-B0-08 | FR-B0-07 | **Given** Supplier tải tài liệu hợp lệ · **When** gửi hồ sơ · **Then** tài liệu được lưu và liên kết với SupplierProfile |
| AC-B0-09 | FR-B0-08, FR-B0-09 | **Given** hồ sơ có tài liệu không đọc được hoặc thông tin khai báo không khớp tài liệu · **When** gửi · **Then** hồ sơ không vào hàng đợi Coordinator và Supplier nhận được lý do |
| AC-B0-10 | FR-B0-09 | **Given** hồ sơ đạt kiểm tra tự động · **When** gửi · **Then** hồ sơ xuất hiện trong hàng đợi xác minh của Coordinator |
| AC-B0-11 | FR-B0-11 | **Given** Coordinator chọn "Cần bổ sung" · **When** lưu quyết định mà không nhập nội dung yêu cầu · **Then** hệ thống không cho lưu |
| AC-B0-12 | FR-B0-11 | **Given** Coordinator đã gửi yêu cầu bổ sung · **When** Supplier cập nhật và gửi lại · **Then** hồ sơ quay lại hàng đợi Coordinator kèm lịch sử lần trước |
| AC-B0-13 | FR-B0-12 | **Given** Coordinator xác nhận đạt · **When** lưu quyết định · **Then** trạng thái danh tính là `VERIFIED` và Supplier được thông báo |
| AC-B0-14 | FR-B0-13 | **Given** Coordinator chọn từ chối · **When** lưu mà không nhập lý do · **Then** hệ thống không cho lưu; khi có lý do thì trạng thái là `REJECTED` |

### 12.3. B0.3 – Khai báo vùng sản xuất

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0-15 | FR-B0-14 | **Given** Supplier đã có một Production Area · **When** tạo thêm vùng mới · **Then** vùng mới được tạo thành hồ sơ riêng với `area_code` khác |
| AC-B0-16 | FR-B0-15 | **Given** biểu mẫu vùng sản xuất · **When** Supplier chọn vị trí trên bản đồ hoặc nhập tọa độ · **Then** vị trí được lưu và hiển thị lại đúng |
| AC-B0-17 | FR-B0-16 | **Given** một vùng sản xuất · **When** Supplier khai báo hai loại cây trồng · **Then** cả hai được lưu thành hai ProductionAreaCrop độc lập với đủ trường thông tin |
| AC-B0-18 | FR-B0-17 | **Given** Supplier không nhập PUC · **When** gửi hồ sơ hợp lệ · **Then** hồ sơ vẫn được tạo |
| AC-B0-19 | FR-B0-17 | **Given** Supplier nhập PUC nhưng không tải tài liệu chứng minh PUC · **When** gửi · **Then** hệ thống báo thiếu tài liệu và không tạo hồ sơ |
| AC-B0-20 | FR-B0-18 | **Given** tổng diện tích vùng là 5 ha · **When** tổng diện tích canh tác các cây trồng là 6 ha · **Then** hệ thống báo lỗi và không tạo hồ sơ |
| AC-B0-21 | FR-B0-19 | **Given** tài liệu đính kèm sai định dạng hoặc không mở được · **When** gửi · **Then** hệ thống chỉ rõ tài liệu lỗi và không tạo hồ sơ |
| AC-B0-22 | FR-B0-20 | **Given** dữ liệu hợp lệ · **When** gửi · **Then** Production Area được tạo, có `area_code` duy nhất, liên kết đúng Supplier, trạng thái `PENDING_VERIFICATION` |

### 12.4. B0.4 – Xác minh vùng sản xuất

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0-23 | FR-B0-21, FR-B0-23 | **Given** một hồ sơ vùng `PENDING_VERIFICATION` · **When** Coordinator mở hồ sơ · **Then** thấy đủ thông tin vùng, cây trồng, tài liệu và kết quả từng hạng mục kiểm tra tự động |
| AC-B0-24 | FR-B0-22 | **Given** hai hồ sơ vùng có tọa độ hoặc thông tin trùng khớp · **When** hồ sơ thứ hai được gửi · **Then** hồ sơ này bị gắn cờ trùng lặp khi đến tay Coordinator |
| AC-B0-25 | FR-B0-24, FR-B0-25 | **Given** Coordinator chọn `NEEDS_ADDITIONAL_INFORMATION` · **When** lưu · **Then** bắt buộc có nội dung yêu cầu và loại bằng chứng cần nộp; Supplier nhận được thông báo |
| AC-B0-26 | FR-B0-25 | **Given** vùng ở `NEEDS_ADDITIONAL_INFORMATION` · **When** Supplier bổ sung và gửi lại · **Then** vùng trở về `PENDING_VERIFICATION` và vào lại hàng đợi |
| AC-B0-27 | FR-B0-26 | **Given** hồ sơ rủi ro cao · **When** Coordinator chỉ định kiểm tra thực tế · **Then** hồ sơ ghi nhận việc chỉ định, và kết quả kiểm tra thực tế được đính kèm trước khi ra quyết định cuối |
| AC-B0-28 | FR-B0-27 | **Given** Supplier có hai vùng · **When** vùng A bị `REJECTED` · **Then** trạng thái vùng B không thay đổi |
| AC-B0-29 | FR-B0-28 | **Given** vùng có khai báo PUC · **When** Coordinator chưa ghi nhận kết quả kiểm tra PUC · **Then** PUC không được hiển thị là "đã xác minh" ở bất kỳ màn hình nào |

### 12.5. Yêu cầu xuyên suốt

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0-30 | FR-B0-29 | **Given** bất kỳ quyết định xác minh nào · **When** được lưu · **Then** lịch sử ghi đủ người thực hiện, thời điểm, kết quả và lý do/nội dung yêu cầu; bản ghi không chỉnh sửa được |
| AC-B0-31 | FR-B0-30 | **Given** danh tính Supplier khác `VERIFIED` · **When** Supplier cố đăng bán Supply Lot · **Then** hệ thống chặn và hiển thị điều kiện còn thiếu |
| AC-B0-32 | FR-B0-31 | **Given** Supplier có vùng `VERIFIED` và vùng `PENDING_VERIFICATION` · **When** chọn nguồn gốc cho Supply Lot · **Then** chỉ vùng `VERIFIED` được phép chọn |
| AC-B0-33 | FR-B0-32 | **Given** Supplier có danh tính `VERIFIED` và ít nhất một vùng `VERIFIED` · **When** xem hồ sơ · **Then** hệ thống hiển thị B0 đã hoàn tất và cho phép vào B1/B2 |
| AC-B0-34 | FR-B0-33 | **Given** trạng thái danh tính hoặc vùng thay đổi · **When** thay đổi được lưu · **Then** Supplier nhận thông báo kèm trạng thái mới |
| AC-B0-35 | FR-B0-34 | **Given** danh tính Supplier ở trạng thái `PENDING_VERIFICATION`, `NEEDS_ADDITIONAL_INFORMATION` hoặc `REJECTED` · **When** Supplier mở chức năng tạo vùng sản xuất · **Then** hệ thống chặn thao tác và thông báo cần hoàn tất xác minh danh tính trước |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Mỗi Supplier có một loại hình duy nhất tại một thời điểm |
| A-02 | Đối với Production Area, một hồ sơ chỉ thuộc về một Supplier |
| A-03 | Hồ sơ danh tính không đạt kiểm tra tự động được trả về Supplier kèm lý do, không chuyển cho Coordinator (tài liệu nguồn chỉ mô tả trường hợp đạt) |
| A-04 | Kiểm tra thực tế do Farmora quyết định tổ chức; B0 chỉ ghi nhận chỉ định và kết quả |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Farmora không có thẩm quyền cấp PUC hay chứng nhận; chỉ kiểm tra và ghi nhận (BR-B0-11) |
| C-02 | Quy trình phải tuân thủ quy định về bảo vệ dữ liệu cá nhân khi thu thập giấy tờ định danh |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Danh tính Supplier có dùng trạng thái `NEEDS_ADDITIONAL_INFORMATION` như vùng sản xuất không? | Vòng đời trạng thái mục 9.1 |
| Q-02 | Supplier bị `REJECTED` (danh tính hoặc vùng) có được nộp lại hồ sơ không, và sau bao lâu? | Luồng thay thế B0.2, B0.4 |
| Q-03 | Định dạng và dung lượng tối đa của tài liệu tải lên? | FR-B0-07, FR-B0-19 |
| Q-04 | Tiêu chí cụ thể để xác định hồ sơ "rủi ro cao" cần kiểm tra thực tế? | FR-B0-26 |
| Q-05 | Thời gian xử lý mục tiêu (SLA) của Coordinator cho mỗi hồ sơ? | Vận hành hàng đợi xác minh |
| Q-06 | Quy tắc xác định trùng lặp hồ sơ Supplier và vùng sản xuất (theo trường nào, ngưỡng nào)? | FR-B0-03, FR-B0-22 |
| Q-07 | Khi Supplier sửa thông tin của vùng đã `VERIFIED`, vùng có phải xác minh lại không? | Vòng đời trạng thái mục 9.2 |
| Q-08 | BR-B0-03 yêu cầu "khai báo" ít nhất một vùng trước khi tạo Supply Lot, trong khi mục 10.2 yêu cầu vùng "VERIFIED". Đề xuất thống nhất theo điều kiện chặt hơn (VERIFIED) – cần xác nhận | BR-B0-03, BR-B0-12 |
