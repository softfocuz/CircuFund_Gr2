import { api } from "../client";

export const profileService = {
  get: () => api.get("/api/users/me"),
  update: (payload) => api.put("/api/users/me", payload),
};

export const identityDocumentService = {
  mine: () => api.get("/api/identity-documents/me"),
  create: (payload) => api.post("/api/identity-documents", payload),
  verify: (id, verification_status, verification_remarks) =>
    api.patch(`/api/identity-documents/${id}/verification`, { verification_status, verification_remarks }),
  /**
   * Load a protected ID image for reviewers. Resolves to { mime_type, data } with data as base64.
   * NOTE: the endpoint below is an assumption; point it at your backend's restricted image route.
   */
  preview: (path) => api.get("/api/identity-documents/preview", { query: { path } }),
};

export const uploadService = {
  /** Upload one file and get back { file_path }. Real backend: multipart/form-data field "file". */
  upload(file) {
    const form = new FormData();
    form.append("file", file);
    return api.post("/api/uploads", form);
  },
};

export const adminUserService = {
  list: (query) => api.get("/api/admin/users", { query }),
  get: (id) => api.get(`/api/admin/users/${id}`),
  create: (payload) => api.post("/api/admin/users", payload),
  update: (id, payload) => api.put(`/api/admin/users/${id}`, payload),
  setStatus: (id, status, reason) => api.patch(`/api/admin/users/${id}/status`, { status, reason }),
  remove: (id) => api.delete(`/api/admin/users/${id}`),
};

export const organizerApplicationService = {
  submit: (payload) => api.post("/api/organizer-applications", payload),
  mine: () => api.get("/api/organizer-applications/me"),
  list: (query) => api.get("/api/organizer-applications", { query }),
  get: (id) => api.get(`/api/organizer-applications/${id}`),
  review: (id, status, remarks) => api.patch(`/api/organizer-applications/${id}/status`, { status, remarks }),
};
