const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const ApiError = require("./ApiError");

const seedProducts = [
  {
    id: 1,
    name: "Still Form Cup",
    price: 28,
    category: "Tableware",
    description: "Hand-thrown stoneware · Clay and chalk",
    image: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=85",
    tag: "BESTSELLER",
    rating: 4.9,
    reviewCount: 86
  },
  {
    id: 2,
    name: "Evening Glow Lamp",
    price: 96,
    category: "Lighting",
    description: "Brushed brass and linen",
    image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",
    tag: "NEW",
    rating: 4.8,
    reviewCount: 42
  },
  {
    id: 3,
    name: "Sunday Linen Throw",
    price: 74,
    category: "Textiles",
    description: "Oat · European flax",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",
    tag: "MAKER PICK",
    rating: 4.9,
    reviewCount: 31
  },
  {
    id: 4,
    name: "Quiet Shape Vase",
    price: 52,
    category: "Decor",
    description: "Chalk · Hand-finished ceramic",
    image: "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85",
    tag: "LIMITED RUN",
    rating: 4.7,
    reviewCount: 19
  },
  {
    id: 5,
    name: "Arc Stone Side Plate",
    price: 24,
    category: "Tableware",
    description: "Speckled stoneware · Made for everyday meals",
    image: "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=900&q=85",
    tag: "NEW",
    rating: 4.8,
    reviewCount: 12
  },
  {
    id: 6,
    name: "Dusk Table Lamp",
    price: 128,
    category: "Lighting",
    description: "Warm oak base · Soft cotton shade",
    image: "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=900&q=85",
    tag: "MAKER PICK",
    rating: 4.9,
    reviewCount: 8
  },
  {
    id: 7,
    name: "Soft Edge Cushion",
    price: 48,
    category: "Textiles",
    description: "Olive · Textured recycled cotton",
    image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=900&q=85",
    tag: "BESTSELLER",
    rating: 4.8,
    reviewCount: 15
  },
  {
    id: 8,
    name: "Open Form Tray",
    price: 32,
    category: "Decor",
    description: "Natural ash · A place for small things",
    image: "https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=900&q=85",
    tag: "LIMITED RUN",
    rating: 4.7,
    reviewCount: 6
  },
  {
    id: 9,
    name: "River Glass Carafe",
    price: 38,
    category: "Tableware",
    description: "Hand-blown glass · Water-clear",
    image: "https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=900&q=85",
    tag: "NEW",
    rating: 4.8,
    reviewCount: 24
  },
  {
    id: 10,
    name: "Paper Lantern",
    price: 68,
    category: "Lighting",
    description: "Washed linen · Soft ambient glow",
    image: "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",
    tag: "BESTSELLER",
    rating: 4.9,
    reviewCount: 36
  },
  {
    id: 11,
    name: "Woven Window Cloth",
    price: 36,
    category: "Textiles",
    description: "Undyed cotton · Gently textured",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85",
    tag: "MAKER PICK",
    rating: 4.6,
    reviewCount: 11
  },
  {
    id: 12,
    name: "Sculpted Oak Bowl",
    price: 58,
    category: "Decor",
    description: "Solid oak · Food-safe finish",
    image: "https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=900&q=85",
    tag: "LIMITED RUN",
    rating: 4.7,
    reviewCount: 14
  },
  {
    id: 13,
    name: "Everyday Pouring Jug",
    price: 44,
    category: "Tableware",
    description: "Glazed ceramic · Comfortable grip",
    image: "https://images.unsplash.com/photo-1577937927133-66ef06acdf18?auto=format&fit=crop&w=900&q=85",
    tag: "NEW",
    rating: 4.8,
    reviewCount: 18
  },
  {
    id: 14,
    name: "Moon Reading Lamp",
    price: 112,
    category: "Lighting",
    description: "Opal glass · Adjustable warm light",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=85",
    tag: "MAKER PICK",
    rating: 4.9,
    reviewCount: 27
  },
  {
    id: 15,
    name: "Wool Hearth Blanket",
    price: 118,
    category: "Textiles",
    description: "Soft wool blend · Forest check",
    image: "https://images.unsplash.com/photo-1580301762395-21ce84d00bc6?auto=format&fit=crop&w=900&q=85",
    tag: "LIMITED RUN",
    rating: 4.9,
    reviewCount: 22
  },
  {
    id: 16,
    name: "Pebble Catchall",
    price: 26,
    category: "Decor",
    description: "Cast stone · For small essentials",
    image: "https://images.unsplash.com/photo-1618220179428-22790b461013?auto=format&fit=crop&w=900&q=85",
    tag: "NEW",
    rating: 4.7,
    reviewCount: 9
  }
];

