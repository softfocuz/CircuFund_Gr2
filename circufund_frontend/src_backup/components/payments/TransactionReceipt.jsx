import { transactionService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { PAYMENT_METHODS, TRANSACTION_TYPES } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import Modal from "../common/Modal";
import StatusBadge from "../common/StatusBadge";
import { AsyncBlock } from "../common/States";
import { Icon } from "../common/Icons";

const OUT_TYPES = ["contribution", "savings_deposit"];

/** Sign from the member's point of view: money leaving the member is negative. */
export function memberSign(tx) {
  return OUT_TYPES.includes(tx.transaction_type) ? -1 : 1;
}

/** Receipt-style view of one payment transaction. Accepts a transaction object or an id. */
export default function TransactionReceipt({ transaction, id, onClose }) {
  const result = useApi(() => (transaction ? Promise.resolve(transaction) : transactionService.get(id)), [id, transaction && transaction.id], { refreshOnChange: false });
  return (
    <Modal open title="Transaction receipt" onClose={onClose} footer={<><button type="button" className="btn btn-ghost" onClick={() => window.print()}><Icon name="file" size={14} /> Print</button><button type="button" className="btn" onClick={onClose}>Close</button></>}>
      <AsyncBlock result={result}>
        {(tx) => (
          <div className="stack">
            <div className="stack-sm center" style={{ alignItems: "center", padding: "8px 0 4px" }}>
              <span className="eyebrow">{TRANSACTION_TYPES[tx.transaction_type].label}</span>
              <div className="stat-value amount" style={{ fontSize: 30 }}>{formatPeso(tx.amount)}</div>
              <StatusBadge family="payment" status={tx.status} />
              <span className="small muted">{TRANSACTION_TYPES[tx.transaction_type].hint}</span>
            </div>
            {tx.status === "failed" && tx.failure_reason ? (
              <div className="notice notice-danger"><Icon name="alert" size={16} /><span>{tx.failure_reason}</span></div>
            ) : null}
            {tx.status === "pending" ? (
              <div className="notice notice-warning">
                <Icon name="clock" size={16} />
                <span>
                  {tx.transaction_type === "payout" || tx.transaction_type === "withdrawal"
                    ? "The organizer is preparing this release."
                    : "Waiting for the organizer to confirm they received this payment."}
                </span>
              </div>
            ) : null}
            <dl className="dl">
              <div><dt>Reference no.</dt><dd className="mono">{tx.reference_no}</dd></div>
              <div><dt>Date recorded</dt><dd>{formatDateTime(tx.created_at)}</dd></div>
              <div><dt>Member</dt><dd>{tx.member_name}</dd></div>
              <div><dt>Group</dt><dd>{tx.group_name}</dd></div>
              {tx.cycle_number ? <div><dt>Cycle</dt><dd>{tx.cycle_number}</dd></div> : null}
              {tx.penalty_amount ? <div><dt>Late penalty included</dt><dd className="amount">{formatPeso(tx.penalty_amount)}</dd></div> : null}
              <div><dt>Payment method</dt><dd>{PAYMENT_METHODS[tx.payment_method] || tx.payment_method}</dd></div>
              <div><dt>Transfer reference</dt><dd className="mono">{tx.external_reference || "—"}</dd></div>
              <div><dt>Recorded by</dt><dd>{tx.recorded_by_name}</dd></div>
              <div><dt>Processed</dt><dd>{tx.processed_at ? `${formatDateTime(tx.processed_at)} by ${tx.processed_by_name}` : "Not yet"}</dd></div>
              {tx.notes ? <div className="full"><dt>Notes</dt><dd>{tx.notes}</dd></div> : null}
            </dl>
            <p className="tiny muted">
              CircuFund records paluwagan transactions. Money is sent outside the platform (cash, GCash, Maya or bank transfer).
            </p>
          </div>
        )}
      </AsyncBlock>
    </Modal>
  );
}

