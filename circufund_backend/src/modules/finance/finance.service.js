// Group wallets, contributions, personal savings, withdrawals, payouts and the
// payment-transaction ledger. Each entity keeps its own status family.
// Amounts are always computed on the server, in integer centavos.

const db = require("../../config/database");
const { badRequest, conflict, forbidden, unprocessable } = require("../../utils/errors");
const {
  assertGroupAccess, byNewest, canViewGroupFinances, createTransaction, fullName, log, mapAsync, membershipOf,
  nameOf, notify, now, ownGroupGuard, ownGroupIds, requireFields, requirePositiveInt, rulesOf, search,
  transactionView, userById, walletOf,
} = require("../../utils/helpers");
const { cycleDueDate, daysBetween, todayISO } = require("../../utils/dates");
const { formatPeso } = require("../../utils/money");

const METHODS = ["gcash", "maya", "bank_transfer", "cash"];

function validateMethod(body) {
  if (!METHODS.includes(body.payment_method)) throw badRequest("Choose a payment method.", { payment_method: "Required." });
  if (body.payment_method !== "cash" && !body.external_reference) {
    throw badRequest("Enter the reference number of your transfer.", { external_reference: "Required for GCash, Maya and bank transfers." });
  }
}

/** balance += delta on one row; refuses to go below zero. */
async function changeBalance(tableName, column, id, delta) {
  const result = await db.run(
    `UPDATE ${tableName} SET balance = balance + ? WHERE ${column} = ? AND balance + ? >= 0`,
    [delta, id, delta]
  );
  if (result.changes !== 1) throw unprocessable("The balance is not enough for this transaction.");
}

// ------------------------------------------------------------------- views
async function walletView(w) {
  const txs = await db.many("payment_transactions", { group_id: w.group_id });
  const total = (type, status) => txs.filter((tx) => tx.transaction_type === type && tx.status === status).reduce((s, tx) => s + tx.amount, 0);
  const g = await db.one("groups", { id: w.group_id });
  const nextPayout = await db.get(
    "SELECT * FROM payouts WHERE group_id = ? AND status IN ('queued','processing') ORDER BY queue_position, id LIMIT 1",
    [w.group_id]
  );
  return {
    ...w,
    group_name: g ? g.name : "—",
    locked_by_name: w.locked_by ? await nameOf(w.locked_by) : null,
    total_collected: total("contribution", "completed"),
    total_paid_out: total("payout", "completed"),
    pending_contributions_amount: total("contribution", "pending"),
    pending_contributions_count: txs.filter((tx) => tx.transaction_type === "contribution" && tx.status === "pending").length,
    next_payout: nextPayout ? { ...nextPayout, member_name: await nameOf(nextPayout.member_id) } : null,
  };
}

async function savingsView(acc) {
  const g = await db.one("groups", { id: acc.group_id });
  const held = await db.get(
    "SELECT COALESCE(SUM(amount), 0) AS n FROM withdrawal_requests WHERE savings_account_id = ? AND status IN ('pending','approved')",
    [acc.id]
  );
  const pendingDeposits = await db.get(
    "SELECT COALESCE(SUM(amount), 0) AS n FROM payment_transactions WHERE savings_account_id = ? AND transaction_type = 'savings_deposit' AND status = 'pending'",
    [acc.id]
  );
  const rules = await rulesOf(acc.group_id);
  return {
    ...acc,
    group_name: g ? g.name : "—",
    member_name: await nameOf(acc.member_id),
    available_balance: Math.max(acc.balance - held.n, 0),
    held_for_withdrawals: held.n,
    pending_deposits: pendingDeposits.n,
    min_deposit: rules ? rules.savings_min_deposit : null,
    withdrawal_notice_days: rules ? rules.withdrawal_notice_days : null,
  };
}

