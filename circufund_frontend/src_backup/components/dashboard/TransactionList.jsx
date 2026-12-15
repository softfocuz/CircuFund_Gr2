import { formatPeso } from "../../utils/money";
import { timeAgo } from "../../utils/dates";
import { TRANSACTION_TYPES } from "../../constants/statuses";
import StatusBadge from "../common/StatusBadge";
import { EmptyState } from "../common/States";
import { Icon } from "../common/Icons";

export default function TransactionList({ rows, showMember }) {
  if (!rows.length) return <EmptyState icon="receipt" title="No transactions yet" />;
  return (
    <div className="list">
      {rows.map((tx) => {
        const incoming = tx.transaction_type === "payout" || tx.transaction_type === "withdrawal";
        return (
          <div className="list-item" key={tx.id}>
            <span className="list-icon"><Icon name={incoming ? "send" : "coins"} size={16} /></span>
            <div className="grow">
              <div className="cell-main" style={{ color: "var(--text)" }}>
                {TRANSACTION_TYPES[tx.transaction_type].label}
                {showMember ? <span className="muted"> · {tx.member_name}</span> : null}
              </div>
              <div className="tiny muted">{tx.group_name} · {timeAgo(tx.created_at)}</div>
            </div>
            <div className="stack-sm right" style={{ gap: 4, alignItems: "flex-end" }}>
              <span className={`amount strong ${incoming ? "amount-in" : ""}`}>{formatPeso(tx.amount)}</span>
              <StatusBadge family="payment" status={tx.status} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
