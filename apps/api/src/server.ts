import app from "./app.js";
import { env } from "./config/env.js";

app.listen(env.PORT, () => {
  console.info(
    JSON.stringify({
      level: "info",
      event: "server.started",
      port: env.PORT,
      environment: env.NODE_ENV,
    }),
  );
});
