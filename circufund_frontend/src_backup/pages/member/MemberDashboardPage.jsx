import { Link } from "react-router-dom";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import StatCard from "../../components/common/StatCard";
import MoneyCard from "../../components/common/MoneyCard";
import StatusBadge from "../../components/common/StatusBadge";
import { EmptyState } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";

import Panel from "../../components/dashboard/Panel";
import TransactionList from "../../components/dashboard/TransactionList";

export default function MemberDashboardPage({ data }) {
  return (
    <div className="stack-lg">
      {data.awaiting_acceptance ? (
        <div className="notice notice-warning">
          <Icon name="mail" size={16} />
          <span className="grow">
            You have {data.awaiting_acceptance} group(s) waiting for you to review and accept the rules.
          </span>
          <Link className="btn btn-sm" to="/member/groups">Review now</Link>
        </div>
      ) : null}
      <div className="grid grid-main-side">
        <MoneyCard
          label="Personal savings"
          caption="Separate from your group contributions"
          amount={formatPeso(data.personal_savings)}
          footLeft={`${data.groups_joined} active group(s)`}
          footRight={data.next_payout ? `Next payout ${formatDate(data.next_payout.scheduled_date)}` : "No payout scheduled"}
        />
        <div className="grid grid-2">
          <StatCard label="Total contributed" value={formatPeso(data.total_contributed)} hint="Verified contributions" icon="coins" />
          <StatCard label="Payouts received" value={formatPeso(data.payouts_received)} icon="send" tone="success" />
          <StatCard label="Pending verification" value={data.pending_verification} hint="Payments waiting for your organizer" icon="clock" tone="warning" />
          <StatCard label="Applications" value={data.applications.pending} hint={`${data.applications.approved} successful · ${data.applications.rejected} unsuccessful`} icon="file" tone="info" />
        </div>
      </div>
      <div className="grid grid-main-side">
        <Panel title="Upcoming contributions" subtitle="Your next unpaid cycle in each group" action={<Link className="btn btn-sm btn-primary" to="/member/payments">Pay contribution</Link>}>
          {data.upcoming_dues.length === 0 ? (
            <EmptyState icon="calendar" title="Nothing due" message="You have no unpaid contributions in active groups." />
          ) : (
            <div className="list">
              {data.upcoming_dues.map((d) => (
                <div key={`${d.group_id}-${d.cycle_number}`} className="list-item">
                  <span className="list-icon"><Icon name="calendar" size={16} /></span>
                  <div className="grow">
                    <div style={{ color: "var(--text)" }}>{d.group_name}</div>
                    <div className="tiny muted">Cycle {d.cycle_number} · due {formatDate(d.due_date)}</div>
                  </div>
                  <div className="stack-sm" style={{ gap: 4, alignItems: "flex-end" }}>
                    <span className="amount strong">{formatPeso(d.amount)}</span>
                    {d.overdue ? <span className="badge badge-danger">Overdue</span> : <span className="badge badge-neutral">Upcoming</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Next payout">
          {data.next_payout ? (
            <div className="stack-sm">
              <div className="stat-value amount">{formatPeso(data.next_payout.amount)}</div>
              <div className="text-2">{data.next_payout.group_name}</div>
              <div className="small muted">Position #{data.next_payout.queue_position} · scheduled {formatDate(data.next_payout.scheduled_date)}</div>
              <div><StatusBadge family="payout" status={data.next_payout.status} /></div>
            </div>
          ) : (
            <EmptyState icon="send" title="No payout scheduled" message="Your payout appears here once your organizer sets the payout queue." />
          )}
        </Panel>
      </div>
      <Panel title="Recent transactions" action={<Link className="btn btn-sm" to="/member/transactions">View history</Link>}>
        <TransactionList rows={data.recent_transactions} />
      </Panel>
    </div>
  );
}
