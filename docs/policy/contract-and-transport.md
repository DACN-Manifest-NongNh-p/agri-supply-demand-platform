---
id: contract-and-transport
title: Quy định điều khoản, hợp đồng và vận chuyển
audience: [supplier, buyer, coordinator, admin]
lang: vi
version: 1.0
effective_date: 2026-12-05
rules: [termSheetReviewHours, contractSigningDays, transportPlanConfirmHours]
---

# Quy định điều khoản, hợp đồng và vận chuyển

## Bảng điều khoản (Term Sheet)

### Bảng điều khoản được tạo khi nào
Mỗi giao dịch đã được hai bên xác nhận có một bảng điều khoản. Hệ thống tự điền sẵn thông tin đã chốt: Buyer, Supplier, lô cung ứng, cơ chế giao dịch, số lượng và đơn giá.

### Ai hoàn thiện bảng điều khoản
Supplier bổ sung các điều khoản thương mại còn thiếu như quy cách đóng gói, tiêu chí nghiệm thu, dung sai số lượng, địa điểm và thời gian giao, bên tổ chức vận chuyển, bên chịu chi phí vận chuyển và điều khoản thanh toán. Buyer không sửa trực tiếp mà chỉ xem, xác nhận hoặc yêu cầu Supplier chỉnh sửa kèm lý do.

### Không sửa đơn giá, số lượng đã chốt
Đơn giá, số lượng và lô cung ứng đã được xác nhận ở bước giao dịch không được sửa trên bảng điều khoản. Muốn thay đổi thì hai bên xử lý theo quy trình điều chỉnh hoặc hủy giao dịch riêng.

### Phiên bản và thời hạn xem xét
Mỗi lần Supplier gửi lại sau yêu cầu chỉnh sửa sẽ tạo một phiên bản mới; Buyer phải xác nhận trên phiên bản mới nhất. Nếu một bên không hoàn thiện hoặc xem xét trong {{rule:termSheetReviewHours}} giờ, hệ thống nhắc và Coordinator theo dõi giao dịch đó. Khi hai bên không thống nhất, có thể yêu cầu Coordinator hỗ trợ.

## Hợp đồng

### Hợp đồng có hiệu lực khi nào
Hợp đồng được tạo từ phiên bản bảng điều khoản Buyer đã xác nhận. Cả Buyer và Supplier phải xác nhận trên Farmora rằng hợp đồng đã được ký, trong vòng {{rule:contractSigningDays}} ngày. Hợp đồng chỉ có hiệu lực khi đủ xác nhận của cả hai bên; mới có một bên xác nhận thì bên còn lại được nhắc.

### Từ chối hoặc sửa đổi hợp đồng
Nếu một bên từ chối xác nhận hợp đồng, bên còn lại và Coordinator được thông báo để hủy hoặc xử lý ngoại lệ. Hợp đồng đã có hiệu lực không được sửa trực tiếp; mọi thay đổi phải qua phụ lục sửa đổi được cả hai bên xác nhận.

### Vai trò của Farmora với hợp đồng
Farmora lưu trữ hợp đồng và theo dõi trạng thái xác nhận ký của hai bên. Farmora không thẩm định pháp lý hợp đồng.

## Kế hoạch vận chuyển

### Khi nào lập kế hoạch vận chuyển
Kế hoạch vận chuyển chỉ được lập khi hợp đồng đã có hiệu lực. Bên tổ chức vận chuyển và bên chịu chi phí vận chuyển theo đúng hợp đồng và không nhất thiết là cùng một bên. Kế hoạch phải tuân thủ địa điểm, điều kiện vận chuyển và bảo quản đã thống nhất, và không được làm thay đổi điều khoản đã khóa trong hợp đồng.

### Xác nhận kế hoạch vận chuyển
Bên tổ chức vận chuyển đề xuất kế hoạch; bên còn lại xác nhận hoặc phản hồi trong {{rule:transportPlanConfirmHours}} giờ. Một giao dịch có thể giao nhiều chuyến, nhưng tổng số lượng các kế hoạch còn hiệu lực không vượt số lượng giao dịch.

### Danh bạ đơn vị vận tải
Bên tổ chức vận chuyển có thể tự bố trí xe hoặc thuê đơn vị vận tải bên ngoài, không bắt buộc dùng danh bạ của Farmora. Danh bạ đơn vị vận tải do Coordinator quản lý chỉ có thông tin tham khảo và liên hệ; Farmora không báo giá, không thương lượng và không đặt xe. Farmora không bảo đảm năng lực, chất lượng dịch vụ hay tình trạng sẵn có của đơn vị trong danh bạ; hai bên tự chịu trách nhiệm khi lựa chọn.

## Theo dõi vận chuyển và sự cố

### Cập nhật tiến độ chuyến hàng
Khi hàng đã bàn giao và bắt đầu đi theo kế hoạch đã xác nhận, Buyer hoặc Supplier cập nhật tiến độ chuyến hàng dựa trên thông tin thực tế nhận được. Mỗi cập nhật lưu người cập nhật, thời điểm sự kiện và thời điểm ghi nhận. Farmora không theo dõi hành trình xe trực tiếp và không xác minh thực địa thông tin tiến độ.

### Báo cáo sự cố vận chuyển
Một chuyến hàng có thể có nhiều sự cố. Khi báo sự cố phải nêu loại sự cố, mức độ ảnh hưởng và mô tả; ảnh hoặc tài liệu bằng chứng không bắt buộc nhưng nên đính kèm. Các bên của giao dịch được thông báo ngay. Ghi nhận sự cố không tự động xác định trách nhiệm pháp lý hay bồi thường.

### Hàng đã đến không có nghĩa là đã nghiệm thu
Trạng thái "đã đến" chỉ cho biết hàng đã đến địa điểm giao theo thông tin cập nhật. Trạng thái này không có nghĩa Buyer đã nhận đủ hàng hay đã nghiệm thu.
