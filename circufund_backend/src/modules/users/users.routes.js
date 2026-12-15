const users = require("./users.service");
const { rawMultipart } = require("../../middleware/upload");

module.exports = function registerUsers(route) {
  // Own profile
  route("GET", "/api/users/me", [], users.getMe);
  route("PUT", "/api/users/me", [], users.updateMe);

  // Identity documents
  route("GET", "/api/identity-documents/me", [], users.myIdentityDocuments);
  route("POST", "/api/identity-documents", [], users.submitIdentityDocument);
  route("PATCH", "/api/identity-documents/:id/verification", ["organizer", "admin"], users.verifyIdentityDocument);

  // Uploads: multipart/form-data, field "file"
  route("POST", "/api/uploads", [], users.upload, { before: [rawMultipart] });

  // Admin: user management
  route("GET", "/api/admin/users", ["admin"], users.listUsers);
  route("GET", "/api/admin/users/:id", ["admin"], users.getUser);
  route("POST", "/api/admin/users", ["admin"], users.createUser);
  route("PUT", "/api/admin/users/:id", ["admin"], users.updateUser);
  route("PATCH", "/api/admin/users/:id/status", ["admin"], users.setUserStatus);
  route("DELETE", "/api/admin/users/:id", ["admin"], users.deleteUser);
};
