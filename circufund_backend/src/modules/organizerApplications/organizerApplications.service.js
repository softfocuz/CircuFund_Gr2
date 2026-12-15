// Organizer Registration and Application Form. The organizer_profiles row is both
// the application (application_status) and, once approved, the organizer's profile.

const db = require("../../config/database");
const { badRequest, conflict, forbidden, unprocessable } = require("../../utils/errors");
const {
  byNewest, fullName, log, mapAsync, nameOf, notify, notifyAdmins, now, publicUser, requireFields, search, userById,
} = require("../../utils/helpers");
const { PERSONAL_FIELDS, validatePersonal } = require("../auth/auth.service");
const { createIdentityDocument, identityDocumentView } = require("../users/users.service");

const ANSWER_FIELDS = [
  "display_name", "preferred_location", "expected_members", "has_experience", "experience_duration",
  "groups_managed_count", "members_handled_count", "had_payment_problems", "payment_problems_explanation",
  "management_experience", "motivation", "ensure_payment_plan", "late_payment_plan", "transparency_plan",
  "dispute_plan", "willing_to_keep_records", "agrees_to_policies", "proof_of_address_path", "additional_documents_path",
];

async function view(profile) {
  const applicant = await userById(profile.user_id);
  const doc = profile.identity_document_id ? await db.one("identity_documents", { id: profile.identity_document_id }) : null;
  return {
    ...profile,
    applicant: publicUser(applicant),
    applicant_name: fullName(applicant),
    identity_document: await identityDocumentView(doc),
    reviewed_by_name: profile.reviewed_by ? await nameOf(profile.reviewed_by) : null,
  };
}

async function submit({ body, user: signedIn }) {
  let user = signedIn;
  const existing = await db.one("organizer_profiles", { user_id: user.id });
  if (existing && existing.application_status === "pending") throw conflict("You already have an organizer application under review.");
  if (existing && existing.application_status === "approved") throw conflict("You are already an approved organizer.");

  requireFields(body, ["display_name", "preferred_location", "expected_members", "management_experience", "motivation",
    "ensure_payment_plan", "late_payment_plan", "transparency_plan", "dispute_plan"]);
  if (body.has_experience === undefined) throw badRequest("Answer whether you have organized a paluwagan before.", { has_experience: "Required." });
  if (body.has_experience && !body.experience_duration) throw badRequest("Select how long you have been organizing.", { experience_duration: "Required." });
  if (body.had_payment_problems && !body.payment_problems_explanation) {
    throw badRequest("Explain how you handled the payment problems.", { payment_problems_explanation: "Required." });
  }
  if (body.willing_to_keep_records !== true || body.agrees_to_policies !== true) {
    throw unprocessable("Organizers must agree to keep accurate records and follow CircuFund's policies.");
  }
  const expected = Number(body.expected_members);
  if (!Number.isInteger(expected) || expected < 2 || expected > 50) {
    throw badRequest("Expected members must be between 2 and 50.", { expected_members: "Between 2 and 50." });
  }

  // Part I: personal information updates the user record.
  validatePersonal(body, { partial: true });
  const personal = {};
  PERSONAL_FIELDS.forEach((f) => {
    if (body[f] !== undefined && body[f] !== null && body[f] !== "") personal[f] = String(body[f]).trim();
  });
  if (Object.keys(personal).length) user = await db.update("users", user.id, { ...personal, updated_at: now() });

  // Part II: a new ID or one of the applicant's own IDs.
  let doc;
  if (body.identity_document_id) {
    doc = await db.one("identity_documents", { id: Number(body.identity_document_id), user_id: user.id });
    if (!doc) throw badRequest("Choose one of your own IDs.", { identity_document_id: "Invalid ID." });
  } else {
    doc = await createIdentityDocument(user, body.identity_document || {});
  }

  const answers = {};
  ANSWER_FIELDS.forEach((f) => {
    answers[f] = body[f] === undefined || body[f] === "" ? null : body[f];
  });
  answers.expected_members = expected;
  answers.groups_managed_count = Number(body.groups_managed_count) || 0;
  answers.members_handled_count = Number(body.members_handled_count) || 0;
  answers.has_experience = Boolean(body.has_experience);
  answers.had_payment_problems = Boolean(body.had_payment_problems);

  const review = {
    identity_document_id: doc.id, application_status: "pending", review_remarks: null, reviewed_by: null,
    reviewed_at: null, submitted_at: now(), updated_at: now(),
  };
  const profile = existing
    ? await db.update("organizer_profiles", existing.id, { ...answers, ...review })
    : await db.insert("organizer_profiles", { user_id: user.id, ...answers, ...review });

  await log(user, "organizer_application.submitted", "organizer_profile", profile.id, "Submitted organizer application");
  await notifyAdmins("organizer_application", "New organizer application", `${fullName(user)} applied to become an organizer.`, "/admin/organizer-applications");
  await notify(user.id, "organizer_application", "Organizer application received", "Your organizer application is under review by the System Administrator.", "/member/become-organizer");
  return view(profile);
}

async function mine({ user }) {
  const profile = await db.one("organizer_profiles", { user_id: user.id });
  return profile ? view(profile) : null;
}

async function list({ query }) {
  let rows = await mapAsync(await db.table("organizer_profiles"), view);
  if (query.status) rows = rows.filter((r) => r.application_status === query.status);
  return search(rows, query.search, ["applicant_name", "display_name", "preferred_location"]).sort(byNewest("submitted_at"));
}

async function get({ params, user }) {
  const profile = await db.findById("organizer_profiles", params.id, "Organizer application");
  if (user.role !== "admin" && profile.user_id !== user.id) throw forbidden();
  return view(profile);
}

async function review({ params, body, user: admin }) {
  const profile = await db.findById("organizer_profiles", params.id, "Organizer application");
  if (profile.application_status !== "pending") throw conflict(`This application was already ${profile.application_status}.`);
  if (!["approved", "rejected"].includes(body.status)) throw badRequest("Status must be approved or rejected.", { status: "Invalid." });
  if (body.status === "rejected" && !body.remarks) throw badRequest("Give the applicant a reason.", { remarks: "Remarks are required when rejecting." });
  const applicant = await userById(profile.user_id);
  const approved = body.status === "approved";
  if (approved) {
    const doc = profile.identity_document_id ? await db.one("identity_documents", { id: profile.identity_document_id }) : null;
    if (!doc || doc.verification_status !== "verified") throw unprocessable("Verify the applicant's valid ID before approving.");
    if (applicant.status !== "active") throw unprocessable("The applicant's account is not active.");
    await db.update("users", applicant.id, { role: "organizer", updated_at: now() });
  }
  const updated = await db.update("organizer_profiles", profile.id, {
    application_status: body.status,
    review_remarks: body.remarks || null,
    reviewed_by: admin.id,
    reviewed_at: now(),
    updated_at: now(),
  });
  await log(admin, `organizer_application.${body.status}`, "organizer_profile", profile.id,
    `${approved ? "Approved" : "Rejected"} ${fullName(applicant)}'s organizer application`);
  await notify(applicant.id, "organizer_application", approved ? "You are now an organizer" : "Organizer application not approved",
    approved
      ? "Your organizer application was approved. Sign in again to open the organizer dashboard."
      : `Your organizer application was not approved: ${body.remarks}`,
    approved ? "/organizer" : "/member/become-organizer");
  return view(updated);
}

module.exports = { submit, mine, list, get, review };
