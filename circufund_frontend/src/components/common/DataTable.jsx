import { useEffect, useMemo, useState } from "react";
import { Icon } from "./Icons";
import { EmptyState, ErrorState } from "./States";

/**
 * Sortable, paginated table.
 * columns: [{ key, header, render?(row), sortable?, sortValue?(row), align?, className? }]
 */
export default function DataTable({
  columns, rows, loading = false, error = null, onRetry, rowKey = "id", onRowClick,
  pageSize: initialPageSize = 10, initialSort, emptyTitle = "No records found", emptyMessage, emptyIcon = "inbox",
  rowClassName,
}) {
  const [sort, setSort] = useState(initialSort || null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    const list = Array.isArray(rows) ? rows.slice() : [];
    if (!sort) return list;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return list;
    const get = col.sortValue || ((row) => row[col.key]);
    list.sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      const result = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en", { numeric: true });
      return sort.dir === "asc" ? result : -result;
    });
    return list;
  }, [rows, sort, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  useEffect(() => setPage(1), [rows?.length]);

  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);

  function toggleSort(col) {
    if (!col.sortable) return;
    setSort((s) => (s && s.key === col.key ? { key: col.key, dir: s.dir === "asc" ? "desc" : "asc" } : { key: col.key, dir: "asc" }));
  }

  if (error && !rows) return <div className="table-wrap"><ErrorState error={error} onRetry={onRetry} /></div>;

  const pages = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(pageCount, page + 2); p += 1) pages.push(p);

  return (
    <div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`${col.sortable ? "sortable" : ""} ${col.align === "right" ? "right" : ""}`}
                  onClick={() => toggleSort(col)}
                  aria-sort={sort && sort.key === col.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                >
                  {col.header}
                  {col.sortable ? (
                    <span className="sort-ind">
                      <Icon name={sort && sort.key === col.key ? (sort.dir === "asc" ? "chevronUp" : "chevronDown") : "sort"} size={12} />
                    </span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && !rows
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={`sk-${i}`}>
                    {columns.map((c) => (
                      <td key={c.key}><div className="skeleton" style={{ height: 14, width: `${50 + ((i * 17) % 40)}%` }} /></td>
                    ))}
                  </tr>
                ))
              : visible.map((row) => (
                  <tr
                    key={row[rowKey]}
                    className={`${onRowClick ? "clickable" : ""} ${rowClassName ? rowClassName(row) : ""}`}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((col) => (
                      <td key={col.key} className={`${col.align === "right" ? "right" : ""} ${col.className || ""}`}>
                        {col.render ? col.render(row) : row[col.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && rows && rows.length === 0 ? <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} /> : null}
      </div>
      {rows && rows.length > 0 ? (
        <div className="pagination">
          <span>
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, sorted.length)} of {sorted.length}
          </span>
          <div className="pages">
            <select className="select" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} aria-label="Rows per page">
              {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n} / page</option>)}
            </select>
            <button type="button" className="page-btn" onClick={() => setPage(page - 1)} disabled={page === 1} aria-label="Previous page">
              <Icon name="chevronLeft" size={14} />
            </button>
            {pages.map((p) => (
              <button key={p} type="button" className={`page-btn ${p === page ? "active" : ""}`} onClick={() => setPage(p)}>{p}</button>
            ))}
            <button type="button" className="page-btn" onClick={() => setPage(page + 1)} disabled={page === pageCount} aria-label="Next page">
              <Icon name="chevronRight" size={14} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
