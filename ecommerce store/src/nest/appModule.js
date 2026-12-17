const { Module, MiddlewareConsumer, NestModule } = require("@nestjs/common");
const PostgresStore = require("../PostgresStore");
const { createStoreModule } = require("../modules/storeModule");
const {
  ProductController,
  CartController,
  OrderController,
  AuthController
} = require("./controllers");
const RequestPipelineMiddleware = require("./middleware");
const { AuthGuard } = require("./pipeline");
const HealthController = require("./healthController");
const STORE_KEY = "STORE";

class StoreApplicationModule {
  static register({ store } = {}) {
    return {
      module: StoreApplicationModule,
      providers: [
        { provide: STORE_KEY, useFactory: () => store || new PostgresStore() },
        {
          provide: "CONTROLLERS",
          useFactory: (configuredStore) => createStoreModule({ store: configuredStore }),
          inject: [STORE_KEY]
        },
        {
          provide: "PRODUCT_CONTROLLER",
          useFactory: (controllers) => controllers.products,
          inject: ["CONTROLLERS"]
        },
        {
          provide: "CART_CONTROLLER",
          useFactory: (controllers) => controllers.cart,
          inject: ["CONTROLLERS"]
        },
        {
          provide: "ORDER_CONTROLLER",
          useFactory: (controllers) => controllers.orders,
          inject: ["CONTROLLERS"]
        },
        {
          provide: "AUTH_CONTROLLER",
          useFactory: (controllers) => controllers.auth,
          inject: ["CONTROLLERS"]
        },
        {
          provide: "AUTH_GUARD",
          useFactory: (controllers) => new AuthGuard(controllers.auth),
          inject: ["CONTROLLERS"]
        }
      ]
    };
  }

  configure(consumer) {
    consumer.apply(RequestPipelineMiddleware).forRoutes("*");
  }
}

Module({
  controllers: [ProductController, CartController, OrderController, AuthController, HealthController],
  providers: []
})(StoreApplicationModule);

module.exports = { StoreApplicationModule };
