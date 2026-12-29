// Một nơi duy nhất để viết số, tiền, khối lượng và ngày. Không tự ghép chuỗi trong trang.
export type Lang = "vi" | "en"
const LOCALE = { vi: "vi-VN", en: "en-GB" } as const

export const formatNumber = (value: number, lang: Lang = "vi") => new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 2 }).format(value)

/** 18.500.000 ₫ */
export const formatMoney = (value: number, lang: Lang = "vi") => `${formatNumber(value, lang)} ₫`

/** 37.000 ₫/kg */
export const formatPrice = (value: number, lang: Lang = "vi") => `${formatMoney(value, lang)}/kg`

/** 2.600 kg. Đơn vị gốc của mọi khối lượng; tạ, tấn, thùng và ngoại tệ nằm ở lib/units.ts. */
export const formatKg = (value: number, lang: Lang = "vi") => `${formatNumber(value, lang)} kg`

/** 28/12/2026 */
export const formatDate = (value: Date | string, lang: Lang = "vi") =>
  new Intl.DateTimeFormat(LOCALE[lang], { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value))

/** 28/12: dùng khi năm đã rõ, ví dụ trên thanh thời gian. */
export const formatDay = (value: Date | string, lang: Lang = "vi") => new Intl.DateTimeFormat(LOCALE[lang], { day: "2-digit", month: "2-digit" }).format(new Date(value)).replace("-", "/")

/** 08:30, 28/12/2026 */
export const formatDateTime = (value: Date | string, lang: Lang = "vi") => {
  const time = new Intl.DateTimeFormat(LOCALE[lang], { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value))
  return `${time}, ${formatDate(value, lang)}`
}

/** Còn 2 giờ 15 phút */
export function formatLeft(ms: number) {
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  if (days) return `Còn ${days} ngày ${hours} giờ`
  return hours ? `Còn ${hours} giờ ${minutes % 60} phút` : `Còn ${minutes} phút`
}

/** Bỏ dấu để tìm kiếm: gõ "xoai" vẫn ra "Xoài". */
export const plain = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase()
