---
# Generated from farmora_docs/analysis/3.1. analysis_buyer_led_procurement.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-3-1-buyer-led-procurement
title: "Quy trình B3.1. Giao dịch khởi tạo bởi Buyer"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-14
status: "Draft – chờ review"
---

# Quy trình B3.1. Giao dịch khởi tạo bởi Buyer

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này đặc tả chi tiết cơ chế **Buyer-led Procurement** thuộc phân hệ B3. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động của Buyer và Supplier từ khi tạo nhu cầu mua đến khi xác nhận kết quả lựa chọn.
- Phần khớp lệnh **Proposal Matching & Selection**: Farmora kiểm tra, so sánh, xếp hạng; Buyer lựa chọn hồ sơ, thương thảo với Supplier (nếu cần) và xác nhận kết quả.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

Các quy tắc chung của phân hệ (BR-B3-01 → BR-B3-07) được áp dụng và không nhắc lại – xem tài liệu B3.

### 1.2. Mô tả nghiệp vụ

Buyer tạo nhu cầu mua nông sản (**Demand**), khai báo thông tin về sản phẩm, số lượng, chất lượng, thời gian và địa điểm giao hàng.

Buyer công bố Demand lên Farmora và thiết lập thời hạn tiếp nhận đề xuất. Các Supplier truy cập danh sách Demand đang mở, xem yêu cầu mua và gửi hồ sơ đề xuất cung ứng (**Supplier Proposal**). Mỗi hồ sơ gồm Supply Lot dự kiến dùng để đáp ứng nhu cầu, số lượng có thể cung cấp, giá chào bán, chất lượng, thời gian giao hàng và tài liệu chứng minh.

Khi thời hạn tiếp nhận kết thúc, Buyer xem xét các hồ sơ, đánh giá theo tiêu chí đã thiết lập hoặc trực tiếp lựa chọn một hoặc nhiều hồ sơ phù hợp. Farmora hỗ trợ kiểm tra điều kiện, so sánh và xếp hạng.

Hệ thống **không phân bổ số lượng** cho từng Supplier. Buyer chọn hồ sơ theo đúng số lượng Supplier đã đề xuất; tổng số lượng các hồ sơ được chọn có thể nhỏ hơn, bằng hoặc lớn hơn số lượng dự kiến của Demand, tùy nhu cầu của Buyer và điều kiện bán của Supplier. Nếu cần, Buyer thương thảo lại với từng Supplier để điều chỉnh giá hoặc điều kiện cho phù hợp.

Sau khi Buyer xác nhận kết quả, hệ thống ghi nhận các Supplier được chọn cùng điều kiện đã thống nhất; Supplier xác nhận lại khả năng thực hiện; giao dịch chuyển sang quy trình hình thành giao dịch (Term Sheet, Contract).

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B3.1-01 | Giúp Buyer thu thập nhiều phương án cung ứng cho một nhu cầu trong thời hạn xác định | Mỗi Demand `PUBLISHED` có thời hạn tiếp nhận và tự động đóng đúng hạn |
| BO-B3.1-02 | Bảo đảm mọi hồ sơ đề xuất có nguồn cung thực tế, truy xuất được | 100% Supplier Proposal tham chiếu Supply Lot hợp lệ của chính Supplier |
| BO-B3.1-03 | Hỗ trợ Buyer ra quyết định khách quan nhưng giữ quyền quyết định cho Buyer | Hệ thống cung cấp so sánh và xếp hạng; 100% Award do Buyer xác nhận |
| BO-B3.1-04 | Cho phép đáp ứng một nhu cầu bằng nhiều nguồn cung, linh hoạt theo thương thảo | Buyer chọn được một hoặc nhiều hồ sơ và thương thảo giá, điều kiện với từng Supplier trước khi chốt |
| BO-B3.1-05 | Không cam kết vượt khả năng cung ứng | Số lượng mỗi hồ sơ không vượt số lượng dự kiến của Demand khi gửi; số lượng chốt không vượt `available_quantity` của Supply Lot |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B3.1.1 | Tạo nhu cầu mua (Create Demand) | Buyer khai báo sản phẩm, số lượng, chất lượng, giao hàng, thương mại, yêu cầu bổ sung |
| B3.1.2 | Công bố nhu cầu (Publish Demand) | Thiết lập tiêu đề, phạm vi Supplier, thời hạn tiếp nhận, tiêu chí lựa chọn; công bố |
| B3.1.3 | Supplier gửi hồ sơ đề xuất (Supplier Proposal Submission) | Supplier chọn Demand, gửi hồ sơ tham chiếu Supply Lot; hệ thống kiểm tra hợp lệ |
| B3.1.4 | Đóng tiếp nhận hồ sơ (Close Submission) | Tự động đóng khi đến hạn hoặc Buyer đóng sớm có lý do |
| B3.1.5 | Đánh giá và lựa chọn Supplier (Proposal Evaluation & Supplier Selection) | Lựa chọn thủ công hoặc đánh giá theo tiêu chí có tính điểm, xếp hạng |
| B3.1.6 | Thương thảo và xác nhận kết quả (Negotiation & Award Confirmation) | Buyer thương thảo giá, điều kiện với Supplier được chọn (nếu cần), xác nhận Award; Supplier xác nhận lại |

### 3.2. Ngoài phạm vi

- Hệ thống tự phân bổ số lượng cho từng Supplier hoặc kiểm tra tổng số lượng các hồ sơ được chọn so với Demand.
- Khớp lệnh tự động theo phiên (B3.3 – Order Matching). Thương thảo trong B3.1.6 chỉ diễn ra giữa Buyer và Supplier có hồ sơ đã được chọn của một Demand.
- Đấu giá trả giá công khai theo thời gian thực.
- Lập Term Sheet, Contract và các bước thực hiện giao dịch.
- Thanh toán (BR-B3-07).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B3.1 |
|---|---|---|
| **Buyer** | Người dùng | Tạo và công bố Demand; thiết lập thời hạn và tiêu chí; đóng sớm hoặc hủy Demand; đánh giá, lựa chọn hồ sơ; thương thảo với Supplier; xác nhận Award |
| **Supplier** | Người dùng | Xem Demand đang mở; gửi, sửa (trước hạn) hoặc rút hồ sơ đề xuất; phản hồi đề nghị thương thảo của Buyer; xác nhận lại hoặc từ chối kết quả được chọn |
| **Farmora System** | Hệ thống | Kiểm tra hợp lệ Demand và hồ sơ (gồm số lượng hồ sơ không vượt số lượng dự kiến của Demand); tự động đóng tiếp nhận; cung cấp so sánh; tính điểm, xếp hạng; ghi nhận thương thảo; giữ chỗ/giải phóng số lượng trên Supply Lot; ghi nhận lịch sử |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Demand | Nhu cầu mua do Buyer tạo |
| DemandItem | Sản phẩm và số lượng cần mua trong một Demand |
| DemandEvaluationCriteria | Tiêu chí và trọng số đánh giá hồ sơ của một Demand |
| Supplier Proposal | Hồ sơ đề xuất cung ứng của Supplier cho một Demand, tham chiếu một Supply Lot |
| ProposalEvidence | Tài liệu, hình ảnh, chứng nhận đính kèm hồ sơ đề xuất |
| ProposalEvaluation | Kết quả đánh giá, chấm điểm một hồ sơ |
| Award | Kết quả lựa chọn Supplier của một Demand do Buyer xác nhận |
| AwardAllocation | Một hồ sơ đề xuất được chọn trong Award, kèm số lượng, giá và điều kiện cuối cùng đã thống nhất (theo hồ sơ gốc hoặc sau thương thảo) |
| ProposalNegotiation | Một lượt đề nghị điều chỉnh giá/điều kiện giữa Buyer và Supplier cho một hồ sơ được chọn |
| Submission Deadline | Thời hạn tiếp nhận hồ sơ đề xuất, chung cho cả Demand |
| Manual Selection | Buyer tự xem, so sánh và quyết định |
| Criteria-based Evaluation | Hệ thống tính điểm, xếp hạng theo tiêu chí và trọng số để Buyer tham khảo |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Buyer đã đăng nhập; để công bố Demand và xác nhận Award, BuyerProfile phải `VERIFIED` (BRD B0-Buyer). Supplier gửi hồ sơ có danh tính `VERIFIED` và có ít nhất một Supply Lot ở trạng thái cho phép giao dịch |
| Hậu điều kiện (thành công) | Demand ở trạng thái `AWARDED`; mỗi AwardAllocation được Supplier xác nhận có điều kiện cuối cùng đã thống nhất, số lượng giữ chỗ tương ứng trên Supply Lot và dữ liệu để tạo Term Sheet |
| Hậu điều kiện (không thành) | Demand ở `NO_PROPOSAL` hoặc `CANCELLED`; không có số lượng nào bị giữ chỗ |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B3.1-xx` là yêu cầu chức năng; `B3.1-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.8). Mỗi yêu cầu có tiêu chí nghiệm thu ở mục 12.

