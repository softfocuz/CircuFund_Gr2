import { useEffect, useState } from "react";
import { identityDocumentService, profileService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { INCOME_RANGES, toOptions } from "../../constants/statuses";
import { formatDate } from "../../utils/dates";
import { isPhMobile, isZip, required, validate } from "../../utils/validators";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import Modal from "../../components/common/Modal";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import FileUpload from "../../components/common/FileUpload";
import { AsyncBlock } from "../../components/common/States";
import { Field, FormError, Input, Select } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import MemberDetails from "../../components/member/MemberDetails";
import AccountDetails from "../../components/member/AccountDetails";
import PersonalInfoFields, { PERSONAL_RULES, pickPersonal } from "../../components/member/PersonalInfoFields";
import IdDocumentFields, { EMPTY_ID, idTypeLabel, maskId, validateIdDocument } from "../../components/member/IdDocumentFields";

function PersonalForm({ data }) {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [personal, setPersonal] = useState(pickPersonal(data.user));
  const [profilePicture, setProfilePicture] = useState(data.user?.profile_picture_path || "");
  const [extra, setExtra] = useState({
    occupation: data.member_profile?.occupation || "",
    employer_or_business: data.member_profile?.employer_or_business || "",
    monthly_income_range: data.member_profile?.monthly_income_range || "",
    emergency_contact_name: data.member_profile?.emergency_contact_name || "",
    emergency_contact_phone: data.member_profile?.emergency_contact_phone || "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setPersonal(pickPersonal(data.user));
    setProfilePicture(data.user?.profile_picture_path || "");
  }, [data.user]);

  async function submit(e) {
    e.preventDefault();
    const found = validate(personal, PERSONAL_RULES(required, isPhMobile, isZip));
    if (extra.emergency_contact_phone && !isPhMobile(extra.emergency_contact_phone)) found.emergency_contact_phone = "Use a PH mobile number.";
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await profileService.update({
        ...personal,
        profile_picture_path: profilePicture || null,
        ...(data.member_profile ? extra : {}),
      });
      await refreshUser();
      toast.success("Profile saved.");
    } catch (err) {
      setErrors(err.details || {});
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const setX = (f) => (e) => setExtra({ ...extra, [f]: e.target.value });
  return (
    <form className="card stack" onSubmit={submit} noValidate>
      <h2>Personal information</h2>
      <Field label="Profile picture">
        <FileUpload
          accept="image/*"
          value={profilePicture}
          onChange={setProfilePicture}
        />
      </Field>
      <PersonalInfoFields values={personal} onChange={setPersonal} errors={errors} showAge />
      {data.member_profile ? (
        <>
          <div className="eyebrow mt-sm">Work and emergency contact</div>
          <div className="form-grid form-grid-3">
            <Field label="Occupation"><Input value={extra.occupation} onChange={setX("occupation")} /></Field>
            <Field label="Employer / business"><Input value={extra.employer_or_business} onChange={setX("employer_or_business")} /></Field>
            <Field label="Monthly income range">
              <Select options={toOptions(INCOME_RANGES)} placeholder="Select" value={extra.monthly_income_range} onChange={setX("monthly_income_range")} />
            </Field>
            <Field label="Emergency contact name"><Input value={extra.emergency_contact_name} onChange={setX("emergency_contact_name")} /></Field>
            <Field label="Emergency contact phone" error={errors.emergency_contact_phone}>
              <Input value={extra.emergency_contact_phone} onChange={setX("emergency_contact_phone")} invalid={errors.emergency_contact_phone} />
            </Field>
          </div>
        </>
      ) : null}
      <FormError message={error} />
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setPersonal(pickPersonal(data.user));
            setProfilePicture(data.user?.profile_picture_path || "");
          }}
        >
          Reset
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : null} Save changes</button>
      </div>
    </form>
  );
}

function IdDocuments() {
  const toast = useToast();
  const result = useApi(() => identityDocumentService.mine(), []);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY_ID);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const found = validateIdDocument(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      await identityDocumentService.create(values);
      toast.success("ID submitted for verification.");
      setOpen(false);
      setValues(EMPTY_ID);
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack">
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div className="card-title">
          <h2>Valid IDs</h2>
          <span className="small muted">ID numbers are masked. Images are visible only to you, the reviewing organizer and the System Administrator.</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}><Icon name="plus" size={14} /> Add ID</button>
      </div>
      <DataTable
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
        rows={result.data}
        emptyTitle="No IDs on file"
        emptyMessage="Your ID is added automatically when you submit an application."
        columns={[
          { key: "id_type", header: "ID type", render: (d) => <span className="cell-main">{idTypeLabel(d)}</span> },
          { key: "id_number", header: "Number", render: (d) => <span className="mono">{maskId(d.id_number)}</span> },
          { key: "expiry_date", header: "Expires", render: (d) => formatDate(d.expiry_date) },
          { key: "verification_status", header: "Verification", render: (d) => <StatusBadge family="verification" status={d.verification_status} /> },
          { key: "verification_remarks", header: "Remarks", render: (d) => <span className="small">{d.verification_remarks || "—"}</span> },
          { key: "created_at", header: "Submitted", sortable: true, render: (d) => formatDate(d.created_at) },
        ]}
      />
      <Modal
        open={open}
        size="lg"
        title="Add a valid ID"
        description="Your ID will be verified by an organizer or the System Administrator when it is used in an application."
        onClose={() => setOpen(false)}
        busy={busy}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} Submit ID</button>
          </>
        }
      >
        <IdDocumentFields values={values} onChange={setValues} errors={errors} />
        <FormError message={error} />
      </Modal>
    </section>
  );
}

/** Profile page for every role: overview, personal info, account settings and valid IDs. */
export default function ProfilePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("overview");
  const result = useApi(() => profileService.get(), [user.id]);
  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "personal", label: "Personal information" },
    { key: "account", label: "Account & security" },
    ...(user.role !== "admin" ? [{ key: "ids", label: "Valid IDs" }] : []),
  ];
  return (
    <>
      <PageHeader eyebrow="Account" title="My profile" description="Keep your personal information up to date. Organizers see it when you apply to their groups." />
      <Tabs tabs={tabs} active={tab} onChange={setTab} />
      <AsyncBlock result={result}>
        {(data) => (
          <>
            {tab === "overview" ? (
              <section className="card">
                <MemberDetails user={data.user} memberProfile={data.member_profile} />
                {data.admin_profile ? <p className="mt muted small">Position: {data.admin_profile.position}</p> : null}
                {data.organizer_profile && data.organizer_profile.application_status === "approved" ? (
                  <div className="notice notice-success mt">
                    <Icon name="shield" size={16} />
                    <span>Authorized organizer · display name <strong>{data.organizer_profile.display_name}</strong> · {data.organizer_profile.preferred_location}</span>
                  </div>
                ) : null}
              </section>
            ) : null}
            {tab === "personal" ? <PersonalForm data={data} /> : null}
            {tab === "account" ? <AccountDetails /> : null}
            {tab === "ids" ? <IdDocuments /> : null}
          </>
        )}
      </AsyncBlock>
    </>
  );
}