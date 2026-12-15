import { Link } from "react-router-dom";
import { HOME_BY_ROLE, useAuth } from "../../context/AuthContext";
import { Icon, BrandMark } from "../../components/common/Icons";
import MoneyCard from "../../components/common/MoneyCard";

const FEATURES = [
  ["group", "Clear membership", "Members apply, organizers verify IDs and approve, and everyone accepts the group rules before joining."],
  ["wallet", "Group wallet", "Every contribution and payout is recorded against the group wallet, so the balance is always visible."],
  ["queue", "Fair payout queue", "Set the payout order by joining order or draw lots, and see whose turn is next at any time."],
  ["savings", "Personal savings", "Optional savings accounts per group, kept separate from the paluwagan wallet."],
  ["receipt", "Receipts for everything", "Each payment has a reference number and a status: Pending, Confirmed or Failed, with the reason."],
  ["shield", "Audit trail", "Important actions are logged so the System Administrator can review what happened and when."],
];

const STEPS = [
  ["Create an account", "Register as a member with your personal information and address."],
  ["Find a group", "Browse paluwagan groups and compare contribution, frequency and payout amount."],
  ["Apply and get approved", "Submit your application and a valid ID. The organizer reviews it."],
  ["Contribute each cycle", "Pay by cash, GCash, Maya or bank transfer, then record it with the reference number."],
  ["Receive your payout", "When your turn comes, the organizer releases the payout and you can see it in your records."],
];

const ROLES = [
  ["user", "Members", "Join groups, record contributions, track payouts and keep personal savings."],
  ["settings", "Organizers", "Create groups, set the rules, review applications, verify payments and release payouts."],
  ["shield", "Administrators", "Approve organizers, monitor groups and review the activity log."],
];

const MEMBERS = [
  {
    role: "Backend Developer",
    name: "Clarise Tan",
    description: "Handles server-side development, database management, API development, and application functionality.",
  },
  {
    role: "Frontend Engineer",
    name: "Sean William Birrell",
    description: "Develops page layouts, component arrangements, navigation, and responsive structure.",
  },
  {
    role: "Frontend Engineer",
    name: "Denz Gelo Perucho",
    description: "Creates and integrates illustrations, graphics, images, and other visual assets.",
  },
  {
    role: "Frontend Engineer",
    name: "Friah Gen Perona",
    description: "Handles colors, typography, spacing, styling, and the overall visual consistency of the interface.",
  },
];

const FAQ = [
  ["Does CircuFund send or receive money?", "No. CircuFund is a record-keeping tool. Money moves through cash, GCash, Maya or bank transfer, and both sides record it here for transparency."],
  ["Who can create a group?", "Any member can apply to become an organizer. The System Administrator verifies the ID and approves the application."],
  ["Can the rules change after the group starts?", "No. Rules and amounts are locked once the paluwagan starts, so members are protected."],
  ["Is it free to join?", "Creating an account and applying to groups does not cost anything on CircuFund. Each group sets its own contribution."],
];

