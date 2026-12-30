import app from "./app.ts";
import { PORT } from "./secrets.ts";
import { disconnectDb } from "./db/prisma.ts";

// Local/long-lived entry point (npm run dev / npm start). The Vercel
// deployment uses api/index.ts instead and never calls listen().
const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down...`);
  server.close(async () => {
    await disconnectDb().catch(() => {});
    process.exit(0);
  });
  // Don't hang forever on open keep-alive connections.
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
