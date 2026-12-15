import { useState } from "react";
import { Link } from "react-router-dom";
import { transactionService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { PAYMENT_METHODS } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import StatCard from "../../components/common/StatCard";
import { Icon } from "../../components/common/Icons";

import TransactionReceipt, { memberSign } from "../../components/payments/TransactionReceipt";
import PayContributionModal from "../../components/payments/PayContributionModal";

const TAB_TYPES = { contributions: "contribution", payouts: "payout", withdrawals: "withdrawal", deposits: "savings_deposit" };

/**
 * Member payments page: contributions to group wallets, payouts received,
 * withdrawals from personal savings and savings deposits — each with its
 * payment status (Successful, Pending or Failed).
 */
export default function PaymentsPage() {
  const result = useApi(() => transactionService.list(), []);
  const [tab, setTab] = useState("contributions");
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const all = result.data || [];
  const sum = (type, status = "completed") => all.filter((t) => t.transaction_type === type && t.status === status).reduce((s, t) => s + t.amount, 0);
  const rows = all.filter((t) => t.transaction_type === TAB_TYPES[tab]);
  const count = (type) => all.filter((t) => t.transaction_type === type).length;

  return (
    <>
      <PageHeader
        eyebrow="Money"
        title="Payments"
        description="Your contributions, payouts received and withdrawals, with whether each one was successful."
        actions={
          <>
            <Link className="btn" to="/member/savings"><Icon name="savings" size={15} /> Personal savings</Link>
            <button type="button" className="btn btn-primary" onClick={() => setPaying(true)}><Icon name="coins" size={15} /> Pay contribution</button>
          </>
        }
      />
      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Contributions paid" value={formatPeso(sum("contribution"))} hint={`${all.filter((t) => t.transaction_type === "contribution" && t.status === "pending").length} waiting for verification`} icon="coins" />
        <StatCard label="Payouts received" value={formatPeso(sum("payout"))} icon="send" tone="success" />
        <StatCard label="Withdrawn from savings" value={formatPeso(sum("withdrawal"))} icon="savings" tone="info" />
        <StatCard label="Failed payments" value={all.filter((t) => t.status === "failed").length} hint="Resubmit with the correct reference" icon="alert" tone="warning" />
      </div>
      <section className="card">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: "contributions", label: "Contributions to group", count: count("contribution") },
            { key: "payouts", label: "Payouts received", count: count("payout") },
            { key: "withdrawals", label: "Withdrawals", count: count("withdrawal") },
            { key: "deposits", label: "Savings deposits", count: count("savings_deposit") },
          ]}
        />
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data ? rows : null}
          onRowClick={setReceipt}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="receipt"
          emptyTitle="No transactions here yet"
          columns={[
            { key: "reference_no", header: "Reference", render: (t) => <span className="mono">{t.reference_no}</span> },
            { key: "created_at", header: "Date", sortable: true, render: (t) => formatDateTime(t.created_at) },
            { key: "group_name", header: "Group", sortable: true, render: (t) => <div><div className="cell-main">{t.group_name}</div>{t.cycle_number ? <div className="cell-sub">Cycle {t.cycle_number}</div> : null}</div> },
            { key: "payment_method", header: "Method", render: (t) => PAYMENT_METHODS[t.payment_method]?.split(" (")[0] },
            {
              key: "amount", header: "Amount", align: "right", sortable: true,
              render: (t) => <span className={`amount strong ${memberSign(t) > 0 ? "amount-in" : ""}`}>{memberSign(t) > 0 ? "+" : "−"}{formatPeso(t.amount)}</span>,
            },
            {
              key: "status", header: "Status", sortable: true,
              render: (t) => (
                <div className="stack-sm" style={{ gap: 2 }}>
                  <StatusBadge family="payment" status={t.status} />
                  {t.status === "failed" && t.failure_reason ? <span className="tiny muted" style={{ maxWidth: 220 }}>{t.failure_reason}</span> : null}
                </div>
              ),
            },
          ]}
        />
      </section>
      <PayContributionModal open={paying} onClose={() => setPaying(false)} />
      {receipt ? <TransactionReceipt transaction={receipt} onClose={() => setReceipt(null)} /> : null}
    </>
  );
}
