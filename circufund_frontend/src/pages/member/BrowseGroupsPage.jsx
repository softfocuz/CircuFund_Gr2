import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { groupService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { formatPeso } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import { FREQUENCIES, toOptions } from "../../constants/statuses";
import PageHeader from "../../components/common/PageHeader";
import SearchEngine from "../../components/common/SearchEngine";
import FilterBar from "../../components/common/Filter";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import { AsyncBlock, EmptyState, ErrorState, LoadingState } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";
import GroupRulesView from "../../components/member/GroupRulesView";

function applyState(g) {
  if (g.my_membership_status === "active" || g.my_membership_status === "awaiting_acceptance") return { label: "You're a member", disabled: true };
  if (g.my_pending_applications.length) return { label: "Application pending", disabled: true };
  if (g.status === "active" && !g.allows_savings) return { label: "Already started", disabled: true };
  if (g.status === "forming" && g.open_slots === 0 && !g.allows_savings) return { label: "Group is full", disabled: true };
  return { label: g.status === "active" ? "Apply for savings" : "Apply to join", disabled: false };
}

function GroupDetailModal({ groupId, onClose }) {
  const navigate = useNavigate();
  const result = useApi(() => groupService.get(groupId), [groupId]);
  const g = result.data;
  const state = g ? applyState({ ...g, my_membership_status: g.my_membership?.status, my_pending_applications: g.my_pending_applications }) : null;
  return (
    <Modal
      open
      size="lg"
      title={g ? g.name : "Group details"}
      description={g ? g.description : undefined}
      onClose={onClose}
      footer={
        g ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
            <button type="button" className="btn btn-primary" disabled={state.disabled} onClick={() => navigate(`/member/apply/${g.id}`)}>
              {state.label}
            </button>
          </>
        ) : null
      }
    >
      <AsyncBlock result={result}>{(data) => <GroupRulesView group={data} rules={data.rules} />}</AsyncBlock>
    </Modal>
  );
}

/** Browse paluwagan groups that are accepting members. */
export default function BrowseGroupsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ frequency: "", status: "", savings: "" });
  const [viewing, setViewing] = useState(null);
  const result = useApi(
    () => groupService.list({ scope: "browse", search, frequency: filters.frequency, status: filters.status }),
    [search, filters.frequency, filters.status]
  );
  const rows = (result.data || []).filter((g) => (filters.savings === "yes" ? g.allows_savings : filters.savings === "no" ? !g.allows_savings : true));

  return (
    <>
      <PageHeader
        eyebrow="Paluwagan"
        title="Browse groups"
        description="Find a paluwagan group that fits your budget and schedule, then apply to join or to open personal savings."
        actions={<Link className="btn" to="/member/applications"><Icon name="file" size={15} /> My applications</Link>}
      />
      <div className="toolbar">
        <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search by name, place or organizer" />
        <FilterBar
          values={filters}
          onChange={setFilters}
          filters={[
            { key: "frequency", label: "Any frequency", options: toOptions(FREQUENCIES) },
            { key: "status", label: "Forming & active", options: [{ value: "forming", label: "Forming (accepting members)" }, { value: "active", label: "Active (savings only)" }] },
            { key: "savings", label: "Savings: any", options: [{ value: "yes", label: "Offers personal savings" }, { value: "no", label: "Paluwagan only" }] },
          ]}
        />
      </div>
      {result.loading && !result.data ? (
        <LoadingState label="Finding groups…" />
      ) : result.error ? (
        <ErrorState error={result.error} onRetry={result.reload} />
      ) : rows.length === 0 ? (
        <div className="card"><EmptyState icon="search" title="No groups match" message="Try a different search or clear the filters." /></div>
      ) : (
        <div className="grid grid-3">
          {rows.map((g) => {
            const state = applyState(g);
            return (
              <article key={g.id} className="card group-card">
                <div className="row between" style={{ alignItems: "flex-start" }}>
                  <div className="stack-sm" style={{ gap: 2 }}>
                    <h3>{g.name}</h3>
                    <span className="small muted">by {g.organizer_display_name}</span>
                  </div>
                  <StatusBadge family="group" status={g.status} />
                </div>
                <div>
                  <div className="gc-amount amount">{formatPeso(g.contribution_amount)}<span className="small muted"> / {FREQUENCIES[g.contribution_frequency].toLowerCase()}</span></div>
                  <div className="small text-2">Receive {formatPeso(g.payout_amount)} on your turn</div>
                </div>
                <div className="gc-meta">
                  <span><Icon name="pin" size={13} /> {g.location_city}</span>
                  <span><Icon name="calendar" size={13} /> Starts {formatDate(g.start_date)}</span>
                  <span><Icon name="users" size={13} /> {g.member_count}/{g.max_members}</span>
                </div>
                <div className="progress" aria-label="Slots filled"><span style={{ width: `${(g.member_count / g.max_members) * 100}%` }} /></div>
                <div className="row-sm row-wrap">
                  {g.allows_savings ? <span className="chip chip-accent">Personal savings</span> : null}
                  {g.open_slots > 0 && g.status === "forming" ? <span className="chip">{g.open_slots} slot(s) open</span> : null}
                </div>
                <div className="row" style={{ marginTop: "auto" }}>
                  <button type="button" className="btn btn-sm grow" onClick={() => setViewing(g.id)}>View rules</button>
                  <button type="button" className="btn btn-primary btn-sm grow" disabled={state.disabled} onClick={() => navigate(`/member/apply/${g.id}`)}>
                    {state.label}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {viewing ? <GroupDetailModal groupId={viewing} onClose={() => setViewing(null)} /> : null}
    </>
  );
}
