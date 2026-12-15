// Errors that become the API error envelope:
//   { "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { field: "message" } } }

class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details || null;
  }
}

const badRequest = (message, details) => new HttpError(400, "VALIDATION_ERROR", message, details);
const unauthenticated = () => new HttpError(401, "UNAUTHENTICATED", "Please sign in to continue.");
const forbidden = (message = "You do not have permission to do this.") => new HttpError(403, "FORBIDDEN", message);
const notFound = (what = "Record") => new HttpError(404, "NOT_FOUND", `${what} not found.`);
const conflict = (message) => new HttpError(409, "CONFLICT", message);
const unprocessable = (message) => new HttpError(422, "BUSINESS_RULE_VIOLATION", message);

module.exports = { HttpError, badRequest, unauthenticated, forbidden, notFound, conflict, unprocessable };
