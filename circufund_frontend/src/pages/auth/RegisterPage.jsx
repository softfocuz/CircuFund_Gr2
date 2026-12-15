import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { HOME_BY_ROLE, useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { Checkbox, Field, FormError, Input } from "../../components/common/FormFields";
import { BrandMark, Icon } from "../../components/common/Icons";
import PersonalInfoFields, { EMPTY_PERSONAL, PERSONAL_RULES } from "../../components/member/PersonalInfoFields";
import { isEmail, isPhMobile, isZip, passwordProblems, required, validate } from "../../utils/validators";

/** Member account registration (public page). */
export default function RegisterPage() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [account, setAccount] = useState({ email: "", password: "", confirm: "" });
  const [personal, setPersonal] = useState(EMPTY_PERSONAL);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  async function submit(e) {
    e.preventDefault();
    const found = {
      ...validate(account, {
        email: [[required, "Email is required."], [isEmail, "Enter a valid email address."]],
        password: [[(v) => passwordProblems(v).length === 0, `Password needs ${passwordProblems(account.password).join(", ")}.`]],
        confirm: [[(v, all) => v === all.password, "Passwords do not match."]],
      }),
      ...validate(personal, PERSONAL_RULES(required, isPhMobile, isZip)),
    };
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    if (!agreed) {
      setFormError("Please agree to CircuFund's terms and data privacy notice.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await register({ email: account.email, password: account.password, ...personal });
      toast.success("Welcome to CircuFund! Your member account is ready.");
      navigate("/member", { replace: true });
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  const setAcc = (f) => (e) => setAccount({ ...account, [f]: e.target.value });

  return (
    <div className="auth-panel" style={{ minHeight: "100vh", alignItems: "flex-start", paddingTop: 40 }}>
      <form className="card auth-card auth-card-wide stack-lg" style={{ padding: 28 }} onSubmit={submit} noValidate>
        <div className="row between row-wrap">
          <div className="row">
            <BrandMark size={30} />
            <div>
              <span className="eyebrow">Member registration</span>
              <h2 style={{ fontSize: 22 }}>Create your CircuFund account</h2>
            </div>
          </div>
          <Link to="/login" className="btn btn-ghost btn-sm"><Icon name="chevronLeft" size={14} /> Back to sign in</Link>
        </div>

        <div className="form-section">
          <div className="form-section-title"><span className="part">STEP 1</span><h3>Account</h3></div>
          <div className="form-grid form-grid-3">
            <Field label="Email address" required error={errors.email}>
              <Input type="email" autoComplete="email" value={account.email} onChange={setAcc("email")} invalid={errors.email} />
            </Field>
            <Field label="Password" required error={errors.password} hint="8+ characters with a letter and a number">
              <Input type="password" autoComplete="new-password" value={account.password} onChange={setAcc("password")} invalid={errors.password} />
            </Field>
            <Field label="Confirm password" required error={errors.confirm}>
              <Input type="password" autoComplete="new-password" value={account.confirm} onChange={setAcc("confirm")} invalid={errors.confirm} />
            </Field>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title"><span className="part">STEP 2</span><h3>Personal information</h3></div>
          <PersonalInfoFields values={personal} onChange={setPersonal} errors={errors} showAge />
        </div>

        <div className="notice">
          <Icon name="info" size={16} />
          <span>
            Every new account starts as a <strong>Member</strong>. You will upload a valid ID when you apply to a group.
            To manage your own paluwagan, apply as an organizer from your account after registering.
          </span>
        </div>

        <Checkbox
          checked={agreed}
          onChange={setAgreed}
          label="I agree to CircuFund's terms of use and consent to the processing of my personal data under the Data Privacy Act of 2012 (RA 10173)."
        />
        <FormError message={formError} />
        <div className="form-actions">
          <Link to="/login" className="btn btn-ghost">Cancel</Link>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? <span className="spinner" /> : null} Create account
          </button>
        </div>
      </form>
    </div>
  );
}