class Store {
  constructor(filePath = path.join(__dirname, "..", "data", "store.json")) {
    this.filePath = filePath;
    this.writeQueue = Promise.resolve();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });

    if (fs.existsSync(filePath)) {
      this.state = JSON.parse(fs.readFileSync(filePath, "utf8"));
      if (this.state && typeof this.state === "object") {
        if (!Array.isArray(this.state.users)) this.state.users = [];
        if (!Number.isSafeInteger(this.state.nextUserId)) {
          this.state.nextUserId = this.state.users.reduce((nextId, user) => (
            Math.max(nextId, user && Number.isSafeInteger(user.id) ? user.id + 1 : nextId)
          ), 1);
        }
      }
    } else {
      this.state = {
        products: seedProducts.map((product) => ({ ...product })),
        carts: {},
        orders: [],
        users: [],
        nextProductId: 17,
        nextOrderId: 1,
        nextUserId: 1,
        catalogSeedVersion: 3
      };
      fs.writeFileSync(filePath, JSON.stringify(this.state, null, 2));
    }

    this.assertState();
    if (!Number.isSafeInteger(this.state.catalogSeedVersion) || this.state.catalogSeedVersion < 3) {
      const productIds = new Set(this.state.products.map((product) => product && product.id));
      for (const product of seedProducts) {
        const existingIndex = this.state.products.findIndex((item) => item && item.id === product.id);
        if (existingIndex >= 0) {
          this.state.products[existingIndex] = {
            ...this.state.products[existingIndex],
            image: product.image
          };
        } else {
          this.state.products.push({ ...product });
          productIds.add(product.id);
        }
      }
      const nextProductId = this.state.products.reduce((nextId, product) => (
        Math.max(nextId, product && Number.isSafeInteger(product.id) ? product.id + 1 : nextId)
      ), 1);
      this.state.nextProductId = Math.max(this.state.nextProductId, nextProductId);
      for (const order of this.state.orders) {
        if (!order.userId) {
          const owner = this.state.users.find((user) => user.email === (order.ownerEmail || order.customer?.email));
          if (owner) order.userId = owner.id;
        }
        if (!Array.isArray(order.statusHistory)) {
          order.statusHistory = [{
            status: order.status || "received",
            label: "Order received",
            createdAt: order.createdAt || new Date().toISOString()
          }];
        }
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2));
      this.state.catalogSeedVersion = 3;
    }
  }

  assertState() {
    const valid =
      this.state &&
      Array.isArray(this.state.products) &&
      this.state.carts &&
      typeof this.state.carts === "object" &&
      Array.isArray(this.state.orders) &&
      Array.isArray(this.state.users) &&
      Number.isSafeInteger(this.state.nextProductId) &&
      Number.isSafeInteger(this.state.nextOrderId) &&
      Number.isSafeInteger(this.state.nextUserId);
    if (!valid) {
      throw new Error(`Invalid persistent store data in ${this.filePath}`);
    }
  }

  async persist() {
    const operation = this.writeQueue.then(async () => {
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      try {
        await fs.promises.writeFile(temporaryPath, JSON.stringify(this.state, null, 2));
        await fs.promises.rename(temporaryPath, this.filePath);
      } catch (error) {
        await fs.promises.rm(temporaryPath, { force: true }).catch(() => {});
        throw error;
      }
    });
    this.writeQueue = operation.catch(() => {});
    await operation;
  }

  listProducts({ category, search } = {}) {
    return this.state.products
      .filter((product) => !category || product.category.toLowerCase() === category.toLowerCase())
      .filter((product) => !search || `${product.name} ${product.description}`.toLowerCase().includes(search.toLowerCase()))
      .map((product) => ({ ...product }));
  }

  getProduct(id) {
    const product = this.state.products.find((item) => item.id === id);
    return product ? { ...product } : null;
  }

  async createProduct(attributes) {
    const product = { id: this.state.nextProductId++, ...attributes };
    this.state.products.push(product);
    await this.persist();
    return { ...product };
  }

  async updateProduct(id, attributes, { replace = false } = {}) {
    const index = this.state.products.findIndex((product) => product.id === id);
    if (index < 0) return null;
    const product = replace
      ? { id, ...attributes }
      : { ...this.state.products[index], ...attributes, id };
    this.state.products[index] = product;
    await this.persist();
    return { ...product };
  }

  async deleteProduct(id) {
    const index = this.state.products.findIndex((product) => product.id === id);
    if (index < 0) return false;
    this.state.products.splice(index, 1);
    for (const cart of Object.values(this.state.carts)) {
      cart.items = cart.items.filter((item) => item.productId !== id);
    }
    await this.persist();
    return true;
  }

  getCart(cartId) {
    const cart = this.state.carts[cartId] || { items: [] };
    return this.expandCart(cart);
  }

  async addCartItem(cartId, productId, quantity) {
    if (!this.getProduct(productId)) throw ApiError.notFound("Product not found");
    const cart = this.getOrCreateCart(cartId);
    const item = cart.items.find((entry) => entry.productId === productId);
    if (item) item.quantity = Math.min(99, item.quantity + quantity);
    else cart.items.push({ productId, quantity });
    await this.persist();
    return this.expandCart(cart);
  }

  async setCartQuantity(cartId, productId, quantity) {
    const cart = this.state.carts[cartId];
    if (!cart || !cart.items.some((item) => item.productId === productId)) {
      throw ApiError.notFound("Cart item not found");
    }
    if (quantity === 0) {
      cart.items = cart.items.filter((item) => item.productId !== productId);
    } else {
      cart.items.find((item) => item.productId === productId).quantity = quantity;
    }
    await this.persist();
    return this.expandCart(cart);
  }

  async removeCartItem(cartId, productId) {
    const cart = this.state.carts[cartId];
    if (!cart || !cart.items.some((item) => item.productId === productId)) {
      throw ApiError.notFound("Cart item not found");
    }
    cart.items = cart.items.filter((item) => item.productId !== productId);
    await this.persist();
    return this.expandCart(cart);
  }

  async createOrder(cartId, customer, userId = null) {
    const cart = this.state.carts[cartId];
    if (!cart || cart.items.length === 0) {
      throw ApiError.badRequest("Cannot create an order with an empty cart");
    }
    const items = cart.items.map((entry) => {
      const product = this.getProduct(entry.productId);
      if (!product) throw ApiError.conflict("A cart product is no longer available");
      return {
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: entry.quantity,
        lineTotal: Number((product.price * entry.quantity).toFixed(2))
      };
    });
    const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const order = {
      id: this.state.nextOrderId++,
      items,
      subtotal,
      shipping: subtotal >= 75 ? 0 : 8,
      total: Number((subtotal + (subtotal >= 75 ? 0 : 8)).toFixed(2)),
      customer,
      userId,
      ownerEmail: customer.email,
      status: "received",
      statusHistory: [
        { status: "received", label: "Order received", createdAt: new Date().toISOString() }
      ],
      createdAt: new Date().toISOString()
    };
    this.state.orders.push(order);
    cart.items = [];
    await this.persist();
    return JSON.parse(JSON.stringify(order));
  }

  listOrders(userId = null) {
    const orders = userId === null
      ? []
      : this.state.orders.filter((order) => order.userId === userId);
    return JSON.parse(JSON.stringify(orders));
  }

  getOrder(id, userId = null) {
    const order = this.state.orders.find((item) => item.id === id);
    if (order && userId !== null && order.userId !== userId) return null;
    return order ? JSON.parse(JSON.stringify(order)) : null;
  }

  findUserByEmail(email) {
    const user = this.state.users.find((item) => item.email === email);
    return user ? { ...user } : null;
  }

  getUserById(id) {
    const user = this.state.users.find((item) => item.id === id);
    return user ? { ...user } : null;
  }

  async createUser(attributes) {
    if (this.findUserByEmail(attributes.email)) {
      throw ApiError.conflict("An account with this email already exists");
    }
    const user = { id: this.state.nextUserId++, ...attributes };
    this.state.users.push(user);
    await this.persist();
    return { ...user };
  }

  getOrCreateCart(cartId) {
    if (!this.state.carts[cartId]) this.state.carts[cartId] = { items: [] };
    return this.state.carts[cartId];
  }

  expandCart(cart) {
    const items = cart.items.flatMap((entry) => {
      const product = this.getProduct(entry.productId);
      return product ? [{
        product: { ...product },
        quantity: entry.quantity,
        lineTotal: Number((product.price * entry.quantity).toFixed(2))
      }] : [];
    });
    const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const shipping = subtotal === 0 || subtotal >= 75 ? 0 : 8;
    return { items, subtotal, shipping, total: Number((subtotal + shipping).toFixed(2)) };
  }
}

module.exports = Store;