### 7.1. B3.1.1 – Tạo nhu cầu mua (Create Demand)

**Mục tiêu:** Ghi nhận đầy đủ yêu cầu mua của Buyer làm cơ sở cho Supplier đề xuất.

**Tác nhân:** Buyer, Farmora System.

**Thông tin cần khai báo**

| Nhóm thông tin | Thuộc tính | Bắt buộc |
|---|---|---|
| Product Information | Loại nông sản, giống, mô tả sản phẩm | Loại nông sản: Có · Giống: Không *(xem A-03)* · Mô tả: Có |
| Quantity | Số lượng cần mua, đơn vị tính | Có |
| Quality Requirements | Tiêu chuẩn chất lượng, kích thước, độ chín, quy cách | Không |
| Delivery Requirements | Thời gian giao hàng, địa điểm nhận hàng | Có |
| Commercial Requirements | Ngân sách dự kiến, điều kiện thương mại | Không |
| Additional Requirements | Tài liệu, chứng nhận hoặc yêu cầu bổ sung | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Truy cập chức năng quản lý nhu cầu mua, chọn tạo Demand mới |
| 2 | System | Hiển thị biểu mẫu Demand; danh mục loại nông sản, giống, đơn vị tính, tiêu chuẩn chất lượng lấy từ danh mục Farmora |
| 3 | Buyer | Khai báo thông tin theo bảng trên |
| 4 | Buyer | Lưu Demand |
| 5 | System | Kiểm tra B3.1-VAL01 → B3.1-VAL04 |
| 6 | System | Tạo Demand và DemandItem, sinh `demand_code`, đặt trạng thái `DRAFT` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.1-E1 | Thiếu trường bắt buộc hoặc dữ liệu không hợp lệ | Không lưu; chỉ rõ lỗi từng trường; giữ dữ liệu đã nhập |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-01 | Buyer tạo được Demand gồm đủ sáu nhóm thông tin; loại nông sản, giống, đơn vị tính, tiêu chuẩn lấy từ danh mục Farmora | Must |
| FR-B3.1-02 | Hệ thống kiểm tra dữ liệu Demand trước khi lưu và chỉ rõ lỗi theo từng trường | Must |
| FR-B3.1-03 | Hệ thống tạo Demand, sinh `demand_code` duy nhất, đặt trạng thái `DRAFT`; Buyer sửa được Demand khi còn `DRAFT` | Must |

**Đầu ra:** Demand · DemandItem · Trạng thái `DRAFT`.

### 7.2. B3.1.2 – Công bố nhu cầu (Publish Demand)

**Mục tiêu:** Thiết lập quy tắc tiếp nhận và đánh giá, rồi đưa Demand đến các Supplier.

**Tác nhân:** Buyer, Farmora System.

**Thông tin công bố**

| Thuộc tính | Mô tả | Bắt buộc |
|---|---|---|
| Tiêu đề và mô tả nhu cầu | Nội dung hiển thị cho Supplier | Có |
| Phạm vi Supplier | Tất cả Supplier đã xác minh, hoặc giới hạn theo điều kiện (ví dụ khu vực, tiêu chuẩn) | Có *(xem Q-02)* |
| Submission Deadline | Thời hạn tiếp nhận hồ sơ | Có |
| Tiêu chí lựa chọn | Danh sách tiêu chí và trọng số (nếu dùng đánh giá theo tiêu chí) | Không |

Demand không thiết lập quy tắc phân bổ. Buyer có thể chọn một hoặc nhiều hồ sơ ở bước B3.1.5 – B3.1.6, hệ thống không ràng buộc tổng số lượng các hồ sơ được chọn.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Mở Demand `DRAFT`, chọn công bố |
| 2 | Buyer | Khai báo thông tin công bố theo bảng trên |
| 3 | System | Kiểm tra B3.1-VAL05 → B3.1-VAL07 |
| 4 | Buyer | Xác nhận công bố |
| 5 | System | Lưu DemandEvaluationCriteria (nếu có), đặt trạng thái `PUBLISHED`, ghi `published_at` |
| 6 | System | Đưa Demand vào danh sách Demand đang mở cho Supplier thuộc phạm vi; gửi thông báo *(Should)* |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.2-E1 | Thời hạn tiếp nhận không hợp lệ hoặc tổng trọng số tiêu chí khác 100% | Không công bố; chỉ rõ lỗi |
| B3.1.2-A1 | Buyer hủy Demand trước khi có hồ sơ | Trạng thái `CANCELLED`, bắt buộc lý do |
| B3.1.2-A2 | Buyer hủy Demand đã có hồ sơ | Trạng thái `CANCELLED`, bắt buộc lý do; mọi hồ sơ chuyển `NOT_SELECTED` và Supplier được thông báo |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-04 | Buyer thiết lập được tiêu đề, mô tả, phạm vi Supplier, Submission Deadline và tiêu chí lựa chọn | Must |
| FR-B3.1-05 | Buyer khai báo được tiêu chí đánh giá với trọng số; hệ thống bắt buộc tổng trọng số bằng 100% | Should |
| FR-B3.1-06 | Khi công bố, hệ thống chuyển Demand sang `PUBLISHED` và hiển thị cho các Supplier thuộc phạm vi | Must |
| FR-B3.1-07 | Sau khi công bố, Buyer không được sửa số lượng, yêu cầu chất lượng và tiêu chí lựa chọn *(xem Q-03)* | Must |
| FR-B3.1-08 | Buyer hủy được Demand ở bất kỳ trạng thái nào trước `AWARDED`, bắt buộc nhập lý do; các Supplier đã gửi hồ sơ được thông báo | Must |

**Đầu ra:** Demand `PUBLISHED` · DemandEvaluationCriteria.

### 7.3. B3.1.3 – Supplier gửi hồ sơ đề xuất (Supplier Proposal Submission)

**Mục tiêu:** Tiếp nhận các phương án cung ứng có nguồn cung thực tế cho Demand.

**Tác nhân:** Supplier, Farmora System.

**Thông tin hồ sơ đề xuất**

| Nhóm thông tin | Thuộc tính | Bắt buộc |
|---|---|---|
| Supply Lot | Lô hàng dùng để đáp ứng Demand | Có |
| Product Information | Loại nông sản, giống, nguồn gốc | Tự động lấy từ Supply Lot |
| Quantity | Số lượng cam kết cung cấp – không vượt số lượng dự kiến của Demand | Có |
| Price | Giá chào bán và đơn vị tính, tiền tệ | Có |
| Quality | Thông tin chất lượng và tiêu chuẩn đáp ứng | Mặc định lấy từ Supply Lot, Supplier bổ sung |
| Delivery | Thời gian, địa điểm và phương thức giao hàng | Có |
| Evidence | Hình ảnh, chứng nhận và tài liệu liên quan | Theo yêu cầu bổ sung của Demand |
| Additional Terms | Các điều kiện cung ứng bổ sung | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập danh sách Demand đang mở, lọc theo loại nông sản, khu vực, thời gian giao hàng |
| 2 | Supplier | Chọn một Demand, xem chi tiết yêu cầu |
| 3 | Supplier | Chọn gửi hồ sơ đề xuất |
| 4 | System | Hiển thị danh sách Supply Lot của Supplier ở trạng thái cho phép giao dịch và cùng loại nông sản với Demand |
| 5 | Supplier | Chọn Supply Lot; hệ thống tự điền thông tin sản phẩm, nguồn gốc, chất lượng từ Supply Lot |
| 6 | Supplier | Khai báo số lượng cam kết, giá, thời gian và địa điểm giao hàng, điều kiện bổ sung; đính kèm bằng chứng |
| 7 | Supplier | Gửi hồ sơ |
| 8 | System | Kiểm tra B3.1-VAL08 → B3.1-VAL16 |
| 9 | System | Lưu SupplierProposal và ProposalEvidence, sinh `proposal_code`, đặt trạng thái `SUBMITTED`, ghi `submitted_at`; thông báo Buyer *(Should)* |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.3-E1 | Hồ sơ không đạt ràng buộc, ví dụ số lượng cam kết lớn hơn số lượng dự kiến của Demand | Không lưu; chỉ rõ lỗi từng trường |
| B3.1.3-E2 | Gửi sau Submission Deadline hoặc Demand không còn `PUBLISHED` | Từ chối gửi |
| B3.1.3-E3 | Supplier đã có hồ sơ còn hiệu lực cho Demand này | Từ chối gửi hồ sơ mới; cho phép sửa hồ sơ hiện có (MVP – BR-B3.1-03) |
| B3.1.3-A1 | Supplier sửa hồ sơ trước hạn | Kiểm tra lại ràng buộc; lưu phiên bản cũ vào lịch sử |
| B3.1.3-A2 | Supplier rút hồ sơ trước hạn | Trạng thái `WITHDRAWN`; Supplier được gửi lại hồ sơ mới trước hạn |
| B3.1.3-A3 | Supply Lot của hồ sơ chuyển sang trạng thái không cho phép giao dịch hoặc `available_quantity` < số lượng cam kết trước khi Award | Hồ sơ chuyển `INVALID`, Supplier và Buyer được thông báo |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-09 | Supplier xem được danh sách Demand `PUBLISHED` thuộc phạm vi của mình, lọc được theo loại nông sản, khu vực, thời gian giao hàng | Must |
| FR-B3.1-10 | Supplier gửi được hồ sơ đề xuất bắt buộc tham chiếu một Supply Lot của chính mình; thông tin sản phẩm, nguồn gốc, chất lượng tự lấy từ Supply Lot | Must |
| FR-B3.1-11 | Hệ thống kiểm tra toàn bộ ràng buộc B3.1-VAL08 → B3.1-VAL16 khi gửi và khi sửa hồ sơ, trong đó số lượng cam kết không được lớn hơn số lượng dự kiến của Demand | Must |
| FR-B3.1-12 | Supplier sửa hoặc rút được hồ sơ trước Submission Deadline; mọi lần sửa được lưu lịch sử | Must |
| FR-B3.1-13 | Trong MVP, mỗi Supplier chỉ có tối đa một hồ sơ còn hiệu lực cho mỗi Demand | Must |
| FR-B3.1-14 | Supplier không xem được hồ sơ, giá đề xuất của Supplier khác | Must |
| FR-B3.1-15 | Một Supplier gửi được hồ sơ cho nhiều Demand khác nhau, kể cả dùng cùng một Supply Lot | Must |
| FR-B3.1-16 | Hệ thống chuyển hồ sơ sang `INVALID` khi Supply Lot tham chiếu không còn đáp ứng điều kiện trước khi Award | Should |

