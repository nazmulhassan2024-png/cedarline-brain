import { USERS } from "../lib/data.mjs";
import { answer } from "../lib/engine.mjs";
import { loadState, json } from "../lib/state.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const { as, question } = await req.json().catch(() => ({}));
  const user = USERS.find((u) => u.id === as);
  if (!user || typeof question !== "string" || !question.trim() || question.length > 500) return json({ error: "Bad request" }, 400);
  const st = await loadState(); // read fresh on every question, no cache
  return json(answer(user, st.groups[user.id] || [], question, { trace: process.env.DEMO_TRACE === "true" }));
};
export const config = { path: "/api/ask" };
