// Own profile, identity documents, file uploads and admin user management.

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const db = require("../../config/database");
const { badRequest, conflict, forbidden, unprocessable } = require("../../utils/errors");
const {
  byNewest, fullName, log, mapAsync, nameOf, notify, now, ownGroupIds, publicUser, requireFields, search,
} = require("../../utils/helpers");
const { isEmail } = require("../../utils/validators");
const { PERSONAL_FIELDS, assertPassword, personalFrom, validatePersonal } = require("../auth/auth.service");
const { MAX_BYTES, parseMultipart } = require("../../middleware/upload");

const MEMBER_PROFILE_FIELDS = ["occupation", "employer_or_business", "monthly_income_range", "emergency_contact_name", "emergency_contact_phone"];
const ACCOUNT_STATUSES = ["active", "suspended", "deactivated"];
const UPLOAD_DIR = path.resolve(__dirname, "..", "..", "..", process.env.UPLOAD_DIR || "./uploads");

async function fullProfile(user) {
  return {
    user: publicUser(user),
    member_profile: (await db.one("member_profiles", { user_id: user.id })) || null,
    admin_profile: (await db.one("admin_profiles", { user_id: user.id })) || null,
    organizer_profile: (await db.one("organizer_profiles", { user_id: user.id })) || null,
  };
}

async function identityDocumentView(doc) {
  if (!doc) return null;
  return { ...doc, verified_by_name: doc.verified_by ? await nameOf(doc.verified_by) : null };
}

async function createIdentityDocument(user, body) {
  requireFields(body, ["id_type", "id_number", "name_on_id", "front_image_path"]);
  if (body.id_type === "other" && !body.id_type_other) {
    throw badRequest("Specify the type of ID.", { id_type_other: "Specify the type of ID." });
  }
  if (body.expiry_date && body.expiry_date < new Date().toISOString().slice(0, 10)) {
    throw badRequest("This ID has expired. Please use a valid ID.", { expiry_date: "The ID is expired." });
  }
  return db.insert("identity_documents", {
    user_id: user.id,
    id_type: body.id_type,
    id_type_other: body.id_type_other || null,
    id_number: String(body.id_number).trim(),
    name_on_id: String(body.name_on_id).trim(),
    issue_date: body.issue_date || null,
    expiry_date: body.expiry_date || null,
    front_image_path: body.front_image_path,
    back_image_path: body.back_image_path || null,
    selfie_image_path: body.selfie_image_path || null,
    verification_status: "pending",
    verification_remarks: null,
    verified_by: null,
    verified_at: null,
    created_at: now(),
  });
}

async function adminUserRow(u) {
  const organized = await db.get('SELECT COUNT(*) AS n FROM "groups" WHERE organizer_id = ?', [u.id]);
  const memberships = await db.get("SELECT COUNT(*) AS n FROM group_memberships WHERE member_id = ? AND status = 'active'", [u.id]);
  return { ...publicUser(u), groups_organized: organized.n, memberships: memberships.n };
}

// ------------------------------------------------------------- own profile
function getMe({ user }) {
  return fullProfile(user);
}

async function updateMe({ body, user }) {
  validatePersonal(body, { partial: true });
  const patch = {};
  PERSONAL_FIELDS.forEach((f) => {
    if (body[f] !== undefined) patch[f] = body[f] === null ? "" : String(body[f]).trim();
  });
  const updated = await db.update("users", user.id, { ...patch, updated_at: now() });
  const mp = await db.one("member_profiles", { user_id: user.id });
  if (mp) {
    const mpPatch = {};
    MEMBER_PROFILE_FIELDS.forEach((f) => {
      if (body[f] !== undefined) mpPatch[f] = body[f] || null;
    });
    await db.update("member_profiles", mp.id, { ...mpPatch, updated_at: now() });
  }
  await log(updated, "user.profile_updated", "user", user.id, "Updated personal information");
  return fullProfile(updated);
}

// ------------------------------------------------------ identity documents
async function myIdentityDocuments({ user }) {
  const docs = (await db.many("identity_documents", { user_id: user.id })).sort(byNewest("created_at"));
  return mapAsync(docs, identityDocumentView);
}

async function submitIdentityDocument({ body, user }) {
  const doc = await createIdentityDocument(user, body);
  await log(user, "identity_document.submitted", "identity_document", doc.id, "Submitted a valid ID for verification");
  return identityDocumentView(doc);
}