async function withdrawalView(w) {
  const acc = await db.one("savings_accounts", { id: w.savings_account_id });
  const tx = w.transaction_id ? await db.one("payment_transactions", { id: w.transaction_id }) : null;
  const g = await db.one("groups", { id: w.group_id });
  return {
    ...w,
    member_name: await nameOf(w.member_id),
    group_name: g ? g.name : "—",
    savings_balance: acc ? acc.balance : 0,
    reviewed_by_name: w.reviewed_by ? await nameOf(w.reviewed_by) : null,
    reference_no: tx ? tx.reference_no : null,
  };
}

async function payoutView(p) {
  const tx = p.transaction_id ? await db.one("payment_transactions", { id: p.transaction_id }) : null;
  const g = await db.one("groups", { id: p.group_id });
  return {
    ...p,
    member_name: await nameOf(p.member_id),
    group_name: g ? g.name : "—",
    reference_no: tx ? tx.reference_no : null,
    transaction_status: tx ? tx.status : null,
    processed_by_name: p.processed_by ? await nameOf(p.processed_by) : null,
  };
}

async function scopedTransactions(user) {
  const all = await db.table("payment_transactions");
  if (user.role === "admin") return all;
  if (user.role === "organizer") {
    const own = await ownGroupIds(user.id);
    return all.filter((tx) => own.includes(tx.group_id));
  }
  return all.filter((tx) => tx.member_id === user.id);
}

async function groupPayouts(groupId) {
  return mapAsync(await db.many("payouts", { group_id: groupId }), payoutView);
}

// ------------------------------------------------------------ group wallets
async function getWallet({ params, user }) {
  const g = await db.findById("groups", params.groupId, "Group");
  if (!(await canViewGroupFinances(user, g))) throw forbidden("Only the organizer and active members can view this wallet.");
  return walletView(await walletOf(g.id));
}

async function notifyActiveMembers(g, type, title, message) {
  for (const m of await db.many("group_memberships", { group_id: g.id, status: "active" })) {
    await notify(m.member_id, type, title, message, `/member/groups/${g.id}`);
  }
}

async function lockWallet({ params, body, user }) {
  const g = await ownGroupGuard(user, params.groupId);
  const w = await walletOf(g.id);
  if (w.is_locked) throw conflict("The group wallet is already locked.");
  if (!body.reason || String(body.reason).trim().length < 5) throw badRequest("Give a reason for locking the funds.", { reason: "At least 5 characters." });
  const updated = await db.update("group_wallets", w.id, { is_locked: true, lock_reason: String(body.reason).trim(), locked_by: user.id, locked_at: now(), updated_at: now() });
  await log(user, "wallet.locked", "group_wallet", w.id, `Locked group wallet of "${g.name}": ${updated.lock_reason}`);
  await notifyActiveMembers(g, "wallet", "Group funds locked", `The organizer locked the funds of "${g.name}". Payouts are on hold.`);
  return walletView(updated);
}

async function unlockWallet({ params, user }) {
  const g = await ownGroupGuard(user, params.groupId);
  const w = await walletOf(g.id);
  if (!w.is_locked) throw conflict("The group wallet is not locked.");
  const updated = await db.update("group_wallets", w.id, { is_locked: false, lock_reason: null, locked_by: null, locked_at: null, updated_at: now() });
  await log(user, "wallet.unlocked", "group_wallet", w.id, `Unlocked group wallet of "${g.name}"`);
  await notifyActiveMembers(g, "wallet", "Group funds unlocked", `The funds of "${g.name}" are unlocked. Payouts can continue.`);
  return walletView(updated);
}

async function walletTransactions({ params, user, query }) {
  const g = await db.findById("groups", params.groupId, "Group");
  if (!(await canViewGroupFinances(user, g))) throw forbidden();
  let rows = await db.all(
    "SELECT * FROM payment_transactions WHERE group_id = ? AND transaction_type IN ('contribution','payout') ORDER BY id",
    [g.id]
  );
  if (query.status) rows = rows.filter((tx) => tx.status === query.status);
  return (await mapAsync(rows, transactionView)).sort(byNewest("created_at"));
}

