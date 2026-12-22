// Every predicted score must be the score the finished item really gets. Applies each suggestion to the item text
// (average rolls), scores that text and compares. Also fails when a suggested tier needs a higher item level.
// usage: node tests/check_predictions.mjs [items_dir]   exit code 1 on a mismatch
import fs from "node:fs";
import path from "node:path";
import { createScorer } from "../engine/scorer.js";
const root = new URL("../", import.meta.url).pathname, dir = process.argv[2] || root + "tests/preview_samples";
const j = (f) => JSON.parse(fs.readFileSync(root + "data/" + f));
const slim = j("mods_slim.json");
const scorer = createScorer(j("scoring_data.json"), slim, j("power_ref.json"), j("mod_weights.json"), j("targeted.json"), j("special_mods.json"));
const clean = (tx) => tx.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2");
const mid = (a, b) => (+a + +b) / 2;
const block = (m, tier) => `{ ${m.g === "p" ? "Prefix" : "Suffix"} Modifier "${m.n}" (Tier: ${tier}) }\n` + clean(m.tx).replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (r, a, b) => mid(a, b) + r);
let n = 0, bad = 0, worst = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".txt") && x !== "README.txt")) for (const view of [0, 1]) {
  const text = fs.readFileSync(path.join(dir, f), "utf8").replace(/\r/g, "");
  const t0 = performance.now(), first = scorer.score(text, { allowAll: true, anyIlvl: true }),
    build = view ? first.allBuilds?.[Math.floor(first.allBuilds.length / 2)]?.build : undefined, r = view ? scorer.score(text, { allowAll: true, anyIlvl: true, build }) : first, ms = performance.now() - t0;
  if (view && !build) continue; // second pass: the per-build view of a middle build
  if (r.error) { console.log(f, "-", r.error); continue; }
  const check = (label, t, base) => {
    const m = slim.mods[t.id];
    if (m.lv > r.item.ilvl) { bad++; console.log("ILVL", f, label, t.text, m.lv, ">", r.item.ilvl); }
    const real = scorer.score(base.replace("@@", () => block(m, t.tier)), { allowAll: true, anyIlvl: true, build }).score, pred = t.newScore ?? t.score;
    n++; const d = Math.abs(real - pred); worst = Math.max(worst, d);
    if (d > 0.0501) { bad++; console.log("DIFF", f, label, `T${t.tier} ${t.text}`, "predicted", pred.toFixed(2), "real", real); }
  };
  if (r.reveal) {
    const base = text.replace(/\{[^{}]*\}\s*\nDesecrated (?:Prefix|Suffix)|\{ Unrevealed[^}]*\}/, "@@");
    for (const c of r.reveal.plain) for (const t of c.tiers || []) check("reveal", t, base);
  } else if (r.suggestion) {
    const blockOf = (joined) => { // the item's own mod block with these lines
      for (const b of text.match(/^\{[^{}]*Modifier[^{}]*\}\n(?:(?![{-]{1,2}).+\n?)+/gm) || [])
        if (b.split("\n").slice(1).filter((l) => l && !/^\(.*\)$/.test(l)).join(" / ").trim() === joined) return b;
      return null;
    };
    const own = text.search(/^\{ (?:\w+ )?(?:Prefix|Suffix) Modifier/m), sg = r.suggestion, fill = sg.weakest.startsWith("(open");
    const run = (c, target) => {
      const b = target ? blockOf(target) : null;
      if (target && !b) return;
      const base = target ? text.replace(b, () => "@@\n") : own < 0 ? null : text.slice(0, own) + "@@\n" + text.slice(own);
      if (base) for (const t of c.tiers) check(target ? "replace" : "fill", t, base);
    };
    if (sg.both && own >= 0) sg.both.picks.forEach((p, i) => {
      const o = sg.both.picks[1 - i], base = text.slice(0, own) + "@@\n" + block(slim.mods[o.tiers[0].id], o.tiers[0].tier) + "\n" + text.slice(own);
      for (const t of p.tiers) check("both", t, base);
    });
    for (const c of sg.replacements) run(c, fill ? null : c.target);
    for (const c of sg.replace?.replacements || []) run(c, sg.replace.weakest);
  }
  console.log((f + (build ? " | " + build : "")).padEnd(34), "score", r.score, ms.toFixed(0) + " ms");
}
console.log(`${n} predictions checked, ${bad} bad, largest difference ${worst.toFixed(2)}`);
process.exit(bad ? 1 : 0);
