// Group membership applications: Form 1 (Paluwagan) and Form 2 (Savings).

const db = require("../../config/database");
const { badRequest, conflict, forbidden, unprocessable } = require("../../utils/errors");
const {
  assertGroupAccess, byNewest, fullName, groupView, log, mapAsync, membershipOf, nameOf, notify, now,
  ownGroupIds, paluwaganSeats, publicUser, requireFields, search, userById,
} = require("../../utils/helpers");
const { createIdentityDocument, identityDocumentView } = require("../users/users.service");

const TYPES = ["paluwagan", "savings"];

async function applicationView(a, { withDetails = false } = {}) {
  const g = await db.one("groups", { id: a.group_id });
  const applicant = await userById(a.applicant_id);
  const doc = await db.one("identity_documents", { id: a.identity_document_id });
  const base = {
    ...a,
    group_name: g ? g.name : "—",
    group_status: g ? g.status : null,
    organizer_name: g ? await nameOf(g.organizer_id) : "—",
    applicant_name: fullName(applicant),
    reviewed_by_name: a.reviewed_by ? await nameOf(a.reviewed_by) : null,
    id_verification_status: doc ? doc.verification_status : null,
  };
  if (!withDetails) return base;
  return {
    ...base,
    group: g ? await groupView(g) : null,
    applicant: publicUser(applicant),
    member_profile: (await db.one("member_profiles", { user_id: a.applicant_id })) || null,
    identity_document: await identityDocumentView(doc),
  };
}

async function canView(user, a) {
  if (user.role === "admin") return true;
  if (user.role === "member") return a.applicant_id === user.id;
  const g = await db.one("groups", { id: a.group_id });
  return Boolean(g && g.organizer_id === user.id);
}

async function submit({ body, user }) {
  requireFields(body, ["group_id", "application_type", "reason_for_joining"]);
  if (!TYPES.includes(body.application_type)) throw badRequest("Choose an application type.", { application_type: "Invalid type." });
  if (body.agreed_to_rules !== true) throw badRequest("You must agree to follow the group rules.", { agreed_to_rules: "Required." });
  const g = await db.findById("groups", body.group_id, "Group");
  const type = body.application_type;
  const membership = await membershipOf(user.id, g.id);
  const seated = membership && ["active", "awaiting_acceptance"].includes(membership.status);

  if (await db.one("group_applications", { group_id: g.id, applicant_id: user.id, application_type: type, status: "pending" })) {
    throw conflict("You already have a pending application of this type for this group.");
  }
  if (type === "paluwagan") {
    if (g.status !== "forming") throw unprocessable("This group is no longer accepting paluwagan members.");
    if (seated && membership.participates_paluwagan) throw conflict("You are already a paluwagan member of this group.");
    if ((await paluwaganSeats(g.id)).length >= g.max_members) throw unprocessable("This group is already full.");
  } else {
    if (!g.allows_savings) throw unprocessable("This group does not offer personal savings.");
    if (!["forming", "active"].includes(g.status)) throw unprocessable("This group is not accepting savings applications.");
    if (seated && membership.participates_savings) throw conflict("You already have personal savings in this group.");
    requireFields(body, ["savings_goal_amount", "planned_deposit_amount", "planned_deposit_frequency", "savings_purpose"]);
  }

  // Paluwagan applications always submit an ID for the organizer to verify.
  // Savings applications may reuse an ID that is already verified.
  let doc;
  let reused = false;
  if (body.identity_document_id) {
    doc = await db.one("identity_documents", { id: Number(body.identity_document_id), user_id: user.id });
    if (!doc) throw badRequest("Choose one of your own IDs.", { identity_document_id: "Invalid ID." });
    if (type === "paluwagan") throw badRequest("Paluwagan applications need a newly submitted valid ID.", { identity_document_id: "Upload your ID for this application." });
    if (doc.verification_status !== "verified") throw unprocessable("Only a verified ID can be reused. Upload your ID instead.");
    reused = true;
  } else {
    doc = await createIdentityDocument(user, body.identity_document || {});
  }

  const a = await db.insert("group_applications", {
    group_id: g.id,
    applicant_id: user.id,
    application_type: type,
    identity_document_id: doc.id,
    reused_verified_id: reused,
    occupation: body.occupation || null,
    income_source: body.income_source || null,
    monthly_income_range: body.monthly_income_range || null,
    reason_for_joining: body.reason_for_joining,
    preferred_payout_slot: type === "paluwagan" ? body.preferred_payout_slot || "any" : null,
    referral_source: body.referral_source || null,
    savings_goal_amount: type === "savings" ? body.savings_goal_amount : null,
    planned_deposit_amount: type === "savings" ? body.planned_deposit_amount : null,
    planned_deposit_frequency: type === "savings" ? body.planned_deposit_frequency : null,
    savings_purpose: type === "savings" ? body.savings_purpose : null,
    agreed_to_rules: true,
    status: "pending",
    review_remarks: null,
    reviewed_by: null,
    reviewed_at: null,
    submitted_at: now(),
  });
  await log(user, "application.submitted", "group_application", a.id, `Applied to "${g.name}" (${type})`);
  await notify(g.organizer_id, "application", type === "savings" ? "New savings application" : "New application",
    `${fullName(user)} applied to "${g.name}".`, `/organizer/groups/${g.id}/applications`);
  return applicationView(a, { withDetails: true });
}

