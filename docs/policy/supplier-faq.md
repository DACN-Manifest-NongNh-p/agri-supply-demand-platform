---
id: supplier-faq
title: Hỏi đáp dành cho Nhà cung cấp
audience: [public, supplier, coordinator]
lang: vi
version: 1.0
effective_date: 2026-12-05
rules: [confirmationHours, sessionCutoffMinutes, termSheetReviewHours, discrepancyResponseHours]
---

# Hỏi đáp dành cho Nhà cung cấp

## Bắt đầu

### Ai có thể là Nhà cung cấp trên Farmora?
Nông hộ, hợp tác xã hoặc doanh nghiệp cung cấp nông sản đều có thể đăng ký làm Supplier. Supplier dùng được chức năng cơ bản ngay sau khi đăng ký, nhưng phải được xác minh danh tính và có ít nhất một vùng sản xuất được xác minh mới được bán hàng.

### Vì sao cần khai báo vùng sản xuất?
Vùng sản xuất là nguồn gốc của mọi kế hoạch sản xuất và lô cung ứng. Mỗi vùng được Coordinator xác minh riêng. Mã số vùng trồng (PUC) không bắt buộc; nếu có và đã được kiểm tra, PUC được hiển thị là đã xác minh để tăng độ tin cậy với Buyer.

### Kế hoạch sản xuất dùng để làm gì?
Kế hoạch sản xuất ghi cây trồng, giống, diện tích, thời gian thu hoạch và sản lượng dự kiến trên một vùng đã xác minh. Lô cung ứng được tạo từ kế hoạch, nên Supplier có thể bán cả hàng sắp thu hoạch dựa trên kế hoạch có cơ sở. Diện tích kế hoạch không vượt diện tích vùng sản xuất.

### Lô cung ứng (Supply Lot) là gì?
Lô cung ứng là lượng hàng cụ thể Supplier đưa ra bán, gắn với một kế hoạch, một loại nông sản và một giống. Một lô có thể dùng cho nhiều cơ chế, nhưng số lượng đã giữ chỗ hoặc đang giao dịch không được dùng lại. Supplier chỉ sửa được lô khi chưa có số lượng bị giữ chỗ; mọi thay đổi sau khi công bố được lưu phiên bản. Lô hết thời hạn cung ứng phải được gia hạn trước khi tiếp tục giao dịch.

## Bán hàng

### Supplier bán hàng bằng những cách nào?
Supplier tự chọn: gửi hồ sơ đề xuất cho nhu cầu thu mua của Buyer, mở phiên đấu giá cho lô của mình, hoặc đặt lệnh bán để khớp lệnh. Chi tiết nằm trong Quy chế các cơ chế giao dịch.

### Gửi hồ sơ cho nhu cầu thu mua có bị giữ hàng không?
Không. Gửi hồ sơ chưa giữ chỗ số lượng. Chỉ khi Buyer xác nhận chọn hồ sơ thì số lượng mới được giữ chỗ, và Supplier phải xác nhận lại trong {{rule:confirmationHours}} giờ. Mỗi Supplier gửi tối đa một hồ sơ cho mỗi nhu cầu và chỉ sửa hoặc rút trước thời hạn nhận hồ sơ.

### Đấu giá có bắt buộc bán cho người trả giá cao nhất không?
Không. Supplier tự chọn người mua phù hợp và có thể phân bổ một phần số lượng. Supplier được kết thúc sớm phiên đang diễn ra; các giá đã đặt vẫn được giữ để đánh giá. Phiên đã kết thúc không mở lại được.

### Đặt lệnh bán và khớp lệnh hoạt động thế nào?
Supplier đặt giá tối thiểu chấp nhận cho một lô; đặt lệnh bán sẽ giữ chỗ số lượng đó. Lệnh được khớp theo phiên; lệnh đặt hoặc sửa trong vòng {{rule:sessionCutoffMinutes}} phút trước giờ chạy phiên chờ phiên sau. Kết quả khớp phải được cả hai bên xác nhận trong {{rule:confirmationHours}} giờ.

### Farmora có thu phí giữ hàng hay đặt cọc không?
Không. Farmora không có đặt cọc, không giữ tiền và không thu phí giữ hàng.

## Sau khi có giao dịch

### Supplier phải làm gì với bảng điều khoản?
Supplier hoàn thiện các điều khoản còn thiếu như đóng gói, tiêu chí nghiệm thu, giao hàng, vận chuyển và thanh toán trong {{rule:termSheetReviewHours}} giờ, rồi gửi Buyer xác nhận. Khi Buyer yêu cầu sửa, Supplier gửi phiên bản mới. Đơn giá và số lượng đã chốt không sửa được.

### Supplier phản hồi kết quả nghiệm thu thế nào?
Supplier xem kết quả nghiệm thu và bằng chứng của Buyer, rồi đồng ý hoặc phản đối trong {{rule:discrepancyResponseHours}} giờ. Hai bên tự thống nhất cách xử lý sai lệch; Coordinator có thể hỗ trợ.

### Supplier nhận tiền thế nào?
Buyer chuyển tiền trực tiếp cho Supplier theo hợp đồng và khai báo trên Farmora. Supplier kiểm tra tài khoản rồi xác nhận từng khoản đã nhận. Nghĩa vụ chỉ hoàn tất khi Supplier xác nhận nhận đủ.
