import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import { FREQUENCIES, PAYOUT_ORDER_METHODS } from "../../constants/statuses";

/** Read-only view of a group's details and rules (for members). */
export default function GroupRulesView({ group, rules }) {
  return (
    <div className="stack">
      <dl className="dl dl-3">
        <div><dt>Contribution</dt><dd className="strong amount">{formatPeso(group.contribution_amount)}</dd></div>
        <div><dt>Frequency</dt><dd>{FREQUENCIES[group.contribution_frequency]}</dd></div>
        <div><dt>Payout per cycle</dt><dd className="strong amount">{formatPeso(group.payout_amount)}</dd></div>
        <div><dt>Members</dt><dd>{group.member_count} of {group.max_members}</dd></div>
        <div><dt>Duration</dt><dd>{group.duration_cycles} cycles</dd></div>
        <div><dt>Schedule</dt><dd>{formatDate(group.start_date)} – {formatDate(group.end_date)}</dd></div>
        <div><dt>Location</dt><dd>{group.location_city}, {group.location_province}</dd></div>
        <div><dt>Organizer</dt><dd>{group.organizer_display_name}</dd></div>
        <div><dt>Personal savings</dt><dd>{group.allows_savings ? "Offered" : "Not offered"}</dd></div>
      </dl>
      {rules ? (
        <>
          <div className="row-sm">
            <h3>Group rules</h3>
            {rules.is_finalized ? <span className="badge badge-success">Final</span> : <span className="badge badge-warning">Draft – may still change</span>}
          </div>
          <dl className="dl">
            <div className="full"><dt>Contribution and payment rules</dt><dd>{rules.payment_rules || "Not set yet"}</dd></div>
            <div><dt>Payment deadline</dt><dd>{rules.payment_deadline || "Not set yet"}</dd></div>
            <div><dt>Grace period</dt><dd>{rules.grace_period_days} day(s)</dd></div>
            <div><dt>Late payment penalty</dt><dd className="amount">{formatPeso(rules.late_penalty_amount)}</dd></div>
            <div><dt>Missed payment penalty</dt><dd className="amount">{formatPeso(rules.missed_penalty_amount)}</dd></div>
            <div><dt>Payout order</dt><dd>{PAYOUT_ORDER_METHODS[rules.payout_order_method]}</dd></div>
            <div><dt>Fund release schedule</dt><dd>{rules.fund_release_schedule || "Not set yet"}</dd></div>
            <div className="full"><dt>Member contribution requirements</dt><dd>{rules.contribution_requirements || "Not set yet"}</dd></div>
            {rules.additional_rules ? <div className="full"><dt>Additional rules</dt><dd>{rules.additional_rules}</dd></div> : null}
            {group.allows_savings ? (
              <>
                <div><dt>Minimum savings deposit</dt><dd className="amount">{formatPeso(rules.savings_min_deposit)}</dd></div>
                <div><dt>Withdrawal notice</dt><dd>{rules.withdrawal_notice_days} day(s)</dd></div>
              </>
            ) : null}
          </dl>
        </>
      ) : null}
    </div>
  );
}
