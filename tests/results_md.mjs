// node tests/results_md.mjs <items_dir>  -> Markdown result table
import fs from "node:fs";
import path from "node:path";
import { createScorer } from "../engine/scorer.js";
const dir = process.argv[2], d = new URL("../data/", import.meta.url).pathname;
const s = createScorer(JSON.parse(fs.readFileSync(d + "scoring_data.json")), JSON.parse(fs.readFileSync(d + "mods_slim.json")), JSON.parse(fs.readFileSync(d + "power_ref.json")));
const rows = ["| Item file | Score | Type | Base | Best build | Weakest mod (pts) | Best replacement → new score | Note |", "|---|---|---|---|---|---|---|---|"];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".txt")).sort()) {
  const r = s.score(fs.readFileSync(path.join(dir, f), "utf8"));
  if (r.error) { rows.push(`| ${f} | – | ${r.item.itemClass} | ${r.item.base} | | | | ${r.error} |`); continue; }
  const sg = r.suggestion, c = sg?.replacements[0];
  const note = [r.item.rarity === "Magic" ? "magic" : "", r.item.corrupted ? "corrupted" : "", r.item.fractured ? "fractured" : "", r.lowData || ""].filter(Boolean).join(", ");
  rows.push(`| ${f} | **${r.score.toFixed(1)}** | ${r.item.baseClass} | ${r.item.base} | ${r.bestBuild === "ALL" ? "(all builds)" : r.bestBuild} | ${sg ? `${sg.weakest} (${sg.weakestPoints.toFixed(2)})` : "–"} | ${c ? `${c.text}: ${c.tiers.map((t) => `T${t.tier} ${t.newScore.toFixed(1)}`).join(", ")}` : "–"} | ${note} |`);
}
console.log(rows.join("\n"));
