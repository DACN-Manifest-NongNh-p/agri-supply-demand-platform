import { plain } from "@/lib/format"

export type Answer = { text: string; /** Câu trả lời dựa vào đâu. */ source: string; link?: { label: string; to: string } }
type Topic = Answer & { ask: string; keys: string[] }

const DATA = "dữ liệu của bạn"
/** Câu hỏi gợi ý theo vai trò. Trong bộ mẫu câu trả lời viết sẵn; ở frontend thật câu trả lời đến từ dịch vụ trợ lý. */
const TOPICS: Record<string, Topic[]> = {
  supplier: [
    { ask: "Hôm nay tôi cần làm gì trước?", keys: ["hom nay", "viec", "lam gi", "uu tien"], text: "Việc gấp nhất là báo giá cho YC-0218: GreenBasket cần 2.000 kg Xoài Cát Hòa Lộc, đóng lúc 17:00 hôm nay.\nSau đó bạn xác nhận 37.000.000 ₫ của đơn DH-1042, hạn 30/12.", source: DATA, link: { label: "Xem yêu cầu mua", to: "/mau/supplier/demands" } },
    { ask: "Tôi còn bán được bao nhiêu xoài?", keys: ["con ban", "bao nhieu", "ton", "con lai", "xoai"], text: "Bạn còn bán được 3.700 kg: 2.500 kg Xoài Cát Hòa Lộc và 1.200 kg Xoài Cát Chu.\n4.000 kg Xoài Đài Loan vẫn là bản nháp nên chưa tính.", source: DATA, link: { label: "Quản lý nguồn hàng", to: "/mau/supplier/lots" } },
    { ask: "Chưa có giấy tờ vườn thì bán được không?", keys: ["giay to", "xac minh", "vuon", "cccd", "ho so"], text: "Được. Bạn chỉ cần đạt xác minh danh tính. Nguồn hàng sẽ ghi “Chưa đối chiếu nguồn gốc” cho tới khi bạn bổ sung giấy tờ vườn.", source: "quy định xác minh", link: { label: "Mở hồ sơ xác minh", to: "/mau/supplier/verification" } },
  ],
  buyer: [
    { ask: "Báo giá nào hợp với tôi nhất?", keys: ["bao gia", "chon", "hop", "nguoi ban", "so sanh"], text: "Với YC-0218, HTX Xoài Thuận Nam hợp điều kiện: đủ 2.000 kg, 36.500 ₫/kg, giao 05/01, đã đối chiếu nguồn gốc.\nLê Minh Tâm rẻ hơn (35.000 ₫/kg) nhưng thiếu 500 kg.", source: DATA, link: { label: "So sánh báo giá", to: "/mau/buyer/demands" } },
    { ask: "Tôi sắp phải trả bao nhiêu tiền?", keys: ["tien", "tra", "thanh toan", "chuyen khoan"], text: "Đơn DH-1042 cần chuyển 37.000.000 ₫ trước ngày 30/12.\nĐơn DH-1040 là 25.200.000 ₫, trả trong 2 ngày sau khi bạn nhận hàng.", source: DATA, link: { label: "Mở đơn DH-1042", to: "/mau/buyer/orders/DH-1042" } },
    { ask: "Hàng tới bị dập thì làm sao?", keys: ["dap", "hong", "su co", "thieu", "khieu nai"], text: "Bạn chụp ảnh, mở đơn hàng rồi bấm “Báo sự cố”. Đơn sẽ tạm dừng và điều phối viên liên hệ hai bên. Đừng xác nhận đã nhận đủ khi chưa kiểm xong.", source: "quy định xử lý sự cố", link: { label: "Xem đơn hàng", to: "/mau/buyer/orders" } },
  ],
  coordinator: [
    { ask: "Hồ sơ nào cần duyệt trước?", keys: ["ho so", "duyet", "truoc", "hom nay"], text: "Hồ sơ HS-0412 của Lê Minh Tâm đã chờ 26 giờ, quá hạn 24 giờ. Số điện thoại trùng với một hồ sơ khác nên cần kiểm tra kỹ.", source: "hàng chờ duyệt", link: { label: "Mở hồ sơ", to: "/mau/coordinator/review" } },
    { ask: "Đơn nào đang có sự cố?", keys: ["su co", "don", "tranh chap"], text: "Đơn DH-1038 đang tạm dừng, trị giá 20.300.000 ₫ và đã quá hạn 2 ngày. Người mua báo khoảng 40 kg bị dập.", source: "đơn hàng có sự cố", link: { label: "Mở đơn DH-1038", to: "/mau/coordinator/orders/DH-1038" } },
    { ask: "Khi nào thì được từ chối hồ sơ?", keys: ["tu choi", "khi nao", "quy dinh"], text: "Chỉ từ chối khi có dấu hiệu gian lận hoặc không đủ điều kiện. Thiếu ảnh hay ảnh mờ thì chọn “Yêu cầu bổ sung” và ghi rõ phần thiếu.", source: "quy định xác minh" },
  ],
  admin: [
    { ask: "Khóa tài khoản thì chuyện gì xảy ra?", keys: ["khoa", "tai khoan", "mo lai"], text: "Người dùng không đăng nhập được cho tới khi bạn mở lại. Hãy kiểm tra đơn đang thực hiện của họ trước khi khóa.", source: "hướng dẫn quản trị", link: { label: "Xem người dùng", to: "/mau/admin/users" } },
  ],
}

export const suggestionsOf = (area: string) => (TOPICS[area] ?? TOPICS.supplier).map((topic) => topic.ask)

export function answerOf(area: string, question: string): Answer {
  const topics = TOPICS[area] ?? TOPICS.supplier
  const text = plain(question)
  const score = (topic: Topic) => (plain(topic.ask) === text ? 99 : topic.keys.filter((key) => text.includes(key)).length)
  const best = [...topics].sort((a, b) => score(b) - score(a))[0]
  if (score(best)) return best
  return { text: "Tôi chưa có câu trả lời cho câu này. Bạn thử một câu gợi ý bên dưới, hoặc nhắn điều phối viên để được hỗ trợ.", source: "bộ mẫu, chỉ trả lời các câu gợi ý" }
}