// ------------------------------------------------------------ contributions
async function recordContribution({ body, user }) {
  requireFields(body, ["group_id", "cycle_number", "payment_method"]);
  validateMethod(body);
  const g = await db.findById("groups", body.group_id, "Group");
  const m = await membershipOf(user.id, g.id);
  if (!m || m.status !== "active" || !m.participates_paluwagan) throw forbidden("Only active paluwagan members can contribute to this group.");
  if (g.status !== "active") throw unprocessable("Contributions open once the paluwagan has started.");
  const cycle = Number(body.cycle_number);
  if (!Number.isInteger(cycle) || cycle < 1 || cycle > g.duration_cycles) throw badRequest("Invalid cycle.", { cycle_number: "Choose a valid cycle." });
  const existing = await db.get(
    `SELECT t.status FROM contributions c JOIN payment_transactions t ON t.id = c.transaction_id
     WHERE c.membership_id = ? AND c.cycle_number = ? AND t.status IN ('pending','completed') ORDER BY c.id LIMIT 1`,
    [m.id, cycle]
  );
  if (existing) throw conflict(`Cycle ${cycle} is already ${existing.status === "pending" ? "waiting for verification" : "paid"}.`);

  const rules = await rulesOf(g.id);
  const due = cycleDueDate(g.start_date, g.contribution_frequency, cycle);
  const daysLate = daysBetween(due, todayISO());
  const penalty = daysLate > rules.grace_period_days ? rules.late_penalty_amount : 0;
  const tx = await createTransaction({
    transaction_type: "contribution",
    member_id: user.id,
    group_id: g.id,
    amount: g.contribution_amount + penalty,
    payment_method: body.payment_method,
    external_reference: body.external_reference || null,
    status: "pending",
    notes: [body.notes, penalty ? `Includes late penalty of ${formatPeso(penalty)}` : null].filter(Boolean).join(" · ") || null,
    recorded_by: user.id,
  });
  const c = await db.insert("contributions", {
    group_id: g.id, member_id: user.id, membership_id: m.id, transaction_id: tx.id, cycle_number: cycle,
    due_date: due, amount: g.contribution_amount, penalty_amount: penalty, created_at: now(),
  });
  await log(user, "contribution.recorded", "contribution", c.id, `Recorded ${formatPeso(tx.amount)} contribution for cycle ${cycle} of "${g.name}"`);
  await notify(g.organizer_id, "contribution", "Payment awaiting verification",
    `${fullName(user)} recorded a ${formatPeso(tx.amount)} contribution for cycle ${cycle}.`, "/organizer/payments");
  return transactionView(tx);
}

async function listContributions({ query, user }) {
  let rows = await db.all(
    `SELECT c.*, t.status AS status, t.reference_no AS reference_no, t.amount AS total_amount
     FROM contributions c JOIN payment_transactions t ON t.id = c.transaction_id ORDER BY c.id`
  );
  if (user.role === "member") rows = rows.filter((c) => c.member_id === user.id);
  if (user.role === "organizer") {
    const own = await ownGroupIds(user.id);
    rows = rows.filter((c) => own.includes(c.group_id));
  }
  if (query.group_id) rows = rows.filter((c) => c.group_id === Number(query.group_id));
  const views = await mapAsync(rows, async (c) => ({ ...c, member_name: await nameOf(c.member_id) }));
  return views.sort(byNewest("created_at"));
}

