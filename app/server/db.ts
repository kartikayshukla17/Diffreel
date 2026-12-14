/**
 * The only file that talks to the database. Routes use the helpers below and never import
 * `drizzle-orm` or `better-sqlite3` themselves. The data lives in `sqlite.db` at the project root.
 */
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { waitlist } from "../db/schema";

const sqlite = new Database(path.join(process.cwd(), "sqlite.db"));
sqlite.pragma("journal_mode = WAL");

export const db = drizzle({ client: sqlite });

/** Adds someone once. A second sign-up with the same email changes nothing. */
export async function joinWaitlist(entry: Omit<typeof waitlist.$inferInsert, "id" | "createdAt">) {
  await db.insert(waitlist).values(entry).onConflictDoNothing({ target: waitlist.email });
}