**Đầu ra:** SupplierProposal `SUBMITTED` · ProposalEvidence · Lịch sử chỉnh sửa hồ sơ.

### 7.4. B3.1.4 – Đóng tiếp nhận hồ sơ (Close Submission)

**Mục tiêu:** Chốt danh sách hồ sơ tham gia tại một thời điểm xác định để Buyer đánh giá công bằng.

**Tác nhân:** Farmora System, Buyer.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Khi đến Submission Deadline, tự động đóng chức năng gửi hồ sơ cho Demand |
| 2 | System | Khóa nội dung các hồ sơ đã gửi; Supplier không gửi mới, không sửa, không rút |
| 3 | System | Nếu có ít nhất một hồ sơ `SUBMITTED`: Demand chuyển `CLOSED`; thông báo Buyer bắt đầu đánh giá |
| 4 | System | Nếu không có hồ sơ: Demand chuyển `NO_PROPOSAL`; thông báo Buyer |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.4-A1 | Buyer chủ động đóng sớm | Bắt buộc nhập lý do; hệ thống lưu thời điểm, người thực hiện, lý do; xử lý như bước 2–4 |
| B3.1.4-A2 | Buyer mở lại tiếp nhận sau khi đóng *(xem Q-04)* | Chỉ khi chưa `AWARDED`; bắt buộc thời hạn mới và lý do; ghi lịch sử; Demand về `PUBLISHED` |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-17 | Hệ thống tự động đóng tiếp nhận đúng Submission Deadline, không cần thao tác của Buyer | Must |
| FR-B3.1-18 | Sau khi đóng, hệ thống chặn gửi mới, sửa và rút hồ sơ; hồ sơ đã gửi được giữ nguyên | Must |
| FR-B3.1-19 | Hệ thống chuyển Demand sang `CLOSED` nếu có hồ sơ, hoặc `NO_PROPOSAL` nếu không có | Must |
| FR-B3.1-20 | Buyer đóng sớm được Demand, bắt buộc nhập lý do; hệ thống lưu thời điểm và lý do | Must |
| FR-B3.1-21 | Buyer mở lại được tiếp nhận khi chưa `AWARDED`, với thời hạn mới và lý do được ghi nhận | Could |

**Đầu ra:** Demand `CLOSED` hoặc `NO_PROPOSAL` · Danh sách hồ sơ đã khóa · Lịch sử đóng/mở.

### 7.5. B3.1.5 – Đánh giá và lựa chọn Supplier (Proposal Evaluation & Supplier Selection)

**Mục tiêu:** Hỗ trợ Buyer so sánh các hồ sơ và chọn Supplier phù hợp.

**Tác nhân:** Buyer, Farmora System.

**Hai cách lựa chọn**

| Cách | Mô tả |
|---|---|
| **A. Manual Selection** | Buyer xem từng hồ sơ, so sánh giá, số lượng, chất lượng, thời gian giao hàng và tự quyết định |
| **B. Criteria-based Evaluation** | Buyer dùng tiêu chí đã khai báo khi công bố (hoặc thiết lập lúc đánh giá). Farmora tính điểm và xếp hạng để Buyer tham khảo |

**Ví dụ tiêu chí**

| Tiêu chí | Trọng số |
|---|---|
| Giá cung ứng | 40% |
| Chất lượng | 30% |
| Khả năng cung ứng | 20% |
| Thời gian giao hàng | 10% |

Hệ thống cung cấp kết quả đánh giá để Buyer tham khảo. **Buyer là người quyết định cuối cùng**, không bắt buộc chọn Supplier có điểm cao nhất. Cách quy đổi từng tiêu chí ra điểm – xem A-06 và Q-05.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Mở Demand `CLOSED`; hệ thống chuyển Demand sang `UNDER_EVALUATION`, các hồ sơ `SUBMITTED` sang `UNDER_REVIEW` |
| 2 | System | Kiểm tra lại điều kiện hợp lệ của từng hồ sơ (Eligibility Validation); đánh dấu `INVALID` nếu Supply Lot không còn đáp ứng |
| 3 | System | Hiển thị bảng so sánh: Supplier, Supply Lot, nguồn gốc, PUC (nếu đã xác minh), số lượng, giá, chất lượng (phân biệt tự khai báo/đã kiểm tra tài liệu), thời gian giao hàng, bằng chứng |
| 4 | Buyer | Chọn cách lựa chọn A hoặc B |
| 5 | System | Nếu B: tính điểm từng tiêu chí, tổng điểm có trọng số, xếp hạng; lưu ProposalEvaluation |
| 6 | Buyer | Xem chi tiết hồ sơ, bằng chứng; chọn một hoặc nhiều hồ sơ. Hệ thống hiển thị tổng số lượng các hồ sơ đang chọn so với số lượng dự kiến của Demand để Buyer tham khảo, không chặn khi tổng nhỏ hơn hoặc lớn hơn |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.5-A1 | Buyer chọn hồ sơ không có điểm cao nhất | Cho phép; ghi nhận lựa chọn của Buyer *(lý do: tùy chọn – xem Q-06)* |
| B3.1.5-A2 | Không có hồ sơ nào phù hợp | Buyer hủy Demand kèm lý do (FR-B3.1-08) |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-22 | Hệ thống kiểm tra lại điều kiện hợp lệ của hồ sơ khi bắt đầu đánh giá và khi xác nhận Award | Must |
| FR-B3.1-23 | Hệ thống hiển thị bảng so sánh các hồ sơ hợp lệ theo giá, số lượng, chất lượng, thời gian giao hàng, nguồn gốc và bằng chứng | Must |
| FR-B3.1-24 | Hệ thống tính điểm và xếp hạng hồ sơ theo tiêu chí, trọng số khi Buyer dùng cách đánh giá theo tiêu chí; lưu kết quả vào ProposalEvaluation | Should |
| FR-B3.1-25 | Kết quả xếp hạng chỉ mang tính tham khảo; Buyer chọn được bất kỳ hồ sơ hợp lệ nào | Must |
| FR-B3.1-26 | Thông tin chất lượng trong bảng so sánh phân biệt rõ `SELF_DECLARED` và `DOCUMENT_VERIFIED` (theo B2) | Must |
| FR-B3.1-27 | Buyer chọn được một hoặc nhiều hồ sơ; hệ thống không giới hạn số hồ sơ được chọn và không kiểm tra tổng số lượng các hồ sơ được chọn so với Demand | Must |

**Đầu ra:** ProposalEvaluation (nếu có) · Danh sách hồ sơ được chọn.

