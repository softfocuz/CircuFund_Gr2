// Bearer-token authentication (JWT) and role checks.

const jwt = require("jsonwebtoken");
const db = require("../config/database");
const { HttpError, unauthenticated } = require("../utils/errors");

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error("JWT_SECRET is missing. Add it to the .env file.");
  return value;
}

function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, secret(), { expiresIn: process.env.JWT_EXPIRES_IN || "1d" });
}

function tokenFrom(req) {
  const header = req.headers.authorization || "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : null;
}

/**
 * Resolve the signed-in user and check their role.
 * roles: [] = any signed-in user, ["admin", ...] = only these roles.
 */
async function authenticate(req, roles) {
  const token = tokenFrom(req);
  if (!token) throw unauthenticated();
  let payload;
  try {
    payload = jwt.verify(token, secret());
  } catch {
    throw unauthenticated();
  }
  const user = await db.one("users", { id: Number(payload.sub) });
  if (!user) throw unauthenticated();
  if (user.status !== "active") {
    throw new HttpError(403, "ACCOUNT_INACTIVE", `Your account is ${user.status}. Contact the System Administrator.`);
  }
  if (roles.length && !roles.includes(user.role)) {
    throw new HttpError(403, "FORBIDDEN", "Your role is not allowed to use this feature.");
  }
  return user;
}

module.exports = { signToken, authenticate };
