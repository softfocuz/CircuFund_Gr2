import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { groupService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { FREQUENCIES, GROUP_STATUS, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import SearchEngine from "../../components/common/SearchEngine";
import FilterBar from "../../components/common/Filter";
import StatCard from "../../components/common/StatCard";
import { Icon } from "../../components/common/Icons";

/** System Administrator: monitor every paluwagan group on the platform. */
export default function GroupsMonitorPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ status: "", frequency: "" });
  const result = useApi(() => groupService.list({ scope: "all", search, ...filters }), [search, filters.status, filters.frequency]);
  const all = result.data || [];
  const funds = all.reduce((s, g) => s + g.wallet_balance, 0);

  return (
    <>
      <PageHeader eyebrow="Administration" title="Paluwagan groups" description="Every group on CircuFund. Open a group to view its members, rules, wallet and payout queue." />
      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Groups in view" value={all.length} icon="group" />
        <StatCard label="Active" value={all.filter((g) => g.status === "active").length} icon="check" tone="success" />
        <StatCard label="Group funds held" value={formatPeso(funds)} icon="wallet" tone="info" />
        <StatCard label="Locked wallets" value={all.filter((g) => g.wallet_locked).length} icon="lock" tone="warning" />
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search group, organizer or city" />
          <FilterBar
            values={filters}
            onChange={setFilters}
            filters={[
              { key: "status", label: "All statuses", options: toOptions(GROUP_STATUS) },
              { key: "frequency", label: "Any frequency", options: toOptions(FREQUENCIES) },
            ]}
          />
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data}
          onRowClick={(g) => navigate(`/admin/groups/${g.id}`)}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="group"
          emptyTitle="No groups found"
          columns={[
            { key: "name", header: "Group", sortable: true, render: (g) => <div><div className="cell-main">{g.name}</div><div className="cell-sub">{g.location_city}, {g.location_province}</div></div> },
            { key: "organizer_name", header: "Organizer", sortable: true },
            { key: "contribution_amount", header: "Contribution", sortable: true, align: "right", render: (g) => <div><div className="amount">{formatPeso(g.contribution_amount)}</div><div className="cell-sub">{FREQUENCIES[g.contribution_frequency]}</div></div> },
            { key: "member_count", header: "Members", sortable: true, render: (g) => `${g.member_count} / ${g.max_members}` },
            { key: "wallet_balance", header: "Wallet", sortable: true, align: "right", render: (g) => <div className="row-sm" style={{ justifyContent: "flex-end" }}>{g.wallet_locked ? <Icon name="lock" size={13} /> : null}<span className="amount">{formatPeso(g.wallet_balance)}</span></div> },
            { key: "start_date", header: "Starts", sortable: true, render: (g) => formatDate(g.start_date) },
            { key: "status", header: "Status", sortable: true, render: (g) => <StatusBadge family="group" status={g.status} /> },
          ]}
        />
      </section>
    </>
  );
}
