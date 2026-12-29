# Farmora UI mẫu

Thư viện giao diện dùng shadcn/ui và Tailwind CSS 4, tách riêng khỏi `frontend`. Dữ liệu là giả, không gọi backend.

## Chạy

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # kiểm tra kiểu và đóng gói
```

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/index.css` | Chuẩn chung: màu, chữ, bo góc, đổ bóng, mốc màn hình |
| `src/lib/format.ts` | Cách viết số, tiền, khối lượng, ngày |
| `src/lib/time.ts` | Số ngày còn lại, hạn xử lý |
| `src/lib/status.ts` | Từ điển trạng thái: nhãn, màu, biểu tượng |
| `src/components/ui` | Component gốc của shadcn/ui, đã chỉnh cỡ theo chuẩn Farmora |
| `src/components/farmora` | Component nghiệp vụ ghép từ shadcn/ui. Các khung nghiệp vụ nằm trong `business.tsx` |
| `src/templates` | Trang mẫu |
| `src/gallery` | Trang tài liệu. Không mang sang `frontend` |
| `src/sample` | Dữ liệu giả. Không mang sang `frontend` |

## Ý chủ đạo

Giao diện có cá tính nhưng không trang trí suông: mỗi hình ảnh mang một thông tin, mỗi khối trả lời một câu hỏi nghiệp vụ và có nút thao tác đi kèm.

| Component | Câu hỏi |
|---|---|
| `ProcessBar` | Việc mua bán đang ở những bước nào, bước nào đang vướng? |
| `Hero` | Hôm nay việc nào quan trọng nhất? Luôn chứa `ProcessBar` |
| `WorkList` | Cần làm gì trước, vì sao, với ai, hạn nào? |
| `TermsCompare` | Hai bên khớp hay lệch ở điều kiện nào? |
| `MatchPair` | Vì sao yêu cầu này hợp với nguồn hàng của mình? |
| `PriceAxis` | Báo giá nào thấp, cách giá tối đa bao xa? |
| `LotCard`, `ProductCell` | Hàng gì, giá bao nhiêu, còn bao nhiêu? |
| `DutyTable` | Trong đơn này ai phải làm gì, đã làm chưa, căn cứ gì? |
| `DeliverySchedule` | Nguồn hàng nào giao được ngày nào, còn bao nhiêu? |
| `useFilters` + `FilterBar` | Đang xem những dòng nào trong tổng số? |
| `DataTable` | So sánh các dòng: khung viền mảnh, số căn phải, đơn vị ở tiêu đề cột, dòng tổng, chia trang. Cột số dùng `measure` để tự quy đổi |
| `UnitSwitch` | Người xem chọn kg, tạ, tấn và ₫, US$, € cho mọi bảng và thẻ hàng |
| `UnitInput` | Nhập khối lượng hoặc giá theo kg, tạ, tấn hay quy cách đóng gói |
| `RecordSheet` | Xem và xử lý một dòng mà không rời danh sách |

Xem trang **Khung nghiệp vụ** (`/nghiep-vu`).

## Quy tắc

1. Không viết mã màu hex, cỡ chữ hay đổ bóng riêng trong trang (ngoại lệ duy nhất: `crop-art.tsx`, vì đó là màu của quả). Các class ngoài chuẩn của Tailwind (`bg-red-500`, `text-xl`…) đã bị tắt.
2. Không viết thẻ `<button>`, `<input>`, `<table>` riêng trong trang. Dùng component có sẵn; thiếu thì thêm vào thư viện trước.
3. Trạng thái lấy từ `status.ts`, số và ngày lấy từ `format.ts`.
4. Mỗi màn hình tối đa một nút chính.
5. Khi chạy `npx shadcn add` cho component đã có, không ghi đè: các file trong `components/ui` đã được chỉnh theo cỡ chữ 14px và nút 36px (điện thoại: 16px và 44px).

Bảng đối chiếu component cũ và mới nằm ở trang **Bảng thay thế** (`/bang-thay-the`).
