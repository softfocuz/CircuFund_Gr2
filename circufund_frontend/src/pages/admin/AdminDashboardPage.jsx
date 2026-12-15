import { Link } from "react-router-dom";
import { formatPeso } from "../../utils/money";
import { formatDate, timeAgo } from "../../utils/dates";
import StatCard from "../../components/common/StatCard";
import { EmptyState } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";

import Panel from "../../components/dashboard/Panel";

export default function AdminDashboardPage({ data }) {
  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <StatCard label="Registered users" value={data.users.total} hint={`${data.users.organizers} organizers · ${data.users.members} members`} icon="users" />
        <StatCard label="Organizer applications" value={data.pending_organizer_applications} hint="Waiting for your review" icon="shield" tone="warning" />
        <StatCard label="Paluwagan groups" value={data.groups.total} hint={`${data.groups.active} active · ${data.groups.forming} forming`} icon="group" tone="info" />
        <StatCard label="Funds in group wallets" value={formatPeso(data.total_group_funds)} hint={`${data.locked_wallets} wallet(s) locked`} icon="wallet" tone="success" />
      </div>
      <div className="grid grid-main-side">
        <Panel title="Recent system activity" subtitle="Latest actions across CircuFund" action={<Link className="btn btn-sm" to="/admin/activity">View all</Link>}>
          <div className="list">
            {data.recent_activity.map((a) => (
              <div key={a.id} className="list-item">
                <span className="list-icon"><Icon name="activity" size={16} /></span>
                <div className="grow">
                  <div style={{ color: "var(--text)" }}>{a.description}</div>
                  <div className="tiny muted">{a.actor_name} · {a.actor_role} · {timeAgo(a.created_at)}</div>
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <div className="stack">
          <Panel title="Pending organizer applications" action={<Link className="btn btn-sm" to="/admin/organizer-applications">Review</Link>}>
            {data.organizer_applications.length === 0 ? (
              <EmptyState icon="shield" title="No pending applications" />
            ) : (
              <div className="list">
                {data.organizer_applications.map((a) => (
                  <div key={a.id} className="list-item">
                    <span className="list-icon"><Icon name="user" size={16} /></span>
                    <div className="grow">
                      <div style={{ color: "var(--text)" }}>{a.applicant_name}</div>
                      <div className="tiny muted">{a.preferred_location} · submitted {formatDate(a.submitted_at)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Panel title="This month">
            <dl className="dl">
              <div><dt>Transactions</dt><dd className="strong">{data.transactions_this_month.count}</dd></div>
              <div><dt>Completed value</dt><dd className="strong amount">{formatPeso(data.transactions_this_month.completed_amount)}</dd></div>
              <div><dt>Failed payments</dt><dd className="strong">{data.transactions_this_month.failed}</dd></div>
              <div><dt>Personal savings held</dt><dd className="strong amount">{formatPeso(data.total_personal_savings)}</dd></div>
              <div><dt>Suspended accounts</dt><dd className="strong">{data.users.suspended}</dd></div>
              <div><dt>Deactivated accounts</dt><dd className="strong">{data.users.deactivated}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
