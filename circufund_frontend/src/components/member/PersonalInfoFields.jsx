import { Field, Input, Select } from "../common/FormFields";
import { CIVIL_STATUS_OPTIONS, SEX_OPTIONS, toOptions } from "../../constants/statuses";
import { ageFrom } from "../../utils/dates";

export const PROVINCES = [
  "Metro Manila", "Cebu", "Davao del Sur", "Bulacan", "Cavite", "Laguna", "Rizal", "Pampanga", "Batangas",
  "Iloilo", "Negros Occidental", "Pangasinan", "Misamis Oriental", "Albay", "Leyte", "Benguet", "Other",
];

export const EMPTY_PERSONAL = {
  first_name: "", middle_name: "", last_name: "", birth_date: "", sex: "", civil_status: "", nationality: "Filipino",
  phone: "", house_no: "", street: "", barangay: "", city: "", province: "", zip_code: "",
};

export function pickPersonal(user) {
  const out = {};
  Object.keys(EMPTY_PERSONAL).forEach((k) => {
    out[k] = user && user[k] !== null && user[k] !== undefined ? user[k] : EMPTY_PERSONAL[k];
  });
  return out;
}

/** Personal information + complete residential address (used by registration, profile and organizer form). */
export default function PersonalInfoFields({ values, onChange, errors = {}, showAge = false, disabled = false }) {
  const set = (field) => (e) => onChange({ ...values, [field]: e.target.value });
  const err = (f) => errors[f];
  return (
    <>
      <div className="form-grid form-grid-3">
        <Field label="First name" required error={err("first_name")}>
          <Input value={values.first_name} onChange={set("first_name")} invalid={err("first_name")} disabled={disabled} />
        </Field>
        <Field label="Middle name" error={err("middle_name")}>
          <Input value={values.middle_name} onChange={set("middle_name")} disabled={disabled} />
        </Field>
        <Field label="Last name" required error={err("last_name")}>
          <Input value={values.last_name} onChange={set("last_name")} invalid={err("last_name")} disabled={disabled} />
        </Field>
        <Field label="Date of birth" required error={err("birth_date")} hint={showAge && values.birth_date ? `Age: ${ageFrom(values.birth_date)}` : undefined}>
          <Input type="date" value={values.birth_date} onChange={set("birth_date")} invalid={err("birth_date")} disabled={disabled} />
        </Field>
        <Field label="Sex" required error={err("sex")}>
          <Select options={toOptions(SEX_OPTIONS)} placeholder="Select" value={values.sex} onChange={set("sex")} invalid={err("sex")} disabled={disabled} />
        </Field>
        <Field label="Civil status" error={err("civil_status")}>
          <Select options={toOptions(CIVIL_STATUS_OPTIONS)} placeholder="Select" value={values.civil_status} onChange={set("civil_status")} disabled={disabled} />
        </Field>
        <Field label="Nationality" error={err("nationality")}>
          <Input value={values.nationality} onChange={set("nationality")} disabled={disabled} />
        </Field>
        <Field label="Mobile number" required error={err("phone")} hint="e.g. 09171234567">
          <Input value={values.phone} onChange={set("phone")} inputMode="tel" invalid={err("phone")} disabled={disabled} />
        </Field>
      </div>
      <div className="eyebrow mt-sm">Complete residential address</div>
      <div className="form-grid form-grid-3">
        <Field label="House / unit no." error={err("house_no")}>
          <Input value={values.house_no} onChange={set("house_no")} disabled={disabled} />
        </Field>
        <Field label="Street" error={err("street")}>
          <Input value={values.street} onChange={set("street")} disabled={disabled} />
        </Field>
        <Field label="Barangay" required error={err("barangay")}>
          <Input value={values.barangay} onChange={set("barangay")} invalid={err("barangay")} disabled={disabled} />
        </Field>
        <Field label="Municipality / city" required error={err("city")}>
          <Input value={values.city} onChange={set("city")} invalid={err("city")} disabled={disabled} />
        </Field>
        <Field label="Province" required error={err("province")}>
          <Select options={PROVINCES.map((p) => ({ value: p, label: p }))} placeholder="Select province" value={values.province} onChange={set("province")} invalid={err("province")} disabled={disabled} />
        </Field>
        <Field label="ZIP code" required error={err("zip_code")}>
          <Input value={values.zip_code} onChange={set("zip_code")} inputMode="numeric" maxLength={4} invalid={err("zip_code")} disabled={disabled} />
        </Field>
      </div>
    </>
  );
}

export const PERSONAL_RULES = (required, isPhMobile, isZip) => ({
  first_name: [[required, "First name is required."]],
  last_name: [[required, "Last name is required."]],
  birth_date: [
    [required, "Date of birth is required."],
    [(v) => Number(ageFrom(v)) >= 18, "You must be at least 18 years old."],
  ],
  sex: [[required, "Select your sex."]],
  phone: [[required, "Mobile number is required."], [isPhMobile, "Use a PH mobile number like 09171234567."]],
  barangay: [[required, "Barangay is required."]],
  city: [[required, "City or municipality is required."]],
  province: [[required, "Province is required."]],
  zip_code: [[required, "ZIP code is required."], [isZip, "ZIP code must be 4 digits."]],
});
