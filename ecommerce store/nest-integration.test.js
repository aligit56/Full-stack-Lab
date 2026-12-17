const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const Store = require("./src/Store");
const { createNestApp } = require("./src/nest/createNestApp");
const { createFrontendApp } = require("./scripts/frontend-server");

let temporaryDirectory;
let app;
let baseUrl;
let frontendServer;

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
  if (frontendServer) {
    await new Promise((resolve, reject) => {
      frontendServer.close((error) => error ? reject(error) : resolve());
    });
  }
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

test("separate frontend server serves the storefront and proxies API requests", async () => {
  const apiPort = new URL(baseUrl).port;
  const frontendApp = createFrontendApp({ apiHost: "127.0.0.1", apiPort });
  frontendServer = await new Promise((resolve, reject) => {
    const server = frontendApp.listen(0, "127.0.0.1", () => resolve(server));
    server.once("error", reject);
  });
  const frontendUrl = `http://127.0.0.1:${frontendServer.address().port}`;

  const home = await fetch(frontendUrl);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /id="shop-app"/);

  const productsResponse = await fetch(`${frontendUrl}/api/products`);
  assert.equal(productsResponse.status, 200);
  const products = await productsResponse.json();
  assert.equal(products.data.length, 16);

  const cartResponse = await fetch(`${frontendUrl}/api/cart`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-cart-id": "split-server-cart"
    },
    body: JSON.stringify({ productId: 1, quantity: 1 })
  });
  assert.equal(cartResponse.status, 200);
  assert.equal((await cartResponse.json()).data.items.length, 1);
});