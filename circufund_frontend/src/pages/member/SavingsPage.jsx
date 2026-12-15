import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { savingsService, transactionService, withdrawalService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { PAYMENT_METHODS, toOptions } from "../../constants/statuses";
import { formatPeso, toCentavos } from "../../utils/money";
import { formatDate, formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Modal from "../../components/common/Modal";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import MoneyCard from "../../components/common/MoneyCard";
import StatusBadge from "../../components/common/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../../components/common/States";
import { Field, FormError, Input, MoneyInput, Select, Textarea } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import TransactionReceipt from "../../components/payments/TransactionReceipt";

function DepositModal({ account, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({ amount: "", payment_method: "gcash", external_reference: "", notes: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const amount = toCentavos(form.amount);
    const found = {};
    if (!(amount > 0)) found.amount = "Enter a valid amount.";
    else if (account.min_deposit && amount < account.min_deposit) found.amount = `The minimum deposit is ${formatPeso(account.min_deposit)}.`;
    if (form.payment_method !== "cash" && !form.external_reference.trim()) found.external_reference = "Enter the reference number of your transfer.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await savingsService.deposit({ savings_account_id: account.id, amount, payment_method: form.payment_method, external_reference: form.external_reference, notes: form.notes });
      toast.success("Deposit recorded. Your organizer will verify it.");
      onClose();
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      setBusy(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <Modal
      open
      title="Deposit to personal savings"
      description={`${account.group_name} · current balance ${formatPeso(account.balance)}`}
      onClose={onClose}
      busy={busy}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} Record deposit</button></>}
    >
      <div className="form-grid">
        <Field label="Amount" required error={errors.amount} hint={account.min_deposit ? `Minimum ${formatPeso(account.min_deposit)}` : undefined}>
          <MoneyInput value={form.amount} onChange={set("amount")} invalid={errors.amount} autoFocus />
        </Field>
        <Field label="Payment method" required>
          <Select options={toOptions(PAYMENT_METHODS)} value={form.payment_method} onChange={set("payment_method")} />
        </Field>
        <Field label="Transfer reference no." className="full" required={form.payment_method !== "cash"} error={errors.external_reference}>
          <Input value={form.external_reference} onChange={set("external_reference")} disabled={form.payment_method === "cash"} invalid={errors.external_reference} />
        </Field>
        <Field label="Note" className="full"><Textarea rows={2} value={form.notes} onChange={set("notes")} /></Field>
      </div>
      <p className="tiny muted">The deposit is added to your balance after the organizer confirms receiving it.</p>
      <FormError message={error} />
    </Modal>
  );
}

function WithdrawalModal({ account, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({ amount: "", reason: "", receive_method: "gcash", receive_account: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => setConfirming(false), [form]);

  async function submit() {
    const amount = toCentavos(form.amount);
    const found = {};
    if (!(amount > 0)) found.amount = "Enter a valid amount.";
    else if (amount > account.available_balance) found.amount = `You can withdraw up to ${formatPeso(account.available_balance)}.`;
    if (!form.reason.trim()) found.reason = "Tell the organizer what the withdrawal is for.";
    if (form.receive_method !== "cash" && !form.receive_account.trim()) found.receive_account = "Enter the GCash/Maya number or bank account.";
    setErrors(found);
    if (Object.keys(found).length) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      await withdrawalService.request({ savings_account_id: account.id, amount, reason: form.reason, receive_method: form.receive_method, receive_account: form.receive_account });
      toast.success("Withdrawal request sent to your organizer.");
      onClose();
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      setBusy(false);
      setConfirming(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <Modal
      open
      title="Request a withdrawal"
      description={`${account.group_name} · available ${formatPeso(account.available_balance)}`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={confirming ? "btn btn-danger" : "btn btn-primary"} onClick={submit} disabled={busy}>
            {busy ? <span className="spinner" /> : null} {confirming ? `Confirm ${formatPeso(toCentavos(form.amount))} withdrawal` : "Continue"}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Amount" required error={errors.amount}>
          <MoneyInput value={form.amount} onChange={set("amount")} invalid={errors.amount} autoFocus />
        </Field>
        <Field label="Receive through" required>
          <Select options={toOptions(PAYMENT_METHODS)} value={form.receive_method} onChange={set("receive_method")} />
        </Field>
        <Field label={form.receive_method === "bank_transfer" ? "Bank and account number" : "GCash / Maya number"} className="full" required={form.receive_method !== "cash"} error={errors.receive_account}>
          <Input value={form.receive_account} onChange={set("receive_account")} disabled={form.receive_method === "cash"} invalid={errors.receive_account} />
        </Field>
        <Field label="Reason" className="full" required error={errors.reason}>
          <Textarea rows={2} value={form.reason} onChange={set("reason")} invalid={errors.reason} />
        </Field>
      </div>
      {account.withdrawal_notice_days ? (
        <div className="notice"><Icon name="info" size={16} /><span>This group asks for {account.withdrawal_notice_days} day(s) notice before a withdrawal is released.</span></div>
      ) : null}
      {confirming ? <div className="notice notice-warning"><Icon name="alert" size={16} /><span>Check the amount and receiving account, then confirm.</span></div> : null}
      <FormError message={error} />
    </Modal>
  );
}

/** Personal savings: balances, deposits and withdrawal requests. Separate from group wallets. */
export default function SavingsPage() {
  const accounts = useApi(() => savingsService.mine(), []);
  const withdrawals = useApi(() => withdrawalService.mine(), []);
  const deposits = useApi(() => transactionService.list({ type: "savings_deposit" }), []);
  const [depositFor, setDepositFor] = useState(null);
  const [withdrawFor, setWithdrawFor] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [tab, setTab] = useState("withdrawals");

  const list = accounts.data || [];
  const total = list.reduce((s, a) => s + a.balance, 0);
  const available = list.reduce((s, a) => s + a.available_balance, 0);

  return (
    <>
      <PageHeader
        eyebrow="Money"
        title="Personal savings"
        description="Your own savings kept with a group's organizer. This is separate from the group wallet that holds paluwagan contributions."
        actions={<Link className="btn" to="/member/browse"><Icon name="plus" size={15} /> Open savings in a group</Link>}
      />
      {accounts.loading && !accounts.data ? (
        <LoadingState />
      ) : accounts.error ? (
        <ErrorState error={accounts.error} onRetry={accounts.reload} />
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="savings"
            title="No personal savings yet"
            message="Submit a Savings Application to a group that offers personal savings. Once approved and you accept the rules, your savings account opens here."
            action={<Link className="btn btn-primary btn-sm" to="/member/browse">Find a group</Link>}
          />
        </div>
      ) : (
        <div className="stack-lg">
          <div className="grid grid-main-side">
            <MoneyCard
              label="Total personal savings"
              caption={`${list.length} savings account(s)`}
              amount={formatPeso(total)}
              footLeft={`Available to withdraw ${formatPeso(available)}`}
              footRight={`Held for requests ${formatPeso(list.reduce((s, a) => s + a.held_for_withdrawals, 0))}`}
            />
            <div className="card stack-sm">
              <h3>How personal savings work</h3>
              <ul className="small text-2" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6 }}>
                <li>Record each deposit you send. The organizer confirms it before it counts.</li>
                <li>Withdrawal requests set the amount aside until the organizer approves and releases it.</li>
                <li>Savings never mix with your group's paluwagan wallet or payout queue.</li>
              </ul>
            </div>
          </div>
          <div className="grid grid-2">
            {list.map((a) => (
              <article key={a.id} className="card stack">
                <div className="row between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <h3>{a.group_name}</h3>
                    <span className="small muted">Opened {formatDate(a.opened_at)} · account SAV-{String(a.id).padStart(5, "0")}</span>
                  </div>
                  <StatusBadge family="savings" status={a.status} />
                </div>
                <dl className="dl dl-3">
                  <div><dt>Balance</dt><dd className="strong amount">{formatPeso(a.balance)}</dd></div>
                  <div><dt>Available</dt><dd className="amount">{formatPeso(a.available_balance)}</dd></div>
                  <div><dt>Pending deposits</dt><dd className="amount">{formatPeso(a.pending_deposits)}</dd></div>
                </dl>
                <div className="row">
                  <button type="button" className="btn btn-sm grow" onClick={() => setDepositFor(a)} disabled={a.status !== "active"}><Icon name="plus" size={14} /> Deposit</button>
                  <button type="button" className="btn btn-sm btn-primary grow" onClick={() => setWithdrawFor(a)} disabled={a.status !== "active" || a.available_balance <= 0}><Icon name="send" size={14} /> Withdraw</button>
                </div>
              </article>
            ))}
          </div>
          <section className="card">
            <Tabs
              active={tab}
              onChange={setTab}
              tabs={[
                { key: "withdrawals", label: "Withdrawal requests", count: withdrawals.data?.length },
                { key: "deposits", label: "Deposits", count: deposits.data?.length },
              ]}
            />
            {tab === "withdrawals" ? (
              <DataTable
                loading={withdrawals.loading}
                error={withdrawals.error}
                rows={withdrawals.data}
                initialSort={{ key: "requested_at", dir: "desc" }}
                emptyTitle="No withdrawal requests"
                columns={[
                  { key: "requested_at", header: "Requested", sortable: true, render: (w) => formatDateTime(w.requested_at) },
                  { key: "group_name", header: "Savings account", render: (w) => <div><div className="cell-main">{w.group_name}</div><div className="cell-sub">{w.reason}</div></div> },
                  { key: "receive_method", header: "Receive via", render: (w) => <div><div>{PAYMENT_METHODS[w.receive_method]?.split(" (")[0]}</div><div className="cell-sub">{w.receive_account || ""}</div></div> },
                  { key: "amount", header: "Amount", align: "right", sortable: true, render: (w) => <span className="amount strong">{formatPeso(w.amount)}</span> },
                  { key: "status", header: "Status", sortable: true, render: (w) => <StatusBadge family="withdrawal" status={w.status} /> },
                  { key: "review_remarks", header: "Organizer remarks", render: (w) => <span className="small">{w.review_remarks || (w.completed_at ? `Released ${formatDate(w.completed_at)}` : "—")}</span> },
                ]}
              />
            ) : (
              <DataTable
                loading={deposits.loading}
                error={deposits.error}
                rows={deposits.data}
                onRowClick={setReceipt}
                initialSort={{ key: "created_at", dir: "desc" }}
                emptyTitle="No deposits recorded"
                columns={[
                  { key: "reference_no", header: "Reference", render: (t) => <span className="mono">{t.reference_no}</span> },
                  { key: "created_at", header: "Date", sortable: true, render: (t) => formatDateTime(t.created_at) },
                  { key: "group_name", header: "Savings account" },
                  { key: "amount", header: "Amount", align: "right", sortable: true, render: (t) => <span className="amount strong">{formatPeso(t.amount)}</span> },
                  { key: "status", header: "Status", render: (t) => <StatusBadge family="payment" status={t.status} /> },
                ]}
              />
            )}
          </section>
        </div>
      )}
      {depositFor ? <DepositModal account={depositFor} onClose={() => setDepositFor(null)} /> : null}
      {withdrawFor ? <WithdrawalModal account={withdrawFor} onClose={() => setWithdrawFor(null)} /> : null}
      {receipt ? <TransactionReceipt transaction={receipt} onClose={() => setReceipt(null)} /> : null}
    </>
  );
}
