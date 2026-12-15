import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { notificationService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { timeAgo } from "../../utils/dates";
import { Icon } from "../common/Icons";

export const TYPE_ICONS = {
  application: "file", contribution: "coins", payout: "send", withdrawal: "savings", savings: "savings",
  invitation: "mail", wallet: "lock", group: "group", organizer_application: "shield", verification: "shield", system: "info",
};

export const ROLE_BASE = { admin: "/admin", organizer: "/organizer", member: "/member" };

/** Bell button with an unread counter and a dropdown of the latest notifications. */
export default function NotificationBell() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const result = useApi(() => notificationService.list(), [user.id]);
  const items = result.data || [];
  const unread = items.filter((n) => !n.is_read).length;

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  async function openItem(n) {
    setOpen(false);
    if (!n.is_read) await notificationService.markRead(n.id).catch(() => {});
    if (n.type === "organizer_application") await refreshUser();
    if (n.link) navigate(n.link);
  }

  return (
    <div className="dropdown" ref={ref}>
      <button type="button" className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
        <Icon name="bell" />
        {unread ? <span className="dot-count">{unread > 9 ? "9+" : unread}</span> : null}
      </button>
      {open ? (
        <div className="dropdown-panel">
          <div className="dropdown-head">
            <strong>Notifications</strong>
            {unread ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => notificationService.markAllRead()}>Mark all read</button>
            ) : null}
          </div>
          <div style={{ maxHeight: 360, overflowY: "auto" }}>
            {items.length === 0 ? (
              <div className="dropdown-item muted">You're all caught up.</div>
            ) : (
              items.slice(0, 6).map((n) => (
                <button key={n.id} type="button" className="dropdown-item" onClick={() => openItem(n)}>
                  <span className="list-icon" style={!n.is_read ? { color: "var(--rose)", background: "var(--accent-soft)" } : undefined}>
                    <Icon name={TYPE_ICONS[n.type] || "info"} size={16} />
                  </span>
                  <span className="grow">
                    <span className={n.is_read ? "" : "strong"} style={{ display: "block", color: "var(--text)" }}>{n.title}</span>
                    <span className="small" style={{ display: "block" }}>{n.message}</span>
                    <span className="tiny muted">{timeAgo(n.created_at)}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <div className="dropdown-foot">
            <Link to={`${ROLE_BASE[user.role]}/notifications`} onClick={() => setOpen(false)}>View all notifications</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
