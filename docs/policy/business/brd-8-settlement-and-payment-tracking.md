---
# Generated from farmora_docs/analysis/8. analysis_settlement_and_payment_tracking.md by ai/scripts/sync_farmora_docs.py. Do not edit here.
id: brd-8-settlement-and-payment-tracking
title: "Quy trình B8. Đối soát và theo dõi thanh toán"
audience: [coordinator, admin]
lang: vi
version: "1.0"
effective_date: 2026-11-21
status: "Draft – chờ review"
---

# Quy trình B8. Đối soát và theo dõi thanh toán

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả các yêu cầu nghiệp vụ của quy trình **B8 – Đối soát và theo dõi thanh toán (Settlement & Payment Tracking)** trên nền tảng Farmora. Đây là bước khép kín vòng đời thực thi giao dịch nông sản trên hệ thống, làm cơ sở thống nhất giữa nghiệp vụ, đội phát triển và đội kiểm thử về:

- Cách Farmora tổng hợp dữ liệu từ giao dịch (`Transaction`), hợp đồng (`TermSheet` / `Contract`), kế hoạch vận chuyển (`TransportationPlan`) và kết quả giao nhận – nghiệm thu (`DeliveryRecord`, `AcceptanceRecord`, `DeliveryDiscrepancy`) từ các bước B3 → B7.
- Cách tính toán giá trị hàng hóa thực tế được chấp nhận (`gross_amount`), ghi nhận các khoản điều chỉnh tăng/giảm (`SettlementAdjustment`) và xác định giá trị đối soát cuối cùng (`settlement_amount`) trên bản đối soát (`Settlement`).
- Quy trình Buyer và Supplier đối chiếu, yêu cầu điều chỉnh (nếu có) và xác nhận hai chiều đối với kết quả đối soát.
- Cách khởi tạo và quản lý một hoặc nhiều nghĩa vụ thanh toán (`PaymentObligation`) theo tiến độ/điều khoản thanh toán đã thỏa thuận trong hợp đồng.
- Quy trình Buyer khai báo các lần thanh toán thực tế (`PaymentRecord`) kèm chứng từ (`PaymentEvidence`), và Supplier kiểm tra, xác nhận đã nhận tiền để hoàn tất nghĩa vụ tài chính của giao dịch.

### 1.2. Bối cảnh nghiệp vụ

Trong thương mại nông sản B2B, giá trị thanh toán thực tế hiếm khi chỉ đơn thuần bằng số lượng ký kết ban đầu nhân với đơn giá trên hợp đồng. Sau quá trình vận chuyển (B5–B6) và kiểm nhận tại kho (B7), khối lượng thực tế được Buyer chấp nhận (`accepted_quantity`) có thể chênh lệch so với khối lượng đặt mua, kèm theo các thỏa thuận giảm trừ chất lượng (`QUALITY_ADJUSTMENT`), chi phí vận chuyển phát sinh (`TRANSPORTATION_COST`) hoặc chiết khấu thương mại (`DISCOUNT`).

Trong mô hình hoạt động của Farmora:

1. **Farmora không tham gia vào dòng tiền và không phải cổng thanh toán**: Việc chuyển tiền thực tế diễn ra trực tiếp giữa Buyer và Supplier qua ngân hàng hoặc phương thức thanh toán bên ngoài nền tảng. Farmora đóng vai trò là hệ thống sổ cái đối soát (*Settlement Ledger*) và theo dõi công nợ – thanh toán minh bạch giữa hai bên.
2. **Cơ chế xác nhận kép (Dual Confirmation) cho cả Đối soát và Thanh toán**:
   - Bản đối soát (`Settlement`) chỉ có hiệu lực tạo nghĩa vụ thanh toán chính thức khi **cả Buyer và Supplier** cùng xác nhận.
   - Nghĩa vụ thanh toán (`PaymentObligation`) không tự động chuyển sang trạng thái hoàn tất (`PAID`) chỉ vì Buyer tải lên ảnh chụp ủy nhiệm chi; **Supplier bắt buộc phải xác nhận đã nhận tiền** trên từng bản ghi thanh toán (`PaymentRecord`) để đảm bảo tính xác thực.
3. **Hỗ trợ thanh toán nhiều đợt và tách biệt khoản tranh chấp**: Một bản đối soát có thể sinh ra một hoặc nhiều đợt/nghĩa vụ thanh toán (`PaymentObligation`). Nếu từ B7 vẫn còn phần hàng hóa hoặc khoản điều chỉnh đang tranh chấp (`DISPUTED`), hai bên vẫn có thể đối soát và thanh toán cho phần giá trị đã thống nhất, trong khi phần tranh chấp được ghi nhận và theo dõi riêng.

### 1.3. Vị trí của B8 trong chuỗi quy trình Farmora

## 2. Mục tiêu nghiệp vụ

| Mã mục tiêu | Mục tiêu nghiệp vụ | Giá trị mang lại |
|---|---|---|
| **BO-01** | Tự động tổng hợp dữ liệu đã xác nhận từ `Transaction`, `Contract`, `AcceptanceRecord` và `DeliveryDiscrepancy` để lập hồ sơ đối soát | Loại bỏ sai sót nhập liệu thủ công và đảm bảo tính nhất quán xuyên suốt từ lúc chốt đơn đến lúc thanh toán |
| **BO-02** | Chuẩn hóa công thức tính giá trị đối soát (`Gross Amount`, `Additional Charges`, `Total Deductions`, `Settlement Amount`) và quản lý chi tiết từng khoản điều chỉnh (`SettlementAdjustment`) | Minh bạch hóa cách tính số tiền phải trả cuối cùng, mọi khoản cộng/trừ đều có căn cứ và sự đồng thuận của hai bên |
| **BO-03** | Thiết lập quy trình đối chiếu và xác nhận đối soát hai chiều giữa Buyer và Supplier | Đảm bảo hai bên thống nhất tuyệt đối về con số công nợ trước khi bước vào giai đoạn thanh toán |
| **BO-04** | Quản lý rõ ràng các nghĩa vụ thanh toán (`PaymentObligation`) theo số tiền, hạn thanh toán (`due_date`), số tiền đã trả (`paid_amount`) và số tiền còn lại (`outstanding_amount`) | Hỗ trợ linh hoạt cả thanh toán một lần và thanh toán nhiều đợt, giúp hai bên chủ động theo dõi tiến độ công nợ và hạn thanh toán |
| **BO-05** | Lưu trữ đầy đủ lịch sử các lần thanh toán (`PaymentRecord`) kèm chứng từ (`PaymentEvidence`) với cơ chế Buyer khai báo – Supplier xác nhận nhận tiền | Tạo bộ hồ sơ bằng chứng tài chính hoàn chỉnh để tra cứu, kiểm toán và khép kín vòng đời giao dịch trên Farmora |

## 3. Phạm vi

### 3.1. Trong phạm vi (In Scope)

- Tổng hợp dữ liệu giao dịch từ B3 (`Transaction`), B4 (`TermSheet`, `Contract`), B5 (`TransportationPlan`) và B7 (`DeliveryRecord`, `AcceptanceRecord`, `DeliveryDiscrepancy`).
- Tính toán giá trị hàng hóa cơ bản (`gross_amount`) dựa trên tổng khối lượng được chấp nhận (`accepted_quantity`) và đơn giá đã thống nhất (`agreed_price`).
- Cho phép ghi nhận, chỉnh sửa và xác nhận các khoản điều chỉnh tăng/giảm (`SettlementAdjustment`): chi phí vận chuyển, chi phí bổ sung, giảm trừ chất lượng, điều chỉnh số lượng, chiết khấu và điều chỉnh khác.
- Tính toán giá trị đối soát cuối cùng (`settlement_amount`) và hỗ trợ luồng hai bên Buyer – Supplier xem xét, yêu cầu chỉnh sửa hoặc xác nhận bản đối soát (`Settlement`).
- Khởi tạo và theo dõi một hoặc nhiều nghĩa vụ thanh toán (`PaymentObligation`) từ bản đối soát đã xác nhận, bao gồm hạn thanh toán, phương thức thanh toán, số tiền đã thanh toán và số tiền còn phải thanh toán.
- Cho phép Buyer khai báo từng lần thanh toán thực tế (`PaymentRecord`) kèm mã tham chiếu ngân hàng và chứng từ thanh toán (`PaymentEvidence`).
- Cho phép Supplier kiểm tra chứng từ và xác nhận đã nhận tiền (hoặc báo cáo sai lệch/tranh chấp thông tin thanh toán).
- Nhắc hạn thanh toán sắp đến hạn / quá hạn (`OVERDUE`) và xác nhận hoàn tất toàn bộ nghĩa vụ tài chính của giao dịch.