async function mine({ user, query }) {
  let rows = await db.many("group_applications", { applicant_id: user.id });
  if (query.status) rows = rows.filter((a) => a.status === query.status);
  return (await mapAsync(rows, (a) => applicationView(a))).sort(byNewest("submitted_at"));
}

async function list({ user, query }) {
  let rows = await db.table("group_applications");
  if (user.role === "organizer") {
    const own = await ownGroupIds(user.id);
    rows = rows.filter((a) => own.includes(a.group_id));
  }
  if (query.group_id) rows = rows.filter((a) => a.group_id === Number(query.group_id));
  if (query.status) rows = rows.filter((a) => a.status === query.status);
  if (query.application_type) rows = rows.filter((a) => a.application_type === query.application_type);
  const views = await mapAsync(rows, (a) => applicationView(a));
  return search(views, query.search, ["applicant_name", "group_name"]).sort(byNewest("submitted_at"));
}

async function get({ params, user }) {
  const a = await db.findById("group_applications", params.id, "Application");
  if (!(await canView(user, a))) throw forbidden();
  return applicationView(a, { withDetails: true });
}

async function review({ params, body, user }) {
  const a = await db.findById("group_applications", params.id, "Application");
  const g = await db.findById("groups", a.group_id, "Group");
  assertGroupAccess(user, g, { write: true });
  if (a.status !== "pending") throw conflict(`This application was already ${a.status === "approved" ? "approved" : "rejected"}.`);
  if (!["approved", "rejected"].includes(body.status)) throw badRequest("Status must be approved or rejected.", { status: "Invalid." });
  if (body.status === "rejected" && !body.remarks) throw badRequest("Tell the applicant why.", { remarks: "Remarks are required when rejecting." });

  if (body.status === "approved") {
    const doc = await db.one("identity_documents", { id: a.identity_document_id });
    if (!doc || doc.verification_status !== "verified") throw unprocessable("Verify the applicant's valid ID before approving.");
    const applicant = await userById(a.applicant_id);
    if (!applicant || applicant.status !== "active") throw unprocessable("The applicant's account is not active.");
    const m = await membershipOf(a.applicant_id, g.id);
    const seated = m && ["active", "awaiting_acceptance"].includes(m.status);
    const paluwagan = a.application_type === "paluwagan";
    if (paluwagan) {
      if (g.status !== "forming") throw unprocessable("The group has already started.");
      if ((await paluwaganSeats(g.id)).length >= g.max_members) throw unprocessable("The group is already full.");
    }
    if (seated) {
      // Already in the group: add the newly approved participation.
      if (paluwagan) {
        await db.update("group_memberships", m.id, { participates_paluwagan: true, updated_at: now() });
      } else {
        await db.update("group_memberships", m.id, { participates_savings: true, updated_at: now() });
        if (m.status === "active" && !(await db.one("savings_accounts", { membership_id: m.id }))) {
          await db.insert("savings_accounts", { member_id: m.member_id, group_id: g.id, membership_id: m.id, balance: 0, status: "active", opened_at: now(), closed_at: null });
        }
      }
    } else {
      const fields = {
        participates_paluwagan: paluwagan, participates_savings: !paluwagan, status: "awaiting_acceptance",
        joined_via: "application", invited_by: null, rules_accepted_at: null, left_at: null, removal_reason: null, updated_at: now(),
      };
      if (m) await db.update("group_memberships", m.id, fields);
      else await db.insert("group_memberships", { group_id: g.id, member_id: a.applicant_id, ...fields, created_at: now() });
    }
  }
  const updated = await db.update("group_applications", a.id, {
    status: body.status,
    review_remarks: body.remarks || null,
    reviewed_by: user.id,
    reviewed_at: now(),
  });
  const approved = body.status === "approved";
  await log(user, `application.${body.status}`, "group_application", a.id,
    `${approved ? "Approved" : "Rejected"} ${await nameOf(a.applicant_id)}'s ${a.application_type} application to "${g.name}"`);
  await notify(a.applicant_id, "application", approved ? "Application successful" : "Application unsuccessful",
    approved
      ? `Your ${a.application_type} application to "${g.name}" was approved. Review and accept the group rules to join.`
      : `Your application to "${g.name}" was not approved: ${body.remarks}`,
    approved ? "/member/groups" : "/member/applications");
  return applicationView(updated, { withDetails: true });
}

async function withdraw({ params, user }) {
  const a = await db.findById("group_applications", params.id, "Application");
  if (a.applicant_id !== user.id) throw forbidden();
  if (a.status !== "pending") throw conflict("Only pending applications can be withdrawn.");
  await db.remove("group_applications", { id: a.id });
  const g = await db.one("groups", { id: a.group_id });
  await log(user, "application.withdrawn", "group_application", a.id, `Withdrew application to "${g ? g.name : "a group"}"`);
  return { id: a.id, deleted: true };
}

module.exports = { submit, mine, list, get, review, withdraw };
