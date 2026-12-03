const { validateCustomer } = require("./validation");
const ApiError = require("../ApiError");

class OrderController {
  constructor(service) {
    this.service = service;
  }

  list(userId = null) {
    return this.service.list(this.requireUserId(userId));
  }

  get(id, userId = null) {
    return this.service.get(id, this.requireUserId(userId));
  }

  create(cartId, body, userId = null) {
    return this.service.create(cartId, validateCustomer(body), userId);
  }

  requireUserId(userId) {
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw ApiError.unauthorized();
    }
    return userId;
  }
}

module.exports = OrderController;
