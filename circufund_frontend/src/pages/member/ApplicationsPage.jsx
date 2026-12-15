import { useState } from "react";
import { Link } from "react-router-dom";
import { applicationService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { APPLICATION_TYPES, FREQUENCIES, INCOME_RANGES } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import SearchEngine, { matchesSearch } from "../../components/common/SearchEngine";
import FilterBar, { applyFilters } from "../../components/common/Filter";
import StatCard from "../../components/common/StatCard";
import { AsyncBlock } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";
import { idTypeLabel, maskId } from "../../components/member/IdDocumentFields";

/** Timeline: submitted → under review → successful / unsuccessful. */
export function ApplicationTimeline({ app }) {
  return (
    <div className="timeline">
      <div className="timeline-item done">
        <span className="timeline-dot" />
        <div><div className="strong">Submitted</div><div className="small muted">{formatDateTime(app.submitted_at)}</div></div>
      </div>
      <div className={`timeline-item ${app.status === "pending" ? "current" : "done"}`}>
        <span className="timeline-dot" />
        <div>
          <div className="strong">Organizer review</div>
          <div className="small muted">{app.status === "pending" ? `Waiting for ${app.organizer_name}` : `Reviewed by ${app.reviewed_by_name}`}</div>
        </div>
      </div>
      {app.status !== "pending" ? (
        <div className={`timeline-item ${app.status === "approved" ? "done" : "failed"}`}>
          <span className="timeline-dot" />
          <div>
            <div className="strong">{app.status === "approved" ? "Successful – approved" : "Unsuccessful – rejected"}</div>
            <div className="small muted">{formatDateTime(app.reviewed_at)}</div>
            {app.review_remarks ? <div className="small text-2 mt-sm">“{app.review_remarks}”</div> : null}
            {app.status === "approved" ? (
              <div className="small mt-sm"><Link to="/member/groups">Review and accept the group rules →</Link></div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ApplicationDetail({ id, onClose }) {
  const result = useApi(() => applicationService.get(id), [id]);
  return (
    <Modal open size="lg" title="Application details" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <AsyncBlock result={result}>
        {(a) => (
          <div className="grid grid-2">
            <div className="stack">
              <div className="row-sm row-wrap">
                <StatusBadge family="application" status={a.status} />
                <span className="chip">{APPLICATION_TYPES[a.application_type]}</span>
              </div>
              <dl className="dl">
                <div className="full"><dt>Group</dt><dd>{a.group_name}</dd></div>
                <div><dt>Organizer</dt><dd>{a.organizer_name}</dd></div>
                <div><dt>Application no.</dt><dd className="mono">APP-{String(a.id).padStart(5, "0")}</dd></div>
                <div><dt>Occupation</dt><dd>{a.occupation || "—"}</dd></div>
                <div><dt>Income range</dt><dd>{INCOME_RANGES[a.monthly_income_range] || "—"}</dd></div>
                {a.application_type === "savings" ? (
                  <>
                    <div><dt>Savings goal</dt><dd className="amount">{formatPeso(a.savings_goal_amount)}</dd></div>
                    <div><dt>Planned deposit</dt><dd className="amount">{formatPeso(a.planned_deposit_amount)} {FREQUENCIES[a.planned_deposit_frequency]?.toLowerCase()}</dd></div>
                    <div className="full"><dt>Purpose</dt><dd>{a.savings_purpose}</dd></div>
                  </>
                ) : null}
                <div className="full"><dt>Reason for joining</dt><dd>{a.reason_for_joining}</dd></div>
                <div className="full">
                  <dt>Valid ID</dt>
                  <dd className="row-sm row-wrap">
                    {idTypeLabel(a.identity_document)} <span className="mono">{maskId(a.identity_document?.id_number)}</span>
                    <StatusBadge family="verification" status={a.identity_document?.verification_status} />
                    {a.reused_verified_id ? <span className="chip">Reused verified ID</span> : null}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="card" style={{ background: "rgba(0,0,0,0.2)" }}>
              <h3 style={{ marginBottom: 14 }}>Status</h3>
              <ApplicationTimeline app={a} />
            </div>
          </div>
        )}
      </AsyncBlock>
    </Modal>
  );
}

/** Member's applications and their status: Pending, Successful (approved) or Unsuccessful (rejected). */
export default function ApplicationsPage() {
  const toast = useToast();
  const result = useApi(() => applicationService.mine(), []);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ application_type: "" });
  const [viewing, setViewing] = useState(null);
  const [withdrawing, setWithdrawing] = useState(null);

  const all = result.data || [];
  const count = (s) => all.filter((a) => a.status === s).length;
  const rows = applyFilters(all, filters)
    .filter((a) => (tab === "all" ? true : a.status === tab))
    .filter((a) => matchesSearch(a, search, ["group_name", "organizer_name"]));

  return (
    <>
      <PageHeader
        eyebrow="Paluwagan"
        title="Application status"
        description="Track your membership and savings applications. Applications are not payments: payment statuses are on the Payments page."
        actions={<Link className="btn btn-primary" to="/member/browse"><Icon name="plus" size={15} /> New application</Link>}
      />
      <div className="grid grid-3" style={{ marginBottom: 20 }}>
        <StatCard label="Pending" value={count("pending")} hint="Waiting for the organizer" icon="clock" tone="warning" />
        <StatCard label="Successful" value={count("approved")} hint="Approved applications" icon="check" tone="success" />
        <StatCard label="Unsuccessful" value={count("rejected")} hint="Rejected applications" icon="x" />
      </div>
      <section className="card">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: "all", label: "All", count: all.length },
            { key: "pending", label: "Pending", count: count("pending") },
            { key: "approved", label: "Successful", count: count("approved") },
            { key: "rejected", label: "Unsuccessful", count: count("rejected") },
          ]}
        />
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search group or organizer" />
          <FilterBar values={filters} onChange={setFilters} filters={[{ key: "application_type", label: "All types", options: [{ value: "paluwagan", label: "Paluwagan" }, { value: "savings", label: "Savings" }] }]} />
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data ? rows : null}
          onRowClick={(a) => setViewing(a.id)}
          initialSort={{ key: "submitted_at", dir: "desc" }}
          emptyTitle="No applications"
          emptyMessage="Browse groups to send your first application."
          columns={[
            { key: "group_name", header: "Group", sortable: true, render: (a) => <div><div className="cell-main">{a.group_name}</div><div className="cell-sub">{a.organizer_name}</div></div> },
            { key: "application_type", header: "Type", render: (a) => <span className="chip">{a.application_type === "paluwagan" ? "Paluwagan" : "Savings"}</span> },
            { key: "submitted_at", header: "Submitted", sortable: true, render: (a) => formatDateTime(a.submitted_at) },
            { key: "id_verification_status", header: "ID check", render: (a) => <StatusBadge family="verification" status={a.id_verification_status} /> },
            { key: "status", header: "Status", sortable: true, render: (a) => <StatusBadge family="application" status={a.status} /> },
            { key: "review_remarks", header: "Remarks", render: (a) => <span className="small">{a.review_remarks || "—"}</span> },
            {
              key: "actions", header: "", align: "right",
              render: (a) => (
                <div className="actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn btn-sm" onClick={() => setViewing(a.id)}><Icon name="eye" size={14} /> View</button>
                  {a.status === "pending" ? (
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setWithdrawing(a)}>Withdraw</button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </section>
      {viewing ? <ApplicationDetail id={viewing} onClose={() => setViewing(null)} /> : null}
      <ConfirmDialog
        open={Boolean(withdrawing)}
        title="Withdraw application?"
        message={withdrawing ? `Your ${withdrawing.application_type} application to "${withdrawing.group_name}" will be removed. You can apply again later while the group is accepting members.` : ""}
        confirmLabel="Withdraw application"
        tone="danger"
        onCancel={() => setWithdrawing(null)}
        onConfirm={async () => {
          await applicationService.withdraw(withdrawing.id);
          toast.success("Application withdrawn.");
          setWithdrawing(null);
        }}
      />
    </>
  );
}
