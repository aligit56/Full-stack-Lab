# Morrow Supply

Morrow Supply is a NestJS/Express e-commerce app served from one Node.js
process. Products, carts, user accounts, and orders are stored in PostgreSQL.
The storefront uses the same origin as the API; browser local storage is used
only for the cart identifier and UI preferences.

## Requirements

- Node.js 18 or newer
- PostgreSQL 14 or newer and pgAdmin 4 (Windows instructions below)

## Create and configure the database

1. In pgAdmin, connect to your local PostgreSQL server and create a database
   named `ecommerce_db` (owner: `postgres`).
2. From this folder, create a private environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Edit `.env` and set `PGPASSWORD` to your local PostgreSQL password. Keep
   `.env` private; Git ignores it. The defaults target `localhost:5432` and
   database `ecommerce_db`. Alternatively, configure a `DATABASE_URL` instead
   of the `PG*` variables.
4. Install dependencies and initialize the schema:

   ```powershell
   npm install
   npm run db:init
   ```

`db:init` is repeatable and creates or upgrades the schema without dropping
tables or rows. It connects to the database selected in `.env`; create that
database in pgAdmin first.

## Add sample data and run

Seed the sample products from `data/store.json` (existing product IDs are
preserved), then check the connection and start the application. Starting the
app builds the React storefront bundle before launching the server:

```powershell
npm run db:seed
npm run db:check
npm start
```

Open <http://localhost:3001>. Set `PORT` in `.env` to use another port. The
server verifies PostgreSQL before it starts and closes the connection pool
when it shuts down.

If you are moving data from the old JSON store, run `npm run db:migrate` once
after `db:init`. This imports products, users, carts, and orders only where
their IDs do not already exist. It does not replace existing database records
or clear existing cart/order items.

## API

Successful responses use `{ "data": ... }`; errors use
`{ "error": { "message": "..." } }`.

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Check API and PostgreSQL availability |
| GET | `/api/products` | List products; optional `category` and `search` filters |
| GET | `/api/products/:id` | Read one product |
| POST | `/api/products` | Create a product |
| PUT | `/api/products/:id` | Replace a product |
| PATCH | `/api/products/:id` | Update supplied product fields |
| DELETE | `/api/products/:id` | Delete a product and remove it from carts |
| POST | `/api/auth/signup` | Create an account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/auth/me` | Read the signed-in account |
| POST | `/api/auth/logout` | End the current session |
| GET | `/api/cart` | Read cart and totals |
| POST | `/api/cart` | Add `{ "productId": 1, "quantity": 1 }` |
| PATCH | `/api/cart/items/:productId` | Set quantity; zero removes the item |
| DELETE | `/api/cart/items/:productId` | Remove an item |
| GET | `/api/orders` | List orders for the signed-in account |
| GET | `/api/orders/:id` | Read one saved order |
| POST | `/api/orders` | Create an order from the cart and clear it |

Cart requests use the `x-cart-id` header. Product create/update bodies require
`name`, `price`, `category`, `description`, and `image`. Signup requires
`name`, `email`, and `password`; passwords are stored as salted scrypt hashes.
Order creation requires `firstName`, `lastName`, `email`, `address`, `city`,
`postalCode`, and `payment`. This demo records orders but does not process
payments. Active login sessions are held in memory and end when the server
stops.

## Database tables

- `users`: account details and password hashes; email is unique regardless of
  letter case.
- `products`: catalog values, including numeric prices and optional ratings.
- `carts` and `cart_items`: cart ownership and product quantities.
- `orders` and `order_items`: customer snapshot, totals, status history, and
  product snapshots. Deleting a user preserves orders; deleting a product
  preserves order item details.

Foreign keys and check constraints protect relationships, quantities, ratings,
and monetary values. Order creation inserts the order and its items and clears
the cart in one transaction.

## Verify and troubleshoot

Run the API unit tests with:

```powershell
npm test
```

To confirm the live database is reachable, run `npm run db:check` or open
`http://localhost:3001/api/health` while the server is running. In pgAdmin,
refresh `ecommerce_db` → Schemas → public → Tables to inspect the schema, then
use Query Tool to view records (for example, `SELECT * FROM products;`).
For importing and running the API checks in Thunder Client, see
[THUNDER_CLIENT_GUIDE.md](./THUNDER_CLIENT_GUIDE.md).

- **Connection refused:** Start the PostgreSQL Windows service and confirm
  `PGHOST`/`PGPORT` in `.env`.
- **Database does not exist:** Create `ecommerce_db` in pgAdmin before running
  `npm run db:init`.
- **Password authentication failed:** Correct `PGPASSWORD` in `.env`; never
  paste a real password into source code or commit it.
- **Port already in use:** Set a free `PORT` for the web server; PostgreSQL
  continues to use `PGPORT`.
