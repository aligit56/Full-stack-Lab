const { pool: defaultPool } = require("./db");
const ApiError = require("./ApiError");

const number = (value) => Number(value);

function productFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    price: number(row.price),
    category: row.category,
    description: row.description,
    image: row.image,
    ...(row.tag !== undefined ? { tag: row.tag } : {}),
    ...(row.rating !== null ? { rating: number(row.rating) } : {}),
    ...(row.review_count !== undefined ? { reviewCount: row.review_count } : {})
  };
}

class PostgresStore {
  constructor(databasePool = defaultPool) {
    this.pool = databasePool;
  }

  async listProducts({ category, search } = {}) {
    const values = [];
    const conditions = [];
    if (category) {
      values.push(category);
      conditions.push(`LOWER(category) = LOWER($${values.length})`);
    }
    if (search) {
      values.push(`%${search.toLowerCase()}%`);
      conditions.push(`(LOWER(name) LIKE $${values.length} OR LOWER(description) LIKE $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await this.pool.query(
      `SELECT * FROM products ${where} ORDER BY id`,
      values
    );
    return result.rows.map(productFromRow);
  }

  async getProduct(id) {
    const result = await this.pool.query("SELECT * FROM products WHERE id = $1", [id]);
    return productFromRow(result.rows[0]);
  }

  async createProduct(attributes) {
    const result = await this.pool.query(
      `INSERT INTO products (name, price, category, description, image, tag, rating, review_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [attributes.name, attributes.price, attributes.category, attributes.description,
       attributes.image, attributes.tag ?? null, attributes.rating ?? null,
       attributes.reviewCount ?? 0]
    );
    return productFromRow(result.rows[0]);
  }

  async updateProduct(id, attributes, { replace = false } = {}) {
    if (replace) {
      const result = await this.pool.query(
        `UPDATE products SET name=$2, price=$3, category=$4, description=$5,
         image=$6, tag=$7, rating=$8, review_count=$9 WHERE id=$1 RETURNING *`,
        [id, attributes.name, attributes.price, attributes.category, attributes.description,
         attributes.image, attributes.tag ?? null, attributes.rating ?? null,
         attributes.reviewCount ?? 0]
      );
      return productFromRow(result.rows[0]);
    }
    const result = await this.pool.query(
      `UPDATE products SET
         name=COALESCE($2,name), price=COALESCE($3,price), category=COALESCE($4,category),
         description=COALESCE($5,description), image=COALESCE($6,image),
         tag=COALESCE($7,tag), rating=COALESCE($8,rating), review_count=COALESCE($9,review_count)
       WHERE id=$1 RETURNING *`,
      [id, attributes.name, attributes.price, attributes.category, attributes.description,
       attributes.image, attributes.tag, attributes.rating, attributes.reviewCount]
    );
    return productFromRow(result.rows[0]);
  }

  async deleteProduct(id) {
    const result = await this.pool.query("DELETE FROM products WHERE id=$1", [id]);
    return result.rowCount > 0;
  }

  async expandCart(cartId) {
    await this.pool.query("INSERT INTO carts (id) VALUES ($1) ON CONFLICT (id) DO NOTHING", [cartId]);
    const result = await this.pool.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.category,
              p.description, p.image, p.tag, p.rating, p.review_count
       FROM cart_items ci JOIN products p ON p.id=ci.product_id
       WHERE ci.cart_id=$1 ORDER BY ci.product_id`,
      [cartId]
    );
    const items = result.rows.map((row) => {
      const quantity = row.quantity;
      const price = number(row.price);
      return {
        product: {
          id: row.product_id,
          name: row.name,
          price,
          category: row.category,
          description: row.description,
          image: row.image,
          tag: row.tag,
          rating: row.rating === null ? undefined : number(row.rating),
          reviewCount: row.review_count
        },
        quantity,
        lineTotal: number((price * quantity).toFixed(2))
      };
    });
    const subtotal = number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const shipping = subtotal === 0 || subtotal >= 75 ? 0 : 8;
    return { items, subtotal, shipping, total: number((subtotal + shipping).toFixed(2)) };
  }

  async getCart(cartId) { return this.expandCart(cartId); }

  async addCartItem(cartId, productId, quantity) {
    const product = await this.getProduct(productId);
    if (!product) throw ApiError.notFound("Product not found");
    await this.pool.query("INSERT INTO carts (id) VALUES ($1) ON CONFLICT (id) DO NOTHING", [cartId]);
    await this.pool.query(
      `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES ($1,$2,$3)
       ON CONFLICT (cart_id, product_id) DO UPDATE
       SET quantity = LEAST(99, cart_items.quantity + EXCLUDED.quantity)`,
      [cartId, productId, quantity]
    );
    return this.expandCart(cartId);
  }

  async setCartQuantity(cartId, productId, quantity) {
    if (quantity === 0) {
      const result = await this.pool.query(
        "DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2", [cartId, productId]
      );
      if (result.rowCount === 0) throw ApiError.notFound("Cart item not found");
    } else {
      const result = await this.pool.query(
        "UPDATE cart_items SET quantity=$3 WHERE cart_id=$1 AND product_id=$2",
        [cartId, productId, quantity]
      );
      if (result.rowCount === 0) throw ApiError.notFound("Cart item not found");
    }
    return this.expandCart(cartId);
  }

  async removeCartItem(cartId, productId) {
    const result = await this.pool.query(
      "DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2", [cartId, productId]
    );
    if (result.rowCount === 0) throw ApiError.notFound("Cart item not found");
    return this.expandCart(cartId);
  }

  async createOrder(cartId, customer, userId = null) {
    const client = await this.pool.connect();
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      const cart = await client.query(
        `SELECT ci.product_id, ci.quantity, p.name, p.price
         FROM cart_items ci
         JOIN products p ON p.id=ci.product_id
         WHERE ci.cart_id=$1
         ORDER BY ci.product_id
         FOR UPDATE OF ci, p`,
        [cartId]
      );
      if (cart.rowCount === 0) {
        throw ApiError.badRequest("Cannot create an order with an empty cart");
      }

      const items = cart.rows.map((row) => {
        const price = number(row.price);
        return {
          productId: row.product_id,
          name: row.name,
          price,
          quantity: row.quantity,
          lineTotal: number((price * row.quantity).toFixed(2))
        };
      });
      const subtotal = number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
      const shipping = subtotal >= 75 ? 0 : 8;
      const total = number((subtotal + shipping).toFixed(2));
      const createdAt = new Date().toISOString();
      const statusHistory = [{ status: "received", label: "Order received", createdAt }];
      const orderResult = await client.query(
        `INSERT INTO orders
         (user_id, customer, subtotal, shipping, total, status, status_history, created_at)
         VALUES ($1,$2,$3,$4,$5,'received',$6,$7) RETURNING *`,
        [userId, customer, subtotal, shipping, total, JSON.stringify(statusHistory), createdAt]
      );
      const order = orderResult.rows[0];
      for (const item of items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, name, price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [order.id, item.productId, item.name, item.price, item.quantity, item.lineTotal]
        );
      }
      await client.query("DELETE FROM cart_items WHERE cart_id=$1", [cartId]);
      await client.query("COMMIT");
      transactionStarted = false;
      return { id: order.id, items, subtotal, shipping, total, customer,
        userId, ownerEmail: customer.email, status: "received", statusHistory,
        createdAt: order.created_at.toISOString() };
    } catch (error) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Could not roll back failed order transaction:", rollbackError.message);
        }
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async listOrders(userId = null) {
    if (userId === null) return [];
    const result = await this.pool.query(
      `SELECT o.*, COALESCE(json_agg(json_build_object(
         'productId', oi.product_id, 'name', oi.name, 'price', oi.price,
         'quantity', oi.quantity, 'lineTotal', oi.line_total
       ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
       WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.created_at DESC`,
      [userId]
    );
    return result.rows.map((row) => this.formatOrder(row));
  }

  async getOrder(id, userId = null) {
    const result = await this.pool.query(
      `SELECT o.*, COALESCE(json_agg(json_build_object(
         'productId', oi.product_id, 'name', oi.name, 'price', oi.price,
         'quantity', oi.quantity, 'lineTotal', oi.line_total
       ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
       WHERE o.id=$1 ${userId === null ? "" : "AND o.user_id=$2"} GROUP BY o.id`,
      userId === null ? [id] : [id, userId]
    );
    return result.rows[0] ? this.formatOrder(result.rows[0]) : null;
  }

  formatOrder(row) {
    return {
      id: row.id,
      items: row.items,
      subtotal: number(row.subtotal),
      shipping: number(row.shipping),
      total: number(row.total),
      customer: row.customer,
      userId: row.user_id,
      ownerEmail: row.customer.email,
      status: row.status,
      statusHistory: row.status_history,
      createdAt: row.created_at
    };
  }

  async findUserByEmail(email) {
    const result = await this.pool.query(
      "SELECT * FROM users WHERE LOWER(email)=LOWER($1)",
      [email]
    );
    return result.rows[0] ? this.userFromRow(result.rows[0]) : null;
  }

  async getUserById(id) {
    const result = await this.pool.query("SELECT * FROM users WHERE id=$1", [id]);
    return result.rows[0] ? this.userFromRow(result.rows[0]) : null;
  }

  async createUser(attributes) {
    if (await this.findUserByEmail(attributes.email)) {
      throw ApiError.conflict("An account with this email already exists");
    }
    try {
      const result = await this.pool.query(
        `INSERT INTO users (name, email, password_salt, password_hash, created_at)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [attributes.name, attributes.email.toLowerCase(), attributes.passwordSalt,
         attributes.passwordHash, attributes.createdAt]
      );
      return this.userFromRow(result.rows[0]);
    } catch (error) {
      if (error.code === "23505") {
        throw ApiError.conflict("An account with this email already exists");
      }
      throw error;
    }
  }

  userFromRow(row) {
    return { id: row.id, name: row.name, email: row.email,
      passwordSalt: row.password_salt, passwordHash: row.password_hash,
      createdAt: row.created_at };
  }
}

module.exports = PostgresStore;
