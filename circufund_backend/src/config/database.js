const path = require("path");
const fs = require("fs");
const sqlite3 = require("sqlite3");
const { notFound } = require("../utils/errors");

const ROOT = path.resolve(__dirname, "..", "..");
const DB_PATH = path.resolve(ROOT, process.env.DB_PATH || "./src/database/circufund.db");

// Every INTEGER(bool) column in the schema.
const BOOL_COLUMNS = new Set([
  "has_experience", "had_payment_problems", "willing_to_keep_records", "agrees_to_policies",
  "allows_savings", "is_finalized", "participates_paluwagan", "participates_savings",
  "reused_verified_id", "agreed_to_rules", "is_locked", "is_read",
]);

let db = null;

function connect() {
  if (db) return Promise.resolve(db);
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  return new Promise((resolve, reject) => {
    const conn = new sqlite3.Database(DB_PATH, (err) => {
      if (err) return reject(err);
      db = conn;
      conn.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;", (e) =>
        e ? reject(e) : resolve(conn)
      );
    });
  });
}

function close() {
  if (!db) return Promise.resolve();
  const conn = db;
  db = null;
  return new Promise((resolve, reject) => conn.close((err) => (err ? reject(err) : resolve())));
}

function fromRow(row) {
  if (!row) return row;
  const out = {};
  Object.keys(row).forEach((key) => {
    out[key] = BOOL_COLUMNS.has(key) && row[key] !== null ? Boolean(row[key]) : row[key];
  });
  return out;
}

const toDb = (value) => (typeof value === "boolean" ? (value ? 1 : 0) : value === undefined ? null : value);
const q = (name) => `"${name}"`;

// ------------------------------------------------------------------ raw SQL
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params.map(toDb), function done(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params.map(toDb), (err, row) => (err ? reject(err) : resolve(fromRow(row))));
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params.map(toDb), (err, rows) => (err ? reject(err) : resolve(rows.map(fromRow))));
  });
}

function exec(sql) {
  return new Promise((resolve, reject) => db.exec(sql, (err) => (err ? reject(err) : resolve())));
}

// ------------------------------------------------------------ table helpers
function whereClause(where = {}) {
  const keys = Object.keys(where);
  if (!keys.length) return { sql: "", params: [] };
  return {
    sql: ` WHERE ${keys.map((k) => (where[k] === null ? `${k} IS NULL` : `${k} = ?`)).join(" AND ")}`,
    params: keys.filter((k) => where[k] !== null).map((k) => where[k]),
  };
}

/** Every row of a table, oldest first. */
function table(name) {
  return all(`SELECT * FROM ${q(name)} ORDER BY id`);
}

/** Rows matching simple equality conditions, oldest first. */
function many(name, where) {
  const w = whereClause(where);
  return all(`SELECT * FROM ${q(name)}${w.sql} ORDER BY id`, w.params);
}

/** First row matching simple equality conditions, or undefined. */
function one(name, where) {
  const w = whereClause(where);
  return get(`SELECT * FROM ${q(name)}${w.sql} ORDER BY id LIMIT 1`, w.params);
}

async function findById(name, id, label) {
  const n = Number(id);
  const row = Number.isInteger(n) ? await get(`SELECT * FROM ${q(name)} WHERE id = ?`, [n]) : undefined;
  if (!row) throw notFound(label);
  return row;
}

async function insert(name, row) {
  const keys = Object.keys(row);
  const sql = `INSERT INTO ${q(name)} (${keys.join(", ")}) VALUES (${keys.map(() => "?").join(", ")})`;
  const { lastID } = await run(sql, keys.map((k) => row[k]));
  return get(`SELECT * FROM ${q(name)} WHERE id = ?`, [row.id || lastID]);
}

/** Update columns of one row and return the updated row. */
async function update(name, id, patch) {
  const keys = Object.keys(patch);
  if (keys.length) {
    await run(`UPDATE ${q(name)} SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`, [...keys.map((k) => patch[k]), id]);
  }
  return get(`SELECT * FROM ${q(name)} WHERE id = ?`, [id]);
}

async function remove(name, where) {
  const w = whereClause(where);
  if (!w.sql) throw new Error("remove() needs a condition");
  return run(`DELETE FROM ${q(name)}${w.sql}`, w.params);
}

// ------------------------------------------------- one request at a time
let chain = Promise.resolve();

/**
 * Run `fn` after every earlier request has finished. With `write = true` it runs
 * inside a transaction that is rolled back if `fn` throws.
 */
function exclusive(write, fn) {
  const job = chain.then(async () => {
    if (!write) return fn();
    await exec("BEGIN IMMEDIATE");
    try {
      const result = await fn();
      await exec("COMMIT");
      return result;
    } catch (error) {
      await exec("ROLLBACK").catch(() => {});
      throw error;
    }
  });
  chain = job.catch(() => {});
  return job;
}

module.exports = {
  DB_PATH, connect, close, run, get, all, exec, table, many, one, findById, insert, update, remove, exclusive,
};
