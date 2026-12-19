---
# Generated from farmora_docs/analysis/3.2. analysis_supplier_led_auction.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-3-2-supplier-led-auction
title: "Quy trình B3.2. Đấu giá do Supplier khởi tạo"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-14
status: "Draft – chờ review"
---

# Quy trình B3.2. Đấu giá do Supplier khởi tạo

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này đặc tả chi tiết cơ chế **Supplier-led Auction** thuộc phân hệ B3. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động của Supplier và Buyer từ khi tạo phiên đấu giá đến khi xác nhận kết quả.
- Cách Farmora tiếp nhận Bid, kiểm soát thời gian, kiểm soát số lượng và hỗ trợ phân bổ.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

Các quy tắc chung của phân hệ (BR-B3-01 → BR-B3-07) được áp dụng và không nhắc lại – xem tài liệu B3.

**Đánh số:** tài liệu nguồn đánh số các bước là B3.1 → B3.5, trùng với mã cơ chế Buyer-led Procurement (B3.1). Tài liệu này đổi thành **B3.2.1 → B3.2.5**.

### 1.2. Mô tả nghiệp vụ

Supplier-led Auction cho phép Supplier đưa một Supply Lot lên phiên đấu giá để tìm Buyer có đề xuất mua phù hợp.

Khác với Buyer-led Procurement (Buyer tạo Demand và chờ Supplier gửi Proposal), ở đây **Supplier là bên chủ động** đưa nguồn cung ra thị trường. Buyer quan tâm tham gia phiên bằng cách gửi **Bid** (giá thầu) gồm giá đề xuất và số lượng muốn mua.

Các hoạt động chính:

1. Supplier chọn Supply Lot và thiết lập phiên đấu giá.
2. Supplier công bố phiên với giá khởi điểm, số lượng và thời hạn cụ thể.
3. Buyer tìm kiếm phiên đấu giá và gửi Bid.
4. Supplier theo dõi Bid và có thể kết thúc phiên sớm nếu đã nhận được đề xuất phù hợp.
5. Khi phiên kết thúc, Supplier đánh giá và lựa chọn một hoặc nhiều Buyer, phân bổ số lượng.
6. Buyer được chọn xác nhận kết quả.
7. Các bên chuyển sang Term Sheet → Contract → Fulfillment.

### 1.3. Phạm vi và nguyên tắc

| Nội dung | Quy định |
|---|---|
| Người khởi tạo | Supplier |
| Đối tượng đấu giá | Một Supply Lot |
| Người tham gia | Buyer đã được xác minh |
| Hình thức | Forward Auction – đấu giá tăng giá |
| Giá khởi điểm | Do Supplier thiết lập |
| Bid | Buyer đề xuất giá mua và số lượng |
| Người quyết định kết quả | Supplier |
| Kết thúc phiên | Theo thời hạn hoặc Supplier chủ động kết thúc sớm |
| Số vòng đấu giá | Một phiên duy nhất |
| Phân bổ | Một hoặc nhiều Buyer |
| Thanh toán | Không xử lý thanh toán trên Farmora |

**Nguyên tắc nghiệp vụ**

- Supplier là bên chủ động đưa Supply Lot ra đấu giá và thiết lập điều kiện giao dịch.
- Buyer gửi Bid với giá đề xuất và số lượng muốn mua.
- Bid có giá cao nhất **không mặc nhiên** thắng. Supplier đánh giá dựa trên giá, số lượng, điều kiện giao hàng và các điều kiện thương mại khác.
- Supplier có thể kết thúc phiên trước thời hạn nếu đã nhận được Bid phù hợp.
- Khi phiên kết thúc, Farmora ngừng tiếp nhận Bid mới.
- Lựa chọn Bid và phân bổ số lượng phải tuân thủ giới hạn số lượng của phiên.
- Farmora hỗ trợ kiểm tra, so sánh và phân bổ; không tự động quyết định Buyer thắng.

**Khác biệt với B3.1:** ở Buyer-led Procurement, hệ thống không phân bổ và không giới hạn tổng số lượng các hồ sơ được chọn. Ở Supplier-led Auction, nguồn cung là một lượng cố định (`auction_quantity`) nên hệ thống **có** kiểm soát phân bổ và giới hạn tổng.

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B3.2-01 | Giúp Supplier tìm Buyer có giá mua tốt trong thời hạn xác định | Mỗi Auction `ACTIVE` tiếp nhận Bid đến đúng `end_time` hoặc đến khi Supplier kết thúc sớm |
| BO-B3.2-02 | Cho Supplier quyền quyết định người thắng dựa trên nhiều tiêu chí | 100% kết quả do Supplier chọn; hệ thống không tự chọn theo giá cao nhất |
| BO-B3.2-03 | Bán một lô cho một hoặc nhiều Buyer | Hỗ trợ Single Winner, Multiple Winners và phân bổ một phần Bid |
| BO-B3.2-04 | Không bán vượt khả năng cung ứng | Tổng phân bổ ≤ `auction_quantity` ≤ `available_quantity` của Supply Lot tại thời điểm công bố |
| BO-B3.2-05 | Minh bạch và truy vết được | 100% Bid, cập nhật Bid, kết thúc sớm, hủy, phân bổ và xác nhận có người thực hiện và thời điểm |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Nghiệp vụ | Mô tả |
|---|---|---|
| B3.2.1 | Auction Creation – Khởi tạo phiên đấu giá | Supplier chọn Supply Lot, khai báo thông tin phiên, lưu `DRAFT` |
| B3.2.2 | Auction Publishing – Công bố phiên đấu giá | Kiểm tra điều kiện, giữ chỗ số lượng, chuyển `SCHEDULED`/`ACTIVE` |
| B3.2.3 | Bid Submission – Buyer gửi giá thầu | Buyer xem phiên, gửi, cập nhật, rút Bid |
| B3.2.4 | Bid Evaluation & Allocation – Đánh giá và phân bổ | Kết thúc phiên (đúng hạn hoặc sớm); Supplier đánh giá, chọn Bid, phân bổ số lượng |
| B3.2.5 | Auction Result Confirmation – Xác nhận kết quả | Buyer xác nhận/từ chối; Supplier chọn Bid thay thế khi cần; hoàn tất phiên |

### 3.2. Ngoài phạm vi

- Nhiều vòng đấu giá cho một phiên; đấu giá ngược (Buyer tổ chức).
- Hệ thống tự động chọn người thắng.
- Thanh toán, đặt cọc, bảo lãnh dự thầu.
- Thương lượng lại giá sau khi Supplier chọn Bid (không hỗ trợ trong MVP).
- Lập Term Sheet, Contract và thực hiện giao dịch.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B3.2 |
|---|---|---|
| **Supplier** | Người dùng | Chọn Supply Lot; tạo, công bố, hủy Auction; theo dõi Bid; kết thúc sớm; đánh giá, chọn Bid, phân bổ số lượng; chọn Bid thay thế |
| **Buyer** | Người dùng | Tìm kiếm Auction; xem thông tin Supply Lot; gửi, cập nhật, rút Bid; xác nhận hoặc từ chối kết quả khi được chọn |
| **Farmora System** | Hệ thống | Quản lý Auction; kiểm tra điều kiện; tiếp nhận Bid; tự động chuyển trạng thái theo thời gian; giữ chỗ và giải phóng số lượng trên Supply Lot; hỗ trợ sắp xếp, so sánh, kiểm tra phân bổ; gửi thông báo; lưu lịch sử |
| **Coordinator** | Người dùng nội bộ | Hỗ trợ xử lý vi phạm, tranh chấp hoặc trường hợp cần can thiệp vận hành. **Không** phê duyệt từng phiên trong luồng thông thường |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Auction | Phiên đấu giá do Supplier tạo cho một Supply Lot |
| `auction_quantity` | Số lượng Supplier đưa ra đấu giá trong phiên |
| `minimum_bid_quantity` | Số lượng tối thiểu của mỗi Bid |
| Bid | Giá thầu của Buyer: giá đề xuất, số lượng muốn mua và điều kiện kèm theo |
| AuctionAllocation | Số lượng Supplier phân bổ cho một Bid được chọn, kèm giá được chấp nhận |
| `accepted_price` | Giá được chấp nhận, lưu tại thời điểm phân bổ |
| Single Winner / Multiple Winners | Một Buyer nhận toàn bộ hoặc một phần số lượng / nhiều Buyer cùng nhận |
| Kết thúc sớm (early end) | Supplier đóng phiên trước `end_time`; Bid đã gửi được giữ để đánh giá |
| Hủy phiên (cancel) | Phiên dừng hẳn, không tiếp tục lựa chọn Buyer theo phiên đó |
| `end_reason` | `SCHEDULED_END` (đến hạn) / `SUPPLIER_EARLY_END` (Supplier kết thúc sớm) |
| Bid thay thế | Bid hợp lệ khác, đã gửi trước khi phiên kết thúc, được Supplier chọn cho phần số lượng Buyer từ chối |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Supplier có danh tính `VERIFIED`, có Supply Lot thuộc Production Area `VERIFIED` và đang ở trạng thái cho phép giao dịch (B2). Buyer tham gia có BuyerProfile `VERIFIED` (B0-Buyer) |
| Hậu điều kiện (thành công) | Auction `COMPLETED`; mỗi AuctionAllocation `CONFIRMED` có số lượng giữ chỗ trên Supply Lot và dữ liệu đầu vào Term Sheet; số lượng không phân bổ được trả lại `available_quantity` |
| Hậu điều kiện (không thành) | Auction `NO_WINNER` hoặc `CANCELLED`; toàn bộ số lượng giữ chỗ cho phiên được giải phóng |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B3.2-xx` là yêu cầu chức năng; `B3.2-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.7). Mỗi yêu cầu có tiêu chí nghiệm thu ở mục 12.

