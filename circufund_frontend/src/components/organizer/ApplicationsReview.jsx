
import { useEffect, useState } from "react";
import { applicationService, identityDocumentService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { APPLICATION_STATUS, APPLICATION_TYPES, FREQUENCIES, INCOME_RANGES, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate, formatDateTime } from "../../utils/dates";
import DataTable from "../common/DataTable";
import StatusBadge from "../common/StatusBadge";
import Modal from "../common/Modal";
import ConfirmDialog from "../common/ConfirmDialog";
import Tabs from "../common/Tabs";
import SearchEngine, { matchesSearch } from "../common/SearchEngine";
import FilterBar, { applyFilters } from "../common/Filter";
import { AsyncBlock } from "../common/States";
import { Field, FormError, Textarea } from "../common/FormFields";
import { Icon } from "../common/Icons";
import MemberDetails from "../member/MemberDetails";
import { idTypeLabel } from "../member/IdDocumentFields";

/** Displays the uploaded document image. */
function DocumentImage({ path, label }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let active = true;

    identityDocumentService.preview(path)
      .then((result) => {
        if (active) {
          setSrc(`data:${result.mime_type};base64,${result.data}`);
        }
      })
      .catch((err) => {
        console.error("Image preview failed:", err);
      });

    return () => {
      active = false;
    };
  }, [path]);

  return src ? (
    <img
      src={src}
      alt={label}
      style={{
        width: "100%",
        height: 160,
        objectFit: "contain",
        borderRadius: 8,
      }}
    />
  ) : (
    <span className="tiny muted">Loading image...</span>
  );
}

