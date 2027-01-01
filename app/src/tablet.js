import { createStore } from "./rules.js";
// Rare tablets (docs/plan_tablets.md): the COMBINATION gives the price, not the sum of the mods. Score only, no craft advice.
export const TABLET_BASES = ["Expedition", "Ritual", "Irradiated", "Delirium", "Abyss", "Breach", "Temple", "Overseer"].map((b) => b + " Tablet");
const MR = "MapMonsterRarityIncrease", EFF = "MapMonsterEffectiveness", ROI = "MapDroppedItemRarityIncrease", ADD = "MapAdditionalModifier",
  VER = "ExpeditionChanceForVerisiumRemnant", REROLL = "RitualAdditionalReroll", SHARDS = "DeliriumAdditionalShardsChance", MIRRORS = "DeliriumDoodadsIncrease",
  ABMOD = "AbyssExtraModifiers", DEPTHS = "AbyssDepthsChance", RARES = "BreachAdditionalRares", POTENCY = "BreachRareMonsterPotency",
  HIVE = "BreachHivebloodQuantity", WOMB = "BreachWombgiftQuantity", CRYSTAL = "IncursionTokenChance",
  RAREPACK = "MapRarePackIncrease", WAY = "MapDroppedMapsIncrease", OMEN = "RitualOmenChance", ABRARES = "AbyssRareMonsterIncrease",
  DELI = "DeliriumDifficultyIncrease", SHRINES = "MapAdditionalShrineChance", PACK = "MapPackSizeIncrease";
export const GOOD = [MR, EFF, ROI];
const GOOD_MIN = { [MR]: 15, [EFF]: 10, [ROI]: 10 };
// without a combination: 3.5 from the mods, 4.9 with the free slot (below 10 chaos stays under 4 / 10 chaos = 5 points)
export const NO_COMBO = 3.5, NO_COMBO_FREE = 4.9, NO_COMBO_MAGIC = 4;
export const isGood = (x) => x.type in GOOD_MIN && x.val >= 10;
// every mod the table names is Medium by default, everything else Weak
export const MEDIUM = [...GOOD, ADD, VER, REROLL, SHARDS, MIRRORS, ABMOD, DEPTHS, RARES, POTENCY, HIVE, WOMB, CRYSTAL, RAREPACK, WAY, OMEN];
// trade stat numbers (proto/tablets/tablet-pontozas.md)
export const TRADE_STAT = { [MR]: 4142653832, [EFF]: 2065500219, [ROI]: 2306002879, [VER]: 3653794255, [REROLL]: 120737942, [ADD]: 588512487, [ABMOD]: 2789248444,
  [DEPTHS]: 2722831300, [SHARDS]: 900933517, [MIRRORS]: 551040294, [CRYSTAL]: 1940774881, [RARES]: 3762913035, [POTENCY]: 2895378479, [HIVE]: 2778285247, [WOMB]: 472809816,
  [RAREPACK]: 3793155082, [WAY]: 2777224821, [OMEN]: 4219853180, [ABRARES]: 243380454 };

