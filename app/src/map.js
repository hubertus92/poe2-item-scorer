import * as store from "./host.js";
// Rare T15 / T16 waystones (proto/maps/map-pontozas.md, approved by Hubi 2026-12-30): only the header percentages and the mod count matter,
// the combination gives the score. Pack Size and Drop Chance do not count. No craft advice.
import { gzipSync, strToU8 } from "./fflate.js";

export const STATS = { ef: ["Monster Effectiveness", "map_magic_monsters"], mr: ["Monster Rarity", "map_rare_monsters"], ir: ["Item Rarity", "map_iir"] };
const combo = (tier, score, need, mods = 0) => ({ id: `t${tier}-${Object.entries(need).map(([k, v]) => k + v).join("")}${mods ? "-m" + mods : ""}`, tier, score, need, mods });
export const MAPS = [
  combo(15, 8.5, { mr: 80 }), combo(15, 8.5, { ef: 26, mr: 50, ir: 30 }), combo(15, 8.5, { ef: 39, mr: 50 }), combo(15, 7, { mr: 70 }), combo(15, 7, { ef: 52 }), combo(15, 6.5, { ir: 80 }),
  combo(15, 7.5, { mr: 60, ir: 40 }, 8), combo(15, 7, { ef: 39, ir: 40 }, 8),
  combo(15, 6, { ef: 39 }, 8), combo(15, 6, { mr: 50, ir: 21 }, 8),
  combo(16, 9.5, { ir: 80 }), combo(16, 9, { ef: 39, mr: 50 }), combo(16, 8.5, { ef: 52 }), combo(16, 7, { ef: 39 }), combo(16, 6, { ir: 60 }), combo(16, 6, { mr: 70 }),
  combo(16, 5, { ef: 26, mr: 36, ir: 21 }),
];
export const comboName = (c) => [...Object.entries(c.need).map(([k, v]) => `${STATS[k][0]} ${v}+`), ...(c.mods ? [`${c.mods} mod`] : [])].join(" + ");

const SAVE = "map-combos-v1";
const read = () => store.read(SAVE);
let own = read();
const write = () => { store.write(SAVE, own); };
export const scoreOfMap = (c) => own[c.id] ?? c.score;
export const changedMaps = () => MAPS.filter((c) => own[c.id] !== undefined && own[c.id] !== c.score);
export function setMapScore(id, v) {
  const c = MAPS.find((x) => x.id === id);
  if (v === c.score) delete own[id]; else own[id] = Math.max(0, Math.min(10, v));
  write();
}
export const resetMaps = () => { own = {}; write(); };

// the header of the copied text; a value of 0 has no line
export function parseMap(text) {
  const value = (name) => +(text.match(new RegExp(`^\\s*${name}: \\+?(\\d+)%`, "m"))?.[1] ?? 0);
  const mods = (text.match(/^\s*\{[^}]*(Prefix|Suffix) Modifier/gm) || []).length;
  return { tier: +(text.match(/Waystone \(Tier (\d+)\)/)?.[1] ?? 0), ef: value("Monster Effectiveness"), mr: value("Monster Rarity"), ir: value("Item Rarity"), mods: mods || null };
}

export function judgeMap(m) {
  const list = MAPS.filter((c) => c.tier === m.tier);
  const hit = list.filter((c) => Object.entries(c.need).every(([k, v]) => m[k] >= v) && (!c.mods || (m.mods ?? 0) >= c.mods))
    .sort((a, b) => scoreOfMap(b) - scoreOfMap(a))[0] || null;
  // without one: how close the nearest combination is, at most 3.5
  const near = list.map((c) => { const parts = [...Object.entries(c.need).map(([k, v]) => Math.min(1, m[k] / v)), ...(c.mods ? [Math.min(1, (m.mods ?? 0) / c.mods)] : [])]; return { c, f: parts.reduce((a, v) => a + v, 0) / parts.length }; })
    .sort((a, b) => b.f - a.f || scoreOfMap(b.c) - scoreOfMap(a.c))[0];
  const score = hit ? scoreOfMap(hit) : Math.round(3.5 * near.f ** 2 * 10) / 10;
  return { score, combo: hit, near: hit ? null : near.c };
}

// the trade search of the combination: Instant Buyout, last 3 days, corrupted and not together
export function mapUrl(site, league, m, c) {
  const map = Object.fromEntries(Object.entries(c.need).map(([k, v]) => [STATS[k][1], { min: v }]));
  const query = { status: { option: "securable" }, type: `Waystone (Tier ${m.tier})`, stats: [{ type: "and", filters: c.mods ? [{ id: "pseudo.pseudo_number_of_affix_mods", value: { min: c.mods } }] : [] }],
    filters: { type_filters: { filters: { rarity: { option: "rare" } } }, trade_filters: { filters: { indexed: { option: "3days" } } }, map_filters: { filters: map } } };
  return `${site}${encodeURIComponent(league)}/${btoa(String.fromCharCode(...gzipSync(strToU8(JSON.stringify(query)), { mtime: 0, level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
