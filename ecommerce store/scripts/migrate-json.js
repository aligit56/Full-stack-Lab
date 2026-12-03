const fs = require("node:fs/promises");
const path = require("node:path");
const { pool, closeDatabase } = require("../src/db");

async function migrateJsonData() {
  const filePath = path.join(__dirname, "..", "data", "store.json");
  const state = JSON.parse(await fs.readFile(filePath, "utf8"));
  const client = await pool.connect();
  const userIds = new Map();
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

    for (const user of state.users || []) {
      await client.query(
        `INSERT INTO users (id, name, email, password_salt, password_hash, created_at)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT DO NOTHING`,
        [user.id, user.name, user.email.toLowerCase(), user.passwordSalt,
          user.passwordHash, user.createdAt || new Date().toISOString()]
      );
      const existingUser = await client.query(
        "SELECT id FROM users WHERE LOWER(email)=LOWER($1)",
        [user.email]
      );
      if (existingUser.rows[0]) userIds.set(user.id, existingUser.rows[0].id);
    }

    for (const [cartId, cart] of Object.entries(state.carts || {})) {
      await client.query(
        "INSERT INTO carts (id) VALUES ($1) ON CONFLICT (id) DO NOTHING",
        [cartId]
      );
      for (const item of cart.items || []) {
        await client.query(
          `INSERT INTO cart_items (cart_id, product_id, quantity)
           VALUES ($1,$2,$3) ON CONFLICT (cart_id,product_id) DO NOTHING`,
          [cartId, item.productId, item.quantity]
        );
      }
    }

    for (const order of state.orders || []) {
      let userId = userIds.get(order.userId) || null;
      if (!userId && order.customer?.email) {
        const owner = await client.query(
          "SELECT id FROM users WHERE LOWER(email)=LOWER($1)",
          [order.customer.email]
        );
        userId = owner.rows[0]?.id || null;
      }
      const insertedOrder = await client.query(
        `INSERT INTO orders
         (id, user_id, customer, subtotal, shipping, total, status, status_history, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [order.id, userId, JSON.stringify(order.customer), order.subtotal,
          order.shipping, order.total, order.status || "received",
          JSON.stringify(order.statusHistory || []),
          order.createdAt || new Date().toISOString()]
      );

      if (insertedOrder.rowCount === 0) continue;
      for (const item of order.items || []) {
        await client.query(
          `INSERT INTO order_items
           (order_id, product_id, name, price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [order.id, item.productId || null, item.name,
            item.price, item.quantity, item.lineTotal]
        );
      }
    }

    for (const table of ["products", "users", "orders", "order_items"]) {
      await client.query(
        `SELECT setval(
           pg_get_serial_sequence($1, 'id'),
           GREATEST(COALESCE(MAX(id), 0), 1),
           EXISTS (SELECT 1 FROM ${table})
         ) FROM ${table}`,
        [table]
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;
    console.log("Legacy JSON data imported without replacing existing database records.");
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("JSON migration rollback failed:", rollbackError.message);
      }
    }
    throw error;
  } finally {
    client.release();
    await closeDatabase();
  }
}

migrateJsonData().catch((error) => {
  console.error("JSON migration failed:", error.message);
  process.exitCode = 1;
});
