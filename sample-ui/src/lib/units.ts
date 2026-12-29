import { useSyncExternalStore } from "react"
import { formatNumber } from "./format"

/*
 * ĐƠN VỊ TÍNH. Khối lượng luôn lưu và cộng theo kg, giá theo ₫/kg. Đơn vị khác chỉ là cách nhập và cách hiện.
 * Hệ số và tỷ giá lấy từ danh mục measurement_unit của hệ thống (KG, TA, TON, VND, USD, EUR).
 */
export type Unit = {
  code: string
  /** Chữ đi sau con số: "kg", "thùng". */
  label: string
  /** Một đơn vị nặng bao nhiêu kg. */
  kg: number
  /** Số chữ số lẻ, giống nhau trong cả cột để dễ dò. */
  digits?: number
}

export const KG: Unit = { code: "kg", label: "kg", kg: 1, digits: 0 }
export const WEIGHTS: Unit[] = [KG, { code: "ta", label: "tạ", kg: 100, digits: 1 }, { code: "tan", label: "tấn", kg: 1000, digits: 2 }]

/** Quy cách đóng gói do người bán khai. Mỗi nguồn hàng một khối lượng tịnh, nên không có hệ số chung cho "thùng". */
export type Pack = { name: string; kg: number }
export const PACK_NAMES = ["Thùng", "Sọt", "Bao"]
export const packText = (pack?: Pack) => (pack ? `${pack.name} ${formatNumber(pack.kg)} kg` : "Hàng xá, không đóng gói")
const packUnit = (pack: Pack): Unit => ({ code: "pack", label: pack.name.toLowerCase(), kg: pack.kg })

/** Các đơn vị nhập được cho một mặt hàng: kg, tạ, tấn và quy cách đóng gói nếu có. */
export const unitsFor = (pack?: Pack) => (pack && pack.kg > 0 ? [...WEIGHTS, packUnit(pack)] : WEIGHTS)

/** Đơn vị mà người đăng đã dùng để khai. */
export type Declared = { unit?: "kg" | "ta" | "tan" | "pack"; pack?: Pack }
export const unitOf = (row: Declared) => unitsFor(row.pack).find((unit) => unit.code === row.unit) ?? KG

export type Currency = { code: "VND" | "USD" | "EUR"; symbol: string; name: string; /** Một đơn vị bằng bao nhiêu đồng. */ vnd: number; digits: number }
export const CURRENCIES: Currency[] = [
  { code: "VND", symbol: "₫", name: "Đồng", vnd: 1, digits: 0 },
  { code: "USD", symbol: "US$", name: "Đô la Mỹ", vnd: 26350, digits: 2 },
  { code: "EUR", symbol: "€", name: "Euro", vnd: 30720, digits: 2 },
]
/** Ngày của tỷ giá. Luôn ghi cạnh số tiền quy đổi, vì đó chỉ là số tham khảo. */
export const RATE_DATE = "2026-12-28"

const fixed = (value: number, digits: number, max = digits) => new Intl.NumberFormat("vi-VN", { minimumFractionDigits: digits, maximumFractionDigits: max }).format(value)
const loose = (value: number) => fixed(value, 0, 3)

/** 350 thùng */
export const weightIn = (kg: number, unit: Unit) => `${loose(kg / unit.kg)} ${unit.label}`
/** 370.000 ₫/thùng */
export const priceIn = (price: number, unit: Unit) => `${formatNumber(price * unit.kg)} ₫/${unit.label}`
/** 3.500 kg (350 thùng): dùng trên đơn hàng, xác nhận và hồ sơ, nơi con số là cam kết. */
export const weightBoth = (kg: number, unit: Unit) => (unit.kg === 1 ? weightIn(kg, KG) : `${weightIn(kg, KG)} (${weightIn(kg, unit)})`)
export const priceBoth = (price: number, unit: Unit) => (unit.kg === 1 ? priceIn(price, KG) : `${priceIn(price, KG)} (${priceIn(price, unit)})`)

/** Con số người dùng đã gõ và đơn vị họ chọn. */
export type Measure = { amount: number | null; unit: string }
const pick = (units: Unit[], code: string) => units.find((unit) => unit.code === code) ?? units[0]
const clean = (value: number) => Number(value.toFixed(6))
/** Khối lượng đã gõ, tính ra kg. */
export const toKg = ({ amount, unit }: Measure, units: Unit[]) => (amount === null ? null : clean(amount * pick(units, unit).kg))
/** Giá đã gõ, tính ra ₫/kg. */
export const toPrice = ({ amount, unit }: Measure, units: Unit[]) => (amount === null ? null : clean(amount / pick(units, unit).kg))
/** Đổi đơn vị mà giữ nguyên khối lượng hoặc mức giá thật. */
export function switchUnit(value: Measure, to: string, units: Unit[], kind: "weight" | "price"): Measure {
  const ratio = pick(units, value.unit).kg / pick(units, to).kg
  return { unit: to, amount: value.amount === null ? null : Number((kind === "weight" ? value.amount * ratio : value.amount / ratio).toFixed(3)) }
}

/* Đơn vị người xem chọn để so sánh, nhớ trên máy của họ. */
const KEY = "farmora-sample-units"
const listeners = new Set<() => void>()
const read = () => {
  const [weight, currency] = (localStorage.getItem(KEY) ?? "").split(",")
  return { weight: WEIGHTS.find((unit) => unit.code === weight) ?? KG, currency: CURRENCIES.find((item) => item.code === currency) ?? CURRENCIES[0] }
}
let chosen = read()

export function setUnits(next: { weight?: string; currency?: string }) {
  localStorage.setItem(KEY, [next.weight ?? chosen.weight.code, next.currency ?? chosen.currency.code].join())
  chosen = read()
  listeners.forEach((notify) => notify())
}

export type Kind = "weight" | "price" | "money"

/** Viết số theo đơn vị người xem chọn. Dùng cho bảng và thẻ hàng, nơi cần so sánh. */
export function useUnits() {
  const { weight, currency } = useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => chosen
  )
  const unit = { weight: weight.label, price: `${currency.symbol}/${weight.label}`, money: currency.symbol }
  const number = (kind: Kind, value: number) =>
    kind === "weight" ? fixed(value / weight.kg, weight.digits!, 3) : fixed((kind === "price" ? value * weight.kg : value) / currency.vnd, currency.digits)
  return {
    weight,
    currency,
    unit,
    /** Chỉ con số: đơn vị đã nằm ở tiêu đề cột. */
    number,
    /** Con số kèm đơn vị. */
    text: (kind: Kind, value: number) => (kind === "price" ? `${number(kind, value)} ${unit.price}` : `${number(kind, value)} ${unit[kind]}`),
    /** Cách ghi gốc, chỉ có khi khác với đơn vị đang xem. */
    original: (kind: Kind, value: number, declared: Unit = KG) => {
      const foreign = currency.code !== "VND"
      if (kind === "money") return foreign ? `${formatNumber(value)} ₫` : undefined
      if (kind === "price") return foreign || declared.kg !== weight.kg ? priceIn(value, declared) : undefined
      return declared.kg !== weight.kg && declared.kg !== 1 ? weightIn(value, declared) : undefined
    },
  }
}
export type Units = ReturnType<typeof useUnits>
