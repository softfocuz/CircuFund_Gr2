import { api } from "../client";

export const notificationService = {
  list: (query) => api.get("/api/notifications", { query }),
  markRead: (id) => api.patch(`/api/notifications/${id}/read`, {}),
  markAllRead: () => api.patch("/api/notifications/read-all", {}),
  remove: (id) => api.delete(`/api/notifications/${id}`),
};

export const activityService = {
  list: (query) => api.get("/api/activity-logs", { query }),
};

export const dashboardService = {
  summary: () => api.get("/api/dashboard/summary"),
};
