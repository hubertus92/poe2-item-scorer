// node tools/build_power_ref.mjs <poe2_chars_all.json> <mods.min.json> <base_items.min.json> <out power_ref.json> [builds.json]
// builds.json = output of tools/builds.py (builds per character, same builds merged); without it every character has its one `build`.
// Reference distributions (21 quantiles) of weapon DPS / armour defences of top-build rares at 20% quality, no runes.
// Weapon DPS only counts builds that really hit with the weapon: median DPS at least ATTACK_SHARE of the best build's median
// (e.g. trap or spell builds carry a dagger only for its other mods). Builds with fewer than MIN_N items can't tell, they are left out.
const ATTACK_SHARE = 0.6, MIN_N = 10;
import fs from "node:fs";
import { itemPower } from "../engine/power.js";
const [charsP, modsP, basesP, outP, buildsP] = process.argv.slice(2);
const { chars } = JSON.parse(fs.readFileSync(charsP));
const buildsOf = buildsP ? JSON.parse(fs.readFileSync(buildsP)) : chars.map((c) => [c.build]);
const mods = JSON.parse(fs.readFileSync(modsP));
const bases = {};
for (const v of Object.values(JSON.parse(fs.readFileSync(basesP)))) if (v.domain === "item" && v.name && !bases[v.name]) bases[v.name] = v;
const acc = {}, dps = {}; // dps: class|sig -> build -> values
const add = (k, v) => (acc[k] ||= []).push(v);
for (const [i, ch] of chars.entries())
  for (const it of ch.items) {
    if (it.rarity !== "Rare" || !bases[it.base]) continue;
    const b = bases[it.base], st = {};
    for (const [kind, lst] of Object.entries(it.mods || {})) {
      if (kind === "implicit" || kind === "enchant") continue;
      for (const x of lst) for (const [k, v] of Object.entries(x.stats || {})) st[k] = (st[k] || 0) + v;
    }
    const p = itemPower(b.properties, st);
    if (!p) continue;
    const key = `ALL|${b.item_class}|${p.sig}`;
    if (p.kind === "dps") {
      const piece = { value: p.value }; // one object per weapon: a character of two builds counts once in the distribution
      for (const build of buildsOf[i]) ((dps[key] ||= {})[build] ||= []).push(piece);
    }
    else for (const [d, v] of Object.entries(p.defs)) add(`${key}|${d}`, v);
  }
const median = (a) => a.map((x) => x.value).sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
const values = (lists) => [...new Set(lists.flat())].map((x) => x.value);
for (const [key, builds] of Object.entries(dps)) {
  const known = Object.values(builds).filter((v) => v.length >= MIN_N).map((v) => ({ v, m: median(v) }));
  const top = Math.max(...known.map((x) => x.m));
  acc[key + "|dps"] = values(known.length ? known.filter((x) => x.m >= ATTACK_SHARE * top).map((x) => x.v) : Object.values(builds));
}
const out = {};
for (const [k, arr] of Object.entries(acc)) {
  if (arr.length < 10 && !k.startsWith("ALL|")) continue;
  arr.sort((a, b) => a - b);
  out[k] = { n: arr.length, q: Array.from({ length: 21 }, (_, i) => Math.round(arr[Math.min(arr.length - 1, Math.floor((i / 20) * (arr.length - 1)))])) };
}
fs.writeFileSync(outP, JSON.stringify(out));
console.log("keys", Object.keys(out).length);
for (const k of Object.keys(out).filter((k) => k.startsWith("ALL|")).sort()) console.log(" ", k, out[k].n, "median", out[k].q[10], "p90", out[k].q[18]);
