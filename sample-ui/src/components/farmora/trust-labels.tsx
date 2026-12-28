import { MapPinCheck, MapPinOff, ShieldCheck } from "lucide-react"
import { IconLabel } from "./status-badge"

/** Người bán đã được xác minh. Đặt ngay cạnh tên người bán. */
export const IdentityIcon = () => <IconLabel tone="success" icon={ShieldCheck} label="Đã xác minh danh tính" note="Điều phối viên đã đối chiếu người bán với giấy tờ." />

/** Vườn đã đối chiếu giấy tờ chưa. Đặt cạnh tên vườn hoặc nơi trồng. */
export const OriginIcon = ({ origin }: { origin: boolean }) =>
  origin ? (
    <IconLabel tone="success" icon={MapPinCheck} label="Đã đối chiếu nguồn gốc" note="Giấy tờ của vườn đã được điều phối viên duyệt." />
  ) : (
    <IconLabel tone="neutral" icon={MapPinOff} label="Chưa đối chiếu nguồn gốc" note="Người bán chưa gửi giấy tờ vườn, hoặc giấy tờ đang chờ duyệt." />
  )
