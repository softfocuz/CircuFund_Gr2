import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { notificationService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { formatDateTime } from "../../utils/dates";
import { Icon } from "../../components/common/Icons";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import { EmptyState, ErrorState, LoadingState } from "../../components/common/States";

import { TYPE_ICONS } from "../../components/layout/NotificationBell";

/** Full notifications page with read/unread tabs. */
export default function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [tab, setTab] = useState("all");
  const result = useApi(() => notificationService.list(), []);
  const all = result.data || [];
  const list = all.filter((n) => (tab === "unread" ? !n.is_read : tab === "read" ? n.is_read : true));

  async function remove(n) {
    try {
      await notificationService.remove(n.id);
      toast.success("Notification deleted.");
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Notifications"
        description="Updates about your applications, payments, payouts and groups."
        actions={
          all.some((n) => !n.is_read) ? (
            <button type="button" className="btn" onClick={() => notificationService.markAllRead().then(() => toast.success("All marked as read."))}>
              <Icon name="check" size={15} /> Mark all as read
            </button>
          ) : null
        }
      />
      <div className="card">
        <Tabs
          tabs={[
            { key: "all", label: "All", count: all.length },
            { key: "unread", label: "Unread", count: all.filter((n) => !n.is_read).length },
            { key: "read", label: "Read" },
          ]}
          active={tab}
          onChange={setTab}
        />
        {result.loading && !result.data ? (
          <LoadingState />
        ) : result.error ? (
          <ErrorState error={result.error} onRetry={result.reload} />
        ) : list.length === 0 ? (
          <EmptyState icon="bell" title="No notifications" message="You're all caught up." />
        ) : (
          <div className="list">
            {list.map((n) => (
              <div key={n.id} className="list-item">
                <span className="list-icon" style={!n.is_read ? { color: "var(--rose)", background: "var(--accent-soft)" } : undefined}>
                  <Icon name={TYPE_ICONS[n.type] || "info"} size={16} />
                </span>
                <div className="grow">
                  <div className="row-sm">
                    <span className={n.is_read ? "" : "strong"}>{n.title}</span>
                    {!n.is_read ? <span className="chip chip-accent">New</span> : null}
                  </div>
                  <div className="small text-2">{n.message}</div>
                  <div className="tiny muted">{formatDateTime(n.created_at)}</div>
                </div>
                <div className="row-sm">
                  {n.link ? (
                    <button type="button" className="btn btn-sm" onClick={async () => { if (!n.is_read) await notificationService.markRead(n.id); navigate(n.link); }}>
                      Open
                    </button>
                  ) : null}
                  {!n.is_read ? (
                    <button type="button" className="icon-btn icon-btn-sm" title="Mark as read" onClick={() => notificationService.markRead(n.id)}>
                      <Icon name="check" size={14} />
                    </button>
                  ) : null}
                  <button type="button" className="icon-btn icon-btn-sm" title="Delete" onClick={() => remove(n)}>
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
