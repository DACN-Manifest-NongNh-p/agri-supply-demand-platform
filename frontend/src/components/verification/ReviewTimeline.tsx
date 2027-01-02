// The profiles of an account and what became of each: name and version, the coordinator's words, then who and when.
import { cn } from "@/lib/utils";

export type ReviewLine = { id: string; name: string; version: string; note?: string | null; line: string };

export function ReviewTimeline({ items, strong }: { items: ReviewLine[]; /** Every dot filled and the names bold, not only the newest dot. */ strong?: boolean }) {
  return (
    <ol className="flex flex-col">
      {items.map(({ id, name, version, note, line }, index) => (
        <li key={id} className="relative flex gap-3 pb-4 last:pb-0">
          {index < items.length - 1 && <span aria-hidden className="absolute top-3 bottom-0 left-1 w-px -translate-x-1/2 bg-border" />}
          <span aria-hidden className={cn("relative mt-2 size-2 shrink-0 rounded-full border-2 border-primary", strong || index === 0 ? "bg-primary" : "bg-card")} />
          <div className="min-w-0 flex-1">
            <p className={cn("flex justify-between gap-4", strong ? "font-semibold" : "font-medium")}>
              <span className="min-w-0 wrap-break-word">{name}</span>
              <span className="tabular">{version}</span>
            </p>
            {note && <p className="wrap-break-word whitespace-pre-line">{note}</p>}
            <p className="text-sm text-muted-foreground">{line}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
