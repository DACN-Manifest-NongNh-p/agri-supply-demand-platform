---
# Generated from farmora_docs/analysis/0.1. analysis_buyer_registration_and_verification.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-0-1-buyer-registration-and-verification
title: "Quy trình B0-Buyer. Đăng ký và xác minh Buyer"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-14
status: "Draft – chờ review"
---

# Quy trình B0-Buyer. Đăng ký và xác minh Buyer

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B0-Buyer – Đăng ký và xác minh Buyer** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động mà Buyer, Coordinator và hệ thống thực hiện từ khi đăng ký đến khi Buyer được xác minh.
- Các chức năng được mở hoặc bị chặn theo trạng thái xác minh.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

### 1.2. Bối cảnh

Trong phân hệ B3, Buyer tạo các cam kết giao dịch: công bố Demand, lựa chọn Supplier, tham gia đấu giá, gửi đề nghị mua. Để các cam kết này có giá trị và truy vết được, Farmora cần xác định được **tổ chức** đứng sau Buyer và **người đại diện** chịu trách nhiệm.

B0-Buyer là quy trình tương ứng với B0 của Supplier, nhưng nội dung xác minh khác nhau:

| | B0 – Supplier | B0-Buyer |
|---|---|---|
| Đối tượng xác minh | Danh tính nhà cung cấp và vùng sản xuất | Doanh nghiệp/tổ chức và người đại diện |
| Mục đích | Bảo đảm nguồn gốc nguồn cung | Bảo đảm chủ thể chịu trách nhiệm của bên mua |
| Dùng được trước xác minh | Chức năng cơ bản | Chức năng cơ bản (xem Supply Lot, phiên đấu giá, thông tin thị trường) |
| Chặn khi chưa xác minh | Đăng bán Supply Lot | Mọi hành động tạo cam kết giao dịch |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B0B-01 | Bảo đảm mọi cam kết mua trên Farmora có tổ chức chịu trách nhiệm rõ ràng | 100% Demand công bố, lượt trả giá, đề nghị mua và Award thuộc Buyer `VERIFIED` |
| BO-B0B-02 | Xác định được người đại diện và quyền đại diện của Buyer | 100% Buyer `VERIFIED` có người đại diện đã được đối chiếu; người được ủy quyền có tài liệu ủy quyền |
| BO-B0B-03 | Giảm rào cản gia nhập cho Buyer | Buyer xem được thị trường ngay sau khi đăng ký, chưa cần xác minh |
| BO-B0B-04 | Minh bạch và kiểm toán được quá trình xác minh | 100% quyết định xác minh có người xử lý, thời điểm, kết quả và lý do; lịch sử không bị ghi đè |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B0B.1 | Đăng ký tài khoản Buyer (Buyer Account Registration) | Tạo tài khoản User, chọn vai trò Buyer, khởi tạo BuyerProfile |
| B0B.2 | Khai báo thông tin doanh nghiệp (Business Information Declaration) | Khai báo doanh nghiệp, địa chỉ, người đại diện, thông tin thu mua; tải tài liệu; gửi hồ sơ |
| B0B.3 | Xác minh doanh nghiệp (Business Verification) | Coordinator đối chiếu thông tin doanh nghiệp với tài liệu và nguồn công khai |
| B0B.4 | Xác minh người đại diện (Representative Verification) | Coordinator đối chiếu người đại diện theo pháp luật hoặc người được ủy quyền |

### 3.2. Ngoài phạm vi

- Đánh giá năng lực tài chính, khả năng thanh toán hoặc xếp hạng tín nhiệm của Buyer (BR-B0B-11).
- Cấp chứng nhận pháp lý cho doanh nghiệp.
- Tích hợp tự động với cổng thông tin đăng ký doanh nghiệp quốc gia *(MVP: Coordinator tra cứu thủ công – xem Q-06)*.
- Quản lý nhiều người dùng trong cùng một doanh nghiệp Buyer.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B0-Buyer |
|---|---|---|
| **Buyer** | Người dùng | Đăng ký tài khoản; khai báo thông tin doanh nghiệp, địa chỉ, người đại diện, thông tin thu mua; tải tài liệu xác minh; gửi hồ sơ; bổ sung khi được yêu cầu. Chịu trách nhiệm về tính trung thực của thông tin |
| **Farmora System** | Hệ thống | Tạo tài khoản và BuyerProfile; kiểm tra trường bắt buộc, định dạng, trùng lặp; quản lý tài liệu, hàng đợi và trạng thái xác minh; mở/chặn chức năng theo trạng thái; lưu lịch sử |
| **Coordinator** | Người dùng nội bộ | Kiểm tra hồ sơ; đối chiếu thông tin doanh nghiệp và người đại diện với tài liệu, nguồn công khai; yêu cầu bổ sung; xác nhận hoặc từ chối kèm lý do |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| User | Tài khoản đăng nhập Farmora, định danh bằng `user_id` |
| BuyerProfile | Hồ sơ Buyer: thông tin doanh nghiệp, địa chỉ, người đại diện, thông tin thu mua và trạng thái xác minh |
| BuyerVerificationDocument | Tài liệu Buyer tải lên để phục vụ xác minh |
| BuyerVerificationRecord | Bản ghi một lần xử lý xác minh của Coordinator |
| `LEGAL_REPRESENTATIVE` | Người đại diện theo pháp luật của doanh nghiệp/tổ chức |
| `AUTHORIZED_REPRESENTATIVE` | Người được ủy quyền đại diện |
| Chức năng tạo cam kết giao dịch | Các chức năng tạo nghĩa vụ với bên khác: công bố Demand, xác nhận lựa chọn Supplier/Award, trả giá trong phiên đấu giá, đặt Buy Order, xác nhận kết quả khớp lệnh, xác nhận giao dịch |
| Thông tin pháp lý quan trọng | Các trường mà khi thay đổi phải xác minh lại – xem mục 7.5 |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Người dùng có email hợp lệ và truy cập được Farmora |
| Hậu điều kiện (thành công) | BuyerProfile ở trạng thái `VERIFIED`; các chức năng tạo cam kết giao dịch được mở |
| Hậu điều kiện (chưa hoàn tất) | Buyer vẫn đăng nhập và dùng được chức năng cơ bản (xem Supply Lot, phiên đấu giá, thông tin thị trường); không thực hiện được chức năng tạo cam kết giao dịch |

