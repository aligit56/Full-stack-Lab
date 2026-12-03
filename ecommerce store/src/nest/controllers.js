const {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  Req,
  Res,
  HttpCode,
  Inject
} = require("@nestjs/common");
const { ParsePositiveIntPipe, CartIdPipe } = require("./pipeline");

const parseId = new ParsePositiveIntPipe();
const cartIdPipe = new CartIdPipe();

class ProductController {
  constructor(service) { this.service = service; }
  list(category, search) { return this.service.list({ category, search }); }
  get(id) { return this.service.get(id); }
  create(body) { return this.service.create(body); }
  update(id, body) { return this.service.update(id, body, { replace: false }); }
  replace(id, body) { return this.service.update(id, body, { replace: true }); }
  delete(id) { return this.service.delete(id); }
}
Controller("/api/products")(ProductController);
Inject("PRODUCT_CONTROLLER")(ProductController, undefined, 0);
Get()(ProductController.prototype, "list", Object.getOwnPropertyDescriptor(ProductController.prototype, "list"));
Query("category")(ProductController.prototype, "list", 0);
Query("search")(ProductController.prototype, "list", 1);
Get("/:id")(ProductController.prototype, "get", Object.getOwnPropertyDescriptor(ProductController.prototype, "get"));
Param("id", parseId)(ProductController.prototype, "get", 0);
Post()(ProductController.prototype, "create", Object.getOwnPropertyDescriptor(ProductController.prototype, "create"));
HttpCode(201)(ProductController.prototype, "create", Object.getOwnPropertyDescriptor(ProductController.prototype, "create"));
Body()(ProductController.prototype, "create", 0);
Patch("/:id")(ProductController.prototype, "update", Object.getOwnPropertyDescriptor(ProductController.prototype, "update"));
Param("id", parseId)(ProductController.prototype, "update", 0);
Body()(ProductController.prototype, "update", 1);
Put("/:id")(ProductController.prototype, "replace", Object.getOwnPropertyDescriptor(ProductController.prototype, "replace"));
Param("id", parseId)(ProductController.prototype, "replace", 0);
Body()(ProductController.prototype, "replace", 1);
Delete("/:id")(ProductController.prototype, "delete", Object.getOwnPropertyDescriptor(ProductController.prototype, "delete"));
Param("id", parseId)(ProductController.prototype, "delete", 0);

class CartController {
  constructor(service) { this.service = service; }
  get(cartId) { return this.service.get(cartIdPipe.transform(cartId)); }
  add(cartId, body) { return this.service.addItem(cartIdPipe.transform(cartId), body); }
  setQuantity(cartId, productId, body) {
    return this.service.setQuantity(cartIdPipe.transform(cartId), productId, body);
  }
  remove(cartId, productId) {
    return this.service.removeItem(cartIdPipe.transform(cartId), productId);
  }
}
Controller("/api/cart")(CartController);
Inject("CART_CONTROLLER")(CartController, undefined, 0);
Get()(CartController.prototype, "get", Object.getOwnPropertyDescriptor(CartController.prototype, "get"));
Headers("x-cart-id", cartIdPipe)(CartController.prototype, "get", 0);
Post()(CartController.prototype, "add", Object.getOwnPropertyDescriptor(CartController.prototype, "add"));
HttpCode(200)(CartController.prototype, "add", Object.getOwnPropertyDescriptor(CartController.prototype, "add"));
Headers("x-cart-id", cartIdPipe)(CartController.prototype, "add", 0);
Body()(CartController.prototype, "add", 1);
Patch("/items/:productId")(CartController.prototype, "setQuantity", Object.getOwnPropertyDescriptor(CartController.prototype, "setQuantity"));
Headers("x-cart-id", cartIdPipe)(CartController.prototype, "setQuantity", 0);
Param("productId", parseId)(CartController.prototype, "setQuantity", 1);
Body()(CartController.prototype, "setQuantity", 2);
Delete("/items/:productId")(CartController.prototype, "remove", Object.getOwnPropertyDescriptor(CartController.prototype, "remove"));
Headers("x-cart-id", cartIdPipe)(CartController.prototype, "remove", 0);
Param("productId", parseId)(CartController.prototype, "remove", 1);

