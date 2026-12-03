# Thunder Client API testing guide

The files in `thunder-tests` provide an importable API collection and local
environment for the PostgreSQL-backed store. The collection is saved in the
Postman v2.1 interchange format because Thunder Client 3.2.7 can import it.
This does not require the Postman application or Newman.

## Before testing

1. Start PostgreSQL and make sure `ecommerce_db` has been initialized and
   seeded:

   ```powershell
   npm run db:check
   npm run db:init
   npm run db:seed
   npm start
   ```

2. Confirm `http://localhost:3001/api/health` reports
   `{"data":{"status":"ok","database":"connected"}}`.
3. If the web-server port is occupied, set `PORT` in `.env` to a free port,
   restart the server, and update the environment's `baseUrl` to match. In the
   current workspace, port 3001 was already occupied, so live verification
   used port 3002.

## Import into Thunder Client

1. In VS Code, open the Thunder Client sidebar.
2. In **Collections**, choose **Import** and select
   `thunder-tests/Ecommerce_PostgreSQL_API_Testing.json`.
3. In **Env**, choose **Import** and select
   `thunder-tests/Ecommerce_Local_Environment.json`.
4. Select the **Ecommerce Local** environment.
5. Set `baseUrl` to the running app URL, for example
   `http://localhost:3001` or `http://localhost:3002`.
6. Set `testEmail` to a new disposable email address and set `testPassword` to
   a temporary password of at least eight characters. Keep credentials and
   session cookies private. The supplied values are placeholders.
7. Leave `authToken` and `userId` blank. Signup/login requests save the current
   user ID and session cookie to the active Thunder Client environment.

Run requests in the order listed below, especially within **Authentication**
and **Order Management**. The tests create an account, a temporary product,
cart contents, and an order in your selected database. The product test
deletes only the product it creates; the test account and order remain for
inspection. Do not run these mutations against a database whose test records
you do not want.

## Collection contents and expected behavior

| Group | Requests |
| --- | --- |
| Health Check | `GET /api/health` — HTTP 200 and database connected |
| Authentication | Signup (201), valid login (200), current account (200), invalid login (401), duplicate signup (409), missing/invalid signup fields (400), unauthenticated/invalid-session order reads (401), logout (200) |
| Products | List and get (200), category/search filters (200), create (201), patch/replace (200), delete test product (200) |
| Cart Management | Read/add/update/remove cart items (200), reject invalid quantity (400), reject nonexistent product (404), reject invalid `x-cart-id` (400) |
| Order Management | Login (200), prepare cart (200), place order (201), read the signed-in user's history/order (200), reject nonexistent order (404), reject order from empty cart (400) |
| Validation and Error Testing | Reject missing/non-numeric product IDs, invalid price/rating, invalid cart ID/quantity, malformed JSON, and incomplete order with the documented 4xx responses |

Successful API responses use a `data` property; errors use
`error.message`. The order endpoint records the order but does not process a
payment. The collection is intended to be run request-by-request in the
Thunder Client UI, not through Postman/Newman.

The collection's scripts include status and response checks. The live API
verification in this project was run separately with HTTP requests; the
Thunder Client extension itself was not used to execute the collection.

## Verify saved records in pgAdmin

In pgAdmin, select `ecommerce_db`, open **Tools → Query Tool**, and run:

```sql
SELECT id, name, email, created_at
FROM users
ORDER BY id DESC;

SELECT id, name, price, category
FROM products
ORDER BY id;

SELECT id, user_id, customer->>'email' AS customer_email, total, status, created_at
FROM orders
ORDER BY id DESC;

SELECT order_id, product_id, name, quantity, price, line_total
FROM order_items
ORDER BY order_id DESC, id;

SELECT c.id, COUNT(ci.product_id) AS item_count
FROM carts AS c
LEFT JOIN cart_items AS ci ON ci.cart_id = c.id
GROUP BY c.id
ORDER BY c.id DESC;
```

Order creation is transactional: the order and product snapshots are saved
together, then the cart items are cleared. Existing orders and order items are
preserved when a product is removed from the catalog.

## Instructor demonstration

1. Show `npm run db:check` and the successful `/api/health` response.
2. Show the imported collection/environment and run the health check.
3. Run signup and login, then show `GET /api/auth/me`.
4. List products, add an item to a cart, and show the cart total.
5. Place an order and open the account's order history.
6. Run the pgAdmin queries above to show the user, order, and immutable order
   item snapshot in PostgreSQL.
7. Restart the backend and repeat the health check and order-history request
   to demonstrate persistence.
