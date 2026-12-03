const { Controller, Get } = require("@nestjs/common");
const { pool } = require("../db");
const ApiError = require("../ApiError");

class HealthController {
  async check() {
    try {
      await pool.query("SELECT 1");
      return { status: "ok", database: "connected" };
    } catch (error) {
      const unavailable = ApiError.unavailable("Database unavailable");
      unavailable.cause = error;
      throw unavailable;
    }
  }
}

Controller("/api")(HealthController);
Get("/health")(
  HealthController.prototype,
  "check",
  Object.getOwnPropertyDescriptor(HealthController.prototype, "check")
);

module.exports = HealthController;
