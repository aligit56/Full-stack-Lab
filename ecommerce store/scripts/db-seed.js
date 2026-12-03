const fs = require("node:fs/promises");
const path = require("node:path");
const { pool, closeDatabase } = require("../src/db");

async function seedProducts() {
  const storeFile = path.join(__dirname, "..", "data", "store.json");
  const state = JSON.parse(await fs.readFile(storeFile, "utf8"));
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;
    for (const product of state.products || []) {
      await client.query(
        `INSERT INTO products
         (id, name, price, category, description, image, tag, rating, review_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO NOTHING`,
        [product.id, product.name, product.price, product.category,
          product.description, product.image, product.tag || null,
          product.rating ?? null, product.reviewCount || 0]
      );
    }

    await client.query(
      `SELECT setval(
         pg_get_serial_sequence('products', 'id'),
         GREATEST(COALESCE(MAX(id), 0), 1),
         EXISTS (SELECT 1 FROM products)
       ) FROM products`
    );
    await client.query("COMMIT");
    transactionStarted = false;
    console.log(`Seeded ${state.products.length} sample products (existing IDs were preserved).`);
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Seed rollback failed:", rollbackError.message);
      }
    }
    throw error;
  } finally {
    client.release();
    await closeDatabase();
  }
}

seedProducts().catch((error) => {
  console.error("Database seeding failed:", error.message);
  process.exitCode = 1;
});
