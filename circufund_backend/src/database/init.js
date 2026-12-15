// Creates the tables (idempotent). The database starts EMPTY: there is no demo data.
// The first System Administrator is created with `npm run create-admin`, or
// automatically on start when ADMIN_EMAIL and ADMIN_PASSWORD are set in .env.

const fs = require("fs");
const path = require("path");
const db = require("../config/database");
const { createAdmin } = require("./adminAccount");

async function createSchema() {
  await db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
}

/** Create the first admin from .env when the database has none yet. */
async function bootstrapAdminFromEnv({ log = true } = {}) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return null;
  const { n } = await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'");
  if (n > 0) return null;
  const admin = await createAdmin({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    first_name: process.env.ADMIN_FIRST_NAME || "System",
    last_name: process.env.ADMIN_LAST_NAME || "Administrator",
  });
  if (log) console.log(`Created the first System Administrator: ${admin.email}`);
  return admin;
}

/** Open the database and create any missing tables. */
async function initDatabase({ log = true } = {}) {
  await db.connect();
  await createSchema();
  await bootstrapAdminFromEnv({ log });
  if (log) {
    const { n } = await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'");
    if (n === 0) {
      console.log("No System Administrator exists yet. Run `npm run create-admin` to create one.");
    }
  }
}

module.exports = { initDatabase };
