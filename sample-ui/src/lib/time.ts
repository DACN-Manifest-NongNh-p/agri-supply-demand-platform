const DAY = 86_400_000
const start = (value: string) => new Date(`${value.slice(0, 10)}T00:00:00`).getTime()

/** Số ngày từ a tới b, bỏ qua giờ. */
export const daysBetween = (a: string, b: string) => Math.round((start(b) - start(a)) / DAY)
export const addDays = (value: string, days: number) => new Date(start(value) + days * DAY + DAY / 2)

/** Khi nào giao được, tính từ hôm nay. "soon": sắp hết hạn, cần chú ý. */
export function deliveryText(from: string, to: string, today: string) {
  const [open, close] = [daysBetween(today, from), daysBetween(today, to)]
  if (close < 0) return { text: "Đã qua hạn giao", soon: true }
  if (open > 0) return { text: `Giao được sau ${open} ngày`, soon: false }
  return { text: close === 0 ? "Hôm nay là ngày giao cuối" : `Đang giao được, còn ${close} ngày`, soon: close <= 3 }
}

/** Hạn xử lý, tính từ hôm nay. */
export function dueText(due: string, today: string) {
  const left = daysBetween(today, due)
  if (left < 0) return { text: `Quá hạn ${-left} ngày`, late: true }
  return { text: left === 0 ? "Hôm nay" : `Còn ${left} ngày`, late: false }
}