### 7.6. B3.1.6 – Thương thảo và xác nhận kết quả (Negotiation & Award Confirmation)

**Mục tiêu:** Cho phép Buyer thương thảo lại giá và điều kiện với các Supplier đã chọn (nếu cần), sau đó chốt kết quả lựa chọn.

**Tác nhân:** Buyer, Supplier, Farmora System.

**Nguyên tắc**

- Hệ thống **không phân bổ số lượng** cho từng Supplier và **không kiểm tra tổng số lượng** các hồ sơ được chọn so với Demand. Ràng buộc số lượng duy nhất với Demand là số lượng của mỗi hồ sơ không được lớn hơn số lượng dự kiến của Demand, đã kiểm tra khi Supplier gửi hồ sơ (B3.1-VAL12).
- Buyer chọn hồ sơ theo số lượng Supplier đã đề xuất. Tổng số lượng các hồ sơ được chọn có thể nhỏ hơn, bằng hoặc lớn hơn nhu cầu, tùy quyết định của Buyer và điều kiện bán của Supplier.
- Muốn điều chỉnh giá hoặc điều kiện, Buyer thương thảo trực tiếp với từng Supplier. Điều kiện chỉ thay đổi khi Supplier chấp nhận.

**Ví dụ:** Buyer cần 20 tấn xoài.

| Supplier | Giá đề xuất | Số lượng hồ sơ | Thương thảo | Kết quả chốt |
|---|---|---|---|---|
| A | 25.000 VNĐ/kg | 8 tấn | Không | 8 tấn · 25.000 VNĐ/kg |
| B | 26.000 VNĐ/kg | 10 tấn | Buyer đề nghị 25.500, Supplier chấp nhận | 10 tấn · 25.500 VNĐ/kg |
| C | 27.000 VNĐ/kg | 10 tấn | Không | 10 tấn · 27.000 VNĐ/kg |
| **Tổng** | | | | **28 tấn** (lớn hơn nhu cầu 20 tấn, hệ thống không chặn) |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Với các hồ sơ đã chọn ở B3.1.5, xem lại chi tiết; hệ thống hiển thị tổng số lượng và tổng giá trị dự kiến để tham khảo |
| 2 | Buyer | Nếu cần, gửi đề nghị thương thảo cho từng hồ sơ: giá mới và/hoặc điều kiện mới (thời gian, địa điểm giao hàng, điều kiện bổ sung), kèm ghi chú |
| 3 | Supplier | Phản hồi đề nghị: chấp nhận, từ chối, hoặc gửi đề nghị lại |
| 4 | System | Ghi nhận từng lượt thương thảo (ProposalNegotiation); khi Supplier chấp nhận, cập nhật điều kiện đã thống nhất cho hồ sơ đó |
| 5 | Buyer | Xác nhận kết quả lựa chọn cho danh sách hồ sơ cuối cùng |
| 6 | System | Kiểm tra B3.1-VAL17 → B3.1-VAL19 |
| 7 | System | Tạo Award và các AwardAllocation: số lượng, giá và điều kiện lấy từ hồ sơ gốc hoặc từ kết quả thương thảo đã được Supplier chấp nhận. Giữ chỗ số lượng trên từng Supply Lot. Hồ sơ được chọn chuyển `SELECTED`, hồ sơ còn lại chuyển `NOT_SELECTED`. Demand chuyển `AWARDED` |
| 8 | System | Thông báo cho các Supplier được chọn và không được chọn |
| 9 | Supplier | Xác nhận lại khả năng thực hiện theo điều kiện đã chốt, hoặc từ chối kèm lý do |
| 10 | System | Ghi nhận xác nhận; AwardAllocation `CONFIRMED` đủ điều kiện chuyển sang Term Sheet |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.1.6-A1 | Supplier từ chối đề nghị thương thảo | Hồ sơ giữ nguyên điều kiện gốc; Buyer chọn giữ hồ sơ với điều kiện gốc, tiếp tục thương thảo hoặc bỏ chọn hồ sơ |
| B3.1.6-A2 | Supplier gửi đề nghị lại | Buyer chấp nhận, từ chối hoặc đề nghị tiếp; mọi lượt được lưu lịch sử *(giới hạn số lượt – xem Q-07)* |
| B3.1.6-A3 | Buyer xác nhận Award khi còn lượt thương thảo chưa được phản hồi | Không cho xác nhận hồ sơ đó cho đến khi lượt thương thảo kết thúc hoặc Buyer rút đề nghị |
| B3.1.6-A4 | Supplier từ chối xác nhận lại sau khi có Award | Giải phóng giữ chỗ trên Supply Lot; AwardAllocation `DECLINED`; Buyer được thông báo và có thể chọn bổ sung hồ sơ hợp lệ khác *(xem Q-07)* |
| B3.1.6-A5 | Supplier không phản hồi trong thời hạn xác nhận | Xử lý như từ chối *(thời hạn – xem Q-08)* |
| B3.1.6-E1 | Tại thời điểm xác nhận Award, `available_quantity` của Supply Lot nhỏ hơn số lượng của hồ sơ (do giao dịch khác đã giữ chỗ) | Không xác nhận Award; chỉ rõ hồ sơ bị ảnh hưởng; Buyer bỏ chọn hồ sơ đó hoặc thương thảo lại số lượng với Supplier |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.1-28 | Hệ thống không phân bổ số lượng và không kiểm tra tổng số lượng các hồ sơ được chọn so với Demand; chỉ hiển thị tổng số lượng và tổng giá trị để Buyer tham khảo | Must |
| FR-B3.1-29 | Buyer gửi được đề nghị thương thảo giá và điều kiện cho từng hồ sơ đã chọn; Supplier chấp nhận, từ chối hoặc đề nghị lại được | Must |
| FR-B3.1-30 | Hệ thống lưu mọi lượt thương thảo (người gửi, nội dung đề nghị, phản hồi, thời điểm); điều kiện hồ sơ chỉ thay đổi khi bên nhận chấp nhận | Must |
| FR-B3.1-31 | Khi Buyer xác nhận, hệ thống tạo Award và AwardAllocation tham chiếu đúng SupplierProposal; số lượng, giá và điều kiện lấy từ hồ sơ gốc hoặc kết quả thương thảo đã được chấp nhận | Must |
| FR-B3.1-32 | Khi Award được xác nhận, hệ thống kiểm tra `available_quantity` hiện tại, giữ chỗ số lượng của từng AwardAllocation trên Supply Lot và đồng bộ trạng thái Supply Lot (B2) | Must |
| FR-B3.1-33 | Hệ thống cập nhật hồ sơ được chọn thành `SELECTED`, hồ sơ còn lại thành `NOT_SELECTED`, Demand thành `AWARDED`, và thông báo các Supplier | Must |
| FR-B3.1-34 | Supplier được chọn xác nhận hoặc từ chối kết quả; chỉ AwardAllocation đã được Supplier xác nhận mới chuyển sang Term Sheet | Must |
| FR-B3.1-35 | Khi Supplier từ chối hoặc quá hạn xác nhận, hệ thống giải phóng giữ chỗ và cho phép Buyer chọn bổ sung hồ sơ hợp lệ khác | Should |

**Đầu ra:** Lịch sử thương thảo · Award · AwardAllocation với điều kiện đã thống nhất · Số lượng giữ chỗ trên Supply Lot · Xác nhận của Supplier · Dữ liệu đầu vào Term Sheet.

### 7.7. Proposal Matching & Selection – Đối chiếu và lựa chọn hồ sơ

Đây **không** phải cơ chế tự động chọn người thắng như một phiên đấu giá, và hệ thống **không phân bổ số lượng**. Phần khớp lệnh gồm hai trách nhiệm:

1. Farmora kiểm tra và hỗ trợ Buyer xác định các hồ sơ có thể đáp ứng Demand.
2. Buyer lựa chọn hồ sơ, thương thảo (nếu cần) và xác nhận kết quả.

| Giai đoạn | Trách nhiệm | Tiểu quy trình | Yêu cầu |
|---|---|---|---|
| Eligibility Validation | Farmora kiểm tra điều kiện hợp lệ của hồ sơ, gồm số lượng hồ sơ không vượt số lượng dự kiến của Demand | B3.1.3, B3.1.5 | FR-B3.1-11, FR-B3.1-22 |
| Proposal Comparison | Farmora cung cấp thông tin so sánh | B3.1.5 | FR-B3.1-23 |
| Ranking | Farmora tính điểm, xếp hạng nếu Buyer dùng tiêu chí | B3.1.5 | FR-B3.1-24 |
| Supplier Selection | Buyer chọn một hoặc nhiều hồ sơ, không giới hạn tổng số lượng | B3.1.5 | FR-B3.1-25, FR-B3.1-27 |
| Negotiation | Buyer và Supplier thương thảo giá, điều kiện; Farmora ghi nhận | B3.1.6 | FR-B3.1-29, FR-B3.1-30 |
| Award Confirmation | Buyer xác nhận kết quả; Farmora giữ chỗ số lượng; Supplier xác nhận lại | B3.1.6 | FR-B3.1-31 → FR-B3.1-35 |

