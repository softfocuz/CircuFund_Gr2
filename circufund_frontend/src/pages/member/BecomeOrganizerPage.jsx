import { useState } from "react";
import { organizerApplicationService, profileService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { EXPERIENCE_DURATIONS, ORGANIZER_ID_TYPES, toOptions } from "../../constants/statuses";
import { formatDateTime } from "../../utils/dates";
import { isPhMobile, isZip, required, validate } from "../../utils/validators";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import FileUpload from "../../components/common/FileUpload";
import { AsyncBlock } from "../../components/common/States";
import { Checkbox, Field, FormError, Input, Select, Textarea, YesNo } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import PersonalInfoFields, { PERSONAL_RULES, pickPersonal } from "../../components/member/PersonalInfoFields";
import IdDocumentFields, { EMPTY_ID, idTypeLabel, maskId, validateIdDocument } from "../../components/member/IdDocumentFields";

const EMPTY_ANSWERS = {
  display_name: "", preferred_location: "", expected_members: "",
  has_experience: null, experience_duration: "", groups_managed_count: "", members_handled_count: "",
  had_payment_problems: null, payment_problems_explanation: "", management_experience: "",
  motivation: "", ensure_payment_plan: "", late_payment_plan: "", transparency_plan: "", dispute_plan: "",
  willing_to_keep_records: null, agrees_to_policies: null, proof_of_address_path: "", additional_documents_path: "",
};

function StatusCard({ application, onReapply }) {
  const s = application.application_status;
  return (
    <section className="card stack">
      <div className="row between row-wrap">
        <div className="stack-sm" style={{ gap: 4 }}>
          <span className="eyebrow">Organizer application</span>
          <h2>{application.display_name}</h2>
          <span className="small muted">Submitted {formatDateTime(application.submitted_at)}</span>
        </div>
        <StatusBadge family="organizer_application" status={s} />
      </div>
      {s === "pending" ? (
        <div className="notice notice-warning"><Icon name="clock" size={16} /><span>The System Administrator is reviewing your application and valid ID. You will get a notification once it is decided.</span></div>
      ) : null}
      {s === "approved" ? (
        <div className="notice notice-success"><Icon name="check" size={16} /><span>You are an authorized organizer. Sign out and sign in again to open the organizer dashboard.</span></div>
      ) : null}
      {s === "rejected" ? (
        <>
          <div className="notice notice-danger"><Icon name="alert" size={16} /><span><strong>Administrator remarks:</strong> {application.review_remarks}</span></div>
          <div className="form-actions"><button type="button" className="btn btn-primary" onClick={onReapply}>Update and resubmit</button></div>
        </>
      ) : null}
      <dl className="dl dl-3">
        <div><dt>Preferred location</dt><dd>{application.preferred_location}</dd></div>
        <div><dt>Expected members</dt><dd>{application.expected_members}</dd></div>
        <div><dt>Valid ID</dt><dd>{idTypeLabel(application.identity_document)} {maskId(application.identity_document?.id_number)}</dd></div>
        <div><dt>ID verification</dt><dd><StatusBadge family="verification" status={application.identity_document?.verification_status} /></dd></div>
        <div><dt>Reviewed</dt><dd>{application.reviewed_at ? `${formatDateTime(application.reviewed_at)} by ${application.reviewed_by_name}` : "Not yet"}</dd></div>
      </dl>
    </section>
  );
}

function YesNoField({ label, value, onChange, error, required: req = true }) {
  return (
    <Field label={label} required={req} error={error}>
      <YesNo value={value} onChange={onChange} name={label} />
    </Field>
  );
}

function Form({ profile, previous, onDone }) {
  const toast = useToast();
  const [personal, setPersonal] = useState(pickPersonal(profile.user));
  const [idValues, setIdValues] = useState({ ...EMPTY_ID, name_on_id: profile.user.full_name.toUpperCase() });
  const [answers, setAnswers] = useState(() => {
    if (!previous) return { ...EMPTY_ANSWERS, preferred_location: profile.user.city || "" };
    const out = { ...EMPTY_ANSWERS };
    Object.keys(out).forEach((k) => {
      if (previous[k] !== null && previous[k] !== undefined) out[k] = typeof previous[k] === "number" ? String(previous[k]) : previous[k];
    });
    return out;
  });
  const [certify, setCertify] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (f) => (e) => setAnswers({ ...answers, [f]: e.target.value });
  const setVal = (f) => (v) => setAnswers({ ...answers, [f]: v });

  async function submit(e) {
    e.preventDefault();
    const found = { ...validate(personal, PERSONAL_RULES(required, isPhMobile, isZip)), ...validateIdDocument(idValues) };
    const a = answers;
    if (!a.display_name.trim()) found.display_name = "Enter a display name.";
    if (!a.preferred_location.trim()) found.preferred_location = "Where will your group be based?";
    const expected = Number(a.expected_members);
    if (!Number.isInteger(expected) || expected < 2 || expected > 50) found.expected_members = "Between 2 and 50 members.";
    if (a.has_experience === null) found.has_experience = "Please answer.";
    if (a.has_experience && !a.experience_duration) found.experience_duration = "Select how long.";
    if (a.had_payment_problems === null) found.had_payment_problems = "Please answer.";
    if (a.had_payment_problems && !a.payment_problems_explanation.trim()) found.payment_problems_explanation = "Explain how you handled it.";
    ["management_experience", "motivation", "ensure_payment_plan", "late_payment_plan", "transparency_plan", "dispute_plan"].forEach((f) => {
      if (a[f].trim().length < 10) found[f] = "Please answer in at least 10 characters.";
    });
    if (a.willing_to_keep_records !== true) found.willing_to_keep_records = "Organizers must keep accurate records.";
    if (a.agrees_to_policies !== true) found.agrees_to_policies = "Organizers must follow CircuFund's policies.";
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError("Please complete the highlighted fields.");
      return;
    }
    if (!certify) {
      setFormError("Please certify that your information is true and correct.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await organizerApplicationService.submit({
        ...personal,
        ...a,
        expected_members: expected,
        groups_managed_count: Number(a.groups_managed_count) || 0,
        members_handled_count: Number(a.members_handled_count) || 0,
        identity_document: idValues,
      });
      toast.success("Organizer application submitted to the System Administrator.");
      onDone();
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="stack-lg" onSubmit={submit} noValidate>
      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART I</span><h3>Personal information</h3></div>
        <Field label="Complete legal name"><Input value={[personal.first_name, personal.middle_name, personal.last_name].filter(Boolean).join(" ")} disabled /></Field>
        <PersonalInfoFields values={personal} onChange={setPersonal} errors={errors} showAge />
        <Field label="Email address"><Input value={profile.user.email} disabled /></Field>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART II</span><h3>Valid identification</h3></div>
        <IdDocumentFields values={idValues} onChange={setIdValues} errors={errors} idTypes={ORGANIZER_ID_TYPES} showSelfie={false} />
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART III</span><h3>Experience</h3></div>
        <div className="form-grid">
          <YesNoField label="Have you previously organized or managed a paluwagan group?" value={answers.has_experience} onChange={setVal("has_experience")} error={errors.has_experience} />
          {answers.has_experience ? (
            <Field label="How long have you been organizing paluwagan?" required error={errors.experience_duration}>
              <Select options={toOptions(EXPERIENCE_DURATIONS)} placeholder="Select" value={answers.experience_duration} onChange={set("experience_duration")} invalid={errors.experience_duration} />
            </Field>
          ) : <div />}
          <Field label="How many paluwagan groups have you managed?">
            <Input type="number" min="0" value={answers.groups_managed_count} onChange={set("groups_managed_count")} />
          </Field>
          <Field label="About how many members have you handled?">
            <Input type="number" min="0" value={answers.members_handled_count} onChange={set("members_handled_count")} />
          </Field>
          <YesNoField label="Have you encountered payment-related problems with previous members?" value={answers.had_payment_problems} onChange={setVal("had_payment_problems")} error={errors.had_payment_problems} />
          {answers.had_payment_problems ? (
            <Field label="Briefly explain how you handled the situation" required error={errors.payment_problems_explanation}>
              <Textarea rows={2} value={answers.payment_problems_explanation} onChange={set("payment_problems_explanation")} invalid={errors.payment_problems_explanation} />
            </Field>
          ) : <div />}
          <Field label="Your experience in managing contributions, savings, collections and payouts" required className="full" error={errors.management_experience}>
            <Textarea rows={3} value={answers.management_experience} onChange={set("management_experience")} invalid={errors.management_experience} />
          </Field>
        </div>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART IV</span><h3>Organizer information</h3></div>
        <div className="form-grid form-grid-3">
          <Field label="Preferred organizer / display name" required error={errors.display_name}>
            <Input value={answers.display_name} onChange={set("display_name")} placeholder="e.g. Ate Liza Paluwagan" invalid={errors.display_name} />
          </Field>
          <Field label="Preferred group location" required error={errors.preferred_location}>
            <Input value={answers.preferred_location} onChange={set("preferred_location")} invalid={errors.preferred_location} />
          </Field>
          <Field label="Expected number of members" required error={errors.expected_members}>
            <Input type="number" min="2" max="50" value={answers.expected_members} onChange={set("expected_members")} invalid={errors.expected_members} />
          </Field>
        </div>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART V</span><h3>Organizer capability and responsibilities</h3></div>
        <div className="form-grid">
          {[
            ["motivation", "Why do you want to become a paluwagan organizer on CircuFund?"],
            ["ensure_payment_plan", "How will you ensure that members consistently pay their contributions?"],
            ["late_payment_plan", "How will you handle members who pay late or fail to contribute?"],
            ["transparency_plan", "How will you ensure transparency in recording contributions and payouts?"],
            ["dispute_plan", "How will you handle disagreements or complaints between members?"],
          ].map(([f, label]) => (
            <Field key={f} label={label} required className={f === "motivation" ? "full" : ""} error={errors[f]}>
              <Textarea rows={3} value={answers[f]} onChange={set(f)} invalid={errors[f]} />
            </Field>
          ))}
          <YesNoField label="Are you willing to maintain accurate financial records and provide updates to members?" value={answers.willing_to_keep_records} onChange={setVal("willing_to_keep_records")} error={errors.willing_to_keep_records} />
          <YesNoField label="Are you willing to follow CircuFund's platform policies and organizer guidelines?" value={answers.agrees_to_policies} onChange={setVal("agrees_to_policies")} error={errors.agrees_to_policies} />
        </div>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">PART VI</span><h3>Supporting documents</h3></div>
        <div className="form-grid">
          <Field label="Valid government-issued ID">
            <div className="row-sm" style={{ height: 40 }}>
              {idValues.front_image_path ? <span className="badge badge-success">Attached in Part II</span> : <span className="badge badge-warning">Upload in Part II</span>}
            </div>
          </Field>
          <Field label="Proof of residential address" hint="If required: barangay certificate, utility bill or lease">
            <FileUpload value={answers.proof_of_address_path} onChange={setVal("proof_of_address_path")} />
          </Field>
          <Field label="Additional supporting documents" hint="Optional">
            <FileUpload value={answers.additional_documents_path} onChange={setVal("additional_documents_path")} />
          </Field>
        </div>
      </section>

      <section className="card stack">
        <Checkbox checked={certify} onChange={setCertify} label="I certify that the information I provided is true and correct, and I understand that false information is grounds for rejection or removal as an organizer." />
        <FormError message={formError} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
            {busy ? <span className="spinner" /> : <Icon name="send" size={16} />} Submit organizer application
          </button>
        </div>
      </section>
    </form>
  );
}

/** CircuFund Organizer Registration and Application Form (Parts I–VI) plus its status. */
export default function BecomeOrganizerPage() {
  const { refreshUser } = useAuth();
  const result = useApi(() => Promise.all([profileService.get(), organizerApplicationService.mine()]).then(([profile, application]) => ({ profile, application })), []);
  const [editing, setEditing] = useState(false);
  return (
    <>
      <PageHeader
        eyebrow="CircuFund"
        title="Organizer registration and application"
        description="Collects your personal information, background and experience so the System Administrator can authorize you to run paluwagan groups."
      />
      <AsyncBlock result={result}>
        {({ profile, application }) =>
          application && !editing ? (
            <StatusCard application={application} onReapply={() => setEditing(true)} />
          ) : (
            <Form
              profile={profile}
              previous={application}
              onDone={async () => {
                setEditing(false);
                await refreshUser();
                result.reload();
              }}
            />
          )
        }
      </AsyncBlock>
    </>
  );
}
