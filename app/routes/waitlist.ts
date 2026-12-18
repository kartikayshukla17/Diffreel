import { joinWaitlist } from "../server/db.ts";
import type { Route } from "./+types/waitlist";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const form = await request.formData();
  const field = (name: string, max: number) =>
    String(form.get(name) ?? "")
      .trim()
      .slice(0, max);

  const name = field("name", 200);
  const email = field("email", 254).toLowerCase();
  if (!name || !EMAIL.test(email)) {
    return new Response("Write your name and an email address.", { status: 400 });
  }

  // Someone can use several agents. They are kept as one line: "Claude Code, Codex"
  const agent = form.getAll("agent").map(String).join(", ").slice(0, 200);
  try {
    await joinWaitlist({ name, email, agent, use: field("use", 2000) });
  } catch (error) {
    // The form tells them it was not sent and keeps their answers
    console.error("waitlist: could not save", error);
    return new Response("Not saved. Try again later.", { status: 503 });
  }
  return new Response("You have joined the waitlist.");
}
