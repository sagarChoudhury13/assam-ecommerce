import express from "express";
import type { Express } from "express";
import rootRouter from "./routes/index.ts";
import { errorMiddleware } from "./middleware/error.ts";
import { CORS_ORIGINS } from "./secrets.ts";
import cors from "cors";

// Express app factory content: everything except process/listen concerns,
// so the same app runs locally (src/index.ts) and as a Vercel Function
// (api/index.ts). No module-level server state lives here.
const app: Express = express();

app.use(express.json());
app.use(
  cors({
    origin: CORS_ORIGINS,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use("/api", rootRouter);

app.use(errorMiddleware);

export default app;
