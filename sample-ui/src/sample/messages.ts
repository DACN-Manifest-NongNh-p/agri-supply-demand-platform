import { formatKg } from "@/lib/format"
import { DEMANDS, ordersOf, SELLER } from "@/sample/data"

/** Một cuộc trò chuyện luôn gắn với một đơn hàng, yêu cầu mua hoặc hồ sơ, để hai bên biết đang nói về việc gì. */
export type Chat = {
  id: string
  name: string
  about: string
  to: string
  action: string
  messages: { id: string; mine: boolean; text: string; time: string; author?: string }[]
  unread: boolean
}

type Line = [from: string, text: string, time: string]
/** Mới nhất ở trên. Dòng chỉ có giờ là tin của hôm nay. */
const LINES: Record<string, Line[]> = {
  "DH-1045": [["supplier", "Xe đã rời kho Đồng Tháp lúc 11:30.", "11:35"], ["buyer", "Xe đi tới đâu rồi anh?", "14:10"]],
  "DH-1040": [["buyer", "Bưởi giao lúc nào vậy anh?", "11:20"], ["supplier", "Xe rời Bến Tre lúc 13:30, khoảng 9 giờ sáng mai tới.", "13:40"]],
  "HS-0412": [["coordinator", "Số điện thoại của anh đang trùng với một hồ sơ khác. Anh cho biết lý do nhé.", "11:05"], ["other", "Đó là số của em trai tôi, trước đây cũng bán xoài.", "12:40"]],
  "DH-1038": [["buyer", "Có khoảng 40 kg bị dập, bên tôi đã gửi ảnh.", "15:30, 26/12"], ["supplier", "Tôi xem ảnh rồi, nhờ điều phối viên kiểm lại giúp.", "16:05, 26/12"], ["coordinator", "Tôi đã nhận sự cố, sẽ gọi cho hai bên trong hôm nay.", "10:45"]],
  "DH-1042": [["supplier", "Xe sẽ tới khoảng 8 giờ sáng mai.", "17:45, 27/12"], ["buyer", "Bên tôi nhận ở cổng số 2 nhé.", "17:52, 27/12"], ["buyer", "Đã nhận đủ 1.000 kg, hàng đẹp.", "09:15"], ["supplier", "Cảm ơn chị. Chuyển khoản xong chị nhắn tôi nhé.", "09:20"]],
  "YC-0218": [["buyer", "Bên anh giao được trước ngày 08/01 không?", "08:30, 26/12"], ["supplier", "Được, tôi giao từ ngày 04/01, đóng thùng 10 kg.", "08:42, 26/12"]],
}
const UNREAD: Record<string, string[]> = { supplier: ["DH-1045", "DH-1038"], buyer: ["DH-1040", "DH-1042"], coordinator: ["HS-0412"] }

export function chatsOf(area: string): Chat[] {
  if (area === "admin") return []
  const base = `/mau/${area}`
  const chat = (id: string, name: string, about: string, to: string, action: string, names: Record<string, string>): Chat => ({
    id, name, about, to, action,
    unread: !!UNREAD[area]?.includes(id),
    messages: (LINES[id] ?? []).map(([from, text, time], index) => ({ id: `${id}-${index}`, mine: from === area, text, time, author: names[from] })),
  })
  const orders = ordersOf(area).map((order) => {
    const name = area === "supplier" ? order.buyer : area === "buyer" ? order.seller : `${order.seller}, ${order.buyer}`
    // Từ ba bên trở lên thì ghi tên người gửi trên từng tin.
    const names = area === "coordinator" || order.disputed ? { supplier: order.seller, buyer: order.buyer, coordinator: "Điều phối viên" } : ({} as Record<string, string>)
    return chat(order.code, name, `${order.code}, ${formatKg(order.kg)} ${order.product}`, `${base}/orders/${order.code}`, "Mở đơn", names)
  })
  const demand = DEMANDS[0]
  const others = area === "coordinator"
    ? [chat("HS-0412", "Lê Minh Tâm", "HS-0412, hồ sơ người bán", `${base}/review`, "Mở hồ sơ", {})]
    : [chat(demand.code, area === "supplier" ? demand.buyer : SELLER, `${demand.code}, ${formatKg(demand.kg)} ${demand.product}`, `${base}/demands`, "Mở yêu cầu", {})]
  const rank = Object.keys(LINES)
  const at = (id: string) => (rank.includes(id) ? rank.indexOf(id) : rank.length)
  return [...orders, ...others].sort((a, b) => at(a.id) - at(b.id))
}
