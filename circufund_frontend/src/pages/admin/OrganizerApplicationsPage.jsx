import { useState } from "react";
import { organizerApplicationService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { EXPERIENCE_DURATIONS } from "../../constants/statuses";
import { formatDateTime } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import SearchEngine from "../../components/common/SearchEngine";
import { AsyncBlock } from "../../components/common/States";
import { Icon } from "../../components/common/Icons";
import MemberDetails from "../../components/member/MemberDetails";
import { IdVerificationPanel } from "../../components/organizer/ApplicationsReview";

const yesNo = (v) => (v === true ? "Yes" : v === false ? "No" : "—");

function Part({ title, children }) {
  return (
    <section className="stack-sm">
      <span className="eyebrow">{title}</span>
      {children}
    </section>
  );
}

function ReviewModal({ id, onClose }) {
  const toast = useToast();
  const result = useApi(() => organizerApplicationService.get(id), [id]);
  const [deciding, setDeciding] = useState(null);
  const a = result.data;
  const pending = a && a.application_status === "pending";
  const idVerified = a && a.identity_document?.verification_status === "verified";

  return (
    <>
      <Modal
        open={!deciding}
        size="xl"
        title={a ? `${a.applicant_name} · organizer application` : "Organizer application"}
        description={a ? `Submitted ${formatDateTime(a.submitted_at)} · display name "${a.display_name}"` : undefined}
        onClose={onClose}
        footer={
          pending ? (
            <>
              {!idVerified ? <span className="small muted grow">Verify the applicant's ID before approving.</span> : null}
              <button type="button" className="btn btn-danger" onClick={() => setDeciding("rejected")}>Reject</button>
              <button type="button" className="btn btn-success" disabled={!idVerified} onClick={() => setDeciding("approved")}><Icon name="check" size={15} /> Approve as organizer</button>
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
                <div className="row between"><span className="eyebrow">Status</span><StatusBadge family="organizer_application" status={app.application_status} /></div>
                {app.review_remarks ? <div className="notice"><Icon name="info" size={16} /><span>{app.review_remarks}{app.reviewed_by_name ? ` — ${app.reviewed_by_name}, ${formatDateTime(app.reviewed_at)}` : ""}</span></div> : null}
                <Part title="Part I · Personal information"><MemberDetails user={app.applicant} /></Part>
                <Part title="Part III · Experience">
                  <dl className="dl">
                    <div><dt>Organized a paluwagan before</dt><dd>{yesNo(app.has_experience)}</dd></div>
                    <div><dt>For how long</dt><dd>{EXPERIENCE_DURATIONS[app.experience_duration] || "—"}</dd></div>
                    <div><dt>Groups managed</dt><dd>{app.groups_managed_count ?? "—"}</dd></div>
                    <div><dt>Members handled</dt><dd>{app.members_handled_count ?? "—"}</dd></div>
                    <div><dt>Had payment problems</dt><dd>{yesNo(app.had_payment_problems)}</dd></div>
                    {app.payment_problems_explanation ? <div className="full"><dt>How it was handled</dt><dd>{app.payment_problems_explanation}</dd></div> : null}
                    <div className="full"><dt>Managing contributions, savings and payouts</dt><dd>{app.management_experience}</dd></div>
                  </dl>
                </Part>
                <Part title="Part IV · Organizer information">
                  <dl className="dl dl-3">
                    <div><dt>Display name</dt><dd>{app.display_name}</dd></div>
                    <div><dt>Preferred location</dt><dd>{app.preferred_location}</dd></div>
                    <div><dt>Expected members</dt><dd>{app.expected_members}</dd></div>
                  </dl>
                </Part>
                <Part title="Part V · Capability and responsibilities">
                  <dl className="dl">
                    <div className="full"><dt>Why become an organizer</dt><dd>{app.motivation}</dd></div>
                    <div className="full"><dt>Ensuring members pay</dt><dd>{app.ensure_payment_plan}</dd></div>
                    <div className="full"><dt>Handling late or missed payments</dt><dd>{app.late_payment_plan}</dd></div>
                    <div className="full"><dt>Transparency</dt><dd>{app.transparency_plan}</dd></div>
                    <div className="full"><dt>Disputes</dt><dd>{app.dispute_plan}</dd></div>
                    <div><dt>Will keep accurate records</dt><dd>{yesNo(app.willing_to_keep_records)}</dd></div>
                    <div><dt>Will follow policies</dt><dd>{yesNo(app.agrees_to_policies)}</dd></div>
                  </dl>
                </Part>
              </div>
              <div className="stack">
                <div className="card" style={{ background: "rgba(0,0,0,0.2)" }}>
                  <span className="eyebrow">Part II · Valid identification</span>
                  <IdVerificationPanel doc={app.identity_document} canVerify={pending} />
                </div>
                <Part title="Part VI · Supporting documents">
                  <dl className="dl">
                    <div className="full"><dt>Proof of address</dt><dd className="mono small">{app.proof_of_address_path || "Not provided"}</dd></div>
                    <div className="full"><dt>Additional documents</dt><dd className="mono small">{app.additional_documents_path || "Not provided"}</dd></div>
                  </dl>
                </Part>
              </div>
            </div>
          )}
        </AsyncBlock>
      </Modal>
      <ConfirmDialog
        open={Boolean(deciding)}
        title={deciding === "approved" ? "Approve this organizer?" : "Reject this application?"}
        message={
          deciding === "approved"
            ? `${a?.applicant_name} becomes an authorized organizer and can create paluwagan groups.`
            : `${a?.applicant_name} is told the application was not approved, with your remarks. They can update and resubmit.`
        }
        confirmLabel={deciding === "approved" ? "Approve" : "Reject"}
        tone={deciding === "approved" ? "success" : "danger"}
        reasonLabel={deciding === "rejected" ? "Remarks for the applicant" : "Remarks (optional)"}
        reasonRequired={deciding === "rejected"}
        onCancel={() => setDeciding(null)}
        onConfirm={async (remarks) => {
          await organizerApplicationService.review(id, deciding, remarks || null);
          toast.success(deciding === "approved" ? "Organizer approved." : "Application rejected.");
          setDeciding(null);
          onClose();
        }}
      />
    </>
  );
}

/** System Administrator review of Organizer Registration and Application Forms. */
export default function OrganizerApplicationsPage() {
  const [tab, setTab] = useState("pending");
  const [search, setSearch] = useState("");
  const result = useApi(() => organizerApplicationService.list({ search }), [search]);
  const [reviewing, setReviewing] = useState(null);
  const all = result.data || [];
  const rows = tab === "all" ? all : all.filter((a) => a.application_status === tab);
  const count = (s) => all.filter((a) => a.application_status === s).length;

  return (
    <>
      <PageHeader eyebrow="Administration" title="Organizer applications" description="Verify each applicant's ID and background before authorizing them to run paluwagan groups." />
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
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search applicant, display name or location" />
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data ? rows : null}
          onRowClick={(a) => setReviewing(a.id)}
          initialSort={{ key: "submitted_at", dir: "desc" }}
          emptyIcon="shield"
          emptyTitle={tab === "pending" ? "No applications waiting" : "No applications"}
          columns={[
            { key: "applicant_name", header: "Applicant", sortable: true, render: (a) => <div><div className="cell-main">{a.applicant_name}</div><div className="cell-sub">{a.applicant.email}</div></div> },
            { key: "display_name", header: "Display name", sortable: true },
            { key: "preferred_location", header: "Location", sortable: true },
            { key: "has_experience", header: "Experience", render: (a) => (a.has_experience ? EXPERIENCE_DURATIONS[a.experience_duration] || "Yes" : "None") },
            { key: "submitted_at", header: "Submitted", sortable: true, render: (a) => formatDateTime(a.submitted_at) },
            { key: "id", header: "ID", render: (a) => <StatusBadge family="verification" status={a.identity_document?.verification_status} /> },
            { key: "application_status", header: "Status", sortable: true, render: (a) => <StatusBadge family="organizer_application" status={a.application_status} /> },
          ]}
        />
      </section>
      {reviewing ? <ReviewModal id={reviewing} onClose={() => setReviewing(null)} /> : null}
    </>
  );
}