### 3.2. Ngoài phạm vi (Out of Scope)

- Trực tiếp xử lý giao dịch chuyển tiền hoặc giữ tiền ký quỹ (Escrow).
- Tích hợp cổng thanh toán trực tuyến (Payment Gateway) hoặc API ngân hàng (Open Banking).
- Quản lý số dư hoặc tài khoản ngân hàng của Buyer và Supplier trên hệ thống.
- Tự động thu tiền, trích nợ tự động hoặc chuyển tiền giữa các bên.
- Tự động xác minh tính xác thực của ủy nhiệm chi / sao kê ngân hàng với hệ thống ngân hàng.
- Tự động phán quyết mức tiền phạt vi phạm hợp đồng hoặc mức bồi thường thiệt hại.
- Thực hiện nghiệp vụ hạch toán kế toán nội bộ, kê khai thuế hoặc phát hành hóa đơn điện tử (e-Invoice) thay cho doanh nghiệp.

## 4. Các bên liên quan và tác nhân

| Tác nhân | Vai trò trong quy trình B8 |
|---|---|
| **Buyer** | Kiểm tra bảng tổng hợp đối soát và các khoản điều chỉnh; đề xuất hoặc xác nhận khoản điều chỉnh; xác nhận bản đối soát (`Settlement`); theo dõi nghĩa vụ và thời hạn thanh toán (`PaymentObligation`); thực hiện chuyển tiền bên ngoài hệ thống và cập nhật bản ghi thanh toán (`PaymentRecord`) kèm chứng từ (`PaymentEvidence`). |
| **Supplier** | Kiểm tra bảng tổng hợp đối soát; đề xuất hoặc xác nhận các khoản điều chỉnh; xác nhận bản đối soát (`Settlement`); theo dõi khoản phải thu; kiểm tra thông tin và chứng từ thanh toán do Buyer cập nhật; xác nhận đã nhận tiền cho từng lần thanh toán và xác nhận hoàn tất nghĩa vụ tài chính. |
| **Coordinator** | Hỗ trợ Buyer và Supplier khi phát sinh bất đồng về khoản điều chỉnh đối soát (`DISPUTED`) hoặc sai lệch thông tin thanh toán cần điều phối viên can thiệp hướng dẫn. |
| **Farmora System** | Tự động tổng hợp dữ liệu từ B3/B4/B5/B7; tính toán `gross_amount`, `additional_charges`, `total_deductions`, `settlement_amount`; quản lý trạng thái xác nhận hai chiều; khởi tạo `PaymentObligation`; tính toán số dư `paid_amount` và `outstanding_amount`; gửi cảnh báo nhắc hạn/quá hạn (`OVERDUE`) và cập nhật trạng thái hoàn tất tài chính của giao dịch. |

## 5. Thuật ngữ

| Thuật ngữ | Định nghĩa |
|---|---|
| **Settlement** | Bản đối soát giá trị giao dịch trên Farmora, tổng hợp giá trị hàng hóa nghiệm thu, các khoản cộng/trừ và số tiền thanh toán cuối cùng cần được Buyer và Supplier xác nhận. |
| **Gross Amount** | Giá trị hàng hóa cơ bản trước điều chỉnh, được tính bằng $\text{Accepted Quantity} \times \text{Unit Price}$. |
| **Settlement Adjustment** | Khoản điều chỉnh làm tăng (`Additional Charges`) hoặc làm giảm (`Agreed Deductions`) giá trị đối soát, được ghi nhận dựa trên thỏa thuận giữa Buyer và Supplier hoặc điều khoản hợp đồng. |
| **Settlement Amount** | Giá trị đối soát cuối cùng mà Buyer có nghĩa vụ thanh toán cho Supplier: $\text{Gross Amount} + \text{Additional Charges} - \text{Total Deductions}$. |
| **Payment Obligation** | Nghĩa vụ thanh toán cụ thể được xác lập từ bản đối soát đã xác nhận, quy định rõ bên trả (`Payer`), bên nhận (`Payee`), số tiền phải trả, hạn thanh toán (`Due Date`) và phương thức thanh toán. |
| **Payment Record** | Bản ghi một lần thanh toán thực tế do Buyer khai báo trên hệ thống sau khi chuyển tiền bên ngoài nền tảng, chờ Supplier xác nhận đã nhận tiền. |
| **Payment Evidence** | Chứng từ minh chứng cho một lần thanh toán (ảnh chụp màn hình chuyển khoản, ủy nhiệm chi, giấy báo nợ/báo có, biên lai thu tiền) đính kèm vào `PaymentRecord`. |

## 6. Tổng quan quy trình

### 6.1. Sơ đồ luồng nghiệp vụ tổng thể

### 6.2. Sơ đồ trình tự tương tác (Sequence Diagram)

### 6.3. Tóm tắt các bước quy trình

| Bước | Tên bước | Tác nhân chính | Đầu vào | Đầu ra |
|---|---|---|---|---|
| **B8.1** | Tổng hợp dữ liệu giao dịch (*Transaction Data Consolidation*) | Farmora System | `Transaction`, `TermSheet` / `Contract`, `TransportationPlan`, `DeliveryRecord`, `AcceptanceRecord`, `DeliveryDiscrepancy` | Hồ sơ dữ liệu gốc đã tổng hợp sẵn sàng để tính đối soát |
| **B8.2** | Xác định giá trị đối soát (*Settlement Calculation*) | Farmora System, Buyer, Supplier | Tổng `accepted_quantity`, `agreed_price`, các thỏa thuận điều chỉnh | Bản ghi `Settlement` kèm danh sách `SettlementAdjustment` và giá trị `settlement_amount` |
| **B8.3** | Đối chiếu và xác nhận kết quả (*Settlement Review & Confirmation*) | Buyer, Supplier | Bản đối soát `Settlement` ở trạng thái `PENDING_CONFIRMATION` | Bản đối soát `Settlement` được cả hai bên xác nhận (`CONFIRMED`) |
| **B8.4** | Ghi nhận nghĩa vụ thanh toán (*Payment Obligation Recording*) | Farmora System, Buyer, Supplier | `Settlement` (`CONFIRMED`), điều khoản thanh toán trong `Contract` / `TermSheet` | Một hoặc nhiều bản ghi `PaymentObligation` (`PENDING`) |
| **B8.5** | Cập nhật và theo dõi trạng thái thanh toán (*Payment Status Tracking*) | Buyer, Supplier | `PaymentObligation`, thông tin chuyển tiền thực tế bên ngoài hệ thống | Bản ghi `PaymentRecord` (`CONFIRMED`), `PaymentEvidence` và cập nhật `paid_amount`, `outstanding_amount` |
| **B8.6** | Xác nhận hoàn tất nghĩa vụ tài chính (*Payment Completion Confirmation*) | Supplier, Farmora System | Tất cả `PaymentObligation` và `PaymentRecord` của giao dịch | Toàn bộ `PaymentObligation` đạt trạng thái `PAID`, giao dịch hoàn tất nghĩa vụ tài chính |

## 7. Yêu cầu nghiệp vụ chi tiết