// ----------------------------------------------------- payment verification
async function verifyTransaction({ params, body, user }) {
  const tx = await db.findById("payment_transactions", params.id, "Transaction");
  const g = await ownGroupGuard(user, tx.group_id);
  if (!["contribution", "savings_deposit"].includes(tx.transaction_type)) {
    throw unprocessable("Withdrawals and payouts change status through their own requests.");
  }
  if (tx.status !== "pending") throw conflict(`This payment is already ${tx.status}.`);
  if (!["completed", "failed"].includes(body.status)) throw badRequest("Status must be completed or failed.", { status: "Invalid." });
  if (body.status === "failed" && !body.failure_reason) throw badRequest("Explain why the payment failed.", { failure_reason: "Required." });
  const updated = await db.update("payment_transactions", tx.id, {
    status: body.status,
    failure_reason: body.status === "failed" ? body.failure_reason : null,
    processed_by: user.id,
    processed_at: now(),
  });
  const isContribution = tx.transaction_type === "contribution";
  if (body.status === "completed") {
    if (isContribution) {
      await changeBalance("group_wallets", "group_id", g.id, tx.amount);
      await db.run("UPDATE group_wallets SET updated_at = ? WHERE group_id = ?", [now(), g.id]);
    } else {
      await db.findById("savings_accounts", tx.savings_account_id, "Savings account");
      await changeBalance("savings_accounts", "id", tx.savings_account_id, tx.amount);
    }
  }
  const label = isContribution ? "contribution" : "savings deposit";
  await log(user, `transaction.${body.status}`, "payment_transaction", tx.id,
    `Marked ${await nameOf(tx.member_id)}'s ${formatPeso(tx.amount)} ${label} as ${body.status}`);
  await notify(tx.member_id, isContribution ? "contribution" : "savings",
    body.status === "completed" ? `${isContribution ? "Contribution" : "Deposit"} confirmed` : "Payment failed",
    body.status === "completed"
      ? `Your ${formatPeso(tx.amount)} ${label} to "${g.name}" was verified.`
      : `Your ${formatPeso(tx.amount)} ${label} could not be verified: ${body.failure_reason}`,
    isContribution ? "/member/payments" : "/member/savings");
  return transactionView(updated);
}

// --------------------------------------------------------- personal savings
async function mySavings({ user }) {
  return mapAsync(await db.many("savings_accounts", { member_id: user.id }), savingsView);
}

async function groupSavings({ params, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g);
  return mapAsync(await db.many("savings_accounts", { group_id: g.id }), savingsView);
}

async function deposit({ body, user }) {
  requireFields(body, ["savings_account_id", "amount", "payment_method"]);
  validateMethod(body);
  requirePositiveInt(body.amount, "amount");
  const acc = await db.findById("savings_accounts", body.savings_account_id, "Savings account");
  if (acc.member_id !== user.id) throw forbidden();
  if (acc.status !== "active") throw unprocessable("This savings account is closed.");
  const rules = await rulesOf(acc.group_id);
  if (rules.savings_min_deposit && body.amount < rules.savings_min_deposit) {
    throw badRequest(`The minimum deposit is ${formatPeso(rules.savings_min_deposit)}.`, { amount: `At least ${formatPeso(rules.savings_min_deposit)}.` });
  }
  const g = await db.findById("groups", acc.group_id, "Group");
  const tx = await createTransaction({
    transaction_type: "savings_deposit", member_id: user.id, group_id: g.id, savings_account_id: acc.id, amount: body.amount,
    payment_method: body.payment_method, external_reference: body.external_reference || null, status: "pending",
    notes: body.notes || null, recorded_by: user.id,
  });
  await log(user, "savings.deposit_recorded", "payment_transaction", tx.id, `Recorded ${formatPeso(tx.amount)} savings deposit in "${g.name}"`);
  await notify(g.organizer_id, "savings", "Savings deposit to verify", `${fullName(user)} recorded a ${formatPeso(tx.amount)} savings deposit.`, "/organizer/payments");
  return transactionView(tx);
}