### 7.1. B3.2.1 – Khởi tạo phiên đấu giá (Auction Creation)

**Mục tiêu:** Supplier tạo phiên đấu giá dựa trên Supply Lot đã công bố trên Farmora.

**Tác nhân:** Supplier, Farmora System.

**Thông tin đầu vào**

| Trường dữ liệu | Mô tả | Bắt buộc |
|---|---|---|
| `auction_name` | Tên phiên đấu giá | Có |
| `description` | Mô tả phiên đấu giá | Không |
| `supply_lot_id` | Supply Lot được đưa ra đấu giá | Có |
| `starting_price` | Giá khởi điểm | Có |
| `currency` | Loại tiền tệ | Có |
| `price_unit` | Đơn vị tính giá, ví dụ VNĐ/kg | Có |
| `auction_quantity` | Số lượng đưa ra đấu giá | Có |
| `minimum_bid_quantity` | Số lượng Bid tối thiểu | Có |
| `start_time` | Thời gian bắt đầu | Có |
| `end_time` | Thời gian kết thúc dự kiến | Có |
| `delivery_location` | Địa điểm giao hàng | Có |
| `delivery_terms` | Điều kiện giao hàng | Không |
| `additional_conditions` | Điều kiện bổ sung | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập chức năng quản lý Supply Lot |
| 2 | Supplier | Chọn Supply Lot muốn đưa ra đấu giá |
| 3 | System | Hiển thị thông tin Supply Lot: tên sản phẩm, loại cây trồng, giống; Production Area và nguồn gốc; số lượng khả dụng; chất lượng và chứng từ; thời gian thu hoạch và cung ứng; điều kiện giao hàng đã khai báo |
| 4 | Supplier | Chọn chức năng tạo Auction |
| 5 | System | Điền sẵn đơn vị tính, địa điểm và điều kiện giao hàng từ Supply Lot *(Supplier sửa được)* |
| 6 | Supplier | Khai báo thông tin phiên đấu giá theo bảng trên |
| 7 | Supplier | Kiểm tra lại và lưu Auction |
| 8 | System | Kiểm tra B3.2-VAL01 → B3.2-VAL09; tạo Auction, sinh `auction_code`, liên kết Supply Lot, đặt trạng thái `DRAFT` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.1-E1 | Dữ liệu không hợp lệ | Không lưu; chỉ rõ lỗi từng trường; giữ dữ liệu đã nhập |
| B3.2.1-E2 | Supplier, Production Area hoặc Supply Lot không đáp ứng điều kiện | Không cho tạo Auction; thông báo điều kiện còn thiếu |
| B3.2.1-A1 | Supplier sửa hoặc xóa Auction `DRAFT` | Cho phép; Auction `DRAFT` chưa giữ chỗ số lượng |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.2-01 | Supplier tạo được Auction từ một Supply Lot của mình; hệ thống hiển thị đầy đủ thông tin Supply Lot trước khi tạo | Must |
| FR-B3.2-02 | Supplier khai báo được toàn bộ trường thông tin phiên đấu giá theo bảng trên | Must |
| FR-B3.2-03 | Hệ thống kiểm tra B3.2-VAL01 → B3.2-VAL09 khi lưu và chỉ rõ lỗi theo từng trường | Must |
| FR-B3.2-04 | Hệ thống tạo Auction với `auction_code` duy nhất, liên kết một Supply Lot, trạng thái `DRAFT` | Must |
| FR-B3.2-05 | Supplier sửa hoặc xóa được Auction khi còn `DRAFT` | Should |

**Đầu ra:** Auction · Liên kết với SupplyLot · Trạng thái `DRAFT`.

### 7.2. B3.2.2 – Công bố phiên đấu giá (Auction Publishing)

**Mục tiêu:** Đưa Auction lên Farmora để Buyer tìm kiếm, xem thông tin và tham gia.

**Tác nhân:** Supplier, Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập danh sách Auction `DRAFT` |
| 2 | Supplier | Chọn Auction muốn công bố |
| 3 | System | Hiển thị thông tin phiên để Supplier kiểm tra |
| 4 | Supplier | Xác nhận công bố |
| 5 | System | Kiểm tra lại điều kiện công bố (B3.2-VAL10 → B3.2-VAL13) |
| 6 | System | Giữ chỗ `auction_quantity` trên Supply Lot (cập nhật nguyên tử) |
| 7 | System | Chuyển trạng thái `SCHEDULED` nếu chưa đến `start_time`, hoặc `ACTIVE` nếu đã đến; ghi `published_at` |
| 8 | System | Khi đến `start_time`, tự động chuyển `SCHEDULED` → `ACTIVE` |
| 9 | System | Hiển thị Auction cho các Buyer đủ điều kiện; chỉ nhận Bid khi `ACTIVE` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.2-E1 | Supply Lot không còn đủ `available_quantity` (đã bị giữ chỗ bởi giao dịch khác) | Không công bố; giữ `DRAFT`; thông báo số lượng khả dụng hiện tại |
| B3.2.2-E2 | `start_time` đã qua quá xa hoặc `end_time` đã qua | Không công bố; yêu cầu cập nhật thời gian *(xem A-03)* |
| B3.2.2-A1 | Supplier hủy Auction `SCHEDULED` | Chuyển `CANCELLED`; giải phóng toàn bộ số lượng giữ chỗ |

**Lưu ý:** công bố Auction giữ chỗ số lượng để tránh đưa cùng một phần Supply Lot vào nhiều Auction hoặc giao dịch khác. Việc này **không** có nghĩa Supplier đã bán hoặc chuyển quyền sở hữu cho Buyer.

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.2-06 | Supplier công bố được Auction `DRAFT` sau khi xem lại thông tin | Must |
| FR-B3.2-07 | Hệ thống kiểm tra lại điều kiện công bố tại thời điểm công bố | Must |
| FR-B3.2-08 | Khi công bố, hệ thống giữ chỗ `auction_quantity` trên Supply Lot và đồng bộ trạng thái Supply Lot theo B2 | Must |
| FR-B3.2-09 | Hệ thống chuyển Auction sang `SCHEDULED` hoặc `ACTIVE` theo `start_time`, và tự động chuyển `SCHEDULED` → `ACTIVE` đúng `start_time` | Must |
| FR-B3.2-10 | Buyer tìm kiếm, lọc được Auction `SCHEDULED` và `ACTIVE` theo loại nông sản, khu vực, thời gian kết thúc, giá khởi điểm | Must |
| FR-B3.2-11 | Supplier hủy được Auction `SCHEDULED`; hệ thống giải phóng số lượng giữ chỗ | Must |

**Đầu ra:** Auction công khai trên Farmora · Số lượng giữ chỗ cho Auction · Trạng thái `SCHEDULED` hoặc `ACTIVE`.

### 7.3. B3.2.3 – Buyer gửi giá thầu (Bid Submission)

**Mục tiêu:** Buyer gửi đề xuất mua đối với Supply Lot đang được đấu giá.

**Tác nhân:** Buyer, Farmora System.

**Thông tin Bid**

