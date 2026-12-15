import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/statuses";
import { Icon } from "../common/Icons";
import DateTime from "../common/DateTime";
import NotificationBell from "./NotificationBell";
import SearchEngine from "../common/SearchEngine";
import { flatNavigation } from "./navigation";
import { initials } from "./Sidebar";

const BASE = { admin: "/admin", organizer: "/organizer", member: "/member" };

/** Floating top bar: menu toggle, quick search (jump to any page), clock, notifications, account menu. */
export default function FloatBar({ onMenu }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const pages = flatNavigation(user.role);
  const suggestions = pages
    .filter((p) => p.label.toLowerCase().includes(query.toLowerCase()))
    .map((p) => ({ key: p.to, label: p.label, hint: "Go to page", icon: p.icon, to: p.to }));

  return (
    <header className="float-bar">
      <button type="button" className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu">
        <Icon name="menu" />
      </button>
      <SearchEngine
        className="float-bar-search"
        value={query}
        onChange={setQuery}
        delay={0}
        placeholder="Jump to a page…"
        suggestions={suggestions}
        onSelect={(s) => navigate(s.to)}
      />
      <div className="grow" />
      <DateTime />
      <NotificationBell />
      <div className="dropdown" ref={menuRef}>
        <button type="button" className="icon-btn" style={{ width: "auto", padding: "0 4px" }} onClick={() => setMenuOpen((o) => !o)} aria-label="Account menu">
          <span className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>{initials(user.full_name)}</span>
        </button>
        {menuOpen ? (
          <div className="dropdown-panel" style={{ width: 250 }}>
            <div className="dropdown-head" style={{ flexDirection: "column", alignItems: "flex-start", gap: 2 }}>
              <strong>{user.full_name}</strong>
              <span className="tiny muted">{ROLES[user.role]} · {user.email}</span>
            </div>
            <Link className="dropdown-item" to={`${BASE[user.role]}/profile`} onClick={() => setMenuOpen(false)}>
              <Icon name="user" size={16} /> My profile
            </Link>
            {user.role !== "admin" ? (
              <Link className="dropdown-item" to={`${BASE[user.role]}/guide`} onClick={() => setMenuOpen(false)}>
                <Icon name="book" size={16} /> User guide
              </Link>
            ) : null}
            <button type="button" className="dropdown-item" onClick={logout}>
              <Icon name="logout" size={16} /> Sign out
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
