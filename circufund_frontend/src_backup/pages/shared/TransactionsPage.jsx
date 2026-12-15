import { useMemo, useState } from "react";
import { transactionService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { PAYMENT_METHODS, PAYMENT_STATUS, TRANSACTION_TYPES, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import SearchEngine, { matchesSearch } from "../../components/common/SearchEngine";
import FilterBar, { applyFilters } from "../../components/common/Filter";
import StatCard from "../../components/common/StatCard";
import { Icon } from "../../components/common/Icons";
import TransactionReceipt, { memberSign } from "../../components/payments/TransactionReceipt";

function toCsv(rows) {
  const header = ["Reference", "Date", "Type", "Member", "Group", "Cycle", "Amount (PHP)", "Method", "Transfer ref", "Status"];
  const lines = rows.map((t) => [
    t.reference_no, t.created_at, TRANSACTION_TYPES[t.transaction_type].label, t.member_name, t.group_name, t.cycle_number || "",
    (t.amount / 100).toFixed(2), PAYMENT_METHODS[t.payment_method] || t.payment_method, t.external_reference || "", PAYMENT_STATUS[t.status].label,
  ]);
  return [header, ...lines].map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

/**
 * Transaction history. Members see their own records; organizers see records of
 * their groups; the System Administrator sees every record.
 */
export default function TransactionsPage() {
  const { user } = useAuth();
  const result = useApi(() => transactionService.list(), [user.id]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ transaction_type: "", status: "", group_id: "" });
  const [receipt, setReceipt] = useState(null);
  const showMember = user.role !== "member";

  const all = useMemo(() => result.data || [], [result.data]);
  const groups = useMemo(() => {
    const seen = new Map();
    all.forEach((t) => seen.set(String(t.group_id), t.group_name));
    return [...seen.entries()].map(([value, label]) => ({ value, label }));
  }, [all]);
  const rows = applyFilters(all, filters).filter((t) => matchesSearch(t, search, ["reference_no", "member_name", "group_name", "external_reference"]));
  const total = (type) => rows.filter((t) => t.transaction_type === type && t.status === "completed").reduce((s, t) => s + t.amount, 0);

  function download() {
    const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `circufund-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader
        eyebrow="Records"
        title={user.role === "member" ? "Transaction history" : "Transaction records"}
        description={
          user.role === "admin"
            ? "Every contribution, savings deposit, withdrawal and payout recorded on CircuFund."
            : user.role === "organizer"
              ? "All money movements recorded in the groups you manage."
              : "Every contribution, deposit, withdrawal and payout recorded under your account."
        }
        actions={<button type="button" className="btn" onClick={download} disabled={!rows.length}><Icon name="file" size={15} /> Export CSV</button>}
      />
      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Contributions" value={formatPeso(total("contribution"))} hint="Successful, in current view" icon="coins" />
        <StatCard label="Savings deposits" value={formatPeso(total("savings_deposit"))} hint="Successful, in current view" icon="savings" tone="info" />
        <StatCard label="Withdrawals" value={formatPeso(total("withdrawal"))} hint="Completed, in current view" icon="arrowUp" tone="warning" />
        <StatCard label="Payouts" value={formatPeso(total("payout"))} hint="Released, in current view" icon="send" tone="success" />
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder={showMember ? "Search reference, member or group" : "Search reference or group"} />
          <FilterBar
            values={filters}
            onChange={setFilters}
            filters={[
              { key: "transaction_type", label: "All types", options: toOptions(TRANSACTION_TYPES) },
              { key: "status", label: "All statuses", options: toOptions(PAYMENT_STATUS) },
              { key: "group_id", label: "All groups", options: groups },
            ]}
          />
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data ? rows : null}
          onRowClick={setReceipt}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="receipt"
          emptyTitle="No transactions found"
          emptyMessage="Try clearing the search or filters."
          columns={[
            { key: "reference_no", header: "Reference", sortable: true, render: (t) => <span className="mono">{t.reference_no}</span> },
            { key: "created_at", header: "Date", sortable: true, render: (t) => formatDateTime(t.created_at) },
            { key: "transaction_type", header: "Type", sortable: true, render: (t) => <span className="chip">{TRANSACTION_TYPES[t.transaction_type].label}</span> },
            ...(showMember ? [{ key: "member_name", header: "Member", sortable: true, render: (t) => <span className="cell-main">{t.member_name}</span> }] : []),
            { key: "group_name", header: "Group", sortable: true, render: (t) => <div><div className={showMember ? "" : "cell-main"}>{t.group_name}</div>{t.cycle_number ? <div className="cell-sub">Cycle {t.cycle_number}</div> : null}</div> },
            {
              key: "amount", header: "Amount", align: "right", sortable: true,
              render: (t) =>
                showMember ? (
                  <span className="amount strong">{formatPeso(t.amount)}</span>
                ) : (
                  <span className={`amount strong ${memberSign(t) > 0 ? "amount-in" : ""}`}>{memberSign(t) > 0 ? "+" : "−"}{formatPeso(t.amount)}</span>
                ),
            },
            { key: "status", header: "Status", sortable: true, render: (t) => <StatusBadge family="payment" status={t.status} /> },
          ]}
        />
      </section>
      {receipt ? <TransactionReceipt transaction={receipt} onClose={() => setReceipt(null)} /> : null}
    </>
  );
}
