// CircuFund API entry point: load .env, prepare the SQLite database, start Express.

require("dotenv").config({ quiet: true });

const { createApp } = require("./src/app");
const { initDatabase } = require("./src/database/init");
const db = require("./src/config/database");

const PORT = Number(process.env.PORT) || 3001;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is missing. Copy .env.example to .env and set a long random secret.");
    process.exit(1);
  }
  await initDatabase();
  const server = createApp().listen(PORT, () => {
    console.log(`CircuFund API listening on http://localhost:${PORT} (database: ${db.DB_PATH})`);
  });

  const shutdown = () => server.close(() => db.close().finally(() => process.exit(0)));
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((error) => {
  console.error("Failed to start the CircuFund API:", error);
  process.exit(1);
});
