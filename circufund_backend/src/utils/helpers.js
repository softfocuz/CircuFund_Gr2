// Shared business helpers used by the modules: audit log, notifications, the
// transaction ledger, group access rules and the JSON "views" the frontend reads.
// Each one mirrors the function of the same name in the frontend's src/mock/helpers.js.

const db = require("../config/database");
const { badRequest, forbidden } = require("./errors");
const { cycleDueDate, nowISO } = require("./dates");

const now = nowISO;

// ------------------------------------------------------------------ users
const fullName = (u) => (u ? `${u.first_name} ${u.last_name}` : "Unknown user");

function userById(id) {
  if (id === null || id === undefined) return Promise.resolve(undefined);
  return db.one("users", { id: Number(id) });
}

/** Public representation of a user. Never includes password_hash. */
function publicUser(u) {
  if (!u) return null;
  const { password_hash: _ignored, ...rest } = u;
  return { ...rest, full_name: fullName(u) };
}

function userSummary(u) {
  if (!u) return null;
  return { id: u.id, full_name: fullName(u), email: u.email, phone: u.phone, role: u.role, status: u.status, city: u.city, province: u.province };
}

async function nameOf(id) {
  return fullName(await userById(id));
}

// ------------------------------------------------------- audit + notifications
function log(actor, action, entityType, entityId, description) {
  return db.insert("activity_logs", {
    actor_id: actor ? actor.id : null,
    actor_role: actor ? actor.role : "system",
    action,
    entity_type: entityType,
    entity_id: entityId === undefined ? null : entityId,
    description,
    created_at: now(),
  });
}

function notify(userId, type, title, message, link) {
  return db.insert("notifications", { user_id: userId, type, title, message, link: link || null, is_read: false, created_at: now() });
}

async function notifyAdmins(type, title, message, link) {
  const admins = await db.many("users", { role: "admin", status: "active" });
  for (const u of admins) await notify(u.id, type, title, message, link);
}

// ------------------------------------------------------------------ ledger
function referenceNo(id) {
  return `CF-${new Date().getFullYear()}-${String(id).padStart(6, "0")}`;
}

