require("dotenv").config({ path: require("node:path").join(__dirname, "..", ".env") });

const fs = require("node:fs");
const path = require("node:path");
const pool = require("../src/db");

async function migrate() {
  const filePath = path.join(__dirname, "..", "data", "store.json");
  const state = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const product of state.products || []) {
      await client.query(
        `INSERT INTO products
         (id,name,price,category,description,image,tag,rating,review_count)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           name=EXCLUDED.name, price=EXCLUDED.price, category=EXCLUDED.category,
           description=EXCLUDED.description, image=EXCLUDED.image,
           tag=EXCLUDED.tag, rating=EXCLUDED.rating,
           review_count=EXCLUDED.review_count`,
        [product.id, product.name, product.price, product.category,
         product.description, product.image, product.tag || null,
         product.rating || null, product.reviewCount || 0]
      );
    }

    for (const user of state.users || []) {
      await client.query(
        `INSERT INTO users
         (id,name,email,password_salt,password_hash,created_at)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (id) DO UPDATE SET
           name=EXCLUDED.name,email=EXCLUDED.email,
           password_salt=EXCLUDED.password_salt,
           password_hash=EXCLUDED.password_hash,
           created_at=EXCLUDED.created_at`,
        [user.id, user.name, user.email, user.passwordSalt,
         user.passwordHash, user.createdAt || new Date().toISOString()]
      );
    }

    for (const [cartId, cart] of Object.entries(state.carts || {})) {
      await client.query("INSERT INTO carts (id) VALUES ($1) ON CONFLICT (id) DO NOTHING", [cartId]);
      await client.query("DELETE FROM cart_items WHERE cart_id=$1", [cartId]);
      for (const item of cart.items || []) {
        await client.query(
          `INSERT INTO cart_items (cart_id,product_id,quantity)
           VALUES ($1,$2,$3) ON CONFLICT (cart_id,product_id)
           DO UPDATE SET quantity=EXCLUDED.quantity`,
          [cartId, item.productId, item.quantity]
        );
      }
    }

    for (const order of state.orders || []) {
      await client.query(
        `INSERT INTO orders
         (id,user_id,customer,subtotal,shipping,total,status,status_history,created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           user_id=EXCLUDED.user_id,customer=EXCLUDED.customer,
           subtotal=EXCLUDED.subtotal,shipping=EXCLUDED.shipping,
           total=EXCLUDED.total,status=EXCLUDED.status,
           status_history=EXCLUDED.status_history,created_at=EXCLUDED.created_at`,
        [order.id, order.userId || null, JSON.stringify(order.customer),
         order.subtotal, order.shipping, order.total,
         order.status || "received", JSON.stringify(order.statusHistory || []),
         order.createdAt || new Date().toISOString()]
      );
      await client.query("DELETE FROM order_items WHERE order_id=$1", [order.id]);
      for (const item of order.items || []) {
        await client.query(
          `INSERT INTO order_items
           (order_id,product_id,name,price,quantity,line_total)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [order.id, item.productId || null, item.name,
           item.price, item.quantity, item.lineTotal]
        );
      }
    }

    await client.query("SELECT setval('products_id_seq', COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM products");
    await client.query("SELECT setval('users_id_seq', COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM users");
    await client.query("SELECT setval('orders_id_seq', COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM orders");

    await client.query("COMMIT");
    console.log("Successfully migrated data/store.json into PostgreSQL.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
