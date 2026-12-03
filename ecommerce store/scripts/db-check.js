const { verifyDatabaseConnection, closeDatabase } = require("../src/db");

async function checkDatabase() {
  try {
    const result = await verifyDatabaseConnection();
    console.log(`Connected to PostgreSQL database "${result.database}".`);
  } finally {
    await closeDatabase();
  }
}

checkDatabase().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