// -------------------------------------------------------------- withdrawals
async function requestWithdrawal({ body, user }) {
  requireFields(body, ["savings_account_id", "amount", "reason", "receive_method"]);
  requirePositiveInt(body.amount, "amount");
  if (!METHODS.includes(body.receive_method)) throw badRequest("Choose how to receive the money.", { receive_method: "Required." });
  if (body.receive_method !== "cash" && !body.receive_account) throw badRequest("Enter the account that will receive the money.", { receive_account: "Required." });
  const acc = await db.findById("savings_accounts", body.savings_account_id, "Savings account");
  if (acc.member_id !== user.id) throw forbidden();
  if (acc.status !== "active") throw unprocessable("This savings account is closed.");
  const view = await savingsView(acc);
  if (body.amount > view.available_balance) {
    throw unprocessable(`You can withdraw up to ${formatPeso(view.available_balance)}. Pending and approved requests are already set aside.`);
  }
  const w = await db.insert("withdrawal_requests", {
    savings_account_id: acc.id, member_id: user.id, group_id: acc.group_id, amount: body.amount, reason: body.reason,
    receive_method: body.receive_method, receive_account: body.receive_account || null, status: "pending",
    review_remarks: null, reviewed_by: null, reviewed_at: null, transaction_id: null, requested_at: now(), completed_at: null,
  });
  const g = await db.findById("groups", acc.group_id, "Group");
  await log(user, "withdrawal.requested", "withdrawal_request", w.id, `Requested ${formatPeso(w.amount)} withdrawal from personal savings in "${g.name}"`);
  await notify(g.organizer_id, "withdrawal", "Withdrawal request", `${fullName(user)} requested a ${formatPeso(w.amount)} withdrawal from personal savings.`, "/organizer/payments");
  return withdrawalView(w);
}

async function myWithdrawals({ user }) {
  return (await mapAsync(await db.many("withdrawal_requests", { member_id: user.id }), withdrawalView)).sort(byNewest("requested_at"));
}

async function listWithdrawals({ user, query }) {
  let rows = await db.table("withdrawal_requests");
  if (user.role === "organizer") {
    const own = await ownGroupIds(user.id);
    rows = rows.filter((w) => own.includes(w.group_id));
  }
  if (query.group_id) rows = rows.filter((w) => w.group_id === Number(query.group_id));
  if (query.status) rows = rows.filter((w) => w.status === query.status);
  return (await mapAsync(rows, withdrawalView)).sort(byNewest("requested_at"));
}

async function setWithdrawalStatus({ params, body, user }) {
  const w = await db.findById("withdrawal_requests", params.id, "Withdrawal request");
  const g = await ownGroupGuard(user, w.group_id);
  const acc = await db.findById("savings_accounts", w.savings_account_id, "Savings account");
  const transitions = { pending: ["approved", "rejected"], approved: ["completed"] };
  if (!(transitions[w.status] || []).includes(body.status)) throw unprocessable(`A ${w.status} withdrawal cannot become ${body.status}.`);

  const patch = { status: body.status };
  if (body.status === "rejected" && !body.remarks) throw badRequest("Tell the member why.", { remarks: "Remarks are required when rejecting." });
  if (body.status === "approved") {
    const heldByOthers = await db.get(
      "SELECT COALESCE(SUM(amount), 0) AS n FROM withdrawal_requests WHERE savings_account_id = ? AND id <> ? AND status = 'approved'",
      [acc.id, w.id]
    );
    if (w.amount > acc.balance - heldByOthers.n) throw unprocessable("The member's savings balance is no longer enough for this withdrawal.");
    const tx = await createTransaction({
      transaction_type: "withdrawal", member_id: w.member_id, group_id: w.group_id, savings_account_id: acc.id,
      amount: w.amount, payment_method: w.receive_method, status: "pending", notes: w.reason, recorded_by: user.id,
    });
    patch.transaction_id = tx.id;
  }
  if (body.status === "completed") {
    if (w.amount > acc.balance) throw unprocessable("The savings balance is not enough to release this withdrawal.");
    if (w.receive_method !== "cash" && !body.external_reference) {
      throw badRequest("Enter the reference number of the transfer you sent.", { external_reference: "Required." });
    }
    const tx = await db.findById("payment_transactions", w.transaction_id, "Transaction");
    await db.update("payment_transactions", tx.id, { status: "completed", external_reference: body.external_reference || null, processed_by: user.id, processed_at: now() });
    await changeBalance("savings_accounts", "id", acc.id, -w.amount);
    patch.completed_at = now();
  }
  if (body.status !== "completed") {
    patch.review_remarks = body.remarks || null;
    patch.reviewed_by = user.id;
    patch.reviewed_at = now();
  }
  const updated = await db.update("withdrawal_requests", w.id, patch);
  const who = await nameOf(w.member_id);
  await log(user, `withdrawal.${body.status}`, "withdrawal_request", w.id,
    `${body.status[0].toUpperCase()}${body.status.slice(1)} ${who}'s ${formatPeso(w.amount)} withdrawal`);
  const messages = {
    approved: `Your ${formatPeso(w.amount)} withdrawal was approved and will be released soon.`,
    rejected: `Your ${formatPeso(w.amount)} withdrawal was rejected: ${body.remarks}`,
    completed: `Your ${formatPeso(w.amount)} withdrawal from "${g.name}" savings was released.`,
  };
  await notify(w.member_id, "withdrawal", `Withdrawal ${body.status}`, messages[body.status], "/member/savings");
  return withdrawalView(updated);
}

