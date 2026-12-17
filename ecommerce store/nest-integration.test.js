const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Store = require("./src/Store");
const { createNestApp } = require("./src/nest/createNestApp");

let temporaryDirectory;
let app;
let baseUrl;

async function request(endpoint, method = "GET", body, headers = {}) {
  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, body: await response.json(), headers: response.headers };
}

test.before(async () => {
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "morrow-nest-test-"));
  app = await createNestApp({ store: new Store(path.join(temporaryDirectory, "store.json")) });
  await app.listen(0, "127.0.0.1");
  baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;
});

test.after(async () => {
  if (app) await app.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("Nest serves the storefront and supports the browser shopping flow", async () => {
  const home = await fetch(baseUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /id="shop-app"/);

  const products = await request("/api/products");
  assert.equal(products.status, 200);
  assert.equal(products.body.data.length, 16);
  assert.equal(products.body.data[0].name, "Still Form Cup");

  const cartHeaders = { "x-cart-id": "nest-browser-cart" };
  const added = await request("/api/cart", "POST", { productId: 1, quantity: 2 }, cartHeaders);
  assert.equal(added.status, 200);
  assert.equal(added.body.data.subtotal, 56);

  const signup = await request("/api/auth/signup", "POST", {
    name: "Morrow Customer",
    email: "customer@example.com",
    password: "secure-pass-123"
  });
  assert.equal(signup.status, 201);
  const cookie = signup.headers.get("set-cookie").split(";")[0];

  const order = await request("/api/orders", "POST", {
    firstName: "Morrow",
    lastName: "Customer",
    email: "customer@example.com",
    address: "10 Main Street",
    city: "Lahore",
    postalCode: "54000",
    payment: "Pay on delivery"
  }, { ...cartHeaders, Cookie: cookie });
  assert.equal(order.status, 201);
  assert.equal(order.body.data.total, 64);

  const emptyCart = await request("/api/cart", "GET", undefined, cartHeaders);
  assert.equal(emptyCart.body.data.items.length, 0);
  const orderHistory = await request("/api/orders", "GET", undefined, { Cookie: cookie });
  assert.equal(orderHistory.status, 200);
  assert.equal(orderHistory.body.data[0].id, order.body.data.id);
});