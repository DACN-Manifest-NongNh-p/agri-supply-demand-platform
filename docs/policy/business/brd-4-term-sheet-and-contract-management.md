---
# Generated from farmora_docs/analysis/4. analysis_term_sheet_and_contract_management.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-4-term-sheet-and-contract-management
title: "Quy trình B4. Quản lý điều khoản giao dịch và hợp đồng"
audience: [coordinator, admin]
lang: vi
version: "1.1"
effective_date: 2026-11-20
status: "Draft – chờ review"
---

# Quy trình B4. Quản lý điều khoản giao dịch và hợp đồng

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B4 – Quản lý điều khoản giao dịch và hợp đồng (Term Sheet & Contract Management)** trên nền tảng Farmora. Đây là cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Cách Farmora tiếp nhận bản ghi **Transaction** đã được hai bên xác nhận từ phân hệ B3 và tự động khởi tạo **Term Sheet**.
- Quy trình Supplier bổ sung các điều khoản thương mại còn thiếu và Buyer xem xét, yêu cầu chỉnh sửa hoặc xác nhận Term Sheet qua cơ chế quản lý phiên bản.
- Quy trình tự động tạo **Contract Draft** từ phiên bản Term Sheet đã được xác nhận, hỗ trợ hai bên xem xét và **cùng xác nhận trên hệ thống để xác lập hợp đồng đã được ký kết** (`ACTIVE`), cũng như quản lý phụ lục sửa đổi.
- Các ràng buộc kiểm tra tự động, vòng đời trạng thái và tiêu chí nghiệm thu của phân hệ.

### 1.2. Bối cảnh

Sau khi một giao dịch được xác nhận thành công thông qua một trong ba cơ chế giao dịch của phân hệ B3:

- **B3.1 – Buyer-led Procurement:** Buyer khởi tạo nhu cầu thu mua (`Demand`), Supplier gửi hồ sơ đề xuất cung ứng (`SupplierProposal`), Buyer lựa chọn hồ sơ (`AwardAllocation`) và hai bên xác nhận.
- **B3.2 – Supplier-led Auction:** Supplier tổ chức phiên đấu giá từ một `SupplyLot`, Buyer đặt giá (`Bid`), Supplier lựa chọn và phân bổ kết quả (`AuctionAllocation`), Buyer xác nhận.
- **B3.3 – Agricultural Order Matching:** Buyer tạo `BuyOrder`, Supplier tạo `SellOrder`, Matching Engine tự động ghép các lệnh tương thích theo phiên (`MatchResult`) và cả hai bên xác nhận.

Mỗi cơ chế có quy trình hình thành giá và xác nhận kết quả riêng, nhưng đều được Farmora chuẩn hóa đầu ra thành một bản ghi **Transaction** thống nhất.

Tuy nhiên, tại thời điểm kết thúc B3, dữ liệu trong `Transaction` mới chỉ bao gồm các điều khoản cốt lõi (chủ thể, lô hàng, số lượng, đơn giá, thời gian và địa điểm giao nhận cơ bản). Để chuyển sang giai đoạn thực hiện giao dịch, giao nhận và đối soát ngoài thực tế, hai bên cần hoàn thiện đầy đủ các điều khoản thương mại và vận hành chi tiết (quy cách đóng gói, điều kiện bảo quản, vận chuyển, quy trình kiểm tra, tiêu chí nghiệm thu, điều kiện từ chối hàng hóa, lịch trình và phương thức thanh toán) rồi ràng buộc bằng một hợp đồng chính thức.

**B4 – Term Sheet & Contract Management** đóng vai trò cầu nối giữa quá trình hình thành giao dịch (B3) và quá trình thực hiện giao dịch (B5 trở đi), cụ thể:

1. Tự động khởi tạo **Term Sheet** từ dữ liệu `Transaction` đã được xác nhận.
2. Cho phép **Supplier** bổ sung các điều khoản thương mại còn thiếu.
3. Cho phép **Buyer** xem xét, xác nhận hoặc yêu cầu chỉnh sửa Term Sheet.
4. Tự động tạo **Contract Draft** dựa trên đúng phiên bản Term Sheet đã được Buyer xác nhận.
5. Hỗ trợ hai bên xem xét và **xác nhận hợp đồng**; ngay khi cả Buyer và Supplier đều xác nhận trên hệ thống, hợp đồng được coi là đã ký kết, chuyển sang trạng thái `ACTIVE` và được lưu trữ.

### 1.3. Nguyên tắc

| Nguyên tắc | Nội dung |
|---|---|
| Hội tụ qua Transaction | B4 không phụ thuộc vào thuật toán hay cách thức hình thành giao dịch ở B3.1, B3.2 hay B3.3; mọi cơ chế đều đi qua thực thể trung gian `Transaction` |
| Bảo toàn điều khoản cốt lõi | B4 **không** thực hiện lại quá trình thương lượng giá, thay đổi số lượng hay lựa chọn lại đối tác/Supply Lot. Các dữ liệu cốt lõi đã thống nhất ở B3 được lưu dưới dạng **snapshot chỉ đọc** |
| Phân tách quyền chỉnh sửa | Dữ liệu trên Term Sheet được chia thành hai vùng rõ ràng: *Transaction Data* (chỉ đọc) và *Additional Commercial Terms* (do Supplier bổ sung/chỉnh sửa; Buyer chỉ xem xét, xác nhận hoặc yêu cầu chỉnh sửa kèm lý do) |
| Truy vết phiên bản bất biến | Mỗi lần Supplier gửi lại Term Sheet sau yêu cầu chỉnh sửa sẽ tạo một phiên bản mới (`TermSheetVersion`); Contract bắt buộc tham chiếu chính xác đến phiên bản đã được Buyer xác nhận |
| Xác nhận hai chiều để xác lập hợp đồng | Không thực hiện bước ký tay rồi tải tệp lên; khi cả Buyer và Supplier đều bấm xác nhận hợp đồng trên hệ thống, hợp đồng được xem là đã ký kết và chuyển sang `ACTIVE`. Hợp đồng đã `ACTIVE` không được sửa trực tiếp mà phải thông qua phụ lục (`ContractAmendment`) |

| Nguyên tắc | Nội dung |
|---|---|
| Không thay thế pháp lý và thanh toán | Farmora hỗ trợ chuẩn hóa biểu mẫu, lưu trữ hợp đồng và ghi nhận xác nhận của hai bên; không thẩm định pháp lý, không tích hợp nhà cung cấp chữ ký số bên thứ ba và không trực tiếp xử lý dòng tiền thanh toán |

## 2. Mục tiêu nghiệp vụ

| ID | Mục tiêu | Chỉ dấu thành công |
|---|---|---|
| BO-B4-01 | Chuẩn hóa một luồng hoàn thiện điều khoản và hợp đồng duy nhất cho mọi cơ chế giao dịch | 100% `Transaction` từ B3.1, B3.2 và B3.3 đều khởi tạo được Term Sheet theo cùng một cấu trúc dữ liệu |
| BO-B4-02 | Bảo đảm tính toàn vẹn giữa kết quả giao dịch và hợp đồng | 100% Term Sheet và Contract giữ nguyên số lượng, đơn giá, tổng giá trị, Supply Lot, Buyer và Supplier như trong `Transaction` tại thời điểm xác nhận |
| BO-B4-03 | Làm rõ các điều kiện vận hành trước khi giao hàng | 100% Term Sheet `CONFIRMED` có đầy đủ các nhóm điều khoản bắt buộc về đóng gói, bảo quản, vận chuyển, kiểm tra, nghiệm thu, từ chối và thanh toán |
| BO-B4-04 | Minh bạch hóa lịch sử trao đổi điều khoản và xác nhận hợp đồng | 100% phiên bản gửi duyệt (`TermSheetVersion`), lượt đánh giá của Buyer (`TermSheetReview`) và xác nhận hợp đồng của hai bên (`ContractSigning`) được lưu vết bất biến kèm người thực hiện và thời điểm |
| BO-B4-05 | Cung cấp cơ sở dữ liệu chuẩn cho thực hiện giao dịch, nghiệm thu và đối soát | 100% giao dịch chuyển sang bước Fulfillment đều có `Contract` ở trạng thái `ACTIVE` đã được cả Buyer và Supplier xác nhận |

## 3. Phạm vi

### 3.1. Trong phạm vi

| Mã | Tiểu quy trình | Mô tả |
|---|---|---|
| B4.1 | Khởi tạo bản nháp Term Sheet (Term Sheet Draft Generation) | Hệ thống tiếp nhận `Transaction` đã xác nhận, chụp snapshot dữ liệu giao dịch cốt lõi và thông tin liên quan, tạo `TermSheet` ở trạng thái `PENDING_SUPPLIER_INPUT` |
| B4.2 | Hoàn thiện Term Sheet (Term Sheet Completion) | Supplier kiểm tra dữ liệu giao dịch đã điền sẵn, bổ sung các điều khoản thương mại và vận hành còn thiếu, lưu nháp hoặc gửi bản hoàn chỉnh cho Buyer (`PENDING_BUYER_REVIEW`) |
| B4.3 | Xem xét và xác nhận Term Sheet (Term Sheet Review & Confirmation) | Buyer xem xét phiên bản Term Sheet mới nhất, quyết định xác nhận (`CONFIRMED`) hoặc yêu cầu chỉnh sửa kèm lý do (`REVISION_REQUESTED`); quản lý vòng đời các phiên bản `TermSheetVersion` |
| B4.4 | Khởi tạo và xác nhận hợp đồng (Contract Generation & Confirmation) | Hệ thống tự động tạo `Contract Draft` từ phiên bản Term Sheet đã xác nhận; cả hai bên xem xét và xác nhận trên hệ thống để xác lập hợp đồng đã được ký kết (`ACTIVE`); ghi nhận phụ lục sửa đổi (`ContractAmendment`) ở mức cơ bản |

### 3.2. Phạm vi MVP

| Nhóm chức năng | Phạm vi triển khai trong MVP |
|---|---|
| Transaction Integration | Tiếp nhận `Transaction` từ cả ba cơ chế B3.1, B3.2 và B3.3 |
| Term Sheet Generation | Tự động tạo Term Sheet kèm `transaction_snapshot` bất biến |
| Term Sheet Completion | Supplier bổ sung 8 nhóm điều khoản thương mại còn thiếu và gửi duyệt |
| Term Sheet Review & Versioning | Buyer xác nhận hoặc yêu cầu chỉnh sửa; lưu lịch sử mọi `TermSheetVersion` và `TermSheetReview` |
| Contract Generation | Tự động sinh `Contract Draft` và tệp hợp đồng từ `TermSheetVersion` đã được Buyer xác nhận |
| Contract Confirmation | Hai bên xem xét hợp đồng và xác nhận trực tiếp trên nền tảng; khi cả hai bên xác nhận thì hợp đồng được xác lập là đã ký kết (`ACTIVE`) |
| Contract Tracking & Amendment | Theo dõi trạng thái hợp đồng (`PENDING_REVIEW` → `ACTIVE` → `EXPIRED`/`TERMINATED`/`CANCELLED`) và lưu trữ hồ sơ phụ lục hợp đồng cơ bản |

### 3.3. Ngoài phạm vi