// ------------------------------------------------------------------ payouts
async function listGroupPayouts({ params, user }) {
  const g = await db.findById("groups", params.id, "Group");
  if (!(await canViewGroupFinances(user, g))) throw forbidden();
  return (await groupPayouts(g.id)).sort((a, b) => {
    if ((a.status === "cancelled") !== (b.status === "cancelled")) return a.status === "cancelled" ? 1 : -1;
    return a.queue_position - b.queue_position;
  });
}

async function myPayouts({ user }) {
  return (await mapAsync(await db.many("payouts", { member_id: user.id }), payoutView)).sort(byNewest("scheduled_date"));
}

async function generateQueue({ params, body, user }) {
  const g = await ownGroupGuard(user, params.id);
  if (!["forming", "active"].includes(g.status)) throw unprocessable("The payout queue can only be set up for forming or active groups.");
  if (await db.get("SELECT id FROM payouts WHERE group_id = ? AND status <> 'cancelled' LIMIT 1", [g.id])) {
    throw conflict("A payout queue already exists. Reorder or cancel entries instead.");
  }
  const members = (await db.many("group_memberships", { group_id: g.id, status: "active" })).filter((m) => m.participates_paluwagan);
  if (members.length < 2) throw unprocessable("At least two active paluwagan members are needed to build the queue.");
  const ordered = members.slice();
  if (body.order === "random") {
    for (let i = ordered.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    }
  }
  const amount = g.contribution_amount * g.max_members;
  for (let i = 0; i < ordered.length; i += 1) {
    const m = ordered[i];
    await db.insert("payouts", {
      group_id: g.id, member_id: m.member_id, membership_id: m.id, queue_position: i + 1, cycle_number: i + 1,
      scheduled_date: cycleDueDate(g.start_date, g.contribution_frequency, i + 1), amount, status: "queued",
      transaction_id: null, remarks: null, processed_by: null, processed_at: null, created_at: now(),
    });
  }
  await log(user, "payout_queue.generated", "group", g.id, `Generated payout queue for "${g.name}" (${body.order === "random" ? "draw lots" : "joining order"})`);
  for (let i = 0; i < ordered.length; i += 1) {
    await notify(ordered[i].member_id, "payout", "Payout schedule set", `You are number ${i + 1} in the payout queue of "${g.name}".`, `/member/groups/${g.id}`);
  }
  return groupPayouts(g.id);
}

