// Turns data/ (manifest, users, documents) into a server side module. Runs at build time.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const csv = (f) => {
  const [h, ...rows] = fs.readFileSync(path.join(root, "data", f), "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((c) => Object.fromEntries(h.map((k, i) => [k.trim(), (c[i] || "").trim()])));
};
const manifest = csv("manifest.csv");
const users = csv("users.csv").map((u) => ({ id: u.user_id, name: u.name, title: u.title, role: u.role, groups: u.access_groups.split(";") }));
const dir = path.join(root, "data", "documents");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
const docs = manifest.filter((m) => files.includes(m.file_name)).map((m) => ({
  id: m.doc_id, file: m.file_name, title: m.title, owner: m.owner, status: m.status,
  rev: m.last_reviewed, group: m.access_group, known: true, text: read(m.file_name),
}));
// Files missing from the manifest fail closed: group "Unassigned" is visible to Admins only and never used in answers.
let n = manifest.length;
const listed = new Set(manifest.map((m) => m.file_name));
for (const f of files.filter((f) => !listed.has(f))) {
  docs.push({ id: "D" + String(++n).padStart(2, "0"), file: f, title: f, owner: "", status: "", rev: "", group: "Unassigned", known: false, text: read(f) });
}
fs.writeFileSync(path.join(root, "netlify/lib/data.mjs"), `export const USERS = ${JSON.stringify(users, null, 1)};\nexport const DOCS = ${JSON.stringify(docs)};\n`);
console.log(`data.mjs written: ${docs.length} documents, ${users.length} users`);
