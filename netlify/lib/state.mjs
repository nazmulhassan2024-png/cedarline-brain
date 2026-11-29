import { getStore } from "@netlify/blobs";
import { USERS } from "./data.mjs";
// Group membership lives on the server. Strong consistency makes an admin change visible on the very next question.
const store = () => getStore({ name: "cedarline", consistency: "strong" });
const defaults = () => ({ groups: Object.fromEntries(USERS.map((u) => [u.id, [...u.groups]])), log: [] });
export async function loadState() { return (await store().get("state", { type: "json" })) || defaults(); }
export async function saveState(s) { await store().setJSON("state", s); }
export const freshState = defaults;
export const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store" } });