### 6.3. Chức năng theo trạng thái xác minh

| Chức năng | Chưa `VERIFIED` | `VERIFIED` |
|---|---|---|
| Xem Supply Lot, Demand, phiên đấu giá, giá khớp công bố | Có | Có |
| Cập nhật hồ sơ BuyerProfile | Có | Có (một số trường kích hoạt xác minh lại) |
| Tạo Demand ở dạng nháp (`DRAFT`) | Có *(giả định – A-03)* | Có |
| Công bố Demand | **Không** | Có |
| Lựa chọn Supplier, thương thảo, xác nhận Award | **Không** | Có |
| Tham gia và trả giá trong phiên đấu giá | **Không** | Có |
| Đặt, sửa, huỷ Buy Order; xác nhận kết quả khớp lệnh | **Không** | Có |
| Xác nhận giao dịch | **Không** | Có |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B0B-xx` là yêu cầu chức năng; `B0B-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.6). Mỗi yêu cầu có tiêu chí nghiệm thu ở mục 12.

### 7.1. B0B.1 – Đăng ký tài khoản Buyer

**Mục tiêu:** Tạo tài khoản đăng nhập và khởi tạo hồ sơ Buyer.

**Tác nhân:** Buyer, Farmora System.

**Thông tin đầu vào**

| Trường | Bắt buộc |
|---|---|
| Email đăng nhập | Có |
| Mật khẩu hoặc phương thức xác thực tương ứng | Có |
| Số điện thoại liên hệ | Không |
| Vai trò tham gia: Buyer | Có |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Truy cập Farmora, chọn đăng ký tài khoản |
| 2 | Buyer | Nhập email, mật khẩu (hoặc chọn phương thức đăng nhập được hỗ trợ), số điện thoại (nếu có) |
| 3 | System | Kiểm tra định dạng và trùng lặp email |
| 4 | System | Tạo tài khoản User; xác thực email *(xem A-02)* |
| 5 | Buyer | Chọn vai trò Buyer |
| 6 | System | Khởi tạo BuyerProfile liên kết `user_id`, đặt `verification_status` = `NOT_SUBMITTED` |
| 7 | Buyer | Truy cập chức năng cơ bản; hệ thống hiển thị lời nhắc hoàn tất xác minh |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0B.1-E1 | Email sai định dạng hoặc đã được dùng | Không tạo tài khoản; thông báo lỗi tương ứng |
| B0B.1-E2 | Tài khoản đã có BuyerProfile | Không tạo BuyerProfile thứ hai (BR-B0B-01) |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0B-01 | Hệ thống cho phép đăng ký tài khoản bằng email và mật khẩu hoặc phương thức đăng nhập được hỗ trợ | Must |
| FR-B0B-02 | Hệ thống cho phép chọn vai trò Buyer và khởi tạo một BuyerProfile liên kết với `user_id` | Must |
| FR-B0B-03 | BuyerProfile mới có `verification_status` = `NOT_SUBMITTED` | Must |
| FR-B0B-04 | Buyer chưa `VERIFIED` đăng nhập và dùng được chức năng cơ bản theo mục 6.3 | Must |

**Đầu ra:** Tài khoản User · BuyerProfile · Trạng thái `NOT_SUBMITTED`.

### 7.2. B0B.2 – Khai báo thông tin doanh nghiệp

**Mục tiêu:** Thu thập thông tin doanh nghiệp, địa chỉ, người đại diện và tài liệu làm cơ sở xác minh.

**Tác nhân:** Buyer, Farmora System.

**A. Thông tin doanh nghiệp**

| Thuộc tính | Mô tả | Bắt buộc |
|---|---|---|
| `business_name` | Tên doanh nghiệp hoặc tổ chức | Có |
| `business_type` | Loại hình doanh nghiệp/tổ chức | Có |
| `business_registration_number` | Mã số đăng ký doanh nghiệp | Tùy loại hình *(xem A-04)* |
| `tax_code` | Mã số thuế | Nếu áp dụng |
| `industry` | Ngành nghề hoạt động | Có |
| `business_description` | Mô tả hoạt động kinh doanh | Không |
| `website` | Website doanh nghiệp | Không |
| `business_email` | Email liên hệ doanh nghiệp | Có |
| `business_phone` | Số điện thoại doanh nghiệp | Có |

**Loại hình Buyer (`business_type`)**

| Giá trị | Mô tả |
|---|---|
| `PROCESSING_COMPANY` | Doanh nghiệp chế biến |
| `DISTRIBUTOR` | Nhà phân phối |
| `WHOLESALER` | Nhà bán buôn |
| `RETAILER` | Nhà bán lẻ |
| `FOOD_SERVICE` | Nhà hàng, khách sạn, đơn vị dịch vụ ăn uống |
| `EXPORTER` | Doanh nghiệp xuất khẩu |
| `COOPERATIVE` | Hợp tác xã |
| `HOUSEHOLD_BUSINESS` | Hộ kinh doanh |
| `OTHER` | Loại hình khác |