### 7.8. Ràng buộc kiểm tra của hệ thống

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.1-VAL01 | Tính đầy đủ Demand | Các trường bắt buộc của Demand phải được cung cấp | B3.1.1 |
| B3.1-VAL02 | Sản phẩm hợp lệ | Loại nông sản, giống (nếu có) thuộc danh mục Farmora; giống thuộc loại nông sản đã chọn | B3.1.1 |
| B3.1-VAL03 | Số lượng và đơn vị | Số lượng cần mua lớn hơn 0; đơn vị thuộc danh mục Farmora | B3.1.1 |
| B3.1-VAL04 | Thời gian giao hàng | Thời gian giao hàng ở tương lai | B3.1.1 |
| B3.1-VAL05 | Submission Deadline | Thời hạn tiếp nhận ở tương lai và trước thời gian giao hàng | B3.1.2 |
| B3.1-VAL06 | Trọng số tiêu chí | Nếu khai báo tiêu chí, mỗi trọng số > 0 và tổng trọng số = 100% | B3.1.2 |
| B3.1-VAL07 | Phạm vi Supplier | Phạm vi Supplier được khai báo hợp lệ | B3.1.2 |
| B3.1-VAL07a | Buyer đã xác minh | BuyerProfile ở trạng thái `VERIFIED` khi công bố Demand và khi xác nhận Award (B0B-VAL11) | B3.1.2, B3.1.6 |
| B3.1-VAL08 | Demand đang mở | Demand ở trạng thái `PUBLISHED` và thời điểm gửi trước Submission Deadline | B3.1.3 |
| B3.1-VAL09 | Supplier hợp lệ | Supplier có danh tính `VERIFIED` và thuộc phạm vi Supplier của Demand | B3.1.3 |
| B3.1-VAL10 | Supply Lot hợp lệ | Supply Lot thuộc Supplier và ở trạng thái cho phép giao dịch (B2: `PUBLISHED` hoặc `PARTIALLY_RESERVED`) | B3.1.3, B3.1.5, B3.1.6 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.1-VAL11 | Sản phẩm phù hợp | Loại nông sản của Supply Lot trùng với Demand; nếu Demand chỉ định giống thì giống phải trùng | B3.1.3 |
| B3.1-VAL12 | Số lượng cam kết | Lớn hơn 0, **không lớn hơn số lượng dự kiến của Demand** và không vượt `available_quantity` của Supply Lot; nếu Supply Lot có MOQ thì không nhỏ hơn MOQ | B3.1.3, B3.1.5 |
| B3.1-VAL13 | Giá chào | Giá lớn hơn 0, có đơn vị tính giá và tiền tệ hợp lệ | B3.1.3 |
| B3.1-VAL14 | Thời gian giao hàng đề xuất | Đáp ứng thời gian giao hàng của Demand và nằm trong khoảng `available_from` – `available_until` của Supply Lot | B3.1.3 |
| B3.1-VAL15 | Bằng chứng | Có đủ tài liệu, chứng nhận theo yêu cầu bổ sung của Demand; tài liệu truy cập được | B3.1.3 |
| B3.1-VAL16 | Một hồ sơ mỗi Supplier | Supplier chưa có hồ sơ còn hiệu lực khác cho cùng Demand (MVP) | B3.1.3 |
| B3.1-VAL17 | Hồ sơ được chọn | Có ít nhất một hồ sơ được chọn; chỉ hồ sơ ở trạng thái `UNDER_REVIEW` (không `INVALID`, `WITHDRAWN`) mới được chọn | B3.1.5, B3.1.6 |
| B3.1-VAL18 | Điều kiện thương thảo | Nếu thương thảo thay đổi giá thì giá mới phải lớn hơn 0, cùng đơn vị tính giá và tiền tệ; nếu thay đổi số lượng thì số lượng mới phải lớn hơn 0 và không vượt `available_quantity` của Supply Lot; không còn lượt thương thảo chờ phản hồi khi xác nhận | B3.1.6 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.1-VAL19 | Số lượng khả dụng khi chốt | Tại thời điểm xác nhận Award, `available_quantity` của mỗi Supply Lot không nhỏ hơn số lượng của AwardAllocation tương ứng | B3.1.6 |

Nếu dữ liệu không đáp ứng, hệ thống thông báo lỗi tương ứng và yêu cầu người dùng điều chỉnh trước khi lưu, gửi hoặc xác nhận.

Hệ thống **không** kiểm tra tổng số lượng các hồ sơ được chọn so với số lượng dự kiến của Demand. Tổng này có thể nhỏ hơn, bằng hoặc lớn hơn nhu cầu.

## 8. Dữ liệu nghiệp vụ

### 8.1. Danh sách đối tượng

| Entity | Vai trò |
|---|---|
| Demand | Lưu nhu cầu mua của Buyer |
| DemandItem | Lưu sản phẩm và số lượng cần mua |
| DemandEvaluationCriteria | Lưu tiêu chí và trọng số đánh giá |
| SupplierProposal | Hồ sơ đề xuất của Supplier |
| ProposalEvidence | Tài liệu và bằng chứng đính kèm |
| ProposalEvaluation | Kết quả đánh giá hồ sơ |
| ProposalNegotiation | Lịch sử các lượt thương thảo giá, điều kiện của một hồ sơ được chọn |
| Award | Kết quả lựa chọn Supplier |
| AwardAllocation | Hồ sơ được chọn kèm số lượng, giá, điều kiện cuối cùng đã thống nhất |

### 8.2. Quan hệ chính

**Lưu ý:** AwardAllocation tham chiếu đến **SupplierProposal** thay vì chỉ Supply Lot, vì điều kiện được chọn phải truy về đúng hồ sơ đề xuất mà Buyer đã chấp nhận (và các lượt thương thảo của hồ sơ đó). Supply Lot được xác định gián tiếp qua hồ sơ. Tên AwardAllocation được giữ để thống nhất với mô hình dữ liệu ban đầu, nhưng không còn mang nghĩa "hệ thống phân bổ số lượng".

### 8.3. Thuộc tính chính (đề xuất)

| Đối tượng | Thuộc tính chính |
|---|---|
| **Demand** | `demand_id`, `demand_code`, `buyer_id`, `title`, `description`, `delivery_date_from`, `delivery_date_to`, `delivery_location`, `budget`, `currency`, `commercial_terms`, `additional_requirements`, `supplier_scope`, `submission_deadline`, `status`, `published_at`, `closed_at`, `close_reason`, `cancel_reason`, `created_at`, `updated_at` |
| **DemandItem** | `demand_item_id`, `demand_id`, `crop_type_id`, `variety_id`, `product_description`, `required_quantity`, `quantity_unit`, `quality_requirements` |
| **DemandEvaluationCriteria** | `criteria_id`, `demand_id`, `criteria_type` (PRICE / QUALITY / CAPACITY / DELIVERY_TIME / khác), `weight`, `description` |
| **SupplierProposal** | `proposal_id`, `proposal_code`, `demand_id`, `supplier_id`, `supply_lot_id`, `offered_quantity`, `quantity_unit`, `unit_price`, `price_unit`, `currency`, `quality_description`, `delivery_date`, `delivery_location`, `delivery_method`, `additional_terms`, `status`, `submitted_at`, `withdrawn_at`, `invalid_reason`, `created_at`, `updated_at` |
| **ProposalEvidence** | `evidence_id`, `proposal_id`, `evidence_type`, `file_name`, `file_url`, `description`, `uploaded_by`, `uploaded_at` |
| **ProposalEvaluation** | `evaluation_id`, `proposal_id`, `criteria_scores` (điểm từng tiêu chí), `total_score`, `rank`, `evaluated_at` |
| **ProposalNegotiation** | `negotiation_id`, `proposal_id`, `round_number`, `initiated_by` (BUYER / SUPPLIER), `proposed_unit_price`, `proposed_quantity`, `proposed_terms`, `note`, `status` (PENDING / ACCEPTED / REJECTED / COUNTERED / WITHDRAWN), `responded_at`, `created_at` |
| **Award** | `award_id`, `demand_id`, `confirmed_by`, `confirmed_at`, `total_selected_quantity` (tham khảo), `status` |
| **AwardAllocation** | `allocation_id`, `award_id`, `proposal_id`, `agreed_quantity`, `quantity_unit`, `agreed_unit_price`, `price_unit`, `currency`, `agreed_terms`, `is_negotiated`, `status`, `supplier_responded_at`, `decline_reason` |