### 7.1. B8.1 – Tổng hợp dữ liệu giao dịch (Transaction Data Consolidation)

**Mục tiêu**

Tổng hợp đầy đủ các thông tin đã xác nhận từ những bước trước để làm cơ sở xác định giá trị giao dịch thực tế sau khi hoàn thành giao nhận và nghiệm thu.

**Mô tả nghiệp vụ**

Sau khi Buyer hoàn tất việc nghiệm thu ở B7 (`DeliveryRecord` ở trạng thái `CONFIRMED` hoặc `CONFIRMED_WITH_DISPUTE`), Farmora tự động thu thập và liên kết dữ liệu từ các nguồn:

| Nguồn dữ liệu | Thông tin được tổng hợp và sử dụng |
|---|---|
| **Transaction (B3)** | Mã giao dịch, sản phẩm, đơn giá đã thống nhất (`agreed_price`), đơn vị tiền tệ (`currency`), số lượng cam kết ban đầu và các điều khoản thương mại gốc. |
| **Term Sheet / Contract (B4)** | Điều khoản thanh toán (`Settlement terms`), phương thức thanh toán, thời hạn thanh toán, các đợt thanh toán và thỏa thuận thương mại/phụ lục hợp đồng (`ContractAmendment`). |
| **Transportation Plan (B5)** | Thỏa thuận phân chia trách nhiệm chi phí vận chuyển (`cost_responsible_party`) nếu hai bên thống nhất đưa chi phí vận chuyển vào giá trị đối soát. |
| **Delivery Record (B7)** | Tổng số lượng hàng hóa thực tế đã giao qua các chuyến hàng (`delivered_quantity`). |
| **Acceptance Record (B7)** | Tổng số lượng hàng hóa được Buyer chấp nhận (`accepted_quantity`) và tổng số lượng không được chấp nhận (`rejected_quantity`). |
| **Delivery Discrepancy (B7)** | Các sai lệch đã phát sinh cùng phương án xử lý thương mại đã thống nhất (`RESOLVED` / `CLOSED`) hoặc các khoản còn đang tranh chấp (`DISPUTED`). |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-01** | Hệ thống chỉ cho phép khởi tạo quy trình đối soát (`Settlement`) cho một `Transaction` khi giao dịch đó đã có kết quả giao nhận và nghiệm thu được xác nhận ở B7 (`DeliveryRecord` đạt `CONFIRMED` hoặc `CONFIRMED_WITH_DISPUTE`). |
| **FR-B8-02** | Hệ thống tự động trích xuất và hiển thị bảng tổng hợp dữ liệu đối soát từ `Transaction`, `Contract` và tất cả các `DeliveryRecord` / `AcceptanceRecord` thuộc giao dịch đó mà không cho phép sửa trực tiếp đơn giá gốc (`agreed_price`) hay khối lượng đã nghiệm thu (`accepted_quantity`). |
| **FR-B8-03** | Nếu giao dịch có các sai lệch từ B7 đã thống nhất phương án điều chỉnh thương mại (`COMMERCIAL_ADJUSTMENT` / `PAYMENT_ADJUSTMENT`), hệ thống hiển thị gợi ý các sai lệch đó để hai bên đưa vào danh sách khoản điều chỉnh đối soát (`SettlementAdjustment`). |
| **FR-B8-04** | Nếu giao dịch vẫn còn sai lệch ở trạng thái `DISPUTED` từ B7, hệ thống tách riêng thông tin khoản đang tranh chấp trên màn hình đối soát, không tự động gộp khối lượng bị từ chối/tranh chấp vào khối lượng tính tiền. |

### 7.2. B8.2 – Xác định giá trị đối soát (Settlement Calculation)

**Mục tiêu**

Xác định chính xác giá trị giao dịch thực tế dựa trên số lượng hàng hóa được nghiệm thu và các khoản điều chỉnh tăng/giảm đã được hai bên thống nhất.

**Mô tả nghiệp vụ**

Hệ thống thực hiện tính toán giá trị đối soát theo hai bước:

1. **Tính giá trị hàng hóa cơ bản trước điều chỉnh (`Gross Amount`)**:
   $$\text{Gross Amount} = \text{Accepted Quantity} \times \text{Unit Price}$$

2. **Cộng các khoản chi phí bổ sung và trừ các khoản giảm trừ đã thống nhất để ra giá trị đối soát cuối cùng (`Settlement Amount`)**:
   $$\text{Settlement Amount} = \text{Gross Amount} + \text{Additional Charges} - \text{Agreed Deductions}$$

**Phân loại các khoản điều chỉnh (`adjustment_type`)**

| Mã loại điều chỉnh | Nhóm tác động | Mô tả |
|---|---|---|
| `TRANSPORTATION_COST` | Cộng (`+`) hoặc Trừ (`-`) | Chi phí vận chuyển được tính cộng thêm hoặc khấu trừ vào nghĩa vụ thanh toán theo thỏa thuận giữa hai bên. |
| `ADDITIONAL_CHARGE` | Cộng (`+`) | Các khoản chi phí bổ sung hợp lệ khác đã được hai bên thống nhất (ví dụ: chi phí đóng gói đặc biệt, bốc xếp, bảo quản phát sinh). |
| `QUALITY_ADJUSTMENT` | Trừ (`-`) | Khoản giảm trừ giá trị do một phần hàng hóa có chất lượng thấp hơn cam kết nhưng được Buyer đồng ý nhận với mức giảm giá thỏa thuận ở B7. |
| `QUANTITY_ADJUSTMENT` | Cộng (`+`) hoặc Trừ (`-`) | Khoản điều chỉnh do sai lệch số lượng/hao hụt vượt dung sai được hai bên xác nhận. |
| `DISCOUNT` | Trừ (`-`) | Khoản chiết khấu thương mại hoặc giảm giá được Supplier đồng ý cho Buyer. |
| `OTHER_ADJUSTMENT` | Cộng (`+`) hoặc Trừ (`-`) | Các khoản điều chỉnh khác có căn cứ thỏa thuận hợp lệ giữa Buyer và Supplier. |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-05** | Hệ thống tự động tính `gross_amount` bằng tích số giữa tổng khối lượng được chấp nhận (`accepted_quantity`) từ các `AcceptanceRecord` của giao dịch và đơn giá đã thống nhất (`agreed_price`) trong `Transaction`. |
| **FR-B8-06** | Hệ thống cho phép Buyer hoặc Supplier thêm các khoản điều chỉnh (`SettlementAdjustment`) vào bản đối soát, bao gồm: loại điều chỉnh (`adjustment_type`), hướng điều chỉnh (cộng tăng chi phí hoặc trừ giảm trừ), số tiền (`amount > 0`), nội dung mô tả (`description`) và lý do/căn cứ thỏa thuận (`reason`). |
| **FR-B8-07** | Mỗi khoản điều chỉnh (`SettlementAdjustment`) phải ghi nhận trạng thái đồng thuận của cả hai bên (`agreed_by_buyer` và `agreed_by_supplier`). Chỉ những khoản điều chỉnh đã được cả hai bên đồng ý mới được chốt vào kết quả đối soát chính thức. |
| **FR-B8-08** | Hệ thống tự động tổng hợp tổng chi phí bổ sung (`additional_charges`), tổng khoản giảm trừ (`total_deductions`) và tính giá trị đối soát cuối cùng (`settlement_amount = gross_amount + additional_charges - total_deductions`) theo đúng đơn vị tiền tệ (`currency`) của giao dịch. |

### 7.3. B8.3 – Đối chiếu và xác nhận kết quả (Settlement Review & Confirmation)

**Mục tiêu**

Đảm bảo cả Buyer và Supplier kiểm tra, đối chiếu và thống nhất hoàn toàn về giá trị giao dịch thực tế cùng các khoản phải thanh toán trước khi xác lập công nợ chính thức.

**Mô tả nghiệp vụ**

