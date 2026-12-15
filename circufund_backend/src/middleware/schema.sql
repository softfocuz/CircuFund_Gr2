-- CircuFund schema (SQLite). Source: frontend docs/backend/03-database-schema.md.
-- Money is INTEGER centavos, booleans are INTEGER 0/1, timestamps are ISO-8601 TEXT.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','organizer','member')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deactivated')),
  status_reason TEXT,
  first_name TEXT NOT NULL, middle_name TEXT, last_name TEXT NOT NULL,
  birth_date TEXT, sex TEXT CHECK (sex IN ('','male','female')),
  civil_status TEXT CHECK (civil_status IN ('','single','married','widowed','separated')),
  nationality TEXT NOT NULL DEFAULT 'Filipino',
  phone TEXT NOT NULL,
  house_no TEXT, street TEXT, barangay TEXT NOT NULL, city TEXT NOT NULL, province TEXT NOT NULL, zip_code TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS admin_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  position TEXT NOT NULL, access_level TEXT NOT NULL DEFAULT 'full' CHECK (access_level IN ('full')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  occupation TEXT, employer_or_business TEXT,
  monthly_income_range TEXT CHECK (monthly_income_range IN ('below_10k','10k_20k','20k_40k','40k_70k','above_70k')),
  emergency_contact_name TEXT, emergency_contact_phone TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS identity_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  id_type TEXT NOT NULL CHECK (id_type IN ('philsys','passport','drivers_license','umid','sss','gsis','prc','postal','voters_certification','voters_id','other')),
  id_type_other TEXT, id_number TEXT NOT NULL, name_on_id TEXT NOT NULL,
  issue_date TEXT, expiry_date TEXT,
  front_image_path TEXT NOT NULL, back_image_path TEXT, selfie_image_path TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected')),
  verification_remarks TEXT, verified_by INTEGER REFERENCES users(id), verified_at TEXT,
  created_at TEXT NOT NULL,
  CHECK (id_type <> 'other' OR id_type_other IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_identity_documents_user ON identity_documents(user_id);

CREATE TABLE IF NOT EXISTS organizer_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  identity_document_id INTEGER REFERENCES identity_documents(id),
  display_name TEXT NOT NULL, preferred_location TEXT NOT NULL,
  expected_members INTEGER CHECK (expected_members BETWEEN 2 AND 50),
  has_experience INTEGER NOT NULL DEFAULT 0,
  experience_duration TEXT CHECK (experience_duration IN ('lt_6m','6m_1y','1y_3y','gt_3y')),
  groups_managed_count INTEGER NOT NULL DEFAULT 0 CHECK (groups_managed_count >= 0),
  members_handled_count INTEGER NOT NULL DEFAULT 0 CHECK (members_handled_count >= 0),
  had_payment_problems INTEGER NOT NULL DEFAULT 0, payment_problems_explanation TEXT,
  management_experience TEXT NOT NULL,
  motivation TEXT, ensure_payment_plan TEXT, late_payment_plan TEXT, transparency_plan TEXT, dispute_plan TEXT,
  willing_to_keep_records INTEGER NOT NULL DEFAULT 0, agrees_to_policies INTEGER NOT NULL DEFAULT 0,
  proof_of_address_path TEXT, additional_documents_path TEXT,
  application_status TEXT NOT NULL DEFAULT 'pending' CHECK (application_status IN ('pending','approved','rejected')),
  review_remarks TEXT, reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  submitted_at TEXT NOT NULL, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS "groups" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  organizer_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL CHECK (length(name) >= 5), description TEXT NOT NULL,
  location_city TEXT NOT NULL, location_province TEXT NOT NULL,
  max_members INTEGER NOT NULL CHECK (max_members BETWEEN 2 AND 50),
  contribution_amount INTEGER NOT NULL CHECK (contribution_amount >= 10000),
  contribution_frequency TEXT NOT NULL CHECK (contribution_frequency IN ('weekly','semi_monthly','monthly')),
  duration_cycles INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  allows_savings INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'forming' CHECK (status IN ('forming','active','completed','cancelled')),
  started_at TEXT, ended_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (duration_cycles = max_members),
  UNIQUE (organizer_id, name)
);
CREATE INDEX IF NOT EXISTS idx_groups_status ON "groups"(status);

CREATE TABLE IF NOT EXISTS group_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL UNIQUE REFERENCES "groups"(id) ON DELETE CASCADE,
  payment_rules TEXT NOT NULL DEFAULT '', payment_deadline TEXT NOT NULL DEFAULT '',
  grace_period_days INTEGER NOT NULL DEFAULT 0 CHECK (grace_period_days BETWEEN 0 AND 30),
  late_penalty_amount INTEGER NOT NULL DEFAULT 0 CHECK (late_penalty_amount >= 0),
  missed_penalty_amount INTEGER NOT NULL DEFAULT 0 CHECK (missed_penalty_amount >= 0),
  payout_order_method TEXT NOT NULL DEFAULT 'fixed_order' CHECK (payout_order_method IN ('fixed_order','draw_lots','first_come')),
  fund_release_schedule TEXT NOT NULL DEFAULT '', contribution_requirements TEXT NOT NULL DEFAULT '',
  additional_rules TEXT NOT NULL DEFAULT '',
  savings_min_deposit INTEGER CHECK (savings_min_deposit >= 0),
  withdrawal_notice_days INTEGER CHECK (withdrawal_notice_days >= 0),
  is_finalized INTEGER NOT NULL DEFAULT 0, finalized_at TEXT, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS group_memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES users(id),
  participates_paluwagan INTEGER NOT NULL DEFAULT 0,
  participates_savings INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('awaiting_acceptance','active','declined','removed')),
  joined_via TEXT NOT NULL CHECK (joined_via IN ('application','invitation')),
  invited_by INTEGER REFERENCES users(id),
  rules_accepted_at TEXT, left_at TEXT, removal_reason TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK (participates_paluwagan = 1 OR participates_savings = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_live_membership ON group_memberships(group_id, member_id)
  WHERE status IN ('awaiting_acceptance','active');
CREATE INDEX IF NOT EXISTS idx_memberships_member ON group_memberships(member_id);

CREATE TABLE IF NOT EXISTS group_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
  applicant_id INTEGER NOT NULL REFERENCES users(id),
  application_type TEXT NOT NULL CHECK (application_type IN ('paluwagan','savings')),
  identity_document_id INTEGER NOT NULL REFERENCES identity_documents(id),
  reused_verified_id INTEGER NOT NULL DEFAULT 0,
  occupation TEXT, income_source TEXT,
  monthly_income_range TEXT CHECK (monthly_income_range IN ('below_10k','10k_20k','20k_40k','40k_70k','above_70k')),
  reason_for_joining TEXT NOT NULL,
  preferred_payout_slot TEXT CHECK (preferred_payout_slot IN ('early','middle','late','any')),
  referral_source TEXT,
  savings_goal_amount INTEGER CHECK (savings_goal_amount > 0),
  planned_deposit_amount INTEGER CHECK (planned_deposit_amount > 0),
  planned_deposit_frequency TEXT CHECK (planned_deposit_frequency IN ('weekly','semi_monthly','monthly')),
  savings_purpose TEXT,
  agreed_to_rules INTEGER NOT NULL CHECK (agreed_to_rules = 1),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_remarks TEXT, reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  submitted_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_application ON group_applications(group_id, applicant_id, application_type)
  WHERE status = 'pending';

CREATE TABLE IF NOT EXISTS group_wallets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL UNIQUE REFERENCES "groups"(id) ON DELETE CASCADE,
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  is_locked INTEGER NOT NULL DEFAULT 0, lock_reason TEXT, locked_by INTEGER REFERENCES users(id), locked_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES users(id),
  group_id INTEGER NOT NULL REFERENCES "groups"(id),
  membership_id INTEGER NOT NULL UNIQUE REFERENCES group_memberships(id),
  balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  opened_at TEXT NOT NULL, closed_at TEXT
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference_no TEXT NOT NULL UNIQUE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('contribution','savings_deposit','withdrawal','payout')),
  member_id INTEGER NOT NULL REFERENCES users(id),
  group_id INTEGER NOT NULL REFERENCES "groups"(id),
  savings_account_id INTEGER REFERENCES savings_accounts(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('gcash','maya','bank_transfer','cash')),
  external_reference TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','failed')),
  failure_reason TEXT, notes TEXT,
  recorded_by INTEGER NOT NULL REFERENCES users(id),
  processed_by INTEGER REFERENCES users(id), processed_at TEXT,
  created_at TEXT NOT NULL,
  CHECK (status <> 'failed' OR failure_reason IS NOT NULL),
  CHECK (transaction_type NOT IN ('savings_deposit','withdrawal') OR savings_account_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_tx_group ON payment_transactions(group_id, transaction_type, status);
CREATE INDEX IF NOT EXISTS idx_tx_member ON payment_transactions(member_id);

CREATE TABLE IF NOT EXISTS contributions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES "groups"(id),
  member_id INTEGER NOT NULL REFERENCES users(id),
  membership_id INTEGER NOT NULL REFERENCES group_memberships(id),
  transaction_id INTEGER NOT NULL UNIQUE REFERENCES payment_transactions(id),
  cycle_number INTEGER NOT NULL CHECK (cycle_number >= 1),
  due_date TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  penalty_amount INTEGER NOT NULL DEFAULT 0 CHECK (penalty_amount >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contributions_membership ON contributions(membership_id, cycle_number);

CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  savings_account_id INTEGER NOT NULL REFERENCES savings_accounts(id),
  member_id INTEGER NOT NULL REFERENCES users(id),
  group_id INTEGER NOT NULL REFERENCES "groups"(id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  receive_method TEXT NOT NULL CHECK (receive_method IN ('gcash','maya','bank_transfer','cash')),
  receive_account TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  review_remarks TEXT, reviewed_by INTEGER REFERENCES users(id), reviewed_at TEXT,
  transaction_id INTEGER UNIQUE REFERENCES payment_transactions(id),
  requested_at TEXT NOT NULL, completed_at TEXT,
  CHECK (receive_method = 'cash' OR receive_account IS NOT NULL),
  CHECK (status <> 'rejected' OR review_remarks IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL REFERENCES "groups"(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES users(id),
  membership_id INTEGER NOT NULL REFERENCES group_memberships(id),
  queue_position INTEGER NOT NULL CHECK (queue_position >= 1),
  cycle_number INTEGER NOT NULL,
  scheduled_date TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','completed','cancelled')),
  transaction_id INTEGER UNIQUE REFERENCES payment_transactions(id),
  remarks TEXT, processed_by INTEGER REFERENCES users(id), processed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_payout_position ON payouts(group_id, queue_position) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS uq_payout_membership ON payouts(membership_id) WHERE status <> 'cancelled';

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('application','contribution','group','invitation','organizer_application','payout','savings','system','verification','wallet','withdrawal')),
  title TEXT NOT NULL, message TEXT NOT NULL, link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL CHECK (actor_role IN ('admin','organizer','member','system')),
  action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER,
  description TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at);