async function addPayout({ body, user }) {
  requireFields(body, ["group_id", "member_id"]);
  const g = await ownGroupGuard(user, body.group_id);
  if (!["forming", "active"].includes(g.status)) throw unprocessable("This group is closed.");
  const m = await membershipOf(body.member_id, g.id);
  if (!m || m.status !== "active" || !m.participates_paluwagan) throw unprocessable("Only active paluwagan members can be added to the queue.");
  if (await db.get("SELECT id FROM payouts WHERE membership_id = ? AND status <> 'cancelled' LIMIT 1", [m.id])) {
    throw conflict("This member is already in the payout queue.");
  }
  const last = await db.get("SELECT COALESCE(MAX(queue_position), 0) AS n FROM payouts WHERE group_id = ? AND status <> 'cancelled'", [g.id]);
  const position = last.n + 1;
  if (position > g.duration_cycles) throw unprocessable("Every payout cycle already has a member.");
  const p = await db.insert("payouts", {
    group_id: g.id, member_id: m.member_id, membership_id: m.id, queue_position: position, cycle_number: position,
    scheduled_date: body.scheduled_date || cycleDueDate(g.start_date, g.contribution_frequency, position),
    amount: g.contribution_amount * g.max_members, status: "queued", transaction_id: null, remarks: body.remarks || null,
    processed_by: null, processed_at: null, created_at: now(),
  });
  await log(user, "payout.queued", "payout", p.id, `Added ${await nameOf(m.member_id)} to the payout queue at position ${position}`);
  return payoutView(p);
}

async function movePayout({ params, body, user }) {
  const p = await db.findById("payouts", params.id, "Payout");
  const g = await ownGroupGuard(user, p.group_id);
  if (p.status !== "queued") throw unprocessable("Only queued payouts can be moved.");
  if (!["up", "down"].includes(body.direction)) throw badRequest("Direction must be up or down.", { direction: "Invalid." });
  const target = p.queue_position + (body.direction === "up" ? -1 : 1);
  const other = await db.get("SELECT * FROM payouts WHERE group_id = ? AND status <> 'cancelled' AND queue_position = ? LIMIT 1", [g.id, target]);
  if (!other) throw unprocessable("This payout is already at the edge of the queue.");
  if (other.status !== "queued") throw unprocessable("Cannot move past a payout that is already processing or completed.");
  // Swap positions. Park one row first so the unique (group, position) index never clashes.
  await db.update("payouts", p.id, { queue_position: 100000 + p.id });
  await db.update("payouts", other.id, { queue_position: p.queue_position, cycle_number: p.cycle_number, scheduled_date: p.scheduled_date });
  await db.update("payouts", p.id, { queue_position: other.queue_position, cycle_number: other.cycle_number, scheduled_date: other.scheduled_date });
  await log(user, "payout.reordered", "payout", p.id, `Moved ${await nameOf(p.member_id)} to position ${other.queue_position} in "${g.name}"`);
  return groupPayouts(g.id);
}