Khi bản đối soát (`Settlement`) được lập xong và gửi đi (`PENDING_CONFIRMATION`), cả Buyer và Supplier cùng kiểm tra toàn bộ các chỉ số: khối lượng nghiệm thu, đơn giá, `gross_amount`, từng dòng `SettlementAdjustment`, `settlement_amount` và điều khoản thanh toán.

Mỗi bên có thể thực hiện một trong hai hành động:
- **Xác nhận kết quả đối soát**: Khi toàn bộ số liệu đã chính xác.
- **Yêu cầu điều chỉnh (`REVISION_REQUESTED`)**: Khi phát hiện sai lệch hoặc chưa đồng ý với một khoản điều chỉnh. Hệ thống ghi nhận nội dung yêu cầu chỉnh sửa và thông báo cho bên đối ứng để hai bên trao đổi, cập nhật lại.

Khi **cả Buyer và Supplier** đều đã xác nhận (`confirmed_by_buyer_at` và `confirmed_by_supplier_at` đều được ghi nhận), bản đối soát chuyển sang trạng thái `CONFIRMED`.

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-09** | Hệ thống hiển thị chi tiết bản đối soát cho Buyer và Supplier của giao dịch, bao gồm đầy đủ bảng kê số lượng nghiệm thu, đơn giá, danh sách các khoản điều chỉnh và tổng số tiền thanh toán cuối cùng. |
| **FR-B8-10** | Hệ thống cho phép Buyer hoặc Supplier gửi yêu cầu chỉnh sửa bản đối soát (`REVISION_REQUESTED`) kèm lý do cụ thể khi bản đối soát đang ở trạng thái `PENDING_CONFIRMATION`. |
| **FR-B8-11** | Khi có yêu cầu chỉnh sửa hoặc khi một khoản điều chỉnh bị thay đổi, hệ thống đặt lại trạng thái xác nhận của bên đối ứng để đảm bảo mọi thay đổi đều phải được hai bên xác nhận lại trên cùng một phiên bản số liệu. |
| **FR-B8-12** | Hệ thống ghi nhận thời điểm xác nhận riêng biệt của Buyer (`confirmed_by_buyer_at`) và của Supplier (`confirmed_by_supplier_at`). Bản đối soát chỉ chuyển sang trạng thái `CONFIRMED` và khóa chỉnh sửa trực tiếp khi cả hai bên đều đã xác nhận. |
| **FR-B8-13** | Trường hợp hai bên không thể đạt được thỏa thuận về số liệu đối soát, hệ thống cho phép đánh dấu bản đối soát sang trạng thái `DISPUTED` và thông báo cho Coordinator hỗ trợ. |

### 7.4. B8.4 – Ghi nhận nghĩa vụ thanh toán (Payment Obligation Recording)

**Mục tiêu**

Xác lập các nghĩa vụ thanh toán chính thức của Buyer đối với Supplier dựa trên bản đối soát đã xác nhận (`CONFIRMED`) và điều khoản thanh toán trong `TermSheet` / `Contract`.

**Mô tả nghiệp vụ**

Sau khi `Settlement` đạt trạng thái `CONFIRMED`, hệ thống khởi tạo một hoặc nhiều nghĩa vụ thanh toán (`PaymentObligation`) tùy theo cấu trúc đợt thanh toán đã thỏa thuận trong hợp đồng (ví dụ: thanh toán 100% một lần sau nghiệm thu, hoặc chia thành nhiều đợt theo mốc thời gian).

Các thông tin cần ghi nhận cho mỗi nghĩa vụ thanh toán:

| Thông tin | Mô tả | Bắt buộc |
|---|---|---|
| **Settlement** | Bản đối soát đã xác nhận liên quan (`settlement_id`) | Có |
| **Payer** | Bên có nghĩa vụ thanh toán (Buyer của giao dịch) | Có |
| **Payee** | Bên có quyền nhận thanh toán (Supplier của giao dịch) | Có |
| **Payment Amount** | Số tiền phải thanh toán của đợt/nghĩa vụ này | Có |
| **Currency** | Đơn vị tiền tệ (đồng nhất với `Settlement.currency`) | Có |
| **Payment Method** | Phương thức thanh toán đã thống nhất (chuyển khoản ngân hàng, tiền mặt...) | Có |
| **Payment Due Date** | Thời hạn thanh toán (`due_date`) | Có |
| **Payment Terms** | Ghi chú/điều khoản thanh toán bổ sung của đợt thanh toán | Không |

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-14** | Hệ thống chỉ cho phép tạo nghĩa vụ thanh toán (`PaymentObligation`) từ bản đối soát (`Settlement`) đã ở trạng thái `CONFIRMED`. |
| **FR-B8-15** | Hệ thống hỗ trợ tạo một hoặc nhiều `PaymentObligation` cho một `Settlement` (tương ứng với thanh toán một lần hoặc thanh toán nhiều đợt theo điều khoản trong `TermSheet` / `Contract`). |
| **FR-B8-16** | Hệ thống kiểm tra tổng số tiền phải thanh toán (`Σ payment_amount`) của các `PaymentObligation` đang hiệu lực thuộc cùng một `Settlement` phải khớp với `settlement_amount` của bản đối soát đó (trừ khi có ghi chú ngoại lệ hợp đồng rõ ràng). |
| **FR-B8-17** | Với mỗi `PaymentObligation`, hệ thống tự động theo dõi hai chỉ số dẫn xuất: số tiền đã thanh toán được xác nhận (`paid_amount`, khởi tạo bằng `0`) và số tiền còn phải thanh toán (`outstanding_amount = payment_amount - paid_amount`). |

### 7.5. B8.5 – Cập nhật và theo dõi trạng thái thanh toán (Payment Status Tracking)

**Mục tiêu**

Theo dõi minh bạch quá trình Buyer thực hiện thanh toán bên ngoài nền tảng và quá trình Supplier kiểm tra, xác nhận đã nhận tiền trên Farmora.

**Mô tả nghiệp vụ**

1. Khi Buyer thực hiện chuyển tiền cho Supplier bên ngoài hệ thống (qua ngân hàng hoặc phương thức đã thỏa thuận), Buyer đăng nhập vào Farmora và tạo bản ghi thanh toán (`PaymentRecord`) gắn với `PaymentObligation` tương ứng:
   - Nhập số tiền đã thanh toán (`amount`), thời điểm thanh toán (`payment_time`), phương thức thanh toán (`payment_method`) và mã giao dịch/tham chiếu ngân hàng (`reference_number`).
   - Tải lên chứng từ xác nhận thanh toán (`PaymentEvidence`) như ảnh chụp ủy nhiệm chi, biên lai chuyển khoản.