| Trường dữ liệu | Mô tả | Bắt buộc |
|---|---|---|
| `auction_id` | Phiên đấu giá tham gia | Có |
| `buyer_id` | Buyer gửi Bid | Hệ thống |
| `bid_price` | Giá đề xuất | Có |
| `bid_quantity` | Số lượng muốn mua | Có |
| `delivery_preference` | Mong muốn về thời gian, điều kiện giao hàng | Không |
| `additional_conditions` | Điều kiện bổ sung, ghi chú | Không |
| `submitted_at` | Thời điểm gửi | Hệ thống |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Truy cập danh sách Auction đang hoạt động |
| 2 | Buyer | Chọn Auction muốn tham gia |
| 3 | System | Hiển thị: thông tin Supplier; thông tin Supply Lot; số lượng đấu giá; giá khởi điểm; thời gian bắt đầu, kết thúc dự kiến và thời gian còn lại; chất lượng và chứng từ; điều kiện giao hàng |
| 4 | Buyer | Xem xét và chọn tham gia |
| 5 | Buyer | Khai báo giá đề xuất, số lượng, mong muốn giao hàng, điều kiện, ghi chú |
| 6 | Buyer | Xác nhận gửi Bid |
| 7 | System | Kiểm tra B3.2-VAL14 → B3.2-VAL21, trong đó kiểm tra lại trạng thái Auction tại thời điểm ghi nhận |
| 8 | System | Ghi nhận Bid trạng thái `SUBMITTED`, ghi `submitted_at`; thông báo kết quả gửi cho Buyer |
| 9 | Buyer | Theo dõi trạng thái Bid trong suốt thời gian Auction diễn ra |

**Lưu ý về số lượng Bid:** các Buyer cạnh tranh cùng một nguồn cung, nên Farmora **không** trừ số lượng của Bid này khỏi số lượng có thể Bid của Buyer khác. Ví dụ Auction 500 kg: Buyer A Bid 400 kg và Buyer B cũng Bid 400 kg đều hợp lệ. Giới hạn tổng số lượng thực tế chỉ áp dụng ở bước phân bổ.

**Quy tắc chỉnh sửa Bid**

- Buyer được cập nhật Bid trước khi Auction kết thúc.
- Buyer được rút Bid trước khi Auction kết thúc.
- Mỗi lần cập nhật được lưu lịch sử để truy vết.
- Sau khi Auction kết thúc, Buyer không được sửa hoặc rút Bid.
- Giá và số lượng mới thay thế giá trị cũ khi Supplier đánh giá. Bid cập nhật vẫn ở trạng thái `SUBMITTED`.

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.3-E1 | Bid không hợp lệ (giá thấp hơn giá khởi điểm, số lượng ngoài khoảng cho phép…) | Không ghi nhận; chỉ rõ lỗi |
| B3.2.3-E2 | Bid gửi đồng thời với thời điểm Auction kết thúc | Hệ thống kiểm tra trạng thái tại thời điểm ghi nhận; nếu Auction đã `ENDED` thì từ chối |
| B3.2.3-E3 | Buyer đã có Bid còn hiệu lực trên Auction | Không tạo Bid mới; Buyer cập nhật Bid hiện có |
| B3.2.3-A1 | Buyer cập nhật Bid | Kiểm tra lại ràng buộc; lưu giá trị cũ vào lịch sử |
| B3.2.3-A2 | Buyer rút Bid | Bid `WITHDRAWN`; Buyer gửi được Bid mới trước khi phiên kết thúc |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.2-12 | Buyer xem được danh sách Auction `ACTIVE` và chi tiết từng phiên, gồm thời gian còn lại | Must |
| FR-B3.2-13 | Buyer gửi được Bid gồm giá, số lượng và điều kiện kèm theo | Must |
| FR-B3.2-14 | Hệ thống kiểm tra B3.2-VAL14 → B3.2-VAL21 khi gửi và khi cập nhật Bid | Must |
| FR-B3.2-15 | Hệ thống không trừ số lượng giữa các Bid; mỗi Bid chỉ bị giới hạn bởi `auction_quantity` và `minimum_bid_quantity` | Must |
| FR-B3.2-16 | Buyer cập nhật hoặc rút được Bid khi Auction còn `ACTIVE`; mọi thay đổi được lưu lịch sử | Must |
| FR-B3.2-17 | Trong MVP, mỗi Buyer chỉ có tối đa một Bid còn hiệu lực trên mỗi Auction | Must |
| FR-B3.2-18 | Buyer theo dõi được trạng thái Bid của mình | Must |
| FR-B3.2-19 | Supplier theo dõi được danh sách Bid của Auction trong khi phiên diễn ra | Must |

**Đầu ra:** Bid `SUBMITTED` · Thời gian gửi · Lịch sử cập nhật Bid.

### 7.4. B3.2.4 – Đánh giá và phân bổ Bid (Bid Evaluation & Allocation)

**Mục tiêu:** Kết thúc phiên, Supplier đánh giá Bid, chọn Buyer phù hợp và phân bổ số lượng.

**Tác nhân:** Supplier, Farmora System.

**7.4.1. Kết thúc phiên đấu giá (Auction Ending)**

| Trường hợp | Luồng |
|---|---|
| **1. Đến thời hạn** | (1) Khi đạt `end_time`, hệ thống tự động chuyển Auction sang `ENDED`, ghi `ended_at`, `end_reason` = `SCHEDULED_END`. (2) Ngừng tiếp nhận Bid mới. (3) Bid hợp lệ được giữ để Supplier đánh giá |
| **2. Supplier kết thúc sớm** | (1) Supplier mở Auction `ACTIVE`, xem danh sách Bid. (2) Chọn kết thúc phiên. (3) Hệ thống hiển thị xác nhận, nêu rõ Buyer sẽ không gửi được Bid mới. (4) Supplier xác nhận và nhập lý do (nếu cần). (5) Hệ thống ghi `ended_at`, `ended_by`, `end_reason` = `SUPPLIER_EARLY_END`, chuyển `ENDED`. (6) Ngừng tiếp nhận Bid mới. (7) Supplier chuyển sang đánh giá |

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.4-A1 | Auction kết thúc nhưng không có Bid hợp lệ | Chuyển `NO_WINNER`; giải phóng toàn bộ số lượng giữ chỗ |
| B3.2.4-A2 | Supplier hủy Auction `ACTIVE` | Xử lý theo chính sách hủy *(xem Q-03)*: bắt buộc lý do; chuyển `CANCELLED`; thông báo các Buyer đã gửi Bid; giải phóng số lượng |

**7.4.2. Đánh giá Bid (Bid Evaluation)**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Mở danh sách Bid của Auction `ENDED` |
| 2 | System | Hiển thị Bid hợp lệ: tên và thông tin doanh nghiệp Buyer, giá, số lượng, điều kiện giao hàng, thời điểm gửi, thông tin xác minh Buyer |
| 3 | System | Hỗ trợ sắp xếp theo giá, số lượng hoặc thời điểm gửi |
| 4 | Supplier | So sánh, đánh giá và chọn các Bid phù hợp |

**Tiêu chí đánh giá đề xuất**

| Tiêu chí | Ý nghĩa |
|---|---|
| Bid Price | Giá Buyer đề xuất |
| Bid Quantity | Số lượng Buyer muốn mua |
| Buyer Profile | Thông tin và trạng thái xác minh của Buyer |
| Delivery Conditions | Điều kiện giao hàng |
| Additional Conditions | Các yêu cầu bổ sung |
| Bid Submission Time | Thời điểm gửi Bid |

Farmora chỉ hỗ trợ hiển thị và so sánh. **Supplier quyết định**, không bắt buộc chọn Bid có giá cao nhất.

**7.4.3. Phân bổ số lượng (Allocation)**

MVP hỗ trợ hai trường hợp:

- **Single Winner:** một Buyer nhận toàn bộ hoặc một phần số lượng đấu giá.
- **Multiple Winners:** nhiều Buyer cùng nhận.

**Ví dụ:** Auction 500 kg.

| Buyer | Giá Bid | Số lượng Bid | Số lượng được chọn |
|---|---|---|---|
| Buyer A | 30.000 VNĐ/kg | 400 kg | 300 kg |
| Buyer B | 28.000 VNĐ/kg | 400 kg | 200 kg |
| Buyer C | 27.000 VNĐ/kg | 300 kg | 0 kg |
| **Tổng** | | | **500 kg** |

