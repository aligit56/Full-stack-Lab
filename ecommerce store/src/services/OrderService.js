const ApiError = require("../ApiError");

class OrderService {
  constructor(store) {
    this.store = store;
  }

  list(userId = null) {
    return this.store.listOrders(userId);
  }

  async get(id, userId = null) {
    const order = await this.store.getOrder(id, userId);
    if (!order) throw ApiError.notFound("Order not found");
    return order;
  }

  create(cartId, customer, userId = null) {
    return this.store.createOrder(cartId, customer, userId);
  }
}

module.exports = OrderService;
