// The shared price file of the program: craft material prices per league from poe.ninja's public economy API
// (supported for third parties, see https://poe.ninja/docs/api). Run by .github/workflows/prices.yml, so the
// users' programs never call poe.ninja themselves. Usage: node tools/prices.mjs prices.json
import fs from "node:fs"; import { execFileSync } from "node:child_process";
// curl so that the machine's proxy settings are used
const get = (path) => JSON.parse(execFileSync("curl", ["-sf", "--retry", "3", "-A", "poe2-item-scorer-price-snapshot (+https://github.com/hubertus92/poe2-item-scorer)", "https://poe.ninja/poe2/api/economy/" + path]));
const all = get("leagues").map((l) => l.id).filter((l) => !/Early Access/.test(l)); // current softcore first, then hardcore, then the permanent ones
const out = [];
for (const league of all) {
  const o = { league, time: new Date().toISOString(), exPerDiv: 0, div: {} };
  for (const type of ["Currency", "Ritual", "Abyss", "Essences", "Verisium", "Forgemarks", "Breach", "Runes", "Delirium"]) {
    const d = get(`exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`);
    if (!d.lines?.length) continue;
    const names = Object.fromEntries(d.items.map((i) => [i.id, i.name]));
    // values come in the league's main currency: divine in a fresh league, exalted where little is traded
    const toDiv = d.core.primary === "divine" ? 1 : d.core.rates.divine;
    if (!toDiv) continue;
    o.exPerDiv ||= d.core.primary === "divine" ? d.core.rates.exalted : 1 / toDiv;
    for (const l of d.lines) if (l.primaryValue > 0) o.div[names[l.id]] = +(l.primaryValue * toDiv).toPrecision(4);
  }
  // a league without prices is not listed
  if (o.exPerDiv && Object.keys(o.div).length) out.push(o);
  console.log(league, Object.keys(o.div).length, "prices, 1 div =", Math.round(o.exPerDiv), "ex");
}
if (!out.length) throw new Error("no prices");
fs.writeFileSync(process.argv[2] || "prices.json", JSON.stringify(out));
