import { useState } from "react";
import { walletService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { TRANSACTION_TYPES } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate, formatDateTime } from "../../utils/dates";
import MoneyCard from "../../components/common/MoneyCard";
import StatCard from "../../components/common/StatCard";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { AsyncBlock } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";
import TransactionReceipt from "../../components/payments/TransactionReceipt";
import PayoutQueue from "./PayoutQueue";

/**
 * Group wallet: holds paluwagan contributions only (never personal savings).
 * Shows available funds, lock/unlock controls, the payout queue and wallet transactions.
 */
export default function GroupWallet({ group, readOnly = false }) {
  const toast = useToast();
  const wallet = useApi(() => walletService.get(group.id), [group.id]);
  const txs = useApi(() => walletService.transactions(group.id), [group.id]);
  const [locking, setLocking] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const canEdit = !readOnly && ["forming", "active"].includes(group.status);

  return (
    <div className="stack-lg">
      <AsyncBlock result={wallet}>
        {(w) => (
          <>
            <div className="grid grid-main-side">
              <MoneyCard
                label="Available group funds"
                caption={group.name}
                amount={formatPeso(w.balance)}
                locked={w.is_locked}
                footLeft={w.is_locked ? `Locked by ${w.locked_by_name} · ${formatDateTime(w.locked_at)}` : "Unlocked · payouts can be released"}
                footRight={`WAL-${String(w.id).padStart(5, "0")}`}
              />
              <div className="card stack">
                <h3>Fund controls</h3>
                {w.is_locked ? (
                  <div className="notice notice-warning"><Icon name="lock" size={16} /><span><strong>Locked:</strong> {w.lock_reason}</span></div>
                ) : (
                  <p className="small text-2">Lock the funds to pause every payout, for example while late contributions are settled. Members are notified.</p>
                )}
                {canEdit ? (
                  w.is_locked ? (
                    <button type="button" className="btn btn-success" onClick={() => setUnlocking(true)}><Icon name="unlock" size={15} /> Unlock funds</button>
                  ) : (
                    <button type="button" className="btn btn-danger" onClick={() => setLocking(true)}><Icon name="lock" size={15} /> Lock funds</button>
                  )
                ) : null}
                {w.next_payout ? (
                  <div className="small">
                    <span className="muted">Next payout: </span>
                    <strong>{formatPeso(w.next_payout.amount)}</strong> to {w.next_payout.member_name} on {formatDate(w.next_payout.scheduled_date)}
                    {w.balance < w.next_payout.amount ? <div className="text-warning tiny mt-sm">Wallet is short by {formatPeso(w.next_payout.amount - w.balance)}.</div> : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="grid grid-4">
              <StatCard label="Total collected" value={formatPeso(w.total_collected)} hint="Verified contributions" icon="coins" tone="success" />
              <StatCard label="Total paid out" value={formatPeso(w.total_paid_out)} hint="Completed payouts" icon="send" tone="info" />
              <StatCard label="Awaiting verification" value={formatPeso(w.pending_contributions_amount)} hint={`${w.pending_contributions_count} contribution(s)`} icon="clock" tone="warning" />
              <StatCard label="Payout per cycle" value={formatPeso(group.payout_amount)} hint={`${group.duration_cycles} cycles`} icon="wallet" />
            </div>
            <PayoutQueue group={group} wallet={w} readOnly={readOnly} />
          </>
        )}
      </AsyncBlock>
      <section className="card">
        <div className="card-header"><h2>Wallet transactions</h2></div>
        <DataTable
          loading={txs.loading}
          error={txs.error}
          onRetry={txs.reload}
          rows={txs.data}
          onRowClick={setReceipt}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="receipt"
          emptyTitle="No wallet transactions yet"
          columns={[
            { key: "reference_no", header: "Reference", render: (t) => <span className="mono">{t.reference_no}</span> },
            { key: "created_at", header: "Date", sortable: true, render: (t) => formatDateTime(t.created_at) },
            { key: "transaction_type", header: "Type", render: (t) => <span className="chip">{TRANSACTION_TYPES[t.transaction_type].label}</span> },
            { key: "member_name", header: "Member", sortable: true, render: (t) => <div><div className="cell-main">{t.member_name}</div>{t.cycle_number ? <div className="cell-sub">Cycle {t.cycle_number}</div> : null}</div> },
            {
              key: "amount", header: "Amount", align: "right", sortable: true,
              render: (t) => <span className={`amount strong ${t.transaction_type === "contribution" ? "amount-in" : ""}`}>{t.transaction_type === "contribution" ? "+" : "−"}{formatPeso(t.amount)}</span>,
            },
            { key: "status", header: "Status", sortable: true, render: (t) => <StatusBadge family="payment" status={t.status} /> },
          ]}
        />
      </section>
      <ConfirmDialog
        open={locking}
        title="Lock group funds?"
        message="No payout can be completed while the wallet is locked. Every member is notified with your reason."
        confirmLabel="Lock funds"
        tone="danger"
        reasonLabel="Reason for locking"
        onCancel={() => setLocking(false)}
        onConfirm={async (reason) => {
          await walletService.lock(group.id, reason);
          toast.success("Group funds locked.");
          setLocking(false);
        }}
      />
      <ConfirmDialog
        open={unlocking}
        title="Unlock group funds?"
        message="Payouts can be released again. Members are notified."
        confirmLabel="Unlock funds"
        tone="success"
        onCancel={() => setUnlocking(false)}
        onConfirm={async () => {
          await walletService.unlock(group.id);
          toast.success("Group funds unlocked.");
          setUnlocking(false);
        }}
      />
      {receipt ? <TransactionReceipt transaction={receipt} onClose={() => setReceipt(null)} /> : null}
    </div>
  );
}