- Thương lượng lại hoặc thay đổi đơn giá, số lượng giao dịch, đối tác hoặc `SupplyLot` đã được xác nhận tại B3.
- Quy trình tải hợp đồng xuống ký tay bên ngoài rồi tải tệp đã ký lên lại, hoặc tích hợp với nhà cung cấp dịch vụ chữ ký số (e-Signature / CA provider).
- Tự động thẩm định pháp lý hoặc bảo đảm tính hợp pháp của các điều khoản do người dùng tự soạn thảo.
- Ứng dụng AI phân tích rủi ro hoặc tự động đề xuất điều khoản hợp đồng.
- Xử lý thanh toán trực tuyến, giữ tiền ký quỹ (escrow) hoặc giải ngân.
- Tự động giải quyết tranh chấp hợp đồng và quy trình đàm phán phụ lục hợp đồng nhiều vòng nâng cao.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Loại | Vai trò và trách nhiệm trong B4 |
|---|---|---|
| **Farmora System** | Hệ thống | Tiếp nhận sự kiện `Transaction` được xác nhận; chụp snapshot và tự động khởi tạo Term Sheet (bảo đảm idempotent); kiểm tra tính đầy đủ và hợp lệ của dữ liệu; quản lý phiên bản Term Sheet; tự động sinh Contract Draft từ phiên bản đã xác nhận; ghi nhận xác nhận hợp đồng của hai bên và đồng bộ trạng thái hợp đồng, trạng thái Transaction |
| **Supplier** (Nhà cung cấp) | Người dùng | Kiểm tra dữ liệu giao dịch trên Term Sheet; bổ sung và chỉnh sửa các điều khoản thương mại còn thiếu (*Additional Commercial Terms*); cập nhật lại Term Sheet khi Buyer yêu cầu chỉnh sửa; xem xét Contract Draft và xác nhận hợp đồng trên hệ thống |
| **Buyer** (Người mua) | Người dùng | Xem xét toàn bộ nội dung Term Sheet do Supplier gửi; xác nhận Term Sheet hoặc gửi yêu cầu chỉnh sửa kèm lý do (không trực tiếp sửa nội dung); xem xét Contract Draft và xác nhận hợp đồng trên hệ thống |
| **Coordinator** (Điều phối viên) | Người dùng nội bộ | Hỗ trợ xử lý các trường hợp ngoại lệ, sai lệch dữ liệu nguồn hoặc tranh chấp phát sinh trong quá trình hoàn thiện Term Sheet và xác nhận hợp đồng; **không** tham gia phê duyệt Term Sheet hay hợp đồng thông thường |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| Transaction | Bản ghi giao dịch chính thức được tạo tại phân hệ B3 sau khi cả Buyer và Supplier xác nhận kết quả từ B3.1 (`AwardAllocation`), B3.2 (`AuctionAllocation`) hoặc B3.3 (`MatchResult`) |
| Term Sheet | Bản điều khoản thương mại tổng hợp của một giao dịch, gồm dữ liệu giao dịch cốt lõi đã khóa và các điều khoản thương mại – vận hành bổ sung, làm cơ sở trực tiếp để lập hợp đồng |
| `term_sheet_code` | Mã định danh nội bộ duy nhất do Farmora sinh cho mỗi Term Sheet |
| Transaction Data (`transaction_snapshot`) | Ảnh chụp (snapshot) dữ liệu giao dịch cốt lõi và thông tin pháp lý, nguồn gốc, chất lượng tại thời điểm xác nhận giao dịch; chỉ đọc trên Term Sheet |
| Additional Commercial Terms (`additional_terms`) | Nhóm các điều khoản thương mại và vận hành do Supplier bổ sung trên Term Sheet (đóng gói, bảo quản, vận chuyển, kiểm tra, nghiệm thu, từ chối, thanh toán, điều khoản khác) |
| TermSheetVersion | Một phiên bản lịch sử của Term Sheet được tạo mỗi khi Supplier gửi Term Sheet cho Buyer xem xét |
| TermSheetReview | Bản ghi kết quả một lượt Buyer xem xét một `TermSheetVersion` cụ thể (`CONFIRMED` hoặc `REVISION_REQUESTED`) |
| Contract (Contract Draft) | Hợp đồng thương mại được hệ thống tạo từ một `TermSheetVersion` đã ở trạng thái `CONFIRMED` |
| `contract_code` | Mã định danh nội bộ duy nhất do Farmora sinh cho mỗi Contract |

| Thuật ngữ | Định nghĩa |
|---|---|
| ContractSigning | Bản ghi ghi nhận sự xác nhận đồng ý giao kết hợp đồng của từng bên (`BUYER` hoặc `SUPPLIER`) trên hệ thống; khi cả hai bên xác nhận (`SIGNED`), hợp đồng được coi là đã được ký kết |
| ContractAmendment | Phụ lục hoặc thỏa thuận sửa đổi hợp đồng được lập sau khi hợp đồng chính đã chuyển sang trạng thái `ACTIVE` |
| Idempotent | Tính chất bảo đảm việc xử lý lặp lại cùng một sự kiện `Transaction` chỉ tạo ra đúng một Term Sheet hoặc Contract đang hoạt động |

## 6. Tổng quan quy trình

### 6.1. Luồng tổng thể

Ba cơ chế giao dịch của B3 cùng hội tụ về một quy trình quản lý Term Sheet và Contract thống nhất tại B4 trước khi chuyển sang bước thực hiện giao dịch.

### 6.2. Liên kết trong chuỗi quy trình end-to-end của Farmora

| Quy trình | Mối liên hệ dữ liệu với B4 |
|---|---|
| **B0 / B0-Buyer** | Cung cấp hồ sơ pháp lý và liên hệ đã xác minh của `SupplierProfile`, `ProductionArea` (kèm PUC) và `BuyerProfile` để đưa vào `transaction_snapshot` và thông tin các bên trong hợp đồng |
| **B1 – Production Planning** | Cung cấp thông tin kế hoạch sản xuất (`ProductionPlan`) gắn với `SupplyLot` phục vụ truy xuất nguồn gốc |
| **B2 – Supply Lot Creation** | Cung cấp thông tin `SupplyLot`, thuộc tính chất lượng (`SupplyLotQuality`), bằng chứng (`SupplyLotEvidence`) và điều kiện cung ứng gốc (`SupplyLotTerms`) |
| **B3 (B3.1 / B3.2 / B3.3)** | Cung cấp bản ghi `Transaction` đã chuẩn hóa sau khi hai bên xác nhận kết quả giao dịch |
| **B5 – Fulfillment Management** | Tiếp nhận giao dịch khi `Contract` đạt trạng thái `ACTIVE` để lập kế hoạch điều phối và vận chuyển |
| **B6 – Delivery & Inspection** | Sử dụng các điều khoản đóng gói, vận chuyển, kiểm tra, nghiệm thu và từ chối hàng hóa đã khóa trong `Contract` làm chuẩn đối chiếu khi giao nhận |
| **B7 – Settlement Tracking** | Sử dụng lịch trình, phương thức và điều kiện thanh toán trong `Contract` để đối soát nghĩa vụ thanh toán (không trực tiếp xử lý dòng tiền) |

### 6.3. Tiền điều kiện và hậu điều kiện

| Loại | Nội dung |
|---|---|
| **Tiền điều kiện** | 1. Một giao dịch từ B3.1, B3.2 hoặc B3.3 đã được cả Buyer và Supplier xác nhận thành công.<br/>2. Bản ghi `Transaction` tương ứng đã được tạo ở trạng thái `CONFIRMED` với đầy đủ định danh Buyer, Supplier, Supply Lot, số lượng, đơn giá, tiền tệ và đơn vị tính.<br/>3. Số lượng giao dịch tương ứng trên `SupplyLot` đã chuyển sang trạng thái `IN_TRANSACTION`. |
| **Hậu điều kiện (thành công)** | 1. `TermSheet` và một `TermSheetVersion` tương ứng ở trạng thái `CONFIRMED`.<br/>2. `Contract` được tạo từ đúng `TermSheetVersion` đó, cả Buyer và Supplier đều đã xác nhận đồng ý trên hệ thống (`ContractSigning.signing_status` = `SIGNED` cho cả hai bên, xác lập hợp đồng đã được ký kết).<br/>3. `Contract` và `Transaction` chuyển sang trạng thái `ACTIVE`, sẵn sàng cho quy trình thực hiện giao dịch (Fulfillment). |
| **Hậu điều kiện (không thành / hủy)** | 1. Nếu `Transaction` bị hủy hoặc một bên từ chối xác nhận hợp đồng mà không khắc phục được, `TermSheet` và/hoặc `Contract` chuyển sang `CANCELLED`.<br/>2. Việc giải phóng hoặc xử lý lại số lượng trên `SupplyLot` được thực hiện theo quy trình hủy giao dịch / xử lý ngoại lệ của nền tảng. |

## 7. Yêu cầu nghiệp vụ chi tiết

Quy ước mã: `FR-B4-xx` là yêu cầu chức năng; `B4-VALxx` là ràng buộc kiểm tra của hệ thống (mục 7.6). Mỗi yêu cầu có tiêu chí nghiệm thu tương ứng ở mục 12.

### 7.1. B4.1 – Khởi tạo bản nháp Term Sheet (Term Sheet Draft Generation)

**Mục tiêu:** Tự động tạo bản nháp Term Sheet từ dữ liệu `Transaction` đã được xác nhận thành công, chụp lại toàn bộ thông tin giao dịch cốt lõi vào snapshot bất biến và xác định các điều khoản cần Supplier hoàn thiện.

**Tác nhân:** Farmora System.

**Dữ liệu được hệ thống tự động thu thập và điền vào `transaction_snapshot`**

