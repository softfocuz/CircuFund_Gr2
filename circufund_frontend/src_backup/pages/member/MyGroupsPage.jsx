import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { groupService, membershipService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { FREQUENCIES } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import StatusBadge from "../../components/common/StatusBadge";
import { AsyncBlock, EmptyState, ErrorState, LoadingState } from "../../components/common/States";
import { Checkbox } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import GroupRulesView from "../../components/member/GroupRulesView";

/** Review the group's rules and accept (become an official member) or decline (leave the group). */
export function RulesReviewModal({ membership, onClose }) {
  const toast = useToast();
  const result = useApi(() => groupService.get(membership.group_id), [membership.group_id], { refreshOnChange: false });
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [declining, setDeclining] = useState(false);

  async function accept() {
    setBusy(true);
    try {
      await membershipService.respond(membership.id, "accept");
      toast.success(`Welcome to ${membership.group.name}!`);
      onClose();
    } catch (err) {
      toast.error(err.message);
      setBusy(false);
    }
  }

  return (
    <>
      <Modal
        open={!declining}
        size="lg"
        title={`Review the rules of ${membership.group.name}`}
        description={membership.joined_via === "invitation" ? "The organizer invited you. Accept the rules to join, or decline to leave the group." : "Your application was approved. Accept the rules to officially join, or decline to leave the group."}
        onClose={onClose}
        busy={busy}
        footer={
          <>
            <button type="button" className="btn btn-danger" onClick={() => setDeclining(true)} disabled={busy}>Decline and leave</button>
            <button type="button" className="btn btn-primary" onClick={accept} disabled={busy || !agree}>
              {busy ? <span className="spinner" /> : <Icon name="check" size={15} />} Accept rules and join
            </button>
          </>
        }
      >
        <AsyncBlock result={result}>{(g) => <GroupRulesView group={g} rules={g.rules} />}</AsyncBlock>
        <Checkbox checked={agree} onChange={setAgree} label="I have read these rules and agree to follow them, including the payment deadline and penalties." />
      </Modal>
      <ConfirmDialog
        open={declining}
        title="Decline the group rules?"
        message={`You will leave "${membership.group.name}". To join again later you need to send a new application.`}
        confirmLabel="Decline and leave"
        tone="danger"
        onCancel={() => setDeclining(false)}
        onConfirm={async () => {
          await membershipService.respond(membership.id, "decline");
          toast.info(`You left ${membership.group.name}.`);
          onClose();
        }}
      />
    </>
  );
}

function MembershipCard({ m, onReview }) {
  const navigate = useNavigate();
  const g = m.group;
  const canOpen = m.status === "active";
  return (
    <article className="card group-card">
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div className="stack-sm" style={{ gap: 2 }}>
          <h3>{g.name}</h3>
          <span className="small muted">Organizer: {g.organizer_display_name}</span>
        </div>
        <StatusBadge family="membership" status={m.status} />
      </div>
      <div className="gc-meta">
        <span><Icon name="coins" size={13} /> {formatPeso(g.contribution_amount)} {FREQUENCIES[g.contribution_frequency].toLowerCase()}</span>
        <span><Icon name="users" size={13} /> {g.member_count}/{g.max_members}</span>
        <span><Icon name="calendar" size={13} /> {formatDate(g.start_date)}</span>
      </div>
      <div className="row-sm row-wrap">
        <StatusBadge family="group" status={g.status} />
        {m.participates_paluwagan ? <span className="chip chip-accent">Paluwagan</span> : null}
        {m.participates_savings ? <span className="chip chip-accent">Personal savings</span> : null}
        {m.payout_position ? <span className="chip">Payout #{m.payout_position} · {formatDate(m.payout_scheduled_date)}</span> : null}
      </div>
      {m.status === "removed" && m.removal_reason ? <p className="small muted">Reason: {m.removal_reason}</p> : null}
      <div className="row" style={{ marginTop: "auto" }}>
        {m.status === "awaiting_acceptance" ? (
          <button type="button" className="btn btn-primary btn-sm grow" onClick={() => onReview(m)}><Icon name="book" size={14} /> Review rules</button>
        ) : (
          <button type="button" className="btn btn-sm grow" disabled={!canOpen} onClick={() => navigate(`/member/groups/${g.id}`)}>
            Open group <Icon name="arrowRight" size={14} />
          </button>
        )}
      </div>
    </article>
  );
}

/** Groups the member belongs to, including invitations and approvals waiting for rule acceptance. */
export default function MyGroupsPage() {
  const result = useApi(() => membershipService.mine(), []);
  const [tab, setTab] = useState("active");
  const [reviewing, setReviewing] = useState(null);
  const all = result.data || [];
  const groups = {
    active: all.filter((m) => m.status === "active"),
    awaiting: all.filter((m) => m.status === "awaiting_acceptance"),
    past: all.filter((m) => m.status === "declined" || m.status === "removed"),
  };
  const list = groups[tab];

  return (
    <>
      <PageHeader
        eyebrow="Paluwagan"
        title="My groups"
        description="Groups you have joined. New memberships wait here until you accept the group rules."
        actions={<Link className="btn btn-primary" to="/member/browse"><Icon name="search" size={15} /> Browse groups</Link>}
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "active", label: "Active", count: groups.active.length },
          { key: "awaiting", label: "Awaiting your acceptance", count: groups.awaiting.length },
          { key: "past", label: "Past", count: groups.past.length },
        ]}
      />
      {result.loading && !result.data ? (
        <LoadingState />
      ) : result.error ? (
        <ErrorState error={result.error} onRetry={result.reload} />
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="group"
            title={tab === "awaiting" ? "Nothing to review" : tab === "past" ? "No past groups" : "You haven't joined a group yet"}
            message={tab === "active" ? "Browse groups and send an application. Once approved, accept the rules to join." : undefined}
            action={tab === "active" ? <Link className="btn btn-primary btn-sm" to="/member/browse">Browse groups</Link> : null}
          />
        </div>
      ) : (
        <div className="grid grid-3">
          {list.map((m) => <MembershipCard key={m.id} m={m} onReview={setReviewing} />)}
        </div>
      )}
      {reviewing ? <RulesReviewModal membership={reviewing} onClose={() => setReviewing(null)} /> : null}
    </>
  );
}
