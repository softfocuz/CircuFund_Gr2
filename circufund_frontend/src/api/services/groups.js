import { api } from "../client";

export const groupService = {
  list: (query) => api.get("/api/groups", { query }),
  get: (id) => api.get(`/api/groups/${id}`),
  create: (payload) => api.post("/api/groups", payload),
  update: (id, payload) => api.put(`/api/groups/${id}`, payload),
  setStatus: (id, status, reason) => api.patch(`/api/groups/${id}/status`, { status, reason }),
  remove: (id) => api.delete(`/api/groups/${id}`),
  getRules: (id) => api.get(`/api/groups/${id}/rules`),
  saveRules: (id, payload) => api.put(`/api/groups/${id}/rules`, payload),
  schedule: (id) => api.get(`/api/groups/${id}/schedule`),
  members: (id, query) => api.get(`/api/groups/${id}/members`, { query }),
  invite: (id, email, participates_savings) => api.post(`/api/groups/${id}/invitations`, { email, participates_savings }),
  removeMember: (id, membershipId, reason) => api.patch(`/api/groups/${id}/members/${membershipId}/remove`, { reason }),
  savings: (id) => api.get(`/api/groups/${id}/savings`),
};

export const membershipService = {
  mine: () => api.get("/api/memberships/me"),
  respond: (id, decision) => api.patch(`/api/memberships/${id}/response`, { decision }),
};

export const applicationService = {
  submit: (payload) => api.post("/api/applications", payload),
  mine: (query) => api.get("/api/applications/me", { query }),
  list: (query) => api.get("/api/applications", { query }),
  get: (id) => api.get(`/api/applications/${id}`),
  review: (id, status, remarks) => api.patch(`/api/applications/${id}/status`, { status, remarks }),
  withdraw: (id) => api.delete(`/api/applications/${id}`),
};
