import { useEffect, useState } from "react";
import { groupService } from "../../api/services";
import { useToast } from "../../context/ToastContext";
import { PAYOUT_ORDER_METHODS, toOptions } from "../../constants/statuses";
import { toCentavos, toPesoInput } from "../../utils/money";
import { formatDateTime } from "../../utils/dates";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { Field, FormError, Input, MoneyInput, Select, Textarea } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import GroupRulesView from "../../components/member/GroupRulesView";

function toForm(r) {
  return {
    payment_rules: r.payment_rules || "",
    payment_deadline: r.payment_deadline || "",
    grace_period_days: String(r.grace_period_days ?? 0),
    late_penalty_amount: toPesoInput(r.late_penalty_amount || 0),
    missed_penalty_amount: toPesoInput(r.missed_penalty_amount || 0),
    payout_order_method: r.payout_order_method || "fixed_order",
    fund_release_schedule: r.fund_release_schedule || "",
    contribution_requirements: r.contribution_requirements || "",
    additional_rules: r.additional_rules || "",
    savings_min_deposit: r.savings_min_deposit == null ? "" : toPesoInput(r.savings_min_deposit),
    withdrawal_notice_days: r.withdrawal_notice_days == null ? "" : String(r.withdrawal_notice_days),
  };
}