2. Hệ thống thông báo cho Supplier kiểm tra.
3. Supplier đối chiếu với tài khoản nhận tiền thực tế của mình:
   - Nếu đã nhận đúng số tiền: Supplier xác nhận bản ghi thanh toán (`CONFIRMED`). Hệ thống tự động cộng số tiền đó vào `paid_amount`, giảm `outstanding_amount` và cập nhật trạng thái `PaymentObligation` (`PARTIALLY_PAID` hoặc `PAID`).
   - Nếu chưa nhận được tiền hoặc số tiền/thông tin sai lệch: Supplier đánh dấu từ chối/sai lệch (`REJECTED` / `DISPUTED`) kèm lý do để Buyer kiểm tra và cập nhật lại.

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-18** | Hệ thống cho phép Buyer tạo một hoặc nhiều bản ghi thanh toán (`PaymentRecord`) cho một `PaymentObligation`, ghi nhận rõ số tiền (`amount > 0`), thời gian thanh toán (`payment_time`), phương thức thanh toán (`payment_method`) và mã tham chiếu giao dịch (`reference_number`). |
| **FR-B8-19** | Hệ thống cho phép đính kèm một hoặc nhiều chứng từ thanh toán (`PaymentEvidence`) cho mỗi `PaymentRecord`. |
| **FR-B8-20** | Khi Buyer mới tạo `PaymentRecord`, bản ghi ở trạng thái `PENDING_VERIFICATION` (chờ Supplier xác nhận) và chưa được cộng vào `paid_amount` chính thức của `PaymentObligation`. |
| **FR-B8-21** | Hệ thống chỉ cho phép Supplier của giao dịch xác nhận (`CONFIRMED`) hoặc báo sai lệch/từ chối (`REJECTED` / `DISPUTED`) đối với `PaymentRecord` do Buyer khai báo. |
| **FR-B8-22** | Khi Supplier xác nhận một `PaymentRecord` (`CONFIRMED`), hệ thống tự động cập nhật `paid_amount` và `outstanding_amount` trên `PaymentObligation`: nếu `0 < paid_amount < payment_amount` thì chuyển trạng thái nghĩa vụ sang `PARTIALLY_PAID`; nếu `paid_amount = payment_amount` (`outstanding_amount = 0`) thì chuyển sang `PAID`. |
| **FR-B8-23** | Hệ thống tự động kiểm tra thời hạn thanh toán (`due_date`): nếu đã quá ngày `due_date` mà `outstanding_amount > 0` (và không đang `DISPUTED` / `CANCELLED`), hệ thống chuyển trạng thái `PaymentObligation` sang `OVERDUE` và gửi thông báo nhắc hạn cho Buyer và Supplier. |

### 7.6. B8.6 – Xác nhận hoàn tất nghĩa vụ tài chính (Payment Completion Confirmation)

**Mục tiêu**

Ghi nhận việc toàn bộ các nghĩa vụ thanh toán của giao dịch đã được hoàn thành đầy đủ theo thỏa thuận và khép lại quy trình tài chính của giao dịch.

**Mô tả nghiệp vụ**

Khi tất cả các `PaymentObligation` thuộc bản đối soát (`Settlement`) của giao dịch đều đã được Supplier xác nhận nhận đủ tiền (`status = PAID`, `outstanding_amount = 0`) và không còn khoản tranh chấp nào đang mở, hệ thống ghi nhận bản đối soát hoàn tất thanh toán (`SETTLED` / hoàn tất nghĩa vụ tài chính) và chuyển trạng thái `Transaction` sang hoàn tất (`COMPLETED`).

**Yêu cầu chức năng**

| Mã yêu cầu | Mô tả yêu cầu |
|---|---|
| **FR-B8-24** | Hệ thống tuyệt đối không tự động đánh dấu hoàn tất nghĩa vụ thanh toán (`PAID`) chỉ dựa trên hành động tải lên chứng từ của Buyer mà bắt buộc phải có xác nhận nhận tiền (`CONFIRMED`) từ phía Supplier. |
| **FR-B8-25** | Đối với giao dịch có nhiều đợt thanh toán (nhiều `PaymentObligation`), hệ thống chỉ ghi nhận hoàn tất nghĩa vụ tài chính của toàn bộ giao dịch khi **tất cả** các `PaymentObligation` hợp lệ đều đã đạt trạng thái `PAID`. |
| **FR-B8-26** | Khi toàn bộ nghĩa vụ thanh toán đã hoàn tất (`PAID`), hệ thống cập nhật trạng thái hoàn tất tài chính cho giao dịch (`Transaction.transaction_status = COMPLETED`), gửi thông báo xác nhận cho cả Buyer và Supplier, đồng thời lưu trữ toàn bộ hồ sơ đối soát và lịch sử thanh toán để phục vụ tra cứu lâu dài. |

## 8. Dữ liệu nghiệp vụ

### 8.1. Sơ đồ thực thể dữ liệu cốt lõi (B8 Domain Model)

### 8.2. Đặc tả chi tiết các thực thể dữ liệu

**8.2.1. Thực thể `Settlement` (Bản đối soát giao dịch)**

Lưu kết quả tổng hợp và đối soát giá trị tài chính cuối cùng của một giao dịch.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `settlement_id` | UUID / String | Có | Khóa chính, mã định danh bản đối soát. |
| `settlement_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `STL-2026-000088`). |
| `transaction_id` | UUID / String | Có | Khóa ngoại tham chiếu `Transaction`. |
| `total_accepted_quantity` | Decimal(15,2) | Có | Tổng khối lượng hàng hóa được Buyer chấp nhận (tổng hợp từ các `AcceptanceRecord` của B7). |
| `unit_price` | Decimal(18,2) | Có | Đơn giá đã thống nhất (kế thừa từ `Transaction.agreed_price`). |
| `gross_amount` | Decimal(18,2) | Có | Giá trị hàng hóa trước điều chỉnh (`total_accepted_quantity × unit_price`). |
| `additional_charges` | Decimal(18,2) | Có | Tổng giá trị các khoản chi phí bổ sung đã thống nhất (`>= 0`, mặc định `0`). |
| `total_deductions` | Decimal(18,2) | Có | Tổng giá trị các khoản giảm trừ đã thống nhất (`>= 0`, mặc định `0`). |
| `settlement_amount` | Decimal(18,2) | Có | Giá trị đối soát cuối cùng (`gross_amount + additional_charges - total_deductions`). |
| `currency` | String(10) | Có | Đơn vị tiền tệ (kế thừa từ `Transaction.currency`, mặc định `VND`). |
| `status` | Enum | Có | Trạng thái đối soát: `DRAFT`, `PENDING_CONFIRMATION`, `REVISION_REQUESTED`, `CONFIRMED`, `DISPUTED`, `CANCELLED`. |
| `revision_notes` | Text | Không | Nội dung yêu cầu chỉnh sửa hoặc ghi chú trao đổi khi đối chiếu. |
| `confirmed_by_buyer_at` | DateTime | Không | Thời điểm Buyer xác nhận kết quả đối soát. |
| `confirmed_by_supplier_at` | DateTime | Không | Thời điểm Supplier xác nhận kết quả đối soát. |
| `created_at` | DateTime | Có | Thời điểm khởi tạo bản đối soát. |

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `updated_at` | DateTime | Có | Thời điểm cập nhật bản đối soát gần nhất. |

**8.2.2. Thực thể `SettlementAdjustment` (Khoản điều chỉnh đối soát)**

Lưu chi tiết từng khoản điều chỉnh tăng hoặc giảm giá trị giao dịch trên bản đối soát.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `adjustment_id` | UUID / String | Có | Khóa chính, mã định danh khoản điều chỉnh. |
| `settlement_id` | UUID / String | Có | Khóa ngoại tham chiếu `Settlement`. |
| `discrepancy_id` | UUID / String | Không | Khóa ngoại tham chiếu `DeliveryDiscrepancy` từ B7 (nếu khoản điều chỉnh bắt nguồn từ thỏa thuận xử lý một sai lệch cụ thể ở B7). |
| `adjustment_type` | Enum | Có | Loại điều chỉnh: `TRANSPORTATION_COST`, `ADDITIONAL_CHARGE`, `QUALITY_ADJUSTMENT`, `QUANTITY_ADJUSTMENT`, `DISCOUNT`, `OTHER_ADJUSTMENT`. |
| `adjustment_direction` | Enum | Có | Hướng tác động vào giá trị đối soát: `ADDITION` (cộng vào `additional_charges`) hoặc `DEDUCTION` (cộng vào `total_deductions`). |
| `amount` | Decimal(18,2) | Có | Số tiền điều chỉnh (`> 0`). |
| `description` | String(500) | Có | Nội dung mô tả khoản điều chỉnh. |
| `reason` | Text | Có | Lý do và căn cứ thỏa thuận của khoản điều chỉnh. |
| `agreed_by_buyer` | Boolean | Có | Cờ xác nhận Buyer đã đồng ý (`true` / `false`). |
| `agreed_by_supplier` | Boolean | Có | Cờ xác nhận Supplier đã đồng ý (`true` / `false`). |
| `created_by` | UUID / String | Có | Tài khoản người tạo khoản điều chỉnh (Buyer hoặc Supplier). |
| `created_at` | DateTime | Có | Thời điểm tạo khoản điều chỉnh. |

**8.2.3. Thực thể `PaymentObligation` (Nghĩa vụ thanh toán)**

Lưu nghĩa vụ thanh toán cụ thể của Buyer đối với Supplier được sinh ra từ bản đối soát đã xác nhận.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `payment_obligation_id` | UUID / String | Có | Khóa chính, mã định danh nghĩa vụ thanh toán. |
| `obligation_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `POB-2026-000088-01`). |
| `settlement_id` | UUID / String | Có | Khóa ngoại tham chiếu `Settlement`. |
| `installment_no` | Integer | Có | Số thứ tự đợt thanh toán (`1, 2, ...`). |
| `payer_id` | UUID / String | Có | Bên có nghĩa vụ thanh toán (tham chiếu `Buyer`). |
| `payee_id` | UUID / String | Có | Bên có quyền nhận thanh toán (tham chiếu `Supplier`). |
| `payment_amount` | Decimal(18,2) | Có | Số tiền phải thanh toán của nghĩa vụ này (`> 0`). |
| `currency` | String(10) | Có | Đơn vị tiền tệ (`VND`...). |
| `payment_method` | Enum | Có | Phương thức thanh toán: `BANK_TRANSFER`, `CASH`, `OTHER`. |
| `due_date` | Date | Có | Thời hạn thanh toán. |
| `payment_terms` | Text | Không | Điều khoản hoặc mô tả mốc thanh toán của đợt này. |
| `paid_amount` | Decimal(18,2) | Có | Tổng số tiền đã thanh toán được Supplier xác nhận (`>= 0`, mặc định `0`). |
| `outstanding_amount` | Decimal(18,2) | Có | Số tiền còn phải thanh toán (`payment_amount - paid_amount`). |
| `status` | Enum | Có | Trạng thái nghĩa vụ thanh toán: `PENDING`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `DISPUTED`, `CANCELLED`. |
| `created_at` | DateTime | Có | Thời điểm tạo nghĩa vụ thanh toán. |
| `updated_at` | DateTime | Có | Thời điểm cập nhật gần nhất. |