export default function HomePage() {
  const { user } = useAuth();
  const dashboard = user ? HOME_BY_ROLE[user.role] : null;

  return (
    <div className="lp">
      {/* NAVIGATION */}
      <header className="lp-nav">
        <Link to="/" className="lp-brand">
          <BrandMark size={28} />
          <span className="brand-name">Circu<span>Fund</span></span>
        </Link>

        <nav className="lp-links" aria-label="Page sections">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#members">Behind CircuFund</a>
          <a href="#roles">Who it's for</a>
          <a href="#faq">FAQ</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="lp-actions">
          {dashboard ? (
            <Link to={dashboard} className="btn btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">Sign in</Link>
              <Link to="/register" className="btn btn-primary">Get started</Link>
            </>
          )}
        </div>
      </header>

      <main>
        {/* HERO */}
        <section id="home" className="lp-hero">
          <div className="lp-hero-copy">
            <span className="eyebrow">Digital Paluwagan</span>

            <h1>
              <span style={{ color: "#888869" }}>Save together.</span>
              <br />
              <span style={{ color: "#cb9a59" }}>Receive in turn.</span>
            </h1>

            <p className="lead">
              CircuFund keeps your paluwagan's members, contributions,
              savings and payouts in one clear record that organizers
              and members can both check.
            </p>

            <div className="row lp-cta">
              {dashboard ? (
                <Link to={dashboard} className="btn btn-primary btn-lg">
                  Open dashboard <Icon name="arrowRight" size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary btn-lg">
                    Create a free account <Icon name="arrowRight" size={16} />
                  </Link>
                  <Link to="/login" className="btn btn-lg">Sign in</Link>
                </>
              )}
            </div>
          </div>

          <div className="lp-hero-cards" aria-hidden="true">
            <MoneyCard
              label="Personal Wallet"
              amount="₱5,000.00"
              caption="Keep track of your individual savings, personal contributions, and transaction history."
              footLeft="My Savings"
              footRight="Available"
              image="/images/personal_wallet_image.png"
              imageAlt="Personal wallet illustration"
            />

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

        {/* FEATURES */}
        <section id="features" className="lp-section">
          <div className="lp-head">
            <span className="eyebrow">Features</span>
            <h2>Everything a paluwagan needs, in one place</h2>
          </div>

          <div className="grid grid-3">
            {FEATURES.map(([icon, title, text]) => (
              <div key={title} className="card stack-sm">
                <span className="lp-icon">
                  <Icon name={icon} size={20} />
                </span>
                <h3>{title}</h3>
                <p className="small text-2">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="lp-section">
          <div className="lp-head">
            <span className="eyebrow">How it works</span>
            <h2>From sign-up to payout in five steps</h2>
          </div>

          <ol className="lp-steps">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="card">
                <span className="lp-step-num">{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p className="small text-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* WHO IT'S FOR */}
        <section id="roles" className="lp-section">
          <div className="lp-head">
            <span className="eyebrow">Who it's for</span>
            <h2>Built for every role in the group</h2>
          </div>

          <div className="grid grid-3">
            {ROLES.map(([icon, title, text]) => (
              <div key={title} className="card stack-sm">
                <span className="lp-icon">
                  <Icon name={icon} size={20} />
                </span>
                <h3>{title}</h3>
                <p className="small text-2">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* DEVELOPMENT TEAM */}
        <section id="members" className="lp-section">
          <div className="lp-head">
            <span className="eyebrow">Our Team</span>
            <h2>Meet the people behind CircuFund</h2>
            <p className="small text-2">
              Four developers working together to bring traditional
              paluwagan into the digital age.
            </p>
          </div>

          <div className="grid grid-3">
            {MEMBERS.map((member, index) => (
              <div key={index} className="card stack-sm">
                <span className="lp-icon">
                  <Icon
                    name={index === 0 ? "settings" : "user"}
                    size={20} 
                  />
                </span>

                <h3>{member.role}</h3>
                <span className="eyebrow">{member.name}</span>

                <p className="small text-2">
                  {member.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="lp-section lp-narrow">
          <div className="lp-head">
            <span className="eyebrow">FAQ</span>
            <h2>Common questions</h2>
          </div>

          {FAQ.map(([q, a]) => (
            <details key={q} className="faq">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>

        {/* CONTACT */}
        <section id="contact" className="lp-section">
          <div className="lp-head">
            <span className="eyebrow">Get in Touch</span>
            <h2>Connect with CircuFund</h2>
            <p className="small text-2">
              Have questions, suggestions, or feedback?
              Feel free to reach out or explore our project repository.
            </p>
          </div>

          <div className="grid grid-3">
            <div className="card stack-sm">
              <span className="lp-icon">
                <Icon name="facebook" size={20} />
              </span>
              <h3>Facebook Page</h3>
              <p className="small text-2">
                Follow our page for updates and announcements.
              </p>
              <a
                href="YOUR_FACEBOOK_PAGE_URL"
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost"
              >
                Visit Facebook Page
              </a>
            </div>

            <div className="card stack-sm">
              <span className="lp-icon">
                <Icon name="mail" size={20} />
              </span>
              <h3>Email</h3>
              <p className="small text-2">
                Send us your questions and inquiries.
              </p>
              <a
                href="mailto:YOUR_EMAIL_ADDRESS"
                className="btn btn-ghost"
              >
                Send an Email
              </a>
            </div>

            <div className="card stack-sm">
              <span className="lp-icon">
                <Icon name="phone" size={20} />
              </span>
              <h3>Contact Number</h3>
              <p className="small text-2">
                Reach our team through our contact number.
              </p>
              <a
                href="tel:YOUR_CONTACT_NUMBER"
                className="btn btn-ghost"
              >
                Call Us
              </a>
            </div>

            <div className="card stack-sm">
              <span className="lp-icon">
                <Icon name="github" size={20} />
              </span>
              <h3>Project Repository</h3>
              <p className="small text-2">
                Explore the source code and development of CircuFund.
              </p>
              <a
                href="https://github.com/3077kurumi/CircuFund-Bringing_Traditional_Paluwagan_into_the_Digital_Age"
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost"
              >
                View GitHub Repository
              </a>
            </div>
          </div>
        </section>

        {/* FINAL CALL TO ACTION */}
        {!dashboard && (
          <section className="lp-section">
            <div className="card lp-final">
              <h2>Ready to start your paluwagan?</h2>
              <p className="text-2">
                Create an account to browse groups, or apply to become an organizer.
              </p>

              <div className="row lp-cta" style={{ justifyContent: "center" }}>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Create a free account
                </Link>
                <Link to="/login" className="btn btn-lg">
                  Sign in
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* FOOTER */}
      <footer className="lp-footer">
        <span className="small muted">
          © {new Date().getFullYear()} CircuFund. A record-keeping tool
          for paluwagan groups. CircuFund does not hold or move money.
        </span>
      </footer>
    </div>
  );
}
