const fs = require("node:fs/promises");
const path = require("node:path");
const { pool, closeDatabase } = require("../src/db");

async function initializeDatabase() {
  const migration = await fs.readFile(
    path.join(__dirname, "..", "migrations", "001_init.sql"),
    "utf8"
  );
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;
    await client.query(migration);
    await client.query("COMMIT");
    transactionStarted = false;
    console.log("PostgreSQL schema initialized successfully.");
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Schema rollback failed:", rollbackError.message);
      }
    }
    throw error;
  } finally {
    client.release();
    await closeDatabase();
  }
}

initializeDatabase().catch((error) => {
  console.error("Database initialization failed:", error.message);
  process.exitCode = 1;
});
