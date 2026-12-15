import { api } from "../client";

// Group wallet — the group's pooled paluwagan funds.
export const walletService = {
  get: (groupId) => api.get(`/api/group-wallets/${groupId}`),
  lock: (groupId, reason) => api.patch(`/api/group-wallets/${groupId}/lock`, { reason }),
  unlock: (groupId) => api.patch(`/api/group-wallets/${groupId}/unlock`, {}),
  transactions: (groupId, query) => api.get(`/api/group-wallets/${groupId}/transactions`, { query }),
};

// Contributions — members paying into a group wallet.
export const contributionService = {
  record: (payload) => api.post("/api/contributions", payload),
  list: (query) => api.get("/api/contributions", { query }),
};

// Personal savings — a member's own savings, separate from the group wallet.
export const savingsService = {
  mine: () => api.get("/api/savings/me"),
  deposit: (payload) => api.post("/api/savings/deposits", payload),
};

// Withdrawals — requests to take money out of personal savings.
export const withdrawalService = {
  request: (payload) => api.post("/api/withdrawals", payload),
  mine: () => api.get("/api/withdrawals/me"),
  list: (query) => api.get("/api/withdrawals", { query }),
  setStatus: (id, status, extra = {}) => api.patch(`/api/withdrawals/${id}/status`, { status, ...extra }),
};

// Payouts — money released from the group wallet to the member whose turn it is.
export const payoutService = {
  forGroup: (groupId) => api.get(`/api/groups/${groupId}/payouts`),
  mine: () => api.get("/api/payouts/me"),
  generate: (groupId, order) => api.post(`/api/groups/${groupId}/payouts/generate`, { order }),
  add: (payload) => api.post("/api/payouts", payload),
  move: (id, direction) => api.patch(`/api/payouts/${id}/position`, { direction }),
  setStatus: (id, status, extra = {}) => api.patch(`/api/payouts/${id}/status`, { status, ...extra }),
};

// Payment transactions — the ledger of every money movement and its status.
export const transactionService = {
  list: (query) => api.get("/api/transactions", { query }),
  get: (id) => api.get(`/api/transactions/${id}`),
  verify: (id, status, failure_reason) => api.patch(`/api/transactions/${id}/status`, { status, failure_reason }),
};
