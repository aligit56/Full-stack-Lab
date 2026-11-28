const path = require("node:path");
const express = require("express");
const { NestFactory } = require("@nestjs/core");
const { ValidationPipe } = require("@nestjs/common");
const { StoreApplicationModule } = require("./appModule");
const {
  ApiExceptionFilter,
  ApiResponseInterceptor,
  AuthGuard
} = require("./pipeline");

async function createNestApp({ store } = {}) {
  const app = await NestFactory.create(StoreApplicationModule, {
    logger: ["error", "warn", "log"]
  });
  if (store) app.overrideProvider("STORE").useValue(store);
  app.use(express.json({ limit: "64kb" }));
  app.use((error, request, response, next) => {
    if (error && error.type === "entity.parse.failed") {
      return response.status(400).json({
        error: { message: "Malformed JSON request body" }
      });
    }
    if (error && error.type === "entity.too.large") {
      return response.status(413).json({
        error: { message: "Request body exceeds 64KB limit" }
      });
    }
    return next(error);
  });
  app.use(express.static(path.join(__dirname, "..", "..")));
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  app.useGlobalGuards(app.get("AUTH_GUARD"));
  app.useGlobalPipes(new ValidationPipe({
    transform: false,
    whitelist: true,
    forbidUnknownValues: false
  }));
  await app.init();
  return app;
}

module.exports = { createNestApp };
