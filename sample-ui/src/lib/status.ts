import { Ban, CalendarX2, ChartPie, CircleCheck, CircleDashed, CircleX, Clock, Info, PackageX, PencilLine, Store, TriangleAlert, Truck, type LucideIcon } from "lucide-react"

/** Màu nói lên ý nghĩa, không nói lên loại dữ liệu. Chỉ có 5 sắc thái cho toàn hệ thống. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger"

export const TONE_ICON: Record<Tone, LucideIcon> = {
  neutral: CircleDashed,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
}

export const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
}

type Status = { label: string; tone: Tone; icon?: LucideIcon; meaning: string }

/** Từ điển trạng thái: mọi trang lấy nhãn và màu tại đây, không tự đặt. */
export const STATUS = {
  verification: {
    NOT_SUBMITTED: { label: "Chưa gửi hồ sơ", tone: "neutral", meaning: "Chưa gửi giấy tờ xác minh" },
    SUBMITTED: { label: "Chờ duyệt", tone: "info", icon: Clock, meaning: "Đã gửi, điều phối viên chưa quyết định" },
    NEEDS_INFO: { label: "Cần bổ sung", tone: "warning", meaning: "Người dùng phải sửa hoặc gửi thêm giấy tờ" },
    VERIFIED: { label: "Đã xác minh", tone: "success", meaning: "Được mua bán trên sàn" },
    REJECTED: { label: "Bị từ chối", tone: "danger", meaning: "Không được mua bán trên sàn" },
  },
  lot: {
    DRAFT: { label: "Bản nháp", tone: "neutral", icon: PencilLine, meaning: "Chỉ người bán nhìn thấy" },
    PUBLISHED: { label: "Đang bán", tone: "success", icon: Store, meaning: "Người mua nhìn thấy và đặt được" },
    PARTIAL: { label: "Đã đặt một phần", tone: "info", icon: ChartPie, meaning: "Vẫn còn hàng để bán" },
    SOLD_OUT: { label: "Hết hàng", tone: "neutral", icon: PackageX, meaning: "Không còn khối lượng để bán" },
    EXPIRED: { label: "Quá hạn", tone: "warning", icon: CalendarX2, meaning: "Đã qua ngày giao cuối cùng" },
  },
  demand: {
    OPEN: { label: "Đang nhận báo giá", tone: "success", meaning: "Người bán gửi báo giá được" },
    CHOOSING: { label: "Chờ chọn người bán", tone: "warning", meaning: "Hết hạn nhận báo giá, người mua cần chọn" },
    AWARDED: { label: "Đã chọn", tone: "info", meaning: "Đã chuyển thành đơn hàng" },
    CANCELLED: { label: "Đã hủy", tone: "neutral", icon: Ban, meaning: "Người mua đã dừng yêu cầu" },
  },
  order: {
    AGREED: { label: "Đã chốt", tone: "info", meaning: "Hai bên đã xác nhận điều kiện" },
    DELIVERING: { label: "Đang giao", tone: "info", icon: Truck, meaning: "Hàng đã rời vườn" },
    RECEIVED: { label: "Đã nhận", tone: "warning", meaning: "Người mua cần chuyển tiền" },
    PAID: { label: "Đã chuyển tiền", tone: "info", meaning: "Người bán cần xác nhận đã nhận tiền" },
    DONE: { label: "Hoàn tất", tone: "success", meaning: "Hai bên đã xong nghĩa vụ" },
    DISPUTED: { label: "Có sự cố", tone: "danger", meaning: "Điều phối viên đang xử lý" },
  },
} satisfies Record<string, Record<string, Status>>

export type StatusGroup = keyof typeof STATUS
export const statusOf = (group: StatusGroup, code: string) => (STATUS[group] as Record<string, Status>)[code]
