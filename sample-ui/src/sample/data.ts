// Dữ liệu minh họa. Không gọi backend, không dùng thông tin của người thật.
import field from "@/assets/hero-harvest.jpg"
import packing from "@/assets/card-transport.jpg"
import type { Option } from "@/components/farmora/form"
import type { Declared } from "@/lib/units"

export type Photo = { src: string; alt: string }
export type Lot = Declared & {
  /** Ảnh người bán chụp. */
  photos?: Photo[]
  code: string
  product: string
  grade: string
  /** ₫/kg. Đơn vị người bán đã khai nằm ở unit và pack. */
  price: number
  /** Khối lượng đăng bán, và phần đã có đơn đặt, tính bằng kg. */
  total: number
  sold: number
  /** Đặt tối thiểu mỗi đơn. */
  min: number
  from: string
  to: string
  seller: string
  province: string
  origin: boolean
  status: "DRAFT" | "PUBLISHED" | "PARTIAL" | "SOLD_OUT" | "EXPIRED"
}

/** Ngày cố định của bộ mẫu, để lịch và thời hạn luôn hiện đúng như thiết kế. */
export const TODAY = "2026-12-28"
export const SELLER = "HTX Xoài Thuận Nam"
export const BUYER = "Siêu thị GreenBasket"

/** Ảnh mẫu dùng chung của bộ thư viện, không phải ảnh thật của từng lô. */
const FIELD: Photo = { src: field, alt: "Thu hoạch tại vườn" }
const PACKING: Photo = { src: packing, alt: "Đóng thùng và xếp hàng lên xe" }

export const LOTS: Lot[] = [
  { code: "SL-0331", photos: [FIELD, PACKING], product: "Xoài Cát Hòa Lộc", grade: "Loại 1", unit: "pack", pack: { name: "Thùng", kg: 10 }, price: 37000, total: 3500, sold: 1000, min: 200, from: "2027-01-04", to: "2027-01-12", seller: SELLER, province: "Đồng Tháp", origin: true, status: "PARTIAL" },
  { code: "SL-0329", photos: [PACKING, FIELD], product: "Xoài Cát Chu", grade: "Loại 1", unit: "pack", pack: { name: "Sọt", kg: 20 }, price: 28500, total: 2400, sold: 1200, min: 200, from: "2026-12-27", to: "2027-01-06", seller: SELLER, province: "Đồng Tháp", origin: true, status: "PARTIAL" },
  { code: "SL-0328", product: "Thanh long ruột đỏ", grade: "Loại 1", price: 26000, total: 2600, sold: 0, min: 300, from: "2026-12-27", to: "2027-01-03", seller: "Phạm Văn Lộc", province: "Bình Thuận", origin: false, status: "PUBLISHED" },
  { code: "SL-0325", photos: [FIELD, PACKING], product: "Bưởi da xanh", grade: "Loại 1", unit: "pack", pack: { name: "Thùng", kg: 20 }, price: 42000, total: 1800, sold: 600, min: 100, from: "2026-12-26", to: "2027-01-05", seller: "HTX Bưởi Mỹ Thạnh", province: "Bến Tre", origin: true, status: "PARTIAL" },
  { code: "SL-0322", photos: [PACKING], product: "Bơ 034", grade: "Loại 2", unit: "ta", price: 31000, total: 2200, sold: 0, min: 200, from: "2027-01-08", to: "2027-01-20", seller: "Trần Thị Lan", province: "Đắk Lắk", origin: true, status: "PUBLISHED" },
  { code: "SL-0319", product: "Xoài Đài Loan", grade: "Loại 2", unit: "tan", price: 18500, total: 4000, sold: 0, min: 500, from: "2027-01-06", to: "2027-01-15", seller: SELLER, province: "Đồng Tháp", origin: true, status: "DRAFT" },
  { code: "SL-0310", product: "Xoài Cát Hòa Lộc", grade: "Loại 2", unit: "pack", pack: { name: "Thùng", kg: 10 }, price: 29000, total: 1600, sold: 1600, min: 200, from: "2026-12-24", to: "2026-12-31", seller: SELLER, province: "Đồng Tháp", origin: true, status: "SOLD_OUT" },
]
export const MY_LOTS = LOTS.filter((lot) => lot.seller === SELLER)
export const ON_SALE = LOTS.filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIAL")

export type Demand = Declared & { code: string; buyer: string; product: string; grade: string; kg: number; max: number; closes: string; by: string; place: string }
export const DEMANDS: Demand[] = [
  { code: "YC-0218", buyer: BUYER, product: "Xoài Cát Hòa Lộc", grade: "Loại 1", kg: 2000, max: 39000, closes: "2026-12-28T17:00:00", by: "2027-01-08", place: "Quận 7, TP. Hồ Chí Minh" },
  { code: "YC-0221", buyer: "Nông sản Thủ Đức", product: "Xoài Cát Chu", grade: "Loại 1", kg: 800, max: 30000, closes: "2026-12-30T17:00:00", by: "2027-01-05", place: "Thủ Đức, TP. Hồ Chí Minh" },
  { code: "YC-0224", buyer: "Chế biến Miền Tây", product: "Xoài Đài Loan", grade: "Loại 2", unit: "tan", kg: 6000, max: 19000, closes: "2027-01-02T17:00:00", by: "2027-01-12", place: "Ninh Kiều, Cần Thơ" },
  { code: "YC-0226", buyer: "Siêu thị An Phú", product: "Bưởi da xanh", grade: "Loại 1", unit: "ta", kg: 1500, max: 44000, closes: "2027-01-03T17:00:00", by: "2027-01-10", place: "Quận 2, TP. Hồ Chí Minh" },
]

