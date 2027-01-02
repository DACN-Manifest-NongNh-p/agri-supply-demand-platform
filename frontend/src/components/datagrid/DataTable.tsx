// The common list table: named columns, sorting by a column header, a row count per page and paging, so
// a long list never runs off the page. Rows can open something (a page, a side panel) on click or Enter.
import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Inbox } from "lucide-react";
import "./datagrid.css";
import { t } from "@/i18n";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** The value to sort by; a column without it cannot be sorted. */
  sort?: (row: T) => string | number | null | undefined;
  align?: "left" | "right" | "center";
  width?: string;
  /** Hidden on narrow screens (secondary details). */
  optional?: boolean;
};

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectedKey?: string;
  /** Rows a page can show; the first is the default. */
  pageSizes?: number[];
  initialSort?: { key: string; dir: "asc" | "desc" };
  empty?: ReactNode;
  loading?: boolean;
  /** Extra class on a row (overdue, alert…). */
  rowClass?: (row: T) => string | undefined;
  /** Names the rows in the footer ("12 profiles"). */
  noun?: [string, string];
};

export function DataTable<T>({ rows, columns, rowKey, onRowClick, selectedKey, pageSizes = [10, 20, 50], initialSort, empty = t("dataTable.nothingMatchesTheseFilters"), loading, rowClass, noun = [t("dataTable.row"), t("dataTable.rows")] }: Props<T>) {
  const [sort, setSort] = useState(initialSort ?? null);
  const [size, setSize] = useState(pageSizes[0]);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((item) => item.key === sort.key);
    if (!column?.sort) return rows;
    const by = column.sort;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const x = by(a);
      const y = by(b);
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi")) * sign;
    });
  }, [rows, columns, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages - 1);
  const shown = sorted.slice(current * size, current * size + size);
  const first = sorted.length === 0 ? 0 : current * size + 1;
  const last = current * size + shown.length;

  const toggleSort = (key: string) => {
    setSort((now) => (now?.key !== key ? { key, dir: "asc" } : now.dir === "asc" ? { key, dir: "desc" } : null));
    setPage(0);
  };

  // A few page numbers around the current one, with the first and the last.
  const numbers = [...new Set([0, current - 1, current, current + 1, pages - 1])].filter((n) => n >= 0 && n < pages).sort((a, b) => a - b);

  return (
    <div className="dg">
      <div className="dg-scroll">
        <table className="dg-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const on = sort?.key === column.key;
                const classes = [column.align && `is-${column.align}`, column.optional && "is-optional"].filter(Boolean).join(" ") || undefined;
                return (
                  <th key={column.key} className={classes} style={column.width ? { width: column.width } : undefined} aria-sort={on ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}>
                    {column.sort ? (
                      <button type="button" className={on ? "dg-sort is-on" : "dg-sort"} onClick={() => toggleSort(column.key)}>
                        {column.header}
                        {on ? sort!.dir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} /> : <ArrowUpDown size={13} />}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              Array.from({ length: 5 }, (_, index) => (
                <tr key={index} className="dg-skeleton">
                  {columns.map((column) => (
                    <td key={column.key} className={column.optional ? "is-optional" : undefined}>
                      <span />
                    </td>
                  ))}
                </tr>
              ))
            ) : shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="dg-empty">
                  <Inbox size={22} aria-hidden="true" />
                  <span>{empty}</span>
                </td>
              </tr>
            ) : (
              shown.map((row) => {
                const key = rowKey(row);
                const classes = [onRowClick && "is-clickable", key === selectedKey && "is-selected", rowClass?.(row)].filter(Boolean).join(" ") || undefined;
                return (
                  <tr
                    key={key}
                    className={classes}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === "Enter" && event.target === event.currentTarget) onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {columns.map((column) => (
                      <td key={column.key} className={[column.align && `is-${column.align}`, column.optional && "is-optional"].filter(Boolean).join(" ") || undefined}>
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <footer className="dg-foot">
        <span className="dg-count">
          {t("dataTable.firstLastSortedNoun", { first, last, sorted: sorted.length, noun: sorted.length === 1 ? noun[0] : noun[1] })}
        </span>
        <label className="dg-size">
          {t("dataTable.rowsPerPage")}
          <select
            value={size}
            onChange={(event) => {
              setSize(Number(event.target.value));
              setPage(0);
            }}
          >
            {pageSizes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <nav className="dg-pager" aria-label={t("dataTable.pages")}>
          <button type="button" aria-label={t("dataTable.firstPage")} disabled={current === 0} onClick={() => setPage(0)}>
            <ChevronsLeft size={15} />
          </button>
          <button type="button" aria-label={t("dataTable.previousPage")} disabled={current === 0} onClick={() => setPage(current - 1)}>
            <ChevronLeft size={15} />
          </button>
          {numbers.map((n, index) => (
            <span key={n} className="dg-page-wrap">
              {index > 0 && n - numbers[index - 1] > 1 && <span className="dg-gap">…</span>}
              <button type="button" className={n === current ? "is-current" : undefined} aria-current={n === current ? "page" : undefined} onClick={() => setPage(n)}>
                {n + 1}
              </button>
            </span>
          ))}
          <button type="button" aria-label={t("dataTable.nextPage")} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            <ChevronRight size={15} />
          </button>
          <button type="button" aria-label={t("dataTable.lastPage")} disabled={current >= pages - 1} onClick={() => setPage(pages - 1)}>
            <ChevronsRight size={15} />
          </button>
        </nav>
      </footer>
    </div>
  );
}

/** Two lines in one cell: the main value and a muted detail. */
export function Cell({ main, sub }: { main: ReactNode; sub?: ReactNode }) {
  return (
    <span className="dg-cell">
      <strong>{main}</strong>
      {sub && <small>{sub}</small>}
    </span>
  );
}
