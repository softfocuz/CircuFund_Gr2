import { useState } from "react";
import { Link } from "react-router-dom";
import { authService } from "../../api/services";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ORGANIZER_APPLICATION_STATUS, ROLES } from "../../constants/statuses";
import { formatDateTime } from "../../utils/dates";
import { passwordProblems } from "../../utils/validators";
import { Field, FormError, Input } from "../common/FormFields";
import StatusBadge from "../common/StatusBadge";

/** Sign-in details, account status and password change. */
export default function AccountDetails() {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!form.current) found.current = "Enter your current password.";
    const problems = passwordProblems(form.next);
    if (problems.length) found.next = `Needs ${problems.join(", ")}.`;
    if (form.next !== form.confirm) found.confirm = "Passwords do not match.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      await authService.changePassword(form.current, form.next);
      setForm({ current: "", next: "", confirm: "" });
      toast.success("Password updated.");
    } catch (err) {
      setError(err.message);
      setErrors({ current: err.details?.current_password, next: err.details?.new_password });
    } finally {
      setBusy(false);
    }
  }

  const set = (f) => (e) => setForm({ ...form, [f]: e.target.value });
  return (
    <div className="grid grid-2">
      <section className="card stack">
        <h2>Account details</h2>
        <dl className="dl">
          <div><dt>Email (sign-in)</dt><dd>{user.email}</dd></div>
          <div><dt>Role</dt><dd>{ROLES[user.role]}</dd></div>
          <div><dt>Account status</dt><dd><StatusBadge family="account" status={user.status} /></dd></div>
          <div><dt>Account ID</dt><dd className="mono">CF-U-{String(user.id).padStart(5, "0")}</dd></div>
          <div><dt>Created</dt><dd>{formatDateTime(user.created_at)}</dd></div>
          <div><dt>Last sign-in</dt><dd>{formatDateTime(user.last_login_at)}</dd></div>
        </dl>
        {user.role === "member" ? (
          <div className="notice">
            <span className="grow">
              Organizer application:{" "}
              <strong>{user.organizer_application_status ? ORGANIZER_APPLICATION_STATUS[user.organizer_application_status].label : "Not applied"}</strong>
            </span>
            <Link className="btn btn-sm" to="/member/become-organizer">
              {user.organizer_application_status ? "View application" : "Apply as organizer"}
            </Link>
          </div>
        ) : null}
        <p className="small muted">To change your email address or role, contact the System Administrator.</p>
      </section>
      <form className="card stack" onSubmit={submit} noValidate>
        <h2>Change password</h2>
        <Field label="Current password" required error={errors.current}>
          <Input type="password" autoComplete="current-password" value={form.current} onChange={set("current")} invalid={errors.current} />
        </Field>
        <Field label="New password" required error={errors.next} hint="8+ characters with a letter and a number">
          <Input type="password" autoComplete="new-password" value={form.next} onChange={set("next")} invalid={errors.next} />
        </Field>
        <Field label="Confirm new password" required error={errors.confirm}>
          <Input type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} invalid={errors.confirm} />
        </Field>
        <FormError message={error} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : null} Update password</button>
        </div>
      </form>
    </div>
  );
}
