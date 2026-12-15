import { useEffect, useState } from "react";
import { groupService } from "../../api/services";
import { useToast } from "../../context/ToastContext";
import { FREQUENCIES, toOptions } from "../../constants/statuses";
import { formatPeso, toCentavos, toPesoInput } from "../../utils/money";
import { cycleDueDate, formatDate, todayISO } from "../../utils/dates";
import Modal from "../../components/common/Modal";
import { Checkbox, Field, FormError, Input, MoneyInput, Select, Textarea } from "../../components/common/FormFields";
import { PROVINCES } from "../../components/member/PersonalInfoFields";

const EMPTY = {
  name: "", description: "", location_city: "", location_province: "", max_members: "10",
  contribution_amount: "", contribution_frequency: "monthly", start_date: "", allows_savings: false,
};

/** Create or edit a paluwagan group (group name, description, size, contribution, frequency, duration). */
export default function GroupFormModal({ open, group, onClose, onSaved }) {
  const toast = useToast();
  const editing = Boolean(group);
  const started = editing && group.status !== "forming";
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError(null);
    setBusy(false);
    setForm(
      group
        ? {
            name: group.name, description: group.description, location_city: group.location_city, location_province: group.location_province,
            max_members: String(group.max_members), contribution_amount: toPesoInput(group.contribution_amount),
            contribution_frequency: group.contribution_frequency, start_date: group.start_date, allows_savings: group.allows_savings,
          }
        : EMPTY
    );
  }, [open, group]);

  const max = Number(form.max_members);
  const amount = toCentavos(form.contribution_amount);
  const preview = Number.isInteger(max) && max >= 2 && amount > 0 && form.start_date;

  async function submit() {
    const found = {};
    if (form.name.trim().length < 5) found.name = "At least 5 characters.";
    if (form.description.trim().length < 20) found.description = "Describe the group in at least 20 characters.";
    if (!form.location_city.trim()) found.location_city = "Required.";
    if (!form.location_province) found.location_province = "Required.";
    if (!Number.isInteger(max) || max < 2 || max > 50) found.max_members = "Between 2 and 50.";
    if (!(amount >= 10000)) found.contribution_amount = "At least ₱100.00.";
    if (!form.start_date) found.start_date = "Pick a start date.";
    else if (!started && form.start_date < todayISO()) found.start_date = "Cannot be in the past.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    const payload = {
      name: form.name.trim(), description: form.description.trim(), location_city: form.location_city.trim(),
      location_province: form.location_province, max_members: max, contribution_amount: amount,
      contribution_frequency: form.contribution_frequency, start_date: form.start_date, allows_savings: form.allows_savings,
    };
    try {
      const saved = editing ? await groupService.update(group.id, payload) : await groupService.create(payload);
      toast.success(editing ? "Group updated." : "Group created. Next, set its rules and accept members.");
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      setBusy(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <Modal
      open={open}
      size="lg"
      title={editing ? "Edit group" : "Create a paluwagan group"}
      description={started ? "The paluwagan has started, so only the name and description can change." : "Members see these details when they browse groups."}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} {editing ? "Save changes" : "Create group"}</button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Group name" required className="full" error={errors.name}>
          <Input value={form.name} onChange={set("name")} placeholder="e.g. Barangay Malanday Weekly Paluwagan" invalid={errors.name} />
        </Field>
        <Field label="Description" required className="full" error={errors.description}>
          <Textarea rows={3} value={form.description} onChange={set("description")} invalid={errors.description} />
        </Field>
        <Field label="City / municipality" required error={errors.location_city}>
          <Input value={form.location_city} onChange={set("location_city")} disabled={started} invalid={errors.location_city} />
        </Field>
        <Field label="Province" required error={errors.location_province}>
          <Select options={PROVINCES.map((p) => ({ value: p, label: p }))} placeholder="Select" value={form.location_province} onChange={set("location_province")} disabled={started} invalid={errors.location_province} />
        </Field>
        <Field label="Maximum number of members" required error={errors.max_members} hint="Also the number of cycles: everyone gets one payout.">
          <Input type="number" min="2" max="50" value={form.max_members} onChange={set("max_members")} disabled={started} invalid={errors.max_members} />
        </Field>
        <Field label="Contribution per member, per cycle" required error={errors.contribution_amount}>
          <MoneyInput value={form.contribution_amount} onChange={set("contribution_amount")} disabled={started} invalid={errors.contribution_amount} />
        </Field>
        <Field label="Contribution frequency" required>
          <Select options={toOptions(FREQUENCIES)} value={form.contribution_frequency} onChange={set("contribution_frequency")} disabled={started} />
        </Field>
        <Field label="First contribution date" required error={errors.start_date}>
          <Input type="date" value={form.start_date} min={todayISO()} onChange={set("start_date")} disabled={started} invalid={errors.start_date} />
        </Field>
        <div className="full">
          <Checkbox checked={form.allows_savings} onChange={(v) => setForm({ ...form, allows_savings: v })} disabled={started} label="Offer personal savings to members of this group (members can apply with a Savings Application)." />
        </div>
      </div>
      {preview ? (
        <div className="notice">
          <span>
            Each payout: <strong>{formatPeso(amount * max)}</strong> · Duration: <strong>{max} cycles</strong>, from{" "}
            {formatDate(form.start_date)} to {formatDate(cycleDueDate(form.start_date, form.contribution_frequency, max))}.
          </span>
        </div>
      ) : null}
      <FormError message={error} />
    </Modal>
  );
}