**8.2.4. Thực thể `PaymentRecord` (Bản ghi lần thanh toán)**

Lưu thông tin từng lần chuyển tiền/thanh toán thực tế do Buyer khai báo và kết quả xác nhận nhận tiền của Supplier.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `payment_id` | UUID / String | Có | Khóa chính, mã định danh bản ghi thanh toán. |
| `payment_code` | String(30) | Có | Mã nghiệp vụ hiển thị (ví dụ: `PAY-2026-000120`). |
| `payment_obligation_id` | UUID / String | Có | Khóa ngoại tham chiếu `PaymentObligation` liên quan. |
| `amount` | Decimal(18,2) | Có | Số tiền thực tế đã thanh toán trong lần này (`> 0`). |
| `payment_time` | DateTime | Có | Thời điểm thực hiện giao dịch thanh toán. |
| `payment_method` | Enum | Có | Phương thức thanh toán thực tế (`BANK_TRANSFER`, `CASH`, `OTHER`). |
| `reference_number` | String(100) | Không | Mã tham chiếu giao dịch ngân hàng / số ủy nhiệm chi (nếu có). |
| `notes` | Text | Không | Ghi chú thanh toán của Buyer hoặc phản hồi đối chiếu của Supplier. |
| `reported_by` | UUID / String | Có | Tài khoản người khai báo thanh toán (Buyer). |
| `confirmed_by` | UUID / String | Không | Tài khoản phía Supplier xác nhận đã nhận tiền. |
| `confirmed_at` | DateTime | Không | Thời điểm Supplier xác nhận đã nhận tiền. |
| `status` | Enum | Có | Trạng thái xác nhận của lần thanh toán: `PENDING_VERIFICATION`, `CONFIRMED`, `REJECTED`, `DISPUTED`. |
| `created_at` | DateTime | Có | Thời điểm khai báo lên hệ thống. |
| `updated_at` | DateTime | Có | Thời điểm cập nhật gần nhất. |

**8.2.5. Thực thể `PaymentEvidence` (Chứng từ bằng chứng thanh toán)**

Lưu trữ các tài liệu, hình ảnh chứng minh việc thanh toán đính kèm theo `PaymentRecord`.

| Thuộc tính | Kiểu dữ liệu | Bắt buộc | Mô tả |
|---|---|---|---|
| `evidence_id` | UUID / String | Có | Khóa chính, mã định danh bằng chứng thanh toán. |
| `payment_id` | UUID / String | Có | Khóa ngoại tham chiếu `PaymentRecord` liên quan. |
| `file_name` | String(255) | Có | Tên tệp chứng từ. |
| `file_url` | String(1000) | Có | Đường dẫn lưu trữ tệp tài liệu. |
| `file_type` | Enum | Có | Loại định dạng tài liệu: `IMAGE`, `PDF`, `DOCUMENT`, `OTHER`. |
| `description` | String(500) | Không | Mô tả chứng từ (ví dụ: *Ủy nhiệm chi Vietcombank đợt 1*). |
| `uploaded_by` | UUID / String | Có | Tài khoản người tải lên. |
| `uploaded_at` | DateTime | Có | Thời điểm tải lên hệ thống. |

## 9. Vòng đời trạng thái

### 9.1. Vòng đời trạng thái Bản đối soát (`Settlement.status`)

| Trạng thái | Ý nghĩa | Điều kiện chuyển trạng thái |
|---|---|---|
| `DRAFT` | Đang tổng hợp số liệu và dự thảo các khoản điều chỉnh | Hệ thống khởi tạo từ dữ liệu B3/B4/B7 tại B8.1–B8.2. |
| `PENDING_CONFIRMATION` | Đang chờ Buyer và Supplier kiểm tra, xác nhận | Bản đối soát được gửi để hai bên rà soát; hoặc khi mới có 1 trong 2 bên xác nhận. |
| `REVISION_REQUESTED` | Có yêu cầu điều chỉnh từ Buyer hoặc Supplier | Một bên bấm yêu cầu điều chỉnh kèm lý do để thêm/sửa `SettlementAdjustment`. |
| `CONFIRMED` | Hai bên đã thống nhất và xác nhận kết quả đối soát | Cả `confirmed_by_buyer_at` và `confirmed_by_supplier_at` đều khác null và mọi `SettlementAdjustment` đều đã được cả hai bên đồng ý. |
| `DISPUTED` | Hai bên chưa thống nhất được kết quả đối soát | Hai bên bất đồng về khoản giảm trừ/chi phí, đánh dấu tranh chấp để Coordinator hỗ trợ. |
| `CANCELLED` | Bản đối soát bị hủy theo quy trình hợp lệ | Giao dịch bị hủy hợp lệ hoặc bản đối soát nháp bị hủy trước khi phát sinh thanh toán. |

### 9.2. Vòng đời trạng thái Nghĩa vụ thanh toán (`PaymentObligation.status`)

| Trạng thái | Ý nghĩa | Điều kiện chuyển trạng thái |
|---|---|---|
| `PENDING` | Chưa thực hiện thanh toán (`paid_amount = 0`) và chưa quá hạn | Khởi tạo khi bản đối soát chuyển sang `CONFIRMED`. |
| `PARTIALLY_PAID` | Đã thanh toán một phần (`0 < paid_amount < payment_amount`) | Có ít nhất một `PaymentRecord` được Supplier xác nhận (`CONFIRMED`), nhưng `outstanding_amount > 0`. |
| `PAID` | Đã hoàn thành toàn bộ nghĩa vụ thanh toán (`outstanding_amount = 0`) | Tổng số tiền của các `PaymentRecord` đã `CONFIRMED` bằng `payment_amount`. |
| `OVERDUE` | Đã quá hạn thanh toán (`current_date > due_date`) nhưng vẫn còn dư nợ (`outstanding_amount > 0`) | Job hệ thống hoặc sự kiện kiểm tra hạn tự động đánh dấu khi quá hạn. |
| `DISPUTED` | Có sai lệch hoặc tranh chấp liên quan đến thông tin/chứng từ thanh toán | Supplier báo cáo chưa nhận được tiền hoặc số tiền thực nhận không khớp với `PaymentRecord` của Buyer. |
| `CANCELLED` | Nghĩa vụ thanh toán bị hủy theo thỏa thuận hoặc điều chỉnh hợp lệ | Khi chưa có khoản thanh toán nào hoàn tất và hai bên thống nhất cơ cấu lại đợt thanh toán. |

