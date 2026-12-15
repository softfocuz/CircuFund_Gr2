import { formatDate } from "../../utils/dates";
import { CIVIL_STATUS_OPTIONS, INCOME_RANGES, ROLES, SEX_OPTIONS } from "../../constants/statuses";
import StatusBadge from "../common/StatusBadge";
import { initials } from "../layout/Sidebar";
import { Icon } from "../common/Icons";

export function addressOf(u) {
  return [u.house_no, u.street, u.barangay && `Brgy. ${u.barangay}`, u.city, u.province, u.zip_code].filter(Boolean).join(", ");
}

/**
 * A person's details card. Used on the profile page and by organizers/admins
 * when they open a member's record.
 */
export default function MemberDetails({ user, memberProfile, membership, children }) {
  if (!user) return null;
  return (
    <div className="stack">
      <div className="row row-wrap">
        <span className="avatar avatar-lg">{initials(user.full_name)}</span>
        <div className="grow stack-sm" style={{ gap: 4 }}>
          <h2>{user.full_name}</h2>
          <div className="row-sm row-wrap small muted">
            <span className="row-sm"><Icon name="mail" size={14} /> {user.email}</span>
            <span>·</span>
            <span className="row-sm"><Icon name="phone" size={14} /> {user.phone || "—"}</span>
          </div>
          <div className="row-sm row-wrap">
            <span className="chip chip-accent">{ROLES[user.role]}</span>
            <StatusBadge family="account" status={user.status} />
            {membership ? <StatusBadge family="membership" status={membership.status} /> : null}
          </div>
        </div>
      </div>
      <dl className="dl dl-3">
        <div><dt>Date of birth</dt><dd>{formatDate(user.birth_date)}</dd></div>
        <div><dt>Sex</dt><dd>{SEX_OPTIONS[user.sex] || "—"}</dd></div>
        <div><dt>Civil status</dt><dd>{CIVIL_STATUS_OPTIONS[user.civil_status] || "—"}</dd></div>
        <div><dt>Nationality</dt><dd>{user.nationality || "—"}</dd></div>
        <div><dt>Member since</dt><dd>{formatDate(user.created_at)}</dd></div>
        <div><dt>Last sign-in</dt><dd>{formatDate(user.last_login_at)}</dd></div>
        <div className="full"><dt>Residential address</dt><dd>{addressOf(user) || "—"}</dd></div>
        {memberProfile ? (
          <>
            <div><dt>Occupation</dt><dd>{memberProfile.occupation || "—"}</dd></div>
            <div><dt>Employer / business</dt><dd>{memberProfile.employer_or_business || "—"}</dd></div>
            <div><dt>Monthly income</dt><dd>{INCOME_RANGES[memberProfile.monthly_income_range] || "—"}</dd></div>
            <div><dt>Emergency contact</dt><dd>{memberProfile.emergency_contact_name || "—"}</dd></div>
            <div><dt>Emergency phone</dt><dd>{memberProfile.emergency_contact_phone || "—"}</dd></div>
          </>
        ) : null}
        {membership ? (
          <>
            <div><dt>Participation</dt><dd>{[membership.participates_paluwagan && "Paluwagan", membership.participates_savings && "Savings"].filter(Boolean).join(" + ") || "—"}</dd></div>
            <div><dt>Joined via</dt><dd>{membership.joined_via === "invitation" ? "Organizer invitation" : "Application"}</dd></div>
            <div><dt>Rules accepted</dt><dd>{formatDate(membership.rules_accepted_at)}</dd></div>
            <div><dt>Payout position</dt><dd>{membership.payout_position ? `#${membership.payout_position}` : "Not in queue"}</dd></div>
          </>
        ) : null}
      </dl>
      {children}
    </div>
  );
}
