// npm run create-admin — create a System Administrator account.
//
// Interactive:      npm run create-admin
// Non-interactive:  npm run create-admin -- --email you@example.com --password "Secret123" --first Juan --last "Dela Cruz"

require("dotenv").config({ quiet: true });
const readline = require("readline");
const db = require("../config/database");
const { initDatabase } = require("./init");
const { createAdmin } = require("./adminAccount");

function args() {
  const out = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      const next = argv[i + 1];
      out[argv[i].slice(2)] = next !== undefined && !next.startsWith("--") ? argv[(i += 1)] : "";
    }
  }
  return out;
}

function ask(rl, question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    if (!hidden) return rl.question(question, resolve);
    const original = rl._writeToOutput;
    process.stdout.write(question);
    rl._writeToOutput = () => {};
    rl.question("", (answer) => {
      rl._writeToOutput = original;
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

(async () => {
  await initDatabase({ log: false });
  const a = args();
  const input = { email: a.email, password: a.password, first_name: a.first, last_name: a.last, phone: a.phone };

  if (!input.email || !input.password || !input.first_name || !input.last_name) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    input.first_name = input.first_name || (await ask(rl, "First name: "));
    input.last_name = input.last_name || (await ask(rl, "Last name: "));
    input.email = input.email || (await ask(rl, "Email: "));
    input.password = input.password || (await ask(rl, "Password (8+ chars, a letter and a number): ", { hidden: true }));
    rl.close();
  }

  const admin = await createAdmin(input);
  console.log(`System Administrator created: ${admin.email}`);
  await db.close();
})().catch(async (error) => {
  console.error(`Could not create the administrator: ${error.message}`);
  await db.close().catch(() => {});
  process.exit(1);
});