class OrderController {
  constructor(service) { this.service = service; }
  list(request) { return this.service.list(request.user?.id ?? null); }
  get(id, request) { return this.service.get(id, request.user?.id ?? null); }
  create(cartId, body, request) {
    return this.service.create(cartId, body, request.user?.id ?? null);
  }
}
Controller("/api/orders")(OrderController);
Inject("ORDER_CONTROLLER")(OrderController, undefined, 0);
Get()(OrderController.prototype, "list", Object.getOwnPropertyDescriptor(OrderController.prototype, "list"));
Req()(OrderController.prototype, "list", 0);
Get("/:id")(OrderController.prototype, "get", Object.getOwnPropertyDescriptor(OrderController.prototype, "get"));
Param("id", parseId)(OrderController.prototype, "get", 0);
Req()(OrderController.prototype, "get", 1);
Post()(OrderController.prototype, "create", Object.getOwnPropertyDescriptor(OrderController.prototype, "create"));
HttpCode(201)(OrderController.prototype, "create", Object.getOwnPropertyDescriptor(OrderController.prototype, "create"));
Headers("x-cart-id", cartIdPipe)(OrderController.prototype, "create", 0);
Body()(OrderController.prototype, "create", 1);
Req()(OrderController.prototype, "create", 2);

function getCookie(request, name) {
  const cookies = (request.headers?.cookie || "").split(";");
  const item = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${name}=`));
  return item ? item.slice(name.length + 1) : undefined;
}

function authCookie(token, { clear = false } = {}) {
  const parts = [
    `morrow_session=${clear ? "" : token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${clear ? 0 : 7 * 24 * 60 * 60}`
  ];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

class AuthController {
  constructor(service) { this.service = service; }
  async signup(body, response) {
    const session = await this.service.signup(body);
    response.setHeader("Set-Cookie", authCookie(session.token));
    return { user: session.user };
  }
  async login(body, response) {
    const session = await this.service.login(body);
    response.setHeader("Set-Cookie", authCookie(session.token));
    return { user: session.user };
  }
  async me(request) {
    return { user: await this.service.me(getCookie(request, "morrow_session")) };
  }
  logout(request, response) {
    this.service.logout(getCookie(request, "morrow_session"));
    response.setHeader("Set-Cookie", authCookie("", { clear: true }));
    return { message: "Signed out" };
  }
}
Controller("/api/auth")(AuthController);
Inject("AUTH_CONTROLLER")(AuthController, undefined, 0);
Post("/signup")(AuthController.prototype, "signup", Object.getOwnPropertyDescriptor(AuthController.prototype, "signup"));
HttpCode(201)(AuthController.prototype, "signup", Object.getOwnPropertyDescriptor(AuthController.prototype, "signup"));
Body()(AuthController.prototype, "signup", 0);
Res({ passthrough: true })(AuthController.prototype, "signup", 1);
Post("/login")(AuthController.prototype, "login", Object.getOwnPropertyDescriptor(AuthController.prototype, "login"));
HttpCode(200)(AuthController.prototype, "login", Object.getOwnPropertyDescriptor(AuthController.prototype, "login"));
Body()(AuthController.prototype, "login", 0);
Res({ passthrough: true })(AuthController.prototype, "login", 1);
Get("/me")(AuthController.prototype, "me", Object.getOwnPropertyDescriptor(AuthController.prototype, "me"));
Req()(AuthController.prototype, "me", 0);
Post("/logout")(AuthController.prototype, "logout", Object.getOwnPropertyDescriptor(AuthController.prototype, "logout"));
HttpCode(200)(AuthController.prototype, "logout", Object.getOwnPropertyDescriptor(AuthController.prototype, "logout"));
Req()(AuthController.prototype, "logout", 0);
Res({ passthrough: true })(AuthController.prototype, "logout", 1);

module.exports = { ProductController, CartController, OrderController, AuthController };
