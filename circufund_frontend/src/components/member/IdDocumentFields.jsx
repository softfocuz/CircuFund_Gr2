import { Field, Input, Select } from "../common/FormFields";
import FileUpload from "../common/FileUpload";
import StatusBadge from "../common/StatusBadge";
import { ALL_ID_TYPES, MEMBER_ID_TYPES, toOptions } from "../../constants/statuses";
import { todayISO } from "../../utils/dates";

export const EMPTY_ID = {
  id_type: "", id_type_other: "", id_number: "", name_on_id: "", issue_date: "", expiry_date: "",
  front_image_path: "", back_image_path: "", selfie_image_path: "",
};

export function validateIdDocument(values, { requireSelfie = false } = {}) {
  const errors = {};
  if (!values.id_type) errors.id_type = "Select the type of ID.";
  if (values.id_type === "other" && !values.id_type_other.trim()) errors.id_type_other = "Specify the type of ID.";
  if (!values.id_number.trim()) errors.id_number = "ID number is required.";
  if (!values.name_on_id.trim()) errors.name_on_id = "Enter your name exactly as shown on the ID.";
  if (values.expiry_date && values.expiry_date < todayISO()) errors.expiry_date = "This ID has expired.";
  if (values.issue_date && values.issue_date > todayISO()) errors.issue_date = "Issue date cannot be in the future.";
  if (!values.front_image_path) errors.front_image_path = "Upload the front of your ID.";
  if (requireSelfie && !values.selfie_image_path) errors.selfie_image_path = "Upload a selfie holding your ID.";
  return errors;
}

/** "F. Valid Identification and Verification" section. */
export default function IdDocumentFields({ values, onChange, errors = {}, idTypes = MEMBER_ID_TYPES, showSelfie = true, requireSelfie = false }) {
  const set = (field) => (e) => onChange({ ...values, [field]: e.target.value });
  return (
    <div className="stack">
      <div className="form-grid">
        <Field label="Valid government-issued ID type" required error={errors.id_type}>
          <Select options={toOptions(idTypes)} placeholder="Select ID type" value={values.id_type} onChange={set("id_type")} invalid={errors.id_type} />
        </Field>
        {values.id_type === "other" ? (
          <Field label="Specify ID type" required error={errors.id_type_other}>
            <Input value={values.id_type_other} onChange={set("id_type_other")} invalid={errors.id_type_other} />
          </Field>
        ) : null}
        <Field label="ID number" required error={errors.id_number}>
          <Input value={values.id_number} onChange={set("id_number")} invalid={errors.id_number} autoComplete="off" />
        </Field>
        <Field label="Full name as shown on ID" required error={errors.name_on_id}>
          <Input value={values.name_on_id} onChange={set("name_on_id")} invalid={errors.name_on_id} />
        </Field>
        <Field label="Date of issue" hint="If applicable" error={errors.issue_date}>
          <Input type="date" value={values.issue_date} onChange={set("issue_date")} invalid={errors.issue_date} />
        </Field>
        <Field label="Expiration date" hint="If applicable" error={errors.expiry_date}>
          <Input type="date" value={values.expiry_date} onChange={set("expiry_date")} invalid={errors.expiry_date} />
        </Field>
      </div>
      <div className="form-grid">
        <Field label="Front side of valid ID" required error={errors.front_image_path}>
          <FileUpload value={values.front_image_path} onChange={(v) => onChange({ ...values, front_image_path: v })} accept="image/*" invalid={errors.front_image_path} />
        </Field>
        <Field label="Back side of valid ID" hint="If applicable">
          <FileUpload value={values.back_image_path} onChange={(v) => onChange({ ...values, back_image_path: v })} accept="image/*" />
        </Field>
        {showSelfie ? (
          <Field label="Selfie holding your valid ID" required={requireSelfie} hint={requireSelfie ? undefined : "If required by the organizer"} error={errors.selfie_image_path}>
            <FileUpload value={values.selfie_image_path} onChange={(v) => onChange({ ...values, selfie_image_path: v })} accept="image/*" invalid={errors.selfie_image_path} />
          </Field>
        ) : null}
        <Field label="Verification status">
          <div className="row-sm" style={{ height: 40 }}>
            <StatusBadge family="verification" status="pending" />
            <span className="small muted">Set by the reviewer after checking your ID.</span>
          </div>
        </Field>
      </div>
    </div>
  );
}

/** Mask an ID number for display: only the last 4 characters stay visible. */
export function maskId(number = "") {
  const clean = String(number);
  return clean.length <= 4 ? clean : `${"•".repeat(Math.min(clean.length - 4, 8))}${clean.slice(-4)}`;
}

export function idTypeLabel(doc) {
  if (!doc) return "—";
  return doc.id_type === "other" ? doc.id_type_other || "Other ID" : ALL_ID_TYPES[doc.id_type] || doc.id_type;
}
