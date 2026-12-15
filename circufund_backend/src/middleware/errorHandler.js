// Turns every error into the API error envelope the frontend's api/client.js reads:
//   { "error": { "code", "message", "details" } }

const { HttpError } = require("../utils/errors");

function send(res, status, code, message, details) {
  res.status(status).json({ error: { code, message, details: details || null } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return send(res, err.status, err.code, err.message, err.details);

  // Body parser errors.
  if (err.type === "entity.parse.failed") return send(res, 400, "VALIDATION_ERROR", "The request body is not valid JSON.");
  if (err.type === "entity.too.large") return send(res, 400, "VALIDATION_ERROR", "Files must be 5 MB or smaller.", { file: "Max 5 MB." });

  // SQLite constraint safety net (the services validate first; this catches anything missed).
  if (err.code === "SQLITE_CONSTRAINT") {
    const msg = String(err.message);
    if (msg.includes("UNIQUE")) return send(res, 409, "CONFLICT", "This record already exists.");
    if (msg.includes("FOREIGN KEY")) return send(res, 409, "CONFLICT", "This record is linked to other records and cannot be changed this way.");
    return send(res, 400, "VALIDATION_ERROR", "Some details are invalid.");
  }

  console.error("[circufund]", err);
  return send(res, 500, "INTERNAL_ERROR", "Unexpected server error.");
}

module.exports = errorHandler;
