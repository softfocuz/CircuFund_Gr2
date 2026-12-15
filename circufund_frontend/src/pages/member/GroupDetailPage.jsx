import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { groupService, payoutService, walletService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import { FREQUENCIES } from "../../constants/statuses";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import StatCard from "../../components/common/StatCard";
import { AsyncBlock, EmptyState } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";
import GroupRulesView from "../../components/member/GroupRulesView";
import PayContributionModal from "../../components/payments/PayContributionModal";

function cycleState(c, today) {
  if (c.my_contribution_status === "completed") return { label: "Paid", tone: "success" };
  if (c.my_contribution_status === "pending") return { label: "Pending verification", tone: "warning" };
  if (c.my_contribution_status === "failed") return { label: "Failed – resubmit", tone: "danger" };
  if (c.due_date < today) return { label: "Overdue", tone: "danger" };
  return { label: "Unpaid", tone: "neutral" };
}

function Content({ group }) {
  const { user } = useAuth();
  const [tab, setTab] = useState("schedule");
  const [paying, setPaying] = useState(null);
  const m = group.my_membership;
  const schedule = useApi(() => groupService.schedule(group.id), [group.id]);
  const payouts = useApi(() => payoutService.forGroup(group.id), [group.id]);
  const wallet = useApi(() => walletService.get(group.id), [group.id]);
  const members = useApi(() => groupService.members(group.id), [group.id]);
  const today = schedule.data?.today || "";
  const canPay = group.status === "active" && m.participates_paluwagan;

  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <StatCard label="Contribution" value={formatPeso(group.contribution_amount)} hint={FREQUENCIES[group.contribution_frequency]} icon="coins" />
        <StatCard label="Payout on your turn" value={formatPeso(group.payout_amount)} hint={m.payout_position ? `Position #${m.payout_position} · ${formatDate(m.payout_scheduled_date)}` : "Not in the queue yet"} icon="send" tone="success" />
        <StatCard
          label="Group wallet"
          value={wallet.data ? formatPeso(wallet.data.balance) : "—"}
          hint={wallet.data?.is_locked ? `Locked: ${wallet.data.lock_reason}` : "Funds available for payouts"}
          icon={wallet.data?.is_locked ? "lock" : "wallet"}
          tone={wallet.data?.is_locked ? "warning" : "info"}
        />
        <StatCard label="Members" value={`${group.active_member_count}/${group.max_members}`} hint={`Organizer: ${group.organizer_display_name}`} icon="users" tone="info" />
      </div>
      {wallet.data?.is_locked ? (
        <div className="notice notice-warning"><Icon name="lock" size={16} /><span>The organizer locked this group's funds: {wallet.data.lock_reason} Payouts are paused until the funds are unlocked.</span></div>
      ) : null}
      <section className="card">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: "schedule", label: "Contribution schedule" },
            { key: "payouts", label: "Payout queue" },
            { key: "rules", label: "Rules" },
            { key: "members", label: "Members" },
          ]}
        />
        {tab === "schedule" ? (
          !m.participates_paluwagan ? (
            <EmptyState icon="savings" title="Savings-only member" message="You joined this group for personal savings only, so you have no paluwagan contributions." action={<Link className="btn btn-sm" to="/member/savings">Open personal savings</Link>} />
          ) : (
            <DataTable
              loading={schedule.loading}
              error={schedule.error}
              onRetry={schedule.reload}
              rows={schedule.data?.cycles}
              rowKey="cycle_number"
              pageSize={10}
              rowClassName={(c) => (c.payout_member_id === user.id ? "highlight" : "")}
              columns={[
                { key: "cycle_number", header: "Cycle", render: (c) => <span className="cell-main">#{c.cycle_number}</span> },
                { key: "due_date", header: "Due date", render: (c) => formatDate(c.due_date) },
                { key: "payout_member_name", header: "Payout goes to", render: (c) => (c.payout_member_name ? <span>{c.payout_member_name}{c.payout_member_id === user.id ? " (you)" : ""}</span> : <span className="muted">Not assigned</span>) },
                { key: "amount", header: "Amount", align: "right", render: () => <span className="amount">{formatPeso(group.contribution_amount)}</span> },
                { key: "status", header: "My payment", render: (c) => { const s = cycleState(c, today); return <span className={`badge badge-${s.tone}`}>{s.label}</span>; } },
                {
                  key: "action", header: "", align: "right",
                  render: (c) =>
                    canPay && (!c.my_contribution_status || c.my_contribution_status === "failed") ? (
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => setPaying(c.cycle_number)}>Pay</button>
                    ) : null,
                },
              ]}
            />
          )
        ) : null}
        {tab === "payouts" ? (
          <DataTable
            loading={payouts.loading}
            error={payouts.error}
            rows={payouts.data}
            rowClassName={(p) => (p.member_id === user.id ? "highlight" : "")}
            emptyTitle="Payout queue not set"
            emptyMessage="The organizer sets the payout order before the paluwagan starts."
            columns={[
              { key: "queue_position", header: "#", render: (p) => <span className="cell-main">{p.queue_position}</span> },
              { key: "member_name", header: "Member", render: (p) => `${p.member_name}${p.member_id === user.id ? " (you)" : ""}` },
              { key: "scheduled_date", header: "Scheduled", render: (p) => formatDate(p.scheduled_date) },
              { key: "amount", header: "Amount", align: "right", render: (p) => <span className="amount">{formatPeso(p.amount)}</span> },
              { key: "status", header: "Status", render: (p) => <StatusBadge family="payout" status={p.status} /> },
            ]}
          />
        ) : null}
        {tab === "rules" ? <GroupRulesView group={group} rules={group.rules} /> : null}
        {tab === "members" ? (
          <DataTable
            loading={members.loading}
            error={members.error}
            rows={members.data}
            columns={[
              { key: "member_name", header: "Member", render: (x) => <span className="cell-main">{x.member_name}</span> },
              { key: "participation", header: "Participation", render: (x) => [x.participates_paluwagan && "Paluwagan", x.participates_savings && "Savings"].filter(Boolean).join(" + ") },
              { key: "payout_position", header: "Payout #", render: (x) => x.payout_position || "—" },
              { key: "payout_status", header: "Payout", render: (x) => (x.payout_status ? <StatusBadge family="payout" status={x.payout_status} /> : "—") },
            ]}
          />
        ) : null}
      </section>
      <PayContributionModal open={Boolean(paying)} presetGroupId={group.id} presetCycle={paying} onClose={() => setPaying(null)} />
    </div>
  );
}

/** A joined group from the member's side: schedule, payments, payout queue, rules and members. */
export default function GroupDetailPage() {
  const { groupId } = useParams();
  const result = useApi(() => groupService.get(groupId), [groupId]);
  const g = result.data;
  return (
    <>
      <PageHeader
        crumbs={[{ label: "My groups", to: "/member/groups" }, { label: g ? g.name : "Group" }]}
        title={g ? g.name : "Group"}
        description={g ? g.description : undefined}
        actions={g ? <StatusBadge family="group" status={g.status} /> : null}
      />
      <AsyncBlock result={result}>
        {(group) =>
          group.my_membership && group.my_membership.status === "active" ? (
            <Content group={group} />
          ) : (
            <div className="card"><EmptyState icon="group" title="You're not an active member of this group" action={<Link className="btn btn-sm" to="/member/groups">Back to my groups</Link>} /></div>
          )
        }
      </AsyncBlock>
    </>
  );
}
