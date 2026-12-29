import type { ComponentType } from "react"
import { Buttons, DataDisplay, Feedback, Inputs, Messaging, Navigation, Overlays, Progress, Statuses } from "./components"
import { Business } from "./business"
import { Colors, Icons, Mapping, Overview, Spacing, Templates, Typography, Writing } from "./foundations"

type Page = { group: string; label: string; path: string; component: ComponentType }

export const PAGES: Page[] = [
  { group: "Bắt đầu", label: "Giới thiệu", path: "/", component: Overview },
  { group: "Chuẩn chung", label: "Màu", path: "/mau-sac", component: Colors },
  { group: "Chuẩn chung", label: "Chữ", path: "/chu", component: Typography },
  { group: "Chuẩn chung", label: "Khoảng cách, bo góc", path: "/khoang-cach", component: Spacing },
  { group: "Chuẩn chung", label: "Biểu tượng", path: "/bieu-tuong", component: Icons },
  { group: "Chuẩn chung", label: "Cách viết, số liệu", path: "/cach-viet", component: Writing },
  { group: "Component", label: "Khung nghiệp vụ", path: "/nghiep-vu", component: Business },
  { group: "Component", label: "Nút", path: "/nut", component: Buttons },
  { group: "Component", label: "Ô nhập và form", path: "/form", component: Inputs },
  { group: "Component", label: "Điều hướng", path: "/dieu-huong", component: Navigation },
  { group: "Component", label: "Bảng và bộ lọc", path: "/du-lieu", component: DataDisplay },
  { group: "Component", label: "Trạng thái và nhãn", path: "/trang-thai", component: Statuses },
  { group: "Component", label: "Tiến độ, lịch sử", path: "/tien-do", component: Progress },
  { group: "Component", label: "Phản hồi", path: "/phan-hoi", component: Feedback },
  { group: "Component", label: "Hộp thoại và menu", path: "/hop-thoai", component: Overlays },
  { group: "Component", label: "Trao đổi", path: "/trao-doi", component: Messaging },
  { group: "Áp dụng", label: "Trang mẫu", path: "/trang-mau", component: Templates },
  { group: "Áp dụng", label: "Bảng thay thế", path: "/bang-thay-the", component: Mapping },
]
