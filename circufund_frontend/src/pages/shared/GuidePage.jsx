import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  APPLICATION_STATUS, MEMBERSHIP_STATUS, PAYMENT_STATUS, PAYOUT_STATUS, WITHDRAWAL_STATUS,
} from "../../constants/statuses";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import StatusBadge from "../../components/common/StatusBadge";

const MEMBER_STEPS = [
  ["Create your account", "Register with your email, personal information and complete address. Every new account starts as a Member."],
  ["Browse groups", "Open Browse groups to find a paluwagan that fits your budget. Check the contribution, frequency, payout amount and rules."],
  ["Choose an application type", "Submit a CircuFund (Paluwagan) Application to join the rotation, a Savings Application to keep personal savings with the group, or both."],
  ["Submit your valid ID", "Paluwagan applications need a valid government-issued ID. A savings application can reuse an ID that is already verified."],
  ["Wait for the organizer", "Track your application in Applications: Pending, Successful (approved) or Unsuccessful (rejected, with the organizer's remarks)."],
  ["Accept the group rules", "Once approved or invited, open My groups → Review rules. Accept to officially join, or decline to leave the group."],
  ["Pay your contributions", "Send your contribution by cash, GCash, Maya or bank transfer, then record it in Payments → Pay contribution with the reference number."],
  ["Receive your payout", "When your turn in the payout queue comes, the organizer releases the payout. It shows in Payments → Payouts received."],
  ["Manage personal savings", "Record deposits and request withdrawals in Personal savings. Savings are separate from the group wallet."],
];

const ORGANIZER_STEPS = [
  ["Apply as an organizer", "From a member account, open Become an organizer and complete the Organizer Registration and Application Form (Parts I–VI)."],
  ["Wait for administrator approval", "The System Administrator verifies your ID and reviews your experience. Once approved, sign in again to open the organizer dashboard."],
  ["Create a group", "In My groups → Create group, set the name, description, maximum members, contribution amount, frequency, start date and whether savings are offered."],
  ["Fill the membership", "Review applications (verify the ID first, then approve or reject with remarks) or invite members by email."],
  ["Configure the rules", "In the Rules tab, set payment rules, deadline, grace period, penalties, payout order and fund release schedule. Finalize when everyone agrees."],
  ["Set the payout queue", "In Wallet & payouts, generate the queue in joining order or by draw lots, then adjust the order with the arrows."],
  ["Start the paluwagan", "When the group is full, every member accepted the rules, the rules are final and the queue lists every member, press Start paluwagan."],
  ["Verify payments", "Open Payments & requests to confirm or fail recorded contributions and savings deposits, and to approve, reject or release withdrawals."],
  ["Release payouts", "Move the next payout to Processing, send the money, then mark it Completed with your transfer reference. Lock the wallet whenever funds must be held."],
];

const MEMBER_FAQ = [
  ["Does CircuFund send or receive money?", "No. CircuFund records paluwagan activity. Money moves through cash, GCash, Maya or bank transfer, and both sides record it here for transparency."],
  ["My payment shows Failed. What now?", "The organizer could not verify it, usually because of a wrong reference number. Read the reason on the receipt and record the payment again for the same cycle."],
  ["Why is my withdrawal amount limited?", "You can only withdraw your available balance: confirmed savings minus requests that are still pending or approved."],
  ["What if the group wallet is locked?", "The organizer paused payouts, for example while waiting for late contributions. You can still pay contributions."],
];

const ORGANIZER_FAQ = [
  ["Why can't I approve an application?", "The applicant's valid ID must be Verified first, and a paluwagan group must still be forming with an open slot."],
  ["Why can't I complete a payout?", "A payout cannot be completed while the group wallet is locked or when the wallet balance is lower than the payout amount."],
  ["Can I change the rules after starting?", "No. Rules and amounts are locked once the paluwagan starts so that members are protected. Only the name and description can change."],
  ["Can I remove a member?", "Only while the group is forming. Once running, settle with the member first and contact the System Administrator."],
];

function Steps({ steps }) {
  return (
    <div className="guide-steps">
      {steps.map(([title, text]) => (
        <div key={title} className="guide-step">
          <div>
            <h4>{title}</h4>
            <p className="small">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Faq({ items }) {
  return (
    <div>
      {items.map(([q, a]) => (
        <details key={q} className="faq">
          <summary>{q}</summary>
          <p className="small">{a}</p>
        </details>
      ))}
    </div>
  );
}

function Glossary({ title, family, map }) {
  return (
    <div className="stack-sm">
      <h3>{title}</h3>
      <div className="row-sm row-wrap">
        {Object.keys(map).map((s) => <StatusBadge key={s} family={family} status={s} />)}
      </div>
    </div>
  );
}

/** Usage guides for Members and Organizers. */
export default function GuidePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState(user && user.role === "organizer" ? "organizer" : "member");
  const isMember = tab === "member";
  return (
    <>
      <PageHeader eyebrow="Help" title="User guide" description="Step-by-step instructions for using CircuFund." />
      <Tabs active={tab} onChange={setTab} tabs={[{ key: "member", label: "Member guide" }, { key: "organizer", label: "Organizer guide" }]} />
      <div className="grid grid-main-side">
        <section className="card stack">
          <h2>{isMember ? "Joining and taking part in a paluwagan" : "Running a paluwagan group"}</h2>
          <Steps steps={isMember ? MEMBER_STEPS : ORGANIZER_STEPS} />
        </section>
        <div className="stack">
          <section className="card stack">
            <h2>Status meanings</h2>
            <Glossary title="Applications (not financial)" family="application" map={APPLICATION_STATUS} />
            <Glossary title="Payments" family="payment" map={PAYMENT_STATUS} />
            <Glossary title="Withdrawals" family="withdrawal" map={WITHDRAWAL_STATUS} />
            <Glossary title="Payouts" family="payout" map={PAYOUT_STATUS} />
            <Glossary title="Group membership" family="membership" map={MEMBERSHIP_STATUS} />
          </section>
          <section className="card stack">
            <h2>Frequently asked questions</h2>
            <Faq items={isMember ? MEMBER_FAQ : ORGANIZER_FAQ} />
          </section>
        </div>
      </div>
    </>
  );
}