Ngoài ra, cần lưu lịch sử chỉnh sửa SupplierProposal và lịch sử đóng/mở/hủy Demand (FR-B3-06). Cấu trúc cụ thể (bảng phiên bản hay bảng nhật ký) – xem Q-09.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái Demand

| Trạng thái | Ý nghĩa | Supplier gửi hồ sơ? |
|---|---|---|
| `DRAFT` | Buyer đang khai báo | Không (chưa hiển thị) |
| `PUBLISHED` | Đã công bố, đang nhận hồ sơ | **Có** |
| `CLOSED` | Đã đóng tiếp nhận hồ sơ | Không |
| `UNDER_EVALUATION` | Buyer đang đánh giá | Không |
| `AWARDED` | Đã xác nhận kết quả lựa chọn | Không |
| `CANCELLED` | Đã hủy | Không |
| `NO_PROPOSAL` | Không có hồ sơ đề xuất | Không |

Chuyển `CLOSED → PUBLISHED` (mở lại) là **đề xuất** theo quyết định nghiệp vụ số 8 – xem Q-04.

### 9.2. Trạng thái SupplierProposal

| Trạng thái | Ý nghĩa |
|---|---|
| `SUBMITTED` | Đã gửi hồ sơ |
| `UNDER_REVIEW` | Đang được xem xét |
| `SELECTED` | Được Buyer lựa chọn |
| `NOT_SELECTED` | Không được lựa chọn |
| `WITHDRAWN` | Supplier rút hồ sơ |
| `INVALID` | Hồ sơ không hợp lệ |

### 9.3. Trạng thái AwardAllocation (đề xuất)

| Trạng thái | Ý nghĩa | Tác động lên Supply Lot (B2) |
|---|---|---|
| `PENDING_SUPPLIER_CONFIRMATION` | Chờ Supplier xác nhận lại theo điều kiện đã chốt | Số lượng đã giữ chỗ → `PARTIALLY_RESERVED` / `FULLY_RESERVED` |
| `CONFIRMED` | Supplier xác nhận khả năng thực hiện | Giữ chỗ duy trì, chuyển sang giao dịch *(thời điểm `IN_TRANSACTION` – xem Q-10)* |
| `DECLINED` | Supplier từ chối hoặc quá hạn | Giải phóng giữ chỗ |

### 9.4. Trạng thái một lượt thương thảo (ProposalNegotiation)

| Trạng thái | Ý nghĩa | Tác động lên điều kiện hồ sơ |
|---|---|---|
| `PENDING` | Chờ bên nhận phản hồi | Chưa thay đổi; chặn xác nhận Award cho hồ sơ này |
| `ACCEPTED` | Bên nhận chấp nhận | Điều kiện đã thống nhất được cập nhật theo đề nghị |
| `REJECTED` | Bên nhận từ chối | Giữ điều kiện đang có |
| `COUNTERED` | Bên nhận gửi đề nghị lại | Giữ điều kiện đang có; lượt mới ở `PENDING` |
| `WITHDRAWN` | Bên gửi rút đề nghị | Giữ điều kiện đang có |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Các quyết định nghiệp vụ đã thống nhất cho MVP (BR-B3.1-01 → BR-B3.1-08) và các quy tắc bổ sung:

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B3.1-01 | Một Demand có một thời hạn tiếp nhận hồ sơ chung | FR-B3.1-04, FR-B3.1-17 |
| BR-B3.1-02 | Supplier gửi hồ sơ dựa trên một Supply Lot đã tồn tại trên Farmora | FR-B3.1-10 |
| BR-B3.1-03 | Về nguyên tắc, một Supplier có thể gửi nhiều hồ sơ cho cùng Demand nếu mỗi hồ sơ là một phương án cung ứng khác nhau; **MVP giới hạn một hồ sơ cho mỗi Supplier** | FR-B3.1-13 |
| BR-B3.1-04 | Buyer có thể lựa chọn một hoặc nhiều Supplier | FR-B3.1-27 |
| BR-B3.1-05 | Hệ thống không phân bổ số lượng; tổng số lượng các hồ sơ được chọn có thể nhỏ hơn, bằng hoặc lớn hơn số lượng dự kiến của Demand, tùy Buyer và điều kiện bán của Supplier | FR-B3.1-27, FR-B3.1-28 |
| BR-B3.1-06 | Hệ thống hỗ trợ đánh giá và xếp hạng nhưng Buyer quyết định kết quả | FR-B3.1-24, FR-B3.1-25 |
| BR-B3.1-07 | Sau khi Buyer xác nhận Award, Supplier phải xác nhận lại trước khi chuyển thành giao dịch chính thức | FR-B3.1-34 |
| BR-B3.1-08 | Demand đã đóng tiếp nhận không nhận thêm hồ sơ mới, trừ khi Buyer mở lại theo quy trình được ghi nhận | FR-B3.1-18, FR-B3.1-21 |
| BR-B3.1-09 | Mỗi hồ sơ đề xuất phải tham chiếu một Supply Lot cụ thể để kiểm tra khả năng cung ứng và tránh cam kết trùng lặp | FR-B3.1-10, FR-B3.1-32 |
| BR-B3.1-10 | Gửi hồ sơ chưa giữ chỗ số lượng; giữ chỗ chỉ phát sinh khi Buyer xác nhận Award | FR-B3.1-32 |

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B3.1-11 | Số lượng của mỗi hồ sơ đề xuất không được lớn hơn số lượng dự kiến của Demand; số lượng chốt của mỗi AwardAllocation không được vượt `available_quantity` của Supply Lot | FR-B3.1-11, FR-B3.1-32 |
| BR-B3.1-12 | Điều kiện của AwardAllocation lấy từ hồ sơ gốc hoặc từ kết quả thương thảo đã được Supplier chấp nhận; Buyer không tự sửa điều kiện khi Supplier chưa đồng ý | FR-B3.1-29 → FR-B3.1-31 |
| BR-B3.1-13 | Supplier không xem được nội dung, giá đề xuất của Supplier khác | FR-B3.1-14 |
| BR-B3.1-14 | Hồ sơ chỉ được sửa hoặc rút trước Submission Deadline | FR-B3.1-12, FR-B3.1-18 |
| BR-B3.1-15 | Đóng sớm, mở lại, hủy Demand đều bắt buộc lý do và được ghi lịch sử | FR-B3.1-08, FR-B3.1-20, FR-B3.1-21 |
| BR-B3.1-16 | Thương thảo chỉ diễn ra giữa Buyer của Demand và Supplier có hồ sơ được chọn; mọi lượt thương thảo được lưu lịch sử | FR-B3.1-29, FR-B3.1-30 |

### 10.2. Điều kiện hoàn tất B3.1

B3.1 hoàn tất đối với một Demand khi **đồng thời** đáp ứng:

1. Demand đã được công bố và đóng tiếp nhận hồ sơ.
2. Buyer đã đánh giá và lựa chọn ít nhất một hồ sơ hợp lệ.
3. Các hồ sơ được chọn thỏa ràng buộc B3.1-VAL17 → B3.1-VAL19 và không còn lượt thương thảo chờ phản hồi.
4. Buyer đã xác nhận Award; Demand ở trạng thái `AWARDED`.
5. Ít nhất một AwardAllocation được Supplier xác nhận (`CONFIRMED`) và có số lượng giữ chỗ tương ứng trên Supply Lot.

Mỗi AwardAllocation `CONFIRMED` trở thành đầu vào cho Term Sheet và Contract.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B3.1-01 | Thời gian | Đóng tiếp nhận đúng Submission Deadline theo đồng hồ máy chủ; hồ sơ gửi đến sau thời điểm đóng (dù chỉ một giây) bị từ chối |
| NFR-B3.1-02 | Bảo mật | Giá và nội dung hồ sơ của Supplier chỉ hiển thị cho Buyer của Demand và chính Supplier đó |
| NFR-B3.1-03 | Toàn vẹn dữ liệu | Giữ chỗ khi xác nhận Award là thao tác nguyên tử: hoặc giữ chỗ đủ cho mọi AwardAllocation, hoặc không giữ chỗ phần nào |
| NFR-B3.1-07 | Bảo mật | Nội dung thương thảo của một hồ sơ chỉ hiển thị cho Buyer của Demand và Supplier của hồ sơ đó |
| NFR-B3.1-04 | Kiểm toán | Hồ sơ đã khóa sau thời hạn, ProposalEvaluation và Award không sửa hoặc xóa được |
| NFR-B3.1-05 | Khả dụng | Supplier gửi hồ sơ, phản hồi thương thảo và xác nhận kết quả được trên thiết bị di động |
| NFR-B3.1-06 | Khả dụng | Bảng so sánh hồ sơ hiển thị được tối thiểu 20 hồ sơ, sắp xếp được theo từng cột *(ngưỡng – xem Q-11)* |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B3.1.1 – Tạo nhu cầu mua

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-01 | FR-B3.1-01, FR-B3.1-03 | **Given** Buyer nhập đủ thông tin bắt buộc hợp lệ · **When** lưu · **Then** Demand được tạo với `demand_code` duy nhất, trạng thái `DRAFT` |
| AC-B3.1-02 | FR-B3.1-02 | **Given** số lượng cần mua là 0 hoặc thời gian giao hàng ở quá khứ · **When** lưu · **Then** hệ thống báo lỗi tại trường tương ứng và không lưu |

