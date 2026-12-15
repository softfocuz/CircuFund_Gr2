// Groups, group rules, contribution schedule, members, invitations and memberships.

const db = require("../../config/database");
const { badRequest, conflict, forbidden, unprocessable } = require("../../utils/errors");
const {
  assertGroupAccess, byNewest, fullName, groupView, log, mapAsync, membershipOf, nameOf, notify, now,
  paluwaganSeats, requireFields, rulesOf, search, seatedMemberships, userById, userSummary,
} = require("../../utils/helpers");
const { cycleDueDate, todayISO } = require("../../utils/dates");

const FREQUENCIES = ["weekly", "semi_monthly", "monthly"];
const ORDER_METHODS = ["fixed_order", "draw_lots", "first_come"];
const GROUP_FIELDS = ["name", "description", "location_city", "location_province", "max_members", "contribution_amount", "contribution_frequency", "start_date", "allows_savings"];
const RULE_FIELDS = ["payment_rules", "payment_deadline", "grace_period_days", "late_penalty_amount", "missed_penalty_amount", "payout_order_method",
  "fund_release_schedule", "contribution_requirements", "additional_rules", "savings_min_deposit", "withdrawal_notice_days"];

function validateGroupBody(body, { partial = false } = {}) {
  const details = {};
  const has = (f) => !partial || body[f] !== undefined;
  if (has("name") && (!body.name || String(body.name).trim().length < 5)) details.name = "Name must be at least 5 characters.";
  if (has("max_members") && (!Number.isInteger(body.max_members) || body.max_members < 2 || body.max_members > 50)) {
    details.max_members = "Members must be between 2 and 50.";
  }
  if (has("contribution_amount") && (!Number.isInteger(body.contribution_amount) || body.contribution_amount < 10000)) {
    details.contribution_amount = "Contribution must be at least ₱100.00.";
  }
  if (has("contribution_frequency") && !FREQUENCIES.includes(body.contribution_frequency)) details.contribution_frequency = "Choose a frequency.";
  if (has("start_date") && (!body.start_date || body.start_date < todayISO())) details.start_date = "Start date cannot be in the past.";
  if (Object.keys(details).length) throw badRequest("Please fix the highlighted fields.", details);
}

async function membershipView(m) {
  const g = await db.one("groups", { id: m.group_id });
  const payout = await db.get("SELECT * FROM payouts WHERE membership_id = ? AND status <> 'cancelled' ORDER BY id LIMIT 1", [m.id]);
  const savings = await db.one("savings_accounts", { membership_id: m.id });
  const member = await userById(m.member_id);
  return {
    ...m,
    member: userSummary(member),
    member_name: fullName(member),
    group: g ? await groupView(g) : null,
    payout_position: payout ? payout.queue_position : null,
    payout_status: payout ? payout.status : null,
    payout_scheduled_date: payout ? payout.scheduled_date : null,
    savings_account_id: savings ? savings.id : null,
    savings_balance: savings ? savings.balance : null,
  };
}

async function myPendingApplicationTypes(userId, groupId) {
  const rows = await db.all(
    "SELECT application_type FROM group_applications WHERE group_id = ? AND applicant_id = ? AND status = 'pending' ORDER BY id",
    [groupId, userId]
  );
  return rows.map((a) => a.application_type);
}

async function groupDetail(g, user) {
  const mine = user.role === "member" ? await membershipOf(user.id, g.id) : null;
  return {
    ...(await groupView(g)),
    rules: (await rulesOf(g.id)) || null,
    organizer: userSummary(await userById(g.organizer_id)),
    my_membership: mine ? await membershipView(mine) : null,
    my_pending_applications: user.role === "member" ? await myPendingApplicationTypes(user.id, g.id) : [],
  };
}

// ------------------------------------------------------------------ groups
async function list({ query, user }) {
  let rows = await db.table("groups");
  const scope = query.scope || (user.role === "organizer" ? "mine" : user.role === "admin" ? "all" : "browse");
  if (scope === "mine" && user.role === "organizer") rows = rows.filter((g) => g.organizer_id === user.id);
  else if (scope === "browse") rows = rows.filter((g) => g.status === "forming" || g.status === "active");
  else if (user.role !== "admin") throw forbidden("Only administrators can list all groups.");
  if (query.status) rows = rows.filter((g) => g.status === query.status);
  if (query.frequency) rows = rows.filter((g) => g.contribution_frequency === query.frequency);
  const views = await mapAsync(rows, async (g) => {
    const v = await groupView(g);
    if (user.role === "member") {
      const m = await membershipOf(user.id, g.id);
      v.my_membership_status = m ? m.status : null;
      v.my_pending_applications = await myPendingApplicationTypes(user.id, g.id);
    }
    return v;
  });
  return search(views, query.search, ["name", "description", "location_city", "location_province", "organizer_name"]).sort(byNewest("created_at"));
}