/** Organizer form for the group rules: save a draft, finalize, or reopen while the group is forming. */
export default function GroupRulesForm({ group, readOnly = false }) {
  const toast = useToast();
  const rules = group.rules;
  const [form, setForm] = useState(() => toForm(rules));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  useEffect(() => setForm(toForm(group.rules)), [group.rules]);

  const editable = !readOnly && group.status === "forming" && !rules.is_finalized;

  if (!editable) {
    return (
      <section className="card stack">
        <div className="row between row-wrap">
          <h2>Group rules</h2>
          {!readOnly && group.status === "forming" && rules.is_finalized ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                try {
                  await groupService.saveRules(group.id, { is_finalized: false });
                  toast.info("Rules reopened for editing.");
                } catch (err) {
                  toast.error(err.message);
                }
              }}
            >
              <Icon name="edit" size={14} /> Reopen for editing
            </button>
          ) : null}
        </div>
        {group.status !== "forming" ? (
          <div className="notice"><Icon name="lock" size={16} /><span>Rules are locked because the paluwagan has {group.status === "active" ? "started" : "ended"}.</span></div>
        ) : null}
        {rules.finalized_at ? <span className="small muted">Finalized {formatDateTime(rules.finalized_at)}</span> : null}
        <GroupRulesView group={group} rules={rules} />
      </section>
    );
  }

  function payload(finalize) {
    const found = {};
    const grace = Number(form.grace_period_days);
    if (!Number.isInteger(grace) || grace < 0 || grace > 30) found.grace_period_days = "Between 0 and 30 days.";
    const late = toCentavos(form.late_penalty_amount || "0");
    const missed = toCentavos(form.missed_penalty_amount || "0");
    if (Number.isNaN(late) || late < 0) found.late_penalty_amount = "Enter a valid amount.";
    if (Number.isNaN(missed) || missed < 0) found.missed_penalty_amount = "Enter a valid amount.";
    const body = {
      payment_rules: form.payment_rules.trim(),
      payment_deadline: form.payment_deadline.trim(),
      grace_period_days: grace,
      late_penalty_amount: late,
      missed_penalty_amount: missed,
      payout_order_method: form.payout_order_method,
      fund_release_schedule: form.fund_release_schedule.trim(),
      contribution_requirements: form.contribution_requirements.trim(),
      additional_rules: form.additional_rules.trim(),
    };
    if (group.allows_savings) {
      const min = toCentavos(form.savings_min_deposit || "0");
      const notice = Number(form.withdrawal_notice_days || 0);
      if (Number.isNaN(min) || min < 0) found.savings_min_deposit = "Enter a valid amount.";
      if (!Number.isInteger(notice) || notice < 0) found.withdrawal_notice_days = "Enter 0 or more days.";
      body.savings_min_deposit = min;
      body.withdrawal_notice_days = notice;
    }
    if (finalize) {
      ["payment_rules", "payment_deadline", "fund_release_schedule", "contribution_requirements"].forEach((f) => {
        if (!body[f]) found[f] = "Required before finalizing.";
      });
      body.is_finalized = true;
    }
    setErrors(found);
    return Object.keys(found).length ? null : body;
  }

  async function save(finalize) {
    const body = payload(finalize);
    if (!body) {
      setError("Please fix the highlighted fields.");
      throw new Error("Please fix the highlighted fields.");
    }
    setBusy(true);
    setError(null);
    try {
      await groupService.saveRules(group.id, body);
      toast.success(finalize ? "Rules finalized. Members were notified." : "Draft saved.");
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      throw err;
    } finally {
      setBusy(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <section className="card stack">
      <div className="card-header" style={{ marginBottom: 0 }}>
        <div className="card-title">
          <h2>Group rules</h2>
          <span className="small muted">Members must accept these rules before they officially join.</span>
        </div>
        <span className="badge badge-warning">Draft</span>
      </div>
      <div className="form-grid">
        <Field label="Contribution and payment rules" required className="full" error={errors.payment_rules}>
          <Textarea rows={3} value={form.payment_rules} onChange={set("payment_rules")} placeholder="How and where members send their contributions" invalid={errors.payment_rules} />
        </Field>
        <Field label="Payment deadline" required error={errors.payment_deadline}>
          <Input value={form.payment_deadline} onChange={set("payment_deadline")} placeholder="e.g. Every Saturday, 6:00 PM" invalid={errors.payment_deadline} />
        </Field>
        <Field label="Grace period (days)" error={errors.grace_period_days}>
          <Input type="number" min="0" max="30" value={form.grace_period_days} onChange={set("grace_period_days")} invalid={errors.grace_period_days} />
        </Field>
        <Field label="Late payment penalty" error={errors.late_penalty_amount} hint="Added when paid after the grace period">
          <MoneyInput value={form.late_penalty_amount} onChange={set("late_penalty_amount")} invalid={errors.late_penalty_amount} />
        </Field>
        <Field label="Missed payment penalty" error={errors.missed_penalty_amount}>
          <MoneyInput value={form.missed_penalty_amount} onChange={set("missed_penalty_amount")} invalid={errors.missed_penalty_amount} />
        </Field>
        <Field label="Payout order method">
          <Select options={toOptions(PAYOUT_ORDER_METHODS)} value={form.payout_order_method} onChange={set("payout_order_method")} />
        </Field>
        <Field label="Fund release schedule" required error={errors.fund_release_schedule}>
          <Input value={form.fund_release_schedule} onChange={set("fund_release_schedule")} placeholder="e.g. Every Sunday after all payments are verified" invalid={errors.fund_release_schedule} />
        </Field>
        <Field label="Member contribution requirements" required className="full" error={errors.contribution_requirements}>
          <Textarea rows={2} value={form.contribution_requirements} onChange={set("contribution_requirements")} invalid={errors.contribution_requirements} />
        </Field>
        <Field label="Additional rules" className="full">
          <Textarea rows={2} value={form.additional_rules} onChange={set("additional_rules")} placeholder="Optional" />
        </Field>
        {group.allows_savings ? (
          <>
            <Field label="Minimum savings deposit" error={errors.savings_min_deposit}>
              <MoneyInput value={form.savings_min_deposit} onChange={set("savings_min_deposit")} invalid={errors.savings_min_deposit} />
            </Field>
            <Field label="Withdrawal notice (days)" error={errors.withdrawal_notice_days}>
              <Input type="number" min="0" value={form.withdrawal_notice_days} onChange={set("withdrawal_notice_days")} invalid={errors.withdrawal_notice_days} />
            </Field>
          </>
        ) : null}
      </div>
      <FormError message={error} />
      <div className="form-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => save(false).catch(() => {})}>
          {busy ? <span className="spinner" /> : null} Save draft
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => {
            if (payload(true)) {
              setError(null);
              setFinalizing(true);
            } else setError("Complete the required fields before finalizing.");
          }}
        >
          <Icon name="check" size={15} /> Finalize rules
        </button>
      </div>
      <ConfirmDialog
        open={finalizing}
        title="Finalize the group rules?"
        message="Members are notified and asked to review the final rules. You can reopen them while the group is still forming."
        confirmLabel="Finalize"
        onCancel={() => setFinalizing(false)}
        onConfirm={async () => {
          await save(true);
          setFinalizing(false);
        }}
      />
    </section>
  );
}