async function verifyIdentityDocument({ params, body, user }) {
  const doc = await db.findById("identity_documents", params.id, "Identity document");
  if (!["verified", "rejected"].includes(body.verification_status)) {
    throw badRequest("Status must be verified or rejected.", { verification_status: "Choose Verified or Rejected." });
  }
  if (body.verification_status === "rejected" && !body.verification_remarks) {
    throw badRequest("Explain why the ID was rejected.", { verification_remarks: "Remarks are required when rejecting." });
  }
  if (user.role === "organizer") {
    // Organizers may only verify IDs attached to applications for their own groups.
    const own = await ownGroupIds(user.id);
    const apps = await db.many("group_applications", { identity_document_id: doc.id });
    if (!apps.some((a) => own.includes(a.group_id))) throw forbidden("You can only verify IDs submitted to your own groups.");
  }
  const updated = await db.update("identity_documents", doc.id, {
    verification_status: body.verification_status,
    verification_remarks: body.verification_remarks || null,
    verified_by: user.id,
    verified_at: now(),
  });
  const verified = updated.verification_status === "verified";
  await log(user, `identity_document.${updated.verification_status}`, "identity_document", doc.id,
    `Marked ${await nameOf(doc.user_id)}'s ID as ${updated.verification_status}`);
  await notify(doc.user_id, "verification", verified ? "ID verified" : "ID rejected",
    verified ? "Your valid ID was verified." : `Your valid ID was rejected: ${updated.verification_remarks}`, "/member/profile");
  return identityDocumentView(updated);
}

// ------------------------------------------------------------------ uploads
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/heic", "image/heif", "application/pdf"];

function upload({ req, user }) {
  const { file } = parseMultipart(req);
  if (!file || typeof file === "string" || !file.data.length) throw badRequest("Choose a file to upload.", { file: "Choose a file." });
  if (file.data.length > MAX_BYTES) throw badRequest("Files must be 5 MB or smaller.", { file: "Max 5 MB." });
  if (!ALLOWED_TYPES.includes(file.mimeType)) throw badRequest("Upload a JPG, PNG or PDF file.", { file: "JPG, PNG or PDF only." });

  // Stored outside any public folder: ID images are sensitive.
  const safe = path.basename(file.filename).replace(/[^a-zA-Z0-9._-]/g, "_") || "file";
  const name = `${Date.now()}-${safe}`;
  const dir = path.join(UPLOAD_DIR, String(user.id));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), file.data);
  return { file_path: `/uploads/${user.id}/${name}`, original_name: file.filename, size: file.data.length, mime_type: file.mimeType };
}

// ------------------------------------------------------------- admin: users
async function listUsers({ query }) {
  let rows = await db.table("users");
  if (query.role) rows = rows.filter((u) => u.role === query.role);
  if (query.status) rows = rows.filter((u) => u.status === query.status);
  const views = await mapAsync(rows, adminUserRow);
  return search(views, query.search, ["full_name", "email", "phone", "city"]).sort(byNewest("created_at"));
}

async function getUser({ params }) {
  const u = await db.findById("users", params.id, "User");
  const memberships = await db.all(
    'SELECT m.*, g.name AS group_name FROM group_memberships m LEFT JOIN "groups" g ON g.id = m.group_id WHERE m.member_id = ? ORDER BY m.id',
    [u.id]
  );
  return {
    ...(await fullProfile(u)),
    memberships,
    groups_organized: await db.many("groups", { organizer_id: u.id }),
    identity_documents: await mapAsync(await db.many("identity_documents", { user_id: u.id }), identityDocumentView),
  };
}

async function createUser({ body, user: admin }) {
  requireFields(body, ["email", "password", "role", "first_name", "last_name", "phone", "city", "province"]);
  const email = String(body.email).trim().toLowerCase();
  if (!isEmail(email)) throw badRequest("Enter a valid email address.", { email: "Enter a valid email address." });
  if (!["admin", "organizer", "member"].includes(body.role)) throw badRequest("Invalid role.", { role: "Choose a role." });
  assertPassword(body.password, "password");
  validatePersonal({ ...body, zip_code: body.zip_code || "0000" }, { partial: true });
  if (await db.one("users", { email })) throw conflict("An account with this email already exists.");

  const personal = personalFrom(body);
  const created = await db.insert("users", {
    email, password_hash: await bcrypt.hash(String(body.password), 10), role: body.role, status: "active", status_reason: null,
    ...personal, nationality: personal.nationality || "Filipino", created_at: now(), updated_at: now(), last_login_at: null,
  });
  if (created.role === "admin") {
    await db.insert("admin_profiles", { user_id: created.id, position: body.position || "System Administrator", access_level: "full", created_at: now() });
  } else {
    await db.insert("member_profiles", {
      user_id: created.id, occupation: null, employer_or_business: null, monthly_income_range: null,
      emergency_contact_name: null, emergency_contact_phone: null, created_at: now(), updated_at: now(),
    });
  }
  if (created.role === "organizer") {
    await db.insert("organizer_profiles", {
      user_id: created.id, identity_document_id: null, display_name: body.display_name || fullName(created),
      preferred_location: created.city, expected_members: null, has_experience: false, experience_duration: null,
      groups_managed_count: 0, members_handled_count: 0, had_payment_problems: false, payment_problems_explanation: null,
      management_experience: "Account created directly by the System Administrator.", motivation: null,
      ensure_payment_plan: null, late_payment_plan: null, transparency_plan: null, dispute_plan: null,
      willing_to_keep_records: true, agrees_to_policies: true, proof_of_address_path: null, additional_documents_path: null,
      application_status: "approved", review_remarks: "Created by administrator", reviewed_by: admin.id, reviewed_at: now(),
      submitted_at: now(), updated_at: now(),
    });
  }
  await log(admin, "user.created", "user", created.id, `Created ${created.role} account for ${fullName(created)}`);
  return adminUserRow(created);
}

