import { useState } from "react";
import { activityService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { ROLES } from "../../constants/statuses";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import DataTable from "../../components/common/DataTable";
import SearchEngine from "../../components/common/SearchEngine";
import FilterBar from "../../components/common/Filter";
import { Field, Input } from "../../components/common/FormFields";

const MODULES = [
  ["auth", "Sign-in and registration"], ["user", "User accounts"], ["organizer_application", "Organizer applications"],
  ["identity_document", "ID verification"], ["group", "Groups"], ["group_rules", "Group rules"], ["membership", "Memberships"],
  ["application", "Member applications"], ["wallet", "Group wallets"], ["contribution", "Contributions"], ["transaction", "Payment verification"],
  ["savings", "Personal savings"], ["withdrawal", "Withdrawals"], ["payout", "Payouts"],
];

/** System Administrator: audit trail of actions taken on CircuFund. */
export default function ActivityLogPage() {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ actor_role: "", module: "" });
  const [range, setRange] = useState({ from: "", to: "" });
  const result = useApi(
    () => activityService.list({ search, ...filters, from: range.from || undefined, to: range.to || undefined }),
    [search, filters.actor_role, filters.module, range.from, range.to]
  );

  return (
    <>
      <PageHeader eyebrow="Administration" title="Activity log" description="A read-only audit trail of every important action, newest first." />
      <section className="card">
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search actor, action or description" />
          <FilterBar
            values={filters}
            onChange={setFilters}
            filters={[
              { key: "actor_role", label: "All roles", options: [...Object.entries(ROLES).map(([value, label]) => ({ value, label })), { value: "system", label: "System" }] },
              { key: "module", label: "All modules", options: MODULES.map(([value, label]) => ({ value, label })) },
            ]}
          />
          <div className="row-sm">
            <Field label=""><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} aria-label="From date" /></Field>
            <span className="muted small">to</span>
            <Field label=""><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} aria-label="To date" /></Field>
          </div>
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data}
          pageSize={15}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="list"
          emptyTitle="No activity matches"
          columns={[
            { key: "created_at", header: "When", sortable: true, render: (a) => <span className="nowrap">{formatDateTime(a.created_at)}</span> },
            { key: "actor_name", header: "Actor", sortable: true, render: (a) => <div><div className="cell-main">{a.actor_name}</div><div className="cell-sub">{ROLES[a.actor_role] || "System"}</div></div> },
            { key: "action", header: "Action", sortable: true, render: (a) => <span className="chip mono">{a.action}</span> },
            { key: "description", header: "Description" },
            { key: "entity_type", header: "Record", render: (a) => <span className="tiny muted mono">{a.entity_type}#{a.entity_id}</span> },
          ]}
        />
      </section>
    </>
  );
}
