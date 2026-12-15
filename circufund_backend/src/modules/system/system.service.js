// Notifications, the system activity log and role-based dashboard summaries.

const db = require("../../config/database");
const { forbidden } = require("../../utils/errors");
const { byNewest, groupView, mapAsync, nameOf, search, sum, transactionView } = require("../../utils/helpers");
const { cycleDueDate, todayISO } = require("../../utils/dates");

async function withActorName(a) {
  return { ...a, actor_name: a.actor_id ? await nameOf(a.actor_id) : "System" };
}

// ------------------------------------------------------------ dashboards
async function adminSummary() {
  const users = await db.table("users");
  const groups = await db.table("groups");
  const wallets = await db.table("group_wallets");
  const profiles = await db.table("organizer_profiles");
  const month = todayISO().slice(0, 7);
  const monthTx = (await db.table("payment_transactions")).filter((tx) => tx.created_at.slice(0, 7) === month);
  const recent = (await db.all("SELECT * FROM activity_logs ORDER BY created_at DESC, id ASC LIMIT 8"));
  const pendingProfiles = profiles.filter((p) => p.application_status === "pending");
  return {
    users: {
      total: users.length,
      admins: users.filter((u) => u.role === "admin").length,
      organizers: users.filter((u) => u.role === "organizer").length,
      members: users.filter((u) => u.role === "member").length,
      suspended: users.filter((u) => u.status === "suspended").length,
      deactivated: users.filter((u) => u.status === "deactivated").length,
    },
    pending_organizer_applications: pendingProfiles.length,
    groups: {
      total: groups.length,
      forming: groups.filter((g) => g.status === "forming").length,
      active: groups.filter((g) => g.status === "active").length,
      completed: groups.filter((g) => g.status === "completed").length,
      cancelled: groups.filter((g) => g.status === "cancelled").length,
    },
    total_group_funds: sum(wallets, "balance"),
    locked_wallets: wallets.filter((w) => w.is_locked).length,
    total_personal_savings: sum(await db.table("savings_accounts"), "balance"),
    transactions_this_month: {
      count: monthTx.length,
      completed_amount: sum(monthTx.filter((tx) => tx.status === "completed")),
      failed: monthTx.filter((tx) => tx.status === "failed").length,
    },
    recent_activity: await mapAsync(recent, withActorName),
    organizer_applications: await mapAsync(pendingProfiles, async (p) => ({
      id: p.id, applicant_name: await nameOf(p.user_id), preferred_location: p.preferred_location, submitted_at: p.submitted_at,
    })),
  };
}

async function organizerSummary(user) {
  const groups = await db.many("groups", { organizer_id: user.id });
  const ids = groups.map((g) => g.id);
  const mine = (rows) => rows.filter((r) => ids.includes(r.group_id));
  const tx = mine(await db.table("payment_transactions"));
  const wallets = mine(await db.table("group_wallets"));
  const upcoming = mine(await db.table("payouts"))
    .filter((p) => ["queued", "processing"].includes(p.status))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
    .slice(0, 5);
  return {
    groups: {
      total: groups.length,
      forming: groups.filter((g) => g.status === "forming").length,
      active: groups.filter((g) => g.status === "active").length,
    },
    active_members: mine(await db.table("group_memberships")).filter((m) => m.status === "active").length,
    pending_applications: mine(await db.table("group_applications")).filter((a) => a.status === "pending").length,
    pending_payments: tx.filter((t) => ["contribution", "savings_deposit"].includes(t.transaction_type) && t.status === "pending").length,
    pending_withdrawals: mine(await db.table("withdrawal_requests")).filter((w) => ["pending", "approved"].includes(w.status)).length,
    total_group_funds: sum(wallets, "balance"),
    locked_wallets: wallets.filter((w) => w.is_locked).length,
    upcoming_payouts: await mapAsync(upcoming, async (p) => ({
      ...p, member_name: await nameOf(p.member_id), group_name: groups.find((g) => g.id === p.group_id).name,
    })),
    my_groups: await mapAsync(groups, groupView),
    recent_transactions: await mapAsync(tx.slice().sort(byNewest("created_at")).slice(0, 6), transactionView),
  };
}

