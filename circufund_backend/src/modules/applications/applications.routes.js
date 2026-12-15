const applications = require("./applications.service");

module.exports = function registerApplications(route) {
  route("POST", "/api/applications", ["member"], applications.submit);
  route("GET", "/api/applications/me", ["member"], applications.mine);
  route("GET", "/api/applications", ["organizer", "admin"], applications.list);
  route("GET", "/api/applications/:id", [], applications.get);
  route("PATCH", "/api/applications/:id/status", ["organizer"], applications.review);
  route("DELETE", "/api/applications/:id", ["member"], applications.withdraw);
};
