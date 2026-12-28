import { MY_LOTS, ON_SALE, PROPOSALS, TODAY } from "@/sample/data"
import { DeliverySchedule, DutyTable, ProcessBar, TermsCompare, WorkList } from "@/components/farmora/business"
import { LotCard } from "@/components/farmora/lot-card"
import { MatchPair, PriceAxis } from "@/components/farmora/market-match"
import { Route } from "@/components/farmora/route"
import { Button } from "@/components/ui/button"
import { SectionCard } from "@/components/farmora/display"
import { Demo, Intro, Rules } from "./layout"

export function Business() {
  return (
    <>
      <Intro title="Khung nghiệp vụ">Mỗi khung trả lời một câu hỏi của việc mua bán. Hình ảnh và màu giúp nhận ra nhanh, còn số liệu và nút thao tác luôn đi cùng.</Intro>
      <Demo title="Quy trình" plain use="Đang ở những bước nào, bước nào đang vướng? Chữ vàng chỉ hiện khi người dùng phải làm gì đó. Mỗi bước nêu rõ chức năng dùng tiếp." code={`<ProcessBar label="Quy trình bán hàng" stages={[{ label: "Đang giao", count: "1 đơn", detail: "34.200.000 ₫", action: "Theo dõi đơn", to: "…" }]} />`}>
        <ProcessBar label="Quy trình bán hàng" stages={[{ label: "Đang chào bán", count: "2 nguồn hàng", detail: "Còn bán được 3.700 kg", action: "Quản lý hàng", to: "/mau/supplier/lots" }, { label: "Chờ báo giá", count: "3 yêu cầu", detail: "Cần 8.800 kg", todo: "1 yêu cầu đóng hôm nay", action: "Báo giá", to: "/mau/supplier/demands" }, { label: "Đang giao", count: "1 đơn", detail: "34.200.000 ₫", action: "Theo dõi đơn", to: "/mau/supplier/orders" }, { label: "Chờ xác nhận tiền", count: "1 đơn", detail: "37.000.000 ₫", action: "Xác nhận", to: "/mau/supplier/orders" }]} />
      </Demo>
      <Demo title="Việc cần xử lý" plain use="Làm gì trước, vì sao, với ai, hạn nào? Màu cuống vé theo độ gấp: xanh chanh là hôm nay, vàng cát là còn hạn, đỏ là quá hạn." code={`<WorkList today={today} items={[{ id, task, reason, ref, partner, value, due, to, action }]} />`}>
        <WorkList today={TODAY} items={[{ id: "1", task: "Báo giá cho yêu cầu mua", reason: "2.000 kg Xoài Cát Hòa Lộc", ref: "YC-0218", partner: "Siêu thị GreenBasket", value: 78000000, due: TODAY, to: "/mau/supplier/demands", action: "Xem yêu cầu" }, { id: "2", task: "Xác nhận đã nhận tiền", reason: "Người mua báo đã chuyển", ref: "DH-1042", partner: "Siêu thị GreenBasket", value: 37000000, due: "2026-12-30", to: "/mau/supplier/orders/DH-1042", action: "Mở đơn" }]} />
      </Demo>
      <Demo title="Ghép yêu cầu với nguồn hàng" use="Vì sao yêu cầu này hợp với bạn? Quả ở giữa cho biết loại hàng, bảng bên dưới đối chiếu từng điều kiện." code={`<MatchPair product="Xoài Cát Hòa Lộc" need={{ role, who, value, note }} have={{ … }} terms={terms} actions={<Button>Báo giá</Button>} />`}>
        <MatchPair product="Xoài Cát Hòa Lộc" need={{ role: "Người mua cần", who: "Siêu thị GreenBasket", value: "2.000 kg", note: "Quận 7, TP. Hồ Chí Minh" }} have={{ role: "Bạn đang có", who: "Xoài Cát Hòa Lộc", value: "2.500 kg", note: "Đồng Tháp" }} terms={[{ label: "Phẩm cấp", need: "Loại 1", have: "Loại 1", ok: true }, { label: "Đơn giá", need: "Tối đa 39.000 ₫/kg", have: "37.000 ₫/kg", ok: true }]} actions={<Button>Báo giá</Button>} />
      </Demo>
      <Demo title="Trục giá" use="Báo giá nào thấp, cách giá tối đa bao xa? Luôn đặt cạnh danh sách báo giá đầy đủ." code={`<PriceAxis offers={offers} max={39000} winner={id} />`}><PriceAxis offers={PROPOSALS} max={39000} /></Demo>
      <Demo title="Chuyến hàng" code={`<Route from="Bến Tre" to="Quận 7" percent={64} />`}><div className="max-w-md"><Route from="Bến Tre" to="Quận 7" percent={64} /></div></Demo>
      <Demo title="Thẻ hàng" plain use="Đủ điều kiện để quyết định: giá, còn bao nhiêu, khi nào giao, đặt tối thiểu, nguồn gốc. Có ảnh thật thì ảnh thay cho hình quả." code={`<LotCard lot={lot} today={today} actions={<Button>Đặt mua</Button>} />`}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ON_SALE.slice(1, 4).map((lot) => <LotCard key={lot.code} lot={lot} today={TODAY} actions={<><Button size="sm" variant="outline">Xem hàng</Button><Button size="sm">Đặt mua</Button></>} />)}</div></Demo>
      <Demo title="Đối chiếu điều kiện" use="Hai bên khớp hay lệch ở đâu? Nêu rõ lệch bao nhiêu, không chấm điểm phần trăm." code={`<TermsCompare needLabel="Người mua cần" haveLabel="Bạn có" terms={[{ label: "Khối lượng", need: "6.000 kg", have: "4.000 kg", ok: false, note: "Thiếu 2.000 kg" }]} />`}>
        <TermsCompare needLabel="Người mua cần" haveLabel="Bạn có (SL-0319)" terms={[{ label: "Phẩm cấp", need: "Loại 2", have: "Loại 2", ok: true }, { label: "Khối lượng", need: "6.000 kg", have: "4.000 kg", ok: false, note: "Thiếu 2.000 kg" }, { label: "Đơn giá", need: "Tối đa 19.000 ₫/kg", have: "18.500 ₫/kg", ok: true }, { label: "Ngày giao", need: "Trước 12/01/2027", have: "Từ 06/01/2027", ok: true }]} />
      </Demo>
      <Demo title="Nghĩa vụ hai bên" plain use="Trong đơn này ai phải làm gì, đã làm chưa, căn cứ gì?" code={`<DutyTable duties={[{ task, by, due, doneAt, proof, state: "done" }]} />`}>
        <SectionCard flush title="Đơn hàng DH-1042"><DutyTable duties={[{ task: "Giao 1.000 kg", by: "HTX Xoài Thuận Nam", due: "28/12/2026", doneAt: "17:40, 27/12/2026", proof: "Xe 66C-000.00", state: "done" }, { task: "Chuyển 37.000.000 ₫", by: "Siêu thị GreenBasket", due: "30/12/2026", state: "now" }, { task: "Xác nhận đã nhận tiền", by: "HTX Xoài Thuận Nam", due: "30/12/2026", state: "wait" }]} /></SectionCard>
      </Demo>
      <Demo title="Lịch giao hàng" use="Nguồn hàng nào giao được ngày nào, còn bao nhiêu?" code={`<DeliverySchedule today={today} rows={rows} />`}>
        <DeliverySchedule today={TODAY} rows={MY_LOTS.map((lot) => ({ id: lot.code, name: `${lot.product}, ${lot.grade}`, from: lot.from, to: lot.to, total: lot.total, sold: lot.sold, draft: lot.status === "DRAFT", href: "/mau/supplier/lots/detail" }))} />
      </Demo>
      <Rules yes={["Sắp việc theo hạn, việc gấp nhất ở trên.", "Ghi phần chênh lệch ngay cạnh con số: “Thiếu 500”."]} no={["Đặt con số không dẫn tới việc gì.", "Thêm hình hoặc màu mà không cho biết thêm điều gì."]} />
    </>
  )
}
