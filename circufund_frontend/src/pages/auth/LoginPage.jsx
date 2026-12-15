import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { HOME_BY_ROLE, useAuth } from "../../context/AuthContext";
import { Field, FormError, Input } from "../../components/common/FormFields";
import { BrandMark } from "../../components/common/Icons";
import MoneyCard from "../../components/common/MoneyCard";

export function AuthHero() {
  return (
    <section className="auth-hero">
      <Link to="/" className="row" style={{ color: "inherit" }} title="Back to home">
        <BrandMark size={34} />
        <span className="brand-name" style={{ fontSize: 20 }}>Circu<span>Fund</span></span>
      </Link>
      <div>
        <span className="eyebrow">Digital Paluwagan</span>
          <h1 style={{ marginTop: 14 }}>
           <span style={{ color: "rgb(136, 136, 105)" }}>Save together.</span>
          <br />
          <span style={{ color: "#cb9a59" }}>Receive</span>
          <br />
          <span style={{ color: "#cb9a59" }}>in turn.</span>
          </h1>
        <p className="lead">
          CircuFund keeps your paluwagan's members, contributions, savings and payouts in one clear record that
          organizers and members can both check.
        </p>
      </div>
          <div className="lp-hero-cards" aria-hidden="true">

            {/* PERSONAL WALLET */}
            <MoneyCard
              label="Personal Wallet"
              amount="₱5,000.00"
              caption="Keep track of your individual savings, personal contributions, and transaction history."
              footLeft="My Savings"
              footRight="Available"
              image="/images/personal_wallet_image.png"
              imageAlt="Personal wallet illustration"
            />

            {/* GROUP WALLET */}
            <MoneyCard
              label="Group Wallet"
              amount="₱10,000.00"
              caption="Manage shared group funds, track contributions, and monitor upcoming payouts."
              footLeft="Group Funds"
              footRight="Active"
              image="/images/group_wallet_image.png"
              imageAlt="People waiting in a payout queue"
            />

            {/* PERSONAL WALLET */}
            <MoneyCard
              label="Personal Wallet"
              amount="₱5,000.00"
              caption="Keep track of your individual savings, personal contributions, and transaction history."
              footLeft="My Savings"
              footRight="Available"
              image="/images/personal_wallet_image.png"
              imageAlt="Personal wallet illustration"
            />
          </div>
    </section>
  );
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  async function submit(e) {
    if (e) e.preventDefault();
    const creds = { email, password };
    if (!creds.email || !creds.password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const u = await login(creds.email, creds.password);
      const from = location.state && location.state.from;
      navigate(from && from.startsWith(HOME_BY_ROLE[u.role]) ? from : HOME_BY_ROLE[u.role], { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <AuthHero />
      <section className="auth-panel">
        <div className="card auth-card stack-lg" style={{ padding: 28 }}>
          <div className="stack-sm">
            <span className="eyebrow">Welcome back</span>
            <h2 style={{ fontSize: 22 }}>Sign in to CircuFund</h2>
          </div>
          <form className="stack" onSubmit={submit} noValidate>
            <Field label="Email address" htmlFor="login-email">
              <Input id="login-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </Field>
            <Field label="Password" htmlFor="login-password">
              <Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </Field>
            <FormError message={error} />
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? <span className="spinner" /> : null} Sign in
            </button>
          </form>
          <p className="small muted center">
            New to CircuFund? <Link to="/register">Create a member account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