| Nhóm thông tin | Dữ liệu chi tiết | Nguồn |
|---|---|---|
| Thông tin giao dịch | `transaction_id`, `transaction_code`, `confirmed_at`, cơ chế nguồn (`source_type` / `source_mechanism`), mã tham chiếu kết quả nguồn (`source_id`) | `Transaction` |
| Các bên tham gia | Tên pháp lý, loại hình, mã số thuế / mã số ĐKDN, địa chỉ, người đại diện và thông tin liên hệ của Buyer và Supplier | `BuyerProfile`, `SupplierProfile` |
| Thông tin sản phẩm | Loại nông sản (`CropType`), giống (`Variety`), tên lô và mô tả sản phẩm | `SupplyLot`, `CropType`, `Variety` |
| Thông tin nguồn gốc | Mã lô (`lot_code`), vùng sản xuất (`area_code`, tên vùng, địa chỉ, tọa độ), mã vùng trồng `PUC` và trạng thái `puc_verified`, mã kế hoạch sản xuất (`plan_code`), ngày thu hoạch | `SupplyLot`, `ProductionArea`, `ProductionPlan` |
| Số lượng | Số lượng giao dịch đã xác nhận (`quantity`) và đơn vị tính (`quantity_unit`) | `Transaction` |
| Giá giao dịch | Đơn giá đã thống nhất (`agreed_price`), đơn vị tính giá (`price_unit`), loại tiền tệ (`currency`) và tổng giá trị giao dịch (`total_amount`) | `Transaction` |
| Chất lượng & bằng chứng | Các thuộc tính chất lượng đã khai báo (kèm nhãn `SELF_DECLARED` / `DOCUMENT_VERIFIED`), tiêu chuẩn chất lượng, danh sách tài liệu/bằng chứng đính kèm và điều kiện chất lượng đã chốt | `SupplyLotQuality`, `SupplyLotEvidence`, `Transaction.quality_terms` |
| Giao nhận cơ bản | Địa điểm giao nhận, thời gian/khung thời gian giao hàng, phương thức giao hàng và điều kiện giao nhận đã thống nhất ở B3 | `Transaction.delivery_terms`, `Transaction.additional_terms`, `SupplyLotTerms` |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Nhận sự kiện `Transaction` được tạo/xác nhận thành công (`status` = `CONFIRMED`) và yêu cầu khởi tạo Term Sheet |
| 2 | System | Kiểm tra tính idempotent (B4-VAL02): xác nhận `Transaction` này chưa có `TermSheet` nào đang hoạt động |
| 3 | System | Kiểm tra tính hợp lệ và đầy đủ của dữ liệu `Transaction` nguồn (B4-VAL01, B4-VAL03) |
| 4 | System | Xác định cơ chế nguồn qua `Transaction.source_type` và truy xuất dữ liệu từ `Transaction` cùng các thực thể liên quan (`SupplierProfile`, `BuyerProfile`, `SupplyLot`, `ProductionArea`, `SupplyLotQuality`, `SupplyLotEvidence`) |
| 5 | System | Đóng gói toàn bộ dữ liệu đã chốt tại thời điểm xác nhận giao dịch vào `transaction_snapshot` (chỉ đọc); gợi ý sẵn các thông tin đóng gói/bảo quản/vận chuyển đã khai báo trên `SupplyLot` vào vùng `additional_terms` (nếu có) để Supplier rà soát |
| 6 | System | Khởi tạo bản ghi `TermSheet`, sinh `term_sheet_code` duy nhất, đặt `version_number` = 0 *(chưa gửi duyệt)*, trạng thái `PENDING_SUPPLIER_INPUT`, ghi `generated_at` và chuyển trạng thái `Transaction` sang `PENDING_TERM_SHEET` |
| 7 | System | Gửi thông báo cho Supplier về Term Sheet mới cần bổ sung điều khoản |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B4.1-A1 | Sự kiện tạo Term Sheet bị gửi lặp cho một `Transaction` đã có `TermSheet` đang hoạt động | Hệ thống không tạo Term Sheet mới; trả về bản ghi `TermSheet` hiện có (idempotent) |
| B4.1-E1 | `Transaction` thiếu dữ liệu định danh bắt buộc hoặc không ở trạng thái hợp lệ | Không tạo Term Sheet hoàn chỉnh; ghi nhận cảnh báo ngoại lệ và đánh dấu giao dịch cần Coordinator/hệ thống kiểm tra, không tự suy diễn giá trị |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-01 | Khi một `Transaction` từ B3.1, B3.2 hoặc B3.3 được xác nhận, hệ thống tự động khởi tạo một `TermSheet` với `term_sheet_code` duy nhất và trạng thái `PENDING_SUPPLIER_INPUT` | Must |
| FR-B4-02 | Hệ thống tự động đóng gói dữ liệu giao dịch cốt lõi từ `Transaction` và các thực thể liên quan vào `transaction_snapshot`, tuyệt đối không lấy giá hoặc số lượng biến động hiện tại từ Order Book hay Supply Lot để thay thế dữ liệu đã chốt | Must |
| FR-B4-03 | Hệ thống bảo đảm tính idempotent: mỗi `Transaction` chỉ có tối đa một `TermSheet` đang hoạt động tại một thời điểm | Must |
| FR-B4-04 | Nếu dữ liệu nguồn còn thiếu các thông tin thương mại chi tiết, hệ thống đánh dấu các trường cần Supplier bổ sung ở B4.2 mà không tự suy diễn giá trị | Must |
| FR-B4-05 | Sau khi khởi tạo `TermSheet`, hệ thống cập nhật trạng thái `Transaction` sang `PENDING_TERM_SHEET` và gửi thông báo cho Supplier | Should |

**Đầu ra:** Bản ghi `TermSheet` (`status` = `PENDING_SUPPLIER_INPUT`) kèm `transaction_snapshot` hoàn chỉnh.

### 7.2. B4.2 – Hoàn thiện Term Sheet (Term Sheet Completion)

**Mục tiêu:** Cho phép Supplier bổ sung và hoàn thiện các điều khoản thương mại và vận hành chưa có trong dữ liệu giao dịch tự động trước khi gửi cho Buyer xem xét.

**Tác nhân:** Supplier, Farmora System.

**Phân chia vùng dữ liệu và quyền chỉnh sửa trên Term Sheet**

| Vùng dữ liệu | Nội dung | Quyền của Supplier | Quyền của Buyer |
|---|---|---|---|
| **1. Transaction Data** (`transaction_snapshot`) | Chủ thể Buyer/Supplier, Supply Lot, nguồn gốc, sản phẩm, số lượng, đơn giá, tổng giá trị, điều kiện giao dịch cốt lõi đã xác nhận ở B3 | **Chỉ đọc** – không được sửa trực tiếp | **Chỉ đọc** – không được sửa trực tiếp |
| **2. Additional Commercial Terms** (`additional_terms`) | 8 nhóm điều khoản thương mại và vận hành bổ sung ở bảng dưới | **Được bổ sung và chỉnh sửa** khi Term Sheet ở `PENDING_SUPPLIER_INPUT` hoặc `REVISION_REQUESTED` | **Chỉ đọc** – chỉ xem xét, xác nhận hoặc yêu cầu Supplier sửa lại |

**Các nhóm điều khoản thương mại Supplier bổ sung (`additional_terms`)**

| Nhóm thông tin | Trường / Nội dung chi tiết | Bắt buộc khi gửi Buyer |
|---|---|---|
| 1. Đóng gói (`packaging`) | Quy cách đóng gói, vật liệu bao bì, trọng lượng tịnh mỗi bao/thùng/kiện, yêu cầu ghi nhãn và đóng gói chi tiết | Có |
| 2. Bảo quản (`storage`) | Nhiệt độ bảo quản, độ ẩm, điều kiện thông gió và yêu cầu lưu kho trước khi bàn giao | Có |
| 3. Vận chuyển (`transportation`) | Phương thức vận chuyển, yêu cầu phương tiện (xe lạnh, xe tải thùng…), phân định trách nhiệm bốc xếp/vận chuyển và chi phí liên quan (nếu chưa quy định đủ ở B3) | Có |
| 4. Kiểm tra hàng hóa (`inspection`) | Phương pháp kiểm tra (cảm quan, lấy mẫu, đo chỉ tiêu), thời điểm kiểm tra (tại điểm lấy hàng / điểm nhận hàng) và tiêu chí đánh giá | Có |
| 5. Nghiệm thu (`acceptance`) | Điều kiện nghiệm thu, ngưỡng dung sai số lượng/chất lượng chấp nhận được, thời hạn nghiệm thu và quy trình ký biên bản nghiệm thu | Có |
| 6. Từ chối hàng hóa (`rejection`) | Các trường hợp Buyer được phép từ chối một phần hoặc toàn bộ lô hàng, quy trình lập biên bản và trách nhiệm xử lý hàng bị từ chối | Có |
| 7. Thanh toán (`settlement`) | Phương thức thanh toán (chuyển khoản, tiền mặt…), thời hạn thanh toán, các đợt thanh toán (đặt cọc, thanh toán sau nghiệm thu…) và chứng từ cần thiết | Có |
| 8. Điều khoản bổ sung (`other_terms`) | Các thỏa thuận thương mại khác giữa hai bên không trái với dữ liệu giao dịch cốt lõi | Không |

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Supplier | Nhận thông báo và mở Term Sheet đang ở trạng thái `PENDING_SUPPLIER_INPUT` (hoặc `REVISION_REQUESTED`) |
| 2 | System | Hiển thị rõ hai vùng: *Transaction Data* (khóa chỉ đọc) và *Additional Commercial Terms* (biểu mẫu nhập liệu); nếu là chỉnh sửa lại thì hiển thị kèm nhận xét `review_comment` gần nhất của Buyer |
| 3 | Supplier | Kiểm tra dữ liệu giao dịch đã điền sẵn và nhập/chỉnh sửa các nhóm điều khoản thương mại bổ sung |
| 4 | Supplier | Chọn **Lưu nháp** để tiếp tục sau, hoặc chọn **Gửi cho Buyer xem xét** |
| 5 | System | Khi Supplier chọn gửi: kiểm tra tính đầy đủ và hợp lệ của các nhóm điều khoản bắt buộc (B4-VAL04 → B4-VAL08) |
| 6 | System | Tăng `TermSheet.version_number` lên 1, tạo bản ghi `TermSheetVersion` mới lưu snapshot dữ liệu và lý do thay đổi (`change_reason`), cập nhật `TermSheet.status` = `PENDING_BUYER_REVIEW`, ghi `submitted_at` |
| 7 | System | Gửi thông báo cho Buyer về Term Sheet cần xem xét |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B4.2-A1 | Supplier chọn Lưu nháp | Hệ thống lưu nội dung `additional_terms` hiện tại vào `TermSheet`, giữ nguyên trạng thái `PENDING_SUPPLIER_INPUT` (hoặc `REVISION_REQUESTED`), chưa tạo `TermSheetVersion` mới |
| B4.2-A2 | Supplier phát hiện dữ liệu giao dịch cốt lõi (`Transaction Data`) bị sai lệch | Không cho sửa trực tiếp trên Term Sheet; Supplier gửi yêu cầu xử lý ngoại lệ / hủy hoặc điều chỉnh giao dịch theo quy trình riêng |
| B4.2-E1 | Thiếu nhóm điều khoản bắt buộc hoặc dữ liệu không hợp lệ khi bấm Gửi | Hệ thống không chuyển trạng thái, giữ nguyên dữ liệu đã nhập và chỉ rõ từng mục cần bổ sung/chỉnh sửa |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-06 | Hệ thống hiển thị phân tách rõ vùng *Transaction Data* (chỉ đọc) và vùng *Additional Commercial Terms* (cho phép Supplier nhập liệu), đồng thời chặn mọi thao tác sửa trực tiếp dữ liệu giao dịch cốt lõi | Must |
| FR-B4-07 | Hệ thống cho phép Supplier khai báo đầy đủ 8 nhóm điều khoản thương mại bổ sung: đóng gói, bảo quản, vận chuyển, kiểm tra hàng hóa, nghiệm thu, từ chối hàng hóa, thanh toán và điều khoản bổ sung khác | Must |
| FR-B4-08 | Hệ thống cho phép Supplier lưu nháp `additional_terms` nhiều lần trước khi chính thức gửi cho Buyer | Should |
| FR-B4-09 | Khi Supplier gửi Term Sheet, hệ thống kiểm tra B4-VAL04 → B4-VAL08; nếu đạt thì tạo một `TermSheetVersion` mới, cập nhật `TermSheet.status` = `PENDING_BUYER_REVIEW`, ghi `submitted_at` và thông báo cho Buyer | Must |
| FR-B4-10 | Khi gửi lại từ trạng thái `REVISION_REQUESTED`, hệ thống yêu cầu Supplier nhập tóm tắt nội dung/lý do thay đổi (`change_reason`) vào `TermSheetVersion` mới *(giả định – xem A-03)* | Should |

**Đầu ra:** `TermSheet` ở trạng thái `PENDING_BUYER_REVIEW` · Bản ghi `TermSheetVersion` mới được lưu trữ.

### 7.3. B4.3 – Xem xét và xác nhận Term Sheet (Term Sheet Review & Confirmation)

**Mục tiêu:** Cho phép Buyer xem xét toàn bộ điều khoản trên phiên bản Term Sheet mới nhất do Supplier gửi, và quyết định xác nhận hoặc yêu cầu Supplier chỉnh sửa lại.