async function create({ body, user }) {
  requireFields(body, ["name", "description", "location_city", "location_province", "max_members", "contribution_amount", "contribution_frequency", "start_date"]);
  validateGroupBody(body);
  const duplicate = await db.get('SELECT id FROM "groups" WHERE organizer_id = ? AND lower(name) = ?', [user.id, String(body.name).trim().toLowerCase()]);
  if (duplicate) throw conflict("You already have a group with this name.");
  const allowsSavings = Boolean(body.allows_savings);
  const g = await db.insert("groups", {
    organizer_id: user.id,
    name: String(body.name).trim(),
    description: String(body.description).trim(),
    location_city: body.location_city,
    location_province: body.location_province,
    max_members: body.max_members,
    contribution_amount: body.contribution_amount,
    contribution_frequency: body.contribution_frequency,
    duration_cycles: body.max_members,
    start_date: body.start_date,
    allows_savings: allowsSavings,
    status: "forming",
    started_at: null,
    ended_at: null,
    created_at: now(),
    updated_at: now(),
  });
  await db.insert("group_rules", {
    group_id: g.id, payment_rules: "", payment_deadline: "", grace_period_days: 0, late_penalty_amount: 0,
    missed_penalty_amount: 0, payout_order_method: "fixed_order", fund_release_schedule: "", contribution_requirements: "",
    additional_rules: "", savings_min_deposit: allowsSavings ? 10000 : null, withdrawal_notice_days: allowsSavings ? 3 : null,
    is_finalized: false, finalized_at: null, updated_at: now(),
  });
  await db.insert("group_wallets", { group_id: g.id, balance: 0, is_locked: false, lock_reason: null, locked_by: null, locked_at: null, updated_at: now() });
  await log(user, "group.created", "group", g.id, `Created group "${g.name}"`);
  return groupDetail(g, user);
}

async function get({ params, user }) {
  const g = await db.findById("groups", params.id, "Group");
  if (user.role === "organizer" && g.organizer_id !== user.id) throw forbidden("This group belongs to another organizer.");
  if (user.role === "member" && !["forming", "active"].includes(g.status) && !(await membershipOf(user.id, g.id))) throw forbidden();
  return groupDetail(g, user);
}

async function update({ params, body, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g, { write: true });
  if (g.status === "completed" || g.status === "cancelled") throw unprocessable(`A ${g.status} group can no longer be edited.`);
  const input = { ...body };
  if (g.status === "active") {
    const locked = ["max_members", "contribution_amount", "contribution_frequency", "start_date", "allows_savings"].filter(
      (f) => input[f] !== undefined && input[f] !== g[f]
    );
    if (locked.length) throw unprocessable("Only the name and description can change after the paluwagan has started.");
  }
  if (g.status !== "forming" || input.start_date === g.start_date) delete input.start_date;
  validateGroupBody(input, { partial: true });
  const seats = (await paluwaganSeats(g.id)).length;
  if (input.max_members !== undefined && input.max_members < seats) {
    throw unprocessable(`There are already ${seats} members. Remove members first to lower the limit.`);
  }
  const patch = {};
  GROUP_FIELDS.forEach((f) => {
    if (input[f] !== undefined) patch[f] = typeof input[f] === "string" ? input[f].trim() : input[f];
  });
  if (patch.allows_savings !== undefined) patch.allows_savings = Boolean(patch.allows_savings);
  patch.duration_cycles = patch.max_members !== undefined ? patch.max_members : g.max_members;
  const updated = await db.update("groups", g.id, { ...patch, updated_at: now() });
  const rules = await rulesOf(g.id);
  if (updated.allows_savings && rules.savings_min_deposit === null) {
    await db.update("group_rules", rules.id, { savings_min_deposit: 10000, withdrawal_notice_days: 3 });
  }
  await log(user, "group.updated", "group", g.id, `Updated details of "${updated.name}"`);
  return groupDetail(updated, user);
}

