const system = require("./system.service");

module.exports = function registerSystem(route) {
  route("GET", "/api/notifications", [], system.listNotifications);
  route("PATCH", "/api/notifications/read-all", [], system.markAllRead);
  route("PATCH", "/api/notifications/:id/read", [], system.markRead);
  route("DELETE", "/api/notifications/:id", [], system.deleteNotification);

  route("GET", "/api/activity-logs", ["admin"], system.activityLogs);

  route("GET", "/api/dashboard/summary", [], system.dashboardSummary);
};