async function updateUser({ params, body, user: admin }) {
  const u = await db.findById("users", params.id, "User");
  const patch = {};
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!isEmail(email)) throw badRequest("Enter a valid email address.", { email: "Enter a valid email address." });
    const other = await db.one("users", { email });
    if (other && other.id !== u.id) throw conflict("Another account already uses this email.");
    patch.email = email;
  }
  validatePersonal(body, { partial: true });
  PERSONAL_FIELDS.forEach((f) => {
    if (body[f] !== undefined) patch[f] = body[f] === null ? "" : String(body[f]).trim();
  });
  if (body.role !== undefined && body.role !== u.role) {
    if (!["admin", "organizer", "member"].includes(body.role)) throw badRequest("Invalid role.", { role: "Choose a role." });
    if (u.id === admin.id) throw unprocessable("You cannot change your own role.");
    if (u.role === "organizer") {
      const running = await db.get(
        "SELECT COUNT(*) AS n FROM \"groups\" WHERE organizer_id = ? AND status IN ('forming','active')",
        [u.id]
      );
      if (running.n) throw unprocessable("This organizer still manages forming or active groups.");
    }
    patch.role = body.role;
  }
  const updated = await db.update("users", u.id, { ...patch, updated_at: now() });
  await log(admin, "user.updated", "user", u.id, `Updated account details of ${fullName(updated)}`);
  return adminUserRow(updated);
}

async function setUserStatus({ params, body, user: admin }) {
  const u = await db.findById("users", params.id, "User");
  if (!ACCOUNT_STATUSES.includes(body.status)) throw badRequest("Invalid status.", { status: "Choose a valid status." });
  if (u.id === admin.id) throw unprocessable("You cannot change the status of your own account.");
  if (body.status !== "active" && !body.reason) throw badRequest("Give a reason for this change.", { reason: "A reason is required." });
  const updated = await db.update("users", u.id, {
    status: body.status,
    status_reason: body.status === "active" ? null : body.reason,
    updated_at: now(),
  });
  await log(admin, "user.status_changed", "user", u.id, `Set ${fullName(u)}'s account to ${body.status}${body.reason ? `: ${body.reason}` : ""}`);
  if (body.status === "active") await notify(u.id, "system", "Account reactivated", "Your CircuFund account is active again.", null);
  return adminUserRow(updated);
}

async function deleteUser({ params, user: admin }) {
  const u = await db.findById("users", params.id, "User");
  if (u.id === admin.id) throw unprocessable("You cannot delete your own account.");
  const records = await db.get(
    `SELECT (SELECT COUNT(*) FROM payment_transactions WHERE member_id = ?)
          + (SELECT COUNT(*) FROM group_memberships WHERE member_id = ?)
          + (SELECT COUNT(*) FROM "groups" WHERE organizer_id = ?) AS n`,
    [u.id, u.id, u.id]
  );
  if (records.n) throw conflict("This account has group or financial records and cannot be deleted. Deactivate it instead.");

  // Keep other people's records valid: clear "reviewed/verified by" links to this account.
  await db.run("UPDATE identity_documents SET verified_by = NULL WHERE verified_by = ? AND user_id <> ?", [u.id, u.id]);
  await db.run("UPDATE group_applications SET reviewed_by = NULL WHERE reviewed_by = ?", [u.id]);
  await db.run("UPDATE organizer_profiles SET reviewed_by = NULL WHERE reviewed_by = ?", [u.id]);
  await db.remove("group_applications", { applicant_id: u.id });
  await db.remove("organizer_profiles", { user_id: u.id });
  await db.remove("identity_documents", { user_id: u.id });
  await db.remove("member_profiles", { user_id: u.id });
  await db.remove("admin_profiles", { user_id: u.id });
  await db.remove("notifications", { user_id: u.id });
  await db.remove("users", { id: u.id });
  await log(admin, "user.deleted", "user", u.id, `Deleted the account of ${fullName(u)}`);
  return { id: u.id, deleted: true };
}

module.exports = {
  identityDocumentView, createIdentityDocument,
  getMe, updateMe, myIdentityDocuments, submitIdentityDocument, verifyIdentityDocument, upload,
  listUsers, getUser, createUser, updateUser, setUserStatus, deleteUser,
};
