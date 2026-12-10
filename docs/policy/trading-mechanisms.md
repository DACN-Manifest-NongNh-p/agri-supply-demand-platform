---
id: trading-mechanisms
title: Quy chế các cơ chế giao dịch
audience: [public, supplier, buyer, coordinator, admin]
lang: vi
version: 1.0
effective_date: 2026-12-05
rules: [confirmationHours, sessionCutoffMinutes]
---

# Quy chế các cơ chế giao dịch

## Nguyên tắc chung

### Ba cơ chế giao dịch trên Farmora
Farmora có ba cơ chế: Buyer đăng nhu cầu thu mua và các Supplier cạnh tranh gửi hồ sơ (Buyer-led Procurement); Supplier mở phiên đấu giá và các Buyer cạnh tranh đặt giá (Supplier-led Auction); Buyer đặt lệnh mua, Supplier đặt lệnh bán và hệ thống khớp lệnh theo phiên (Order Matching). Buyer và Supplier tự chọn cơ chế; Farmora không chọn thay.

### Lô cung ứng là cơ sở của nguồn cung
Mọi hồ sơ đề xuất, phiên đấu giá và lệnh bán đều phải gắn với một lô cung ứng (Supply Lot) thuộc Supplier. Một lô có thể dùng cho nhiều cơ chế, nhưng tổng số lượng đã giữ chỗ hoặc đang giao dịch không được vượt số lượng của lô. Số lượng đã cam kết cho một giao dịch không được dùng lại cho giao dịch khác.

### Kết quả phải được hai bên xác nhận
Kết quả lựa chọn hồ sơ, đấu giá hay khớp lệnh chỉ trở thành giao dịch (Transaction) khi cả Buyer và Supplier xác nhận. Thời hạn xác nhận là {{rule:confirmationHours}} giờ. Kết quả bị từ chối hoặc hết hạn sẽ trả lại số lượng tạm giữ cho lô cung ứng.

### Farmora không xử lý thanh toán trong giao dịch
Giao dịch được xác nhận không có nghĩa là hàng đã giao hay tiền đã trả. Farmora không có đặt cọc, không giữ tiền và không thu phí giữ hàng. Tiền hàng được thanh toán trực tiếp giữa hai bên theo điều khoản hợp đồng.

## Nhu cầu thu mua (Buyer-led Procurement)

### Gửi hồ sơ đề xuất cho nhu cầu thu mua
Buyer đã xác minh công bố nhu cầu với một thời hạn nhận hồ sơ chung. Supplier đã xác minh gửi hồ sơ dựa trên một lô cung ứng cụ thể; mỗi Supplier gửi tối đa một hồ sơ cho mỗi nhu cầu. Số lượng đề xuất không được lớn hơn số lượng Buyer cần. Hồ sơ chỉ được sửa hoặc rút trước thời hạn nhận hồ sơ. Supplier không xem được giá và nội dung hồ sơ của Supplier khác.

### Gửi hồ sơ chưa giữ hàng
Gửi hồ sơ đề xuất chưa giữ chỗ số lượng trên lô cung ứng. Số lượng chỉ được giữ chỗ khi Buyer xác nhận chọn hồ sơ (Award).

### Buyer chọn hồ sơ và thương thảo
Hệ thống hỗ trợ so sánh, xếp hạng nhưng Buyer là người quyết định. Buyer có thể chọn một hoặc nhiều Supplier; hệ thống không tự phân bổ số lượng. Buyer có thể thương thảo với Supplier có hồ sơ được chọn; điều kiện chốt phải là điều kiện của hồ sơ gốc hoặc điều kiện Supplier đã chấp nhận. Sau khi Buyer xác nhận chọn, Supplier phải xác nhận lại trong {{rule:confirmationHours}} giờ.

### Đóng sớm, mở lại hoặc hủy nhu cầu
Buyer được đóng sớm, mở lại hoặc hủy nhu cầu thu mua nhưng phải ghi lý do; mọi thay đổi đều được lưu lịch sử. Nhu cầu đã đóng không nhận thêm hồ sơ mới trừ khi Buyer mở lại.

## Đấu giá (Supplier-led Auction)

### Mở phiên đấu giá
Chỉ Supplier đã xác minh mới được mở phiên đấu giá, và chỉ cho lô cung ứng của mình. Mỗi phiên gắn với một lô; số lượng đấu giá không vượt số lượng khả dụng; giá khởi điểm phải lớn hơn 0. Supplier được hủy phiên chưa bắt đầu. Khi lô đang có phiên công bố, Supplier không được sửa số lượng, loại, giống, chất lượng hay thời hạn cung ứng của lô.

### Đặt giá trong phiên đấu giá
Chỉ Buyer đã xác minh mới được đặt giá, và giá đặt phải lớn hơn hoặc bằng giá khởi điểm. Buyer chỉ đặt giá khi phiên đang diễn ra và được sửa hoặc rút giá trước khi phiên kết thúc. Đặt giá không giữ chỗ số lượng cho Buyer.

### Kết thúc phiên và chọn người mua
Supplier được kết thúc sớm phiên đang diễn ra; khi đó Farmora ngừng nhận giá mới nhưng giữ các giá đã đặt để Supplier đánh giá. Supplier tự chọn người mua, không bắt buộc chọn giá cao nhất, và có thể phân bổ một phần số lượng. Tổng phân bổ không vượt số lượng đấu giá. Buyer được chọn phải xác nhận kết quả trong {{rule:confirmationHours}} giờ. Phiên đã kết thúc không được mở lại.

## Khớp lệnh (Order Matching)

### Đặt lệnh mua và lệnh bán
Buyer đã xác minh đặt lệnh mua với giá tối đa chấp nhận. Supplier đã xác minh đặt lệnh bán với giá tối thiểu chấp nhận, gắn với lô cung ứng của mình. Giá và số lượng phải lớn hơn 0, đơn vị tính phải tương thích. Đặt lệnh bán giữ chỗ số lượng trên lô cung ứng.

### Phiên khớp lệnh và giờ chốt lệnh
Lệnh được khớp theo từng phiên định kỳ. Lệnh đặt hoặc sửa trong vòng {{rule:sessionCutoffMinutes}} phút trước giờ chạy phiên sẽ chờ phiên sau. Lệnh đã vào phiên đang chạy không được sửa hay hủy cho đến khi phiên chạy xong.

### Cách xác định giá khớp
Hai lệnh chỉ khớp khi hàng hóa tương thích và giá mua tối đa lớn hơn hoặc bằng giá bán tối thiểu. Các kết quả cùng nhóm hàng trong một phiên dùng chung một giá khớp, nằm trong giới hạn giá của các lệnh được khớp. Khối lượng được phân bổ theo giá trước, thời gian đặt lệnh sau; một lệnh có thể khớp với nhiều lệnh đối ứng. Sau mỗi phiên, giá khớp và tổng khối lượng khớp theo nhóm hàng được công bố.

### Lệnh chưa khớp và kết quả khớp
Lệnh chưa khớp hoặc khớp một phần được chuyển sang phiên sau nếu còn hiệu lực, giữ nguyên thứ tự ưu tiên theo thời gian. Lệnh hết hạn tự động chuyển sang hết hiệu lực. Mỗi cặp Buyer – Supplier được khớp có một kết quả riêng; từ chối một kết quả không hủy các kết quả khác. Coordinator không quyết định kết quả khớp thông thường.
