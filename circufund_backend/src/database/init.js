const fs = require("fs");
const path = require("path");
const db = require("../config/database");
const { createAdmin } = require("./adminAccount");

async function createSchema() {
  await db.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  await addMissingColumns();
}

/** CREATE TABLE IF NOT EXISTS never changes a table that already exists, so newer columns are added here. */
async function addMissingColumns() {
  const columns = (await db.all("PRAGMA table_info(users)")).map((c) => c.name);
  if (!columns.includes("profile_picture_path")) {
    await db.exec("ALTER TABLE users ADD COLUMN profile_picture_path TEXT");
  }
}

async function keepDatabaseFileUpToDate() {
  await db.exec("PRAGMA journal_mode = DELETE").catch(() => {});
  const row = await db.get("PRAGMA journal_mode").catch(() => null);
  if (row && String(row.journal_mode).toLowerCase() === "wal") {
    await db.exec("PRAGMA wal_checkpoint(TRUNCATE)").catch(() => {});
  }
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
  await keepDatabaseFileUpToDate();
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