### 12.2. B3.1.2 – Công bố nhu cầu

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-03 | FR-B3.1-04, FR-B3.1-06 | **Given** Demand `DRAFT` có thời hạn tiếp nhận hợp lệ · **When** Buyer công bố · **Then** trạng thái `PUBLISHED` và Demand xuất hiện trong danh sách của Supplier thuộc phạm vi |
| AC-B3.1-04 | FR-B3.1-04 | **Given** thời hạn tiếp nhận sau thời gian giao hàng hoặc ở quá khứ · **When** công bố · **Then** hệ thống báo lỗi (B3.1-VAL05) |
| AC-B3.1-05 | FR-B3.1-05 | **Given** tiêu chí có tổng trọng số 90% · **When** công bố · **Then** hệ thống báo lỗi (B3.1-VAL06) |
| AC-B3.1-06 | FR-B3.1-07 | **Given** Demand `PUBLISHED` · **When** Buyer cố sửa số lượng cần mua · **Then** hệ thống không cho sửa |
| AC-B3.1-07 | FR-B3.1-08 | **Given** Demand `PUBLISHED` đã có 2 hồ sơ · **When** Buyer hủy mà không nhập lý do · **Then** hệ thống không cho hủy; khi có lý do thì Demand `CANCELLED`, 2 hồ sơ `NOT_SELECTED` và 2 Supplier được thông báo |

### 12.3. B3.1.3 – Supplier gửi hồ sơ đề xuất

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-08 | FR-B3.1-09 | **Given** Demand thuộc phạm vi "chỉ Supplier tại Đồng Tháp" · **When** Supplier ở tỉnh khác xem danh sách · **Then** không thấy Demand đó |
| AC-B3.1-09 | FR-B3.1-10 | **Given** Supplier có Supply Lot xoài `PUBLISHED` và Supply Lot xoài `DRAFT` · **When** gửi hồ sơ cho Demand xoài · **Then** chỉ lô `PUBLISHED` được chọn; thông tin sản phẩm và nguồn gốc tự điền từ lô |
| AC-B3.1-10 | FR-B3.1-11 | **Given** Supply Lot còn 8 tấn khả dụng · **When** Supplier cam kết 10 tấn · **Then** hệ thống báo lỗi (B3.1-VAL12) |
| AC-B3.1-10a | FR-B3.1-11 | **Given** Demand cần 20 tấn, Supply Lot còn 30 tấn · **When** Supplier gửi hồ sơ 25 tấn · **Then** hệ thống báo lỗi số lượng lớn hơn số lượng dự kiến của Demand (B3.1-VAL12); hồ sơ 20 tấn được chấp nhận |
| AC-B3.1-11 | FR-B3.1-11 | **Given** Demand cần xoài · **When** Supplier gửi hồ sơ với Supply Lot cà phê · **Then** hệ thống từ chối (B3.1-VAL11) |
| AC-B3.1-12 | FR-B3.1-11 | **Given** Demand yêu cầu chứng nhận VietGAP · **When** Supplier gửi hồ sơ không có chứng nhận · **Then** hệ thống báo thiếu bằng chứng (B3.1-VAL15) |
| AC-B3.1-13 | FR-B3.1-12 | **Given** hồ sơ `SUBMITTED` và chưa đến hạn · **When** Supplier sửa giá · **Then** hồ sơ được cập nhật và phiên bản cũ được lưu lịch sử |
| AC-B3.1-14 | FR-B3.1-12 | **Given** hồ sơ `SUBMITTED` và chưa đến hạn · **When** Supplier rút hồ sơ · **Then** hồ sơ `WITHDRAWN` và Supplier gửi được hồ sơ mới |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-15 | FR-B3.1-13 | **Given** Supplier đã có hồ sơ `SUBMITTED` cho Demand · **When** gửi thêm hồ sơ thứ hai · **Then** hệ thống từ chối (B3.1-VAL16) |
| AC-B3.1-16 | FR-B3.1-14 | **Given** Supplier A và B cùng gửi hồ sơ · **When** Supplier A xem Demand · **Then** không thấy hồ sơ, giá của Supplier B |
| AC-B3.1-17 | FR-B3.1-15 | **Given** một Supply Lot 10 tấn · **When** Supplier dùng lô đó gửi hồ sơ 10 tấn cho hai Demand khác nhau · **Then** cả hai hồ sơ được ghi nhận; số lượng chưa bị giữ chỗ |
| AC-B3.1-18 | FR-B3.1-16 | **Given** hồ sơ `SUBMITTED` · **When** Supply Lot của hồ sơ chuyển `EXPIRED` · **Then** hồ sơ chuyển `INVALID`, Buyer và Supplier được thông báo |

### 12.4. B3.1.4 – Đóng tiếp nhận hồ sơ

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-19 | FR-B3.1-17, FR-B3.1-19 | **Given** Demand `PUBLISHED` có 3 hồ sơ · **When** đến Submission Deadline · **Then** Demand tự động chuyển `CLOSED`, Buyer được thông báo |
| AC-B3.1-20 | FR-B3.1-19 | **Given** Demand `PUBLISHED` không có hồ sơ · **When** đến hạn · **Then** Demand chuyển `NO_PROPOSAL` |
| AC-B3.1-21 | FR-B3.1-18 | **Given** Demand đã `CLOSED` · **When** Supplier gửi mới, sửa hoặc rút hồ sơ · **Then** hệ thống từ chối |
| AC-B3.1-22 | FR-B3.1-20 | **Given** Demand `PUBLISHED` · **When** Buyer đóng sớm không nhập lý do · **Then** không cho đóng; khi có lý do thì hệ thống lưu thời điểm, người thực hiện và lý do |
| AC-B3.1-23 | FR-B3.1-21 | **Given** Demand `CLOSED` chưa `AWARDED` · **When** Buyer mở lại với thời hạn mới và lý do · **Then** Demand về `PUBLISHED` và lịch sử ghi nhận lần mở lại |

### 12.5. B3.1.5 – Đánh giá và lựa chọn Supplier

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-24 | FR-B3.1-22 | **Given** Demand `CLOSED` có hồ sơ mà Supply Lot đã bị hủy · **When** Buyer bắt đầu đánh giá · **Then** hồ sơ đó được đánh dấu `INVALID`, các hồ sơ còn lại chuyển `UNDER_REVIEW` |
| AC-B3.1-25 | FR-B3.1-23, FR-B3.1-26 | **Given** nhiều hồ sơ hợp lệ · **When** Buyer mở bảng so sánh · **Then** thấy đủ giá, số lượng, chất lượng (có nhãn tự khai báo/đã kiểm tra tài liệu), thời gian giao hàng, nguồn gốc, bằng chứng |
| AC-B3.1-26 | FR-B3.1-24 | **Given** tiêu chí giá 40%, chất lượng 30%, khả năng cung ứng 20%, thời gian giao 10% · **When** Buyer chọn đánh giá theo tiêu chí · **Then** mỗi hồ sơ có điểm từng tiêu chí, tổng điểm và thứ hạng |
| AC-B3.1-27 | FR-B3.1-25 | **Given** hồ sơ X xếp hạng 1, hồ sơ Y xếp hạng 3 · **When** Buyer chỉ chọn Y · **Then** hệ thống cho phép |

