// npm run db:reset — delete the SQLite file and recreate it EMPTY (tables only).
// This erases every user, group and transaction. Stop the server first, then run
// `npm run create-admin` (or set ADMIN_EMAIL / ADMIN_PASSWORD in .env) to make a new admin.

require("dotenv").config({ quiet: true });
const fs = require("fs");
const db = require("../config/database");
const { initDatabase } = require("./init");

(async () => {
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(`${db.DB_PATH}${suffix}`, { force: true });
  await initDatabase();
  await db.close();
  console.log(`Database reset (empty): ${db.DB_PATH}`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