**B. Địa chỉ doanh nghiệp**

| Thuộc tính | Mô tả | Bắt buộc |
|---|---|---|
| `country` | Quốc gia | Có |
| `province` | Tỉnh/thành phố | Có |
| `ward` | Phường/xã | Có |
| `street_address` | Địa chỉ chi tiết | Có |

Đây là địa chỉ trụ sở hoặc địa chỉ đăng ký hoạt động. Địa điểm nhận hàng thực tế được khai báo riêng trong từng Demand.

**C. Thông tin người đại diện**

| Thuộc tính | Mô tả | Bắt buộc |
|---|---|---|
| `representative_name` | Họ tên người đại diện | Có |
| `representative_position` | Chức vụ | Có |
| `representative_email` | Email | Có |
| `representative_phone` | Số điện thoại | Có |
| `representative_type` | `LEGAL_REPRESENTATIVE` / `AUTHORIZED_REPRESENTATIVE` | Có |

Nếu người khai báo không phải người đại diện theo pháp luật, Buyer phải cung cấp tài liệu chứng minh quyền đại diện hoặc ủy quyền.

**D. Thông tin thu mua (không bắt buộc, cập nhật được sau khi xác minh)**

| Thuộc tính | Mô tả |
|---|---|
| `procurement_categories` | Nhóm nông sản thường thu mua |
| `preferred_supply_regions` | Khu vực tìm kiếm nguồn cung |
| `expected_purchase_volume` | Sản lượng thu mua dự kiến |
| `procurement_frequency` | Tần suất thu mua |

**E. Tài liệu xác minh**

| Loại tài liệu (`document_type`) | Nội dung | Bắt buộc |
|---|---|---|
| `BUSINESS_REGISTRATION` | Giấy chứng nhận đăng ký doanh nghiệp hoặc tài liệu đăng ký tương đương | Có |
| `TAX_DOCUMENT` | Tài liệu liên quan đến mã số thuế | Nếu khai báo `tax_code` mà mã số này không thể hiện trên tài liệu đăng ký |
| `REPRESENTATIVE_DOCUMENT` | Giấy tờ chứng minh thông tin người đại diện | Khi quy trình yêu cầu *(xem Q-04)* |
| `AUTHORIZATION_DOCUMENT` | Giấy ủy quyền hoặc tài liệu chứng minh quyền đại diện | Có, nếu `representative_type` = `AUTHORIZED_REPRESENTATIVE` |
| `OTHER` | Tài liệu bổ sung khi Farmora yêu cầu | Theo yêu cầu |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Vào hồ sơ doanh nghiệp |
| 2 | Buyer | Khai báo nhóm A, B, C; tùy chọn nhóm D |
| 3 | System | Hiển thị danh sách tài liệu bắt buộc theo loại hình và loại đại diện đã chọn |
| 4 | Buyer | Tải lên tài liệu xác minh; lưu nháp được nhiều lần |
| 5 | Buyer | Gửi hồ sơ xác minh |
| 6 | System | Kiểm tra B0B-VAL01 → B0B-VAL08 |
| 7 | System | Lưu BuyerProfile và BuyerVerificationDocument; chuyển `verification_status` sang `PENDING_VERIFICATION`; đưa hồ sơ vào hàng đợi Coordinator |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0B.2-E1 | Thiếu trường bắt buộc, sai định dạng hoặc thiếu tài liệu bắt buộc | Không gửi hồ sơ; chỉ rõ từng lỗi; dữ liệu nháp được giữ |
| B0B.2-E2 | Mã số đăng ký doanh nghiệp hoặc mã số thuế trùng với một BuyerProfile khác đang `PENDING_VERIFICATION`, `UNDER_REVIEW`, `NEEDS_ADDITIONAL_INFORMATION` hoặc `VERIFIED` | Không gửi hồ sơ; thông báo trùng lặp *(xem Q-05)* |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0B-05 | Buyer khai báo được thông tin doanh nghiệp, địa chỉ, người đại diện theo bảng A, B, C | Must |
| FR-B0B-06 | Buyer chọn được loại hình từ danh mục `business_type` và loại đại diện từ `representative_type` | Must |
| FR-B0B-07 | Buyer khai báo được thông tin thu mua (nhóm D); nhóm này không bắt buộc để gửi hồ sơ | Should |
| FR-B0B-08 | Hệ thống hiển thị danh sách tài liệu bắt buộc theo loại hình và loại đại diện | Must |
| FR-B0B-09 | Buyer tải lên được nhiều tài liệu, mỗi tài liệu gắn một `document_type`, liên kết với BuyerProfile | Must |
| FR-B0B-10 | Buyer lưu nháp được hồ sơ trước khi gửi | Should |
| FR-B0B-11 | Hệ thống kiểm tra B0B-VAL01 → B0B-VAL08 khi Buyer gửi hồ sơ và chỉ rõ lỗi theo từng trường | Must |
| FR-B0B-12 | Khi hồ sơ hợp lệ, hệ thống chuyển trạng thái sang `PENDING_VERIFICATION` và đưa vào hàng đợi Coordinator | Must |

**Đầu ra:** BuyerProfile đầy đủ · BuyerVerificationDocument · Trạng thái `PENDING_VERIFICATION`.