### 12.6. B3.1.6 – Thương thảo và xác nhận kết quả

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-28 | FR-B3.1-27, FR-B3.1-28 | **Given** Demand 20 tấn; hồ sơ A 8 tấn, B 10 tấn, C 10 tấn · **When** Buyer chọn cả A, B, C (tổng 28 tấn) và xác nhận · **Then** hệ thống cho phép, hiển thị tổng 28 tấn để tham khảo, không báo lỗi vượt nhu cầu |
| AC-B3.1-29 | FR-B3.1-28 | **Given** Demand 20 tấn · **When** Buyer chỉ chọn hồ sơ A 8 tấn và xác nhận · **Then** hệ thống cho phép |
| AC-B3.1-30 | FR-B3.1-29, FR-B3.1-30 | **Given** hồ sơ B giá 26.000 VNĐ/kg được chọn · **When** Buyer đề nghị 25.500 VNĐ/kg và B chấp nhận · **Then** lượt thương thảo `ACCEPTED` được lưu; điều kiện đã thống nhất của B là 25.500 VNĐ/kg |
| AC-B3.1-31 | FR-B3.1-30 | **Given** Buyer đề nghị giá mới cho hồ sơ C · **When** C từ chối · **Then** lượt thương thảo `REJECTED`, hồ sơ C giữ giá gốc; Buyer vẫn chọn được C với giá gốc hoặc bỏ chọn |
| AC-B3.1-32 | FR-B3.1-29 | **Given** Buyer đề nghị 25.000 cho hồ sơ B · **When** B đề nghị lại 25.800 · **Then** lượt đầu `COUNTERED`, lượt mới `PENDING` chờ Buyer phản hồi; cả hai lượt đều có trong lịch sử |
| AC-B3.1-33 | FR-B3.1-31, B3.1-VAL18 | **Given** hồ sơ B còn lượt thương thảo `PENDING` · **When** Buyer xác nhận Award có B · **Then** hệ thống không cho xác nhận cho đến khi lượt đó kết thúc hoặc được rút |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-34 | FR-B3.1-31 | **Given** A giữ điều kiện gốc, B đã thương thảo xuống 25.500 · **When** Buyer xác nhận Award · **Then** AwardAllocation của A có giá 25.000 (`is_negotiated` = false), của B có giá 25.500 (`is_negotiated` = true); Demand `AWARDED` |
| AC-B3.1-35 | FR-B3.1-32 | **Given** Supply Lot của A có 8 tấn khả dụng · **When** Award chọn hồ sơ A 8 tấn được xác nhận · **Then** Supply Lot của A có `reserved_quantity` = 8, `available_quantity` = 0, trạng thái `FULLY_RESERVED` |
| AC-B3.1-36 | FR-B3.1-32, NFR-B3.1-03 | **Given** Supply Lot của B đã bị giữ chỗ bởi giao dịch khác ngay trước khi Buyer xác nhận · **When** Buyer xác nhận Award · **Then** toàn bộ Award không được xác nhận, không có giữ chỗ nào phát sinh, Buyer được chỉ rõ hồ sơ B bị ảnh hưởng (B3.1-VAL19) |
| AC-B3.1-37 | FR-B3.1-33 | **Given** Award được xác nhận cho A, B, C · **When** lưu · **Then** hồ sơ A, B, C `SELECTED`, các hồ sơ khác `NOT_SELECTED`, tất cả Supplier được thông báo |
| AC-B3.1-38 | FR-B3.1-34 | **Given** AwardAllocation của A `PENDING_SUPPLIER_CONFIRMATION` · **When** A xác nhận · **Then** trạng thái `CONFIRMED` và dữ liệu đủ để tạo Term Sheet |
| AC-B3.1-39 | FR-B3.1-34, FR-B3.1-35 | **Given** AwardAllocation của C 10 tấn · **When** C từ chối kèm lý do · **Then** trạng thái `DECLINED`, 10 tấn trên Supply Lot của C được giải phóng, Buyer được thông báo và chọn bổ sung được hồ sơ hợp lệ khác |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.1-40 | FR-B3.1-34 | **Given** AwardAllocation chưa được Supplier xác nhận · **When** Buyer cố tạo Term Sheet · **Then** hệ thống chặn |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Buyer được tạo Demand `DRAFT` khi chưa xác minh, nhưng chỉ công bố Demand và xác nhận Award khi `VERIFIED` (theo BRD B0-Buyer, BR-B0B-07) |
| A-02 | MVP: mỗi Demand có đúng một DemandItem (một loại nông sản) |
| A-03 | Giống nông sản trong Demand là tùy chọn; nếu Buyer không chỉ định giống thì mọi giống của loại nông sản đó đều hợp lệ |
| A-04 | Gửi hồ sơ không giữ chỗ số lượng; giữ chỗ phát sinh khi Buyer xác nhận Award |
| A-05 | Sau khi Award được xác nhận, các hồ sơ không được chọn chuyển `NOT_SELECTED` ngay, không có danh sách dự phòng; khi Supplier từ chối (B3.1.6-A4), Buyer chọn bổ sung từ các hồ sơ này nếu chúng vẫn hợp lệ |
| A-09 | Thương thảo được phép điều chỉnh giá, điều kiện giao hàng, điều kiện bổ sung và số lượng; số lượng sau thương thảo chỉ bị giới hạn bởi `available_quantity` của Supply Lot, không bị giới hạn bởi số lượng Demand |
| A-10 | Thương thảo diễn ra sau khi đóng tiếp nhận và trước khi xác nhận Award; Buyer có thể thương thảo song song với nhiều Supplier |
| A-06 | Cách tính điểm tham khảo: **Giá** – hồ sơ giá thấp nhất được 100, các hồ sơ khác = giá thấp nhất / giá hồ sơ × 100; **Khả năng cung ứng** – số lượng cam kết / số lượng Demand × 100 (tối đa 100); **Thời gian giao hàng** – 100 nếu đáp ứng sớm nhất, giảm tuyến tính đến hạn cuối; **Chất lượng** – Buyer chấm thủ công 0–100 cho từng hồ sơ |

| ID | Giả định |
|---|---|
| A-07 | Đơn vị tính giá được quy đổi về cùng đơn vị với Demand để so sánh |
| A-08 | Demand được công bố cho mọi Supplier `VERIFIED` nếu Buyer không giới hạn phạm vi |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Supply Lot và trạng thái giữ chỗ tuân theo BRD B2 |
| C-02 | Farmora không chứng nhận chất lượng; thông tin chất lượng trong hồ sơ là thông tin Supplier khai báo |
| C-03 | Farmora không xử lý thanh toán (BR-B3-07) |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Một Demand có cần nhiều DemandItem (nhiều sản phẩm trong cùng một nhu cầu) không, hay MVP giữ một item? | Mục 8, B3.1.6 |
| Q-02 | Phạm vi Supplier giới hạn theo những điều kiện nào (khu vực, tiêu chuẩn, PUC, danh sách mời đích danh)? | B3.1-VAL07, B3.1-VAL09 |
| Q-03 | Buyer có được sửa Demand sau khi công bố (ví dụ gia hạn thời hạn, bổ sung mô tả) không? Nếu có, hồ sơ đã gửi xử lý thế nào? | FR-B3.1-07 |
| Q-04 | Điều kiện và giới hạn số lần mở lại tiếp nhận sau khi đóng? | FR-B3.1-21 |
| Q-05 | Công thức tính điểm từng tiêu chí (A-06) có được chấp nhận không? Tiêu chí chất lượng chấm tự động hay thủ công? | FR-B3.1-24 |
| Q-06 | Buyer có phải nhập lý do khi không chọn hồ sơ xếp hạng cao nhất không? | B3.1.5-A1 |
| Q-07 | Có giới hạn số lượt thương thảo hoặc thời hạn phản hồi mỗi lượt không? Khi Supplier từ chối xác nhận sau Award, Buyer có được chọn bổ sung hồ sơ đã `NOT_SELECTED` không? | B3.1.6-A2, B3.1.6-A4, mục 9.2 |
| Q-14 | Thương thảo có được điều chỉnh số lượng không (A-09)? Nếu có, số lượng sau thương thảo có cần giữ ràng buộc không lớn hơn số lượng dự kiến của Demand như khi gửi hồ sơ không? | B3.1-VAL18 |
| Q-08 | Thời hạn Supplier phải xác nhận lại kết quả sau Award là bao lâu? | B3.1.6-A5 |

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-09 | Lịch sử chỉnh sửa hồ sơ và Demand lưu dạng phiên bản (như SupplyLotVersion) hay nhật ký sự kiện? | Mục 8.3 |
| Q-10 | Supply Lot chuyển `IN_TRANSACTION` tại thời điểm Supplier xác nhận AwardAllocation hay khi Term Sheet/Contract được ký? | Mục 9.3, đồng bộ B2 |
| Q-11 | Số lượng hồ sơ tối đa cho một Demand và ngưỡng hiển thị bảng so sánh? | NFR-B3.1-06 |
| Q-12 | Buyer có được thấy danh tính Supplier trước khi đóng tiếp nhận không (đánh giá ẩn danh)? | FR-B3.1-23 |
| Q-13 | Ngân sách dự kiến của Buyer có hiển thị cho Supplier không? | B3.1.2 |
