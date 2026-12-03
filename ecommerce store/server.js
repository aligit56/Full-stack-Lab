require("dotenv").config();
const { createNestApp } = require("./src/nest/createNestApp");
const { verifyDatabaseConnection, closeDatabase } = require("./src/db");

async function bootstrap() {
  const port = Number(process.env.PORT) || 3001;
  await verifyDatabaseConnection();
  const app = await createNestApp();
  await app.listen(port);
  console.log(`Morrow Supply API listening at http://localhost:${port}`);
  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; shutting down cleanly.`);
    try {
      await app.close();
    } catch (error) {
      console.error("HTTP server shutdown failed:", error.message);
      process.exitCode = 1;
    }
    try {
      await closeDatabase();
    } catch (error) {
      console.error("PostgreSQL pool shutdown failed:", error.message);
      process.exitCode = 1;
    }
  };
  process.once("SIGINT", () => { void shutdown("SIGINT"); });
  process.once("SIGTERM", () => { void shutdown("SIGTERM"); });
}

bootstrap().catch(async (error) => {
  console.error(error.message);
  try {
    await closeDatabase();
  } catch (closeError) {
    console.error("Could not close the PostgreSQL pool:", closeError.message);
  }
  process.exitCode = 1;
});
