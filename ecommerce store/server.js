require("dotenv").config();
const { createNestApp } = require("./src/nest/createNestApp");

async function bootstrap() {
  const port = Number(process.env.PORT) || 3001;
  const app = await createNestApp();
  await app.listen(port);
  console.log(`Morrow Supply API listening at http://localhost:${port}`);
}

bootstrap().catch((error) => {
  console.error(error);
  process.exit(1);
});