### 7.3. B0B.3 – Xác minh doanh nghiệp

**Mục tiêu:** Xác nhận doanh nghiệp/tổ chức khai báo là có thật và thông tin khai báo khớp với tài liệu.

**Tác nhân:** Coordinator, Farmora System, Buyer.

**Nội dung xác minh**

| Nội dung | Hoạt động kiểm tra |
|---|---|
| Business Name | Đối chiếu tên doanh nghiệp với tài liệu đăng ký |
| Registration Number | Kiểm tra mã số đăng ký doanh nghiệp |
| Tax Code | Đối chiếu mã số thuế nếu áp dụng |
| Business Type | Kiểm tra loại hình tổ chức |
| Business Address | Đối chiếu địa chỉ khai báo với hồ sơ |
| Business Documents | Kiểm tra tính đầy đủ và hợp lệ của tài liệu |

Đối với doanh nghiệp Việt Nam, Coordinator có thể sử dụng nguồn thông tin công khai cùng tài liệu được cung cấp để đối chiếu thông tin đăng ký doanh nghiệp.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Coordinator | Nhận hồ sơ từ hàng đợi; hệ thống chuyển trạng thái sang `UNDER_REVIEW` và ghi người tiếp nhận |
| 2 | Coordinator | Xem thông tin khai báo và tài liệu trên cùng một màn hình |
| 3 | Coordinator | Đối chiếu theo bảng nội dung xác minh; ghi kết quả từng tài liệu (`verification_status`, `review_note`) |
| 4 | Coordinator | Ra quyết định cho phần doanh nghiệp: Đạt / Cần bổ sung / Từ chối |
| 5 | System | Lưu BuyerVerificationRecord. Nếu Đạt → chuyển sang B0B.4 (trạng thái vẫn `UNDER_REVIEW`) |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0B.3-A1 | Thiếu thông tin hoặc tài liệu, thông tin không khớp nhưng có thể sửa | Trạng thái `NEEDS_ADDITIONAL_INFORMATION`; bắt buộc nêu nội dung cần sửa/tài liệu cần bổ sung; Buyer được thông báo |
| B0B.3-A2 | Thông tin không hợp lệ | Trạng thái `REJECTED`; bắt buộc ghi lý do; Buyer được thông báo |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0B-13 | Coordinator xem được hàng đợi hồ sơ Buyer và nhận xử lý một hồ sơ; hệ thống chuyển trạng thái sang `UNDER_REVIEW` | Must |
| FR-B0B-14 | Coordinator xem được trong một màn hình toàn bộ thông tin khai báo, tài liệu và lịch sử xác minh trước đó | Should |
| FR-B0B-15 | Coordinator ghi nhận được kết quả kiểm tra từng tài liệu | Should |
| FR-B0B-16 | Coordinator ra được một trong ba quyết định cho phần doanh nghiệp: Đạt, Cần bổ sung, Từ chối | Must |

**Đầu ra:** Kết quả xác minh doanh nghiệp · Kết quả từng tài liệu · BuyerVerificationRecord.

### 7.4. B0B.4 – Xác minh người đại diện

**Mục tiêu:** Xác nhận người đại diện được khai báo có thật và có quyền đại diện cho Buyer.

**Tác nhân:** Coordinator, Farmora System, Buyer.

**Nội dung xác minh**

| Trường hợp | Coordinator đối chiếu |
|---|---|
| **1. Người đại diện theo pháp luật** (`LEGAL_REPRESENTATIVE`) | Họ tên; chức vụ; thông tin người đại diện trên tài liệu đăng ký doanh nghiệp hoặc nguồn thông tin hợp lệ; tính nhất quán giữa khai báo và hồ sơ doanh nghiệp |
| **2. Người được ủy quyền** (`AUTHORIZED_REPRESENTATIVE`) | Thông tin người được ủy quyền; thông tin người ủy quyền (phải là người đại diện theo pháp luật hoặc người có thẩm quyền); tài liệu ủy quyền; phạm vi và thời hạn ủy quyền (nếu thể hiện trong tài liệu) |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Coordinator | Mở phần người đại diện của hồ sơ đã đạt B0B.3 |
| 2 | Coordinator | Đối chiếu theo trường hợp 1 hoặc 2 |
| 3 | Coordinator | Ra quyết định: Đạt / Cần bổ sung / Từ chối |
| 4 | System | Nếu Đạt: chuyển `verification_status` sang `VERIFIED`, ghi `verified_at`; lưu BuyerVerificationRecord; mở chức năng tạo cam kết giao dịch; thông báo Buyer |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B0B.4-A1 | Thông tin chưa đầy đủ hoặc chưa phù hợp | `NEEDS_ADDITIONAL_INFORMATION`; nêu rõ nội dung cần bổ sung |
| B0B.4-A2 | Người đại diện không hợp lệ hoặc tài liệu ủy quyền không có giá trị | `REJECTED`; bắt buộc ghi lý do |
| B0B.4-A3 | Tài liệu ủy quyền có thời hạn | Ghi nhận ngày hết hạn ủy quyền *(xử lý khi hết hạn – xem Q-07)* |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0B-17 | Hệ thống chỉ cho Coordinator xác minh người đại diện sau khi phần doanh nghiệp đạt | Must |
| FR-B0B-18 | Hệ thống hiển thị nội dung đối chiếu phù hợp theo `representative_type` | Should |
| FR-B0B-19 | Coordinator ra được một trong ba quyết định cho phần người đại diện: Đạt, Cần bổ sung, Từ chối | Must |
| FR-B0B-20 | Khi phần người đại diện đạt, hệ thống chuyển trạng thái sang `VERIFIED`, ghi `verified_at` và mở chức năng tạo cam kết giao dịch | Must |

