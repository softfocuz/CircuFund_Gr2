import { Link } from "react-router-dom";
import { HOME_BY_ROLE, useAuth } from "../../context/AuthContext";
import { Icon, BrandMark } from "../../components/common/Icons";
import MoneyCard from "../../components/common/MoneyCard";

export default function HomePage() {
  const { user } = useAuth();
  const dashboard = user ? HOME_BY_ROLE[user.role] : null;

  return (
    <div className="lp">


      {/* MAIN CONTENT */}
      <main>
        {/* HERO SECTION */}
        <section id="home" className="lp-hero">

          {/* HERO TEXT */}
          <div className="lp-hero-copy">
            <span className="eyebrow">Digital Paluwagan</span>

            <h1>
              <Link to="/" className="lp-brand">
                <BrandMark size={28} />
                <span className="brand-name">
                  Circu<span>Fund</span>
                </span>
              </Link>
              <span style={{ color: "#888869" }}>
                Save together.
              </span>
              <br />
              <span style={{ color: "#cb9a59" }}>
                Receive in turn.
              </span>
            </h1>

            <p className="lead">
              CircuFund keeps your paluwagan's members, contributions,
              savings and payouts in one clear record that organizers
              and members can both check.
            </p>

            {/* HERO BUTTONS */}
            <div className="row lp-cta">
              {dashboard ? (
                <Link
                  to={dashboard}
                  className="btn btn-primary btn-lg"
                >
                  Open dashboard
                  <Icon name="arrowRight" size={16} />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="btn btn-primary btn-lg"
                  >
                    Create a free account
                    <Icon name="arrowRight" size={16} />
                  </Link>

                  <Link to="/login" className="btn btn-lg">
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* HERO WALLET CARDS */}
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

          </div>
        </section>
      </main>
    </div>
  );
}