/** Insert one payment_transactions row and give it its CF-YYYY-NNNNNN reference. */
async function createTransaction(row) {
  const draft = await db.insert("payment_transactions", {
    reference_no: `TMP-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    savings_account_id: null,
    external_reference: null,
    failure_reason: null,
    notes: null,
    processed_by: null,
    processed_at: null,
    created_at: now(),
    ...row,
  });
  return db.update("payment_transactions", draft.id, { reference_no: referenceNo(draft.id) });
}

// ------------------------------------------------------------------ groups
const walletOf = (groupId) => db.one("group_wallets", { group_id: Number(groupId) });
const rulesOf = (groupId) => db.one("group_rules", { group_id: Number(groupId) });

function seatedMemberships(groupId) {
  return db.all(
    "SELECT * FROM group_memberships WHERE group_id = ? AND status IN ('active','awaiting_acceptance') ORDER BY id",
    [Number(groupId)]
  );
}

async function paluwaganSeats(groupId) {
  return (await seatedMemberships(groupId)).filter((m) => m.participates_paluwagan);
}

function membershipOf(userId, groupId) {
  return db.one("group_memberships", { member_id: Number(userId), group_id: Number(groupId) });
}

async function groupView(g) {
  const organizer = await userById(g.organizer_id);
  const seats = (await paluwaganSeats(g.id)).length;
  const active = await db.many("group_memberships", { group_id: g.id, status: "active" });
  const wallet = await walletOf(g.id);
  const rules = await rulesOf(g.id);
  const profile = await db.one("organizer_profiles", { user_id: g.organizer_id });
  const pending = await db.get(
    "SELECT COUNT(*) AS n FROM group_applications WHERE group_id = ? AND status = 'pending'",
    [g.id]
  );
  return {
    ...g,
    organizer_name: fullName(organizer),
    organizer_display_name: profile ? profile.display_name : fullName(organizer),
    member_count: seats,
    active_member_count: active.length,
    savers_count: active.filter((m) => m.participates_savings).length,
    open_slots: Math.max(g.max_members - seats, 0),
    payout_amount: g.contribution_amount * g.max_members,
    wallet_balance: wallet ? wallet.balance : 0,
    wallet_locked: wallet ? wallet.is_locked : false,
    rules_finalized: rules ? rules.is_finalized : false,
    end_date: cycleDueDate(g.start_date, g.contribution_frequency, g.duration_cycles),
    pending_applications: pending.n,
  };
}

/**
 * Read access: the group's organizer and System Administrators.
 * Write access: only the group's organizer (admins monitor, they do not run groups),
 * unless `adminAllowed` is set for admin-level actions such as cancelling a group.
 */
function assertGroupAccess(user, group, { write = false, adminAllowed = false } = {}) {
  if (user.role === "organizer" && group.organizer_id === user.id) return;
  if (user.role === "admin" && (!write || adminAllowed)) return;
  throw forbidden("Only the organizer of this group can do this.");
}

/** Load a group and require that the signed-in user is its organizer. */
async function ownGroupGuard(user, groupId) {
  const g = await db.findById("groups", groupId, "Group");
  assertGroupAccess(user, g, { write: true });
  return g;
}

async function canViewGroupFinances(user, group) {
  if (user.role === "admin") return true;
  if (user.role === "organizer" && group.organizer_id === user.id) return true;
  const m = await membershipOf(user.id, group.id);
  return Boolean(m && m.status === "active");
}

/** IDs of the groups an organizer runs. */
async function ownGroupIds(userId) {
  return (await db.all('SELECT id FROM "groups" WHERE organizer_id = ?', [userId])).map((g) => g.id);
}

async function transactionView(tx) {
  const member = await userById(tx.member_id);
  const group = await db.one("groups", { id: tx.group_id });
  const contribution = tx.transaction_type === "contribution" ? await db.one("contributions", { transaction_id: tx.id }) : null;
  const payout = tx.transaction_type === "payout" ? await db.one("payouts", { transaction_id: tx.id }) : null;
  const withdrawal = tx.transaction_type === "withdrawal" ? await db.one("withdrawal_requests", { transaction_id: tx.id }) : null;
  return {
    ...tx,
    member_name: fullName(member),
    group_name: group ? group.name : "—",
    recorded_by_name: await nameOf(tx.recorded_by),
    processed_by_name: tx.processed_by ? await nameOf(tx.processed_by) : null,
    cycle_number: contribution ? contribution.cycle_number : payout ? payout.cycle_number : null,
    penalty_amount: contribution ? contribution.penalty_amount : 0,
    withdrawal_request_id: withdrawal ? withdrawal.id : null,
    payout_id: payout ? payout.id : null,
  };
}

// -------------------------------------------------------------- validation
function requireFields(body, fields) {
  const details = {};
  fields.forEach((f) => {
    const v = body ? body[f] : undefined;
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) details[f] = "This field is required.";
  });
  if (Object.keys(details).length) throw badRequest("Please complete the required fields.", details);
}

function requirePositiveInt(value, field) {
  if (!Number.isInteger(value) || value <= 0) throw badRequest(`${field} must be a positive amount in centavos.`, { [field]: "Enter a valid amount." });
}

// ------------------------------------------------------------ list helpers
function search(rows, q, fields) {
  if (!q) return rows;
  const needle = String(q).toLowerCase();
  return rows.filter((r) => fields.some((f) => String(r[f] ?? "").toLowerCase().includes(needle)));
}

const byNewest = (field) => (a, b) => String(b[field] || "").localeCompare(String(a[field] || ""));

/** Sequential async map (keeps queries in order on the single connection). */
async function mapAsync(rows, fn) {
  const out = [];
  for (const row of rows) out.push(await fn(row));
  return out;
}

const sum = (rows, field = "amount") => rows.reduce((s, r) => s + (r[field] || 0), 0);

module.exports = {
  now, fullName, userById, publicUser, userSummary, nameOf,
  log, notify, notifyAdmins, createTransaction,
  walletOf, rulesOf, seatedMemberships, paluwaganSeats, membershipOf, groupView,
  assertGroupAccess, ownGroupGuard, canViewGroupFinances, ownGroupIds, transactionView,
  requireFields, requirePositiveInt, search, byNewest, mapAsync, sum,
};