export const PROPOSALS = [
  { id: "P1", seller: SELLER, province: "Đồng Tháp", price: 36500, kg: 2000, date: "2027-01-05", grade: "Loại 1", origin: true, orders: 14 },
  { id: "P2", seller: "Lê Minh Tâm", province: "Tiền Giang", price: 35000, kg: 1500, date: "2027-01-07", grade: "Loại 1", origin: false, orders: 3 },
  { id: "P3", seller: "HTX Trái cây Cái Bè", province: "Tiền Giang", price: 38200, kg: 2000, date: "2027-01-04", grade: "Loại 1", origin: true, orders: 22 },
]
export type Proposal = (typeof PROPOSALS)[number]

export const ORDER_STEPS = ["Đã chốt", "Đang giao", "Đã nhận", "Đã chuyển tiền", "Hoàn tất"]
export const ORDER_CODES = ["AGREED", "DELIVERING", "RECEIVED", "PAID", "DONE"]
/** Việc tiếp theo của mỗi mốc: ai làm, làm gì. */
export const ORDER_NEXT = [
  { who: "supplier", task: "giao hàng", action: "Bắt đầu giao", done: "bắt đầu giao hàng" },
  { who: "buyer", task: "nhận và kiểm hàng", action: "Đã nhận đủ hàng", done: "xác nhận đã nhận hàng" },
  { who: "buyer", task: "chuyển tiền", action: "Tôi đã chuyển tiền", done: "báo đã chuyển tiền" },
  { who: "supplier", task: "xác nhận đã nhận tiền", action: "Đã nhận đủ tiền", done: "xác nhận đã nhận tiền" },
]

export type Order = Declared & { code: string; seller: string; buyer: string; product: string; kg: number; price: number; step: number; due: string; disputed?: boolean }
const ORDERS: Order[] = [
  { code: "DH-1042", seller: SELLER, buyer: BUYER, product: "Xoài Cát Hòa Lộc", unit: "pack", pack: { name: "Thùng", kg: 10 }, kg: 1000, price: 37000, step: 2, due: "2026-12-30" },
  { code: "DH-1045", seller: SELLER, buyer: "Siêu thị An Phú", product: "Xoài Cát Chu", unit: "pack", pack: { name: "Sọt", kg: 20 }, kg: 1200, price: 28500, step: 1, due: "2026-12-28" },
  { code: "DH-1040", seller: "HTX Bưởi Mỹ Thạnh", buyer: BUYER, product: "Bưởi da xanh", unit: "pack", pack: { name: "Thùng", kg: 20 }, kg: 600, price: 42000, step: 1, due: "2026-12-29" },
  { code: "DH-1038", seller: SELLER, buyer: BUYER, product: "Xoài Cát Hòa Lộc", unit: "pack", pack: { name: "Thùng", kg: 10 }, kg: 700, price: 29000, step: 2, due: "2026-12-26", disputed: true },
  { code: "DH-1031", seller: SELLER, buyer: BUYER, product: "Xoài Cát Hòa Lộc", unit: "pack", pack: { name: "Thùng", kg: 10 }, kg: 900, price: 29000, step: 4, due: "2026-12-20" },
]
/** Người bán đang ở bước chờ xác nhận tiền, người mua ở bước chờ chuyển tiền: mỗi vai trò có một việc để thử. */
export const ordersOf = (area?: string) =>
  ORDERS.filter((order) => (area === "supplier" ? order.seller === SELLER : area === "buyer" ? order.buyer === BUYER : true)).map((order) => (area === "supplier" && order.code === "DH-1042" ? { ...order, step: 3 } : order))

const option = (label: string): Option => ({ value: label.toLowerCase().replaceAll(" ", "-"), label })
export const PRODUCTS = ["Xoài Cát Hòa Lộc", "Xoài Cát Chu", "Xoài Đài Loan", "Thanh long ruột đỏ", "Thanh long ruột trắng", "Bưởi da xanh", "Bưởi năm roi", "Bơ 034", "Sầu riêng Ri6", "Sầu riêng Monthong", "Chôm chôm nhãn", "Cam sành"].map(option)
export const PROVINCES = ["An Giang", "Bến Tre", "Bình Thuận", "Cần Thơ", "Đắk Lắk", "Đồng Nai", "Đồng Tháp", "Lâm Đồng", "Long An", "Tây Ninh", "Tiền Giang", "TP. Hồ Chí Minh", "Vĩnh Long"].map(option)
