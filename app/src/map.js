// Rare T15 / T16 waystones (proto/maps/map-pontozas.md, approved by Hubi 2026-12-30): only the header percentages and the mod count matter,
// the combination gives the score. Pack Size and Drop Chance count too (Hubi 2026-12-31). No craft advice.
import { gzipSync, strToU8 } from "./fflate.js";
import { createStore } from "./rules.js";

export const STATS = { ef: ["Monster Effectiveness", "map_magic_monsters"], mr: ["Monster Rarity", "map_rare_monsters"], ir: ["Item Rarity", "map_iir"],
  ps: ["Pack Size", "map_packsize"], dc: ["Waystone Drop Chance", "map_bonus"] };
const combo = (tier, score, need, mods = 0) => ({ id: `t${tier}-${Object.entries(need).map(([k, v]) => k + v).join("")}${mods ? "-m" + mods : ""}`, tier, score, need, mods });
export const MAPS = [
  combo(15, 7.5, { mr: 80 }), combo(15, 8.5, { mr: 80, ir: 20 }, 8), combo(15, 8.5, { ef: 26, mr: 50, ir: 30 }), combo(15, 8.5, { ef: 39, mr: 50 }), combo(15, 7, { mr: 70 }), combo(15, 7, { ef: 52 }), combo(15, 6.5, { ir: 80 }),
  combo(15, 7.5, { mr: 60, ir: 40 }, 8), combo(15, 5, { ef: 39, ir: 40 }, 8),
  combo(15, 5, { ef: 39 }, 8), combo(15, 6, { mr: 50, ir: 21 }, 8),
  combo(16, 9.5, { ir: 80 }), combo(16, 9, { ef: 39, mr: 50 }), combo(16, 8.5, { ef: 52 }), combo(16, 7, { ef: 39 }), combo(16, 6, { ir: 60 }), combo(16, 8.5, { mr: 70 }),
  combo(16, 5, { ef: 26, mr: 36, ir: 21 }), combo(16, 5, { mr: 40, ir: 55 }),
  // Hubi's price checks 2026-12-31 11:30 (maps/build_parok.mjs)
  combo(16, 8.5, { mr: 70, ir: 21 }), combo(16, 7.5, { ef: 39, ir: 40 }), combo(16, 8.5, { ir: 70 }), combo(16, 6, { mr: 50, ir: 40 }), combo(16, 5, { ef: 26, ir: 50 }), combo(15, 5, { mr: 60, ir: 40 }),
  // Hubi's maps 2026-12-31 13:00: on T15 Effectiveness pays with all three numbers, without the 8 mod
  combo(15, 7.5, { ef: 39, mr: 40, ir: 10 }), combo(15, 5, { ef: 39, mr: 20, ir: 25 }), combo(15, 7, { ef: 44, ir: 44 }, 8),
  // Hubi's prices 2026-12-31 13:26: Drop Chance and Pack Size count too. On T15 Drop Chance only lifts an already good pair
  combo(15, 7.5, { mr: 65, ef: 30 }), combo(15, 8.5, { mr: 65, ef: 30, dc: 120 }), combo(16, 8, { dc: 120 }), combo(16, 9, { mr: 80 }), combo(16, 6.5, { ps: 40 }),
  // 2nd price page 2026-12-31 13:38 (maps/build_parok2.mjs)
  combo(16, 8, { mr: 50, ef: 26 }), combo(15, 8, { mr: 50, ef: 26, dc: 120 }), combo(15, 6, { ps: 30, mr: 50 }), combo(15, 5, { mr: 60, ef: 26 }), combo(15, 5, { ef: 39, dc: 120 }), combo(15, 5, { ps: 30, ef: 39 }),
  // 2026-12-31 14:15: Effectiveness with a little Item Rarity, and priced combinations under 10 chaos (5-7c = 4, 8-9c = 4.5)
  combo(15, 7, { ef: 39, mr: 35, ir: 10 }), combo(15, 5, { ef: 44, ir: 10 }), combo(15, 4.5, { ef: 39, ir: 10 }), combo(15, 4, { ef: 39 }),
  combo(16, 4, { ps: 30 }), combo(16, 4, { mr: 60 }), combo(16, 4, { ef: 26, mr: 36 }), combo(15, 4, { mr: 50, ef: 26 }), combo(15, 4, { ps: 40 }), combo(15, 4.5, { mr: 50, ir: 30, dc: 120 }),
  combo(15, 5, { mr: 65, dc: 110 }),
  combo(15, 5, { ps: 30, mr: 40, dc: 120 }), combo(15, 4, { ps: 25, ef: 25, mr: 20 }),
  // Hubi 2027-01-02 (Agony Resolve): the same pair is 8-10 chaos with Drop Chance 140, 15-18 with 150
  combo(15, 6.5, { ps: 30, mr: 40, dc: 150 }),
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
  return { tier: +(text.match(/Waystone \(Tier (\d+)\)/)?.[1] ?? 0), ef: value("Monster Effectiveness"), mr: value("Monster Rarity"), ir: value("Item Rarity"), ps: value("Pack Size"), dc: value("Waystone Drop Chance"), mods: mods || null };
}

