const apps = require("./organizerApplications.service");

module.exports = function registerOrganizerApplications(route) {
  route("POST", "/api/organizer-applications", ["member"], apps.submit);
  route("GET", "/api/organizer-applications/me", ["member", "organizer"], apps.mine);
  route("GET", "/api/organizer-applications", ["admin"], apps.list);
  route("GET", "/api/organizer-applications/:id", ["admin", "member", "organizer"], apps.get);
  route("PATCH", "/api/organizer-applications/:id/status", ["admin"], apps.review);
};
