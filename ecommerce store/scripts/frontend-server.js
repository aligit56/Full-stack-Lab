const http = require("node:http");
const path = require("node:path");
const express = require("express");

function createFrontendApp({
  apiHost = process.env.API_HOST || "127.0.0.1",
  apiPort = Number(process.env.API_PORT) || 3001
} = {}) {
  const app = express();

  app.use("/api", (request, response) => {
    const proxyRequest = http.request({
      hostname: apiHost,
      port: apiPort,
      path: request.originalUrl,
      method: request.method,
      headers: {
        ...request.headers,
        host: `${apiHost}:${apiPort}`
      }
    }, (apiResponse) => {
      response.writeHead(apiResponse.statusCode, apiResponse.headers);
      apiResponse.pipe(response);
    });

    proxyRequest.on("error", (error) => {
      console.error(`Could not reach the API at http://${apiHost}:${apiPort}: ${error.message}`);
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.status(502).json({
        error: { message: `API server is unavailable at http://${apiHost}:${apiPort}` }
      });
    });

    request.pipe(proxyRequest);
  });

  app.use(express.static(path.join(__dirname, "..")));
  return app;
}

function startFrontendServer() {
  const port = Number(process.env.FRONTEND_PORT) || 5173;
  const app = createFrontendApp();
  return app.listen(port, () => {
    console.log(`Morrow Supply storefront listening at http://localhost:${port}`);
    console.log(`Forwarding /api requests to http://${process.env.API_HOST || "127.0.0.1"}:${Number(process.env.API_PORT) || 3001}`);
  });
}

if (require.main === module) {
  startFrontendServer();
}

module.exports = { createFrontendApp, startFrontendServer };
