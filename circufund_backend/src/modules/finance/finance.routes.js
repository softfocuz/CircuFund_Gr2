const finance = require("./finance.service");

module.exports = function registerFinance(route) {
  // Group wallets
  route("GET", "/api/group-wallets/:groupId", [], finance.getWallet);
  route("PATCH", "/api/group-wallets/:groupId/lock", ["organizer"], finance.lockWallet);
  route("PATCH", "/api/group-wallets/:groupId/unlock", ["organizer"], finance.unlockWallet);
  route("GET", "/api/group-wallets/:groupId/transactions", [], finance.walletTransactions);

  // Contributions and payment verification
  route("POST", "/api/contributions", ["member"], finance.recordContribution);
  route("GET", "/api/contributions", [], finance.listContributions);
  route("PATCH", "/api/transactions/:id/status", ["organizer"], finance.verifyTransaction);

  // Personal savings
  route("GET", "/api/savings/me", ["member"], finance.mySavings);
  route("GET", "/api/groups/:id/savings", ["organizer", "admin"], finance.groupSavings);
  route("POST", "/api/savings/deposits", ["member"], finance.deposit);

  // Withdrawals
  route("POST", "/api/withdrawals", ["member"], finance.requestWithdrawal);
  route("GET", "/api/withdrawals/me", ["member"], finance.myWithdrawals);
  route("GET", "/api/withdrawals", ["organizer", "admin"], finance.listWithdrawals);
  route("PATCH", "/api/withdrawals/:id/status", ["organizer"], finance.setWithdrawalStatus);

  // Payouts
  route("GET", "/api/groups/:id/payouts", [], finance.listGroupPayouts);
  route("GET", "/api/payouts/me", ["member"], finance.myPayouts);
  route("POST", "/api/groups/:id/payouts/generate", ["organizer"], finance.generateQueue);
  route("POST", "/api/payouts", ["organizer"], finance.addPayout);
  route("PATCH", "/api/payouts/:id/position", ["organizer"], finance.movePayout);
  route("PATCH", "/api/payouts/:id/status", ["organizer"], finance.setPayoutStatus);

  // Ledger
  route("GET", "/api/transactions", [], finance.listTransactions);
  route("GET", "/api/transactions/:id", [], finance.getTransaction);
};