async function setPayoutStatus({ params, body, user }) {
  const p = await db.findById("payouts", params.id, "Payout");
  const g = await ownGroupGuard(user, p.group_id);
  const w = await walletOf(g.id);
  const transitions = { queued: ["processing", "cancelled"], processing: ["completed", "cancelled"] };
  if (!(transitions[p.status] || []).includes(body.status)) throw unprocessable(`A ${p.status} payout cannot become ${body.status}.`);
  const member = await userById(p.member_id);
  const patch = { status: body.status };

  if (body.status === "processing") {
    if (g.status !== "active") throw unprocessable("Payouts can only be processed after the paluwagan has started.");
    const earlier = await db.get("SELECT id FROM payouts WHERE group_id = ? AND queue_position < ? AND status = 'queued' LIMIT 1", [g.id, p.queue_position]);
    if (earlier) throw unprocessable("Process payouts in queue order. An earlier payout is still queued.");
    const method = METHODS.includes(body.payment_method) ? body.payment_method : "gcash";
    const tx = await createTransaction({
      transaction_type: "payout", member_id: p.member_id, group_id: g.id, amount: p.amount,
      payment_method: method, status: "pending", notes: `Cycle ${p.cycle_number} payout`, recorded_by: user.id,
    });
    patch.transaction_id = tx.id;
    patch.processed_by = user.id;
  }
  if (body.status === "completed") {
    if (w.is_locked) throw unprocessable("The group wallet is locked. Unlock the funds before releasing a payout.");
    if (w.balance < p.amount) throw unprocessable(`The group wallet has only ${formatPeso(w.balance)}. Verify the remaining contributions first.`);
    const tx = await db.findById("payment_transactions", p.transaction_id, "Transaction");
    if (tx.payment_method !== "cash" && !body.external_reference) {
      throw badRequest("Enter the reference number of the transfer you sent.", { external_reference: "Required." });
    }
    await db.update("payment_transactions", tx.id, { status: "completed", external_reference: body.external_reference || null, processed_by: user.id, processed_at: now() });
    await changeBalance("group_wallets", "group_id", g.id, -p.amount);
    await db.run("UPDATE group_wallets SET updated_at = ? WHERE group_id = ?", [now(), g.id]);
    patch.processed_at = now();
    patch.processed_by = user.id;
    await notify(p.member_id, "payout", "Payout received", `You received your ${formatPeso(p.amount)} payout for cycle ${p.cycle_number} of "${g.name}".`, "/member/payments");
  }
  if (body.status === "cancelled") {
    if (!body.remarks) throw badRequest("Give a reason for cancelling.", { remarks: "Required." });
    if (p.transaction_id) {
      await db.update("payment_transactions", p.transaction_id, { status: "failed", failure_reason: `Payout cancelled: ${body.remarks}`, processed_by: user.id, processed_at: now() });
    }
    await notify(p.member_id, "payout", "Payout cancelled", `Your payout for cycle ${p.cycle_number} of "${g.name}" was cancelled: ${body.remarks}`, `/member/groups/${g.id}`);
  }
  if (body.remarks) patch.remarks = body.remarks;
  const updated = await db.update("payouts", p.id, patch);
  await log(user, `payout.${body.status}`, "payout", p.id, `Payout of ${formatPeso(p.amount)} to ${fullName(member)} is now ${body.status}`);
  return payoutView(updated);
}

// ------------------------------------------------------------- transactions
async function listTransactions({ query, user }) {
  let rows = await scopedTransactions(user);
  if (query.type) rows = rows.filter((tx) => tx.transaction_type === query.type);
  if (query.status) rows = rows.filter((tx) => tx.status === query.status);
  if (query.group_id) rows = rows.filter((tx) => tx.group_id === Number(query.group_id));
  if (query.member_id) rows = rows.filter((tx) => tx.member_id === Number(query.member_id));
  const views = await mapAsync(rows, transactionView);
  return search(views, query.search, ["reference_no", "member_name", "group_name", "external_reference"]).sort(byNewest("created_at"));
}

async function getTransaction({ params, user }) {
  const tx = await db.findById("payment_transactions", params.id, "Transaction");
  const visible = await scopedTransactions(user);
  if (!visible.some((x) => x.id === tx.id)) throw forbidden();
  return transactionView(tx);
}

module.exports = {
  getWallet, lockWallet, unlockWallet, walletTransactions,
  recordContribution, listContributions, verifyTransaction,
  mySavings, groupSavings, deposit,
  requestWithdrawal, myWithdrawals, listWithdrawals, setWithdrawalStatus,
  listGroupPayouts, myPayouts, generateQueue, addPayout, movePayout, setPayoutStatus,
  listTransactions, getTransaction,
};
