// Express application: CORS, JSON bodies, every /api route, and the error envelope.

const express = require("express");
const cors = require("cors");
const { createApiRouter, notFoundHandler } = require("./utils/route");
const errorHandler = require("./middleware/errorHandler");

const registerAuth = require("./modules/auth/auth.routes");
const registerUsers = require("./modules/users/users.routes");
const registerOrganizerApplications = require("./modules/organizerApplications/organizerApplications.routes");
const registerGroups = require("./modules/groups/groups.routes");
const registerApplications = require("./modules/applications/applications.routes");
const registerFinance = require("./modules/finance/finance.routes");
const registerSystem = require("./modules/system/system.routes");

function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((s) => s.trim()) }));
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (req, res) => res.json({ data: { status: "ok" } }));

  const { router, route } = createApiRouter();
  // Same registration order as the frontend's mock server (it decides which of
  // "/x/me" and "/x/:id" matches first).
  [registerAuth, registerUsers, registerOrganizerApplications, registerGroups, registerApplications, registerFinance, registerSystem]
    .forEach((register) => register(route));
  app.use(router);
  app.use("/api", notFoundHandler);

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
