const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { Pool } = require("pg");

function getPort() {
  const port = Number(process.env.PGPORT || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PGPORT must be a valid TCP port.");
  }
  return port;
}

const poolOptions = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000
    }
  : {
      host: process.env.PGHOST || "localhost",
      port: getPort(),
      database: process.env.PGDATABASE || "ecommerce_db",
      user: process.env.PGUSER || "postgres",
      ...(process.env.PGPASSWORD ? { password: process.env.PGPASSWORD } : {}),
      max: 10,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000
    };

const pool = new Pool(poolOptions);

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error.message);
});

async function verifyDatabaseConnection() {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database, CURRENT_TIMESTAMP AS connected_at"
    );
    return result.rows[0];
  } catch (error) {
    const connectionError = new Error(
      "Unable to connect to PostgreSQL. Confirm the server is running, create ecommerce_db, and check the PG* settings in ecommerce store/.env."
    );
    connectionError.cause = error;
    throw connectionError;
  }
}

async function closeDatabase() {
  await pool.end();
}

module.exports = { pool, verifyDatabaseConnection, closeDatabase };
