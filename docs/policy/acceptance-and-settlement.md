---
id: acceptance-and-settlement
title: Quy định giao nhận, nghiệm thu, đối soát và thanh toán
audience: [supplier, buyer, coordinator, admin]
lang: vi
version: 1.0
effective_date: 2026-12-05
rules: [acceptanceWindowHours, quantityTolerancePercent, discrepancyResponseHours, settlementConfirmHours, paymentReminderDays, maxEvidenceFileSizeMb]
---

# Quy định giao nhận, nghiệm thu, đối soát và thanh toán

## Giao nhận và nghiệm thu

### Thời hạn ghi nhận giao nhận
Buyer ghi nhận giao nhận khi chuyến hàng đã được cập nhật là đã đến. Buyer có {{rule:acceptanceWindowHours}} giờ sau khi hàng đến để ghi nhận số lượng thực nhận và kết quả nghiệm thu. Một giao dịch có thể có nhiều lần giao nhận tương ứng với nhiều chuyến hàng.

### Ai được ghi nhận kết quả nghiệm thu
Buyer là bên duy nhất ghi nhận kết quả kiểm tra và nghiệm thu. Supplier không được sửa kết luận nghiệm thu của Buyer, nhưng được xem đầy đủ kết quả, bằng chứng và gửi phản hồi chính thức.

### Tiêu chí nghiệm thu
Tiêu chí nghiệm thu lấy theo bảng điều khoản hoặc hợp đồng hai bên đã xác nhận. Farmora không tự đặt ra tiêu chuẩn chất lượng cho giao dịch và không kiểm định hàng tại hiện trường; kết quả của đơn vị kiểm định độc lập, nếu có, được lưu như tài liệu tham khảo.

### Số lượng chấp nhận và từ chối
Số lượng chấp nhận cộng số lượng từ chối không vượt số lượng thực nhận. Khi có hàng bị từ chối, Buyer bắt buộc nêu lý do. Thiếu hụt trong dung sai {{rule:quantityTolerancePercent}}% được chấp nhận mà không cần ghi sai lệch, trừ khi hợp đồng quy định dung sai khác.

## Sai lệch giao nhận

### Báo cáo sai lệch
Mọi sai lệch về số lượng, chất lượng hay quy cách được lưu kèm phân loại, mức độ ảnh hưởng và bằng chứng. Mỗi tệp bằng chứng tối đa {{rule:maxEvidenceFileSizeMb}} MB.

### Supplier phản hồi sai lệch
Supplier có {{rule:discrepancyResponseHours}} giờ để đồng ý hoặc phản đối kết quả nghiệm thu. Quá hạn mà không phản hồi thì Coordinator được báo để theo dõi.

### Xử lý sai lệch theo đồng thuận
Phương án xử lý sai lệch do Buyer và Supplier trao đổi và thống nhất; Farmora chỉ ghi nhận quá trình và kết quả thỏa thuận, Coordinator có thể hỗ trợ. Kết quả nghiệm thu và sai lệch không tự động xác định trách nhiệm bồi thường, không tự động khấu trừ hay hoàn tiền. Sai lệch chưa giải quyết luôn được hiển thị riêng, không được coi là đã chấp nhận.

## Đối soát (Settlement)

### Cách tính giá trị đối soát
Đối soát dựa trên giao dịch và kết quả nghiệm thu đã xác nhận. Giá trị hàng hóa bằng số lượng Buyer chấp nhận nhân đơn giá đã thống nhất. Mọi khoản điều chỉnh cộng hoặc trừ phải có nội dung, số tiền, căn cứ rõ ràng và được cả hai bên đồng ý.

### Xác nhận đối soát
Cả Buyer và Supplier phải xác nhận số tiền đối soát trong {{rule:settlementConfirmHours}} giờ. Chỉ sau khi hai bên xác nhận, nghĩa vụ thanh toán mới được tạo, với thời hạn, phương thức và số đợt theo điều khoản thanh toán của hợp đồng.

## Thanh toán

### Farmora không phải trung gian thanh toán
Farmora không chuyển tiền, không quản lý tài khoản ngân hàng và không tự đối chiếu với ngân hàng. Buyer chuyển tiền trực tiếp cho Supplier bên ngoài nền tảng.

### Buyer khai báo khoản đã thanh toán
Buyer khai báo từng lần thanh toán với số tiền, phương thức và thời điểm, và nên đính kèm chứng từ (bắt buộc với chuyển khoản ngân hàng). Một nghĩa vụ có thể trả nhiều lần; tổng đã trả không vượt số tiền của nghĩa vụ.

### Supplier xác nhận đã nhận tiền
Supplier kiểm tra tài khoản và xác nhận từng khoản Buyer khai báo. Nghĩa vụ chỉ chuyển sang "đã thanh toán" khi Supplier đã xác nhận nhận đủ, không phải khi Buyer tải chứng từ lên. Khoản còn thiếu hoặc đang tranh chấp được hiển thị riêng.

### Nhắc hạn thanh toán
Hai bên được nhắc {{rule:paymentReminderDays}} ngày trước hạn thanh toán. Nghĩa vụ quá hạn chưa được xác nhận đủ sẽ chuyển sang quá hạn và Coordinator được báo.
