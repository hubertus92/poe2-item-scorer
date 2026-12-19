// Usage: node tests/run_items.mjs <items_dir> [data_dir]  -> prints a result table
import fs from "node:fs";
import path from "node:path";
import { createScorer } from "../engine/scorer.js";
const dir = process.argv[2], dataDir = process.argv[3] || new URL("../data", import.meta.url).pathname;
const t0 = Date.now();
const scorer = createScorer(JSON.parse(fs.readFileSync(path.join(dataDir, "scoring_data.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "mods_slim.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "power_ref.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "mod_weights.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "targeted.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "catalyst.json"))),
                            JSON.parse(fs.readFileSync(path.join(dataDir, "special_mods.json"))));
console.log(`load ${Date.now() - t0} ms`);
const verbose = process.env.VERBOSE;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".txt")).sort()) {
  const t = Date.now();
  const r = scorer.score(fs.readFileSync(path.join(dir, f), "utf8"), { allowAll: true });
  const ms = Date.now() - t;
  if (r.error) { console.log(`${f}\t-\t${r.error}`); continue; }
  const unm = r.mods.filter((m) => !m.matched).length;
  console.log([f, r.score, r.item.rarity, r.item.baseClass, r.item.base, r.bestBuild, r.globalScore, r.lowData || "", unm ? `UNMATCHED ${unm}` : "", ms + "ms"].join("\t"));
  if (verbose) {
    for (const m of r.mods) console.log(`    ${m.points.toFixed(2)}  w=${m.w} T${m.tier} ${m.fractured ? "[F] " : ""}${m.matched ? "" : "?? "}${m.text}`);
    if (r.power) console.log(`    power ${JSON.stringify(r.power)}`);
    console.log(`    open ${JSON.stringify(r.open)} base ${r.baseBonus} bb ${r.buildBonus} shr ${r.shrinkAdj} ref ${r.ref.build}  top ${r.topBuilds.map((b) => b.build + " " + b.score).join(", ")}`);
    if (r.suggestion) console.log(`    weakest: ${r.suggestion.weakest} (${r.suggestion.weakestPoints.toFixed(2)}) -> ${r.suggestion.replacements.map((c) => `${c.text}: ${c.tiers.map((t) => `T${t.tier} +${t.gain.toFixed(1)}=${t.newScore.toFixed(1)}`).join(" ")}`).join(" | ")}`);
  }
}
