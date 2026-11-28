const { Injectable } = require("@nestjs/common");

class RequestPipelineMiddleware {
  use(request, response, next) {
    const startedAt = process.hrtime.bigint();
    response.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      if (process.env.REQUEST_LOGGING === "true") {
        console.log(`${request.method} ${request.originalUrl} ${response.statusCode} ${durationMs.toFixed(1)}ms`);
      }
    });
    next();
  }
}

Injectable()(RequestPipelineMiddleware);

module.exports = RequestPipelineMiddleware;
