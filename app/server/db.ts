/**
 * The only file that talks to the database. Routes use the helpers below and never import
 * `drizzle-orm` or the database client themselves.
 *
 * On the live site the data is in Turso: set TURSO_DATABASE_URL (libsql://…) and
 * TURSO_AUTH_TOKEN. Without them it is `sqlite.db` at the project root, through the same driver.
 */
import path from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { waitlist } from "../db/schema.ts";

/*
  The table, made on first use if the database does not have it yet, so a new Turso database
  works with no setup step. Keep it in step with the schema.
*/
const CREATE_WAITLIST = `create table if not exists waitlist (
  id text primary key not null,
  name text not null,
  email text not null unique,
  agent text not null default '',
  use text not null default '',
  created_at integer not null
)`;

/*
  Opened on first use, never when the server starts: every route is loaded at start-up, so a database
  that cannot open would otherwise take the whole site down with it.
*/
let opened: Promise<ReturnType<typeof drizzle>> | undefined;

export function db() {
  opened ??= (async () => {
    const client = createClient({
      url: process.env.TURSO_DATABASE_URL ?? `file:${path.join(process.cwd(), "sqlite.db")}`,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    await client.execute(CREATE_WAITLIST);
    return drizzle({ client });
  })().catch((error) => {
    opened = undefined; // try again on the next request
    throw error;
  });
  return opened;
}

/** Adds someone once. A second sign-up with the same email changes nothing. */
export async function joinWaitlist(entry: Omit<typeof waitlist.$inferInsert, "id" | "createdAt">) {
  await (await db()).insert(waitlist).values(entry).onConflictDoNothing({ target: waitlist.email });
}
