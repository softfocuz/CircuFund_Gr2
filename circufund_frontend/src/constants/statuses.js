// Every status value used in CircuFund. These match the CHECK constraints in
// docs/backend/03-database-schema.md and the definitions in 09-status-definitions.md.
// Each status family is separate: an application status is never a payment status.

export const ROLES = {
  admin: "System Administrator",
  organizer: "Organizer",
  member: "Member",
};

export const ACCOUNT_STATUS = {
  active: { label: "Active", tone: "success" },
  suspended: { label: "Suspended", tone: "warning" },
  deactivated: { label: "Deactivated", tone: "neutral" },
};

// Group membership applications (NOT financial).
export const APPLICATION_STATUS = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Successful", tone: "success" },
  rejected: { label: "Unsuccessful", tone: "danger" },
};

// Organizer registration applications reviewed by the System Administrator.
export const ORGANIZER_APPLICATION_STATUS = {
  pending: { label: "Pending review", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

export const VERIFICATION_STATUS = {
  pending: { label: "Pending", tone: "warning" },
  verified: { label: "Verified", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
};

// Payment transactions (contributions, savings deposits, withdrawals, payouts).
export const PAYMENT_STATUS = {
  pending: { label: "Pending", tone: "warning" },
  completed: { label: "Successful", tone: "success" },
  failed: { label: "Failed", tone: "danger" },
};

export const WITHDRAWAL_STATUS = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "info" },
  rejected: { label: "Rejected", tone: "danger" },
  completed: { label: "Completed", tone: "success" },
};

export const PAYOUT_STATUS = {
  queued: { label: "Queued", tone: "neutral" },
  processing: { label: "Processing", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const MEMBERSHIP_STATUS = {
  awaiting_acceptance: { label: "Awaiting your acceptance", tone: "warning" },
  active: { label: "Active", tone: "success" },
  declined: { label: "Declined rules", tone: "neutral" },
  removed: { label: "Removed", tone: "danger" },
};

export const GROUP_STATUS = {
  forming: { label: "Forming", tone: "info" },
  active: { label: "Active", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const SAVINGS_STATUS = {
  active: { label: "Active", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export const STATUS_FAMILIES = {
  account: ACCOUNT_STATUS,
  application: APPLICATION_STATUS,
  organizer_application: ORGANIZER_APPLICATION_STATUS,
  verification: VERIFICATION_STATUS,
  payment: PAYMENT_STATUS,
  withdrawal: WITHDRAWAL_STATUS,
  payout: PAYOUT_STATUS,
  membership: MEMBERSHIP_STATUS,
  group: GROUP_STATUS,
  savings: SAVINGS_STATUS,
};

export const TRANSACTION_TYPES = {
  contribution: { label: "Contribution", hint: "Paid to group wallet" },
  savings_deposit: { label: "Savings deposit", hint: "Added to personal savings" },
  withdrawal: { label: "Withdrawal", hint: "From personal savings" },
  payout: { label: "Payout", hint: "Received from group wallet" },
};

export const APPLICATION_TYPES = {
  paluwagan: "CircuFund (Paluwagan) Application",
  savings: "Savings Application",
};

export const FREQUENCIES = {
  weekly: "Weekly",
  semi_monthly: "Every 15 days",
  monthly: "Monthly",
};

export const PAYMENT_METHODS = {
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank transfer",
  cash: "Cash (hand-carried to organizer)",
};

export const PAYOUT_ORDER_METHODS = {
  fixed_order: "Fixed order set by organizer",
  draw_lots: "Draw lots (bunutan)",
  first_come: "Order of joining",
};

export const MEMBER_ID_TYPES = {
  philsys: "Philippine National ID (PhilID / ePhilID)",
  passport: "Passport",
  drivers_license: "Driver's License",
  umid: "UMID",
  sss: "SSS ID",
  gsis: "GSIS ID",
  prc: "PRC ID",
  postal: "Postal ID",
  voters_certification: "Voter's Certification",
  other: "Other Government-Issued ID",
};

export const ORGANIZER_ID_TYPES = {
  philsys: "Philippine National ID (PhilSys)",
  drivers_license: "Driver's License",
  passport: "Passport",
  voters_id: "Voter's ID",
  umid: "UMID",
  postal: "Postal ID",
  other: "Other",
};

export const ALL_ID_TYPES = { ...MEMBER_ID_TYPES, ...ORGANIZER_ID_TYPES };

export const INCOME_RANGES = {
  below_10k: "Below ₱10,000",
  "10k_20k": "₱10,000 – ₱20,000",
  "20k_40k": "₱20,000 – ₱40,000",
  "40k_70k": "₱40,000 – ₱70,000",
  above_70k: "Above ₱70,000",
};

export const SEX_OPTIONS = { male: "Male", female: "Female" };

export const CIVIL_STATUS_OPTIONS = {
  single: "Single",
  married: "Married",
  widowed: "Widowed",
  separated: "Separated",
};

export const EXPERIENCE_DURATIONS = {
  lt_6m: "Less than 6 months",
  "6m_1y": "6 months – 1 year",
  "1y_3y": "1–3 years",
  gt_3y: "More than 3 years",
};

export function statusInfo(family, status) {
  const map = STATUS_FAMILIES[family] || {};
  return map[status] || { label: status ? String(status).replace(/_/g, " ") : "—", tone: "neutral" };
}

export function toOptions(map) {
  return Object.entries(map).map(([value, label]) => ({ value, label: typeof label === "string" ? label : label.label }));
}
