import path from "node:path";
import { defineConfig } from "drizzle-kit";

// Turso when its address is set (the live site), the local sqlite.db otherwise.
const turso = process.env.TURSO_DATABASE_URL;

export default defineConfig({
  schema: "./app/db/*.ts",
  out: "./drizzle",
  dialect: turso ? "turso" : "sqlite",
  dbCredentials: turso
    ? { url: turso, authToken: process.env.TURSO_AUTH_TOKEN }
    : { url: path.join(process.cwd(), "sqlite.db") },
});
