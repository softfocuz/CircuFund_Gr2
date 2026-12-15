import { Icon } from "./Icons";

/**
 * Row of select filters.
 *   filters: [{ key: "status", label: "All statuses", options: [{ value, label }] }]
 *   values:  { status: "pending" }   ("" or "all" = no filter)
 */
export default function FilterBar({ filters, values, onChange, children }) {
  const active = filters.some((f) => values[f.key] && values[f.key] !== "all");
  return (
    <div className="filter-bar">
      {children}
      {filters.map((f) => (
        <select
          key={f.key}
          className="select"
          value={values[f.key] || ""}
          aria-label={f.label}
          onChange={(e) => onChange({ ...values, [f.key]: e.target.value })}
        >
          <option value="">{f.label}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ))}
      {active ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onChange(Object.fromEntries(filters.map((f) => [f.key, ""])))}
        >
          <Icon name="x" size={13} /> Clear filters
        </button>
      ) : null}
    </div>
  );
}

/** Apply filter values to rows. `accessors` maps a filter key to a function when the row field differs. */
export function applyFilters(rows, values, accessors = {}) {
  return rows.filter((row) =>
    Object.entries(values).every(([key, value]) => {
      if (!value || value === "all") return true;
      const actual = accessors[key] ? accessors[key](row) : row[key];
      return String(actual) === String(value);
    })
  );
}