/** ID document panel with the organizer-only verification controls. */
export function IdVerificationPanel({ doc, canVerify }) {
  const toast = useToast();
  const [remarks, setRemarks] = useState(doc?.verification_remarks || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!doc) return <p className="muted">No ID attached.</p>;

  async function verify(status) {
    if (status === "rejected" && !remarks.trim()) {
      setError("Write remarks explaining why the ID is rejected.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await identityDocumentService.verify(doc.id, status, remarks.trim() || null);
      toast.success(status === "verified" ? "ID marked as verified." : "ID marked as rejected.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const images = [["Front", doc.front_image_path], ["Back", doc.back_image_path], ["Selfie with ID", doc.selfie_image_path]].filter(([, p]) => p);

  return (
    <div className="stack">
      <div className="row between row-wrap">
        <h3>Valid identification</h3>
        <StatusBadge family="verification" status={doc.verification_status} />
      </div>
      <dl className="dl">
        <div><dt>ID type</dt><dd>{idTypeLabel(doc)}</dd></div>
        <div><dt>ID number</dt><dd className="mono">{doc.id_number}</dd></div>
        <div><dt>Name on ID</dt><dd>{doc.name_on_id}</dd></div>
        <div><dt>Issued / expires</dt><dd>{formatDate(doc.issue_date)} / {formatDate(doc.expiry_date)}</dd></div>
        {doc.verified_by_name ? <div className="full"><dt>Last checked</dt><dd>{formatDateTime(doc.verified_at)} by {doc.verified_by_name}</dd></div> : null}
      </dl>
      <div className="grid grid-3">
        {images.map(([label, path]) => (
          <div key={label} className="id-preview" title={path}>
            <DocumentImage path={path} label={label} />
            <span className="strong">{label}</span>
          </div>
        ))}
      </div>
      <p className="tiny muted">Protected file. In the real system the image streams from a restricted endpoint only reviewers can open.</p>
      {canVerify ? (
        <>
          <Field label="Verification remarks (organizer only)">
            <Textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Name and photo match the applicant" />
          </Field>
          <FormError message={error} />
          <div className="row">
            <button type="button" className="btn btn-success btn-sm" disabled={busy || doc.verification_status === "verified"} onClick={() => verify("verified")}><Icon name="check" size={14} /> Mark ID verified</button>
            <button type="button" className="btn btn-danger btn-sm" disabled={busy || doc.verification_status === "rejected"} onClick={() => verify("rejected")}><Icon name="x" size={14} /> Reject ID</button>
          </div>
        </>
      ) : doc.verification_remarks ? (
        <p className="small text-2">Remarks: {doc.verification_remarks}</p>
      ) : null}
    </div>
  );
}

function ReviewModal({ id, group, readOnly, onClose }) {
  const toast = useToast();
  const result = useApi(() => applicationService.get(id), [id]);
  const [deciding, setDeciding] = useState(null);
  const a = result.data;
  const pending = a && a.status === "pending";
  const idVerified = a && a.identity_document?.verification_status === "verified";
  const full = a && a.application_type === "paluwagan" && group.open_slots === 0;

  return (
    <>
      <Modal
        open={!deciding}
        size="xl"
        title={a ? `${a.applicant_name} · ${APPLICATION_TYPES[a.application_type]}` : "Application"}
        description={a ? `Submitted ${formatDateTime(a.submitted_at)} · APP-${String(a.id).padStart(5, "0")}` : undefined}
        onClose={onClose}
        footer={
          pending && !readOnly ? (
            <>
              {!idVerified ? <span className="small muted grow">Verify the applicant's ID before approving.</span> : full ? <span className="small muted grow">The group is full.</span> : null}
              <button type="button" className="btn btn-danger" onClick={() => setDeciding("rejected")}>Reject</button>
              <button type="button" className="btn btn-success" disabled={!idVerified || full} onClick={() => setDeciding("approved")}><Icon name="check" size={15} /> Approve</button>
            </>
          ) : (
            <button type="button" className="btn" onClick={onClose}>Close</button>
          )
        }
      >
        <AsyncBlock result={result}>
          {(app) => (
            <div className="grid grid-2">
              <div className="stack">
                <MemberDetails user={app.applicant} memberProfile={app.member_profile} />
                <hr style={{ margin: 0 }} />
                <h3>Application answers</h3>
                <dl className="dl">
                  <div><dt>Status</dt><dd><StatusBadge family="application" status={app.status} /></dd></div>
                  <div><dt>Occupation</dt><dd>{app.occupation || "—"}</dd></div>
                  <div><dt>Source of income</dt><dd>{app.income_source || "—"}</dd></div>
                  <div><dt>Monthly income</dt><dd>{INCOME_RANGES[app.monthly_income_range] || "—"}</dd></div>
                  {app.application_type === "paluwagan" ? <div><dt>Preferred payout turn</dt><dd>{app.preferred_payout_slot}</dd></div> : null}
                  {app.application_type === "savings" ? (
                    <>
                      <div><dt>Savings goal</dt><dd className="amount">{formatPeso(app.savings_goal_amount)}</dd></div>
                      <div><dt>Planned deposit</dt><dd className="amount">{formatPeso(app.planned_deposit_amount)} {FREQUENCIES[app.planned_deposit_frequency]?.toLowerCase()}</dd></div>
                      <div><dt>Purpose</dt><dd>{app.savings_purpose}</dd></div>
                    </>
                  ) : null}
                  <div><dt>Referral</dt><dd>{app.referral_source || "—"}</dd></div>
                  <div className="full"><dt>Reason for joining</dt><dd>{app.reason_for_joining}</dd></div>
                  {app.review_remarks ? <div className="full"><dt>Review remarks</dt><dd>{app.review_remarks}</dd></div> : null}
                </dl>
              </div>
              <div className="card" style={{ background: "rgba(0,0,0,0.2)" }}>
                {app.reused_verified_id ? <div className="notice notice-success" style={{ marginBottom: 14 }}><Icon name="shield" size={16} /><span>The applicant reused an ID that was already verified.</span></div> : null}
                <IdVerificationPanel doc={app.identity_document} canVerify={!readOnly && pending} />
              </div>
            </div>
          )}
        </AsyncBlock>
      </Modal>
      <ConfirmDialog
        open={Boolean(deciding)}
        title={deciding === "approved" ? "Approve this application?" : "Reject this application?"}
        message={
          deciding === "approved"
            ? `${a?.applicant_name} will be added to "${group.name}" and asked to review and accept the group rules.`
            : `${a?.applicant_name} will be told the application was unsuccessful, with your remarks.`
        }
        confirmLabel={deciding === "approved" ? "Approve" : "Reject application"}
        tone={deciding === "approved" ? "success" : "danger"}
        reasonLabel={deciding === "rejected" ? "Remarks for the applicant" : "Remarks (optional)"}
        reasonRequired={deciding === "rejected"}
        onCancel={() => setDeciding(null)}
        onConfirm={async (remarks) => {
          await applicationService.review(id, deciding, remarks || null);
          toast.success(deciding === "approved" ? "Application approved." : "Application rejected.");
          setDeciding(null);
          onClose();
        }}
      />
    </>
  );
}

/** Organizer review of membership and savings applications for one group. */
export default function ApplicationsReview({ group, readOnly = false }) {
  const result = useApi(() => applicationService.list({ group_id: group.id }), [group.id]);
  const [tab, setTab] = useState("pending");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ application_type: "" });
  const [reviewing, setReviewing] = useState(null);
  const all = result.data || [];
  const rows = applyFilters(all, filters)
    .filter((a) => (tab === "all" ? true : a.status === tab))
    .filter((a) => matchesSearch(a, search, ["applicant_name"]));
  const count = (s) => all.filter((a) => a.status === s).length;

  return (
    <section className="card">
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "pending", label: "Pending", count: count("pending") },
          { key: "approved", label: "Approved", count: count("approved") },
          { key: "rejected", label: "Rejected", count: count("rejected") },
          { key: "all", label: "All", count: all.length },
        ]}
      />
      <div className="toolbar">
        <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search applicant" />
        <FilterBar values={filters} onChange={setFilters} filters={[{ key: "application_type", label: "All types", options: toOptions(APPLICATION_TYPES) }]} />
      </div>
      <DataTable
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
        rows={result.data ? rows : null}
        onRowClick={(a) => setReviewing(a.id)}
        initialSort={{ key: "submitted_at", dir: "desc" }}
        emptyIcon="file"
        emptyTitle={tab === "pending" ? "No pending applications" : "No applications"}
        columns={[
          { key: "applicant_name", header: "Applicant", sortable: true, render: (a) => <span className="cell-main">{a.applicant_name}</span> },
          { key: "application_type", header: "Type", render: (a) => <span className="chip">{a.application_type === "paluwagan" ? "Paluwagan" : "Savings"}</span> },
          { key: "submitted_at", header: "Submitted", sortable: true, render: (a) => formatDateTime(a.submitted_at) },
          { key: "id_verification_status", header: "ID", render: (a) => <StatusBadge family="verification" status={a.id_verification_status} /> },
          { key: "status", header: "Status", sortable: true, render: (a) => <StatusBadge family="application" status={a.status} label={APPLICATION_STATUS[a.status].label === "Successful" ? "Approved" : a.status === "rejected" ? "Rejected" : undefined} /> },
          { key: "action", header: "", align: "right", render: (a) => <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setReviewing(a.id); }}>{a.status === "pending" && !readOnly ? "Review" : "View"}</button> },
        ]}
      />
      {reviewing ? <ReviewModal id={reviewing} group={group} readOnly={readOnly} onClose={() => setReviewing(null)} /> : null}
    </section>
  );
}
