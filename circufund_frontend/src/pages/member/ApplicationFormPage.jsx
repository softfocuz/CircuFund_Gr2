import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { applicationService, groupService, identityDocumentService, profileService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { APPLICATION_TYPES, FREQUENCIES, INCOME_RANGES, toOptions } from "../../constants/statuses";
import { formatPeso, toCentavos } from "../../utils/money";
import { formatDate } from "../../utils/dates";
import PageHeader from "../../components/common/PageHeader";
import { AsyncBlock } from "../../components/common/States";
import { Checkbox, Field, FormError, Input, MoneyInput, RadioCards, Select, Textarea } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import MemberDetails from "../../components/member/MemberDetails";
import GroupRulesView from "../../components/member/GroupRulesView";
import IdDocumentFields, { EMPTY_ID, idTypeLabel, maskId, validateIdDocument } from "../../components/member/IdDocumentFields";

const INCOME_SOURCES = {
  employment: "Employment / salary",
  business: "Business income",
  remittance: "Remittance (OFW family)",
  pension: "Pension",
  freelance: "Freelance / gig work",
  other: "Other",
};

const PAYOUT_SLOTS = {
  early: "Early (first few cycles)",
  middle: "Middle",
  late: "Late (last few cycles)",
  any: "No preference",
};

function typeOptions(group) {
  const m = group.my_membership;
  const seated = m && ["active", "awaiting_acceptance"].includes(m.status);
  const pending = group.my_pending_applications || [];
  const paluwaganBlock =
    group.status !== "forming" ? "This group has already started."
      : seated && m.participates_paluwagan ? "You are already a paluwagan member."
      : pending.includes("paluwagan") ? "You already have a pending paluwagan application."
      : group.open_slots === 0 ? "This group is full." : null;
  const savingsBlock =
    !group.allows_savings ? "This group does not offer personal savings."
      : seated && m.participates_savings ? "You already have personal savings here."
      : pending.includes("savings") ? "You already have a pending savings application." : null;
  return [
    {
      value: "paluwagan",
      label: APPLICATION_TYPES.paluwagan,
      description: paluwaganBlock || `Contribute ${formatPeso(group.contribution_amount)} ${FREQUENCIES[group.contribution_frequency].toLowerCase()} and receive ${formatPeso(group.payout_amount)} on your turn.`,
      disabled: Boolean(paluwaganBlock),
    },
    {
      value: "savings",
      label: APPLICATION_TYPES.savings,
      description: savingsBlock || "Keep personal savings with this group's organizer. Separate from the paluwagan funds.",
      disabled: Boolean(savingsBlock),
    },
  ];
}

function Form({ group, profile, documents }) {
  const navigate = useNavigate();
  const toast = useToast();
  const options = useMemo(() => typeOptions(group), [group]);
  const firstOpen = options.find((o) => !o.disabled);
  const verifiedDoc = documents.find((d) => d.verification_status === "verified");

  const [type, setType] = useState(firstOpen ? firstOpen.value : "");
  const [form, setForm] = useState({
    occupation: profile.member_profile?.occupation || "",
    income_source: "",
    monthly_income_range: profile.member_profile?.monthly_income_range || "",
    reason_for_joining: "",
    preferred_payout_slot: "any",
    referral_source: "",
    savings_goal_amount: "",
    planned_deposit_amount: "",
    planned_deposit_frequency: "monthly",
    savings_purpose: "",
  });
  const [idMode, setIdMode] = useState("new");
  const [idValues, setIdValues] = useState({ ...EMPTY_ID, name_on_id: profile.user.full_name.toUpperCase() });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIdMode(type === "savings" && verifiedDoc ? "reuse" : "new");
  }, [type, verifiedDoc]);

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  const minDeposit = group.rules?.savings_min_deposit || 0;

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!type) found.type = "Choose an application type.";
    if (!form.occupation.trim()) found.occupation = "Occupation is required.";
    if (!form.income_source) found.income_source = "Select your source of income.";
    if (!form.monthly_income_range) found.monthly_income_range = "Select your income range.";
    if (form.reason_for_joining.trim().length < 10) found.reason_for_joining = "Tell the organizer a little more (at least 10 characters).";
    if (type === "savings") {
      const goal = toCentavos(form.savings_goal_amount);
      const deposit = toCentavos(form.planned_deposit_amount);
      if (!(goal > 0)) found.savings_goal_amount = "Enter your savings goal.";
      if (!(deposit > 0)) found.planned_deposit_amount = "Enter how much you plan to deposit.";
      else if (deposit < minDeposit) found.planned_deposit_amount = `The minimum deposit is ${formatPeso(minDeposit)}.`;
      if (!form.savings_purpose.trim()) found.savings_purpose = "What are you saving for?";
    }
    const idErrors = idMode === "new" ? validateIdDocument(idValues) : {};
    setErrors({ ...found, ...idErrors });
    if (Object.keys(found).length || Object.keys(idErrors).length) {
      setFormError("Please complete the highlighted fields.");
      return;
    }
    if (!agreed) {
      setFormError("You must agree to follow the group rules.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await applicationService.submit({
        group_id: group.id,
        application_type: type,
        occupation: form.occupation,
        income_source: form.income_source,
        monthly_income_range: form.monthly_income_range,
        reason_for_joining: form.reason_for_joining,
        referral_source: form.referral_source,
        ...(type === "paluwagan" ? { preferred_payout_slot: form.preferred_payout_slot } : {}),
        ...(type === "savings"
          ? {
              savings_goal_amount: toCentavos(form.savings_goal_amount),
              planned_deposit_amount: toCentavos(form.planned_deposit_amount),
              planned_deposit_frequency: form.planned_deposit_frequency,
              savings_purpose: form.savings_purpose,
            }
          : {}),
        ...(idMode === "reuse" ? { identity_document_id: verifiedDoc.id } : { identity_document: idValues }),
        agreed_to_rules: true,
      });
      toast.success(`Application sent to ${group.organizer_display_name}.`);
      navigate("/member/applications");
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  if (!firstOpen) {
    return (
      <div className="card">
        <div className="notice notice-warning">
          <Icon name="info" size={16} />
          <span className="grow">You can't submit a new application to this group: {options.map((o) => o.description).join(" ")}</span>
          <Link className="btn btn-sm" to="/member/browse">Browse other groups</Link>
        </div>
      </div>
    );
  }

  return (
    <form className="stack-lg" onSubmit={submit} noValidate>
      <section className="card form-section">
        <div className="form-section-title"><span className="part">TYPE</span><h3>Application type</h3></div>
        <RadioCards name="application_type" options={options} value={type} onChange={setType} />
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">A</span><h3>Applicant information</h3></div>
        <MemberDetails user={profile.user} />
        <p className="small muted">This comes from your profile. <Link to="/member/profile">Update your profile</Link> if anything is wrong.</p>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">B</span><h3>Employment and income</h3></div>
        <div className="form-grid form-grid-3">
          <Field label="Occupation" required error={errors.occupation}><Input value={form.occupation} onChange={set("occupation")} invalid={errors.occupation} /></Field>
          <Field label="Source of income" required error={errors.income_source}>
            <Select options={toOptions(INCOME_SOURCES)} placeholder="Select" value={form.income_source} onChange={set("income_source")} invalid={errors.income_source} />
          </Field>
          <Field label="Monthly income range" required error={errors.monthly_income_range}>
            <Select options={toOptions(INCOME_RANGES)} placeholder="Select" value={form.monthly_income_range} onChange={set("monthly_income_range")} invalid={errors.monthly_income_range} />
          </Field>
        </div>
      </section>

      <section className="card form-section">
        <div className="form-section-title">
          <span className="part">C</span>
          <h3>{type === "savings" ? "Savings plan" : "Paluwagan participation"}</h3>
        </div>
        <div className="form-grid">
          {type === "paluwagan" ? (
            <Field label="Preferred payout turn" hint="The final order follows the group's payout rule.">
              <Select options={toOptions(PAYOUT_SLOTS)} value={form.preferred_payout_slot} onChange={set("preferred_payout_slot")} />
            </Field>
          ) : (
            <>
              <Field label="Savings goal" required error={errors.savings_goal_amount}>
                <MoneyInput value={form.savings_goal_amount} onChange={set("savings_goal_amount")} invalid={errors.savings_goal_amount} />
              </Field>
              <Field label="Planned deposit per period" required error={errors.planned_deposit_amount} hint={minDeposit ? `Minimum deposit: ${formatPeso(minDeposit)}` : undefined}>
                <MoneyInput value={form.planned_deposit_amount} onChange={set("planned_deposit_amount")} invalid={errors.planned_deposit_amount} />
              </Field>
              <Field label="Deposit frequency" required>
                <Select options={toOptions(FREQUENCIES)} value={form.planned_deposit_frequency} onChange={set("planned_deposit_frequency")} />
              </Field>
              <Field label="What are you saving for?" required error={errors.savings_purpose}>
                <Input value={form.savings_purpose} onChange={set("savings_purpose")} placeholder="e.g. Tuition, emergency fund" invalid={errors.savings_purpose} />
              </Field>
            </>
          )}
          <Field label="How did you hear about this group?">
            <Input value={form.referral_source} onChange={set("referral_source")} placeholder="e.g. Referred by a neighbor" />
          </Field>
          <Field label="Why do you want to join?" required className="full" error={errors.reason_for_joining}>
            <Textarea value={form.reason_for_joining} onChange={set("reason_for_joining")} rows={3} invalid={errors.reason_for_joining} />
          </Field>
        </div>
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">D</span><h3>Group rules</h3></div>
        <details className="faq">
          <summary>Read the group details and rules</summary>
          <div className="mt"><GroupRulesView group={group} rules={group.rules} /></div>
        </details>
        <Checkbox
          checked={agreed}
          onChange={setAgreed}
          label="I have read the group rules. If approved, I will review and accept the final rules before I officially join, and I will pay my contributions on time."
        />
      </section>

      <section className="card form-section">
        <div className="form-section-title"><span className="part">F</span><h3>Valid identification and verification</h3></div>
        {type === "savings" && verifiedDoc ? (
          <RadioCards
            name="id_mode"
            value={idMode}
            onChange={setIdMode}
            options={[
              {
                value: "reuse",
                label: "Use my verified ID",
                description: `${idTypeLabel(verifiedDoc)} ${maskId(verifiedDoc.id_number)} · verified ${formatDate(verifiedDoc.verified_at)}`,
              },
              { value: "new", label: "Upload a different ID", description: "The organizer will verify the new ID." },
            ]}
          />
        ) : (
          <div className="notice">
            <Icon name="shield" size={16} />
            <span>
              A valid ID is required for paluwagan membership. The organizer of this group checks it before approving you.
              ID images and numbers are only shown to you, this group's organizer and the System Administrator.
            </span>
          </div>
        )}
        {idMode === "new" ? <IdDocumentFields values={idValues} onChange={setIdValues} errors={errors} /> : null}
      </section>

      <FormError message={formError} />
      <div className="form-actions">
        <Link to="/member/browse" className="btn btn-ghost">Cancel</Link>
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="send" size={16} />} Submit application
        </button>
      </div>
    </form>
  );
}

/** Paluwagan membership (Form 1) and member savings (Form 2) application. */
export default function ApplicationFormPage() {
  const { groupId } = useParams();
  const result = useApi(
    () => Promise.all([groupService.get(groupId), profileService.get(), identityDocumentService.mine()]).then(([group, profile, documents]) => ({ group, profile, documents })),
    [groupId],
    { refreshOnChange: false }
  );
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Browse groups", to: "/member/browse" }, { label: "Application" }]}
        title={result.data ? `Apply to ${result.data.group.name}` : "Group application"}
        description="Your application goes to the organizer of this group, who reviews your information and valid ID."
      />
      <AsyncBlock result={result}>{(data) => <Form {...data} />}</AsyncBlock>
    </>
  );
}
