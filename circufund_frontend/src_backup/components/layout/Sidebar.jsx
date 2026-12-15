import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ROLES } from "../../constants/statuses";
import { useApi } from "../../hooks/useApi";
import { dashboardService } from "../../api/services";
import { BrandMark, Icon } from "../common/Icons";
import { NAVIGATION } from "./navigation";

export function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const summary = useApi(() => dashboardService.summary(), [user.id, user.role]);
  const counts = summary.data || {};
  const sections = NAVIGATION[user.role] || [];

  return (
    <>
      <div className={`sidebar-backdrop ${open ? "open" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <BrandMark />
          <div>
            <div className="brand-name">Circu<span>Fund</span></div>
            <div className="brand-role">{ROLES[user.role]}</div>
          </div>
        </div>
        <nav className="nav">
          {sections.map((section) => (
            <div key={section.section}>
              <div className="nav-section">{section.section}</div>
              {section.items.map((item) => {
                const count = item.badge ? counts[item.badge] : 0;
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} onClick={onClose}>
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                    {count ? <span className="nav-count">{count}</span> : null}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{initials(user.full_name)}</span>
          <div className="grow">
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
