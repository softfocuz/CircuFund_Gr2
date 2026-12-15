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
import { Icon } from "../../components/common/Icons";
import GroupFormModal from "../../components/organizer/GroupFormModal";

/** Organizer's list of groups with search, filters and the create-group form. */
export default function OrganizerGroupsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ status: "", frequency: "" });
  const [creating, setCreating] = useState(false);
  const result = useApi(() => groupService.list({ scope: "mine", search, ...filters }), [search, filters.status, filters.frequency]);

  return (
    <>
      <PageHeader
        eyebrow="Paluwagan"
        title="My groups"
        description="Create groups, then open one to review applications, set rules, verify payments and release payouts."
        actions={<button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Icon name="plus" size={15} /> Create group</button>}
      />
      <section className="card">
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search groups" />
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
          onRowClick={(g) => navigate(`/organizer/groups/${g.id}`)}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="group"
          emptyTitle="No groups yet"
          emptyMessage="Create your first paluwagan group."
          columns={[
            { key: "name", header: "Group", sortable: true, render: (g) => <div><div className="cell-main">{g.name}</div><div className="cell-sub">{g.location_city}, {g.location_province}</div></div> },
            { key: "contribution_amount", header: "Contribution", sortable: true, align: "right", render: (g) => <div><div className="amount">{formatPeso(g.contribution_amount)}</div><div className="cell-sub">{FREQUENCIES[g.contribution_frequency]}</div></div> },
            { key: "member_count", header: "Members", sortable: true, render: (g) => <div style={{ minWidth: 110 }}><div className="small">{g.member_count} / {g.max_members}</div><div className="progress mt-sm"><span style={{ width: `${(g.member_count / g.max_members) * 100}%` }} /></div></div> },
            { key: "pending_applications", header: "Applications", sortable: true, render: (g) => (g.pending_applications ? <span className="badge badge-warning">{g.pending_applications} pending</span> : <span className="muted">—</span>) },
            { key: "wallet_balance", header: "Group wallet", sortable: true, align: "right", render: (g) => <div className="row-sm" style={{ justifyContent: "flex-end" }}>{g.wallet_locked ? <Icon name="lock" size={13} /> : null}<span className="amount">{formatPeso(g.wallet_balance)}</span></div> },
            { key: "start_date", header: "Starts", sortable: true, render: (g) => formatDate(g.start_date) },
            { key: "status", header: "Status", sortable: true, render: (g) => <StatusBadge family="group" status={g.status} /> },
            { key: "created_at", header: "", render: () => <Icon name="chevronRight" size={16} /> },
          ]}
        />
      </section>
      <GroupFormModal open={creating} onClose={() => setCreating(false)} onSaved={(g) => navigate(`/organizer/groups/${g.id}`)} />
    </>
  );
}
