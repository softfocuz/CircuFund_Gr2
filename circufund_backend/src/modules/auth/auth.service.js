const bcrypt = require("bcryptjs");
const db = require("../../config/database");
const { badRequest, conflict, HttpError } = require("../../utils/errors");
const { log, now, publicUser, requireFields } = require("../../utils/helpers");
const { isEmail, isPhMobile, isZip, passwordProblems } = require("../../utils/validators");
const { signToken } = require("../../middleware/auth");

const PERSONAL_FIELDS = [
  "first_name", "middle_name", "last_name", "birth_date", "sex", "civil_status", "nationality",
  "phone", "house_no", "street", "barangay", "city", "province", "zip_code",
];

function validatePersonal(body, { partial = false } = {}) {
  const details = {};
  if (!partial || body.phone !== undefined) if (!isPhMobile(body.phone)) details.phone = "Use a PH mobile number like 09171234567.";
  if (!partial || body.zip_code !== undefined) if (!isZip(body.zip_code)) details.zip_code = "ZIP code must be 4 digits.";
  if (body.birth_date) {
    const age = (Date.now() - new Date(body.birth_date).getTime()) / (365.25 * 86400000);
    if (Number.isNaN(age) || age < 18) details.birth_date = "You must be at least 18 years old.";
  }
  if (Object.keys(details).length) throw badRequest("Some details are invalid.", details);
}

/** Personal fields from a request body, trimmed, "" when missing. */
function personalFrom(body) {
  const personal = {};
  PERSONAL_FIELDS.forEach((f) => {
    personal[f] = body[f] !== undefined && body[f] !== null ? String(body[f]).trim() : "";
  });
  return personal;
}

/** The user object the frontend keeps in AuthContext. */
async function sessionPayload(user) {
  const profile = await db.one("organizer_profiles", { user_id: user.id });
  return { ...publicUser(user), organizer_application_status: profile ? profile.application_status : null };
}

function assertPassword(password, field) {
  const problems = passwordProblems(password);
  if (problems.length) throw badRequest(`Password needs ${problems.join(", ")}.`, { [field]: `Needs ${problems.join(", ")}.` });
}

async function register({ body }) {
  requireFields(body, ["email", "password", "first_name", "last_name", "birth_date", "sex", "phone", "barangay", "city", "province", "zip_code"]);
  const email = String(body.email).trim().toLowerCase();
  if (!isEmail(email)) throw badRequest("Enter a valid email address.", { email: "Enter a valid email address." });
  assertPassword(body.password, "password");
  validatePersonal(body);
  if (await db.one("users", { email })) throw conflict("An account with this email already exists.");

  const personal = personalFrom(body);
  const user = await db.insert("users", {
    email,
    password_hash: await bcrypt.hash(String(body.password), 10),
    role: "member",
    status: "active",
    status_reason: null,
    ...personal,
    nationality: personal.nationality || "Filipino",
    civil_status: personal.civil_status || "single",
    created_at: now(),
    updated_at: now(),
    last_login_at: now(),
  });
  await db.insert("member_profiles", {
    user_id: user.id,
    occupation: body.occupation || null,
    employer_or_business: null,
    monthly_income_range: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
    created_at: now(),
    updated_at: now(),
  });
  await log(user, "auth.registered", "user", user.id, `${user.first_name} ${user.last_name} registered an account`);
  return { token: signToken(user), user: await sessionPayload(user) };
}

async function login({ body }) {
  requireFields(body, ["email", "password"]);
  const found = await db.one("users", { email: String(body.email).trim().toLowerCase() });
  if (!found || !(await bcrypt.compare(String(body.password), found.password_hash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
  }
  if (found.status !== "active") {
    throw new HttpError(403, "ACCOUNT_INACTIVE", `Your account is ${found.status}. ${found.status_reason || "Contact the System Administrator."}`);
  }
  const user = await db.update("users", found.id, { last_login_at: now() });
  await log(user, "auth.login", "user", user.id, "Signed in");
  return { token: signToken(user), user: await sessionPayload(user) };
}

async function logout({ user }) {
  // Tokens are stateless; the frontend deletes its copy.
  await log(user, "auth.logout", "user", user.id, "Signed out");
  return { message: "Signed out." };
}

function me({ user }) {
  return sessionPayload(user);
}

async function changePassword({ body, user }) {
  requireFields(body, ["current_password", "new_password"]);
  if (!(await bcrypt.compare(String(body.current_password), user.password_hash))) {
    throw badRequest("Current password is incorrect.", { current_password: "Current password is incorrect." });
  }
  assertPassword(body.new_password, "new_password");
  if (body.new_password === body.current_password) {
    throw badRequest("Choose a password different from the current one.", { new_password: "Must be different from the current password." });
  }
  await db.update("users", user.id, { password_hash: await bcrypt.hash(String(body.new_password), 10), updated_at: now() });
  await log(user, "auth.password_changed", "user", user.id, "Changed account password");
  return { message: "Password updated." };
}

module.exports = {
  PERSONAL_FIELDS, validatePersonal, personalFrom, sessionPayload, assertPassword,
  register, login, logout, me, changePassword,
};