Supplier được phân bổ một phần số lượng của Bid (Buyer A Bid 400 kg, chỉ được phân bổ 300 kg).

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Nhập số lượng phân bổ cho từng Bid được chọn |
| 2 | System | Kiểm tra B3.2-VAL22 → B3.2-VAL28; hiển thị tổng phân bổ, phần còn lại và tổng giá trị dự kiến |
| 3 | Supplier | Xác nhận kết quả lựa chọn |
| 4 | System | Tạo AuctionAllocation (lưu `accepted_price` = giá Bid tại thời điểm phân bổ) trạng thái `PENDING_CONFIRMATION`; Bid được chọn → `ACCEPTED`; Bid không được chọn → `REJECTED`; Auction → `PENDING_CONFIRMATION` |
| 5 | System | Thông báo kết quả cho các Buyer được chọn, kèm thời hạn xác nhận |

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.4-A3 | Có Bid nhưng Supplier không chọn Bid nào | Chuyển `NO_WINNER`; giải phóng số lượng |
| B3.2.4-E1 | Phân bổ vượt số lượng Bid hoặc tổng vượt `auction_quantity` | Không cho xác nhận; chỉ rõ dòng lỗi |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.2-20 | Hệ thống tự động chuyển Auction `ACTIVE` sang `ENDED` đúng `end_time`, ghi `ended_at` và `end_reason` | Must |
| FR-B3.2-21 | Supplier sở hữu Auction kết thúc sớm được Auction `ACTIVE` sau bước xác nhận; hệ thống ghi người thực hiện, thời điểm, lý do | Must |
| FR-B3.2-22 | Sau khi `ENDED`, hệ thống từ chối mọi Bid mới, cập nhật và rút Bid; không cho mở lại Auction | Must |
| FR-B3.2-23 | Supplier xem được danh sách Bid hợp lệ với đầy đủ thông tin đánh giá và sắp xếp được theo giá, số lượng, thời điểm gửi | Must |
| FR-B3.2-24 | Supplier chọn được bất kỳ Bid hợp lệ nào, không bắt buộc Bid giá cao nhất | Must |
| FR-B3.2-25 | Supplier phân bổ được số lượng cho một hoặc nhiều Bid, kể cả phân bổ một phần Bid | Must |
| FR-B3.2-26 | Hệ thống kiểm tra B3.2-VAL22 → B3.2-VAL28 trước khi ghi nhận phân bổ | Must |
| FR-B3.2-27 | Khi xác nhận, hệ thống tạo AuctionAllocation với `accepted_price`, cập nhật trạng thái Bid và Auction, thông báo Buyer được chọn | Must |
| FR-B3.2-28 | Hệ thống chuyển Auction sang `NO_WINNER` khi không có Bid hoặc Supplier không chọn Bid nào, và giải phóng số lượng giữ chỗ | Must |
| FR-B3.2-29 | Supplier hủy được Auction `ACTIVE` theo chính sách hủy, bắt buộc lý do; hệ thống thông báo Buyer đã gửi Bid và giải phóng số lượng | Should |

**Đầu ra:** Auction `ENDED` → `PENDING_CONFIRMATION` hoặc `NO_WINNER` · AuctionAllocation · Bid `ACCEPTED` / `REJECTED`.

### 7.5. B3.2.5 – Xác nhận kết quả đấu giá (Auction Result Confirmation)

**Mục tiêu:** Buyer được chọn xác nhận kết quả trước khi chuyển sang giao dịch chính thức.

**Tác nhân:** Buyer, Supplier, Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Gửi thông báo kết quả đến Buyer được chọn |
| 2 | Buyer | Mở kết quả đấu giá |
| 3 | System | Hiển thị: thông tin Supply Lot; giá được chấp nhận; số lượng được phân bổ; điều kiện giao hàng; điều kiện thương mại; thời hạn xác nhận |
| 4 | Buyer | Xác nhận hoặc từ chối |
| 5 | System | Ghi nhận phản hồi của từng Buyer |

**Trường hợp 1 – Buyer xác nhận**

- AuctionAllocation → `CONFIRMED`; Bid → `CONFIRMED`; ghi `confirmed_at`.
- Số lượng phân bổ tiếp tục được giữ chỗ cho giao dịch.
- Hệ thống tạo dữ liệu đầu vào Term Sheet cho Allocation đó.

**Trường hợp 2 – Buyer từ chối hoặc không xác nhận đúng hạn**

- AuctionAllocation → `DECLINED` hoặc `EXPIRED`; Bid → `DECLINED` hoặc `EXPIRED`.
- Phần số lượng phân bổ được giải phóng về số lượng còn lại của Auction.
- Supplier có thể chọn Bid hợp lệ khác đã gửi trước khi phiên kết thúc cho phần số lượng này (Bid thay thế).
- Nếu Supplier không chọn Bid thay thế, phần số lượng đó không được phân bổ.

**Hoàn tất phiên**

- Khi mọi AuctionAllocation đã được xử lý xong (xác nhận, hoặc từ chối/hết hạn mà Supplier không chọn thay thế) và còn ít nhất một Allocation `CONFIRMED`: Auction → `COMPLETED`.
- Nếu không còn Allocation nào `CONFIRMED`: Auction → `NO_WINNER`.
- Số lượng chưa phân bổ hoặc đã giải phóng được trả lại `available_quantity` của Supply Lot.

`COMPLETED` không nhất thiết có nghĩa toàn bộ `auction_quantity` đã được bán.

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B3.2.5-A1 | Supplier chọn Bid thay thế | Chỉ từ các Bid đã gửi trước khi phiên kết thúc, chưa rút; tạo AuctionAllocation mới `PENDING_CONFIRMATION`; kiểm tra lại giới hạn tổng |
| B3.2.5-A2 | Supplier không chọn Bid thay thế | Phần số lượng đó không phân bổ, trả về Supply Lot khi phiên hoàn tất |
| B3.2.5-E1 | Buyer cố xác nhận sau thời hạn | Từ chối thao tác; Allocation đã `EXPIRED` |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B3.2-30 | Buyer được chọn xem được kết quả gồm giá, số lượng, điều kiện và thời hạn xác nhận | Must |
| FR-B3.2-31 | Buyer xác nhận hoặc từ chối được kết quả của chính mình trong thời hạn; giá và số lượng không sửa được ở bước này | Must |
| FR-B3.2-32 | Hệ thống tự động chuyển Allocation sang `EXPIRED` khi quá thời hạn xác nhận và giải phóng số lượng | Must |
| FR-B3.2-33 | Khi Allocation `DECLINED` hoặc `EXPIRED`, Supplier chọn được Bid thay thế từ các Bid đã gửi trước khi phiên kết thúc | Should |
| FR-B3.2-34 | Hệ thống chuyển Auction sang `COMPLETED` (hoặc `NO_WINNER`) khi mọi Allocation đã được xử lý, và trả số lượng chưa phân bổ về Supply Lot | Must |
| FR-B3.2-35 | Với mỗi Allocation `CONFIRMED`, hệ thống tạo dữ liệu đầu vào Term Sheet (theo FR-B3-08) | Must |

**Đầu ra:** Auction `COMPLETED` · AuctionAllocation `CONFIRMED` · Dữ liệu đầu vào Term Sheet · Số lượng chưa phân bổ trả về Supply Lot.

### 7.6. Đồng bộ số lượng với Supply Lot

| Sự kiện | Tác động lên Supply Lot (B2) |
|---|---|
| Lưu Auction `DRAFT` | Không giữ chỗ |
| Công bố Auction (`SCHEDULED`/`ACTIVE`) | Giữ chỗ `auction_quantity` → `PARTIALLY_RESERVED` hoặc `FULLY_RESERVED` |
| Buyer gửi/cập nhật Bid | Không thay đổi |
| Supplier phân bổ | Không thay đổi tổng giữ chỗ (phân bổ nằm trong `auction_quantity`) |
| Allocation `DECLINED`/`EXPIRED` | Phần đó trở về số lượng còn lại của Auction, vẫn giữ chỗ đến khi phiên hoàn tất |
| Auction `COMPLETED` | Giữ chỗ tương ứng tổng Allocation `CONFIRMED`; phần còn lại trả về `available_quantity` |
| Auction `CANCELLED` / `NO_WINNER` | Giải phóng toàn bộ `auction_quantity` |

Bảng này là cách hiểu đề xuất để thống nhất hai ý trong tài liệu nguồn: "công bố phải ghi nhận số lượng giữ chỗ cho Auction" và "Bid không phải Allocation". Xem Q-01.