### 9.3. Vòng đời trạng thái Bản ghi lần thanh toán (`PaymentRecord.status`)

| Trạng thái | Ý nghĩa |
|---|---|
| `PENDING_VERIFICATION` | Buyer mới khai báo thông tin thanh toán và tải chứng từ lên, đang chờ Supplier kiểm tra tài khoản và xác nhận. |
| `CONFIRMED` | Supplier đã kiểm tra và xác nhận đã nhận đúng khoản tiền thanh toán này (số tiền được cộng vào `paid_amount`). |
| `REJECTED` | Supplier từ chối xác nhận do Buyer nhập sai số tiền/mã giao dịch hoặc chưa chuyển khoản thành công (Buyer có thể tạo bản ghi mới hoặc cập nhật lại). |
| `DISPUTED` | Hai bên có tranh chấp về khoản thanh toán này (ví dụ: Buyer cung cấp ủy nhiệm chi nhưng Supplier báo chưa nhận được tiền sau thời gian tra soát). |

## 10. Quy tắc nghiệp vụ

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B8-01** | Căn cứ dữ liệu đối soát | Kết quả đối soát (`Settlement`) bắt buộc phải dựa trên dữ liệu giao dịch (`Transaction`) và kết quả nghiệm thu (`AcceptanceRecord`) đã được ghi nhận và xác nhận ở B7. |
| **BR-B8-02** | Công thức tính giá trị hàng hóa cơ bản | Giá trị hàng hóa trước điều chỉnh (`gross_amount`) chỉ được tính dựa trên số lượng thực tế được Buyer chấp nhận (`accepted_quantity`) nhân với đơn giá đã thống nhất (`agreed_price`), không tự động thay đổi đơn giá của giao dịch. |
| **BR-B8-03** | Nguyên tắc đồng thuận khoản điều chỉnh | Mọi khoản điều chỉnh (`SettlementAdjustment`) phải có nội dung, số tiền, lý do/căn cứ rõ ràng và phải được cả Buyer lẫn Supplier thống nhất (`agreed_by_buyer = true` và `agreed_by_supplier = true`). Farmora không tự động quyết định mức giảm trừ hay bồi thường. |
| **BR-B8-04** | Xác nhận đối soát hai chiều trước khi tạo công nợ | Kết quả đối soát (`Settlement`) bắt buộc phải được cả Buyer và Supplier xác nhận (`CONFIRMED`) trước khi hệ thống khởi tạo nghĩa vụ thanh toán (`PaymentObligation`) chính thức. |
| **BR-B8-05** | Tuân thủ điều khoản thanh toán hợp đồng | Thời hạn thanh toán (`due_date`), phương thức thanh toán (`payment_method`) và số đợt thanh toán trong `PaymentObligation` phải tuân thủ điều khoản thanh toán đã thống nhất trong `TermSheet` hoặc `Contract`. |

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B8-06** | Hỗ trợ thanh toán nhiều lần cho một nghĩa vụ | Một bản đối soát có thể có một hoặc nhiều `PaymentObligation` (nhiều đợt thanh toán), và mỗi `PaymentObligation` có thể được thực hiện qua một hoặc nhiều lần thanh toán (`PaymentRecord`). |
| **BR-B8-07** | Đối chiếu tổng số tiền thanh toán | Tổng số tiền của các `PaymentObligation` phải khớp với `settlement_amount`. Trên mỗi `PaymentObligation`, tổng số tiền các `PaymentRecord` đã xác nhận (`paid_amount`) không được vượt quá `payment_amount` (trừ trường hợp thanh toán thừa được ghi nhận chú thích riêng). |
| **BR-B8-08** | Trách nhiệm khai báo thanh toán của Buyer | Buyer chịu trách nhiệm thực hiện chuyển tiền bên ngoài nền tảng và cập nhật trung thực, đầy đủ thông tin các khoản đã thanh toán (`PaymentRecord`) lên Farmora. |
| **BR-B8-09** | Trách nhiệm xác nhận nhận tiền của Supplier | Supplier chịu trách nhiệm kiểm tra tài khoản thực tế và xác nhận tình trạng đã nhận tiền (`CONFIRMED`) đối với từng `PaymentRecord` do Buyer khai báo. |
| **BR-B8-10** | Thông tin bắt buộc của bản ghi thanh toán | Mọi `PaymentRecord` khi được tạo phải có đầy đủ số tiền thanh toán (`amount > 0`), phương thức thanh toán (`payment_method`) và thời điểm thực hiện thanh toán (`payment_time`). |
| **BR-B8-11** | Đính kèm chứng từ thanh toán | Hệ thống hỗ trợ và khuyến khích (hoặc yêu cầu với phương thức chuyển khoản ngân hàng) Buyer đính kèm chứng từ thanh toán (`PaymentEvidence`) để làm căn cứ cho Supplier đối chiếu. |

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
|---|---|---|
| **BR-B8-12** | Miễn trừ vai trò trung gian thanh toán của Farmora | Farmora không trực tiếp thực hiện giao dịch chuyển tiền, không quản lý tài khoản ngân hàng và không tự động xác minh giao dịch với hệ thống ngân hàng. |
| **BR-B8-13** | Tách biệt các khoản chưa hoàn tất hoặc tranh chấp | Các khoản sai lệch chưa thống nhất từ B7 hoặc các khoản thanh toán còn thiếu / đang tranh chấp (`DISPUTED`) phải được ghi nhận và hiển thị tách biệt, không được tự động gộp hoặc tự động xóa nợ. |
| **BR-B8-14** | Bảo toàn lịch sử đối soát và thanh toán | Toàn bộ lịch sử xác nhận đối soát, các khoản điều chỉnh, các lần khai báo thanh toán và chứng từ đính kèm phải được lưu trữ bất biến để phục vụ tra cứu và đối chiếu về sau. |
| **BR-B8-15** | Điều kiện xác nhận hoàn tất nghĩa vụ tài chính | Hệ thống không tự động chuyển trạng thái nghĩa vụ thanh toán sang `PAID` chỉ vì Buyer đã tải chứng từ lên; trạng thái `PAID` chỉ được xác lập khi Supplier đã xác nhận nhận đủ tiền. Việc hoàn tất thanh toán khép lại nghĩa vụ tài chính của giao dịch trên Farmora. |

## 11. Yêu cầu phi chức năng

