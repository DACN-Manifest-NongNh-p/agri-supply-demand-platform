---
# Generated from farmora_docs/analysis/2. analysis_supply_lot_creation.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-2-supply-lot-creation
title: "Quy trình B2. Khai báo lô hàng"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-13
status: "Draft – chờ review"
---

# Quy trình B2. Khai báo lô hàng

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B2 – Khai báo lô hàng** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Hoạt động nghiệp vụ mà Supplier thực hiện khi khai báo, hoàn thiện và công bố Supply Lot.
- Các ràng buộc dữ liệu mà hệ thống phải tự động kiểm tra trước khi công bố.
- Vòng đời trạng thái của Supply Lot và cách đồng bộ với giữ chỗ, giao dịch.
- Điều kiện để một yêu cầu được xem là hoàn thành (nghiệm thu).

### 1.2. Bối cảnh

B2 giúp Supplier khai báo các lô nông sản **thực tế** có khả năng cung ứng, dựa trên vùng sản xuất đã xác minh tại B0 và kế hoạch sản xuất đã tạo tại B1. Supplier cung cấp thông tin về nông sản, số lượng, chất lượng, nguồn gốc, thời gian sẵn sàng cung ứng và điều kiện thương mại.

Mỗi **Supply Lot** đại diện cho một lượng nông sản cụ thể có cùng đặc điểm về loại sản phẩm, nguồn gốc, chất lượng và điều kiện cung ứng. Việc chia nguồn cung thành các Supply Lot giúp Farmora quản lý nguồn cung chi tiết, đồng thời hỗ trợ Buyer tìm kiếm và giao dịch qua các cơ chế của B3: Buyer-led Procurement, Supplier-led Auction và Order Matching.

### 1.3. Nguyên tắc

| Nguyên tắc | Nội dung |
|---|---|
| Một – nhiều | Một Production Plan có thể tạo ra nhiều Supply Lot |
| Truy xuất | Supply Lot phải liên kết với Production Plan và Production Area tương ứng |
| Thực tế | Production Plan chỉ mang tính dự kiến; Supply Lot phải phản ánh số lượng và đặc điểm của nguồn cung thực tế |
| Trách nhiệm | Supplier chịu trách nhiệm về tính chính xác của thông tin sản phẩm, số lượng và chất lượng tự khai báo |
| Bằng chứng | Farmora lưu trữ bằng chứng và lịch sử thay đổi để phục vụ truy xuất nguồn gốc, đối chiếu khi giao nhận và xử lý tranh chấp |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B2-01 | Đưa nguồn cung thực tế lên Farmora ở mức chi tiết từng lô | Mỗi Supply Lot `PUBLISHED` có đủ thông tin sản phẩm, số lượng, thời gian, chất lượng và điều kiện cung ứng |
| BO-B2-02 | Bảo đảm mọi Supply Lot truy xuất được nguồn gốc | 100% Supply Lot liên kết với Production Plan của chính Supplier và Production Area `VERIFIED` |
| BO-B2-03 | Cung cấp cho Buyer cơ sở đánh giá trước giao dịch | 100% Supply Lot `PUBLISHED` có thuộc tính chất lượng bắt buộc và bằng chứng theo chính sách |
| BO-B2-04 | Ngăn bán trùng nguồn cung | Không có số lượng nào được giữ chỗ hoặc phân bổ cho hai giao dịch cùng lúc |
| BO-B2-05 | Minh bạch và đối chiếu được khi tranh chấp | 100% thay đổi trên Supply Lot đã công bố được lưu thành phiên bản |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B2.1 | Khởi tạo và khai báo lô hàng | Chọn Production Plan, khai báo thông tin nhận diện, số lượng và thời gian cung ứng; tạo Supply Lot `DRAFT` |
| B2.2 | Khai báo chất lượng và bằng chứng | Khai báo thuộc tính chất lượng, tiêu chuẩn, đóng gói, bảo quản; tải bằng chứng; xác nhận tính chính xác |
| B2.3 | Khai báo điều kiện cung ứng | Khai báo giá, địa điểm và phương thức bàn giao, điều kiện logistics và thương mại |
| B2.4 | Hoàn thiện và công bố Supply Lot | Kiểm tra tự động, công bố `PUBLISHED`, đưa vào tìm kiếm cho Buyer, cập nhật và lưu phiên bản |

### 3.2. Ngoài phạm vi

- Chứng nhận chất lượng nông sản. Đây là thẩm quyền của cơ quan, tổ chức kiểm định; Farmora chỉ lưu thông tin tự khai báo kèm bằng chứng.
- Kiểm tra thực tế và đối chiếu chất lượng khi giao hàng (thuộc quy trình giao nhận).
- Nghiệp vụ chi tiết của các cơ chế giao dịch B3 (Buyer-led Procurement, Supplier-led Auction, Order Matching). B2 chỉ mô tả cách trạng thái và số lượng của Supply Lot đồng bộ với các quy trình này.
- Lập kế hoạch sản xuất (B1), xác minh nhà cung cấp và vùng sản xuất (B0).

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B2 |
|---|---|---|
| **Supplier** (Nhà cung cấp) | Người dùng | Tạo Supply Lot; khai báo thông tin nông sản, số lượng, chất lượng, nguồn gốc, thời gian cung ứng và điều kiện thương mại; cung cấp bằng chứng; cập nhật thông tin khi có thay đổi. Chịu trách nhiệm về tính chính xác của thông tin |
| **Farmora System** | Hệ thống | Tiếp nhận dữ liệu; kiểm tra tính hợp lệ; quản lý thông tin Supply Lot; lưu trữ bằng chứng và lịch sử phiên bản; cập nhật trạng thái lô hàng; đồng bộ số lượng giữ chỗ |
| **Buyer** (Người mua) | Người dùng | Tìm kiếm, lọc và xem Supply Lot đã công bố; sử dụng Supply Lot trong các cơ chế giao dịch của B3 |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Supply Lot | Một lô nông sản cụ thể, cùng đặc điểm về sản phẩm, nguồn gốc, chất lượng và điều kiện cung ứng, được Supplier đưa lên Farmora |
| `lot_code` | Mã định danh nội bộ duy nhất do Farmora sinh cho mỗi Supply Lot |
| SupplyLotQuality | Một thuộc tính chất lượng do Supplier khai báo cho Supply Lot |
| SupplyLotEvidence | Tài liệu, hình ảnh, video hoặc bằng chứng gắn với Supply Lot |
| SupplyLotTerms | Điều kiện thương mại và logistics của Supply Lot |
| SupplyLotVersion | Ảnh chụp (snapshot) dữ liệu Supply Lot tại một thời điểm cập nhật |
| `SELF_DECLARED` | Thông tin chất lượng do Supplier tự khai báo |
| `DOCUMENT_VERIFIED` | Thông tin chất lượng đã được kiểm tra đối chiếu với tài liệu chứng minh |
| Giữ chỗ (Reservation) | Một phần số lượng của Supply Lot được tạm khóa cho một giao dịch đang diễn ra |
| `total_quantity` / `available_quantity` / `reserved_quantity` | Tổng số lượng khai báo / số lượng còn có thể cung ứng / số lượng đang được giữ chỗ |
| MOQ | Số lượng đặt hàng tối thiểu (Minimum Order Quantity) |
| PUC | Mã số vùng trồng do cơ quan có thẩm quyền cấp, gắn với Production Area (xem BRD B0) |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

### 6.2. Quan hệ giữa B0, B1 và B2

