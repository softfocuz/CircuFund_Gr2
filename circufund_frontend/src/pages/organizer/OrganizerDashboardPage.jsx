import { Link } from "react-router-dom";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import { FREQUENCIES } from "../../constants/statuses";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import { EmptyState } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";

import Panel from "../../components/dashboard/Panel";
import TransactionList from "../../components/dashboard/TransactionList";

export default function OrganizerDashboardPage({ data }) {
  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <StatCard label="My groups" value={data.groups.total} hint={`${data.groups.active} active · ${data.groups.forming} forming`} icon="group" />
        <StatCard label="Pending applications" value={data.pending_applications} hint="Membership requests to review" icon="file" tone="warning" />
        <StatCard label="Payments to verify" value={data.pending_payments} hint={`${data.pending_withdrawals} withdrawal request(s) open`} icon="coins" tone="info" />
        <StatCard label="Group funds" value={formatPeso(data.total_group_funds)} hint={`${data.locked_wallets} locked wallet(s)`} icon="wallet" tone="success" />
      </div>
      <div className="grid grid-main-side">
        <Panel title="My groups" action={<Link className="btn btn-sm" to="/organizer/groups">Manage groups</Link>}>
          {data.my_groups.length === 0 ? (
            <EmptyState icon="group" title="No groups yet" message="Create your first paluwagan group to start accepting members." action={<Link className="btn btn-primary btn-sm" to="/organizer/groups">Create a group</Link>} />
          ) : (
            <div className="list">
              {data.my_groups.map((g) => (
                <Link key={g.id} to={`/organizer/groups/${g.id}`} className="list-item" style={{ color: "inherit", textDecoration: "none" }}>
                  <span className="list-icon"><Icon name="group" size={16} /></span>
                  <div className="grow">
                    <div className="strong" style={{ color: "var(--text)" }}>{g.name}</div>
                    <div className="tiny muted">
                      {formatPeso(g.contribution_amount)} {FREQUENCIES[g.contribution_frequency].toLowerCase()} · {g.member_count}/{g.max_members} members
                      {g.pending_applications ? ` · ${g.pending_applications} pending application(s)` : ""}
                    </div>
                  </div>
                  <div className="row-sm">
                    {g.wallet_locked ? <span className="chip"><Icon name="lock" size={12} />&nbsp;Locked</span> : null}
                    <StatusBadge family="group" status={g.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Upcoming payouts" subtitle="Next releases from your group wallets">
          {data.upcoming_payouts.length === 0 ? (
            <EmptyState icon="send" title="No scheduled payouts" />
          ) : (
            <div className="list">
              {data.upcoming_payouts.map((p) => (
                <div key={p.id} className="list-item">
                  <span className="list-icon"><Icon name="calendar" size={16} /></span>
                  <div className="grow">
                    <div style={{ color: "var(--text)" }}>#{p.queue_position} {p.member_name}</div>
                    <div className="tiny muted">{p.group_name} · {formatDate(p.scheduled_date)}</div>
                  </div>
                  <div className="stack-sm" style={{ gap: 4, alignItems: "flex-end" }}>
                    <span className="amount strong">{formatPeso(p.amount)}</span>
                    <StatusBadge family="payout" status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      <Panel title="Recent transactions" action={<Link className="btn btn-sm" to="/organizer/transactions">All records</Link>}>
        <TransactionList rows={data.recent_transactions} showMember />
      </Panel>
    </div>
  );
}