| Mã yêu cầu | Nhóm yêu cầu | Mô tả chi tiết |
|---|---|---|
| **NFR-B8-01** | Độ chính xác số học tài chính (Financial Precision) | Mọi phép tính tiền tệ (`gross_amount`, `additional_charges`, `total_deductions`, `settlement_amount`, `paid_amount`, `outstanding_amount`) phải sử dụng kiểu số thập phân chính xác (`Decimal` / `Numeric`), tuyệt đối không dùng kiểu dấu phẩy động (`Float`) gây sai số làm tròn. |
| **NFR-B8-02** | Tính toàn vẹn giao dịch (Transactional Integrity) | Khi Supplier xác nhận một `PaymentRecord`, việc cập nhật trạng thái `PaymentRecord`, cộng dồn `paid_amount`, trừ `outstanding_amount` trên `PaymentObligation` và kiểm tra hoàn tất `Settlement` / `Transaction` phải diễn ra nguyên tử (atomic) trong cùng một giao dịch cơ sở dữ liệu. |
| **NFR-B8-03** | Khả năng kiểm toán (Audit Trail) | Mọi thao tác thêm/sửa `SettlementAdjustment`, xác nhận `Settlement`, khai báo `PaymentRecord` và xác nhận nhận tiền đều phải lưu vết người thực hiện và dấu thời gian chính xác (`timestamptz`). |
| **NFR-B8-04** | Bảo mật dữ liệu tài chính và chứng từ | Thông tin giá trị đối soát, công nợ và tệp chứng từ thanh toán (`PaymentEvidence` – có thể chứa số tài khoản ngân hàng của hai bên) là dữ liệu mật của giao dịch; chỉ Buyer, Supplier của đúng giao dịch đó và Coordinator được phân quyền mới được phép truy cập. |
| **NFR-B8-05** | Tự động nhắc hạn thanh toán | Hệ thống có tiến trình định kỳ (Scheduled Job) kiểm tra các `PaymentObligation` sắp đến hạn (ví dụ trước 1–3 ngày) và đã quá hạn (`due_date < current_date`) để chuyển trạng thái sang `OVERDUE` và gửi thông báo nhắc nhở cho các bên. |

## 12. Tiêu chí nghiệm thu

| Mã AC | Kịch bản kiểm thử | Kết quả mong đợi |
|---|---|---|
| **AC-B8-01** | Khởi tạo bản đối soát sau khi hoàn tất nghiệm thu ở B7 (ví dụ: giao 10.000 kg, chấp nhận 9.500 kg, đơn giá 20.000 VND/kg) | Hệ thống tự động tổng hợp `total_accepted_quantity = 9.500 kg`, `unit_price = 20.000 VND`, tính đúng `gross_amount = 190.000.000 VND` và tạo bản ghi `Settlement`. |
| **AC-B8-02** | Ghi nhận khoản giảm trừ chất lượng `2.000.000 VND` (`QUALITY_ADJUSTMENT`, hướng `DEDUCTION`) được cả hai bên đồng ý | Hệ thống cập nhật `total_deductions = 2.000.000 VND`, tính đúng `settlement_amount = 188.000.000 VND`. |
| **AC-B8-03** | Buyer xác nhận bản đối soát nhưng Supplier chưa xác nhận (hoặc Supplier gửi yêu cầu điều chỉnh `REVISION_REQUESTED`) | Bản đối soát chưa chuyển sang `CONFIRMED` và hệ thống chưa cho phép tạo `PaymentObligation`. Khi Supplier yêu cầu điều chỉnh, trạng thái chuyển sang `REVISION_REQUESTED` và thông báo cho Buyer. |
| **AC-B8-04** | Cả Buyer và Supplier đều xác nhận bản đối soát | Bản đối soát chuyển sang trạng thái `CONFIRMED`, ghi nhận đủ `confirmed_by_buyer_at` và `confirmed_by_supplier_at`, đồng thời cho phép sinh các bản ghi `PaymentObligation` theo điều khoản hợp đồng. |
| **AC-B8-05** | Buyer khai báo đã thanh toán đợt 1 (`100.000.000 VND`) trên tổng nghĩa vụ `188.000.000 VND` và tải ảnh ủy nhiệm chi lên (`PaymentEvidence`) | Hệ thống tạo `PaymentRecord` ở trạng thái `PENDING_VERIFICATION` và gửi thông báo cho Supplier; lúc này `PaymentObligation` chưa chuyển sang `PAID` và `paid_amount` chính thức vẫn chờ Supplier xác nhận. |

| Mã AC | Kịch bản kiểm thử | Kết quả mong đợi |
|---|---|---|
| **AC-B8-06** | Supplier kiểm tra và xác nhận đã nhận khoản thanh toán `100.000.000 VND` | `PaymentRecord` chuyển sang `CONFIRMED`; `PaymentObligation` cập nhật `paid_amount = 100.000.000 VND`, `outstanding_amount = 88.000.000 VND` và chuyển trạng thái sang `PARTIALLY_PAID`. |
| **AC-B8-07** | Nghĩa vụ thanh toán còn `outstanding_amount = 88.000.000 VND` và đã bước sang ngày sau `due_date` | Hệ thống tự động chuyển trạng thái `PaymentObligation` sang `OVERDUE` và gửi thông báo nhắc quá hạn cho Buyer và Supplier. |
| **AC-B8-08** | Buyer thanh toán nốt `88.000.000 VND` còn lại và được Supplier xác nhận đã nhận tiền | `PaymentObligation` cập nhật `paid_amount = 188.000.000 VND`, `outstanding_amount = 0 VND`, chuyển trạng thái sang `PAID`; giao dịch được ghi nhận hoàn tất nghĩa vụ tài chính (`COMPLETED`). |

## 13. Giả định, ràng buộc và vấn đề mở

### 13.1. Giả định (Assumptions)

1. Các điều khoản thanh toán (phương thức thanh toán, số đợt thanh toán, thời hạn thanh toán tính từ ngày nghiệm thu/giao hàng) đã được hai bên quy định rõ trong `TermSheet` hoặc `Contract` ở B4.
2. Buyer và Supplier tự thực hiện việc xuất hóa đơn GTGT và hạch toán kế toán theo quy định pháp luật bên ngoài hệ thống Farmora.

### 13.2. Ràng buộc (Constraints)

1. Farmora không kết nối API ngân hàng trong phạm vi MVP; do đó mọi trạng thái thanh toán trên hệ thống phụ thuộc vào cơ chế khai báo của Buyer và xác nhận đối ứng của Supplier.
2. Hệ thống chỉ hỗ trợ tính toán đối soát trên cùng một đơn vị tiền tệ (`currency`) đã được chốt trong `Transaction`.

### 13.3. Quyết định thiết kế nghiệp vụ đã chốt (Key Business Decisions)

| STT | Vấn đề nghiệp vụ | Quyết định thiết kế trong BRD | Lý do |
|---|---|---|---|
| **1** | Có bắt buộc hoàn tất nghiệm thu ở B7 mới được lập đối soát ở B8 không? | **Có.** Kết quả nghiệm thu (`AcceptanceRecord`) là cơ sở bắt buộc để xác định số lượng thực tế được thanh toán (`accepted_quantity`). Tuy nhiên, nếu ở B7 vẫn còn một phần sai lệch đang xử lý/tranh chấp (`CONFIRMED_WITH_DISPUTE`), hai bên vẫn được đối soát phần giá trị đã thống nhất và ghi nhận riêng phần còn tranh chấp. | Đảm bảo đối soát luôn có căn cứ nghiệm thu thực tế nhưng không làm đóng băng dòng tiền của phần hàng hóa đạt chuẩn. |
| **2** | Có bắt buộc Supplier phải xác nhận từng lần thanh toán (`PaymentRecord`) không? | **Có.** Buyer khai báo đã thanh toán (`PaymentRecord`), còn Supplier bắt buộc phải xác nhận đã nhận tiền (`CONFIRMED`) thì số tiền mới được cộng vào `paid_amount` và chuyển trạng thái công nợ. | Vì Farmora không tích hợp ngân hàng, cơ chế xác nhận hai bước ngăn chặn rủi ro hiển thị `PAID` chỉ dựa trên ảnh chụp chuyển khoản chưa kiểm chứng. |
| **3** | Có hỗ trợ quản lý nhiều đợt thanh toán cho một giao dịch không? | **Có.** Sử dụng mô hình tách biệt giữa `PaymentObligation` (nghĩa vụ/đợt thanh toán theo hợp đồng) và `PaymentRecord` (lần chuyển tiền thực tế). | Đáp ứng thực tế hợp đồng nông sản B2B thường chia nhiều đợt thanh toán (tạm ứng/đặt cọc, thanh toán sau giao hàng, thanh toán sau đối soát) hoặc một đợt thanh toán được chuyển khoản làm nhiều lần. |
