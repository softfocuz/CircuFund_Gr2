import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";

/** True when any of `keys` on `row` contains the query (case-insensitive). Keys may be functions. */
export function matchesSearch(row, query, keys) {
  if (!query) return true;
  const needle = query.trim().toLowerCase();
  return keys.some((key) => {
    const value = typeof key === "function" ? key(row) : row[key];
    return String(value ?? "").toLowerCase().includes(needle);
  });
}

/**
 * Debounced search input. Optional `suggestions` (array of { key, label, hint, icon })
 * show as a dropdown; picking one calls onSelect(suggestion).
 */
export default function SearchEngine({ value, onChange, placeholder = "Search…", delay = 200, suggestions, onSelect, className = "" }) {
  const [text, setText] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef(null);

  useEffect(() => setText(value || ""), [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if ((value || "") !== text) onChange(text);
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const list = suggestions && text ? suggestions.slice(0, 8) : [];

  function pick(s) {
    onSelect?.(s);
    setText("");
    onChange("");
    setOpen(false);
  }

  function onKeyDown(e) {
    if (!list.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(list[highlight]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className={`search-box ${className}`} ref={boxRef}>
      <Icon name="search" size={16} />
      <input
        className="input"
        type="search"
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setHighlight(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {text ? (
        <button type="button" className="icon-btn icon-btn-sm clear" onClick={() => { setText(""); onChange(""); }} aria-label="Clear search">
          <Icon name="x" size={14} />
        </button>
      ) : null}
      {open && list.length ? (
        <div className="search-suggestions" role="listbox">
          {list.map((s, i) => (
            <button
              key={s.key}
              type="button"
              role="option"
              aria-selected={i === highlight}
              className="dropdown-item"
              style={i === highlight ? { background: "var(--surface-2)" } : undefined}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(s)}
            >
              <Icon name={s.icon || "arrowRight"} size={16} />
              <span className="grow">
                <span className="strong">{s.label}</span>
                {s.hint ? <span className="tiny muted" style={{ display: "block" }}>{s.hint}</span> : null}
              </span>
            </button>
          ))}
        </div>
      ) : open && suggestions && text ? (
        <div className="search-suggestions"><div className="dropdown-item muted">No matches</div></div>
      ) : null}
    </div>
  );
}