async function setStatus({ params, body, user }) {
  const g = await db.findById("groups", params.id, "Group");
  const target = body.status;
  const allowed = { forming: ["active", "cancelled"], active: ["completed", "cancelled"] };
  if (!(allowed[g.status] || []).includes(target)) throw unprocessable(`A ${g.status} group cannot be changed to ${target}.`);
  assertGroupAccess(user, g, { write: true, adminAllowed: target === "cancelled" });

  const patch = { status: target, updated_at: now() };
  if (target === "active") {
    const rules = await rulesOf(g.id);
    const seats = await paluwaganSeats(g.id);
    const problems = [];
    if (seats.length < g.max_members) problems.push(`the group needs ${g.max_members} members (has ${seats.length})`);
    if (seats.some((m) => m.status === "awaiting_acceptance")) problems.push("every member must accept the group rules");
    if (!rules.is_finalized) problems.push("the group rules must be finalized");
    const queue = await db.get("SELECT COUNT(*) AS n FROM payouts WHERE group_id = ? AND status <> 'cancelled'", [g.id]);
    if (queue.n !== seats.length) problems.push("the payout queue must list every member");
    if (problems.length) throw unprocessable(`Cannot start yet: ${problems.join("; ")}.`);
    patch.started_at = now();
  }
  if (target === "completed") {
    const open = await db.get("SELECT COUNT(*) AS n FROM payouts WHERE group_id = ? AND status IN ('queued','processing')", [g.id]);
    if (open.n) throw unprocessable("Complete or cancel every payout before closing the group.");
    patch.ended_at = now();
  }
  if (target === "cancelled") {
    if (!body.reason) throw badRequest("Give a reason for cancelling the group.", { reason: "A reason is required." });
    if (g.status === "active" && user.role !== "admin") throw forbidden("Only the System Administrator can cancel a running paluwagan.");
    await db.run("UPDATE payouts SET status = 'cancelled', remarks = ? WHERE group_id = ? AND status = 'queued'", [`Group cancelled: ${body.reason}`, g.id]);
    patch.ended_at = now();
  }
  const updated = await db.update("groups", g.id, patch);
  await log(user, `group.${target === "active" ? "started" : target}`, "group", g.id, `Set "${g.name}" to ${target}${body.reason ? `: ${body.reason}` : ""}`);
  for (const m of await db.many("group_memberships", { group_id: g.id, status: "active" })) {
    await notify(m.member_id, "group", `Group ${target === "active" ? "started" : target}`, `"${g.name}" is now ${target}.`, `/member/groups/${g.id}`);
  }
  if (user.role === "admin") {
    await notify(g.organizer_id, "group", `Group ${target}`, `The System Administrator set "${g.name}" to ${target}: ${body.reason}`, `/organizer/groups/${g.id}`);
  }
  return groupDetail(updated, user);
}

async function remove({ params, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g, { write: true, adminAllowed: true });
  if (g.status !== "forming") throw unprocessable("Only groups that have not started can be deleted. Cancel the group instead.");
  if (await db.one("payment_transactions", { group_id: g.id })) throw conflict("This group has financial records and cannot be deleted.");
  // Children first (foreign-key order).
  await db.remove("withdrawal_requests", { group_id: g.id });
  await db.remove("savings_accounts", { group_id: g.id });
  await db.remove("payouts", { group_id: g.id });
  await db.remove("group_applications", { group_id: g.id });
  await db.remove("group_memberships", { group_id: g.id });
  await db.remove("group_rules", { group_id: g.id });
  await db.remove("group_wallets", { group_id: g.id });
  await db.remove("groups", { id: g.id });
  await log(user, "group.deleted", "group", g.id, `Deleted group "${g.name}"`);
  return { id: g.id, deleted: true };
}

// ------------------------------------------------------------------- rules
async function getRules({ params }) {
  await db.findById("groups", params.id, "Group");
  return (await rulesOf(params.id)) || null;
}

