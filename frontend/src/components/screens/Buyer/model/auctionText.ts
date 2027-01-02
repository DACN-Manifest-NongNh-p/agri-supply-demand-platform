// Words the auction pages share.
import type { AuctionView } from "@/lib/auction/api";
import { formatCalendarDate, formatDayMonth } from "@/lib/format";
import { t } from "@/i18n";
import { GRADE_LABEL } from "./catalog";
import type { QualityGrade } from "./types";
import { produceName } from "./demandText";

export const auctionProduce = (auction: AuctionView) => produceName(auction.productName, null, auction.varietyName);

export const auctionGrade = (auction: AuctionView) => (auction.grade ? (GRADE_LABEL[auction.grade as QualityGrade] ?? auction.grade) : null);

/** The status to show: an auction past its closing time takes no more bids, even before the server's clock marks it ended. */
export const shownStatus = (auction: AuctionView, now = Date.now()): AuctionView["status"] =>
  (auction.status === "ACTIVE" || auction.status === "SCHEDULED") && now >= Date.parse(auction.endAt) ? "ENDED" : auction.status;

const clock = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" });

/** "Opens 08:00, 11/01" */
export const opensAt = (iso: string) => t("buyer.auctions.opensAt", { time: `${clock.format(new Date(iso))}, ${formatDayMonth(iso)}` });

export const closedOn = (iso: string) => formatCalendarDate(iso);
