import { USERS } from "../lib/data.mjs";
import { loadState, saveState, freshState, json } from "../lib/state.mjs";

const CHANGEABLE = ["Ops", "Finance"]; // Everyone is fixed
export default async (req) => {
  const url = new URL(req.url);
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const caller = USERS.find((u) => u.id === (body.as || url.searchParams.get("as")));
  if (!caller) return json({ error: "Unknown user" }, 400);
  const st = await loadState();
  const isAdmin = caller.role === "Admin";
  if (req.method === "POST") {
    if (!isAdmin) return json({ error: "Only an Admin can change groups" }, 403);
    if (body.reset) { await saveState(freshState()); return json({ ok: true }); }
    const target = USERS.find((u) => u.id === body.user);
    if (!target || !CHANGEABLE.includes(body.group)) return json({ error: "Bad request" }, 400);
    const set = new Set(st.groups[target.id]);
    body.on ? set.add(body.group) : set.delete(body.group);
    st.groups[target.id] = [...set];
    st.log.unshift({ ts: new Date().toISOString(), text: `${caller.name} ${body.on ? "added" : "removed"} ${target.name} ${body.on ? "to" : "from"} ${body.group}` });
    st.log = st.log.slice(0, 20);
    await saveState(st);
    return json({ ok: true });
  }
  return json({
    users: USERS.map(({ id, name, title, role }) => ({ id, name, title, role })),
    groups: isAdmin ? st.groups : undefined, // only Admins see membership
    log: isAdmin ? st.log : undefined,
  });
};
export const config = { path: "/api/groups" };