// need: [type, least value] or "good" = one good prefix (not one already used). The least value is also what the trade search asks for.
// "Any Tablet": the combination counts on every base
export const onBase = (c, base) => c.base === base || c.base === "Any Tablet";
const combo = (id, base, name, score, ...need) => ({ id, base: base + " Tablet", score, need });
const magic = (...a) => ({ ...combo(...a), magic: true });
export const COMBOS = [
  combo("exp3", "Expedition", "Verisium Remnant + Monster Rarity + Effectiveness", 10, [VER], [MR, 15], [EFF, 10]),
  combo("exp", "Expedition", "Verisium Remnant", 7, [VER]),
  combo("irrw", "Irradiated", "Effectiveness + Rare Monsters + Waystones", 7, [EFF, 10], [RAREPACK], [WAY]),
  combo("omen", "Ritual", "Omen chance + Monster Rarity", 5, [OMEN], [MR, 15]),
  combo("rit3", "Ritual", "3 Ritual reroll", 10, [REROLL, 3]),
  combo("rit2", "Ritual", "2 Ritual reroll", 9, [REROLL, 2]),
  combo("rit1", "Ritual", "1 Ritual reroll", 9, [REROLL, 1]),
  combo("irrm", "Irradiated", "Random Modifier + Monster Rarity", 8, [ADD], [MR, 15]),
  combo("irre", "Irradiated", "Random Modifier + Effectiveness", 8, [ADD], [EFF, 10]),
  combo("irri", "Irradiated", "Random Modifier + Rarity of Items", 7, [ADD], [ROI, 10]),
  combo("del2", "Delirium", "Mirror Shards + Fracturing Mirrors", 7.5, [SHARDS], [MIRRORS]),
  combo("del3", "Delirium", "Mirror Shards 25%+ + Effectiveness + Rare Monsters", 8.5, [SHARDS, 25], [EFF, 10], [RAREPACK]),
  combo("del4", "Delirium", "Mirror Shards + Effectiveness + Rare Monsters", 7.5, [SHARDS], [EFF, 10], [RAREPACK]),
  combo("del5", "Delirium", "Mirror Shards 25%+ + Effectiveness", 7, [SHARDS, 25], [EFF, 10]),
  combo("irrx", "Irradiated", "Random Modifier + Effectiveness + Rare Monsters", 10, [ADD], [EFF, 10], [RAREPACK]),
  // Hubi's Instant Buyout checks 2026-12-31: Effectiveness + Rare Monsters is 1 chaos on Breach / Ritual / Temple
  combo("effrare", "Irradiated", "Effectiveness + Rare Monsters", 5, [EFF, 10], [RAREPACK]),
  combo("abeff", "Abyss", "Effectiveness + Rare Monsters", 6, [EFF, 10], [RAREPACK]),
  combo("irra", "Irradiated", "Random Modifier + Rare Monsters", 8.5, [ADD], [RAREPACK]),
  // Hubi's Instant Buyout checks 2027-01-01 (round 2)
  combo("delme", "Delirium", "Monster Rarity + Effectiveness", 5, [MR, 15], [EFF, 10]),
  combo("deld", "Delirium", "Monster Rarity + Effectiveness + Deliriousness", 6, [MR, 15], [EFF, 10], [DELI]),
  combo("dels", "Delirium", "Monster Rarity + Effectiveness + Shrine chance", 6, [MR, 15], [EFF, 10], [SHRINES]),
  combo("delsd", "Delirium", "Mirror Shards + Deliriousness", 4, [SHARDS], [DELI]),
  combo("abde", "Abyss", "Depths + Effectiveness", 7, [DEPTHS], [EFF, 10]),
  combo("abdr", "Abyss", "Depths + Rarity of Items", 5.5, [DEPTHS], [ROI, 10]),
  combo("irrp", "Irradiated", "Random Modifier + Pack Size", 7.5, [ADD], [PACK]),
  combo("del1", "Delirium", "Mirror Shards 20%+ + good prefix", 6, [SHARDS, 20], "good"),
  combo("abyss", "Abyss", "Abyssal Modifiers + Depths + good prefix", 7.5, [ABMOD], [DEPTHS], "good"),
  combo("abrare", "Abyss", "Depths + 2+ Rare Monsters + good prefix", 7.5, [DEPTHS], [ABRARES, 2], "good"),
  combo("abr3", "Abyss", "Depths + 3 Rare Monsters", 5, [DEPTHS], [ABRARES, 3]),
  combo("abmr", "Abyss", "Depths + Monster Rarity", 5, [DEPTHS], [MR, 15]),
  combo("omroi", "Ritual", "Omen chance + Rarity of Items", 4, [OMEN], [ROI, 10]),
  combo("tem9", "Temple", "Crystal 9%+ + good prefix", 7.5, [CRYSTAL, 9], "good"),
  combo("temr", "Temple", "Crystal 7%+ + Rare Monsters", 6.5, [CRYSTAL, 7], [RAREPACK]),
  combo("delr", "Delirium", "Mirror Shards + Rare Monsters", 5, [SHARDS], [RAREPACK]),
  combo("brr", "Breach", "2 Rare Monsters + Rare Breach Effectiveness", 6.5, [RARES, 2], [POTENCY, 10]),
  combo("brh", "Breach", "Hiveblood + Wombgifts", 6, [HIVE], [WOMB]),
  combo("temple", "Temple", "Crystal 7%+ + good prefix", 6, [CRYSTAL, 7], "good"),
  // MAGIC tablets (1 prefix + 1 suffix): their own prices, approved by Hubi 2026-12-30 (tablets/tablet-pontozas-magic.md)
  magic("m-rit", "Ritual", "Ritual reroll", 9, [REROLL]),
  magic("m-expm", "Expedition", "Verisium Remnant + Monster Rarity", 9, [VER], [MR, 15]),
  magic("m-expe", "Expedition", "Verisium Remnant + Effectiveness", 9, [VER], [EFF, 10]),
  magic("m-irrm", "Irradiated", "Random Modifier + Monster Rarity", 8.5, [ADD], [MR, 15]),
  magic("m-irre", "Irradiated", "Random Modifier + Effectiveness", 8.5, [ADD], [EFF, 10]),
  magic("m-exp", "Expedition", "Verisium Remnant", 8, [VER]),
  magic("m-irr", "Irradiated", "Random Modifier", 7.5, [ADD]),
  magic("m-breach", "Breach", "2 Rare Monsters when Stabilised", 7, [RARES, 2]),
  magic("m-temple", "Temple", "Crystal 7%+", 6.5, [CRYSTAL, 7]),
  magic("m-abyss", "Abyss", "Depths + good prefix", 6, [DEPTHS], "good"),
  magic("m-del", "Delirium", "Mirror Shards", 6, [SHARDS]),
];

