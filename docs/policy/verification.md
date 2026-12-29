---
id: verification
title: Quy định xác minh Nhà cung cấp, vùng sản xuất và Người mua
audience: [public, supplier, buyer, coordinator, admin]
lang: vi
version: 1.0
effective_date: 2026-12-05
rules: [maxEvidenceFileSizeMb]
---

# Quy định xác minh Nhà cung cấp, vùng sản xuất và Người mua

## Xác minh Nhà cung cấp (Supplier)

### Supplier được dùng gì trước khi xác minh
Supplier được đăng ký tài khoản và dùng các chức năng cơ bản (xem chợ, khai báo hồ sơ, khai báo vùng sản xuất) trước khi hoàn tất xác minh. Supplier phải hoàn tất xác minh danh tính trước khi được đăng bán lô cung ứng (Supply Lot), gửi hồ sơ đề xuất, mở đấu giá hay đặt lệnh bán.

### Hồ sơ xác minh danh tính Supplier
Supplier khai báo thông tin cá nhân hoặc tổ chức và tải lên giấy tờ chứng minh, mỗi tệp tối đa {{rule:maxEvidenceFileSizeMb}} MB. Coordinator kiểm tra hồ sơ và đưa ra một trong ba kết quả: xác minh, yêu cầu bổ sung (kèm nội dung cần bổ sung) hoặc từ chối (kèm lý do).

### Xác minh vùng sản xuất (Production Area)
Supplier phải khai báo ít nhất một vùng sản xuất trước khi tạo lô cung ứng. Một Supplier có thể khai báo nhiều vùng; mỗi vùng được xác minh độc lập và có mã vùng nội bộ riêng. Vùng sản xuất chưa được xác minh không được dùng làm nguồn gốc cho kế hoạch sản xuất hay lô cung ứng. Tổng diện tích canh tác các cây trồng không được vượt quá diện tích vùng sản xuất.

### Mã số vùng trồng (PUC)
PUC không bắt buộc với mọi vùng sản xuất. PUC chỉ hiển thị "đã xác minh" khi Farmora đã kiểm tra và ghi nhận kết quả phù hợp. Xác minh của Farmora không thay thế việc cấp mã số vùng trồng, chứng nhận pháp lý hay chứng nhận chất lượng của cơ quan có thẩm quyền.

### Trạng thái xác minh Supplier và vùng sản xuất độc lập
Trạng thái xác minh danh tính Supplier và trạng thái xác minh từng vùng sản xuất được quản lý riêng. Supplier đã xác minh vẫn cần vùng sản xuất được xác minh mới tạo được lô cung ứng từ vùng đó.

## Xác minh Người mua (Buyer)

### Buyer được dùng gì trước khi xác minh
Buyer chưa được xác minh có thể xem chợ nguồn cung nhưng không được công bố nhu cầu thu mua, đặt giá đấu, đặt lệnh mua hay thực hiện hành động tạo cam kết giao dịch.

### Hồ sơ xác minh Buyer
Buyer khai báo thông tin doanh nghiệp và tải lên giấy đăng ký doanh nghiệp hoặc tài liệu tương đương. Người đăng ký tài khoản không mặc nhiên là người đại diện theo pháp luật; nếu người khai báo là người được ủy quyền thì phải có giấy ủy quyền. Xác minh người đại diện chỉ thực hiện sau khi thông tin doanh nghiệp đạt.

### Ai quyết định kết quả xác minh Buyer
Chỉ Coordinator được phân quyền mới xác nhận, yêu cầu bổ sung hoặc từ chối hồ sơ Buyer. Khi hồ sơ cần bổ sung, Buyer cập nhật theo yêu cầu rồi gửi lại. Khi thông tin pháp lý quan trọng thay đổi, Farmora có thể yêu cầu Buyer xác minh lại.

### Ý nghĩa của trạng thái đã xác minh
Trạng thái "đã xác minh" chỉ là kết quả xác minh nội bộ của Farmora. Trạng thái này không bảo đảm năng lực tài chính, khả năng thanh toán của Buyer hay chất lượng hàng của Supplier.

## Lịch sử xác minh

### Farmora lưu gì khi xác minh
Mọi kết quả xác minh đều lưu người xử lý, thời điểm, kết quả và lý do từ chối hoặc nội dung yêu cầu bổ sung.
