import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { groupService, payoutService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { FREQUENCIES } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate, formatDateTime } from "../../utils/dates";
import StatCard from "../../components/common/StatCard";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { Icon } from "../../components/common/Icons";
import GroupFormModal from "./GroupFormModal";

function ChecklistItem({ done, children }) {
  return (
    <div className={`checklist-item ${done ? "done" : ""}`}>
      <span className="tick"><Icon name={done ? "check" : "clock"} size={13} /></span>
      <span>{children}</span>
    </div>
  );
}

/** Group overview: details, readiness checklist and lifecycle actions (start, complete, cancel, delete). */
export default function GroupDetails({ group, readOnly = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const isAdmin = user.role === "admin";
  const members = useApi(() => groupService.members(group.id), [group.id]);
  const payouts = useApi(() => payoutService.forGroup(group.id), [group.id]);
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState(null);

  const list = members.data || [];
  const paluwagan = list.filter((m) => m.participates_paluwagan && ["active", "awaiting_acceptance"].includes(m.status));
  const awaiting = paluwagan.filter((m) => m.status === "awaiting_acceptance").length;
  const liveQueue = (payouts.data || []).filter((p) => p.status !== "cancelled");
  const checks = {
    full: paluwagan.length >= group.max_members,
    accepted: paluwagan.length > 0 && awaiting === 0,
    rules: group.rules_finalized,
    queue: liveQueue.length > 0 && liveQueue.length === paluwagan.length,
  };
  const ready = Object.values(checks).every(Boolean);
  const canManage = !readOnly && user.role === "organizer";

  const actions = {
    start: {
      title: "Start the paluwagan?", tone: "success", confirmLabel: "Start paluwagan",
      message: "Contributions open and the rules, amounts and member list are locked. Members will be notified.",
      run: () => groupService.setStatus(group.id, "active"), done: "The paluwagan has started.",
    },
    complete: {
      title: "Mark this paluwagan as completed?", tone: "primary", confirmLabel: "Mark completed",
      message: "Do this after every member has received their payout. The group becomes read-only.",
      run: () => groupService.setStatus(group.id, "completed"), done: "Group marked as completed.",
    },
    cancel: {
      title: "Cancel this group?", tone: "danger", confirmLabel: "Cancel group", reasonLabel: "Reason for cancelling",
      message: group.status === "active" ? "The paluwagan is running. Queued payouts will be cancelled and members notified. Settle any collected funds with the members outside CircuFund." : "Members and applicants will be notified. This cannot be undone.",
      run: (reason) => groupService.setStatus(group.id, "cancelled", reason), done: "Group cancelled.",
    },
    remove: {
      title: "Delete this group?", tone: "danger", confirmLabel: "Delete permanently",
      message: "The group, its rules, memberships and applications are deleted permanently. Only groups that never started and have no payments can be deleted.",
      run: () => groupService.remove(group.id), done: "Group deleted.", after: () => navigate(isAdmin ? "/admin/groups" : "/organizer/groups"),
    },
  };
  const current = action ? actions[action] : null;

  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <StatCard label="Contribution" value={formatPeso(group.contribution_amount)} hint={FREQUENCIES[group.contribution_frequency]} icon="coins" />
        <StatCard label="Payout per cycle" value={formatPeso(group.payout_amount)} hint={`${group.duration_cycles} cycles`} icon="send" tone="success" />
        <StatCard label="Members" value={`${group.member_count} / ${group.max_members}`} hint={`${group.open_slots} open slot(s) · ${group.savers_count} saver(s)`} icon="users" tone="info" />
        <StatCard label="Group wallet" value={formatPeso(group.wallet_balance)} hint={group.wallet_locked ? "Funds locked" : "Funds unlocked"} icon={group.wallet_locked ? "lock" : "wallet"} tone={group.wallet_locked ? "warning" : "success"} />
      </div>
      <div className="grid grid-main-side">
        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <h2>Group details</h2>
            {canManage && ["forming", "active"].includes(group.status) ? (
              <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}><Icon name="edit" size={14} /> Edit</button>
            ) : null}
          </div>
          <p className="text-2">{group.description}</p>
          <dl className="dl dl-3">
            <div><dt>Organizer</dt><dd>{group.organizer_name}</dd></div>
            <div><dt>Location</dt><dd>{group.location_city}, {group.location_province}</dd></div>
            <div><dt>Personal savings</dt><dd>{group.allows_savings ? "Offered" : "Not offered"}</dd></div>
            <div><dt>First contribution</dt><dd>{formatDate(group.start_date)}</dd></div>
            <div><dt>Last cycle</dt><dd>{formatDate(group.end_date)}</dd></div>
            <div><dt>Duration</dt><dd>{group.duration_cycles} cycles</dd></div>
            <div><dt>Created</dt><dd>{formatDateTime(group.created_at)}</dd></div>
            <div><dt>Started</dt><dd>{formatDateTime(group.started_at)}</dd></div>
            <div><dt>Ended</dt><dd>{formatDateTime(group.ended_at)}</dd></div>
          </dl>
          <div>
            <div className="row between small"><span className="muted">Membership capacity</span><span>{group.member_count}/{group.max_members}</span></div>
            <div className="progress mt-sm"><span style={{ width: `${(group.member_count / group.max_members) * 100}%` }} /></div>
          </div>
        </section>
        <div className="stack">
          {group.status === "forming" ? (
            <section className="card stack">
              <h2>Ready to start?</h2>
              <div className="checklist">
                <ChecklistItem done={checks.full}>Group is full ({paluwagan.length}/{group.max_members} paluwagan members)</ChecklistItem>
                <ChecklistItem done={checks.accepted}>Every member accepted the rules{awaiting ? ` (${awaiting} waiting)` : ""}</ChecklistItem>
                <ChecklistItem done={checks.rules}>Group rules finalized</ChecklistItem>
                <ChecklistItem done={checks.queue}>Payout queue lists every member</ChecklistItem>
              </div>
              {canManage ? (
                <button type="button" className="btn btn-success" disabled={!ready} onClick={() => setAction("start")}>
                  <Icon name="check" size={15} /> Start paluwagan
                </button>
              ) : null}
            </section>
          ) : null}
          {(canManage || isAdmin) && ["forming", "active"].includes(group.status) ? (
            <section className="card stack">
              <h2>Group actions</h2>
              {canManage && group.status === "active" ? (
                <button type="button" className="btn" onClick={() => setAction("complete")}><Icon name="check" size={15} /> Mark as completed</button>
              ) : null}
              {(group.status === "forming" && (canManage || isAdmin)) || (group.status === "active" && isAdmin) ? (
                <button type="button" className="btn btn-danger" onClick={() => setAction("cancel")}><Icon name="x" size={15} /> Cancel group</button>
              ) : null}
              {group.status === "forming" ? (
                <button type="button" className="btn btn-ghost" onClick={() => setAction("remove")}><Icon name="trash" size={15} /> Delete group</button>
              ) : null}
              {group.status === "active" && canManage ? <p className="tiny muted">Only the System Administrator can cancel a running paluwagan.</p> : null}
            </section>
          ) : null}
        </div>
      </div>
      <GroupFormModal open={editing} group={group} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={Boolean(current)}
        title={current?.title}
        message={current?.message}
        confirmLabel={current?.confirmLabel}
        tone={current?.tone}
        reasonLabel={current?.reasonLabel}
        onCancel={() => setAction(null)}
        onConfirm={async (reason) => {
          await current.run(reason);
          toast.success(current.done);
          setAction(null);
          current.after?.();
        }}
      />
    </div>
  );
}