**Tác nhân:** Buyer, Supplier (khi chỉnh sửa lại), Farmora System.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | Buyer | Nhận thông báo và mở Term Sheet đang ở trạng thái `PENDING_BUYER_REVIEW` |
| 2 | System | Hiển thị nội dung phiên bản `TermSheetVersion` mới nhất (gồm *Transaction Data* và *Additional Commercial Terms*) cùng lịch sử các phiên bản và lượt đánh giá trước đó (nếu có) |
| 3 | Buyer | Rà soát toàn bộ thông tin giao dịch, điều kiện giao hàng, tiêu chí chất lượng, điều khoản nghiệm thu/từ chối và điều khoản thanh toán |
| 4 | Buyer | Lựa chọn một trong hai quyết định: **Xác nhận Term Sheet** (`CONFIRMED`) hoặc **Yêu cầu chỉnh sửa** (`REVISION_REQUESTED`) |
| 5a | System | **Nếu Buyer chọn Xác nhận:**<br/>- Kiểm tra B4-VAL09 → B4-VAL12 (đúng phiên bản mới nhất).<br/>- Tạo bản ghi `TermSheetReview` với `review_result` = `CONFIRMED`, ghi `reviewed_by`, `reviewed_at`.<br/>- Đánh dấu `TermSheetVersion` hiện tại là phiên bản được xác nhận (`CONFIRMED`).<br/>- Cập nhật `TermSheet.status` = `CONFIRMED`, ghi `confirmed_at`; cập nhật `Transaction.status` = `PENDING_CONTRACT`.<br/>- Tự động kích hoạt tiểu quy trình B4.4 để tạo Contract Draft. |
| 5b | System | **Nếu Buyer chọn Yêu cầu chỉnh sửa:**<br/>- Bắt buộc Buyer nhập nội dung/lý do yêu cầu chỉnh sửa vào `review_comment` (B4-VAL11).<br/>- Tạo bản ghi `TermSheetReview` với `review_result` = `REVISION_REQUESTED`.<br/>- Đánh dấu `TermSheetVersion` hiện tại là `SUPERSEDED`.<br/>- Cập nhật `TermSheet.status` = `REVISION_REQUESTED` và thông báo cho Supplier quay lại B4.2. |

**Ví dụ vòng đời phiên bản Term Sheet (`TermSheetVersion`)**

| Phiên bản | Trạng thái phiên bản | Diễn giải |
|---|---|---|
| Version 1 | `SUPERSEDED` | Supplier hoàn thiện và gửi lần đầu; Buyer xem xét và yêu cầu chỉnh sửa điều khoản nghiệm thu |
| Version 2 | `SUPERSEDED` | Supplier cập nhật và gửi lại; Buyer tiếp tục yêu cầu làm rõ thời hạn thanh toán |
| Version 3 | `CONFIRMED` | Supplier gửi lại lần 3; Buyer xác nhận đồng ý toàn bộ nội dung → dùng để sinh Contract |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B4.3-A1 | Buyer muốn thay đổi số lượng, đơn giá, Supply Lot hoặc điều kiện cốt lõi đã chốt ở B3 | Không được sử dụng luồng yêu cầu chỉnh sửa Term Sheet thông thường để ép sửa dữ liệu cốt lõi; hai bên phải chuyển sang quy trình điều chỉnh hoặc hủy giao dịch theo chính sách của Farmora |
| B4.3-A2 | Supplier không đồng ý với yêu cầu chỉnh sửa của Buyer sau nhiều lượt trao đổi | Term Sheet giữ ở trạng thái chưa xác nhận (không bao giờ tự động xác nhận); các bên có thể yêu cầu Coordinator hỗ trợ xử lý ngoại lệ hoặc hủy giao dịch |
| B4.3-E1 | Buyer gửi yêu cầu chỉnh sửa nhưng để trống lý do/nội dung cần sửa | Hệ thống từ chối ghi nhận và yêu cầu nhập `review_comment` |
| B4.3-E2 | Buyer thao tác xác nhận trên một phiên bản cũ (do tab trình duyệt chưa làm mới) | Hệ thống chặn thao tác (B4-VAL10) và yêu cầu tải lại phiên bản mới nhất |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-11 | Hệ thống chỉ cho phép Buyer xem, xác nhận hoặc yêu cầu chỉnh sửa Term Sheet; Buyer không được trực tiếp sửa bất kỳ trường nội dung nào của Term Sheet | Must |
| FR-B4-12 | Hệ thống bảo đảm Buyer chỉ có thể thực hiện đánh giá trên `TermSheetVersion` mới nhất đang ở trạng thái chờ duyệt | Must |
| FR-B4-13 | Khi Buyer yêu cầu chỉnh sửa, hệ thống bắt buộc nhập `review_comment`, lưu `TermSheetReview` (`REVISION_REQUESTED`), đánh dấu phiên bản hiện tại là `SUPERSEDED`, chuyển `TermSheet` sang `REVISION_REQUESTED` và thông báo cho Supplier | Must |
| FR-B4-14 | Khi Buyer xác nhận Term Sheet, hệ thống lưu `TermSheetReview` (`CONFIRMED`), khóa phiên bản hiện tại ở trạng thái `CONFIRMED`, chuyển `TermSheet` sang `CONFIRMED`, ghi `confirmed_at` và tự động kích hoạt tạo Contract Draft | Must |
| FR-B4-15 | Hệ thống hiển thị cho cả hai bên lịch sử toàn bộ các `TermSheetVersion` và `TermSheetReview` để đối chiếu nội dung thay đổi qua từng lượt | Should |

**Đầu ra:** `TermSheet` ở trạng thái `CONFIRMED` · Phiên bản `TermSheetVersion` được đánh dấu `CONFIRMED` · Lịch sử `TermSheetReview`.

### 7.4. B4.4 – Khởi tạo và xác nhận hợp đồng (Contract Generation & Confirmation)

**Mục tiêu:** Tự động tạo hợp đồng (`Contract Draft`) từ đúng phiên bản Term Sheet đã được Buyer xác nhận; cho phép Buyer và Supplier xem xét và **xác nhận trực tiếp trên hệ thống để xác lập hợp đồng đã được ký kết** và chuyển sang trạng thái `ACTIVE`, đồng thời quản lý phụ lục sửa đổi sau khi hợp đồng có hiệu lực.

**Tác nhân:** Farmora System, Supplier, Buyer.

**Nội dung bắt buộc trong bản hợp đồng (`Contract Draft`)**

1. Thông tin pháp lý và đại diện của Buyer và Supplier.
2. Thông tin sản phẩm, nguồn gốc vùng trồng (`ProductionArea`, `PUC`) và `SupplyLot`.
3. Số lượng, đơn giá, đơn vị tính, loại tiền tệ và tổng giá trị giao dịch.
4. Tiêu chuẩn chất lượng, phương pháp kiểm tra và điều kiện nghiệm thu / từ chối hàng hóa.
5. Điều kiện đóng gói, bảo quản và vận chuyển.
6. Phương thức, lịch trình và điều kiện thanh toán.
7. Quyền và nghĩa vụ của các bên.
8. Điều khoản xử lý vi phạm và giải quyết tranh chấp.
9. Ngày hiệu lực (`effective_date`) và ngày hết hạn (`expiry_date`) của hợp đồng.

**Phương thức xác lập hợp đồng**

- Farmora **không** yêu cầu hai bên tải hợp đồng xuống để ký tay rồi tải tệp lên lại.
- Hệ thống tự động tạo `Contract Draft` (kèm tệp hợp đồng `contract_file_url` để hai bên xem và lưu trữ).
- Buyer và Supplier xem xét nội dung hợp đồng trực tiếp trên nền tảng và thực hiện **Xác nhận hợp đồng**.
- Khi **cả hai bên đều đã xác nhận**, hệ thống ghi nhận hợp đồng đã được hai bên ký kết và tự động chuyển trạng thái hợp đồng sang `ACTIVE`.

**Luồng chính**

| Bước | Tác nhân | Hoạt động |
|---|---|---|
| 1 | System | Ngay khi `TermSheet` chuyển sang `CONFIRMED`, kiểm tra tính idempotent (B4-VAL13) và lấy dữ liệu từ đúng `TermSheetVersion` đã được xác nhận |
| 2 | System | Sinh nội dung và tệp hợp đồng (`contract_file_url`), tạo bản ghi `Contract` với `contract_code` duy nhất, liên kết `transaction_id`, `term_sheet_id` và `term_sheet_version_id`, đặt trạng thái `PENDING_REVIEW` |
| 3 | System | Khởi tạo hai bản ghi `ContractSigning` cho `BUYER` và `SUPPLIER` với `signing_status` = `PENDING`; gửi thông báo cho hai bên vào xem xét và xác nhận hợp đồng |
| 4 | Buyer, Supplier | Truy cập hệ thống, xem xét toàn bộ nội dung `Contract Draft` |
| 5 | Mỗi bên | Thực hiện **Xác nhận hợp đồng** trên hệ thống (hoặc chọn **Từ chối** kèm lý do nếu phát hiện bất thường) |
| 6 | System | Kiểm tra B4-VAL15, B4-VAL16; cập nhật `ContractSigning` của bên vừa xác nhận sang `SIGNED`, ghi nhận `user_id`, `signed_at` và `confirmed_at` |
| 7 | System | Nếu mới có **một bên** xác nhận: cập nhật `Contract.status` = `PARTIALLY_SIGNED` và thông báo nhắc bên còn lại |
| 8 | System | Khi **cả Buyer và Supplier** đều đã xác nhận (`ContractSigning.signing_status` = `SIGNED` cho cả hai bên, B4-VAL17): hợp đồng được xác lập là đã ký kết; hệ thống cập nhật `Contract.status` = `ACTIVE`, ghi `activated_at`, đồng thời cập nhật `Transaction.status` = `ACTIVE` |
| 9 | System | Lưu trữ hồ sơ hợp đồng bất biến, thông báo cho hai bên và bàn giao giao dịch sang quy trình B5 – Fulfillment Management |

**Luồng thay thế / ngoại lệ**

| Mã | Điều kiện | Xử lý |
|---|---|---|
| B4.4-A1 | Lỗi kỹ thuật khi sinh `Contract Draft` | Hệ thống ghi nhận lỗi và cho phép chạy lại (retry) từ `TermSheetVersion` đã xác nhận mà không tạo bản ghi `Contract` trùng lặp |
| B4.4-A2 | Một bên từ chối xác nhận hợp đồng | Bên từ chối ghi nhận trên hệ thống kèm lý do; `ContractSigning.signing_status` chuyển sang `REJECTED`; hệ thống thông báo cho bên còn lại và Coordinator để xử lý ngoại lệ hoặc chuyển `Contract` sang `CANCELLED` |
| B4.4-A3 | Hai bên cần thay đổi điều khoản sau khi `Contract` đã `ACTIVE` | Hệ thống chặn mọi thao tác sửa trực tiếp trên `Contract`; người dùng tạo bản ghi phụ lục `ContractAmendment` kèm mô tả thay đổi và tài liệu phụ lục (nếu có), hai bên cùng xác nhận để chuyển phụ lục sang `APPROVED` (B4-VAL18, B4-VAL19) |
| B4.4-A4 | Hợp đồng hết thời hạn hiệu lực hoặc hai bên thỏa thuận chấm dứt | Hệ thống/người có thẩm quyền chuyển trạng thái `Contract` sang `EXPIRED` hoặc `TERMINATED` |

**Yêu cầu chức năng**

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-16 | Khi `TermSheet` đạt trạng thái `CONFIRMED`, hệ thống tự động tạo một `Contract` (`PENDING_REVIEW`) tham chiếu chính xác đến `term_sheet_version_id` đã xác nhận, kèm tệp `contract_file_url` có đủ 9 nhóm nội dung hợp đồng | Must |
| FR-B4-17 | Hệ thống bảo đảm mỗi `TermSheet` đã xác nhận chỉ sinh ra một `Contract` đang hoạt động; nếu quá trình tạo hợp đồng lỗi thì cho phép tạo lại mà không sinh bản ghi trùng | Must |
| FR-B4-18 | Hệ thống cho phép Buyer và Supplier xem toàn bộ nội dung `Contract Draft` và tải tệp hợp đồng (`contract_file_url`) xuống để lưu trữ | Must |
| FR-B4-19 | Hệ thống quản lý trạng thái xác nhận hợp đồng độc lập cho từng bên qua `ContractSigning` (`party_role` = `BUYER` / `SUPPLIER`), cho phép mỗi bên xác nhận trực tiếp trên nền tảng | Must |
| FR-B4-20 | Khi mới có một bên xác nhận, hệ thống chuyển `Contract` sang `PARTIALLY_SIGNED`; tuyệt đối không chuyển sang `ACTIVE` khi chưa có đủ xác nhận của cả hai bên | Must |
| FR-B4-21 | Khi cả Buyer và Supplier đều đã xác nhận trên hệ thống (`SIGNED`), hợp đồng được coi là đã được ký kết; hệ thống tự động chuyển `Contract` sang `ACTIVE`, ghi `activated_at`, đồng bộ `Transaction.status` = `ACTIVE` và thông báo cho hai bên | Must |
| FR-B4-22 | Hệ thống cho phép một bên ghi nhận từ chối xác nhận hợp đồng (`REJECTED`) kèm lý do và thông báo cho bên còn lại để xử lý ngoại lệ hoặc hủy hợp đồng | Must |

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-23 | Hệ thống khóa không cho chỉnh sửa trực tiếp nội dung `Contract` đã ở trạng thái `ACTIVE` | Must |
| FR-B4-24 | Đối với hợp đồng đang `ACTIVE`, hệ thống cho phép tạo và lưu trữ phụ lục sửa đổi (`ContractAmendment`) gồm mã phụ lục, mô tả thay đổi, tệp đính kèm (nếu có) và trạng thái xác nhận của hai bên | Should |