### 7.7. Ràng buộc kiểm tra của hệ thống

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.2-VAL01 | Supplier hợp lệ | Supplier có danh tính `VERIFIED` | B3.2.1, B3.2.2 |
| B3.2-VAL02 | Production Area hợp lệ | Production Area liên kết với Supply Lot ở trạng thái `VERIFIED` | B3.2.1 |
| B3.2-VAL03 | Quyền sở hữu | Supply Lot thuộc quyền quản lý của Supplier | B3.2.1, B3.2.2 |
| B3.2-VAL04 | Trạng thái Supply Lot | Supply Lot ở trạng thái cho phép đưa ra đấu giá (`PUBLISHED` hoặc `PARTIALLY_RESERVED`) | B3.2.1, B3.2.2 |
| B3.2-VAL05 | Số lượng đấu giá | `auction_quantity` > 0 và ≤ `available_quantity` | B3.2.1, B3.2.2 |
| B3.2-VAL06 | Số lượng Bid tối thiểu | `minimum_bid_quantity` > 0 và ≤ `auction_quantity` | B3.2.1 |
| B3.2-VAL07 | Giá khởi điểm | `starting_price` > 0; có `currency` và `price_unit` hợp lệ | B3.2.1 |
| B3.2-VAL08 | Thời gian | `start_time` < `end_time` | B3.2.1 |
| B3.2-VAL09 | Tính đầy đủ | Đủ các trường bắt buộc, gồm địa điểm giao hàng | B3.2.1, B3.2.2 |
| B3.2-VAL10 | Trạng thái Auction | Auction ở trạng thái `DRAFT` khi công bố | B3.2.2 |
| B3.2-VAL11 | Thời gian công bố | `end_time` ở tương lai; `start_time` hợp lệ tại thời điểm công bố | B3.2.2 |
| B3.2-VAL12 | Supply Lot còn hiệu lực | Supply Lot không `CANCELLED`, không `EXPIRED`; `end_time` không sau `available_until` của Supply Lot | B3.2.2 |
| B3.2-VAL13 | Không giữ chỗ trùng | Cùng một phần số lượng không được đưa vào nhiều Auction hoặc giao dịch khác; giữ chỗ là thao tác nguyên tử | B3.2.2 |
| B3.2-VAL14 | Buyer hợp lệ | Buyer có BuyerProfile `VERIFIED` | B3.2.3 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.2-VAL15 | Auction đang mở | Auction ở trạng thái `ACTIVE` tại thời điểm ghi nhận Bid | B3.2.3 |
| B3.2-VAL16 | Thời điểm gửi | `start_time` ≤ thời điểm gửi < thời điểm kết thúc (`end_time` hoặc `ended_at`) | B3.2.3 |
| B3.2-VAL17 | Giá Bid | `bid_price` ≥ `starting_price` | B3.2.3 |
| B3.2-VAL18 | Số lượng Bid | `minimum_bid_quantity` ≤ `bid_quantity` ≤ `auction_quantity` | B3.2.3 |
| B3.2-VAL19 | Một Bid mỗi Buyer | Buyer không có Bid khác còn hiệu lực trên cùng Auction (MVP) | B3.2.3 |
| B3.2-VAL20 | Đơn vị tính | Đơn vị số lượng và giá của Bid tương thích với Auction | B3.2.3 |
| B3.2-VAL21 | Không tự đấu giá | Buyer không phải là Supplier sở hữu Auction *(xem A-05)* | B3.2.3 |
| B3.2-VAL22 | Auction đã kết thúc | Auction ở `ENDED` khi phân bổ lần đầu, hoặc `PENDING_CONFIRMATION` khi chọn Bid thay thế | B3.2.4, B3.2.5 |
| B3.2-VAL23 | Bid thuộc Auction | Bid được chọn thuộc đúng Auction | B3.2.4 |
| B3.2-VAL24 | Bid hợp lệ | Bid không `WITHDRAWN`; đã gửi trước thời điểm kết thúc phiên; Buyer vẫn `VERIFIED` | B3.2.4, B3.2.5 |
| B3.2-VAL25 | Số lượng phân bổ từng Bid | 0 < số lượng phân bổ ≤ `bid_quantity` | B3.2.4, B3.2.5 |
| B3.2-VAL26 | Tổng phân bổ | Tổng phân bổ còn hiệu lực (`PENDING_CONFIRMATION` + `CONFIRMED`) ≤ `auction_quantity` | B3.2.4, B3.2.5 |
| B3.2-VAL27 | Giá giao dịch | `accepted_price` bằng `bid_price` của Bid được chọn tại thời điểm phân bổ | B3.2.4 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B3.2-VAL28 | Số lượng khả dụng | Số lượng giữ chỗ cho Auction vẫn đủ trước khi ghi nhận Allocation | B3.2.4, B3.2.5 |
| B3.2-VAL29 | Xác nhận của Buyer | Buyer chỉ xác nhận Allocation của chính mình, trong thời hạn; không đổi giá, số lượng | B3.2.5 |

Nếu dữ liệu không đáp ứng, hệ thống thông báo lỗi tương ứng và yêu cầu người dùng điều chỉnh.

## 8. Dữ liệu nghiệp vụ

### 8.1. Quan hệ dữ liệu

MVP gồm 3 entity chính: Auction, Bid và AuctionAllocation.

Một Supply Lot có thể xuất hiện trong nhiều Auction ở các thời điểm khác nhau, miễn là số lượng còn khả dụng và không bị giữ chỗ ở giao dịch khác. Quan hệ Bid – AuctionAllocation là 1–n để cho phép một Bid được chọn lại làm Bid thay thế *(xem Q-06)*; thông thường mỗi Bid có tối đa một Allocation còn hiệu lực.

### 8.2. Auction

| Field | Data Type | Description |
|---|---|---|
| `auction_id` | UUID | Khóa chính |
| `auction_code` | VARCHAR | Mã phiên đấu giá |
| `supplier_id` | UUID | Supplier sở hữu |
| `supply_lot_id` | UUID | Supply Lot được đấu giá |
| `auction_name` | VARCHAR | Tên phiên đấu giá |
| `description` | TEXT | Mô tả |
| `starting_price` | DECIMAL | Giá khởi điểm |
| `currency` | VARCHAR | Đơn vị tiền tệ |
| `price_unit` | VARCHAR | Đơn vị tính giá |
| `auction_quantity` | DECIMAL | Tổng số lượng đưa ra đấu giá |
| `minimum_bid_quantity` | DECIMAL | Số lượng Bid tối thiểu |
| `start_time` | TIMESTAMP | Thời gian bắt đầu |
| `end_time` | TIMESTAMP | Thời gian kết thúc dự kiến |
| `ended_at` | TIMESTAMP | Thời điểm kết thúc thực tế |
| `end_reason` | ENUM | `SCHEDULED_END` / `SUPPLIER_EARLY_END` |
| `ended_by` | UUID | User thực hiện kết thúc sớm |
| `delivery_location` | TEXT | Địa điểm giao hàng |
| `delivery_terms` | TEXT | Điều kiện giao hàng |
| `additional_conditions` | TEXT | Điều kiện bổ sung *(bổ sung so với nguồn)* |
| `status` | ENUM | Trạng thái phiên đấu giá |
| `cancel_reason` | TEXT | Lý do hủy *(bổ sung so với nguồn)* |
| `published_at` | TIMESTAMP | Thời gian công bố |
| `created_at` | TIMESTAMP | Thời gian tạo |
| `updated_at` | TIMESTAMP | Thời gian cập nhật |

Hủy phiên được thể hiện bằng `status` = `CANCELLED` và `cancel_reason`, không dùng `end_reason` (không dùng `SYSTEM_CANCELLED` như một nguyên nhân kết thúc thông thường).

### 8.3. Bid

| Field | Data Type | Description |
|---|---|---|
| `bid_id` | UUID | Khóa chính |
| `auction_id` | UUID | Phiên đấu giá |
| `buyer_id` | UUID | Buyer gửi Bid |
| `bid_price` | DECIMAL | Giá đề xuất |
| `bid_quantity` | DECIMAL | Số lượng đề xuất |
| `delivery_preference` | TEXT | Yêu cầu giao hàng |
| `additional_conditions` | TEXT | Điều kiện bổ sung |
| `status` | ENUM | Trạng thái Bid |
| `submitted_at` | TIMESTAMP | Thời gian gửi |
| `updated_at` | TIMESTAMP | Thời gian cập nhật |

Lịch sử cập nhật Bid có thể lưu bằng entity **BidHistory** trong thiết kế chi tiết; không bắt buộc triển khai ngay trong MVP, nhưng yêu cầu truy vết (FR-B3.2-16) phải được đáp ứng *(xem Q-07)*.

### 8.4. AuctionAllocation

| Field | Data Type | Description |
|---|---|---|
| `allocation_id` | UUID | Khóa chính |
| `auction_id` | UUID | Phiên đấu giá |
| `bid_id` | UUID | Bid được lựa chọn |
| `buyer_id` | UUID | Buyer nhận phân bổ |
| `allocated_quantity` | DECIMAL | Số lượng được phân bổ |
| `accepted_price` | DECIMAL | Giá được chấp nhận |
| `status` | ENUM | Trạng thái xác nhận |
| `confirmation_deadline` | TIMESTAMP | Hạn xác nhận *(bổ sung so với nguồn)* |
| `confirmed_at` | TIMESTAMP | Thời gian xác nhận |
| `created_at` | TIMESTAMP | Thời gian tạo |
| `updated_at` | TIMESTAMP | Thời gian cập nhật |

