const ApiError = require("../ApiError");

class ApiExceptionFilter {
  catch(error, host) {
    const context = host.switchToHttp();
    const response = context.getResponse();
    const status = Number.isInteger(error.status)
      ? error.status
      : (typeof error.getStatus === "function" ? error.getStatus() : 500);
    let message = error.message;
    if (typeof error.getResponse === "function") {
      const nestResponse = error.getResponse();
      if (typeof nestResponse === "object" && typeof nestResponse.message === "string") {
        message = nestResponse.message;
      } else if (typeof nestResponse === "object" && Array.isArray(nestResponse.message)) {
        message = nestResponse.message[0];
      }
    }
    if (status === 500) console.error(error);
    response.status(status).json({
      error: { message: status === 500 ? "Internal server error" : message }
    });
  }
}

class ApiResponseInterceptor {
  intercept(context, next) {
    const { Observable } = require("rxjs");
    const { map } = require("rxjs/operators");
    return next.handle().pipe(
      map((data) => data && Object.prototype.hasOwnProperty.call(data, "data")
        ? data
        : { data })
    );
  }
}

class ParsePositiveIntPipe {
  transform(value) {
    if (!/^[1-9]\d*$/.test(String(value))) {
      throw ApiError.badRequest("ID must be a positive integer");
    }
    const id = Number(value);
    if (!Number.isSafeInteger(id)) {
      throw ApiError.badRequest("ID must be a safe integer");
    }
    return id;
  }
}

class CartIdPipe {
  transform(value) {
    const cartId = value || "default";
    if (typeof cartId !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(cartId)) {
      throw ApiError.badRequest("x-cart-id must contain 1-80 letters, numbers, underscores, or hyphens");
    }
    return cartId;
  }
}

class AuthGuard {
  constructor(authController) {
    this.authController = authController;
  }

  async canActivate(context) {
    const request = context.switchToHttp().getRequest();
    const cookies = (request.headers.cookie || "").split(";");
    const cookie = cookies.map((item) => item.trim())
      .find((item) => item.startsWith("morrow_session="));
    request.user = await this.authController.me(
      cookie ? cookie.slice("morrow_session=".length) : undefined
    );
    return true;
  }
}

module.exports = {
  ApiExceptionFilter,
  ApiResponseInterceptor,
  ParsePositiveIntPipe,
  CartIdPipe,
  AuthGuard
};