**Đầu ra:** `Contract` ở trạng thái `ACTIVE` (đã được cả hai bên xác nhận ký kết) · Hai bản ghi `ContractSigning` (`SIGNED`) · `Transaction` ở trạng thái `ACTIVE` sẵn sàng chuyển sang B5 – Fulfillment Management.

### 7.5. Yêu cầu xuyên suốt B4

| ID | Yêu cầu | Ưu tiên |
|---|---|---|
| FR-B4-25 | Chỉ Buyer và Supplier là chủ thể của `Transaction` (và Coordinator khi xử lý ngoại lệ) mới có quyền truy cập Term Sheet, Contract và phụ lục của giao dịch đó | Must |
| FR-B4-26 | Nếu `Transaction` bị hủy trước khi hợp đồng có hiệu lực, hệ thống tự động chuyển `TermSheet` và `Contract` chưa `ACTIVE` liên quan sang trạng thái `CANCELLED` | Must |
| FR-B4-27 | Hệ thống theo dõi thời hạn hoàn thiện Term Sheet và xác nhận hợp đồng; tự động gửi thông báo nhắc nhở và gắn cờ cần theo dõi khi quá hạn *(thời hạn cụ thể – xem Q-03)* | Should |
| FR-B4-28 | Hệ thống lưu vết kiểm toán (người thực hiện, thời điểm, nội dung trước/sau) cho mọi sự kiện tạo phiên bản, đánh giá Term Sheet, xác nhận hợp đồng, kích hoạt hợp đồng và tạo phụ lục | Must |

### 7.6. Ràng buộc kiểm tra của hệ thống

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B4-VAL01 | Transaction hợp lệ | `Transaction` tồn tại, ở trạng thái `CONFIRMED`, có đầy đủ `buyer_id`, `supplier_id`, `supply_lot_id`, `quantity` > 0, `agreed_price` > 0, `currency`, `quantity_unit`, `price_unit` | B4.1 |
| B4-VAL02 | Không trùng Term Sheet | `Transaction` chưa có bản ghi `TermSheet` nào khác trạng thái `CANCELLED` | B4.1 |
| B4-VAL03 | Nguồn giao dịch hợp lệ | `Transaction.source_type` ∈ {`BUYER_LED_PROCUREMENT`, `SUPPLIER_LED_AUCTION`, `AGRICULTURAL_ORDER_MATCHING`} và `source_id` truy xuất được về kết quả nguồn tương ứng | B4.1 |
| B4-VAL04 | Quyền hoàn thiện Term Sheet | Người thao tác bổ sung và gửi Term Sheet phải là `Supplier` sở hữu `Transaction` | B4.2 |
| B4-VAL05 | Trạng thái cho phép Supplier sửa | `TermSheet.status` ∈ {`PENDING_SUPPLIER_INPUT`, `REVISION_REQUESTED`} | B4.2 |
| B4-VAL06 | Bảo toàn dữ liệu cốt lõi | `transaction_snapshot` không bị thay đổi so với dữ liệu gốc của `Transaction` | B4.2, B4.3 |
| B4-VAL07 | Đủ điều khoản thương mại bắt buộc | 7 nhóm điều khoản bắt buộc trong `additional_terms` (`packaging`, `storage`, `transportation`, `inspection`, `acceptance`, `rejection`, `settlement`) phải được cung cấp đầy đủ và hợp lệ trước khi gửi Buyer | B4.2 |
| B4-VAL08 | Lý do cập nhật phiên bản | Khi gửi lại từ trạng thái `REVISION_REQUESTED`, phải có `change_reason` cho `TermSheetVersion` mới *(giả định A-03)* | B4.2 |
| B4-VAL09 | Quyền đánh giá Term Sheet | Người thao tác xác nhận hoặc yêu cầu chỉnh sửa phải là `Buyer` sở hữu `Transaction` | B4.3 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B4-VAL10 | Đúng trạng thái và phiên bản mới nhất | `TermSheet.status` = `PENDING_BUYER_REVIEW` và `version_id` được đánh giá phải là phiên bản có `version_number` lớn nhất của Term Sheet | B4.3 |
| B4-VAL11 | Lý do yêu cầu chỉnh sửa | Nếu `review_result` = `REVISION_REQUESTED` thì `review_comment` không được để trống | B4.3 |
| B4-VAL12 | Điều kiện tạo Contract | Chỉ tạo `Contract` khi `TermSheet.status` = `CONFIRMED` và có đúng một `TermSheetVersion` được đánh dấu `CONFIRMED` | B4.4 |
| B4-VAL13 | Không trùng Contract | Một `TermSheet` chưa có `Contract` nào khác trạng thái `CANCELLED` | B4.4 |
| B4-VAL14 | Thời hạn hiệu lực hợp đồng | `expiry_date` ≥ `effective_date` | B4.4 |
| B4-VAL15 | Quyền xác nhận hợp đồng | Người thực hiện xác nhận phải đúng là `Buyer` (cho dòng `party_role` = `BUYER`) hoặc `Supplier` (cho dòng `party_role` = `SUPPLIER`) của giao dịch, và `Contract.status` ∈ {`PENDING_REVIEW`, `PENDING_SIGNING`, `PARTIALLY_SIGNED`} | B4.4 |
| B4-VAL16 | Lý do từ chối xác nhận hợp đồng | Khi một bên chọn `REJECTED` xác nhận hợp đồng, bắt buộc phải ghi nhận lý do từ chối *(đề xuất)* | B4.4 |
| B4-VAL17 | Điều kiện kích hoạt hợp đồng | `Contract` chỉ chuyển sang `ACTIVE` khi cả hai bản ghi `ContractSigning` (`BUYER` và `SUPPLIER`) đều có `signing_status` = `SIGNED` và đã có `confirmed_at` | B4.4 |
| B4-VAL18 | Khóa hợp đồng đã hiệu lực | Chặn mọi thao tác cập nhật trực tiếp nội dung điều khoản trên `Contract` khi `status` = `ACTIVE` | B4.4 |

| ID | Điều kiện kiểm tra | Mô tả | Áp dụng tại |
|---|---|---|---|
| B4-VAL19 | Điều kiện tạo phụ lục | Chỉ cho phép tạo `ContractAmendment` cho `Contract` đang ở trạng thái `ACTIVE`, kèm `description` hợp lệ | B4.4 |

## 8. Dữ liệu nghiệp vụ

### 8.1. Danh sách đối tượng

| Entity | Vai trò trong B4 |
|---|---|
| **Transaction** | Thực thể trung gian thống nhất kết quả giao dịch đã xác nhận từ B3.1, B3.2, B3.3; đầu vào trực tiếp của B4 |
| **TermSheet** | Hồ sơ điều khoản giao dịch chính gắn với một Transaction, lưu phiên bản hiện hành, snapshot giao dịch và điều khoản thương mại bổ sung |
| **TermSheetVersion** | Lịch sử các phiên bản Term Sheet mỗi lần Supplier gửi cho Buyer xem xét |
| **TermSheetReview** | Lịch sử các lượt Buyer xem xét và ra quyết định (`CONFIRMED` / `REVISION_REQUESTED`) trên từng phiên bản |
| **Contract** | Hợp đồng thương mại được khởi tạo từ phiên bản Term Sheet đã được Buyer xác nhận |
| **ContractSigning** | Bản ghi xác nhận đồng ý ký kết hợp đồng của từng bên (`BUYER` / `SUPPLIER`) trên hệ thống |
| **ContractAmendment** | Phụ lục hoặc thỏa thuận sửa đổi hợp đồng được lập sau khi hợp đồng chính đã `ACTIVE` |

### 8.2. Quan hệ dữ liệu

**Lưu ý thiết kế:**
- Một `Transaction` có tối đa một `TermSheet` chính đang hoạt động (BR-B4-07).
- Một `TermSheet` có nhiều `TermSheetVersion` và nhiều `TermSheetReview`, nhưng chỉ có đúng **một** `TermSheetVersion` đạt trạng thái `CONFIRMED`.
- `Contract` tham chiếu đồng thời đến `Transaction`, `TermSheet` và chính xác `term_sheet_version_id` đã được Buyer xác nhận (BR-B4-17).
- Một `Contract` có đúng 2 bản ghi `ContractSigning` đang hiệu lực tương ứng với hai vai trò `BUYER` và `SUPPLIER`; khi cả hai đều xác nhận (`SIGNED`), hợp đồng được xác lập là đã ký kết.
- Một `Contract` có thể có nhiều `ContractAmendment` trong quá trình thực hiện.

### 8.3. Transaction

Thực thể trung gian được tạo từ phân hệ B3 và tiếp nhận tại B4 (tham chiếu BRD B3 mục 8.3):

| Field | Data Type | Description |
|---|---|---|
| `transaction_id` | UUID | Định danh giao dịch (khóa chính) |
| `transaction_code` | VARCHAR | Mã giao dịch nội bộ duy nhất |
| `source_type` | ENUM | Cơ chế hình thành giao dịch (`BUYER_LED_PROCUREMENT` / `SUPPLIER_LED_AUCTION` / `AGRICULTURAL_ORDER_MATCHING`) *(trong BRD B3 gọi là `source_mechanism`)* |
| `source_id` | UUID | ID bản ghi kết quả từ cơ chế nguồn (`AwardAllocation`, `AuctionAllocation` hoặc `MatchResult`) *(trong BRD B3 gọi là `source_reference_id`)* |
| `supplier_id` | UUID | Nhà cung cấp |
| `buyer_id` | UUID | Người mua |
| `supply_lot_id` | UUID | Lô nông sản được giao dịch |
| `quantity` | DECIMAL | Số lượng đã xác nhận |
| `quantity_unit` | VARCHAR | Đơn vị tính số lượng |
| `agreed_price` | DECIMAL | Đơn giá đã thống nhất |
| `currency` | VARCHAR | Loại tiền tệ |
| `price_unit` | VARCHAR | Đơn vị tính giá |
| `total_amount` | DECIMAL | Tổng giá trị giao dịch (= `quantity` × `agreed_price` quy đổi cùng đơn vị) |
| `status` | ENUM | Trạng thái giao dịch (`CONFIRMED`, `PENDING_TERM_SHEET`, `PENDING_CONTRACT`, `ACTIVE`, `COMPLETED`, `CANCELLED`) |
| `confirmed_at` | TIMESTAMP | Thời điểm xác nhận giao dịch ở B3 |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.4. TermSheet

