import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { contributionService, groupService, membershipService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { PAYMENT_METHODS, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { daysBetween, formatDate, todayISO } from "../../utils/dates";
import Modal from "../common/Modal";
import { EmptyState, LoadingState } from "../common/States";
import { Field, FormError, Input, Select, Textarea } from "../common/FormFields";
import { Icon } from "../common/Icons";

/** Record a contribution to a group wallet (sent for the organizer's verification). */
export default function PayContributionModal({ open, onClose, presetGroupId, presetCycle }) {
  const toast = useToast();
  const memberships = useApi(() => membershipService.mine(), [open], { enabled: open, refreshOnChange: false });
  const eligible = useMemo(
    () => (memberships.data || []).filter((m) => m.status === "active" && m.participates_paluwagan && m.group.status === "active"),
    [memberships.data]
  );
  const [groupId, setGroupId] = useState("");
  const [cycle, setCycle] = useState("");
  const [form, setForm] = useState({ payment_method: "gcash", external_reference: "", notes: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError(null);
    setForm({ payment_method: "gcash", external_reference: "", notes: "" });
    setCycle(presetCycle ? String(presetCycle) : "");
  }, [open, presetCycle]);

  useEffect(() => {
    if (!open) return;
    if (presetGroupId) setGroupId(String(presetGroupId));
    else if (eligible.length && !groupId) setGroupId(String(eligible[0].group_id));
  }, [open, presetGroupId, eligible, groupId]);

  const schedule = useApi(() => groupService.schedule(groupId), [groupId, open], { enabled: open && Boolean(groupId), refreshOnChange: false });
  const membership = eligible.find((m) => String(m.group_id) === String(groupId));
  const unpaid = (schedule.data?.cycles || []).filter((c) => !c.my_contribution_status || c.my_contribution_status === "failed");

  useEffect(() => {
    if (unpaid.length && !unpaid.some((c) => String(c.cycle_number) === String(cycle))) setCycle(String(unpaid[0].cycle_number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedule.data]);

  const selected = unpaid.find((c) => String(c.cycle_number) === String(cycle));
  const daysLate = selected ? daysBetween(selected.due_date, todayISO()) : 0;
  const penalty = selected && daysLate > schedule.data.grace_period_days ? schedule.data.late_penalty_amount : 0;
  const base = membership ? membership.group.contribution_amount : 0;

  async function submit() {
    const found = {};
    if (!groupId) found.group = "Choose a group.";
    if (!cycle) found.cycle = "Choose a cycle.";
    if (form.payment_method !== "cash" && !form.external_reference.trim()) found.external_reference = "Enter the reference number of your transfer.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      await contributionService.record({ group_id: Number(groupId), cycle_number: Number(cycle), ...form });
      toast.success("Contribution recorded. Your organizer will verify it.");
      onClose();
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
    } finally {
      setBusy(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <Modal
      open={open}
      title="Pay contribution"
      description="Record a contribution you sent to your group. The organizer verifies it before it is added to the group wallet."
      onClose={onClose}
      busy={busy}
      footer={
        eligible.length ? (
          <>
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={busy || !selected}>
              {busy ? <span className="spinner" /> : null} Record {formatPeso(base + penalty)}
            </button>
          </>
        ) : null
      }
    >
      {memberships.loading ? (
        <LoadingState compact />
      ) : eligible.length === 0 ? (
        <EmptyState icon="group" title="No active paluwagan" message="Contributions open once a group you joined has started." action={<Link className="btn btn-sm" to="/member/browse" onClick={onClose}>Browse groups</Link>} />
      ) : (
        <>
          <div className="form-grid">
            <Field label="Group" required error={errors.group} className="full">
              <Select options={eligible.map((m) => ({ value: String(m.group_id), label: m.group.name }))} value={groupId} onChange={(e) => { setGroupId(e.target.value); setCycle(""); }} />
            </Field>
            <Field label="Cycle" required error={errors.cycle} className="full">
              {schedule.loading ? (
                <div className="skeleton" style={{ height: 40 }} />
              ) : unpaid.length === 0 ? (
                <div className="notice notice-success"><Icon name="check" size={16} /><span>All cycles are paid or waiting for verification.</span></div>
              ) : (
                <Select
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value)}
                  options={unpaid.map((c) => ({
                    value: String(c.cycle_number),
                    label: `Cycle ${c.cycle_number} · due ${formatDate(c.due_date)}${c.my_contribution_status === "failed" ? " · resubmit (previous failed)" : ""}`,
                  }))}
                />
              )}
            </Field>
            <Field label="Payment method" required>
              <Select options={toOptions(PAYMENT_METHODS)} value={form.payment_method} onChange={set("payment_method")} />
            </Field>
            <Field label="Transfer reference no." required={form.payment_method !== "cash"} error={errors.external_reference} hint={form.payment_method === "cash" ? "Not needed for cash" : "From your GCash / Maya / bank receipt"}>
              <Input value={form.external_reference} onChange={set("external_reference")} disabled={form.payment_method === "cash"} invalid={errors.external_reference} />
            </Field>
            <Field label="Note to organizer" className="full">
              <Textarea rows={2} value={form.notes} onChange={set("notes")} placeholder="Optional" />
            </Field>
          </div>
          {selected ? (
            <div className="card" style={{ background: "rgba(0,0,0,0.25)", padding: 14 }}>
              <div className="row between"><span className="muted">Contribution</span><span className="amount">{formatPeso(base)}</span></div>
              {penalty ? (
                <div className="row between mt-sm"><span className="muted">Late penalty ({daysLate} days after due date)</span><span className="amount">{formatPeso(penalty)}</span></div>
              ) : null}
              <hr style={{ margin: "10px 0" }} />
              <div className="row between strong"><span>Total to record</span><span className="amount">{formatPeso(base + penalty)}</span></div>
            </div>
          ) : null}
          <p className="tiny muted">CircuFund does not move money. Send the payment first, then record it here so your organizer can verify it.</p>
          <FormError message={error} />
        </>
      )}
    </Modal>
  );
}

