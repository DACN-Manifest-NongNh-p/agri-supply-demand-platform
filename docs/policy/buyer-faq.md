---
id: buyer-faq
title: Hỏi đáp dành cho Người mua
audience: [public, buyer, coordinator]
lang: vi
version: 2.0
effective_date: 2026-12-05
rules: [confirmationHours, sessionCutoffMinutes, acceptanceWindowHours, quantityTolerancePercent]
---

# Hỏi đáp dành cho Người mua

## Bắt đầu

### Farmora giúp doanh nghiệp mua nông sản như thế nào?
Farmora giúp Buyer tìm nguồn cung từ các Supplier đã xác minh, chọn đối tác qua một trong ba cơ chế (đăng nhu cầu thu mua, tham gia đấu giá, đặt lệnh mua để khớp lệnh), rồi theo dõi điều khoản, hợp đồng, vận chuyển, nghiệm thu và đối soát của từng giao dịch tại một chỗ. Chi tiết từng cơ chế nằm trong Quy chế các cơ chế giao dịch.

### Buyer cần làm gì trước khi mua?
Buyer cần hoàn tất xác minh doanh nghiệp: khai báo thông tin công ty, tải lên giấy đăng ký doanh nghiệp và giấy ủy quyền nếu người khai báo không phải người đại diện theo pháp luật. Chưa xác minh thì Buyer chỉ xem được chợ, chưa đăng nhu cầu, đặt giá hay đặt lệnh mua được. Chi tiết nằm trong Quy định xác minh.

## Chọn cơ chế giao dịch

### Khi nào nên đăng nhu cầu thu mua?
Đăng nhu cầu thu mua phù hợp khi Buyer muốn nhiều Supplier gửi hồ sơ cạnh tranh rồi tự chọn một hoặc nhiều hồ sơ, có thể thương thảo. Sau khi Buyer xác nhận chọn, Supplier xác nhận lại trong {{rule:confirmationHours}} giờ thì giao dịch được tạo.

### Khi nào nên tham gia đấu giá?
Đấu giá phù hợp khi Supplier đã có lô hàng cụ thể và Buyer muốn đặt giá cạnh tranh. Giá đặt phải từ giá khởi điểm trở lên và được sửa, rút trước khi phiên kết thúc. Supplier tự chọn người mua, không bắt buộc chọn giá cao nhất. Buyer được chọn xác nhận trong {{rule:confirmationHours}} giờ.

### Khi nào nên đặt lệnh mua?
Lệnh mua phù hợp khi Buyer mua hàng hóa phổ biến theo giá thị trường. Buyer đặt giá tối đa chấp nhận; hệ thống khớp với lệnh bán theo phiên, các kết quả cùng nhóm hàng dùng chung một giá khớp. Lệnh đặt trong vòng {{rule:sessionCutoffMinutes}} phút trước giờ chạy phiên chờ phiên sau. Lệnh chưa khớp hết được chuyển sang phiên sau nếu còn hiệu lực.

### Farmora có thu tiền cọc hay giữ hàng cho Buyer không?
Không. Farmora không thu đặt cọc, không giữ tiền và không thu phí giữ hàng. Số lượng chỉ được tạm giữ trên lô cung ứng khi có kết quả đang chờ hai bên xác nhận hoặc đã thành giao dịch.

## Sau khi có giao dịch

### Buyer làm gì với bảng điều khoản và hợp đồng?
Supplier hoàn thiện bảng điều khoản; Buyer xem và xác nhận, hoặc yêu cầu chỉnh sửa kèm lý do. Buyer không sửa trực tiếp và không thể đổi đơn giá hay số lượng đã chốt. Sau đó hai bên cùng xác nhận đã ký hợp đồng. Chi tiết nằm trong Quy định điều khoản, hợp đồng và vận chuyển.

### Ai lo vận chuyển?
Bên tổ chức vận chuyển và bên chịu chi phí theo hợp đồng. Bên tổ chức có thể tự bố trí xe hoặc thuê đơn vị vận tải bên ngoài, có thể tham khảo danh bạ đơn vị vận tải của Farmora. Farmora không điều xe và không đặt xe.

### Nghiệm thu hàng thế nào?
Khi chuyến hàng đã đến, Buyer có {{rule:acceptanceWindowHours}} giờ để ghi nhận số lượng thực nhận, số lượng chấp nhận và từ chối theo tiêu chí trong hợp đồng. Từ chối hàng thì phải nêu lý do và nên kèm bằng chứng. Thiếu hụt trong dung sai {{rule:quantityTolerancePercent}}% không cần ghi sai lệch, trừ khi hợp đồng quy định khác.

### Hàng không đạt thì được xử lý thế nào?
Buyer ghi nhận sai lệch kèm bằng chứng; Supplier phản hồi đồng ý hoặc phản đối. Hai bên tự thống nhất phương án; Coordinator có thể hỗ trợ. Farmora không tự quyết định bồi thường hay khấu trừ tiền.

### Thanh toán cho Supplier thế nào?
Sau khi hai bên xác nhận đối soát, Buyer chuyển tiền trực tiếp cho Supplier theo điều khoản hợp đồng, rồi khai báo khoản đã trả trên Farmora kèm chứng từ. Khoản tiền chỉ được tính là đã thanh toán khi Supplier xác nhận đã nhận.

## Hỗ trợ

### Trợ lý AI trên Farmora giúp được gì?
Trợ lý AI trả lời câu hỏi về quy định của Farmora dựa trên tài liệu chính thức và có thể giúp mở đúng trang hoặc thao tác trên trang khi được nhờ. Câu hỏi về một giao dịch cụ thể nên liên hệ đối tác qua tin nhắn hoặc Coordinator.