| Field | Data Type | Description |
|---|---|---|
| `term_sheet_id` | UUID | Định danh Term Sheet (khóa chính) |
| `term_sheet_code` | VARCHAR | Mã Term Sheet nội bộ duy nhất |
| `transaction_id` | UUID | Giao dịch liên quan |
| `version_number` | INT | Số thứ tự phiên bản hiện tại |
| `transaction_snapshot` | JSON | Snapshot dữ liệu giao dịch cốt lõi đã xác nhận (chỉ đọc) |
| `additional_terms` | JSON | Các điều khoản thương mại bổ sung do Supplier khai báo (8 nhóm điều khoản) |
| `status` | ENUM | Trạng thái Term Sheet (mục 9.1) |
| `generated_at` | TIMESTAMP | Thời điểm hệ thống tạo tự động |
| `submitted_at` | TIMESTAMP | Thời điểm Supplier gửi Buyer xem xét gần nhất |
| `confirmed_at` | TIMESTAMP | Thời điểm Buyer xác nhận |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.5. TermSheetVersion

Lưu lịch sử bất biến các phiên bản của Term Sheet mỗi khi Supplier gửi cho Buyer xem xét.

| Field | Data Type | Description |
|---|---|---|
| `version_id` | UUID | Định danh phiên bản (khóa chính) |
| `term_sheet_id` | UUID | Term Sheet liên quan |
| `version_number` | INT | Số thứ tự phiên bản (1, 2, 3…) |
| `transaction_snapshot` | JSON | Snapshot dữ liệu giao dịch tại phiên bản này |
| `additional_terms` | JSON | Các điều khoản bổ sung của phiên bản này |
| `change_reason` | TEXT | Lý do / nội dung thay đổi của phiên bản |
| `version_status` | ENUM | Trạng thái phiên bản (`SUBMITTED`, `SUPERSEDED`, `CONFIRMED`) |
| `submitted_by` | UUID | Supplier gửi phiên bản |
| `created_at` | TIMESTAMP | Thời điểm tạo phiên bản |

### 8.6. TermSheetReview

Lưu lịch sử các lượt Buyer xem xét và đánh giá từng phiên bản Term Sheet.

| Field | Data Type | Description |
|---|---|---|
| `review_id` | UUID | Định danh lượt đánh giá (khóa chính) |
| `term_sheet_id` | UUID | Term Sheet liên quan |
| `version_id` | UUID | Phiên bản `TermSheetVersion` được đánh giá |
| `reviewed_by` | UUID | Buyer thực hiện đánh giá |
| `review_result` | ENUM | Kết quả đánh giá: `CONFIRMED` / `REVISION_REQUESTED` |
| `review_comment` | TEXT | Nội dung nhận xét hoặc yêu cầu chỉnh sửa (bắt buộc khi `REVISION_REQUESTED`) |
| `reviewed_at` | TIMESTAMP | Thời điểm đánh giá |

### 8.7. Contract

| Field | Data Type | Description |
|---|---|---|
| `contract_id` | UUID | Định danh hợp đồng (khóa chính) |
| `contract_code` | VARCHAR | Mã hợp đồng nội bộ duy nhất |
| `transaction_id` | UUID | Giao dịch liên quan |
| `term_sheet_id` | UUID | Term Sheet nguồn |
| `term_sheet_version_id` | UUID | Phiên bản `TermSheetVersion` (`CONFIRMED`) được sử dụng để tạo hợp đồng |
| `contract_type` | VARCHAR | Loại hợp đồng (ví dụ: hợp đồng mua bán nông sản theo lô) |
| `contract_file_url` | VARCHAR | Đường dẫn tệp hợp đồng do hệ thống kết xuất từ Term Sheet đã xác nhận |
| `effective_date` | DATE | Ngày bắt đầu có hiệu lực |
| `expiry_date` | DATE | Ngày hết hạn hiệu lực |
| `status` | ENUM | Trạng thái hợp đồng (mục 9.3) |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `activated_at` | TIMESTAMP | Thời điểm hợp đồng chuyển sang `ACTIVE` (khi cả hai bên đã xác nhận) |
| `updated_at` | TIMESTAMP | Thời điểm cập nhật |

### 8.8. ContractSigning

Quản lý trạng thái xác nhận hợp đồng của từng bên (`BUYER` và `SUPPLIER`). Tên entity `ContractSigning` được giữ theo mô hình thiết kế, trong đó việc cả hai bên xác nhận trên hệ thống chính là hành động xác nhận hợp đồng đã được ký kết.

| Field | Data Type | Description |
|---|---|---|
| `signing_id` | UUID | Định danh bản ghi xác nhận ký kết (khóa chính) |
| `contract_id` | UUID | Hợp đồng liên quan |
| `user_id` | UUID | Người dùng thực hiện xác nhận |
| `party_role` | ENUM | Vai trò của bên xác nhận: `BUYER` / `SUPPLIER` |
| `signing_method` | ENUM | Phương thức xác nhận (mặc định trong MVP: `PLATFORM_CONFIRMATION` – xác nhận trực tiếp trên nền tảng) |
| `signed_document_url` | VARCHAR | Đường dẫn tệp đính kèm (nếu có – không bắt buộc trong MVP) |
| `signing_status` | ENUM | Trạng thái xác nhận ký kết (mục 9.4) |
| `signed_at` | TIMESTAMP | Thời điểm người dùng bấm xác nhận ký kết |
| `confirmed_at` | TIMESTAMP | Thời điểm hệ thống ghi nhận hoàn tất xác nhận của bên đó |

### 8.9. ContractAmendment

Quản lý phụ lục hoặc thỏa thuận sửa đổi hợp đồng sau khi hợp đồng chính đã `ACTIVE`.