**Tại sao cần AuctionAllocation riêng?** Một phiên có thể phân bổ cho nhiều Buyer; nếu chỉ lưu `winner_id` trong Auction thì không biểu diễn được trường hợp này. `accepted_price` lưu giá được chấp nhận tại thời điểm phân bổ, không phụ thuộc dữ liệu Bid thay đổi về sau.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái Auction

| Status | Ý nghĩa | Buyer gửi Bid? |
|---|---|---|
| `DRAFT` | Supplier đang tạo phiên | Không (chưa hiển thị) |
| `SCHEDULED` | Đã công bố, chưa đến thời gian bắt đầu | Không (xem được) |
| `ACTIVE` | Phiên đang diễn ra | **Có** |
| `ENDED` | Đã kết thúc, không tiếp nhận Bid mới | Không |
| `PENDING_CONFIRMATION` | Supplier đã chọn Bid, chờ Buyer xác nhận | Không |
| `COMPLETED` | Kết quả đã xử lý xong | Không |
| `CANCELLED` | Phiên bị hủy | Không |
| `NO_WINNER` | Không có Bid nào được chọn / xác nhận | Không |

**Phân biệt kết thúc sớm và hủy phiên**

- `ENDED`: Supplier kết thúc phiên để chuyển sang đánh giá; Bid đã gửi được giữ. Kết thúc sớm **không** cần trạng thái riêng, nguyên nhân lưu trong `end_reason`.
- `CANCELLED`: phiên bị hủy, không tiếp tục lựa chọn Buyer theo phiên đó.

Chuyển `DRAFT → CANCELLED` là bổ sung so với sơ đồ nguồn (Supplier cũng có thể xóa Auction `DRAFT` – FR-B3.2-05).

### 9.2. Trạng thái Bid

| Status | Ý nghĩa |
|---|---|
| `SUBMITTED` | Buyer đã gửi Bid (kể cả sau khi cập nhật) |
| `WITHDRAWN` | Buyer đã rút Bid |
| `ACCEPTED` | Bid được Supplier chọn |
| `REJECTED` | Bid không được chọn |
| `CONFIRMED` | Buyer xác nhận kết quả |
| `DECLINED` | Buyer từ chối kết quả |
| `EXPIRED` | Buyer không xác nhận đúng hạn |

`UPDATED` không phải trạng thái riêng. Chuyển `REJECTED → ACCEPTED` là **đề xuất** để cho phép chọn Bid thay thế – xem Q-06.

### 9.3. Trạng thái AuctionAllocation

