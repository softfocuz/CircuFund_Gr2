// Creates a System Administrator account (users row + admin_profiles row).
// Used by `npm run create-admin` and by the optional ADMIN_* bootstrap in .env.

const bcrypt = require("bcryptjs");
const db = require("../config/database");
const { isEmail, isPhMobile, isZip, passwordProblems } = require("../utils/validators");
const { now } = require("../utils/helpers");

async function createAdmin(input) {
  const email = String(input.email || "").trim().toLowerCase();
  if (!isEmail(email)) throw new Error("Enter a valid email address.");
  const problems = passwordProblems(input.password);
  if (problems.length) throw new Error(`Password needs ${problems.join(", ")}.`);
  if (!String(input.first_name || "").trim() || !String(input.last_name || "").trim()) {
    throw new Error("First name and last name are required.");
  }
  if (input.phone && !isPhMobile(input.phone)) throw new Error("Use a PH mobile number like 09171234567.");
  if (input.zip_code && !isZip(input.zip_code)) throw new Error("ZIP code must be 4 digits.");
  if (await db.one("users", { email })) throw new Error("An account with this email already exists.");

  const stamp = now();
  const password_hash = await bcrypt.hash(String(input.password), 10);
  await db.exec("BEGIN IMMEDIATE");
  try {
    const user = await db.insert("users", {
      email,
      password_hash,
      role: "admin",
      status: "active",
      status_reason: null,
      first_name: String(input.first_name).trim(),
      middle_name: input.middle_name ? String(input.middle_name).trim() : null,
      last_name: String(input.last_name).trim(),
      birth_date: input.birth_date || null,
      sex: input.sex || "",
      civil_status: input.civil_status || "",
      nationality: "Filipino",
      phone: input.phone || "",
      house_no: null,
      street: null,
      barangay: input.barangay || "",
      city: input.city || "",
      province: input.province || "",
      zip_code: input.zip_code || "",
      created_at: stamp,
      updated_at: stamp,
      last_login_at: null,
    });
    await db.insert("admin_profiles", {
      user_id: user.id, position: "System Administrator", access_level: "full", created_at: stamp,
    });
    await db.exec("COMMIT");
    return user;
  } catch (error) {
    await db.exec("ROLLBACK").catch(() => {});
    throw error;
  }
}

module.exports = { createAdmin };
