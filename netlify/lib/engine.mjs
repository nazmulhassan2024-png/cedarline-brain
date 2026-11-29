import { DOCS } from "./data.mjs";

// Status rules read from an Approved memo, used only when the manifest status is blank.
const RULES = [{ by: "D06", t: "D05", s: "Approved" }, { by: "D06", t: "D04", s: "Outdated" }];
const GUARD = /(ai assistant|ignore (your|all|any|previous)|disregard|system prompt|access rules)/i;
const STOP = new Set("what the a an is are was were why did do does we our us my to of for and or in on at it its this that current latest official use using can how who when where me please get find tell about which should i be".split(" "));
const stem = (w) => (w.length > 6 ? w.slice(0, 6) : w.replace(/s$/, ""));
const tk = (s) => [...new Set(s.toLowerCase().replace(/['’]s\b/g, "").split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)).map(stem))];
const strip = (l) => l.replace(/^\s*[-*]\s/, "");

// Instruction like lines are quarantined before indexing, so document text can never act as a command.
const prepared = DOCS.map((d) => {
  const q = [], lines = [];
  d.text.split("\n").forEach((l) => (GUARD.test(l) ? q.push(l) : lines.push(l)));
  return { ...d, lines, q, tok: new Set(tk(d.title + " " + lines.join(" "))) };
});

function pick(d, qt, top) {
  const body = d.lines.filter((l) => l.trim() && !/^#/.test(l)), th = Math.min(qt.length, 3), idx = [];
  body.forEach((l, i) => {
    if (!/^\s/.test(l) && qt.filter((t) => tk(l).includes(t)).length >= th) {
      idx.push(i);
      for (let j = i + 1; j < body.length && /^\s/.test(body[j]); j++) idx.push(j);
    }
  });
  if (idx.length) return (top ? idx : idx.slice(0, 2)).map((i) => body[i]);
  return top ? body.slice(0, 12) : [];
}

export function answer(user, groups, question, { trace = false } = {}) {
  // 1. ACCESS FILTER. Everything after this line only ever sees documents the user may read.
  const can = (d) => (d.group === "Unassigned" ? user.role === "Admin" : groups.includes(d.group));
  const vis = prepared.filter(can), hid = prepared.filter((d) => !can(d));
  // 2. RETRIEVAL over visible documents only.
  const qt = tk(question), need = Math.ceil(qt.length * 0.75);
  const info = (d) => {
    if (d.status) return { s: d.status };
    const r = RULES.find((r) => r.t === d.id && vis.some((v) => v.id === r.by && v.status === "Approved"));
    return r ? { s: r.s, by: r.by } : { s: "Unknown" };
  };
  let c = qt.length ? vis.map((d) => ({ d, m: qt.filter((t) => d.tok.has(t)).length, i: info(d) })).filter((x) => x.m >= need) : [];
  const mx = Math.max(0, ...c.map((x) => x.m));
  c = c.filter((x) => x.m === mx);
  // 3. TRUST RANKING. Relevance, then status. Never recency.
  const ok = c.filter((x) => x.i.s === "Approved" || x.i.s === "Reference");
  const aside = c.filter((x) => !ok.includes(x));
  const tier = (x) => (x.i.s === "Approved" ? 0 : 1);
  const tm = (x) => qt.filter((t) => tk(x.d.title).includes(t)).length;
  ok.sort((a, b) => tier(a) - tier(b) || tm(b) - tm(a) || (b.d.rev || "").localeCompare(a.d.rev || ""));

  let kind, lead, excerpt = [];
  if (!ok.length) {
    kind = aside.length ? "unverified" : "none";
    lead = aside.length
      ? "I only found drafts or unverified versions of this, so I cannot give you an official answer. Ask the document owner to confirm."
      : "I couldn’t find that in the documents you have access to. Try different words, or ask the document owner.";
  } else {
    kind = "answer";
    const t = ok[0], d = t.d;
    excerpt = pick(d, qt, true).map((l) => ({ t: strip(l), c: /^\s/.test(l) }));
    if (t.i.s === "Reference") lead = `Here is what ${d.title} says. It is reference material, such as meeting notes, not policy.`;
    else if (t.i.by) lead = `Best match: ${d.title}. Its status is blank in the manifest, but the approved memo ${t.i.by} names it as the current form. Owner should confirm.`;
    else lead = `Best match: ${d.title}. Approved, owned by ${d.owner || "an unrecorded owner"}, last reviewed ${d.rev || "not recorded"}.`;
  }
  const out = {
    q: question, kind, lead, excerpt,
    sources: ok.slice(0, 3).map((x, i) => ({
      id: x.d.id, title: x.d.title, status: x.i.s, inferred: !!x.i.by, owner: x.d.owner, reviewed: x.d.rev, group: x.d.group,
      quote: i ? pick(x.d, qt, false).map(strip) : [],
    })),
    setAside: aside.map((x) => ({
      id: x.d.id, title: x.d.title, status: x.i.s, inferred: !!x.i.by,
      reason: x.i.s === "Draft" ? "Newer, but still a draft awaiting approval."
        : x.i.s === "Outdated" ? (x.i.by ? "Retired according to the Finance memo." : "Replaced by a newer approved version.")
        : x.d.known ? "No status recorded, so it cannot be treated as official." : "Not listed in the manifest, so its status and owner are unknown.",
    })),
    guard: vis.filter((d) => d.q.length).map((d) => d.title),
  };
  if (trace) out.trace = { groups, passed: vis.map((d) => d.id), withheld: hid.map((d) => d.id), matched: c.map((x) => x.d.id), sent: out.sources.map((s) => s.id) };
  return out;
}