async function memberSummary(user) {
  const memberships = await db.many("group_memberships", { member_id: user.id });
  const myTx = await db.many("payment_transactions", { member_id: user.id });
  const groups = await db.table("groups");
  const today = todayISO();
  const upcoming = [];
  for (const m of memberships.filter((x) => x.status === "active" && x.participates_paluwagan)) {
    const g = groups.find((x) => x.id === m.group_id);
    if (!g || g.status !== "active") continue;
    const paid = (await db.all(
      `SELECT c.cycle_number FROM contributions c JOIN payment_transactions t ON t.id = c.transaction_id
       WHERE c.membership_id = ? AND t.status IN ('pending','completed')`,
      [m.id]
    )).map((c) => c.cycle_number);
    for (let n = 1; n <= g.duration_cycles; n += 1) {
      if (!paid.includes(n)) {
        const due = cycleDueDate(g.start_date, g.contribution_frequency, n);
        upcoming.push({ group_id: g.id, group_name: g.name, cycle_number: n, due_date: due, amount: g.contribution_amount, overdue: due < today });
        break;
      }
    }
  }
  const nextPayout = (await db.all("SELECT * FROM payouts WHERE member_id = ? AND status IN ('queued','processing') ORDER BY id", [user.id]))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];
  const apps = await db.many("group_applications", { applicant_id: user.id });
  return {
    groups_joined: memberships.filter((m) => m.status === "active").length,
    awaiting_acceptance: memberships.filter((m) => m.status === "awaiting_acceptance").length,
    total_contributed: sum(myTx.filter((t) => t.transaction_type === "contribution" && t.status === "completed")),
    pending_verification: myTx.filter((t) => t.status === "pending" && ["contribution", "savings_deposit"].includes(t.transaction_type)).length,
    personal_savings: sum(await db.many("savings_accounts", { member_id: user.id }), "balance"),
    payouts_received: sum(myTx.filter((t) => t.transaction_type === "payout" && t.status === "completed")),
    applications: {
      pending: apps.filter((a) => a.status === "pending").length,
      approved: apps.filter((a) => a.status === "approved").length,
      rejected: apps.filter((a) => a.status === "rejected").length,
    },
    upcoming_dues: upcoming.sort((a, b) => a.due_date.localeCompare(b.due_date)),
    next_payout: nextPayout ? { ...nextPayout, group_name: groups.find((g) => g.id === nextPayout.group_id).name } : null,
    recent_transactions: await mapAsync(myTx.slice().sort(byNewest("created_at")).slice(0, 6), transactionView),
  };
}

function dashboardSummary({ user }) {
  if (user.role === "admin") return adminSummary();
  if (user.role === "organizer") return organizerSummary(user);
  return memberSummary(user);
}

// ---------------------------------------------------------- notifications
async function listNotifications({ user, query }) {
  let rows = await db.many("notifications", { user_id: user.id });
  if (query.status === "unread") rows = rows.filter((n) => !n.is_read);
  if (query.status === "read") rows = rows.filter((n) => n.is_read);
  return rows.sort(byNewest("created_at"));
}

async function markAllRead({ user }) {
  const { changes } = await db.run("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [user.id]);
  return { updated: changes };
}

async function markRead({ params, user }) {
  const n = await db.findById("notifications", params.id, "Notification");
  if (n.user_id !== user.id) throw forbidden();
  return db.update("notifications", n.id, { is_read: true });
}

async function deleteNotification({ params, user }) {
  const n = await db.findById("notifications", params.id, "Notification");
  if (n.user_id !== user.id) throw forbidden();
  await db.remove("notifications", { id: n.id });
  return { id: n.id, deleted: true };
}

// ------------------------------------------------------------ activity log
async function activityLogs({ query }) {
  let rows = await mapAsync(await db.table("activity_logs"), withActorName);
  if (query.actor_role) rows = rows.filter((a) => a.actor_role === query.actor_role);
  if (query.module) rows = rows.filter((a) => a.action.split(".")[0] === query.module);
  if (query.from) rows = rows.filter((a) => a.created_at.slice(0, 10) >= query.from);
  if (query.to) rows = rows.filter((a) => a.created_at.slice(0, 10) <= query.to);
  return search(rows, query.search, ["actor_name", "description", "action"]).sort(byNewest("created_at"));
}

module.exports = { dashboardSummary, listNotifications, markAllRead, markRead, deleteNotification, activityLogs };