| Quy trình | Tên quy trình | Câu hỏi trả lời | Kết quả đầu ra |
|---|---|---|---|
| B0 | Supplier Onboarding & Verification | Nhà cung cấp là ai, vùng sản xuất ở đâu? | SupplierProfile, Production Area đã xác minh |
| B1 | Production Planning | Dự kiến sản xuất nông sản gì, diện tích và sản lượng bao nhiêu? | Production Plan |
| B2 | Supply Lot Creation | Lô nông sản cụ thể nào có thể cung ứng, số lượng, chất lượng, nguồn gốc và điều kiện giao dịch ra sao? | Supply Lot và thông tin nguồn cung |

Ba quy trình tạo thành chuỗi dữ liệu xuyên suốt, giúp Farmora quản lý nguồn cung từ kế hoạch sản xuất đến từng lô nông sản thực tế, làm cơ sở cho Matching và kết nối cung – cầu.

### 6.3. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| Tiền điều kiện | Supplier đã đăng nhập; danh tính Supplier `VERIFIED`; Supplier có ít nhất một Production Plan thuộc Production Area `VERIFIED` và đáp ứng điều kiện sử dụng (xem Q-01) |
| Hậu điều kiện (thành công) | Supply Lot ở trạng thái `PUBLISHED`, có `lot_code` duy nhất, liên kết với Production Plan và Production Area, xuất hiện trong kết quả tìm kiếm của Buyer |
| Hậu điều kiện (chưa hoàn tất) | Supply Lot ở trạng thái `DRAFT`, Supplier tiếp tục bổ sung; Buyer không nhìn thấy lô hàng |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B2-xx` là yêu cầu chức năng; `B2-VALxx` là ràng buộc kiểm tra của hệ thống (xem mục 7.6). Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B2.1 – Khởi tạo và khai báo lô hàng

**Mục tiêu:** Cho phép Supplier tạo Supply Lot mới dựa trên kế hoạch sản xuất đã có, đồng thời khai báo thông tin cụ thể về nông sản thực tế có thể cung ứng.

**Tác nhân:** Supplier, Farmora System.

**Thông tin cần khai báo**

| Nhóm | Trường thông tin | Bắt buộc |
|---|---|---|
| Kế thừa từ Production Plan / Production Area (tự động) | Vùng sản xuất, loại cây trồng, giống cây trồng, mùa vụ, phương thức sản xuất | Chỉ đọc |
| Nhận diện lô hàng | Tên hoặc mã lô hàng do Supplier đặt | Không |
| | Mô tả sản phẩm | Có |
| | Loại nông sản, giống nông sản | Có (mặc định theo Production Plan – xem A-02) |
| | Nguồn gốc sản xuất | Có (mặc định theo Production Area) |
| Số lượng | Tổng số lượng có thể cung ứng | Có |
| | Đơn vị tính (kg, tạ, tấn…) | Có |
| | Số lượng tối thiểu Buyer có thể đặt mua | Không |
| | Khả năng cung ứng bổ sung | Không |
| Thời gian cung ứng | Ngày thu hoạch thực tế hoặc dự kiến | Có (một trong hai) |
| | Ngày hàng hóa sẵn sàng để giao dịch | Có |
| | Thời hạn cung ứng / thời gian hàng hóa có thể được duy trì | Có |
| Bổ sung | Thông tin mô tả bổ sung về lô hàng | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Đăng nhập Farmora và truy cập chức năng quản lý nguồn cung |
| 2 | Supplier | Chọn chức năng tạo Supply Lot mới |
| 3 | System | Hiển thị danh sách Production Plan thuộc Supplier và đáp ứng điều kiện sử dụng để khai báo nguồn cung |
| 4 | Supplier | Chọn Production Plan làm cơ sở tạo Supply Lot |
| 5 | System | Tự động lấy thông tin từ Production Plan và Production Area: vùng sản xuất, loại cây trồng, giống, mùa vụ, phương thức sản xuất |
| 6 | Supplier | Khai báo thông tin nhận diện lô hàng: tên/mã lô (nếu có), mô tả sản phẩm, loại và giống nông sản, nguồn gốc sản xuất |
| 7 | Supplier | Khai báo số lượng: tổng số lượng, đơn vị tính, số lượng đặt tối thiểu (nếu có), khả năng cung ứng bổ sung (nếu có) |
| 8 | Supplier | Khai báo thời gian cung ứng: ngày thu hoạch thực tế hoặc dự kiến, ngày sẵn sàng giao dịch, thời hạn cung ứng |
| 9 | Supplier | Cung cấp thông tin mô tả bổ sung nếu cần |
| 10 | System | Tạo hồ sơ Supply Lot, sinh `lot_code`, liên kết với Supplier, Production Plan và Production Area, đặt trạng thái `DRAFT` |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B2.1-E1 | Supplier không có Production Plan nào đáp ứng điều kiện sử dụng | Không cho tạo Supply Lot; thông báo cần hoàn tất B0/B1 |
| B2.1-E2 | Production Plan được chọn không thuộc Supplier hoặc vùng sản xuất không `VERIFIED` | Từ chối tạo Supply Lot (B2-VAL01, B2-VAL02, B2-VAL14) |
| B2.1-E3 | Thiếu trường bắt buộc hoặc sai định dạng ở bước khởi tạo | Không tạo Supply Lot; chỉ rõ từng trường lỗi |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B2-01 | Hệ thống cung cấp chức năng quản lý nguồn cung và cho phép Supplier tạo Supply Lot mới | Must |
| FR-B2-02 | Hệ thống chỉ hiển thị để lựa chọn các Production Plan thuộc Supplier, thuộc Production Area `VERIFIED` và đáp ứng điều kiện sử dụng | Must |
| FR-B2-03 | Khi chọn Production Plan, hệ thống tự động điền vùng sản xuất, loại cây trồng, giống, mùa vụ và phương thức sản xuất | Must |
| FR-B2-04 | Supplier khai báo được thông tin nhận diện, số lượng, thời gian cung ứng và mô tả bổ sung theo bảng trên | Must |
| FR-B2-05 | Hệ thống tạo Supply Lot, sinh `lot_code` duy nhất, liên kết với Supplier, Production Plan, Production Area và đặt trạng thái `DRAFT` | Must |
| FR-B2-06 | Supplier tạo được nhiều Supply Lot từ cùng một Production Plan | Must |
| FR-B2-07 | Khi khởi tạo, hệ thống đặt `available_quantity` = `total_quantity` và `reserved_quantity` = 0 | Must |

**Đầu ra:** SupplyLot · Liên kết với Production Plan và Production Area · Thông tin sản phẩm và số lượng · Thời gian thu hoạch và sẵn sàng cung ứng · Trạng thái `DRAFT`.

### 7.2. B2.2 – Khai báo chất lượng và bằng chứng lô hàng

**Mục tiêu:** Thu thập thông tin chất lượng và bằng chứng để Buyer có cơ sở đánh giá mức độ phù hợp của Supply Lot trước khi giao dịch.

**Tác nhân:** Supplier, Farmora System.

**Thông tin cần khai báo**

| Nhóm | Trường thông tin | Bắt buộc |
|---|---|---|
| Thuộc tính chất lượng | Kích thước hoặc trọng lượng trung bình; màu sắc và mức độ trưởng thành; độ đồng đều; tình trạng bề mặt và mức độ nguyên vẹn; chỉ tiêu đặc thù theo loại nông sản | Theo cấu hình loại nông sản |
| Tiêu chuẩn chất lượng | VietGAP, GlobalG.A.P. hoặc tiêu chuẩn khác | Không |
| Đóng gói và bảo quản | Hình thức đóng gói, quy cách đóng gói, điều kiện bảo quản | Có *(giả định – xem A-05)* |
| | Nhiệt độ bảo quản | Không |
| Bằng chứng | Hình ảnh thực tế của nông sản | Có *(giả định – xem A-06)* |
| | Video/hình ảnh quá trình thu hoạch; kết quả kiểm nghiệm; chứng nhận tiêu chuẩn sản xuất; tài liệu khác | Không (bắt buộc chứng nhận nếu đã khai báo tiêu chuẩn – xem A-07) |
| Xác nhận | Cam kết tính chính xác của thông tin chất lượng và bằng chứng | Có |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập Supply Lot đã khởi tạo |
| 2 | System | Hiển thị danh sách thuộc tính chất lượng được cấu hình cho loại nông sản của lô hàng |
| 3 | Supplier | Khai báo giá trị các thuộc tính chất lượng |
| 4 | Supplier | Chọn hoặc khai báo tiêu chuẩn chất lượng mà lô hàng đáp ứng (nếu có) |
| 5 | Supplier | Khai báo hình thức, quy cách đóng gói, điều kiện và nhiệt độ bảo quản |
| 6 | Supplier | Tải lên hình ảnh, video, kết quả kiểm nghiệm, chứng nhận và tài liệu liên quan |
| 7 | Supplier | Xác nhận tính chính xác của thông tin chất lượng và bằng chứng đã cung cấp |
| 8 | System | Lưu thuộc tính chất lượng với `declaration_type` = `SELF_DECLARED`; lưu và liên kết tài liệu với Supply Lot; ghi nhận thời điểm và người xác nhận |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B2.2-E1 | Tài liệu tải lên sai định dạng, vượt dung lượng hoặc không truy cập được | Không lưu tài liệu đó; chỉ rõ tài liệu lỗi |
| B2.2-E2 | Supplier chưa xác nhận tính chính xác | Không ghi nhận hoàn tất B2.2; lô hàng chưa đủ điều kiện công bố |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B2-08 | Hệ thống hiển thị bộ thuộc tính chất lượng theo cấu hình của từng loại nông sản, phân biệt thuộc tính bắt buộc và tùy chọn | Must |
| FR-B2-09 | Farmora quản trị được danh mục thuộc tính chất lượng theo loại nông sản mà không cần thay đổi mã nguồn | Should |
| FR-B2-10 | Supplier chọn được tiêu chuẩn chất lượng từ danh mục hoặc khai báo tiêu chuẩn khác | Must |
| FR-B2-11 | Supplier khai báo được thông tin đóng gói và bảo quản | Must |
| FR-B2-12 | Supplier tải lên được nhiều bằng chứng thuộc nhiều loại và liên kết với Supply Lot | Must |
| FR-B2-13 | Hệ thống bắt buộc Supplier xác nhận tính chính xác thông tin trước khi hoàn tất B2.2 và lưu thời điểm xác nhận | Must |
| FR-B2-14 | Mọi thuộc tính chất lượng mặc định là `SELF_DECLARED`; việc tải tài liệu lên không tự động chuyển thành `DOCUMENT_VERIFIED` | Must |

**Đầu ra:** Thông tin chất lượng tự khai báo · Thông tin đóng gói và bảo quản · SupplyLotEvidence · Tiêu chuẩn chất lượng (nếu có).

**Lưu ý:** Farmora không trực tiếp chứng nhận chất lượng nông sản thay cho cơ quan hoặc tổ chức kiểm định có thẩm quyền. Thông tin chất lượng ở bước này do Supplier tự khai báo và được lưu kèm bằng chứng. Việc kiểm tra thực tế và đối chiếu chất lượng khi giao hàng được thực hiện ở quy trình giao nhận.

### 7.3. B2.3 – Khai báo điều kiện cung ứng

**Mục tiêu:** Thu thập điều kiện thương mại và logistics cơ bản để Buyer đánh giá khả năng đáp ứng của Supply Lot.

**Tác nhân:** Supplier, Farmora System.

**Thông tin cần khai báo**

| Nhóm | Trường thông tin | Bắt buộc |
|---|---|---|
| Giá | Giá chào bán dự kiến | Không |
| | Đơn vị tính giá, loại tiền tệ | Có nếu khai báo giá |
| | Ghi chú cách tính giá | Không |
| Bàn giao | Địa điểm hàng hóa sẵn sàng bàn giao | Có |
| | Phương thức giao hàng: Supplier tự vận chuyển / Buyer tự đến nhận / Hai bên thỏa thuận đơn vị vận chuyển | Có |
| Logistics | Khả năng hỗ trợ vận chuyển, yêu cầu phương tiện, điều kiện bảo quản khi vận chuyển | Không |
| Thương mại bổ sung | Số lượng đặt hàng tối thiểu | Không |
| | Khả năng cung ứng một phần | Có *(giả định – xem A-08)* |
| | Thời hạn hiệu lực của thông tin chào bán | Không |
| | Yêu cầu hoặc điều kiện riêng khác | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Truy cập phần khai báo điều kiện cung ứng của Supply Lot |
| 2 | Supplier | Khai báo thông tin giá (nếu có): giá, đơn vị tính giá, tiền tệ, ghi chú |
| 3 | Supplier | Khai báo địa điểm hàng hóa sẵn sàng bàn giao |
| 4 | Supplier | Chọn phương thức giao hàng |
| 5 | Supplier | Khai báo điều kiện logistics khác (nếu có) |
| 6 | Supplier | Khai báo điều kiện thương mại bổ sung |
| 7 | System | Lưu điều kiện cung ứng vào Supply Lot (SupplyLotTerms) |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B2.3-A1 | Supplier không khai báo giá | Lưu điều kiện cung ứng không kèm giá; lô hàng vẫn có thể công bố, giá được hình thành trong các cơ chế giao dịch B3 |
| B2.3-E1 | Khai báo giá nhưng giá ≤ 0, thiếu đơn vị tính giá hoặc tiền tệ không hợp lệ | Không lưu; chỉ rõ lỗi (B2-VAL12) |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B2-15 | Supplier khai báo được giá chào bán dự kiến (tùy chọn) kèm đơn vị tính giá, loại tiền tệ và ghi chú | Must |
| FR-B2-16 | Supplier khai báo được địa điểm bàn giao và chọn một trong ba phương thức giao hàng | Must |
| FR-B2-17 | Supplier khai báo được điều kiện logistics và điều kiện thương mại bổ sung | Must |
| FR-B2-18 | Hệ thống lưu điều kiện cung ứng thành SupplyLotTerms liên kết với Supply Lot | Must |

**Đầu ra:** Giá chào bán dự kiến (nếu có) · Địa điểm và phương thức bàn giao · Điều kiện vận chuyển và bảo quản · Điều kiện thương mại bổ sung.

### 7.4. B2.4 – Hoàn thiện và công bố Supply Lot

**Mục tiêu:** Hoàn thiện hồ sơ lô hàng và đưa nguồn cung lên Farmora để Buyer tìm kiếm và sử dụng trong các quy trình giao dịch.

**Tác nhân:** Supplier, Farmora System, Buyer.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Hoàn tất khai báo thông tin sản phẩm, số lượng, chất lượng, bằng chứng và điều kiện cung ứng; chọn công bố |
| 2 | System | Kiểm tra tự động tính đầy đủ và hợp lệ theo B2-VAL01 → B2-VAL14 |
| 3 | System | Nếu không đạt: thông báo các trường cần bổ sung hoặc điều chỉnh |
| 4 | Supplier | Cập nhật thông tin theo yêu cầu |
| 5 | Supplier | Khi dữ liệu hợp lệ, xác nhận công bố Supply Lot |
| 6 | System | Cập nhật trạng thái `PUBLISHED`, ghi nhận `published_at`, tạo phiên bản đầu tiên (SupplyLotVersion) |
| 7 | System | Đưa Supply Lot vào danh sách nguồn cung có thể tìm kiếm |
| 8 | Buyer | Tìm kiếm và lọc Supply Lot theo: loại và giống nông sản; khu vực sản xuất; số lượng có thể cung ứng; chất lượng và tiêu chuẩn; PUC của vùng trồng (nếu có và đã xác minh); thời gian sẵn sàng cung ứng; giá chào bán (nếu có) |
| 9 | Supplier | Khi có thay đổi về số lượng, chất lượng hoặc điều kiện cung ứng, cập nhật Supply Lot; hệ thống lưu phiên bản và cập nhật thông tin hiển thị |
| 10 | Buyer, Supplier | Sử dụng Supply Lot đã công bố trong các cơ chế B3: hồ sơ đề xuất (Buyer-led Procurement), phiên đấu giá, lệnh bán (Order Matching) |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B2.4-E1 | Dữ liệu không đạt một hoặc nhiều ràng buộc bắt buộc | Không công bố; giữ trạng thái `DRAFT`; liệt kê lỗi theo từng trường |
| B2.4-A1 | Supplier cập nhật Supply Lot đã công bố, chưa có số lượng bị giữ chỗ | Kiểm tra lại ràng buộc; lưu phiên bản mới kèm lý do thay đổi; cập nhật hiển thị |
| B2.4-A2 | Supplier cập nhật Supply Lot có số lượng đang giữ chỗ hoặc thuộc giao dịch đã xác nhận | Không cho sửa phần số lượng đã giữ chỗ/đang giao dịch (BR-B2-09, BR-B2-11) – xem Q-05 |
| B2.4-A3 | Supply Lot vượt quá `available_until` | Hệ thống chuyển sang `EXPIRED`, gỡ khỏi kết quả tìm kiếm (BR-B2-13) |
| B2.4-A4 | Supplier hủy Supply Lot | Chuyển sang `CANCELLED`, gỡ khỏi kết quả tìm kiếm; không cho hủy khi đang `IN_TRANSACTION` *(giả định – xem A-10)* |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B2-19 | Hệ thống kiểm tra toàn bộ ràng buộc B2-VAL01 → B2-VAL14 khi Supplier chọn công bố và liệt kê lỗi theo từng trường | Must |
| FR-B2-20 | Chỉ khi dữ liệu hợp lệ và Supplier xác nhận, hệ thống mới chuyển Supply Lot sang `PUBLISHED` và ghi `published_at` | Must |
| FR-B2-21 | Supply Lot `PUBLISHED` (và các trạng thái còn số lượng khả dụng) xuất hiện trong tìm kiếm của Buyer | Must |
| FR-B2-22 | Buyer lọc được Supply Lot theo loại/giống, khu vực, số lượng, chất lượng/tiêu chuẩn, PUC, thời gian sẵn sàng, giá | Must |
| FR-B2-23 | Bộ lọc và hiển thị PUC chỉ áp dụng cho PUC đã được xác minh tại B0 | Must |
| FR-B2-24 | Supplier cập nhật được Supply Lot đã công bố; mỗi lần cập nhật hệ thống lưu một SupplyLotVersion gồm snapshot, lý do, người thực hiện và thời điểm | Must |
| FR-B2-25 | Hệ thống không cho phép sửa hoặc giảm số lượng đã giữ chỗ hoặc thuộc giao dịch đã xác nhận | Must |
| FR-B2-26 | Hệ thống tự động chuyển Supply Lot sang `EXPIRED` khi quá thời hạn cung ứng và gỡ khỏi tìm kiếm | Must |
| FR-B2-27 | Supplier hủy được Supply Lot khi không có giao dịch đã xác nhận; Supply Lot `CANCELLED` bị gỡ khỏi tìm kiếm | Should |
| FR-B2-28 | Supply Lot hiển thị cho Buyer phải phân biệt rõ thông tin `SELF_DECLARED` và `DOCUMENT_VERIFIED`, kèm thông báo Farmora không chứng nhận chất lượng | Must |

**Đầu ra:** Supply Lot hoàn chỉnh · Thông tin nguồn cung được công bố · Lịch sử cập nhật Supply Lot · Trạng thái `PUBLISHED`.

### 7.5. Yêu cầu xuyên suốt B2

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B2-29 | Supplier chỉ xem, tạo và chỉnh sửa Supply Lot thuộc quyền quản lý của mình | Must |
| FR-B2-30 | Hệ thống luôn bảo đảm `available_quantity` + `reserved_quantity` + số lượng đã thuộc giao dịch ≤ `total_quantity` | Must |
| FR-B2-31 | Trạng thái Supply Lot được đồng bộ tự động với hoạt động giữ chỗ và phân bổ số lượng từ các cơ chế B3 (Buyer-led Procurement, Supplier-led Auction, Order Matching) | Must |
| FR-B2-32 | Một đơn vị số lượng đã giữ chỗ hoặc phân bổ không được giữ chỗ hoặc phân bổ cho giao dịch khác | Must |
| FR-B2-33 | Supplier khai báo được Supply Lot ở dạng `DRAFT` qua nhiều lần (lưu nháp B2.1 → B2.3) trước khi công bố | Should |
| FR-B2-34 | Hệ thống gửi thông báo cho Supplier khi Supply Lot thay đổi trạng thái do hệ thống (giữ chỗ, giải phóng, hết hạn) | Should |

### 7.6. Ràng buộc kiểm tra của hệ thống

Farmora thực hiện kiểm tra tự động đối với thông tin Supply Lot **trước khi cho phép công bố**. Các ràng buộc B2-VAL01, B2-VAL02, B2-VAL03 và B2-VAL14 được kiểm tra ngay từ bước khởi tạo (B2.1).

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B2-VAL01 | Production Plan hợp lệ | Supply Lot phải liên kết với Production Plan thuộc Supplier và đáp ứng điều kiện sử dụng | B2.1, B2.4 |
| B2-VAL02 | Production Area hợp lệ | Vùng sản xuất liên kết với kế hoạch phải có trạng thái `VERIFIED` | B2.1, B2.4 |
| B2-VAL03 | Thông tin cây trồng | Loại cây trồng và giống cây trồng của Supply Lot phải phù hợp với Production Plan | B2.1, B2.4 |
| B2-VAL04 | Số lượng cung ứng | Tổng số lượng khai báo phải lớn hơn 0 | B2.4 |
| B2-VAL05 | Diện tích và sản lượng | Sản lượng khai báo được đối chiếu với kế hoạch và tổng số lượng đã khai báo từ cùng nguồn sản xuất để phát hiện vượt quá năng lực cung ứng | B2.4 |
| B2-VAL06 | Đơn vị tính | Đơn vị tính số lượng phải thuộc danh mục đơn vị được Farmora hỗ trợ | B2.4 |
| B2-VAL07 | Thời gian cung ứng | Ngày sẵn sàng cung ứng không được sau thời hạn cung ứng | B2.4 |
| B2-VAL08 | Ngày thu hoạch | Ngày thu hoạch thực tế hoặc dự kiến phải phù hợp với thời gian sản xuất đã khai báo trong Production Plan | B2.4 |
| B2-VAL09 | Thuộc tính chất lượng | Các thuộc tính chất lượng bắt buộc theo loại nông sản phải được khai báo | B2.4 |
| B2-VAL10 | Bằng chứng | Các tài liệu bắt buộc theo chính sách của Farmora phải được tải lên và truy cập được | B2.4 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B2-VAL11 | Số lượng đặt tối thiểu | Nếu khai báo, MOQ phải lớn hơn 0 và không vượt quá số lượng cung ứng | B2.4 |
| B2-VAL12 | Thông tin thương mại | Nếu khai báo giá, giá phải lớn hơn 0 và có đơn vị tính, loại tiền tệ hợp lệ | B2.3, B2.4 |
| B2-VAL13 | PUC | Nếu có PUC, mã phải liên kết với Production Area tương ứng và trạng thái xác minh phải được thể hiện rõ ràng | B2.4 |
| B2-VAL14 | Quyền sở hữu dữ liệu | Supplier chỉ được tạo và chỉnh sửa Supply Lot thuộc quyền quản lý của mình | Mọi thao tác |

Nếu dữ liệu không đáp ứng các điều kiện bắt buộc, hệ thống thông báo lỗi tương ứng và yêu cầu Supplier điều chỉnh trước khi công bố.

Các thuộc tính chất lượng và tài liệu chứng minh có thể được đánh dấu là tự khai báo (`SELF_DECLARED`) hoặc đã được kiểm tra tài liệu (`DOCUMENT_VERIFIED`). **Không** được tự động coi một thông tin là chất lượng đã được chứng nhận chỉ vì Supplier đã tải tài liệu lên.

**Diễn giải đề xuất cho các ràng buộc còn mở**

| Ràng buộc | Cách hiểu đề xuất | Trạng thái |
|---|---|---|
| B2-VAL05 | Tổng `total_quantity` của các Supply Lot (trừ `CANCELLED`, `EXPIRED`) từ cùng Production Plan được so với `expected_total_quantity` (quy đổi cùng đơn vị). Vượt ngưỡng → cảnh báo, Supplier phải nhập lý do để tiếp tục | Giả định A-03 · cần xác nhận Q-03 |
| B2-VAL08 | `production_start_date` ≤ ngày thu hoạch ≤ `production_end_date` của Production Plan | Giả định A-04 |
| B2-VAL13 | PUC không do Supplier nhập ở B2 mà được kế thừa từ Production Area; hiển thị kèm trạng thái `puc_verified` | Cần xác nhận Q-04 |

## 8. Dữ liệu nghiệp vụ

### 8.1. SupplyLot

Đại diện cho một lô nông sản cụ thể được Supplier đưa lên Farmora để cung ứng.

| Field | Mô tả | Bắt buộc |
|---|---|---|
| `supply_lot_id` | ID lô hàng | Hệ thống sinh |
| `lot_code` | Mã lô hàng nội bộ Farmora | Hệ thống sinh |
| `supplier_id` | Nhà cung cấp | Hệ thống gán |
| `production_plan_id` | Kế hoạch sản xuất liên quan | Có |
| `production_area_id` | Vùng sản xuất nguồn | Kế thừa từ Production Plan |
| `crop_type_id` | Loại nông sản | Kế thừa từ Production Plan |
| `variety_id` | Giống nông sản | Kế thừa từ Production Plan |
| `lot_name` | Tên lô hàng | Không |
| `description` | Mô tả sản phẩm | Có |
| `harvest_date` | Ngày thu hoạch thực tế | Có nếu không có `expected_harvest_date` |
| `expected_harvest_date` | Ngày thu hoạch dự kiến | Có nếu không có `harvest_date` |
| `available_from` | Ngày sẵn sàng cung ứng | Có |
| `available_until` | Thời hạn cung ứng dự kiến | Có |
| `total_quantity` | Tổng số lượng khai báo | Có |
| `available_quantity` | Số lượng hiện có thể cung ứng | Hệ thống tính |
| `reserved_quantity` | Số lượng đang được giữ chỗ | Hệ thống tính |
| `quantity_unit` | Đơn vị tính | Có |
| `minimum_order_quantity` | Số lượng đặt hàng tối thiểu | Không |
| `status` | Trạng thái lô hàng | Hệ thống gán |
| `created_at` | Thời điểm tạo | Hệ thống gán |
| `updated_at` | Thời điểm cập nhật | Hệ thống gán |
| `published_at` | Thời điểm công bố | Hệ thống gán |

### 8.2. SupplyLotQuality

Lưu các thuộc tính chất lượng do Supplier khai báo cho Supply Lot. Bộ thuộc tính được cấu hình linh hoạt theo từng loại nông sản (ví dụ: tiêu chí của xoài khác lúa hoặc cà phê).

| Field | Mô tả |
|---|---|
| `quality_id` | ID thông tin chất lượng |
| `supply_lot_id` | Lô hàng liên quan |
| `quality_attribute` | Thuộc tính chất lượng |
| `attribute_value` | Giá trị khai báo |
| `unit` | Đơn vị đo (nếu có) |
| `quality_standard_id` | Tiêu chuẩn chất lượng liên quan (nếu có) |
| `declaration_type` | `SELF_DECLARED` / `DOCUMENT_VERIFIED` |
| `created_at` | Thời điểm tạo |
| `updated_at` | Thời điểm cập nhật |

### 8.3. SupplyLotEvidence

Lưu trữ tài liệu và bằng chứng liên quan đến Supply Lot.

| Field | Mô tả |
|---|---|
| `evidence_id` | ID bằng chứng |
| `supply_lot_id` | Lô hàng liên quan |
| `evidence_type` | Loại bằng chứng (hình ảnh nông sản, video thu hoạch, kết quả kiểm nghiệm, chứng nhận tiêu chuẩn, khác) |
| `file_name` | Tên tài liệu |
| `file_url` | Đường dẫn tài liệu |
| `description` | Mô tả bằng chứng |
| `uploaded_by` | Người tải lên |
| `uploaded_at` | Thời điểm tải lên |
| `verification_status` | Trạng thái kiểm tra tài liệu |

### 8.4. SupplyLotTerms

Lưu các điều kiện thương mại và logistics của Supply Lot.

| Field | Mô tả |
|---|---|
| `terms_id` | ID điều kiện cung ứng |
| `supply_lot_id` | Lô hàng liên quan |
| `asking_price` | Giá chào bán dự kiến |
| `currency` | Loại tiền tệ |
| `price_unit` | Đơn vị tính giá |
| `minimum_order_quantity` | Số lượng đặt hàng tối thiểu |
| `delivery_location` | Địa điểm bàn giao |
| `delivery_method` | Phương thức giao hàng |
| `transport_conditions` | Điều kiện vận chuyển |
| `storage_conditions` | Điều kiện bảo quản |
| `terms_description` | Các điều kiện bổ sung |
| `created_at` | Thời điểm tạo |
| `updated_at` | Thời điểm cập nhật |

### 8.5. SupplyLotVersion

Lưu lịch sử các phiên bản Supply Lot khi Supplier cập nhật thông tin.

| Field | Mô tả |
|---|---|
| `version_id` | ID phiên bản |
| `supply_lot_id` | Lô hàng liên quan |
| `version_number` | Số thứ tự phiên bản |
| `snapshot_data` | Dữ liệu lô hàng tại thời điểm lưu (gồm cả Quality, Evidence, Terms) |
| `change_reason` | Lý do cập nhật |
| `updated_by` | Người thực hiện cập nhật |
| `created_at` | Thời điểm tạo phiên bản |

### 8.6. Quan hệ giữa các đối tượng

| Đối tượng | Quan hệ | Nguồn |
|---|---|---|
| **SupplierProfile** | 1 Supplier – n SupplyLot | B0 |
| **ProductionArea** | 1 Production Area – n SupplyLot | B0 |
| **ProductionPlan** | 1 Production Plan – n SupplyLot | B1 |
| **SupplyLotQuality** | 1 SupplyLot – n SupplyLotQuality | B2.2 |
| **SupplyLotEvidence** | 1 SupplyLot – n SupplyLotEvidence | B2.2 |
| **SupplyLotTerms** | 1 SupplyLot – 1 SupplyLotTerms | B2.3 |
| **SupplyLotVersion** | 1 SupplyLot – n SupplyLotVersion | B2.4 |
| **QualityAttribute (danh mục)** | 1 CropType – n QualityAttribute | Danh mục *(đề xuất – xem Q-06)* |
| **QualityStandard (danh mục)** | 1 QualityStandard – n SupplyLotQuality | Danh mục |

Các trường còn thiếu trong cấu trúc dữ liệu so với biểu mẫu (hình thức và quy cách đóng gói, nhiệt độ bảo quản, khả năng cung ứng bổ sung, khả năng cung ứng một phần, thời hạn hiệu lực chào bán, ghi chú cách tính giá, thời điểm xác nhận tính chính xác) – xem Q-07.

## 9. Vòng đời trạng thái

### 9.1. Trạng thái Supply Lot

| Trạng thái | Ý nghĩa | Buyer tìm kiếm được? | Supplier sửa được? |
|---|---|---|---|
| `DRAFT` | Supplier đang khai báo hoặc chỉnh sửa | Không | Có |
| `PUBLISHED` | Đã công bố, Buyer có thể tìm kiếm | **Có** | Có, lưu phiên bản |
| `PARTIALLY_RESERVED` | Một phần số lượng đã được giữ chỗ | **Có** (phần còn lại) | Chỉ phần chưa giữ chỗ – xem Q-05 |
| `FULLY_RESERVED` | Toàn bộ số lượng khả dụng đã được giữ chỗ | Không | Không sửa số lượng |
| `IN_TRANSACTION` | Đang thuộc giao dịch đã xác nhận | Không | Không sửa số lượng |
| `COMPLETED` | Đã hoàn tất giao dịch và bàn giao | Không | Không |
| `CANCELLED` | Supplier hủy | Không | Không |
| `EXPIRED` | Hết thời hạn cung ứng | Không | Gia hạn – xem Q-08 |

Sơ đồ được dựng lại từ tài liệu nguồn. Các chuyển trạng thái `DRAFT → CANCELLED`, `PARTIALLY_RESERVED → EXPIRED` và trạng thái kết thúc là **đề xuất**, cần xác nhận cùng Q-08 và Q-09.

Trạng thái Supply Lot phải đồng bộ với hoạt động giữ chỗ và phân bổ số lượng trong các cơ chế B3 (phiên đấu giá, lệnh bán Order Matching, Award). Không cho phép Supplier chỉnh sửa số lượng đã giữ chỗ hoặc đang thuộc giao dịch đã xác nhận.

### 9.2. Trạng thái bằng chứng và thông tin chất lượng

| Đối tượng | Giá trị | Ý nghĩa |
|---|---|---|
| SupplyLotQuality.`declaration_type` | `SELF_DECLARED` | Supplier tự khai báo (mặc định) |
| | `DOCUMENT_VERIFIED` | Đã được kiểm tra đối chiếu với tài liệu – xem Q-02 về người thực hiện |
| SupplyLotEvidence.`verification_status` | Chưa định nghĩa | Xem Q-02 |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B2-01 | Supplier chỉ được tạo Supply Lot dựa trên Production Plan thuộc quyền quản lý của mình | FR-B2-02, FR-B2-29 |
| BR-B2-02 | Production Plan phải thuộc một Production Area đã được xác minh | FR-B2-02 |
| BR-B2-03 | Một Production Plan có thể tạo ra nhiều Supply Lot | FR-B2-06 |
| BR-B2-04 | Mỗi Supply Lot gắn với một loại nông sản và một giống cây trồng cụ thể | FR-B2-03 |
| BR-B2-05 | Thông tin Supply Lot phải phản ánh nguồn cung thực tế hoặc nguồn cung dự kiến có cơ sở từ kế hoạch sản xuất | FR-B2-04, FR-B2-19 |
| BR-B2-06 | Supplier chịu trách nhiệm về tính chính xác của số lượng, chất lượng và thông tin nguồn gốc đã khai báo | FR-B2-13 |
| BR-B2-07 | Thông tin chất lượng tự khai báo phải được phân biệt với thông tin có tài liệu chứng minh hoặc đã được kiểm tra | FR-B2-14, FR-B2-28 |
| BR-B2-08 | PUC không bắt buộc đối với mọi Supply Lot; chỉ thể hiện khi vùng sản xuất đã được cấp mã số vùng trồng | FR-B2-23 |
| BR-B2-09 | Supplier được cập nhật thông tin Supply Lot khi chưa có số lượng bị giữ chỗ hoặc đang thuộc giao dịch đã xác nhận | FR-B2-24, FR-B2-25 |
| BR-B2-10 | Mọi thay đổi đối với Supply Lot đã công bố phải được lưu trong lịch sử phiên bản | FR-B2-24 |
| BR-B2-11 | Số lượng đã được giữ chỗ hoặc phân bổ cho giao dịch không được sử dụng lại cho giao dịch khác | FR-B2-30, FR-B2-32 |

| ID | Quy tắc | Yêu cầu liên quan |
|---|---|---|
| BR-B2-12 | Buyer chỉ được tìm kiếm và sử dụng Supply Lot đang ở trạng thái cho phép giao dịch | FR-B2-21 |
| BR-B2-13 | Supply Lot hết thời hạn cung ứng phải chuyển sang `EXPIRED` hoặc được Supplier cập nhật thời hạn mới trước khi tiếp tục giao dịch | FR-B2-26 |
| BR-B2-14 | Việc công bố Supply Lot không đồng nghĩa với việc Farmora đã xác nhận chất lượng thực tế của nông sản | FR-B2-28 |

Mã quy tắc `BR-B2-xx` tương ứng 1–1 với mã `B2-BRxx` trong tài liệu nguồn, đổi lại để thống nhất quy ước với B0 và B1.

### 10.2. Điều kiện hoàn tất B2

B2 hoàn tất đối với một Supply Lot khi **đồng thời** đáp ứng:

1. Supply Lot đã được tạo và liên kết với Production Plan hợp lệ.
2. Đã khai báo đầy đủ thông tin nông sản và nguồn gốc sản xuất.
3. Đã khai báo số lượng và thời gian sẵn sàng cung ứng.
4. Đã cung cấp các thuộc tính chất lượng cần thiết và bằng chứng theo yêu cầu.
5. Đã khai báo điều kiện thương mại và logistics cần thiết.
6. Supply Lot vượt qua các ràng buộc kiểm tra tự động của Farmora.
7. Supply Lot được công bố thành công với trạng thái `PUBLISHED`.

Sau khi hoàn tất B2, Supply Lot trở thành nguồn cung có thể được Buyer tìm kiếm và sử dụng trong các cơ chế giao dịch của B3.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B2-01 | Phân quyền | Supplier chỉ thao tác trên Supply Lot của mình; Buyer chỉ xem Supply Lot ở trạng thái cho phép giao dịch |
| NFR-B2-02 | Toàn vẹn dữ liệu | Cập nhật số lượng giữ chỗ phải an toàn khi có nhiều giao dịch đồng thời, không để xảy ra giữ chỗ vượt `available_quantity` |
| NFR-B2-03 | Toàn vẹn dữ liệu | `lot_code` là duy nhất trên toàn hệ thống |
| NFR-B2-04 | Kiểm toán | SupplyLotVersion và bằng chứng đã gắn với phiên bản không được sửa hoặc xóa |
| NFR-B2-05 | Khả dụng | Biểu mẫu khai báo và tải ảnh/video dùng được trên thiết bị di động, hỗ trợ chụp ảnh trực tiếp |
| NFR-B2-06 | Khả dụng | Hỗ trợ lưu nháp để Supplier khai báo qua nhiều lần mà không mất dữ liệu |
| NFR-B2-07 | Hiệu năng | Kết quả tìm kiếm và lọc Supply Lot của Buyer phản hồi nhanh, kể cả khi có nhiều bộ lọc kết hợp *(ngưỡng cụ thể – xem Q-10)* |
| NFR-B2-08 | Lưu trữ | Bằng chứng được lưu trữ đủ lâu để phục vụ đối chiếu giao nhận và xử lý tranh chấp |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B2.1 – Khởi tạo và khai báo lô hàng

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-01 | FR-B2-01, FR-B2-02 | **Given** Supplier có Production Plan P1 hợp lệ và P2 thuộc vùng `PENDING_VERIFICATION` · **When** chọn tạo Supply Lot mới · **Then** chỉ P1 hiển thị để lựa chọn |
| AC-B2-02 | FR-B2-02, FR-B2-29 | **Given** Production Plan thuộc Supplier khác · **When** Supplier gửi yêu cầu tạo Supply Lot với plan đó · **Then** hệ thống từ chối |
| AC-B2-03 | FR-B2-03 | **Given** Supplier chọn một Production Plan · **When** plan được chọn · **Then** vùng sản xuất, loại cây, giống, mùa vụ, phương thức sản xuất được điền đúng theo plan |
| AC-B2-04 | FR-B2-05, FR-B2-07 | **Given** dữ liệu khởi tạo hợp lệ · **When** lưu · **Then** Supply Lot được tạo, có `lot_code` duy nhất, trạng thái `DRAFT`, `available_quantity` = `total_quantity`, `reserved_quantity` = 0 |
| AC-B2-05 | FR-B2-06 | **Given** Production Plan đã có một Supply Lot · **When** tạo thêm Supply Lot từ plan đó · **Then** Supply Lot mới được tạo với `lot_code` khác |
| AC-B2-06 | FR-B2-01 | **Given** Supplier không có Production Plan nào hợp lệ · **When** chọn tạo Supply Lot · **Then** hệ thống chặn và thông báo cần hoàn tất B0/B1 |

### 12.2. B2.2 – Khai báo chất lượng và bằng chứng

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-07 | FR-B2-08 | **Given** hai Supply Lot loại "Xoài" và "Cà phê" · **When** mở khai báo chất lượng · **Then** mỗi lô hiển thị đúng bộ thuộc tính đã cấu hình cho loại nông sản đó |
| AC-B2-08 | FR-B2-09 | **Given** quản trị viên thêm thuộc tính bắt buộc mới cho "Xoài" · **When** Supplier mở khai báo chất lượng lô xoài · **Then** thuộc tính mới xuất hiện và được đánh dấu bắt buộc |
| AC-B2-09 | FR-B2-12 | **Given** Supplier tải lên ảnh, video và kết quả kiểm nghiệm hợp lệ · **When** lưu · **Then** tất cả được lưu thành SupplyLotEvidence liên kết với Supply Lot |
| AC-B2-10 | FR-B2-13 | **Given** Supplier đã khai báo chất lượng · **When** chưa tick xác nhận tính chính xác · **Then** B2.2 chưa được ghi nhận hoàn tất và lô không công bố được |
| AC-B2-11 | FR-B2-14 | **Given** Supplier tải lên giấy chứng nhận VietGAP · **When** lưu · **Then** thuộc tính chất lượng liên quan vẫn là `SELF_DECLARED` |

### 12.3. B2.3 – Khai báo điều kiện cung ứng

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-12 | FR-B2-15 | **Given** Supplier không nhập giá · **When** lưu điều kiện cung ứng · **Then** lưu thành công và lô vẫn có thể công bố |
| AC-B2-13 | FR-B2-15 | **Given** Supplier nhập giá 0 hoặc nhập giá mà không chọn đơn vị tính giá/tiền tệ · **When** lưu · **Then** hệ thống báo lỗi (B2-VAL12) |
| AC-B2-14 | FR-B2-16 | **Given** biểu mẫu điều kiện cung ứng · **When** Supplier chọn phương thức giao hàng · **Then** chỉ có ba lựa chọn: Supplier tự vận chuyển, Buyer tự đến nhận, hai bên thỏa thuận đơn vị vận chuyển |
| AC-B2-15 | FR-B2-18 | **Given** dữ liệu hợp lệ · **When** lưu · **Then** SupplyLotTerms được tạo và liên kết với Supply Lot |

### 12.4. B2.4 – Hoàn thiện và công bố

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-16 | FR-B2-19 | **Given** Supply Lot thiếu thuộc tính chất lượng bắt buộc · **When** Supplier chọn công bố · **Then** hệ thống không công bố, giữ `DRAFT` và chỉ rõ thuộc tính còn thiếu |
| AC-B2-17 | FR-B2-19 | **Given** `available_from` sau `available_until` · **When** công bố · **Then** hệ thống báo lỗi thời gian cung ứng (B2-VAL07) |
| AC-B2-18 | FR-B2-19 | **Given** MOQ lớn hơn tổng số lượng cung ứng · **When** công bố · **Then** hệ thống báo lỗi (B2-VAL11) |
| AC-B2-19 | FR-B2-19 | **Given** ngày thu hoạch nằm ngoài thời gian sản xuất của Production Plan · **When** công bố · **Then** hệ thống báo lỗi (B2-VAL08) |
| AC-B2-20 | FR-B2-19 | **Given** Production Plan dự kiến 10 tấn và các Supply Lot khác từ plan đã khai báo 9 tấn · **When** công bố lô mới 3 tấn · **Then** hệ thống phát hiện vượt năng lực cung ứng và xử lý theo quy tắc đã thống nhất tại Q-03 |
| AC-B2-21 | FR-B2-20 | **Given** dữ liệu hợp lệ · **When** Supplier xác nhận công bố · **Then** trạng thái `PUBLISHED`, `published_at` được ghi, SupplyLotVersion số 1 được tạo |
| AC-B2-22 | FR-B2-21 | **Given** một lô `PUBLISHED` và một lô `DRAFT` · **When** Buyer tìm kiếm · **Then** chỉ lô `PUBLISHED` xuất hiện |
| AC-B2-23 | FR-B2-22 | **Given** nhiều Supply Lot đã công bố · **When** Buyer lọc kết hợp loại nông sản, khu vực và thời gian sẵn sàng · **Then** kết quả chỉ gồm các lô thỏa tất cả điều kiện lọc |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-24 | FR-B2-23 | **Given** vùng có PUC chưa được xác minh tại B0 · **When** Buyer lọc theo PUC · **Then** lô từ vùng đó không được coi là có PUC đã xác minh |
| AC-B2-25 | FR-B2-24 | **Given** lô `PUBLISHED` chưa có giữ chỗ · **When** Supplier sửa điều kiện cung ứng · **Then** SupplyLotVersion mới được tạo gồm snapshot, lý do, người thực hiện, thời điểm; Buyer thấy thông tin mới |
| AC-B2-26 | FR-B2-25 | **Given** lô có 2 tấn đang giữ chỗ trên tổng 5 tấn · **When** Supplier giảm `total_quantity` xuống 1 tấn · **Then** hệ thống từ chối |
| AC-B2-27 | FR-B2-26 | **Given** lô `PUBLISHED` có `available_until` là hôm qua · **When** hệ thống chạy kiểm tra hết hạn · **Then** lô chuyển `EXPIRED` và không còn trong tìm kiếm |
| AC-B2-28 | FR-B2-27 | **Given** lô `IN_TRANSACTION` · **When** Supplier chọn hủy · **Then** hệ thống chặn thao tác |
| AC-B2-29 | FR-B2-28 | **Given** lô có thuộc tính `SELF_DECLARED` · **When** Buyer xem chi tiết · **Then** thuộc tính được gắn nhãn "tự khai báo" và có thông báo Farmora không chứng nhận chất lượng |

### 12.5. Yêu cầu xuyên suốt

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B2-30 | FR-B2-30, FR-B2-32 | **Given** lô còn 3 tấn khả dụng · **When** hai giao dịch đồng thời cùng giữ chỗ 2 tấn · **Then** chỉ một giao dịch giữ chỗ thành công, giao dịch còn lại bị từ chối |
| AC-B2-31 | FR-B2-31 | **Given** lô `PUBLISHED` 5 tấn · **When** giữ chỗ 2 tấn · **Then** trạng thái `PARTIALLY_RESERVED`, `available_quantity` = 3, `reserved_quantity` = 2 |
| AC-B2-32 | FR-B2-31 | **Given** lô `PARTIALLY_RESERVED` · **When** giữ chỗ toàn bộ phần còn lại · **Then** trạng thái `FULLY_RESERVED` và lô không còn trong tìm kiếm |
| AC-B2-33 | FR-B2-31 | **Given** lô `PARTIALLY_RESERVED` · **When** toàn bộ giữ chỗ được giải phóng · **Then** trạng thái về `PUBLISHED` và số lượng khả dụng được khôi phục |
| AC-B2-34 | FR-B2-33 | **Given** Supplier đã khai báo xong B2.1 · **When** thoát và quay lại sau · **Then** dữ liệu `DRAFT` được giữ nguyên để tiếp tục B2.2 |
| AC-B2-35 | FR-B2-34 | **Given** lô chuyển trạng thái do giữ chỗ hoặc hết hạn · **When** thay đổi được lưu · **Then** Supplier nhận thông báo kèm trạng thái mới |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Supplier phải có danh tính `VERIFIED` để tạo và công bố Supply Lot (theo BR-B0-02, FR-B0-30) |
| A-02 | Loại và giống nông sản của Supply Lot mặc định kế thừa từ Production Plan, Supplier không được đổi sang loại/giống khác (B2-VAL03) |
| A-03 | B2-VAL05 so sánh tổng `total_quantity` các Supply Lot còn hiệu lực từ cùng Production Plan với `expected_total_quantity`; vượt ngưỡng thì cảnh báo và yêu cầu lý do, không chặn cứng |
| A-04 | B2-VAL08: ngày thu hoạch nằm trong khoảng `production_start_date` – `production_end_date` của Production Plan |
| A-05 | Hình thức đóng gói, quy cách đóng gói và điều kiện bảo quản là bắt buộc để Buyer đánh giá |
| A-06 | Chính sách bằng chứng tối thiểu của Farmora là ít nhất một hình ảnh thực tế của nông sản |
| A-07 | Nếu Supplier khai báo tiêu chuẩn chất lượng (VietGAP, GlobalG.A.P.…), bắt buộc tải tài liệu chứng nhận tương ứng |
| A-08 | "Khả năng cung ứng một phần" là lựa chọn Có/Không, mặc định Có |
| A-09 | Ở B2.1, hệ thống chỉ kiểm tra B2-VAL01, 02, 03, 14 và định dạng cơ bản; toàn bộ ràng buộc được kiểm tra khi công bố |
| A-10 | Supplier không được hủy Supply Lot khi đang `IN_TRANSACTION`; hủy lô `PARTIALLY_RESERVED`/`FULLY_RESERVED` cần giải phóng giữ chỗ trước |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | Farmora không chứng nhận chất lượng nông sản; thông tin chất lượng là tự khai báo kèm bằng chứng (BR-B2-14) |
| C-02 | B2 phụ thuộc B0 và B1: chỉ Production Plan thuộc Production Area `VERIFIED` mới được dùng |
| C-03 | Trạng thái và số lượng Supply Lot phụ thuộc vào sự kiện từ các cơ chế giao dịch B3; hợp đồng tích hợp sẽ được đặc tả ở các BRD tương ứng |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | "Production Plan đáp ứng điều kiện sử dụng" là gì? BRD B1 hiện chỉ định nghĩa trạng thái `DRAFT` – Production Plan `DRAFT` có được dùng để tạo Supply Lot không? | B2-VAL01, FR-B2-02, Q-05 của B1 |
| Q-02 | Ai chuyển thông tin chất lượng sang `DOCUMENT_VERIFIED` và cập nhật `verification_status` của bằng chứng (Coordinator, đối tác kiểm định)? Tập giá trị của `verification_status`? B2 hiện không có tác nhân Coordinator | Mục 9.2, BR-B2-07 |
| Q-03 | B2-VAL05 vượt năng lực cung ứng: chặn cứng hay cảnh báo? Ngưỡng dung sai bao nhiêu % so với sản lượng dự kiến? Quy đổi đơn vị thế nào khi Supply Lot và Production Plan khác đơn vị? | B2-VAL05, AC-B2-20 |
| Q-04 | PUC ở B2 do Supplier nhập hay kế thừa từ Production Area? (B0 đã gắn PUC với vùng) | B2-VAL13, BR-B2-08 |
| Q-05 | Với lô `PARTIALLY_RESERVED`, Supplier có được sửa phần chưa giữ chỗ (tăng/giảm số lượng còn lại, sửa giá) không? BR-B2-09 và bước 9 của B2.4 chưa thống nhất | BR-B2-09, FR-B2-25 |
| Q-06 | Danh mục thuộc tính chất lượng theo loại nông sản lưu ở đâu (đối tượng QualityAttribute), ai quản trị? | FR-B2-08, FR-B2-09 |
| Q-07 | Bổ sung field cho các thông tin trên biểu mẫu chưa có trong cấu trúc dữ liệu: hình thức/quy cách đóng gói, nhiệt độ bảo quản, khả năng cung ứng bổ sung, khả năng cung ứng một phần, thời hạn hiệu lực chào bán, ghi chú cách tính giá, thời điểm xác nhận chính xác | Mục 8 |

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-08 | Lô `EXPIRED` có được gia hạn để quay lại `PUBLISHED` không? (BR-B2-13 cho phép "cập nhật thời hạn mới") | Mục 9.1, FR-B2-26 |
| Q-09 | Chuyển trạng thái khi lô `PARTIALLY_RESERVED` hết hạn: phần giữ chỗ xử lý thế nào? Lô `FULLY_RESERVED` khi giải phóng toàn bộ về `PUBLISHED` trực tiếp hay qua `PARTIALLY_RESERVED`? | Mục 9.1 |
| Q-10 | `minimum_order_quantity` có ở cả SupplyLot và SupplyLotTerms – giữ ở đâu là nguồn duy nhất? | Mục 8.1, 8.4 |
| Q-11 | Định dạng, dung lượng tối đa của ảnh/video/tài liệu tải lên? Ngưỡng hiệu năng tìm kiếm? | FR-B2-12, NFR-B2-07 |
| Q-12 | Thay đổi nào trên lô đã công bố cần thông báo cho Buyer đang quan tâm hoặc đang thương lượng? | FR-B2-24 |
| Q-13 | Khi Supplier đổi `harvest_date` từ dự kiến sang thực tế, có bắt buộc cập nhật lại bằng chứng không? | B2-VAL08, B2-VAL10 |
