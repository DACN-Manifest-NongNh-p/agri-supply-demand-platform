// Shared by the production plan and supply lot pages (SUP-04, SUP-05).
import { CropArt } from "@/components/farmora/crop-art";
import { cropOf, cropTint } from "@/lib/crops";
import { useProtectedImage } from "@/lib/supply/api";
import { cn } from "@/lib/utils";
import { evidencePath, STOCK_PARTS, type Stock } from "./lotFacts";

/** A thin bar of a part of a whole; a warning colour when the part is larger than the whole. */
export function Share({ part, whole }: { part: number; whole: number }) {
  return (
    <span aria-hidden className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <span className={cn("block h-full rounded-full bg-primary", part > whole && "bg-warning")} style={{ width: `${whole > 0 ? Math.min(100, (part / whole) * 100) : 0}%` }} />
    </span>
  );
}

/** The lot's own photo, or the drawing of its fruit while it has none. */
export function LotPhoto({ lotId, evidenceId, product, className }: { lotId: string; evidenceId: string | null; /** English name, to pick the drawing. */ product: string; className?: string }) {
  const url = useProtectedImage(evidenceId ? evidencePath(lotId, evidenceId) : null);
  if (url) return <img src={url} alt="" className={cn("shrink-0 rounded-md object-cover", className)} />;
  const crop = cropOf(product);
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-md", className)} style={cropTint(crop, 14)}>
      <CropArt crop={crop} className="size-3/4" />
    </span>
  );
}

export const Swatch = ({ fill }: { fill: string }) => <span aria-hidden className={cn("inline-block size-3 shrink-0 rounded-sm border border-primary", fill)} />;

/** The three parts of a lot as one bar. Words and figures stand beside it: colour is never the only sign. */
export function StockBar({ stock, total }: { stock: Stock; total: number }) {
  return (
    <span aria-hidden className="flex h-3 w-full overflow-hidden rounded-sm border border-primary">
      {STOCK_PARTS.map((part) => (
        <span key={part.key} className={cn("h-full", part.fill)} style={{ width: `${total > 0 ? (stock[part.key] / total) * 100 : 0}%` }} />
      ))}
    </span>
  );
}
