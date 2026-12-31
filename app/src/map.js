// Rare T15 / T16 waystones (proto/maps/map-pontozas.md, approved by Hubi 2026-12-30): only the header percentages and the mod count matter,
// the combination gives the score. Pack Size and Drop Chance do not count. No craft advice.
import { gzipSync, strToU8 } from "./fflate.js";
import { createStore } from "./rules.js";

export const STATS = { ef: ["Monster Effectiveness", "map_magic_monsters"], mr: ["Monster Rarity", "map_rare_monsters"], ir: ["Item Rarity", "map_iir"] };
const combo = (tier, score, need, mods = 0) => ({ id: `t${tier}-${Object.entries(need).map(([k, v]) => k + v).join("")}${mods ? "-m" + mods : ""}`, tier, score, need, mods });
export const MAPS = [
  combo(15, 8.5, { mr: 80 }), combo(15, 8.5, { ef: 26, mr: 50, ir: 30 }), combo(15, 8.5, { ef: 39, mr: 50 }), combo(15, 7, { mr: 70 }), combo(15, 7, { ef: 52 }), combo(15, 6.5, { ir: 80 }),
  combo(15, 7.5, { mr: 60, ir: 40 }, 8), combo(15, 7, { ef: 39, ir: 40 }, 8),
  combo(15, 6, { ef: 39 }, 8), combo(15, 6, { mr: 50, ir: 21 }, 8),
  combo(16, 9.5, { ir: 80 }), combo(16, 9, { ef: 39, mr: 50 }), combo(16, 8.5, { ef: 52 }), combo(16, 7, { ef: 39 }), combo(16, 6, { ir: 60 }), combo(16, 6, { mr: 70 }),
  combo(16, 5, { ef: 26, mr: 36, ir: 21 }), combo(16, 5, { mr: 40, ir: 55 }),
  // Hubi's price checks 2026-12-31 11:30 (maps/build_parok.mjs)
  combo(16, 8.5, { mr: 70, ir: 21 }), combo(16, 7.5, { ef: 39, ir: 40 }), combo(16, 7, { ir: 70 }), combo(16, 6, { mr: 50, ir: 40 }), combo(16, 5, { ef: 26, ir: 50 }), combo(15, 5, { mr: 60, ir: 40 }),
];
export const comboName = (c) => [...Object.entries(c.need).map(([k, v]) => `${STATS[k][0]} ${v}+`), ...(c.mods ? [`${c.mods} mod`] : [])].join(" + ");

const need = (o) => {
  const out = Object.fromEntries(Object.keys(STATS).filter((k) => Number.isFinite(o?.[k]) && o[k] > 0).map((k) => [k, Math.round(o[k])]));
  return o && typeof o === "object" ? out : null;
};
export const RULES = createStore("map-rules-v1", "map-combos-v1", MAPS, ["need", "mods", "score"], { need, mods: (v) => (v === 8 ? 8 : 0),
  place: (d) => (d.tier === 15 || d.tier === 16 ? { tier: d.tier } : null) });

// the header of the copied text; a value of 0 has no line
export function parseMap(text) {
  const value = (name) => +(text.match(new RegExp(`^\\s*${name}: \\+?(\\d+)%`, "m"))?.[1] ?? 0);
  const mods = (text.match(/^\s*\{[^}]*(Prefix|Suffix) Modifier/gm) || []).length;
  return { tier: +(text.match(/Waystone \(Tier (\d+)\)/)?.[1] ?? 0), ef: value("Monster Effectiveness"), mr: value("Monster Rarity"), ir: value("Item Rarity"), mods: mods || null };
}

export function judgeMap(m) {
  // a rule without any condition would fit every map
  const list = RULES.active().filter((c) => c.tier === m.tier && (Object.keys(c.need).length || c.mods));
  const hit = list.filter((c) => Object.entries(c.need).every(([k, v]) => m[k] >= v) && (!c.mods || (m.mods ?? 0) >= c.mods))
    .sort((a, b) => b.score - a.score)[0] || null;
  // without one: how close the nearest rule is, at most 3.5
  const near = list.map((c) => { const parts = [...Object.entries(c.need).map(([k, v]) => Math.min(1, m[k] / v)), ...(c.mods ? [Math.min(1, (m.mods ?? 0) / c.mods)] : [])]; return { c, f: parts.reduce((a, v) => a + v, 0) / parts.length }; })
    .sort((a, b) => b.f - a.f || b.c.score - a.c.score)[0];
  const score = hit ? hit.score : near ? Math.round(3.5 * near.f ** 2 * 10) / 10 : 0;
  return { score, combo: hit, near: hit || !near ? null : near.c };
}

// the trade search: Instant Buyout, last 3 days, corrupted or not as the map is. With a combination its least values,
// without one the numbers on the map (Hubi 2026-12-30)
// the number of mods is always the map's own, exactly (Hubi 2026-12-30)
export const mapSearch = (m, c) => ({ need: c ? c.need : Object.fromEntries(Object.keys(STATS).filter((k) => m[k]).map((k) => [k, m[k]])), mods: m.mods ?? c?.mods ?? 0, exact: m.mods !== null });
export function mapUrl(site, league, m, c, corrupted) {
  const s = mapSearch(m, c), map = Object.fromEntries(Object.entries(s.need).map(([k, v]) => [STATS[k][1], { min: v }]));
  const query = { status: { option: "securable" }, type: `Waystone (Tier ${m.tier})`, ...(s.mods ? { stats: [{ type: "and", filters: [{ id: "pseudo.pseudo_number_of_affix_mods", value: { min: s.mods, ...(s.exact ? { max: s.mods } : {}) } }] }] } : {}),
    filters: { type_filters: { filters: { rarity: { option: "rare" } } }, trade_filters: { filters: { indexed: { option: "3days" } } }, map_filters: { filters: map }, misc_filters: { filters: { corrupted: { option: corrupted ? "true" : "false" } } } } };
  return `${site}${encodeURIComponent(league)}/${btoa(String.fromCharCode(...gzipSync(strToU8(JSON.stringify(query)), { mtime: 0, level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