**Đầu ra:** BuyerProfile `VERIFIED` · BuyerVerificationRecord · Chức năng giao dịch được mở.

### 7.5. Cập nhật hồ sơ và xác minh lại

| Nhóm trường | Ví dụ | Sửa sau khi `VERIFIED` |
|---|---|---|
| Thông tin pháp lý quan trọng | `business_name`, `business_type`, `business_registration_number`, `tax_code`, địa chỉ doanh nghiệp, toàn bộ thông tin người đại diện | Được sửa, nhưng hồ sơ phải xác minh lại *(danh sách – xem Q-08)* |
| Thông tin liên hệ và mô tả | `business_email`, `business_phone`, `website`, `business_description`, `industry` | Sửa tự do, ghi lịch sử |
| Thông tin thu mua | Nhóm D | Sửa tự do |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B0B-21 | Khi Buyer `VERIFIED` sửa thông tin pháp lý quan trọng, hệ thống chuyển trạng thái sang `PENDING_VERIFICATION` và đưa hồ sơ vào hàng đợi | Must |
| FR-B0B-22 | Coordinator yêu cầu được Buyer `VERIFIED` xác minh lại kèm lý do | Should |
| FR-B0B-23 | Trong thời gian xác minh lại, Buyer không tạo được cam kết giao dịch mới; các giao dịch đã được xác nhận trước đó không bị ảnh hưởng *(giả định – A-06)* | Must |

### 7.6. Ràng buộc kiểm tra của hệ thống

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B0B-VAL01 | Email đăng nhập | Đúng định dạng, chưa được dùng cho tài khoản khác | B0B.1 |
| B0B-VAL02 | Một BuyerProfile | Mỗi User chỉ có một BuyerProfile | B0B.1 |
| B0B-VAL03 | Tính đầy đủ | Đủ các trường bắt buộc của nhóm A, B, C | B0B.2 |
| B0B-VAL04 | Định dạng | Email, số điện thoại, mã số thuế (10 hoặc 13 chữ số), mã số đăng ký doanh nghiệp đúng định dạng | B0B.2 |
| B0B-VAL05 | Mã số theo loại hình | Khai báo mã số đăng ký doanh nghiệp/mã số thuế theo yêu cầu của loại hình (xem A-04) | B0B.2 |
| B0B-VAL06 | Tài liệu bắt buộc | Có tài liệu `BUSINESS_REGISTRATION`; có `AUTHORIZATION_DOCUMENT` nếu là người được ủy quyền | B0B.2 |
| B0B-VAL07 | Tài liệu hợp lệ | Tài liệu đúng định dạng cho phép, mở được, không vượt dung lượng | B0B.2 |
| B0B-VAL08 | Trùng lặp | Mã số đăng ký doanh nghiệp/mã số thuế không trùng với BuyerProfile khác đang trong quá trình xác minh hoặc đã `VERIFIED` | B0B.2 |
| B0B-VAL09 | Lý do quyết định | Quyết định Cần bổ sung hoặc Từ chối bắt buộc có nội dung/lý do | B0B.3, B0B.4 |
| B0B-VAL10 | Thứ tự xác minh | Chỉ xác minh người đại diện khi phần doanh nghiệp đạt | B0B.4 |
| B0B-VAL11 | Kiểm soát chức năng | Chặn chức năng tạo cam kết giao dịch khi `verification_status` khác `VERIFIED` | Mọi chức năng B3 |

## 8. Dữ liệu nghiệp vụ

Mô hình MVP không tách riêng entity người đại diện và địa chỉ, gồm ba entity chính.

### 8.1. BuyerProfile

Lưu toàn bộ thông tin doanh nghiệp, địa chỉ, người đại diện, thông tin thu mua và trạng thái xác minh.

| Nhóm | Field |
|---|---|
| Định danh | `buyer_id`, `user_id` |
| Thông tin doanh nghiệp | `business_name`, `business_type`, `business_registration_number`, `tax_code`, `industry`, `business_description`, `website`, `business_email`, `business_phone` |
| Địa chỉ doanh nghiệp | `country`, `province`, `ward`, `street_address` |
| Người đại diện | `representative_name`, `representative_position`, `representative_email`, `representative_phone`, `representative_type` |
| Thông tin thu mua | `procurement_categories`, `preferred_supply_regions`, `expected_purchase_volume`, `procurement_frequency` |
| Xác minh | `verification_status`, `verified_at`, `verification_note` |
| Hệ thống | `created_at`, `updated_at` |

### 8.2. BuyerVerificationDocument

| Field | Mô tả |
|---|---|
| `document_id` | ID tài liệu |
| `buyer_id` | Buyer liên quan |
| `document_type` | `BUSINESS_REGISTRATION` / `TAX_DOCUMENT` / `REPRESENTATIVE_DOCUMENT` / `AUTHORIZATION_DOCUMENT` / `OTHER` |
| `file_name`, `file_url` | Tên và đường dẫn tài liệu |
| `description` | Mô tả |
| `verification_status` | Kết quả kiểm tra tài liệu *(tập giá trị – xem Q-09)* |
| `uploaded_at` | Thời điểm tải lên |
| `reviewed_at`, `reviewed_by`, `review_note` | Thời điểm, người và ghi chú kiểm tra |

### 8.3. BuyerVerificationRecord