export function judgeMap(m) {
  // a rule without any condition would fit every map
  const list = RULES.active().filter((c) => c.tier === m.tier && (Object.keys(c.need).length || c.mods));
  const hit = list.filter((c) => Object.entries(c.need).every(([k, v]) => m[k] >= v) && (!c.mods || (m.mods ?? 0) >= c.mods))
    .sort((a, b) => b.score - a.score)[0] || null;
  // without one: how close the nearest rule is, at most 2 (Hubi 2026-12-31: up to 3.5 looked like a price)
  const near = list.map((c) => { const parts = [...Object.entries(c.need).map(([k, v]) => Math.min(1, m[k] / v)), ...(c.mods ? [Math.min(1, (m.mods ?? 0) / c.mods)] : [])]; return { c, f: parts.reduce((a, v) => a + v, 0) / parts.length }; })
    .sort((a, b) => b.f - a.f || b.c.score - a.c.score)[0];
  const score = hit ? hit.score : near ? Math.round(2 * near.f ** 2 * 10) / 10 : 0;
  return { score, combo: hit, near: hit || !near ? null : near.c };
}

// the trade search: Instant Buyout, last 3 days, corrupted or not as the map is. With a combination the map's own numbers of the rule (Hubi 2027-01-02),
// without one all numbers on the map (Hubi 2026-12-30)
// the number of mods is always the map's own, exactly (Hubi 2026-12-30)
export const mapSearch = (m, c) => ({ need: Object.fromEntries(Object.keys(STATS).filter((k) => m[k] && (!c || c.need[k])).map((k) => [k, m[k]])), mods: m.mods ?? c?.mods ?? 0, exact: m.mods !== null });
export function mapUrl(site, league, m, c, corrupted) {
  const s = mapSearch(m, c), map = Object.fromEntries(Object.entries(s.need).map(([k, v]) => [STATS[k][1], { min: v }]));
  const query = { status: { option: "securable" }, type: `Waystone (Tier ${m.tier})`, ...(s.mods ? { stats: [{ type: "and", filters: [{ id: "pseudo.pseudo_number_of_affix_mods", value: { min: s.mods, ...(s.exact ? { max: s.mods } : {}) } }] }] } : {}),
    filters: { type_filters: { filters: { rarity: { option: "rare" } } }, trade_filters: { filters: { indexed: { option: "3days" }, price: { option: "exalted_chaos_divine" } } }, map_filters: { filters: map }, misc_filters: { filters: { corrupted: { option: corrupted ? "true" : "false" } } } } };
  return `${site}${encodeURIComponent(league)}/${btoa(String.fromCharCode(...gzipSync(strToU8(JSON.stringify(query)), { mtime: 0, level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