async function saveRules({ params, body, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g, { write: true });
  if (g.status !== "forming") throw unprocessable("Rules are locked once the paluwagan has started.");
  const rules = await rulesOf(g.id);
  const details = {};
  if (body.grace_period_days !== undefined && (!Number.isInteger(body.grace_period_days) || body.grace_period_days < 0 || body.grace_period_days > 30)) {
    details.grace_period_days = "Between 0 and 30 days.";
  }
  ["late_penalty_amount", "missed_penalty_amount"].forEach((f) => {
    if (body[f] !== undefined && (!Number.isInteger(body[f]) || body[f] < 0)) details[f] = "Enter a valid amount.";
  });
  if (body.payout_order_method !== undefined && !ORDER_METHODS.includes(body.payout_order_method)) details.payout_order_method = "Choose a method.";
  if (g.allows_savings) {
    if (body.savings_min_deposit !== undefined && (!Number.isInteger(body.savings_min_deposit) || body.savings_min_deposit < 0)) details.savings_min_deposit = "Enter a valid amount.";
    if (body.withdrawal_notice_days !== undefined && (!Number.isInteger(body.withdrawal_notice_days) || body.withdrawal_notice_days < 0)) details.withdrawal_notice_days = "Enter 0 or more days.";
  }
  if (body.is_finalized) {
    ["payment_rules", "payment_deadline", "fund_release_schedule", "contribution_requirements"].forEach((f) => {
      const value = body[f] !== undefined ? body[f] : rules[f];
      if (!value || !String(value).trim()) details[f] = "Required before finalizing.";
    });
  }
  if (Object.keys(details).length) throw badRequest("Please fix the highlighted fields.", details);

  const patch = {};
  RULE_FIELDS.forEach((f) => {
    if (body[f] !== undefined) patch[f] = body[f];
  });
  // Text columns are NOT NULL in the schema.
  ["payment_rules", "payment_deadline", "fund_release_schedule", "contribution_requirements", "additional_rules"].forEach((f) => {
    if (patch[f] === null) patch[f] = "";
  });
  if (body.is_finalized !== undefined) {
    patch.is_finalized = Boolean(body.is_finalized);
    patch.finalized_at = patch.is_finalized ? now() : null;
  }
  const updated = await db.update("group_rules", rules.id, { ...patch, updated_at: now() });
  await log(user, updated.is_finalized ? "group_rules.finalized" : "group_rules.updated", "group_rules", rules.id,
    `${updated.is_finalized ? "Finalized" : "Saved draft"} rules of "${g.name}"`);
  if (body.is_finalized) {
    for (const m of await seatedMemberships(g.id)) {
      await notify(m.member_id, "group", "Group rules finalized", `The rules of "${g.name}" are final. Please review them.`, `/member/groups/${g.id}`);
    }
  }
  return updated;
}

// ---------------------------------------------------------------- schedule
async function schedule({ params, user }) {
  const g = await db.findById("groups", params.id, "Group");
  const payouts = await db.all("SELECT * FROM payouts WHERE group_id = ? AND status <> 'cancelled' ORDER BY id", [g.id]);
  const contributions = await db.all(
    "SELECT c.*, t.status AS status FROM contributions c JOIN payment_transactions t ON t.id = c.transaction_id WHERE c.group_id = ? ORDER BY c.id",
    [g.id]
  );
  const rules = await rulesOf(g.id);
  const cycles = [];
  for (let n = 1; n <= g.duration_cycles; n += 1) {
    const payout = payouts.find((p) => p.cycle_number === n);
    const cycleContribs = contributions.filter((c) => c.cycle_number === n);
    const mine = user.role === "member"
      ? cycleContribs.filter((c) => c.member_id === user.id).sort((a, b) => b.id - a.id)[0] || null
      : null;
    cycles.push({
      cycle_number: n,
      due_date: cycleDueDate(g.start_date, g.contribution_frequency, n),
      payout_member_id: payout ? payout.member_id : null,
      payout_member_name: payout ? await nameOf(payout.member_id) : null,
      payout_status: payout ? payout.status : null,
      completed_contributions: cycleContribs.filter((c) => c.status === "completed").length,
      pending_contributions: cycleContribs.filter((c) => c.status === "pending").length,
      my_contribution_status: mine ? mine.status : null,
      my_transaction_id: mine ? mine.transaction_id : null,
    });
  }
  return { group_id: g.id, today: todayISO(), grace_period_days: rules.grace_period_days, late_penalty_amount: rules.late_penalty_amount, cycles };
}

// ----------------------------------------------------------------- members
async function members({ params, user, query }) {
  const g = await db.findById("groups", params.id, "Group");
  if (user.role === "member") {
    const m = await membershipOf(user.id, g.id);
    if (!m || m.status !== "active") throw forbidden("Only active members can view the member list.");
  } else {
    assertGroupAccess(user, g);
  }
  let rows = await mapAsync(await db.many("group_memberships", { group_id: g.id }), membershipView);
  if (query.status) rows = rows.filter((m) => m.status === query.status);
  if (user.role === "member") {
    rows = rows.filter((m) => m.status === "active").map((m) => ({
      id: m.id, member_name: m.member_name, participates_paluwagan: m.participates_paluwagan,
      participates_savings: m.participates_savings, status: m.status, payout_position: m.payout_position, payout_status: m.payout_status,
    }));
  }
  return rows;
}