| Field | Data Type | Description |
|---|---|---|
| `amendment_id` | UUID | Định danh phụ lục (khóa chính) |
| `contract_id` | UUID | Hợp đồng chính liên quan |
| `amendment_code` | VARCHAR | Mã phụ lục |
| `description` | TEXT | Nội dung và lý do thay đổi |
| `document_url` | VARCHAR | Đường dẫn tài liệu phụ lục (tùy chọn / do hệ thống sinh) |
| `status` | ENUM | Trạng thái phụ lục (`DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `CANCELLED` – *đề xuất*) |
| `created_at` | TIMESTAMP | Thời điểm tạo |
| `approved_at` | TIMESTAMP | Thời điểm hai bên xác nhận phụ lục có hiệu lực |

## 9. Vòng đời trạng thái

### 9.1. Trạng thái TermSheet (`status`)

| Trạng thái | Ý nghĩa | Supplier sửa `additional_terms`? | Buyer đánh giá? |
|---|---|---|---|
| `PENDING_SUPPLIER_INPUT` | Mới khởi tạo tự động, chờ Supplier bổ sung điều khoản thương mại lần đầu | **Có** | Không |
| `PENDING_BUYER_REVIEW` | Supplier đã gửi, chờ Buyer xem xét và xác nhận phiên bản mới nhất | Không | **Có** |
| `REVISION_REQUESTED` | Buyer yêu cầu chỉnh sửa, chờ Supplier cập nhật và gửi phiên bản mới | **Có** | Không |
| `CONFIRMED` | Buyer đã xác nhận; toàn bộ nội dung bị khóa để tạo Contract | Không | Không |
| `CANCELLED` | Term Sheet bị hủy do giao dịch nguồn bị hủy *(bổ sung theo BR-B4-15)* | Không | Không |

### 9.2. Trạng thái TermSheetVersion (`version_status`)

| Trạng thái | Ý nghĩa |
|---|---|
| `SUBMITTED` | Phiên bản mới nhất đang chờ Buyer xem xét |
| `SUPERSEDED` | Phiên bản cũ đã bị thay thế sau khi Buyer yêu cầu chỉnh sửa |
| `CONFIRMED` | Phiên bản chính thức được Buyer xác nhận và dùng làm căn cứ sinh `Contract` |

### 9.3. Trạng thái Contract (`status`)

| Trạng thái | Ý nghĩa | Chỉnh sửa trực tiếp? | Chuyển sang Fulfillment? |
|---|---|---|---|
| `PENDING_REVIEW` | Hợp đồng nháp mới được tạo và đang chờ hai bên xem xét | Không | Không |
| `PENDING_SIGNING` | Hợp đồng đang chờ hai bên bấm xác nhận ký kết trên hệ thống | Không | Không |
| `PARTIALLY_SIGNED` | Đã có một bên xác nhận hợp đồng, đang chờ bên còn lại xác nhận | Không | Không |
| `ACTIVE` | Cả hai bên đều đã xác nhận hợp đồng đã được ký kết; hợp đồng có hiệu lực | **Không** (chỉ qua `ContractAmendment`) | **Có** |
| `EXPIRED` | Hợp đồng hết thời hạn hiệu lực | Không | Không |
| `TERMINATED` | Hợp đồng chấm dứt trước hạn theo thỏa thuận hoặc điều kiện quy định | Không | Không |
| `CANCELLED` | Hợp đồng bị hủy trước khi đạt trạng thái `ACTIVE` | Không | Không |

### 9.4. Trạng thái xác nhận ký kết (`ContractSigning.signing_status`)

| Trạng thái trên `ContractSigning` (từng bên) | Trạng thái tổng hợp của hợp đồng | Ý nghĩa |
|---|---|---|
| Cả 2 bên `PENDING` | `PENDING` | Chưa có bên nào xác nhận hợp đồng |
| 1 bên `SIGNED`, 1 bên `PENDING` | `PARTIALLY_SIGNED` | Một bên đã xác nhận hợp đồng, bên còn lại chưa xác nhận |
| Cả 2 bên `SIGNED` | `SIGNED` (Hợp đồng → `ACTIVE`) | Cả Buyer và Supplier đều đã xác nhận hợp đồng đã được ký kết |
| Ít nhất 1 bên `REJECTED` | `REJECTED` | Một bên từ chối xác nhận hợp đồng |

## 10. Quy tắc nghiệp vụ

### 10.1. Danh sách quy tắc

Mã `BR-B4-01` → `BR-B4-22` tương ứng 1–1 với `BR-01` → `BR-22` trong tài liệu nguồn, thêm tiền tố `B4` để thống nhất quy ước toàn hệ thống.

| ID | Mã nguồn | Nhóm | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|---|
| BR-B4-01 | BR-01 | Transaction | Transaction chỉ được tạo khi giao dịch đã được xác nhận thành công từ một trong ba cơ chế B3.1, B3.2 hoặc B3.3 | FR-B4-01 |
| BR-B4-02 | BR-02 | Transaction | Mỗi Transaction phải xác định được cơ chế giao dịch nguồn thông qua `source_type` và `source_id` | FR-B4-01, B4-VAL03 |
| BR-B4-03 | BR-03 | Transaction | Transaction phải có Buyer, Supplier, Supply Lot và thông tin số lượng giao dịch hợp lệ | FR-B4-01, B4-VAL01 |
| BR-B4-04 | BR-04 | Transaction | Giá và số lượng giao dịch trong Transaction phải phản ánh đúng kết quả đã được xác nhận tại cơ chế nguồn | FR-B4-02 |
| BR-B4-05 | BR-05 | Transaction | Transaction và Term Sheet phải lưu lại thông tin giao dịch tại thời điểm xác nhận (`transaction_snapshot`) để tránh thay đổi dữ liệu lịch sử | FR-B4-02 |
| BR-B4-06 | BR-06 | Term Sheet | Term Sheet chỉ được tạo từ một Transaction hợp lệ | FR-B4-01, B4-VAL01 |
| BR-B4-07 | BR-07 | Term Sheet | Mỗi Transaction chỉ có tối đa một Term Sheet chính đang được xử lý | FR-B4-03, B4-VAL02 |
| BR-B4-08 | BR-08 | Term Sheet | Hệ thống tự động điền các thông tin đã có từ Transaction và các thực thể liên quan vào Term Sheet | FR-B4-02 |
| BR-B4-09 | BR-09 | Term Sheet | Supplier là bên chịu trách nhiệm bổ sung và chỉnh sửa các điều khoản thương mại còn thiếu (`additional_terms`) | FR-B4-06, FR-B4-07 |

| ID | Mã nguồn | Nhóm | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|---|
| BR-B4-10 | BR-10 | Term Sheet | Buyer không được trực tiếp chỉnh sửa nội dung Term Sheet; chỉ được xem, xác nhận hoặc yêu cầu Supplier chỉnh sửa kèm lý do | FR-B4-11 |
| BR-B4-11 | BR-11 | Term Sheet | Các thông tin cốt lõi của giao dịch đã được xác nhận (*Transaction Data*) không được chỉnh sửa trực tiếp trên Term Sheet | FR-B4-06, B4-VAL06 |
| BR-B4-12 | BR-12 | Term Sheet | Mỗi lần Supplier gửi lại Term Sheet sau yêu cầu chỉnh sửa phải tạo một phiên bản `TermSheetVersion` mới | FR-B4-09, FR-B4-10 |
| BR-B4-13 | BR-13 | Term Sheet | Buyer phải thực hiện xác nhận trên đúng phiên bản mới nhất của Term Sheet | FR-B4-12, B4-VAL10 |
| BR-B4-14 | BR-14 | Term Sheet | Mọi thao tác chỉnh sửa phiên bản và đánh giá của Buyer phải được ghi nhận để truy xuất lịch sử | FR-B4-09, FR-B4-13, FR-B4-14, FR-B4-15 |
| BR-B4-15 | BR-15 | Term Sheet | Nếu Transaction bị hủy trước khi Term Sheet được xác nhận, Term Sheet phải được chuyển sang trạng thái hủy (`CANCELLED`) tương ứng | FR-B4-26 |
| BR-B4-16 | BR-16 | Contract | Contract chỉ được tạo từ Term Sheet đã có trạng thái `CONFIRMED` | FR-B4-16, B4-VAL12 |
| BR-B4-17 | BR-17 | Contract | Contract phải tham chiếu chính xác đến phiên bản `TermSheetVersion` đã được Buyer xác nhận | FR-B4-16, B4-VAL12 |

| ID | Mã nguồn | Nhóm | Quy tắc | Yêu cầu liên quan |
|---|---|---|---|---|
| BR-B4-18 | BR-18 | Contract | Cả Buyer và Supplier đều phải xác nhận trên hệ thống rằng hợp đồng đã được ký kết (`ContractSigning.signing_status` = `SIGNED`) để hợp đồng chuyển sang `ACTIVE` | FR-B4-19, FR-B4-21, B4-VAL17 |
| BR-B4-19 | BR-19 | Contract | Hợp đồng chưa có đủ xác nhận của cả hai bên không được chuyển sang `ACTIVE` | FR-B4-20, B4-VAL17 |
| BR-B4-20 | BR-20 | Contract | Hợp đồng đã có hiệu lực (`ACTIVE`) không được chỉnh sửa trực tiếp | FR-B4-23, B4-VAL18 |
| BR-B4-21 | BR-21 | Contract | Mọi thay đổi sau khi hợp đồng có hiệu lực phải được quản lý thông qua phụ lục hoặc thỏa thuận sửa đổi (`ContractAmendment`) | FR-B4-24, B4-VAL19 |
| BR-B4-22 | BR-22 | Contract | Farmora chỉ lưu trữ hợp đồng và theo dõi trạng thái xác nhận ký kết của hai bên, không thẩm định pháp lý và không xử lý thanh toán | FR-B4-18, FR-B4-19 |

### 10.2. Xử lý tình huống ngoại lệ

| Tình huống | Cách xử lý của hệ thống và quy trình | Tham chiếu |
|---|---|---|
| `Transaction` thiếu dữ liệu bắt buộc | Không tạo Term Sheet hoàn chỉnh; đánh dấu thông tin còn thiếu và gửi cảnh báo để xử lý ngoại lệ | B4.1-E1, FR-B4-04 |
| Sự kiện tạo Term Sheet gửi trùng cho `Transaction` đã có Term Sheet | Không tạo bản ghi mới; trả về và tiếp tục xử lý Term Sheet hiện có | B4.1-A1, FR-B4-03 |
| Supplier chưa bổ sung đủ thông tin | Cho phép lưu nháp, giữ trạng thái `PENDING_SUPPLIER_INPUT` (hoặc `REVISION_REQUESTED`) | B4.2-A1, FR-B4-08 |
| Supplier gửi dữ liệu không hợp lệ / thiếu mục bắt buộc | Chặn gửi, hiển thị lỗi chi tiết từng mục và yêu cầu chỉnh sửa | B4.2-E1, FR-B4-09 |
| Supplier không hoàn thiện đúng thời hạn | Gửi thông báo nhắc nhở tự động và đánh dấu giao dịch cần Coordinator theo dõi | FR-B4-27 |
| Buyer yêu cầu chỉnh sửa điều khoản thương mại | Bắt buộc nhập lý do; đánh dấu version cũ `SUPERSEDED`, chuyển Term Sheet sang `REVISION_REQUESTED` và thông báo Supplier | FR-B4-13 |
| Supplier không đồng ý với yêu cầu chỉnh sửa của Buyer | Không tự động xác nhận; hai bên tiếp tục trao đổi qua các phiên bản hoặc yêu cầu Coordinator hỗ trợ theo quy trình ngoại lệ | B4.3-A2 |
| Một bên yêu cầu đổi đơn giá, số lượng hoặc Supply Lot đã xác nhận | Chặn chỉnh sửa trên Term Sheet; hướng dẫn chuyển sang quy trình điều chỉnh hoặc hủy giao dịch riêng | B4.2-A2, B4.3-A1, BR-B4-11 |

| Tình huống | Cách xử lý của hệ thống và quy trình | Tham chiếu |
|---|---|---|
| `Transaction` bị hủy | Tự động hủy Term Sheet / Contract nếu chưa có hiệu lực; nếu đã xác nhận/hiệu lực thì xử lý theo quy định chấm dứt giao dịch | FR-B4-26, BR-B4-15 |
| Tạo `Contract Draft` thất bại | Ghi nhận lỗi kỹ thuật và cho phép thực hiện lại (retry) mà không tạo bản ghi `Contract` trùng lặp | B4.4-A1, FR-B4-17 |
| Mới có một bên xác nhận hợp đồng | Giữ trạng thái `PARTIALLY_SIGNED` và nhắc bên còn lại | FR-B4-20 |
| Một bên từ chối xác nhận hợp đồng | Ghi nhận `ContractSigning` = `REJECTED`, thông báo bên còn lại và Coordinator để hủy hoặc xử lý ngoại lệ | B4.4-A2, FR-B4-22 |
| Hợp đồng đang `ACTIVE` cần thay đổi điều khoản | Tạo bản ghi `ContractAmendment` và hai bên cùng xác nhận | B4.4-A3, FR-B4-24 |

### 10.3. Điều kiện hoàn tất B4

B4 hoàn tất đối với một `Transaction` khi **đồng thời** đáp ứng:

1. `TermSheet` của `Transaction` đã được Supplier hoàn thiện và được Buyer xác nhận (`status` = `CONFIRMED`).
2. Có đúng một `TermSheetVersion` ở trạng thái `CONFIRMED` kèm bản ghi `TermSheetReview` (`review_result` = `CONFIRMED`).
3. `Contract` đã được khởi tạo từ đúng `term_sheet_version_id` đó.
4. Cả Buyer và Supplier đều đã xác nhận hợp đồng đã được ký kết trên hệ thống (`ContractSigning.signing_status` = `SIGNED` cho cả hai vai trò).
5. `Contract.status` = `ACTIVE` (đã ghi nhận `activated_at`) và `Transaction.status` = `ACTIVE`.

Sau khi hoàn tất B4, giao dịch đủ điều kiện chuyển sang **B5 – Fulfillment Management**.

## 11. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-B4-01 | Toàn vẹn & Idempotency | Cơ chế lắng nghe sự kiện `Transaction` và khởi tạo `TermSheet` / `Contract` phải idempotent và an toàn đồng thời (dùng ràng buộc duy nhất ở CSDL kết hợp khóa giao dịch), đảm bảo không bao giờ sinh 2 Term Sheet hoặc 2 Contract đang hoạt động cho cùng một `Transaction` |
| NFR-B4-02 | Bất biến dữ liệu lịch sử | `transaction_snapshot`, các bản ghi `TermSheetVersion` đã gửi, `TermSheetReview` và nội dung `Contract` ở trạng thái `ACTIVE` không được phép sửa hoặc xóa vật lý |
| NFR-B4-03 | Phân quyền & Bảo mật | Chỉ Buyer, Supplier của giao dịch và Coordinator được phân quyền mới xem và tải được Term Sheet, Contract và phụ lục hợp đồng; đường dẫn tải tệp phải được kiểm soát quyền truy cập (signed URL) |
| NFR-B4-04 | Kiểm toán (Auditability) | Mọi thay đổi trạng thái của Term Sheet, Contract, ContractSigning và ContractAmendment phải ghi nhận chính xác `user_id` thực hiện và dấu thời gian chuẩn |
| NFR-B4-05 | Lưu trữ tài liệu | Tệp hợp đồng (`contract_file_url`), lịch sử xác nhận của hai bên và phụ lục hợp đồng phải được lưu trữ bền vững, toàn vẹn để phục vụ nghiệm thu ở B6, đối soát ở B7 và xử lý tranh chấp |
| NFR-B4-06 | Hiệu năng | Việc khởi tạo tự động `TermSheet` sau khi `Transaction` được xác nhận và việc sinh `Contract Draft` sau khi `TermSheet` được xác nhận hoàn tất trong thời gian phản hồi mục tiêu (ví dụ ≤ 5 giây) |

## 12. Tiêu chí nghiệm thu

Định dạng: **Given** (bối cảnh) · **When** (hành động) · **Then** (kết quả mong đợi).

### 12.1. B4.1 – Khởi tạo bản nháp Term Sheet

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B4-01 | FR-B4-01, FR-B4-02, FR-B4-05 | **Given** một giao dịch từ B3.1, B3.2 hoặc B3.3 vừa tạo bản ghi `Transaction` hợp lệ ở trạng thái `CONFIRMED` · **When** hệ thống xử lý sự kiện tạo Term Sheet · **Then** một `TermSheet` mới được tạo với `term_sheet_code` duy nhất, `status` = `PENDING_SUPPLIER_INPUT`, `transaction_snapshot` chứa đúng số lượng, đơn giá, Supply Lot, Buyer, Supplier của `Transaction`, `Transaction.status` chuyển sang `PENDING_TERM_SHEET` và Supplier nhận được thông báo |
| AC-B4-02 | FR-B4-02 | **Given** `Transaction` đã xác nhận giá 28.000 VNĐ/kg cho 3.000 kg từ `LOT-001`, sau đó `LOT-001` cập nhật giá chào bán phần còn lại lên 30.000 VNĐ/kg · **When** Term Sheet được tạo · **Then** `transaction_snapshot` trên Term Sheet vẫn ghi nhận đúng 28.000 VNĐ/kg và 3.000 kg theo `Transaction` |
| AC-B4-03 | FR-B4-03 | **Given** `Transaction` TX-01 đã có một `TermSheet` đang ở `PENDING_SUPPLIER_INPUT` · **When** sự kiện yêu cầu tạo Term Sheet cho TX-01 được gửi lặp lại · **Then** hệ thống không tạo bản ghi `TermSheet` thứ hai và giữ nguyên `TermSheet` hiện có |
| AC-B4-04 | FR-B4-04 | **Given** `Transaction` chưa có thông tin chi tiết về quy trình nghiệm thu và lịch thanh toán · **When** Term Sheet được khởi tạo · **Then** hệ thống đánh dấu các trường này ở vùng `additional_terms` là cần Supplier bổ sung, không tự điền giá trị giả định |

### 12.2. B4.2 – Hoàn thiện Term Sheet

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B4-05 | FR-B4-06 | **Given** Supplier mở Term Sheet ở `PENDING_SUPPLIER_INPUT` · **When** thử chỉnh sửa đơn giá, số lượng hoặc Supply Lot trong vùng *Transaction Data* · **Then** giao diện và API đều từ chối vì các trường này ở chế độ chỉ đọc |
| AC-B4-06 | FR-B4-07, FR-B4-08 | **Given** Supplier mới nhập được 3/7 nhóm điều khoản bắt buộc · **When** chọn Lưu nháp · **Then** hệ thống lưu thành công dữ liệu đã nhập, giữ trạng thái `PENDING_SUPPLIER_INPUT` và chưa tạo `TermSheetVersion` |
| AC-B4-07 | FR-B4-09 | **Given** Supplier bỏ trống điều khoản Thanh toán (`settlement`) · **When** chọn Gửi cho Buyer xem xét · **Then** hệ thống chặn gửi, giữ trạng thái hiện tại và báo lỗi thiếu điều khoản Thanh toán (B4-VAL07) |
| AC-B4-08 | FR-B4-09 | **Given** Supplier đã điền hợp lệ đủ các nhóm điều khoản bắt buộc · **When** chọn Gửi cho Buyer xem xét lần đầu · **Then** `TermSheet.version_number` = 1, bản ghi `TermSheetVersion` số 1 được tạo (`version_status` = `SUBMITTED`), `TermSheet.status` = `PENDING_BUYER_REVIEW` và Buyer nhận thông báo |

### 12.3. B4.3 – Xem xét và xác nhận Term Sheet

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B4-09 | FR-B4-11 | **Given** Buyer mở Term Sheet ở `PENDING_BUYER_REVIEW` · **When** Buyer thử sửa trực tiếp nội dung điều khoản vận chuyển trên biểu mẫu hoặc qua API · **Then** hệ thống từ chối thao tác (B4-VAL04) |
| AC-B4-10 | FR-B4-13 | **Given** Term Sheet đang ở `PENDING_BUYER_REVIEW` (Version 1) · **When** Buyer chọn Yêu cầu chỉnh sửa và nhập lý do "Cần bổ sung thời hạn nghiệm thu 24h" · **Then** `TermSheetReview` (`REVISION_REQUESTED`) được lưu, Version 1 chuyển sang `SUPERSEDED`, `TermSheet.status` = `REVISION_REQUESTED` và Supplier nhận thông báo |
| AC-B4-11 | FR-B4-13 | **Given** Buyer chọn Yêu cầu chỉnh sửa · **When** để trống `review_comment` · **Then** hệ thống từ chối và yêu cầu nhập lý do (B4-VAL11) |
| AC-B4-12 | FR-B4-09, FR-B4-10, FR-B4-12 | **Given** Term Sheet ở `REVISION_REQUESTED` sau Version 1 · **When** Supplier cập nhật điều khoản, nhập `change_reason` và gửi lại · **Then** `TermSheetVersion` số 2 được tạo (`SUBMITTED`), `TermSheet.version_number` = 2, `status` = `PENDING_BUYER_REVIEW` và Buyer chỉ có thể xác nhận trên Version 2 |
| AC-B4-13 | FR-B4-14 | **Given** Buyer đang xem phiên bản mới nhất (Version 2) ở `PENDING_BUYER_REVIEW` · **When** Buyer chọn Xác nhận · **Then** `TermSheetReview` (`CONFIRMED`) được tạo, Version 2 chuyển sang `CONFIRMED`, `TermSheet.status` = `CONFIRMED`, `confirmed_at` được ghi nhận và quy trình tạo Contract Draft (B4.4) được kích hoạt |

### 12.4. B4.4 – Khởi tạo và xác nhận hợp đồng

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B4-14 | FR-B4-16, FR-B4-17 | **Given** `TermSheet` vừa chuyển sang `CONFIRMED` tại Version 2 · **When** hệ thống thực thi B4.4 · **Then** đúng một bản ghi `Contract` được tạo với `contract_code` duy nhất, `term_sheet_version_id` trỏ đúng vào Version 2, `contract_file_url` được sinh có đủ 9 nhóm nội dung và 2 bản ghi `ContractSigning` (`BUYER`, `SUPPLIER`) ở trạng thái `PENDING` |
| AC-B4-15 | FR-B4-19, FR-B4-20 | **Given** `Contract` vừa được tạo · **When** Supplier bấm xác nhận hợp đồng trên hệ thống trong khi Buyer chưa xác nhận · **Then** `ContractSigning` của Supplier chuyển sang `SIGNED` (ghi nhận `signed_at`, `confirmed_at`) và `Contract.status` chuyển sang `PARTIALLY_SIGNED` (chưa `ACTIVE`) |
| AC-B4-16 | FR-B4-21 | **Given** `Contract` đang ở `PARTIALLY_SIGNED` (Supplier đã xác nhận `SIGNED`) · **When** Buyer bấm xác nhận hợp đồng trên hệ thống · **Then** `ContractSigning` của Buyer chuyển sang `SIGNED`, hợp đồng được xác lập là đã được hai bên ký kết, `Contract.status` chuyển sang `ACTIVE`, `activated_at` được ghi nhận, `Transaction.status` chuyển sang `ACTIVE` và hai bên nhận thông báo |
| AC-B4-17 | FR-B4-22 | **Given** `Contract` đang chờ xác nhận · **When** Buyer chọn Từ chối xác nhận hợp đồng kèm lý do · **Then** `ContractSigning` của Buyer chuyển sang `REJECTED`, `Contract` không chuyển sang `ACTIVE` và Supplier/Coordinator nhận thông báo |
| AC-B4-18 | FR-B4-23, FR-B4-24 | **Given** `Contract` đã ở trạng thái `ACTIVE` · **When** một bên thử sửa trực tiếp điều khoản trên `Contract` · **Then** hệ thống từ chối (B4-VAL18); khi tạo bản ghi `ContractAmendment` thì hệ thống cho phép lưu và liên kết với `Contract` |

| ID | Yêu cầu | Tiêu chí nghiệm thu |
|---|---|---|
| AC-B4-19 | FR-B4-25, FR-B4-26 | **Given** một người dùng không phải Buyer, Supplier của giao dịch hoặc Coordinator · **When** truy cập Term Sheet hoặc Contract · **Then** hệ thống từ chối quyền truy cập |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định

| ID | Giả định |
|---|---|
| A-01 | Mã quy trình trong bộ BRD được đánh là **B4** (tiếp theo `B3 – Cơ chế giao dịch và thị trường`); trong đó các cơ chế `B2`, `B3`, `B4` của văn bản mô tả gốc tương ứng chính xác với `B3.1 Buyer-led Procurement`, `B3.2 Supplier-led Auction` và `B3.3 Agricultural Order Matching` |
| A-02 | Khi khởi tạo Term Sheet ở B4.1, hệ thống có thể gợi ý sẵn (pre-fill) thông tin đóng gói, bảo quản, vận chuyển đã khai báo trên `SupplyLot` / `SupplyLotTerms` vào vùng `additional_terms` để giảm thao tác nhập lại cho Supplier |
| A-03 | Ở lần gửi đầu tiên (Version 1), `change_reason` của `TermSheetVersion` có thể tự động gán là `"Khởi tạo và gửi Term Sheet lần đầu"`; từ Version 2 trở đi (sau `REVISION_REQUESTED`), Supplier bắt buộc nhập `change_reason` |
| A-04 | Cả 7 nhóm điều khoản vận hành trong `additional_terms` (`packaging`, `storage`, `transportation`, `inspection`, `acceptance`, `rejection`, `settlement`) đều bắt buộc phải có nội dung trước khi gửi Buyer; nhóm `other_terms` là tùy chọn |
| A-05 | Bảng `TermSheetVersion` có trường `version_status` (`SUBMITTED`, `SUPERSEDED`, `CONFIRMED`) để thể hiện tường minh trạng thái từng phiên bản như mô tả tại mục 2.3 của tài liệu nguồn |
| A-06 | Ở bước B4.4, hai bên **không** cần tải hợp đồng xuống ký tay rồi tải lên lại; việc cả Buyer và Supplier bấm xác nhận trên hệ thống (`ContractSigning.signing_status` = `SIGNED`) được coi là hai bên đã hoàn tất ký kết hợp đồng. Các trường `signing_method` (mặc định `PLATFORM_CONFIRMATION`) và `signed_document_url` (nullable) trong `ContractSigning` vẫn được giữ trong cấu trúc dữ liệu để tương thích với mô hình thiết kế gốc |

### 13.2. Ràng buộc

| ID | Ràng buộc |
|---|---|
| C-01 | B4 hoàn toàn phụ thuộc vào việc phân hệ B3 tạo ra bản ghi `Transaction` hợp lệ ở trạng thái `CONFIRMED` |
| C-02 | Trong phạm vi MVP, Farmora không tích hợp nhà cung cấp chữ ký số (CA/e-Sign), không thẩm định pháp lý nội dung hợp đồng và không xử lý thanh toán trực tuyến |
| C-03 | Dữ liệu giao dịch cốt lõi (*Transaction Data*) bị khóa xuyên suốt B4; mọi nhu cầu thay đổi giá, số lượng hoặc lô hàng phải quay về quy trình hủy/điều chỉnh giao dịch |

### 13.3. Vấn đề mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-01 | Cấu trúc chi tiết (JSON Schema) của `additional_terms` gồm những trường con có cấu trúc nào (ví dụ: tỷ lệ % đặt cọc, số ngày thanh toán, ngưỡng % hao hụt cho phép khi nghiệm thu) để B5/B6/B7 có thể đọc tự động bằng máy thay vì chỉ lưu văn bản tự do? | Mục 7.2, 8.4 và tích hợp sang B6 (Inspection), B7 (Settlement) |
| Q-02 | Có giới hạn số lần Buyer yêu cầu chỉnh sửa Term Sheet (`REVISION_REQUESTED`) tối đa trước khi chuyển Coordinator hỗ trợ hoặc cho phép hủy giao dịch không? | B4.3, B4.3-A2 |
| Q-03 | Thời hạn tối đa (SLA/timeout) để Supplier hoàn thiện Term Sheet (B4.2), Buyer xem xét Term Sheet (B4.3) và hai bên xác nhận hợp đồng (B4.4) là bao lâu? Quá hạn chỉ nhắc nhở hay tự động hủy và giải phóng hàng trên Supply Lot? | FR-B4-27, đồng bộ số lượng `SupplyLot` ở B2 |
| Q-04 | Khi `TermSheet` hoặc `Contract` bị `CANCELLED` (do một bên từ chối xác nhận hợp đồng hoặc quá hạn), số lượng đang ở trạng thái `IN_TRANSACTION` trên `SupplyLot` sẽ được hoàn trả về `available_quantity` tự động hay cần Coordinator duyệt? | B4.4-A2, FR-B4-26, B2 mục 9.1 |
| Q-05 | Sau khi Buyer đã xác nhận Term Sheet ở B4.3, hệ thống có tự động ghi nhận luôn xác nhận hợp đồng của Buyer ở B4.4 hay vẫn yêu cầu cả Buyer và Supplier bấm xác nhận lần cuối trên bản `Contract Draft`? (Hiện tại tài liệu đang thiết kế theo hướng cả hai bên đều bấm xác nhận trên `Contract Draft`) | Mục 7.4, BR-B4-18 |

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-06 | Quy trình phê duyệt `ContractAmendment` trong MVP: một bên tạo nội dung phụ lục và bên còn lại bấm xác nhận (`APPROVED`) trên hệ thống tương tự như xác nhận hợp đồng chính? | FR-B4-24, mục 8.9 |
