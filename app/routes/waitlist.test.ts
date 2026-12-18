// The waitlist form, end to end: a form posted in, a response out, and the
// entry kept in the database. The database here is a local libSQL file, the
// same driver the live site uses with Turso.

import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createClient } from "@libsql/client";

const folder = await mkdtemp(path.join(os.tmpdir(), "diffreel-waitlist-"));
const url = `file:${path.join(folder, "waitlist.db")}`;
process.env.TURSO_DATABASE_URL = url;

const { action } = await import("./waitlist.ts");

function post(fields: Record<string, string | string[]>) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const each of [value].flat()) form.append(name, each);
  }
  const request = new Request("http://localhost/waitlist", { method: "POST", body: form });
  return action({ request } as Parameters<typeof action>[0]);
}

async function entries() {
  const client = createClient({ url });
  const rows = (await client.execute("select name, email, agent from waitlist")).rows;
  client.close();
  return rows.map((row) => [row.name, row.email, row.agent]);
}

test("joining saves the entry, in a database that did not have the table yet", async () => {
  const response = await post({
    name: "Ada",
    email: "Ada@Example.com",
    agent: ["Claude Code", "Codex"],
  });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "You have joined the waitlist.");
  assert.deepEqual(await entries(), [["Ada", "ada@example.com", "Claude Code, Codex"]]);
});

test("joining twice with one email keeps one entry", async () => {
  const response = await post({ name: "Ada again", email: "ada@example.com" });
  assert.equal(response.status, 200);
  assert.equal((await entries()).length, 1);
});

test("a missing name or a bad email is refused and nothing is saved", async () => {
  const response = await post({ name: "", email: "not an email" });
  assert.equal(response.status, 400);
  assert.equal(await response.text(), "Write your name and an email address.");
  assert.equal((await entries()).length, 1);
});