async function invite({ params, body, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g, { write: true });
  requireFields(body, ["email"]);
  if (g.status !== "forming") throw unprocessable("Members can only be invited while the group is forming.");
  const invitee = await db.one("users", { email: String(body.email).trim().toLowerCase() });
  if (!invitee || invitee.role !== "member") throw badRequest("No member account uses this email.", { email: "No member account found with this email." });
  if (invitee.status !== "active") throw unprocessable("This member's account is not active.");
  const existing = await membershipOf(invitee.id, g.id);
  if (existing && ["active", "awaiting_acceptance"].includes(existing.status)) throw conflict("This person is already in the group.");
  if ((await paluwaganSeats(g.id)).length >= g.max_members) throw unprocessable("The group is already full.");
  const wantsSavings = Boolean(body.participates_savings) && g.allows_savings;
  const fields = {
    participates_paluwagan: true, participates_savings: wantsSavings, status: "awaiting_acceptance", joined_via: "invitation",
    invited_by: user.id, rules_accepted_at: null, left_at: null, removal_reason: null, updated_at: now(),
  };
  const m = existing
    ? await db.update("group_memberships", existing.id, fields)
    : await db.insert("group_memberships", { group_id: g.id, member_id: invitee.id, ...fields, created_at: now() });
  await log(user, "membership.invited", "group_membership", m.id, `Invited ${fullName(invitee)} to "${g.name}"`);
  await notify(invitee.id, "invitation", "You're invited to a group", `${fullName(user)} invited you to "${g.name}". Review the rules to accept or decline.`, "/member/groups");
  return membershipView(m);
}

async function removeMember({ params, body, user }) {
  const g = await db.findById("groups", params.id, "Group");
  assertGroupAccess(user, g, { write: true });
  const m = await db.findById("group_memberships", params.membershipId, "Membership");
  if (m.group_id !== g.id) throw badRequest("This membership is not part of the group.");
  if (!["active", "awaiting_acceptance"].includes(m.status)) throw conflict("This member is no longer in the group.");
  if (g.status !== "forming") throw unprocessable("Members cannot be removed while the paluwagan is running. Settle with the member first and contact the System Administrator.");
  if (!body.reason) throw badRequest("Give a reason for removing this member.", { reason: "A reason is required." });
  const updated = await db.update("group_memberships", m.id, { status: "removed", removal_reason: body.reason, left_at: now(), updated_at: now() });
  await db.run("UPDATE payouts SET status = 'cancelled', remarks = 'Member removed from group' WHERE membership_id = ? AND status = 'queued'", [m.id]);
  await log(user, "membership.removed", "group_membership", m.id, `Removed ${await nameOf(m.member_id)} from "${g.name}": ${body.reason}`);
  await notify(m.member_id, "group", "Removed from group", `You were removed from "${g.name}": ${body.reason}`, "/member/groups");
  return membershipView(updated);
}

// ------------------------------------------------------ member: memberships
async function myMemberships({ user }) {
  const rows = await mapAsync(await db.many("group_memberships", { member_id: user.id }), membershipView);
  return rows.sort(byNewest("created_at"));
}

async function respond({ params, body, user }) {
  const m = await db.findById("group_memberships", params.id, "Membership");
  if (m.member_id !== user.id) throw forbidden();
  if (m.status !== "awaiting_acceptance") throw conflict("You have already responded to this group.");
  if (!["accept", "decline"].includes(body.decision)) throw badRequest("Decision must be accept or decline.", { decision: "Invalid." });
  const g = await db.findById("groups", m.group_id, "Group");
  const accepted = body.decision === "accept";
  let updated;
  if (accepted) {
    updated = await db.update("group_memberships", m.id, { status: "active", rules_accepted_at: now(), updated_at: now() });
    if (m.participates_savings && !(await db.one("savings_accounts", { membership_id: m.id }))) {
      await db.insert("savings_accounts", { member_id: user.id, group_id: g.id, membership_id: m.id, balance: 0, status: "active", opened_at: now(), closed_at: null });
    }
  } else {
    updated = await db.update("group_memberships", m.id, { status: "declined", left_at: now(), updated_at: now() });
  }
  await log(user, `membership.${accepted ? "accepted" : "declined"}`, "group_membership", m.id, `${accepted ? "Accepted" : "Declined"} the rules of "${g.name}"`);
  await notify(g.organizer_id, "group", accepted ? "Member accepted the rules" : "Member declined the rules",
    `${fullName(user)} ${accepted ? "accepted" : "declined"} the rules of "${g.name}".`, `/organizer/groups/${g.id}/members`);
  return membershipView(updated);
}

module.exports = {
  membershipView,
  list, create, get, update, setStatus, remove, getRules, saveRules, schedule,
  members, invite, removeMember, myMemberships, respond,
};
