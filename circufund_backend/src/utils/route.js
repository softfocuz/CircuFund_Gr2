// Route registry. Every endpoint is declared as
//   route(method, path, roles, handler)
// exactly like the frontend's mock server, so each Express route matches a mock route 1:1.
//
//   roles = null          -> public
//   roles = []            -> any signed-in user
//   roles = ["admin", …]  -> only these roles
//
// handler({ params, query, body, user, req }) returns the payload; this wrapper sends
// { data: payload } with 201 for POST (except login) and 200 otherwise.

const express = require("express");
const db = require("../config/database");
const { authenticate } = require("../middleware/auth");

const registry = [];

function patternRegex(pattern) {
  return new RegExp(`^${pattern.replace(/:([a-zA-Z_]+)/g, "([^/]+)")}$`);
}

function createApiRouter() {
  const router = express.Router();

  function route(method, pattern, roles, handler, { before = [] } = {}) {
    registry.push({ method, pattern, regex: patternRegex(pattern) });
    router[method.toLowerCase()](pattern, ...before, async (req, res) => {
      const data = await db.exclusive(method !== "GET", async () => {
        const user = roles === null ? null : await authenticate(req, roles);
        return handler({ params: req.params, query: req.query || {}, body: req.body || {}, user, req });
      });
      const status = method === "POST" && !pattern.endsWith("/login") ? 201 : 200;
      res.status(status).json({ data: data === undefined ? null : data });
    });
  }

  return { router, route };
}

/** Unknown /api paths: 405 when the path exists with another method, otherwise 404. */
function notFoundHandler(req, res) {
  const path = req.baseUrl + req.path;
  const candidates = registry.filter((r) => r.regex.test(path));
  if (candidates.length) {
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: `${req.method} is not allowed on ${path}.` } });
  }
  return res.status(404).json({ error: { code: "NOT_FOUND", message: `No endpoint ${req.method} ${path}.` } });
}

module.exports = { createApiRouter, notFoundHandler, registry };
