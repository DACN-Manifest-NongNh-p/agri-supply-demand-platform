// Pages of a list with the number of results.
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./list.css";
import { t } from "@/i18n";

/** The page numbers to show: first, last, and the neighbours of the current one, with gaps. */
function pages(current: number, count: number): (number | "gap")[] {
  const wanted = new Set([1, count, current - 1, current, current + 1].filter((page) => page >= 1 && page <= count));
  const sorted = Array.from(wanted).sort((a, b) => a - b);
  const result: (number | "gap")[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("gap");
    result.push(page);
  });
  return result;
}

export function Pager({ page, size, total, onPage }: { page: number; size: number; total: number; onPage: (page: number) => void }) {
  if (total === 0) return null;
  const count = Math.max(1, Math.ceil(total / size));
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <div className="ls-pager">
      <span>
        {t("dataTable.fromToOfTotal", { from, to, total })}
      </span>
      {count > 1 && (
        <nav aria-label={t("dataTable.pages")}>
          <button type="button" className="ls-icon-btn" aria-label={t("dataTable.previousPage")} disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft size={16} />
          </button>
          {pages(page, count).map((item, index) =>
            item === "gap" ? (
              <span key={`gap-${index}`} className="ls-gap">
                …
              </span>
            ) : (
              <button key={item} type="button" className={item === page ? "ls-page is-current" : "ls-page"} aria-current={item === page ? "page" : undefined} onClick={() => onPage(item)}>
                {item}
              </button>
            ),
          )}
          <button type="button" className="ls-icon-btn" aria-label={t("dataTable.nextPage")} disabled={page >= count} onClick={() => onPage(page + 1)}>
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