Lưu lịch sử các lần kiểm tra để khi Buyer cập nhật hồ sơ, kết quả xác minh cũ không bị ghi đè.

| Field | Mô tả |
|---|---|
| `record_id` | ID bản ghi |
| `buyer_id` | Buyer liên quan |
| `reviewed_by` | Coordinator xử lý |
| `verification_result` | Kết quả |
| `review_note` | Lý do / nội dung yêu cầu bổ sung |
| `created_at` | Thời điểm |

**Đề xuất bổ sung:** thêm `review_stage` (`BUSINESS` / `REPRESENTATIVE`) để phân biệt kết quả của B0B.3 và B0B.4, vì hai bước dùng chung một trường `verification_status`.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái xác minh Buyer (`verification_status`)

| Trạng thái | Ý nghĩa | Tạo cam kết giao dịch? |
|---|---|---|
| `NOT_SUBMITTED` | Chưa gửi hồ sơ xác minh | Không |
| `PENDING_VERIFICATION` | Đã gửi, chờ xử lý | Không |
| `UNDER_REVIEW` | Coordinator đang kiểm tra (B0B.3 hoặc B0B.4) | Không |
| `NEEDS_ADDITIONAL_INFORMATION` | Cần bổ sung thông tin | Không |
| `VERIFIED` | Đã được xác minh | **Có** |
| `REJECTED` | Hồ sơ bị từ chối | Không *(nộp lại – xem Q-02)* |

