const { validateCustomer } = require("./validation");

class OrderController {
  constructor(service) {
    this.service = service;
  }

  list(userId = null) {
    return this.service.list(userId);
  }

  get(id, userId = null) {
    return this.service.get(id, userId);
  }

  create(cartId, body, userId = null) {
    return this.service.create(cartId, validateCustomer(body), userId);
  }
}

module.exports = OrderController;
