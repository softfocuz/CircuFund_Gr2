const groups = require("./groups.service");

module.exports = function registerGroups(route) {
  // Groups
  route("GET", "/api/groups", [], groups.list);
  route("POST", "/api/groups", ["organizer"], groups.create);
  route("GET", "/api/groups/:id", [], groups.get);
  route("PUT", "/api/groups/:id", ["organizer"], groups.update);
  route("PATCH", "/api/groups/:id/status", ["organizer", "admin"], groups.setStatus);
  route("DELETE", "/api/groups/:id", ["organizer", "admin"], groups.remove);

  // Rules and schedule
  route("GET", "/api/groups/:id/rules", [], groups.getRules);
  route("PUT", "/api/groups/:id/rules", ["organizer"], groups.saveRules);
  route("GET", "/api/groups/:id/schedule", [], groups.schedule);

  // Members and invitations
  route("GET", "/api/groups/:id/members", [], groups.members);
  route("POST", "/api/groups/:id/invitations", ["organizer"], groups.invite);
  route("PATCH", "/api/groups/:id/members/:membershipId/remove", ["organizer"], groups.removeMember);

  // Member: own memberships
  route("GET", "/api/memberships/me", ["member"], groups.myMemberships);
  route("PATCH", "/api/memberships/:id/response", ["member"], groups.respond);
};