`VERIFIED` chỉ thể hiện kết quả xác minh nội bộ của Farmora, không bảo đảm năng lực tài chính hoặc khả năng thanh toán của Buyer (BR-B0B-11).

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B0B-xx` tương ứng 1–1 với mã `B0B-BRxx` trong tài liệu nguồn, đổi lại để thống nhất quy ước với các BRD khác.

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B0B-01 | Mỗi tài khoản User chỉ liên kết với một BuyerProfile trong phạm vi MVP | FR-B0B-02 |
| BR-B0B-02 | Buyer phải khai báo thông tin doanh nghiệp trước khi gửi hồ sơ xác minh | FR-B0B-05, FR-B0B-11 |
| BR-B0B-03 | Buyer phải cung cấp tài liệu đăng ký doanh nghiệp hoặc tài liệu tương đương phù hợp với loại hình tổ chức | FR-B0B-08, FR-B0B-11 |
| BR-B0B-04 | Người đăng ký tài khoản không mặc nhiên là người đại diện theo pháp luật | FR-B0B-05 |
| BR-B0B-05 | Nếu người khai báo là người được ủy quyền, phải cung cấp tài liệu chứng minh quyền đại diện | FR-B0B-08, FR-B0B-17 |
| BR-B0B-06 | Chỉ Coordinator được cấp quyền mới xác nhận hoặc từ chối hồ sơ xác minh | FR-B0B-16, FR-B0B-19 |
| BR-B0B-07 | Buyer chưa được xác minh không được công bố Demand hoặc thực hiện hành động tạo cam kết giao dịch | FR-B0B-04, FR-B0B-20 |
| BR-B0B-08 | Khi hồ sơ cần bổ sung, Buyer phải cập nhật thông tin hoặc tài liệu theo yêu cầu trước khi được xác minh | FR-B0B-16, FR-B0B-19 |
| BR-B0B-09 | Mọi kết quả xác minh phải ghi nhận người xử lý, thời điểm và lý do | FR-B0B-16, FR-B0B-19 |
| BR-B0B-10 | Khi thông tin pháp lý quan trọng thay đổi, Farmora có thể yêu cầu Buyer xác minh lại | FR-B0B-21, FR-B0B-22 |
| BR-B0B-11 | Trạng thái `VERIFIED` chỉ là kết quả xác minh nội bộ của Farmora, không bảo đảm năng lực tài chính hoặc khả năng thanh toán | FR-B0B-20 |

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B0B-12 | Xác minh người đại diện chỉ thực hiện sau khi thông tin doanh nghiệp đạt | FR-B0B-17 |

### 10.2. Thống nhất với B0 – Supplier

1. Cả Buyer và Supplier đều dùng được tài khoản cơ bản trước khi xác minh.
2. Chỉ đối tác đã được xác minh mới thực hiện được các hoạt động giao dịch quan trọng.
3. Buyer xác minh doanh nghiệp và người đại diện; Supplier xác minh danh tính và vùng sản xuất.
4. BuyerProfile là entity trung tâm duy nhất; tài liệu và lịch sử xác minh được quản lý riêng.
5. Coordinator thực hiện xác minh nội bộ, không đồng nghĩa với chứng nhận pháp lý hoặc bảo đảm năng lực thương mại.

### 10.3. Điều kiện hoàn tất B0-Buyer

B0-Buyer hoàn tất khi **đồng thời** đáp ứng:

1. Buyer đã đăng ký tài khoản và khởi tạo BuyerProfile.
2. Thông tin doanh nghiệp đã được khai báo đầy đủ.
3. Thông tin địa chỉ và người đại diện đã được kiểm tra.
4. Các tài liệu bắt buộc đã được cung cấp và xác minh.
5. Coordinator xác nhận kết quả xác minh thành công.
6. BuyerProfile ở trạng thái `VERIFIED`.

Sau khi hoàn tất, Buyer tham gia được các hoạt động thuộc B3 – Trading & Market Mechanisms.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B0B-01 | Bảo mật | Tài liệu xác minh và thông tin người đại diện chỉ được truy cập bởi chính Buyer và Coordinator có quyền |
| NFR-B0B-02 | Bảo mật | Mật khẩu được lưu dạng băm |
| NFR-B0B-03 | Kiểm toán | BuyerVerificationRecord không được sửa hoặc xóa sau khi ghi nhận |
| NFR-B0B-04 | Phân quyền | Chỉ tài khoản vai trò Coordinator được ra quyết định xác minh |
| NFR-B0B-05 | Tuân thủ | Thu thập và xử lý dữ liệu cá nhân của người đại diện tuân thủ quy định pháp luật Việt Nam về bảo vệ dữ liệu cá nhân |
| NFR-B0B-06 | Khả dụng | Biểu mẫu khai báo và tải tài liệu dùng được trên thiết bị di động |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B0B.1 – Đăng ký tài khoản

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0B-01 | FR-B0B-01 | **Given** email hợp lệ chưa được dùng · **When** đăng ký · **Then** tài khoản User được tạo |
| AC-B0B-02 | FR-B0B-01 | **Given** email đã được dùng · **When** đăng ký · **Then** hệ thống báo trùng và không tạo tài khoản |
| AC-B0B-03 | FR-B0B-02, FR-B0B-03 | **Given** tài khoản mới · **When** chọn vai trò Buyer · **Then** BuyerProfile được tạo, liên kết `user_id`, trạng thái `NOT_SUBMITTED` |
| AC-B0B-04 | FR-B0B-02 | **Given** tài khoản đã có BuyerProfile · **When** cố tạo BuyerProfile thứ hai · **Then** hệ thống từ chối |
| AC-B0B-05 | FR-B0B-04 | **Given** Buyer `NOT_SUBMITTED` · **When** đăng nhập · **Then** xem được Supply Lot và thông tin thị trường nhưng không công bố được Demand và không đặt được Buy Order |

### 12.2. B0B.2 – Khai báo thông tin doanh nghiệp

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0B-06 | FR-B0B-05, FR-B0B-11 | **Given** thiếu `business_name` hoặc `business_phone` · **When** gửi hồ sơ · **Then** hệ thống chỉ rõ trường thiếu và không gửi |
| AC-B0B-07 | FR-B0B-11 | **Given** mã số thuế có 9 chữ số · **When** gửi · **Then** hệ thống báo sai định dạng (B0B-VAL04) |
| AC-B0B-08 | FR-B0B-08 | **Given** Buyer chọn `AUTHORIZED_REPRESENTATIVE` · **When** xem danh sách tài liệu · **Then** `AUTHORIZATION_DOCUMENT` được đánh dấu bắt buộc |
| AC-B0B-09 | FR-B0B-11 | **Given** người được ủy quyền chưa tải giấy ủy quyền · **When** gửi · **Then** hệ thống báo thiếu tài liệu (B0B-VAL06) |
| AC-B0B-10 | FR-B0B-11 | **Given** mã số thuế trùng với một Buyer đã `VERIFIED` · **When** gửi · **Then** hệ thống báo trùng lặp và không gửi (B0B-VAL08) |
| AC-B0B-11 | FR-B0B-07 | **Given** Buyer không khai báo nhóm thông tin thu mua · **When** gửi hồ sơ hợp lệ · **Then** hồ sơ vẫn được gửi |
| AC-B0B-12 | FR-B0B-10 | **Given** Buyer đã nhập một phần hồ sơ · **When** lưu nháp và quay lại sau · **Then** dữ liệu được giữ nguyên |
| AC-B0B-13 | FR-B0B-12 | **Given** hồ sơ hợp lệ · **When** gửi · **Then** trạng thái `PENDING_VERIFICATION` và hồ sơ xuất hiện trong hàng đợi Coordinator |

### 12.3. B0B.3 – Xác minh doanh nghiệp

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0B-14 | FR-B0B-13 | **Given** hồ sơ `PENDING_VERIFICATION` · **When** Coordinator tiếp nhận · **Then** trạng thái `UNDER_REVIEW` và hồ sơ ghi người tiếp nhận |
| AC-B0B-15 | FR-B0B-14 | **Given** Coordinator mở hồ sơ · **When** xem · **Then** thấy đủ thông tin khai báo, tài liệu và lịch sử xác minh trước |
| AC-B0B-16 | FR-B0B-16, B0B-VAL09 | **Given** Coordinator chọn Cần bổ sung · **When** lưu không có nội dung yêu cầu · **Then** hệ thống không cho lưu; khi có nội dung thì trạng thái `NEEDS_ADDITIONAL_INFORMATION` và Buyer được thông báo |
| AC-B0B-17 | FR-B0B-16, B0B-VAL09 | **Given** Coordinator chọn Từ chối · **When** lưu không có lý do · **Then** hệ thống không cho lưu; khi có lý do thì trạng thái `REJECTED` |
| AC-B0B-18 | FR-B0B-16 | **Given** hồ sơ `NEEDS_ADDITIONAL_INFORMATION` · **When** Buyer bổ sung và gửi lại · **Then** trạng thái `PENDING_VERIFICATION`, kết quả lần trước vẫn còn trong lịch sử |

### 12.4. B0B.4 – Xác minh người đại diện

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0B-19 | FR-B0B-17 | **Given** phần doanh nghiệp chưa đạt · **When** Coordinator mở xác minh người đại diện · **Then** hệ thống không cho thực hiện |
| AC-B0B-20 | FR-B0B-18 | **Given** `representative_type` = `AUTHORIZED_REPRESENTATIVE` · **When** Coordinator xác minh · **Then** màn hình hiển thị thông tin người ủy quyền, người được ủy quyền, tài liệu ủy quyền, phạm vi và thời hạn |
| AC-B0B-21 | FR-B0B-20 | **Given** doanh nghiệp và người đại diện đều đạt · **When** Coordinator xác nhận · **Then** trạng thái `VERIFIED`, `verified_at` được ghi, Buyer được thông báo và công bố được Demand |

### 12.5. Cập nhật hồ sơ và kiểm soát chức năng

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B0B-22 | FR-B0B-21 | **Given** Buyer `VERIFIED` · **When** sửa `tax_code` · **Then** trạng thái `PENDING_VERIFICATION`, hồ sơ vào lại hàng đợi |
| AC-B0B-23 | FR-B0B-21 | **Given** Buyer `VERIFIED` · **When** sửa `website` hoặc thông tin thu mua · **Then** trạng thái vẫn `VERIFIED` |
| AC-B0B-24 | FR-B0B-23 | **Given** Buyer đang xác minh lại và có một Award đã được Supplier xác nhận · **When** Buyer công bố Demand mới · **Then** bị chặn; Award cũ vẫn tiếp tục |
| AC-B0B-25 | B0B-VAL11 | **Given** Buyer ở bất kỳ trạng thái nào khác `VERIFIED` · **When** công bố Demand, trả giá đấu giá, gửi đề nghị mua hoặc xác nhận Award · **Then** hệ thống chặn và hiển thị điều kiện còn thiếu |
| AC-B0B-26 | FR-B0B-16, FR-B0B-19 | **Given** bất kỳ quyết định xác minh nào · **When** được lưu · **Then** BuyerVerificationRecord ghi người xử lý, thời điểm, kết quả, lý do và không sửa được |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Một User chỉ có một vai trò (Buyer hoặc Supplier) trong MVP |
| A-02 | Email đăng nhập được xác thực bằng liên kết hoặc mã gửi về email trước khi khai báo hồ sơ |
| A-03 | Buyer chưa `VERIFIED` được tạo Demand ở dạng `DRAFT` nhưng không công bố được |
| A-04 | `business_registration_number` bắt buộc với mọi loại hình trừ `OTHER`; với `HOUSEHOLD_BUSINESS` là số giấy chứng nhận đăng ký hộ kinh doanh; với `COOPERATIVE` là mã số hợp tác xã. `tax_code` bắt buộc khi loại hình có mã số thuế riêng |
| A-05 | Hồ sơ không đạt kiểm tra tự động của hệ thống không vào hàng đợi Coordinator, Buyer sửa trực tiếp |
| A-06 | Khi đang xác minh lại, Buyer không tạo được cam kết mới; các giao dịch đã xác nhận trước đó tiếp tục bình thường |
| A-07 | Xác minh doanh nghiệp và người đại diện do cùng một Coordinator thực hiện liên tiếp trong một lần tiếp nhận |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Farmora không có thẩm quyền cấp chứng nhận pháp lý; chỉ kiểm tra và ghi nhận (BR-B0B-11) |
| C-02 | Thu thập thông tin người đại diện phải tuân thủ quy định về bảo vệ dữ liệu cá nhân |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Một người dùng có thể vừa là Buyer vừa là Supplier không (ví dụ hợp tác xã vừa mua vừa bán)? Nếu có, dùng chung User hay tách tài khoản? | BR-B0B-01, A-01 |
| Q-02 | Buyer bị `REJECTED` có được nộp lại hồ sơ không, sau bao lâu? (cùng câu hỏi Q-02 của B0) | Mục 9.1 |
| Q-03 | `business_type` đang trộn **hình thức pháp lý** (hợp tác xã, hộ kinh doanh) với **vai trò kinh doanh** (nhà phân phối, bán lẻ, xuất khẩu); `industry` cũng chồng lấn. Có tách thành `legal_form` và `business_role` không? | A-04, B0B-VAL05 |
| Q-04 | Khi nào bắt buộc `REPRESENTATIVE_DOCUMENT` (ví dụ CCCD người đại diện)? Có cần thu thập số giấy tờ cá nhân không? | Mục 7.2 E, NFR-B0B-05 |
| Q-05 | Quy tắc trùng lặp: theo mã số thuế, mã số đăng ký, hay cả `business_email`? Chi nhánh cùng mã số thuế mẹ có được đăng ký riêng không? | B0B-VAL08 |
| Q-06 | Có tích hợp tra cứu tự động Cổng thông tin quốc gia về đăng ký doanh nghiệp không, hay Coordinator tra cứu thủ công? | B0B.3 |
| Q-07 | Khi giấy ủy quyền hết hạn, hệ thống tự chuyển Buyer về trạng thái cần xác minh lại không? | B0B.4-A3 |
| Q-08 | Danh sách chính xác "thông tin pháp lý quan trọng" kích hoạt xác minh lại? | FR-B0B-21 |
| Q-09 | Tập giá trị `verification_status` của BuyerVerificationDocument (ví dụ `PENDING` / `ACCEPTED` / `REJECTED`)? | Mục 8.2 |

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-10 | B0 – Supplier chưa có `NOT_SUBMITTED` và `UNDER_REVIEW`. Có thống nhất cùng bộ trạng thái cho cả hai vai trò không? | Nhất quán B0 – B0-Buyer |
| Q-11 | Thời gian xử lý mục tiêu (SLA) của Coordinator cho hồ sơ Buyer? | Vận hành hàng đợi |
| Q-12 | Buyer là cá nhân (không có đăng ký kinh doanh) có được tham gia không? | Phạm vi, A-04 |
