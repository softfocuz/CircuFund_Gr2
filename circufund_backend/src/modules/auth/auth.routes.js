const auth = require("./auth.service");

module.exports = function registerAuth(route) {
  route("POST", "/api/auth/register", null, auth.register);
  route("POST", "/api/auth/login", null, auth.login);
  route("POST", "/api/auth/logout", [], auth.logout);
  route("GET", "/api/auth/me", [], auth.me);
  route("PUT", "/api/auth/password", [], auth.changePassword);
};
