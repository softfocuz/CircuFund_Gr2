import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/statuses";
import { useApi } from "../../hooks/useApi";
import { dashboardService } from "../../api/services";
import { BrandMark, Icon } from "../common/Icons";
import { NAVIGATION } from "./navigation";

const COLLAPSE_KEY = "sidebar-collapsed";

export function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const summary = useApi(() => dashboardService.summary(), [user.id, user.role]);
  const counts = summary.data || {};
  const sections = NAVIGATION[user.role] || [];
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {}
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    return () => document.documentElement.classList.remove("sidebar-collapsed");
  }, [collapsed]);

  return (
    <>
      <div className={`sidebar-backdrop ${open ? "open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? "open" : ""} ${collapsed ? "collapsed" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <BrandMark />
          <div className="brand-text">
            <div className="brand-name">Circu<span>Fund</span></div>
            <div className="brand-role">{ROLES[user.role]}</div>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-toggle"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <span aria-hidden="true" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1 }}>{collapsed ? ">" : "<"}</span>
          </button>
        </div>
        <nav className="nav">
          {sections.map((section) => (
            <div key={section.section}>
              <div className="nav-section">{section.section}</div>
              {section.items.map((item) => {
                const count = item.badge ? counts[item.badge] : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
                    onClick={onClose}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon name={item.icon} size={17} />
                    <span className="nav-label">{item.label}</span>
                    {count ? <span className="nav-count">{count}</span> : null}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar" title={collapsed ? user.full_name : undefined}>{initials(user.full_name)}</span>
          <div className="grow sidebar-user-text">
            <div className="small strong" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.full_name}</div>
            <div className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</div>
          </div>
          <button type="button" className="icon-btn" onClick={logout} title="Sign out" aria-label="Sign out">
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>
    </>
  );
}