// what each mod type needs at least in the trade search when a rule says "one of the three"
export const SIDE_LIMIT = { Rare: 2, Magic: 1 };
let KNOWN = null;
const need = (l) => {
  if (!Array.isArray(l)) return null;
  const out = l.slice(0, 4).filter((n) => n === "good" || (Array.isArray(n) && (!KNOWN || KNOWN.has(n[0])))).map((n) => (n === "good" ? n : Number.isFinite(n[1]) && n[1] > 0 ? [n[0], n[1]] : [n[0]]));
  return out.length ? out : null;
};
export const RULES = createStore("tablet-rules-v1", "tablet-combos-v1", COMBOS, ["need", "score"], { need,
  place: (d) => (TABLET_BASES.includes(d.base) ? { base: d.base, magic: d.magic === true } : null) });
export const loadRules = (types) => { KNOWN = new Set(types); RULES.load(); };

const r1 = (x) => Math.round(x * 10 + 1e-7) / 10;
const POINTS = { 4: 10, 3: 7, 2: 4, 1: 1 };
// the item's mods that make the combination, with the least value of each; null if one is missing
function fill(need, list) {
  const used = [];
  for (const n of [...need].sort((a) => (a === "good" ? 1 : -1))) {
    const x = list.find((y) => !used.some((u) => u.x === y) && (n === "good" ? isGood(y) : y.type === n[0] && !(y.val < n[1])));
    if (!x) return null;
    used.push({ x, min: n === "good" ? GOOD_MIN[x.type] : n[1] });
  }
  return used;
}

// the score of a list of mods on a base, without the free slot and without the uses. `level(x)` = 0..4, or -1 when not known
export function judge(base, list, level, rarity = "Rare") {
  const isMagic = rarity === "Magic", table = RULES.active().filter((c) => !!c.magic === isMagic);
  const rows = list.map((x) => { const l = level(x), known = l >= 0; return { x, keys: [x.key], p: known ? (POINTS[l] || 0) * (x.q ?? 1) : 0, level: known ? l : 0, est: !known, unknown: !known, here: false, why: [] }; });
  for (const r of rows) r.pts = r.worth = r1(r.p);
  const sum = r1(rows.reduce((a, r) => a + r.pts, 0)), goods = list.filter(isGood).length;
  let best = null;
  for (const c of table.filter((c) => onBase(c, base))) {
    const hit = fill(c.need, list);
    if (!hit) continue;
    // a little more for high rolls and a second good prefix, never up to the next dearer combination of the base
    const uses = hit.filter((h) => GOOD.includes(h.x.type)).length;
    const roll = hit.reduce((a, h) => a + (h.x.roll ?? 0.5), 0) / hit.length;
    const plus = isMagic ? 0 : Math.min(0.5, 0.5 * Math.max(0, roll - 0.5) + (goods >= 2 && uses < 2 ? 0.25 : 0));
    // only our rules count as the next dearer one: an own rule never lowers another
    const own = c.score, next = Math.min(...table.filter((o) => o.ours && onBase(o, base) && o.score > own).map((o) => o.score), 10.1);
    const v = Math.min(own + plus, next - 0.1, 10);
    if (!best || v > best.v) best = { combo: c, v, plus: Math.max(0, v - own), mods: hit };
  }
  let score = Math.min(NO_COMBO, sum * 0.4);
  // a matching rule decides, also when the user scored it low
  if (best) score = best.v;
  return { score: r1(score), rows, sum, combo: best };
}