| Status | Ý nghĩa |
|---|---|
| `PENDING_CONFIRMATION` | Đang chờ Buyer xác nhận |
| `CONFIRMED` | Buyer đã xác nhận |
| `DECLINED` | Buyer từ chối |
| `EXPIRED` | Buyer không xác nhận đúng hạn |
| `RELEASED` | Số lượng phân bổ đã được giải phóng |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B3.2-xx` tương ứng 1–1 với mã `BR-AUC-xx` trong tài liệu nguồn; BR-B3.2-17 → BR-B3.2-21 là các quyết định nghiệp vụ đã thống nhất (mục 11 tài liệu nguồn).

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B3.2-01 | BR-AUC-01 | **Verified Supplier:** chỉ Supplier đã xác minh mới được tạo Auction | FR-B3.2-01, FR-B3.2-07 |
| BR-B3.2-02 | BR-AUC-02 | **Verified Buyer:** chỉ Buyer đã xác minh mới được gửi Bid | FR-B3.2-14 |
| BR-B3.2-03 | BR-AUC-03 | **Supply Lot Ownership:** Supplier chỉ đấu giá Supply Lot của mình | FR-B3.2-01 |
| BR-B3.2-04 | BR-AUC-04 | **Supply Quantity:** số lượng Auction không vượt số lượng khả dụng | FR-B3.2-03, FR-B3.2-08 |
| BR-B3.2-05 | BR-AUC-05 | **Starting Price:** giá khởi điểm > 0 | FR-B3.2-03 |
| BR-B3.2-06 | BR-AUC-06 | **Minimum Bid Price:** giá Bid ≥ giá khởi điểm | FR-B3.2-14 |
| BR-B3.2-07 | BR-AUC-07 | **Auction Time:** chỉ tiếp nhận Bid khi Auction `ACTIVE` | FR-B3.2-14, FR-B3.2-22 |
| BR-B3.2-08 | BR-AUC-08 | **Bid Modification:** Buyer chỉ cập nhật hoặc rút Bid trước khi Auction kết thúc | FR-B3.2-16, FR-B3.2-22 |
| BR-B3.2-09 | BR-AUC-09 | **Early Ending:** Supplier được kết thúc sớm Auction đang hoạt động | FR-B3.2-21 |
| BR-B3.2-10 | BR-AUC-10 | **Supplier Selection:** Supplier chọn Bid phù hợp, không bắt buộc giá cao nhất | FR-B3.2-24 |
| BR-B3.2-11 | BR-AUC-11 | **Allocation Limit:** tổng phân bổ không vượt `auction_quantity` | FR-B3.2-26 |
| BR-B3.2-12 | BR-AUC-12 | **Partial Allocation:** Supplier được phân bổ một phần số lượng trong Bid | FR-B3.2-25 |
| BR-B3.2-13 | BR-AUC-13 | **Buyer Confirmation:** Buyer được chọn phải xác nhận kết quả | FR-B3.2-31 |
| BR-B3.2-14 | BR-AUC-14 | **No Duplicate Allocation:** không phân bổ trùng số lượng Supply Lot | FR-B3.2-08, FR-B3.2-26 |
| BR-B3.2-15 | BR-AUC-15 | **Transaction Price:** giá được chấp nhận phải lưu trong AuctionAllocation | FR-B3.2-27 |

| ID | Mã nguồn | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|
| BR-B3.2-16 | BR-AUC-16 | **No Payment Processing:** Farmora không xử lý thanh toán | – |
| BR-B3.2-17 | Quyết định 1 | **Auction và Supply Lot:** một Auction gắn với một Supply Lot; một Supply Lot có thể có nhiều Auction ở các thời điểm khác nhau nếu số lượng còn khả dụng và không bị giữ chỗ ở giao dịch khác | FR-B3.2-08 |
| BR-B3.2-18 | Quyết định 2 | **Bid không phải Allocation:** gửi Bid không giữ chỗ số lượng cho Buyer; số lượng chỉ được phân bổ sau khi Supplier chọn Bid | FR-B3.2-15, FR-B3.2-27 |
| BR-B3.2-19 | Quyết định 3 | **Kết thúc sớm:** Farmora ngừng nhận Bid mới nhưng giữ các Bid đã gửi để đánh giá | FR-B3.2-21, FR-B3.2-22 |
| BR-B3.2-20 | Quyết định 4 | **Supplier quyết định người thắng:** Farmora hỗ trợ đánh giá, so sánh, phân bổ, không tự chọn theo giá cao nhất | FR-B3.2-23, FR-B3.2-24 |
| BR-B3.2-21 | Quyết định 5 | **Kết quả không đồng nghĩa thanh toán:** sau xác nhận, thông tin chuyển sang Term Sheet và Contract; thanh toán ngoài nền tảng | FR-B3.2-35 |
| BR-B3.2-22 | Bổ sung | Bid thay thế chỉ được chọn từ các Bid đã gửi trước khi phiên kết thúc; không nhận Bid mới; không mở lại Auction đã kết thúc | FR-B3.2-22, FR-B3.2-33 |
| BR-B3.2-23 | Bổ sung | Khi Supply Lot đang có Auction công bố, Supplier không được sửa các thuộc tính ảnh hưởng đến phiên (số lượng, loại/giống, chất lượng, thời hạn cung ứng) | FR-B3.2-08 |

### 10.2. Tình huống ngoại lệ

| Tình huống | Cách xử lý | Tham chiếu |
|---|---|---|
| Supplier hủy Auction khi chưa bắt đầu | Cho phép hủy và giải phóng số lượng đã giữ chỗ | FR-B3.2-11 |
| Supplier kết thúc sớm khi Auction đang hoạt động | Cho phép, giữ các Bid hợp lệ để đánh giá | FR-B3.2-21 |
| Supplier hủy Auction đang hoạt động | Theo chính sách hủy; thông báo Buyer đã tham gia; giải phóng số lượng | FR-B3.2-29, Q-03 |
| Không có Buyer gửi Bid | `NO_WINNER` sau khi kết thúc | FR-B3.2-28 |
| Có Bid nhưng Supplier không chọn Bid nào | `NO_WINNER` | FR-B3.2-28 |
| Buyer được chọn từ chối kết quả | Allocation `DECLINED`, giải phóng số lượng | FR-B3.2-31 |
| Buyer không xác nhận đúng hạn | Allocation `EXPIRED`, giải phóng số lượng | FR-B3.2-32 |
| Supplier muốn chọn Bid thay thế | Cho phép chọn Bid hợp lệ khác đã gửi trước khi kết thúc | FR-B3.2-33 |
| Supply Lot bị hủy hoặc hết hạn | Không cho công bố Auction mới; Auction đang hoạt động xử lý theo chính sách hủy | B3.2-VAL12, Q-04 |
| Supplier cập nhật Supply Lot sau khi công bố | Không cho thay đổi thuộc tính ảnh hưởng đến phiên đang diễn ra | BR-B3.2-23 |
| Bid gửi đồng thời với thời điểm kết thúc | Kiểm tra trạng thái tại thời điểm ghi nhận; không nhận Bid sau khi kết thúc | B3.2-VAL15, VAL16 |
| Nhiều giao dịch cùng giữ chỗ một Supply Lot | Giữ chỗ và cập nhật nguyên tử, không vượt khả năng cung ứng | B3.2-VAL13, NFR-B3.2-02 |

### 10.3. Điều kiện hoàn tất B3.2

B3.2 hoàn tất đối với một Auction khi:

1. Auction đã được công bố và kết thúc (đúng hạn hoặc sớm).
2. Supplier đã chọn ít nhất một Bid và phân bổ thỏa B3.2-VAL22 → B3.2-VAL28.
3. Mọi AuctionAllocation đã được xử lý (xác nhận, từ chối hoặc hết hạn).
4. Có ít nhất một AuctionAllocation `CONFIRMED`; Auction ở trạng thái `COMPLETED`.
5. Dữ liệu đầu vào Term Sheet đã được tạo cho mỗi Allocation `CONFIRMED`; số lượng chưa phân bổ đã trả về Supply Lot.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B3.2-01 | Thời gian | Chuyển `SCHEDULED → ACTIVE` và `ACTIVE → ENDED` đúng `start_time`, `end_time` theo đồng hồ máy chủ (Asia/Ho_Chi_Minh); Bid đến sau thời điểm kết thúc bị từ chối |
| NFR-B3.2-02 | Toàn vẹn dữ liệu | Ghi nhận Bid và kết thúc phiên phải tuần tự hóa, không có Bid nào được ghi nhận sau khi Auction `ENDED`; giữ chỗ và phân bổ là thao tác nguyên tử |
| NFR-B3.2-03 | Hiển thị | Thời gian còn lại của Auction hiển thị cho Buyer và cập nhật mà không cần tải lại trang |
| NFR-B3.2-04 | Bảo mật | Mức hiển thị Bid giữa các Buyer theo quyết định tại Q-02; Supplier luôn thấy toàn bộ Bid của phiên mình |
| NFR-B3.2-05 | Kiểm toán | Bid đã gửi, lịch sử cập nhật Bid, kết thúc sớm, hủy, AuctionAllocation không được xóa |
| NFR-B3.2-06 | Khả dụng | Gửi, cập nhật Bid và xác nhận kết quả dùng được trên thiết bị di động |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B3.2.1 – Khởi tạo phiên đấu giá

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-01 | FR-B3.2-01, FR-B3.2-04 | **Given** Supplier `VERIFIED` có Supply Lot `PUBLISHED` 1.000 kg khả dụng · **When** tạo Auction 500 kg với dữ liệu hợp lệ · **Then** Auction được tạo với `auction_code` duy nhất, trạng thái `DRAFT`, liên kết đúng Supply Lot |
| AC-B3.2-02 | FR-B3.2-03 | **Given** Supply Lot còn 400 kg khả dụng · **When** tạo Auction 500 kg · **Then** hệ thống báo lỗi (B3.2-VAL05) |
| AC-B3.2-03 | FR-B3.2-03 | **Given** `minimum_bid_quantity` 600 kg, `auction_quantity` 500 kg · **When** lưu · **Then** hệ thống báo lỗi (B3.2-VAL06) |
| AC-B3.2-04 | FR-B3.2-03 | **Given** `start_time` sau `end_time` hoặc giá khởi điểm bằng 0 · **When** lưu · **Then** hệ thống báo lỗi tương ứng |
| AC-B3.2-05 | FR-B3.2-01 | **Given** Supply Lot thuộc Supplier khác · **When** Supplier cố tạo Auction · **Then** hệ thống từ chối (B3.2-VAL03) |

### 12.2. B3.2.2 – Công bố phiên đấu giá

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-06 | FR-B3.2-08, FR-B3.2-09 | **Given** Auction `DRAFT` 500 kg, `start_time` ngày mai · **When** công bố · **Then** trạng thái `SCHEDULED`; Supply Lot có `reserved_quantity` tăng 500 kg, `available_quantity` giảm 500 kg |
| AC-B3.2-07 | FR-B3.2-09 | **Given** Auction `SCHEDULED` · **When** đến `start_time` · **Then** tự động chuyển `ACTIVE` |
| AC-B3.2-08 | FR-B3.2-09 | **Given** Auction `DRAFT` có `start_time` đã qua, `end_time` ở tương lai · **When** công bố · **Then** chuyển thẳng `ACTIVE` |
| AC-B3.2-09 | FR-B3.2-07, B3.2-VAL13 | **Given** Supply Lot 1.000 kg có Auction X đang giữ chỗ 600 kg · **When** công bố Auction Y 500 kg từ cùng lô · **Then** hệ thống từ chối do chỉ còn 400 kg |
| AC-B3.2-10 | FR-B3.2-11 | **Given** Auction `SCHEDULED` · **When** Supplier hủy · **Then** trạng thái `CANCELLED`, số lượng giữ chỗ được giải phóng |
| AC-B3.2-11 | FR-B3.2-10 | **Given** nhiều Auction `ACTIVE` · **When** Buyer lọc theo loại nông sản và khu vực · **Then** kết quả chỉ gồm Auction thỏa điều kiện; Auction `DRAFT` không xuất hiện |

### 12.3. B3.2.3 – Buyer gửi giá thầu

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-12 | FR-B3.2-13 | **Given** Buyer `VERIFIED`, Auction `ACTIVE` giá khởi điểm 25.000 VNĐ/kg, 500 kg, Bid tối thiểu 100 kg · **When** Bid 28.000 VNĐ/kg × 300 kg · **Then** Bid được ghi nhận `SUBMITTED` |
| AC-B3.2-13 | FR-B3.2-14 | **Given** Buyer chưa `VERIFIED` · **When** gửi Bid · **Then** hệ thống chặn và hiển thị điều kiện còn thiếu |
| AC-B3.2-14 | FR-B3.2-14 | **Given** giá khởi điểm 25.000 · **When** Bid 24.000 · **Then** hệ thống báo lỗi (B3.2-VAL17) |
| AC-B3.2-15 | FR-B3.2-14 | **Given** Bid tối thiểu 100 kg, Auction 500 kg · **When** Bid 50 kg hoặc 600 kg · **Then** hệ thống báo lỗi (B3.2-VAL18) |
| AC-B3.2-16 | FR-B3.2-15 | **Given** Auction 500 kg, Buyer A đã Bid 400 kg · **When** Buyer B Bid 400 kg · **Then** Bid của B hợp lệ |
| AC-B3.2-17 | FR-B3.2-17 | **Given** Buyer đã có Bid `SUBMITTED` · **When** gửi Bid thứ hai · **Then** hệ thống từ chối và hướng dẫn cập nhật Bid hiện có |
| AC-B3.2-18 | FR-B3.2-16 | **Given** Auction `ACTIVE` · **When** Buyer cập nhật giá Bid · **Then** Bid giữ `SUBMITTED` với giá mới; giá cũ có trong lịch sử |
| AC-B3.2-19 | FR-B3.2-16 | **Given** Auction `ACTIVE` · **When** Buyer rút Bid · **Then** Bid `WITHDRAWN`; Buyer gửi được Bid mới |
| AC-B3.2-20 | FR-B3.2-14, NFR-B3.2-02 | **Given** Auction kết thúc lúc 10:00:00 · **When** Bid đến lúc 10:00:00 sau thao tác kết thúc · **Then** Bid bị từ chối |

### 12.4. B3.2.4 – Đánh giá và phân bổ

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-21 | FR-B3.2-20 | **Given** Auction `ACTIVE` · **When** đến `end_time` · **Then** trạng thái `ENDED`, `end_reason` = `SCHEDULED_END`, `ended_at` được ghi |
| AC-B3.2-22 | FR-B3.2-21 | **Given** Auction `ACTIVE` có 3 Bid · **When** Supplier xác nhận kết thúc sớm · **Then** trạng thái `ENDED`, `end_reason` = `SUPPLIER_EARLY_END`, `ended_by` và lý do được ghi; 3 Bid được giữ |
| AC-B3.2-23 | FR-B3.2-21 | **Given** Auction của Supplier khác hoặc đã `ENDED` · **When** Supplier chọn kết thúc sớm · **Then** hệ thống từ chối |
| AC-B3.2-24 | FR-B3.2-22 | **Given** Auction `ENDED` · **When** Buyer gửi, sửa hoặc rút Bid, hoặc Supplier cố mở lại phiên · **Then** hệ thống từ chối |
| AC-B3.2-25 | FR-B3.2-23 | **Given** Auction `ENDED` · **When** Supplier xem Bid · **Then** thấy đủ thông tin Buyer, giá, số lượng, điều kiện, thời điểm gửi, trạng thái xác minh; sắp xếp được theo giá, số lượng, thời điểm |
| AC-B3.2-26 | FR-B3.2-24, FR-B3.2-25, FR-B3.2-27 | **Given** Auction 500 kg; A 30.000 × 400 kg, B 28.000 × 400 kg, C 27.000 × 300 kg · **When** Supplier phân bổ A 300, B 200, C 0 và xác nhận · **Then** 2 AuctionAllocation `PENDING_CONFIRMATION` với `accepted_price` 30.000 và 28.000; A, B `ACCEPTED`; C `REJECTED`; Auction `PENDING_CONFIRMATION` |
| AC-B3.2-27 | FR-B3.2-24 | **Given** A giá cao nhất · **When** Supplier chỉ chọn B · **Then** hệ thống cho phép |
| AC-B3.2-28 | FR-B3.2-26 | **Given** Auction 500 kg · **When** tổng phân bổ 550 kg · **Then** không cho xác nhận (B3.2-VAL26) |
| AC-B3.2-29 | FR-B3.2-26 | **Given** A Bid 400 kg · **When** phân bổ A 450 kg · **Then** báo lỗi (B3.2-VAL25) |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-30 | FR-B3.2-28 | **Given** Auction `ENDED` không có Bid, hoặc Supplier không chọn Bid nào · **When** xử lý · **Then** trạng thái `NO_WINNER`, toàn bộ 500 kg được giải phóng |
| AC-B3.2-31 | FR-B3.2-29 | **Given** Auction `ACTIVE` có Bid · **When** Supplier hủy kèm lý do · **Then** trạng thái `CANCELLED`, Buyer đã Bid được thông báo, số lượng được giải phóng |

### 12.5. B3.2.5 – Xác nhận kết quả

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-32 | FR-B3.2-30, FR-B3.2-31 | **Given** Allocation của A `PENDING_CONFIRMATION` · **When** A xác nhận trong hạn · **Then** Allocation và Bid của A `CONFIRMED`, `confirmed_at` được ghi |
| AC-B3.2-33 | FR-B3.2-31 | **Given** Allocation của A · **When** Buyer B cố xác nhận, hoặc A cố đổi số lượng khi xác nhận · **Then** hệ thống từ chối |
| AC-B3.2-34 | FR-B3.2-32 | **Given** Allocation của B quá hạn xác nhận · **When** hệ thống kiểm tra · **Then** Allocation `EXPIRED` → `RELEASED`, Bid của B `EXPIRED`, 200 kg trở về số lượng còn lại của Auction |
| AC-B3.2-35 | FR-B3.2-33 | **Given** B từ chối 200 kg, C có Bid 300 kg đã gửi trước khi kết thúc · **When** Supplier chọn C làm Bid thay thế với 200 kg · **Then** Allocation mới cho C `PENDING_CONFIRMATION`; tổng phân bổ còn hiệu lực ≤ 500 kg |
| AC-B3.2-36 | FR-B3.2-33, BR-B3.2-22 | **Given** Auction `PENDING_CONFIRMATION` · **When** Buyer D cố gửi Bid mới để được chọn thay thế · **Then** hệ thống từ chối |
| AC-B3.2-37 | FR-B3.2-34 | **Given** A xác nhận 300 kg, B từ chối và Supplier không chọn thay thế · **When** mọi Allocation đã xử lý · **Then** Auction `COMPLETED`; 200 kg trả về `available_quantity` của Supply Lot |
| AC-B3.2-38 | FR-B3.2-34 | **Given** mọi Allocation đều từ chối hoặc hết hạn và không có Bid thay thế · **When** xử lý xong · **Then** Auction `NO_WINNER`, toàn bộ số lượng được giải phóng |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B3.2-39 | FR-B3.2-35 | **Given** Allocation `CONFIRMED` · **When** Auction hoàn tất · **Then** dữ liệu Term Sheet được tạo với Buyer, Supplier, Supply Lot, số lượng, `accepted_price`, điều kiện giao hàng |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Công bố Auction giữ chỗ toàn bộ `auction_quantity` trên Supply Lot; số lượng chưa phân bổ chỉ trả về khi phiên `COMPLETED`, `NO_WINNER` hoặc `CANCELLED` (mục 7.6) |
| A-02 | Thời hạn Buyer xác nhận kết quả mặc định do hệ thống cấu hình (ví dụ 48 giờ kể từ khi được thông báo) |
| A-03 | Công bố Auction có `start_time` đã qua được chấp nhận nếu `end_time` vẫn ở tương lai; phiên chuyển thẳng `ACTIVE` |
| A-04 | Auction `ENDED` không có thời hạn bắt buộc để Supplier đánh giá trong MVP *(xem Q-05)* |
| A-05 | Một User chỉ có một vai trò (A-01 của B0-Buyer), nên Supplier không thể tự gửi Bid vào phiên của mình |
| A-06 | Tiền tệ mặc định VNĐ; đơn vị số lượng của Bid bắt buộc trùng với Auction (không quy đổi) |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Trạng thái và số lượng Supply Lot theo vòng đời B2 |
| C-02 | Farmora không xử lý thanh toán, đặt cọc (BR-B3.2-16) |
| C-03 | Buyer tham gia phải `VERIFIED` theo B0-Buyer |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Thời điểm giữ chỗ: tài liệu nguồn vừa yêu cầu giữ chỗ khi công bố, vừa nói "số lượng chỉ được phân bổ sau khi Supplier chọn Bid". Cách hiểu tại mục 7.6 (giữ chỗ cho phiên khi công bố, phân bổ cho Buyer khi chọn Bid) có đúng không? Tài liệu B3 tổng quan (A-02) cần cập nhật theo | Mục 7.6, FR-B3.2-08 |
| Q-02 | Buyer có thấy giá Bid cao nhất hiện tại / Bid của Buyer khác không? Nếu không thấy, đây thực chất là đấu giá kín (sealed-bid) chứ không phải đấu giá tăng giá công khai. Có cần bước giá tối thiểu khi cập nhật Bid không? | NFR-B3.2-04, mục 1.3 |
| Q-03 | Chính sách hủy Auction `ACTIVE`: luôn cho phép, chỉ khi chưa có Bid, hay phải có lý do được Coordinator duyệt? | FR-B3.2-29 |
| Q-04 | Khi Supply Lot của Auction đang `ACTIVE` bị hết hạn hoặc bị hủy, Auction tự động `CANCELLED` hay chờ Supplier xử lý? | B3.2-VAL12 |
| Q-05 | Supplier có thời hạn tối đa để đánh giá sau khi Auction `ENDED` không? Quá hạn thì `NO_WINNER`? | A-04 |
| Q-06 | Bid thay thế: Bid đã `REJECTED` có được chuyển lại `ACCEPTED` không (đề xuất tại 9.2)? Có thời hạn chọn Bid thay thế không? | Mục 9.2, FR-B3.2-33 |
| Q-07 | Có triển khai BidHistory ngay trong MVP không, hay lưu lịch sử bằng nhật ký chung? | FR-B3.2-16 |
| Q-08 | Trạng thái `CONFIRMED`/`DECLINED`/`EXPIRED` đang lặp lại ở cả Bid và AuctionAllocation. Khi một Bid chỉ được phân bổ một phần, trạng thái nào là nguồn chính? | Mục 9.2, 9.3 |

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-09 | Buyer có thể đặt giá trần / giá chấp nhận tối thiểu (reserve price) không? Bản mô tả B3 tổng quan trước đó có nhắc "giá chấp nhận tối thiểu" và "bước giá" nhưng bản này không có | Mục 7.1 |
| Q-10 | Có giới hạn số Auction đồng thời trên một Supply Lot không (BR-B3.2-17 cho phép nhiều Auction ở các thời điểm khác nhau – có được chồng thời gian nếu đủ số lượng không)? | BR-B3.2-17 |
