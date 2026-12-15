import { useState } from "react";
import { groupService, transactionService, withdrawalService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { PAYMENT_METHODS, WITHDRAWAL_STATUS, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Modal from "../../components/common/Modal";
import FilterBar from "../../components/common/Filter";
import { Field, FormError, Input } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import TransactionReceipt from "../../components/payments/TransactionReceipt";

function ReleaseWithdrawalModal({ w, onClose }) {
  const toast = useToast();
  const [ref, setRef] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await withdrawalService.setStatus(w.id, "completed", { external_reference: ref.trim() || undefined });
      toast.success("Withdrawal released.");
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      title="Release withdrawal"
      description={`${formatPeso(w.amount)} to ${w.member_name}`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-success" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} Mark as released</button>
        </>
      }
    >
      <dl className="dl">
        <div><dt>Send through</dt><dd>{PAYMENT_METHODS[w.receive_method]}</dd></div>
        <div><dt>Account</dt><dd className="mono">{w.receive_account || "Cash"}</dd></div>
      </dl>
      <Field label="Transfer reference no." hint="Not needed for cash">
        <Input value={ref} onChange={(e) => setRef(e.target.value)} autoFocus />
      </Field>
      <p className="small muted">The amount is deducted from the member's personal savings, not from the group wallet.</p>
      <FormError message={error} />
    </Modal>
  );
}

/** Organizer review queue: verify contributions and savings deposits; approve, reject and release withdrawals. */
export default function PaymentsReview({ groupId, embedded = false }) {
  const toast = useToast();
  const [tab, setTab] = useState("contributions");
  const [filters, setFilters] = useState({ group_id: groupId ? String(groupId) : "", status: "pending" });
  const [wFilter, setWFilter] = useState({ status: "pending" });
  const groups = useApi(() => (embedded ? Promise.resolve([]) : groupService.list({ scope: "mine" })), [embedded], { refreshOnChange: false });
  const gid = groupId || filters.group_id || undefined;
  const contributions = useApi(() => transactionService.list({ type: "contribution", status: filters.status || undefined, group_id: gid }), [gid, filters.status]);
  const deposits = useApi(() => transactionService.list({ type: "savings_deposit", status: filters.status || undefined, group_id: gid }), [gid, filters.status]);
  const withdrawals = useApi(() => withdrawalService.list({ group_id: gid, status: wFilter.status || undefined }), [gid, wFilter.status]);
  const [verifying, setVerifying] = useState(null);
  const [wAction, setWAction] = useState(null);
  const [releasing, setReleasing] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const txColumns = [
    { key: "created_at", header: "Recorded", sortable: true, render: (t) => formatDateTime(t.created_at) },
    { key: "member_name", header: "Member", sortable: true, render: (t) => <div><div className="cell-main">{t.member_name}</div>{embedded ? null : <div className="cell-sub">{t.group_name}</div>}</div> },
    ...(tab === "contributions" ? [{ key: "cycle_number", header: "Cycle", render: (t) => `#${t.cycle_number}` }] : []),
    { key: "payment_method", header: "Method / reference", render: (t) => <div><div>{PAYMENT_METHODS[t.payment_method]?.split(" (")[0]}</div><div className="cell-sub mono">{t.external_reference || "—"}</div></div> },
    {
      key: "amount", header: "Amount", align: "right", sortable: true,
      render: (t) => <div><span className="amount strong">{formatPeso(t.amount)}</span>{t.penalty_amount ? <div className="cell-sub">incl. {formatPeso(t.penalty_amount)} penalty</div> : null}</div>,
    },
    { key: "status", header: "Status", render: (t) => <StatusBadge family="payment" status={t.status} /> },
    {
      key: "actions", header: "", align: "right",
      render: (t) =>
        t.status === "pending" ? (
          <div className="actions" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn btn-sm btn-success" onClick={() => setVerifying({ tx: t, status: "completed" })}><Icon name="check" size={13} /> Confirm</button>
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setVerifying({ tx: t, status: "failed" })}>Fail</button>
          </div>
        ) : null,
    },
  ];

  const current = tab === "contributions" ? contributions : deposits;

  return (
    <>
      {embedded ? null : (
        <PageHeader
          eyebrow="Money"
          title="Payments and requests"
          description="Confirm or fail recorded contributions and savings deposits, and handle withdrawal requests from personal savings."
        />
      )}
      <section className="card">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: "contributions", label: "Contributions", count: filters.status === "pending" ? contributions.data?.length : undefined },
            { key: "deposits", label: "Savings deposits", count: filters.status === "pending" ? deposits.data?.length : undefined },
            { key: "withdrawals", label: "Withdrawal requests", count: wFilter.status === "pending" ? withdrawals.data?.length : undefined },
          ]}
        />
        {tab !== "withdrawals" ? (
          <>
            <div className="toolbar">
              <FilterBar
                values={filters}
                onChange={setFilters}
                filters={[
                  ...(embedded ? [] : [{ key: "group_id", label: "All my groups", options: (groups.data || []).map((g) => ({ value: String(g.id), label: g.name })) }]),
                  { key: "status", label: "Any status", options: [{ value: "pending", label: "Pending verification" }, { value: "completed", label: "Successful" }, { value: "failed", label: "Failed" }] },
                ]}
              />
            </div>
            <DataTable
              loading={current.loading}
              error={current.error}
              onRetry={current.reload}
              rows={current.data}
              onRowClick={setReceipt}
              initialSort={{ key: "created_at", dir: "desc" }}
              emptyIcon="check"
              emptyTitle={filters.status === "pending" ? "Nothing to verify" : "No records"}
              emptyMessage={filters.status === "pending" ? "All recorded payments have been reviewed." : undefined}
              columns={txColumns}
            />
          </>
        ) : (
          <>
            <div className="toolbar">
              <FilterBar values={wFilter} onChange={setWFilter} filters={[{ key: "status", label: "Any status", options: toOptions(WITHDRAWAL_STATUS) }]} />
            </div>
            <DataTable
              loading={withdrawals.loading}
              error={withdrawals.error}
              onRetry={withdrawals.reload}
              rows={withdrawals.data}
              initialSort={{ key: "requested_at", dir: "desc" }}
              emptyIcon="savings"
              emptyTitle="No withdrawal requests"
              columns={[
                { key: "requested_at", header: "Requested", sortable: true, render: (w) => formatDateTime(w.requested_at) },
                { key: "member_name", header: "Member", sortable: true, render: (w) => <div><div className="cell-main">{w.member_name}</div><div className="cell-sub">{w.group_name} · {w.reason}</div></div> },
                { key: "savings_balance", header: "Savings balance", align: "right", render: (w) => <span className="amount">{formatPeso(w.savings_balance)}</span> },
                { key: "amount", header: "Amount", align: "right", sortable: true, render: (w) => <span className="amount strong">{formatPeso(w.amount)}</span> },
                { key: "receive_method", header: "Receive via", render: (w) => <div><div>{PAYMENT_METHODS[w.receive_method]?.split(" (")[0]}</div><div className="cell-sub mono">{w.receive_account || ""}</div></div> },
                { key: "status", header: "Status", render: (w) => <StatusBadge family="withdrawal" status={w.status} /> },
                {
                  key: "actions", header: "", align: "right",
                  render: (w) => (
                    <div className="actions">
                      {w.status === "pending" ? (
                        <>
                          <button type="button" className="btn btn-sm btn-success" onClick={() => setWAction({ w, status: "approved" })}>Approve</button>
                          <button type="button" className="btn btn-sm btn-danger" onClick={() => setWAction({ w, status: "rejected" })}>Reject</button>
                        </>
                      ) : null}
                      {w.status === "approved" ? <button type="button" className="btn btn-sm btn-primary" onClick={() => setReleasing(w)}><Icon name="send" size={13} /> Release</button> : null}
                    </div>
                  ),
                },
              ]}
            />
          </>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(verifying)}
        title={verifying?.status === "completed" ? "Confirm this payment?" : "Mark this payment as failed?"}
        message={
          verifying
            ? verifying.status === "completed"
              ? `Confirm that you received ${formatPeso(verifying.tx.amount)} from ${verifying.tx.member_name} (ref ${verifying.tx.external_reference || "cash"}). ${verifying.tx.transaction_type === "contribution" ? "It is added to the group wallet." : "It is added to the member's personal savings."}`
              : `${verifying.tx.member_name} is told the payment could not be verified and can record it again.`
            : ""
        }
        confirmLabel={verifying?.status === "completed" ? "Confirm payment" : "Mark as failed"}
        tone={verifying?.status === "completed" ? "success" : "danger"}
        reasonLabel={verifying?.status === "failed" ? "Reason (sent to the member)" : undefined}
        onCancel={() => setVerifying(null)}
        onConfirm={async (reason) => {
          await transactionService.verify(verifying.tx.id, verifying.status, reason || undefined);
          toast.success(verifying.status === "completed" ? "Payment confirmed." : "Payment marked as failed.");
          setVerifying(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(wAction)}
        title={wAction?.status === "approved" ? "Approve this withdrawal?" : "Reject this withdrawal?"}
        message={wAction ? `${formatPeso(wAction.w.amount)} requested by ${wAction.w.member_name}.${wAction.status === "approved" ? " Release it once you have sent the money." : ""}` : ""}
        confirmLabel={wAction?.status === "approved" ? "Approve" : "Reject"}
        tone={wAction?.status === "approved" ? "success" : "danger"}
        reasonLabel={wAction?.status === "rejected" ? "Remarks for the member" : "Remarks (optional)"}
        reasonRequired={wAction?.status === "rejected"}
        onCancel={() => setWAction(null)}
        onConfirm={async (remarks) => {
          await withdrawalService.setStatus(wAction.w.id, wAction.status, { remarks: remarks || undefined });
          toast.success(wAction.status === "approved" ? "Withdrawal approved." : "Withdrawal rejected.");
          setWAction(null);
        }}
      />
      {releasing ? <ReleaseWithdrawalModal w={releasing} onClose={() => setReleasing(null)} /> : null}
      {receipt ? <TransactionReceipt transaction={receipt} onClose={() => setReceipt(null)} /> : null}
    </>
  );
}
