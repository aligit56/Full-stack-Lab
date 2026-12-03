const test = require("node:test");
const assert = require("node:assert/strict");
const PostgresStore = require("./src/PostgresStore");

function createPool({ cartRows, failOnOrderItems = false }) {
  const statements = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      const statement = sql.replace(/\s+/g, " ").trim();
      statements.push({ statement, values });
      if (statement.startsWith("SELECT ci.product_id")) {
        return { rowCount: cartRows.length, rows: cartRows };
      }
      if (statement.startsWith("INSERT INTO orders")) {
        return {
          rowCount: 1,
          rows: [{ id: 42, created_at: new Date("2025-01-02T03:04:05.000Z") }]
        };
      }
      if (failOnOrderItems && statement.startsWith("INSERT INTO order_items")) {
        throw new Error("simulated item insert failure");
      }
      return { rowCount: 1, rows: [] };
    },
    release() {
      released = true;
    }
  };
  return {
    statements,
    wasReleased: () => released,
    async connect() {
      return client;
    }
  };
}

const customer = {
  firstName: "Rina",
  lastName: "Shah",
  email: "rina@example.com"
};
const cartRows = [
  { product_id: 7, quantity: 2, name: "Stoneware Cup", price: "29.95" }
];

test("PostgresStore creates an order and clears its cart in one transaction", async () => {
  const pool = createPool({ cartRows });
  const store = new PostgresStore(pool);

  const order = await store.createOrder("cart-1", customer, 9);

  assert.equal(order.id, 42);
  assert.equal(order.subtotal, 59.9);
  assert.equal(order.shipping, 8);
  assert.equal(order.total, 67.9);
  assert.equal(order.items[0].lineTotal, 59.9);
  assert.equal(order.createdAt, "2025-01-02T03:04:05.000Z");
  assert.deepEqual(
    pool.statements.map(({ statement }) => statement.split(" ")[0]),
    ["BEGIN", "SELECT", "INSERT", "INSERT", "DELETE", "COMMIT"]
  );
  assert.equal(pool.statements[1].values[0], "cart-1");
  assert.equal(pool.wasReleased(), true);
});

test("PostgresStore rolls back and releases the client when an order item fails", async () => {
  const pool = createPool({ cartRows, failOnOrderItems: true });
  const store = new PostgresStore(pool);

  await assert.rejects(
    store.createOrder("cart-1", customer, 9),
    /simulated item insert failure/
  );
  assert.equal(pool.statements.at(-1).statement, "ROLLBACK");
  assert.equal(pool.wasReleased(), true);
});

test("PostgresStore rejects empty carts and rolls back", async () => {
  const pool = createPool({ cartRows: [] });
  const store = new PostgresStore(pool);

  await assert.rejects(
    store.createOrder("cart-1", customer),
    (error) => error.status === 400 && /empty cart/.test(error.message)
  );
  assert.equal(pool.statements.at(-1).statement, "ROLLBACK");
  assert.equal(pool.wasReleased(), true);
});
