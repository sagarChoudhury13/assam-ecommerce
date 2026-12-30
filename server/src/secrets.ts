import dotenv from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
// Dev layout (src/secrets.ts): ../.env is the project root.
// Build layout (dist/src/secrets.js): ../../.env is the project root.
const envCandidates = [resolve(dir, "../../.env"), resolve(dir, "../.env")];
const envPath = envCandidates.find((p) => existsSync(p)) ?? envCandidates[1];
dotenv.config({ path: envPath });

const REQUIRED_ENV = [
  "DATABASE_URL",
  "JWT_SECRET",
] as const;

const missing = REQUIRED_ENV.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

if (process.env.JWT_SECRET!.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

export const PORT = process.env.PORT ?? "5000";

export const DATABASE_URL = process.env.DATABASE_URL;

export const JWT_SECRET = process.env.JWT_SECRET!

export const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Vercel Blob is accessed with the long-lived read-write token in every
// runtime (local server and Vercel Function) for one consistent path. It is
// deliberately not in REQUIRED_ENV: the server should still boot (and
// serve the catalogue) before a Blob store is provisioned — uploads
// fail with a clear error until the token is set.
export const BLOB_READ_WRITE_TOKEN = process.env.BLOB_READ_WRITE_TOKEN ?? "";
if (!BLOB_READ_WRITE_TOKEN) {
  console.warn("[storage] BLOB_READ_WRITE_TOKEN is not set — product image uploads will fail until it is configured.");
}
