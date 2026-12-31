import { L, tx } from "./i18n.js";
import { judge } from "./jewel.js";
import { parseMap } from "./map.js";
import { NO_COMBO_FREE, NO_COMBO_MAGIC, judge as judgeTablet } from "./tablet.js";
// Craft advisor prototype: no build / player data. Only mod, base, weight and crafting data.
import { parseItem, normLine } from "./parser.js";
import { itemPower } from "./power.js";
import { ATTRS, TYPES, typeOf } from "./types.js";
import { GREEN } from "./trade.js";
import { dpsOf, changesDps, DAMAGE, FLAT_ELE } from "./weapons.js";

// Ring mods are rated by Hubi (4 very strong ... 1 weak). No build or player data.
export const POINTS = { 4: 10, 3: 7, 2: 4, 1: 1 };
// Mods outside the table (essence, desecrated, special) keep the old hand-written rule, marked as estimated.
const FALLBACK = [
  [/Light Radius|Stun|Thorns|Attribute Requirements|Ailment Threshold|Charm|Flask|Freeze Buildup|Shock chance|Ignite|Poison|Bleeding|Decay|Hinder|Pin |Immobilis/i, 0.15],
  [/Accuracy|Life Regeneration|Mana Regeneration|Leech|Gain .* (Life|Mana) per|on Kill|Recoup|Projectile Speed|Area of Effect/i, 0.25],
  [/Level of .*Skill/i, 1], [/Movement Speed/i, 1], [/Spirit/i, 0.9], [/Damage as Extra/i, 0.85], [/Critical/i, 0.8], [/Attack Speed|Cast Speed|Skill Speed/i, 0.8],
  [/(increased|more) (Spell |Elemental |Chaos |Fire |Cold |Lightning |Physical )?Damage/i, 0.8],
  [/Adds .* Damage/i, 0.7], [/maximum Life/i, 0.7], [/maximum Energy Shield|increased Energy Shield/i, 0.7], [/Resistance/i, 0.7], [/maximum Mana/i, 0.4],
];
// points of one socket above the normal number
const SOCKET = 3;
// Mods that need a rune in a socket: their type gets the prefix "aug:". Nobody publishes their weights; an average one is assumed.
const AUG_WEIGHT = 500;
const AUG_TAGS = new Map(Object.values(TYPES).flatMap((t) => t.augments || []));
const isAug = (type) => type.startsWith("aug:");
const NO_CATALYST = "csak akkor ér sokat, ha legalább 2 modot ugyanaz a catalyst erősít";
const NO_PHYS = "crossbow-n physical mod nélkül kevés embernek kell", NO_PHYS_KEEP = 0.85;
const ONE_FLAT = "csak két Flat elemental mod, vagy % Physical és egy Flat elemental mod mellett erős";
const WEAK_DMG = "gyenge a fegyver sebzése, a suffix önmagában keveset ér", CARRY = { full: 15, free: 5, least: 0.3 };
// Hubi 2026-12-25 14:34: % increased effect of Socketed Augment Items is very strong, but only on an item that is good without it
const AUG_EFFECT = "LocalSocketItemsEffect", WEAK_REST = "csak egyébként is jó itemen ér sokat";
const ARMOUR_ES = "% Armour és % Energy Shield együtt ritkán kell egy buildnek, a gyengébbik a pontja harmadát éri";
const LOCAL_DEFENCE = /^Local.*(Armour|Evasion|EnergyShield|PhysicalDamageReduction)/;
const RARITY_ARMOUR = new Set(["Boots", "Gloves", "Helmet", "Body Armour"]); // on a body armour only a Grasping Mail can have it
const RARITY = /increased Rarity of Items/i, RARITY_MODS = "a Rarity gyenge modok mellett keveset ér", RARITY_SUFFIX = "gyenge suffixek mellett a Rarity keveset ér", RARITY_ITEM = "gyenge itemen a Rarity keveset ér";
// how much elemental resistance a mod's text gives: "+39(36-40)% to Cold Resistance" = 39, a range without a roll = its middle
const eleResist = (t) => {
  if (/maximum/i.test(t) || !/^[+(\d].*% to .*Resistances?$/.test(t)) return 0;
  const of = /all Elemental/i.test(t) ? 3 : (t.match(/\b(Fire|Cold|Lightning)\b/g) || []).length;
  const rolled = t.match(/^\+?(\d+)/), range = t.match(/^\+?\((\d+)\D(\d+)\)/);
  return of * (rolled ? +rolled[1] : range ? (+range[1] + +range[2]) / 2 : 0);
};
const THIRD = "a harmadik resist fél pontot ér, mert más mod többet érne a helyén";
const OWN_CRIT = /^(Attack|Spell)?CriticalStrike(Chance|Multiplier)$/, MINION_SKILL = /MinionSpellSkillGemLevel/;
export const MINION_CRIT = "minion itemen a saját crit gyenge, mert a minionokra nem hat";
const BOTTOM_TIER = "ez a mod legalacsonyabb tierje, ezért nem ér pontot";
const NEEDS_FLAT = "jó Flat védelem nélkül a %-os védelem kevesebbet ad", LONE = "egyetlen resist, a többi suffix gyenge és nincs szabad hely másik resistnek", TWO_WASTED = "két elpazarolt suffix mellett, szabad hely nélkül a prefixek is kevesebbet érnek", POOR_SUFFIXES = "gyenge suffixek mellett a jó prefixek is kevesebbet érnek";
const RESIST = /^(Fire|Cold|Lightning|Chaos|All|Elemental)Resistances?$/, HYBRID_RES = /% to (Fire|Cold|Lightning) and Chaos Resistances/;
// the desecrate-only "Fire and Chaos Resistances" is a resist too, so it counts as a third one like the others (Hubi 2026-12-27)
const isResist = (x) => RESIST.test(x.type || "") || HYBRID_RES.test(x.text);
// Which element comes hardly matters, so a missing Fire, Cold or Lightning Resistance is one common goal (Hubi 2026-12-24); Chaos stays apart.
// A goal made of several mods has them in `types`.
const ELEMENTAL = ["FireResistance", "ColdResistance", "LightningResistance"], ANY_ELEMENT = "ElementalResistance";
// The same for "Gain % of Damage as Extra Fire / Cold / Lightning" on staves and wands (Hubi 2026-12-25), only while the user rates
// them alike; Extra Chaos stays apart.
const EXTRA = ["DamageGainedAsFire", "DamageGainedAsCold", "DamageGainedAsLightning"], ANY_EXTRA = "DamageGainedAsElemental";
const FAMILIES = [
  { any: ANY_ELEMENT, types: ELEMENTAL, re: /to (Fire|Cold|Lightning) Resistance/, plain: "Elemental Resistance", row: "to Elemental Resistance" },
  { any: ANY_EXTRA, types: EXTRA, re: /as Extra (Fire|Cold|Lightning) Damage/, plain: (t) => extraName(t), row: (t) => extraName(t), alike: true },
];
// no such mod as "Elemental Damage" exists, so the elements that can come are named (Hubi 2026-12-26)
const extraName = (types) => `as Extra ${types.map((t) => t.replace("DamageGainedAs", "")).join(" / ")} Damage`;
const inGoal = (goal, type) => (goal.types ? goal.types.includes(type) : type === goal.type);
const anyElement = (fam, base, members) => ({ ...base, type: fam.any, types: members.map((c) => c.type), members, tiers: base.tiers.map((t) => ({ ...t, text: t.text.replace(fam.re, typeof fam.plain === "function" ? fam.plain(members.map((c) => c.type)) : fam.plain) })) });
const PERCENT = { FireDamagePercentage: "fire", ColdDamagePercentage: "cold", LightningDamagePercentage: "lightning", IncreasedChaosDamage: "chaos", GlobalIncreaseFireSpellSkillGemLevelWeapon: "fire", GlobalIncreaseColdSpellSkillGemLevelWeapon: "cold", GlobalIncreaseLightningSpellSkillGemLevelWeapon: "lightning", GlobalIncreaseChaosSpellSkillGemLevelWeapon: "chaos", GlobalIncreasePhysicalSpellSkillGemLevelWeapon: "physical" };
// points of the DPS row at each level, out of an ideal of 40
const DPS_POINTS = { 4: 30, 3: 21, 2: 12, 1: 3 };
const LEECH = /^(Life|Mana)LeechLocal/;
const ELEMENTS = ["Fire", "Cold", "Lightning", "Chaos", "Physical"];
const clean = (s) => s.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\n/g, " / ");
// Which way a mod pushes the item. Projectile and Trap levels are neutral: both kinds exist.
export function sideOf(tx) {
  if (/Minion Skills/i.test(tx)) return "minion";
  if (/Spell|Cast Speed/i.test(tx)) return "spell";
  if (/Attack|Accuracy|Level of all Melee/i.test(tx)) return "attack";
  return null;
}
// types.js tierRule: `low` = share of everything from T4 down, `steep` = above 1 the points fall faster from tier to tier
const tierQ = (i, n, rule) => { const { low = 1, steep = 1 } = rule || {}; const f = i < 4 ? [1, 0.85, 0.7, 0.55][i] : Math.max(0.2, 0.55 - 0.1 * (i - 3)); return (n < 2 ? f : (f + Math.max(0.2, 1 - (0.8 * i) / (n - 1))) / 2) ** steep * (i > 2 ? low : 1); };
const GIVEN_Q = 0.85; // a mod with one tier only, from an essence or alloy
const wideQ = (roll) => 0.3 + 0.7 * roll;
// an item's own line without the roll range: "5(4.1-6) Life" -> "5 Life"
const noRange = (t) => t.replace(/(-?[\d.]+)\(-?[\d.]+--?[\d.]+\)/g, "$1");
export const r1 = (x) => Math.round(x * 10 + 1e-7) / 10;

// price groups per attempt, in Divine Orbs
export const GROUPS = [["cheap", "Olcsó", 0.5], ["mid", "Közepes", 2.5], ["dear", "Drága", Infinity], ["none", "Ár nem ismert", null]];
// dear steps (above WARN divines) make no sense on a mediocre ring: they start at this score
export const WARN = 1, DEAR_FROM = 8.2, LIGHT_FROM = 8.4; // Hubi's 8.5 and 9 on the old scale
// Omen of Catalysing Exaltation: mods with the catalyst's tag get a bigger weight. GGG gives no number; this is the formula of
// the Craft of Exile calculator (x5 at 20% quality). A catalyst gives 1% quality,
// sometimes 2%: Hubi's test on three rings needed 18, 17 and 13 for 20% (12 doubles in 48 uses), so 16 on average.
const CATALYST = { "Flesh Catalyst": "life", "Neural Catalyst": "mana", "Carapace Catalyst": "defences", "Uul-Netol's Catalyst": "physical", "Xoph's Catalyst": "fire", "Tul's Catalyst": "cold", "Esh's Catalyst": "lightning", "Chayula's Catalyst": "chaos", "Reaver Catalyst": "attack", "Sibilant Catalyst": "caster", "Skittering Catalyst": "speed", "Adaptive Catalyst": "attribute", "Necrotic Catalyst": "minion" };
const CATALYSTS_FOR_20 = 16; // shown as 16–20 (Hubi 2026-12-24): 20 is the most it can take
const boostOf = (quality) => 1 + 0.2 * Math.min(20, quality) + 0.12 * Math.max(0, quality - 20);
// below this score the ring is scored but nothing is suggested
export const CRAFT_FROM = 5;
export const EARLY_PRICE = 0.25; // below 6 points an Exalted that costs at most this share of the desecrate comes first
// ... unless it can easily become good: at least this many good mods (worth GOOD points or more, in a fair tier) and a free slot, and
// middling mods in the free slots bring it to REACH (Hubi 2026-12-26: a ring with two free suffixes)
const PROMISE = { mods: 2, good: 3.5, reach: 5.8 };
// a good mod is also in the upper half of the tiers that mod has on this item type, halves rounded up (Hubi 2026-12-26:
// "T4" means something else for a mod with 10 tiers than for one with 6)
const fairTier = (x) => !x.tier || !x.tn || x.tier <= Math.ceil(x.tn / 2);
export const BEND = 8;
const CLEAR_SIDE = 5; // points of attack / caster / minion mods from which an item clearly belongs to that build
const dearFrom = (S) => TYPES[S.cls].dearFrom ?? DEAR_FROM;
// the scale of a type as [points, score] knots with straight lines between them; `scale` in types.js, or else 8.0 at 80% of `ideal` and 10.0 at `top`
const between = (knots, v, from, to) => {
  const i = Math.max(1, knots.findIndex((k) => k[from] >= v)), [a, b] = knots.at(-1)[from] < v ? knots.slice(-2) : [knots[i - 1], knots[i]];
  return a[to] + ((v - a[from]) * (b[to] - a[to])) / (b[from] - a[from]);
};
// from which difference an item counts as better or worse; above BEND the scores lie closer together
export const margin = (score) => (score >= BEND ? 0.05 : 0.15);
export const groupOf = (cost) => (cost === null ? "none" : GROUPS.find((g) => g[2] !== null && cost <= g[2])[0]);

// str / dex / int of an armour base, from its tags
const attrsOf = (tags) => [...tags].find((t) => /^((str|dex|int)_)+armour$/.test(t))?.split("_").slice(0, -1) || [];

// `ratings`: levels per type and mod, "Mod@str" is the level on one kind of base (types.js); `touched`: the keys the user set
export const isFree = (S, r) => r.keys.some((k) => S.local["free:" + k]);
// Armour bases (Hubi 2026-12-24 16:00). A mod that works from one defence is worth less on a base that shares it with others:
// very strong on a pure base, strong with two defences, medium with three (they have about 55% and 32% of a pure one).
const ONE_DEFENCE = new Set(["ArmourAppliesToElementalDamage", "EvasionAppliesToDeflection"]), HYBRID_CAP = [4, 4, 3, 2];
const HYBRID = ["", "", "a base két védelmen osztozik, ezért ebből a védelemből kevesebb van rajta", "a base három védelmen osztozik, ezért ebből a védelemből kevés van rajta"];
// On a weak base (below 80% of the best one of its kind) a % defence mod gives as much less as there is less to raise; flat mods and Life stay.
const WEAK = 0.8, VERY_WEAK = 0.5, FLAT_DEF = /^Local(Base.*|PhysicalDamageReductionRating|EvasionRating|EnergyShield)$/, PCT_DEF = /^Local(Armour|Evasion|EnergyShield|PhysicalDamageReductionRatingPercent|Increased(Armour|Evasion|EnergyShield))/;
const PURE_PCT = /^Local(PhysicalDamageReductionRatingPercent|EvasionRatingIncreasePercent|EnergyShieldPercent|(Armour|Evasion)And(Evasion|EnergyShield|EvasionAndEnergyShield))$/;
const PROPS = [["armour", /to Armour/], ["evasion", /to Evasion/], ["energy_shield", /to maximum Energy Shield/]];
export function createAdvisor({ slim, weights, targeted, special, ratings, prices, tags = {}, touched = {}, implicits = {}, drop = {}, defence = {}, weapons = {}, blood = {}, genesis = {}, keyed = {} }) {
  // what counts as a full DPS: 3 matching T1 prefixes + T1 Attack Speed (middle rolls) on the second strongest base of the type
  const refs = new Map();
  function refOf(cls) {
    if (refs.has(cls)) return refs.get(cls);
    const name = weapons.ranks[cls].second, pool = poolFor(name);
    const t1 = (types) => types.flatMap((t) => (pool.types.get(t) ? [{ text: pool.types.get(t)[0].text }] : []));
    const r = { p: dpsOf(weapons.bases[name], t1([...DAMAGE, "LocalIncreasedAttackSpeed"])).p, e: dpsOf(weapons.bases[name], t1([...FLAT_ELE, "LocalIncreasedAttackSpeed"])).e };
    refs.set(cls, r); return r;
  }
  // the DPS of a set of mods and its points: the stronger side counts, half of the other one on top (a mixed weapon is worth less)
  function dpsValue(S, list) {
    const d = dpsOf(weapons.bases[S.it.base], list), ref = refOf(S.cls), a = d.p / ref.p, b = d.e / ref.e;
    const share = Math.min(1, Math.max(a, b) + 0.5 * Math.min(a, b)), level = levelOf(S, "dps") || 4;
    return { ...d, total: d.p + d.e, share, level, side: a >= b ? "p" : "e", mixed: Math.min(a, b) > 0.35 * Math.max(a, b), pts: DPS_POINTS[level] * Math.max(0, Math.min(1, (share - 0.15) / 0.85)) };
  }
  // cost of one attempt: every item used once; null when any of them has no price
  const costOf = (names) => names.reduce((a, n) => { const v = prices?.div[n.startsWith("Desecrate") ? n.match(/\((.+)\)/)[1].replace(/^(?!Ancient |Altered )/, "Preserved ") : n]; return a === null || !v ? null : a + v; }, 0);
  const fallback = (tx) => { for (const [re, u] of FALLBACK) if (re.test(tx)) return u; return 0.3; };
  // the level that counts: "only this item" wins over the ring default
  // how good the base's own defence is next to the best of its kind (1 = best); null where that has no meaning
  const baseShare = (S) => (TYPES[S.cls].armour ? defence[plain(S.it.base)] ?? null : null);
  // what a % defence mod is worth here: the base's defence plus the flat defence on the item, next to the best base
  const mainDefence = (S) => PROPS.find(([k]) => S.props?.[k]?.max);
  const flatOf = (re, text) => text.split(" / ").reduce((a, l) => a + (re.test(l) && /^\+/.test(l) ? +(l.match(/[\d.]+/)?.[0] || 0) : 0), 0);
  const raises = (S, list) => {
    const share = baseShare(S);
    if (share === null || share >= WEAK) return 1;
    const [prop, re] = mainDefence(S) || [], base = S.props?.[prop]?.max;
    return base ? Math.min(1, share * (1 + list.reduce((a, x) => a + flatOf(re, x.text), 0) / base)) : 1;
  };
  // A % defence mod multiplies the flat defence too: full points next to a good flat mod (about T3), 70% (a strong mod instead of a
  // very strong one) without any (Hubi 2026-12-24 17:57).
  const NO_FLAT = 0.7;
  const flatHelp = (S, list) => {
    const re = mainDefence(S)?.[1], best = re && Math.max(0, ...[...S.pool.types.values()].filter((l) => FLAT_DEF.test(l[0].k)).map((l) => flatOf(re, noRange(l[0].text).replace(/\((\d+)-(\d+)\)/g, (_, a, b) => (+a + +b) / 2))));
    return best ? NO_FLAT + (1 - NO_FLAT) * Math.min(1, list.reduce((a, x) => a + flatOf(re, x.text), 0) / (0.65 * best)) : 1;
  };
  const levelOf = (S, key) => {
    if (S.local[key] !== undefined) return S.local[key];
    const own = ratings[S.cls][key] ?? (TYPES[S.cls].armour ? ratings.Defence?.[key] : undefined);
    const l = ratings[S.cls], by = S.attrs.filter((a) => l[`${key}@${a}`] !== undefined), mine = touched[S.cls];
    // on a body armour with hardly any defence Spirit is what makes it worth wearing (Hubi)
    const least = key === "BaseSpirit" && S.cls === "Body Armour" && !mine?.has(key) && !ATTRS.some((a) => mine?.has(`${key}@${a}`)) && (baseShare(S) ?? 1) < VERY_WEAK ? 3 : 0;
    // a hybrid base takes the better value of its bases
    return by.length || least ? Math.max(least, ...S.attrs.map((a) => l[`${key}@${a}`] ?? own)) : own;
  };
  // only the item types that have a direction take sides
  const sideIn = (S, tx) => { const d = sideOf(tx); return TYPES[S.cls].directions.includes(d) ? d : null; };
  // base points (0..10) of a mod; `est` = nobody rated it (no level, or -1): on the item it is worth 0 until the user does, for possible results of a craft step the hand-written rule is used
  const rate = (S, key, tx) => { const l = levelOf(S, key); return l === 0 ? { p: 0, level: 0, est: false, here: key in S.local } : l > 0 ? { p: POINTS[l], level: l, est: false, here: key in S.local } : { p: 10 * fallback(tx), level: 0, est: true }; };
  // A desecrate-only "Fire and Chaos Resistances" is worth as much as a T2 Fire Resistance, whatever its roll (Hubi 2026-12-27)
  function hybridRate(S, x) {
    const type = x.text.match(HYBRID_RES)?.[1] + "Resistance", l = S.full.types.get(type);
    if (!l) return null;
    const h = rate(S, type, l[0].text);
    return { ...h, p: h.p * tierQ(1, l.length, TYPES[S.cls].tierRule) };
  }
  // the base's own mod, rated by base ("b:" keys): the same text can be rated differently on another base
  const plain = (base) => base.replace(/^Rune(forged|mastered) /, "");
  const baseMod = (S, lines) => { const k = lines.map(normLine).join(" / "); return implicits[S.cls]?.find((b) => b.names.includes(plain(S.it.base)) && normLine(b.text) === k); };
  const mods = slim.mods, bases = slim.bases;
  const byName = new Map(), byText = new Map(), pools = new Map();
  const push = (map, k, v) => (map.get(k) || map.set(k, []).get(k)).push(v);
  for (const [id, m] of Object.entries(mods)) {
    m.id = id; m.text = clean(m.tx); m.norm = m.tx.split("\n").map(normLine).sort().join("|");
    m.aug = m.sw.find(([t, w]) => w > 0 && AUG_TAGS.has(t))?.[0] || null; m.k = (m.aug ? "aug:" : "") + m.t;
    push(byName, m.g + m.n, m); push(byText, m.g + m.norm, m);
  }
  const spawnable = (m, tags) => { for (const [tag, w] of m.sw) if (tags.has(tag)) return w > 0; return false; };
  // `extra`: tags added by the runes in the sockets
  function poolFor(base, extra = []) {
    const id = [base, ...extra].join("|");
    if (pools.has(id)) return pools.get(id);
    const tags = new Set([...extra, ...bases[base].t]), types = new Map();
    for (const m of Object.values(mods)) if (m.d === "item" && (m.g === "p" || m.g === "s") && spawnable(m, tags)) push(types, m.k, m);
    for (const l of types.values()) l.sort((a, b) => b.lv - a.lv);
    pools.set(id, { types, tags }); return pools.get(id);
  }
  // the kinds of base (str, dex, int) of a type where the mod can come: pure bases, or hybrids where the type has no pure one.
  // A mod that never rolls by itself (essence, alloy, rune) can be put on any of them.
  const kinds = new Map();
  function kindsOf(cls, key) {
    if (TYPES[cls].kinds) return TYPES[cls].kinds;
    if (!kinds.has(cls)) {
      const all = Object.entries(bases).filter(([, b]) => b.c === cls).map(([n, b]) => [n, attrsOf(b.t)]);
      kinds.set(cls, ATTRS.map((a) => [a, (all.find(([, l]) => l.length === 1 && l[0] === a) || all.find(([, l]) => l.includes(a)))?.[0]]).filter(([, n]) => n));
    }
    const own = kinds.get(cls), can = own.filter(([, n]) => poolFor(n).types.has(key));
    return (can.length ? can : own).map(([a]) => a);
  }
  function match(pm, pool, cls) {
    const norm = pm.lines.map(normLine).sort().join("|");
    let c = (byName.get(pm.gen + pm.name) || []).filter((m) => m.norm === norm);
    if (!c.length) c = byText.get(pm.gen + norm) || [];
    return c.find((m) => pool.types.get(m.k)?.includes(m)) || c.find((m) => targeted.some((e) => e.id === m.id && e.cls.includes(cls))) || c[0] || null; // else the one an essence or alloy gives on this type
  }
  function load(text) {
    const it = parseItem(text, bases);
    // same order and wording as the released program (ui/i18n.js), without jewels; slim.bases holds only the scored types
    if (!it.rarity || !it.itemClass) return { error: (L.en ? "This is not an item. In the game, put the mouse over the item and press the hotkey." : "Ez nem item. Vidd az egeret egy itemre, és nyomd meg a hotkeyt.") };
    if (it.unidentified) return { error: (L.en ? "This item is not identified yet. It cannot be scored until you identify it." : "Ez az item még nincs beazonosítva. Amíg nem azonosítod be, a program nem tudja pontozni.") };
    const jewel = /Jewel/i.test(it.itemClass);
    // waystones are scored by their header lines only (map.js)
    if (/Waystone/i.test(it.itemClass)) {
      const map = parseMap(text);
      if (it.rarity !== "Rare" || map.tier < 15) return { error: (L.en ? "Only rare Tier 15 and Tier 16 waystones are scored." : "Mapok közül csak a rare T15 és T16 Waystone kap pontot.") };
      return { it, cls: "Waystone", map, mods: [], all: [1], specials: [], found: [], local: {}, choice: "auto", mode: "mod" };
    }
    const tablet = /Tablet/i.test(it.itemClass) || it.baseClass === "Tablet";
    if (tablet && (!["Rare", "Magic"].includes(it.rarity) || !TYPES[it.baseClass])) return { error: (L.en ? "Only rare and magic tablets are scored. Normal and unique tablets are not." : "Tabletek közül csak a rare és a magic kap pontot. Normal és unique tabletet nem pontoz.") };
    if (jewel && (/Time-Lost/.test(text) || it.rarity !== "Rare" || !TYPES[it.baseClass])) return { error: (L.en ? "Only rare Sapphire, Ruby, Emerald and Diamond jewels are scored. Magic, unique and Time-Lost jewels are not." : "Jewelek közül csak a rare Sapphire, Ruby, Emerald és Diamond kap pontot. Magic, unique és Time-Lost jewelt nem pontoz.") };
    if ((it.rarity !== "Rare" && !tablet) || !TYPES[it.baseClass]) return { error: (L.en ? "Only endgame rare equipment (item level 65 or higher) is scored." : "Ez a program csak endgame (65-ös vagy magasabb item levelű) rare felszerelésen működik.") };
    if (!jewel && !tablet && it.ilvl && it.ilvl < 65) return { error: (L.en ? `This item is outside the limits: its item level is ${it.ilvl}. Only items of item level 65 or higher are scored.` : `Ez az item kívül esik a program határán: az item levelje ${it.ilvl}. A program endgame felszerelésre készült, és csak 65-ös vagy magasabb item levelű itemeket pontoz.`) };
    if (TYPES[it.baseClass].attack && !weapons.bases[it.base]) return { error: (L.en ? "The damage of this base is unknown, so it cannot be scored." : "Ennek a base-nek nem ismerem a sebzését, ezért nem tudom pontozni.") };
    const cls = it.baseClass, augments = TYPES[cls].augments || [];
    // every mod the item could have got, also with a rune that is no longer there
    const pool = poolFor(it.base, augments.map(([t]) => t));
    const augIn = augments.map(([t]) => t).filter((t) => new RegExp(`Can roll ${t} modifiers`, "i").test(text));
    let slots = tablet && it.rarity === "Magic" ? [1, 1] : TYPES[cls].jewel || tablet ? [2, 2] : [3, 3];
    if (it.slotDelta) slots = [slots[0] + it.slotDelta[0], slots[1] + it.slotDelta[1]];
    const spec = special[TYPES[cls].jewel ? "Jewel" : cls] || [];
    const list = [], specials = [];
    for (const pm of it.mods) {
      const m = match(pm, pool, cls), k = pm.lines.map(normLine).sort().join("|");
      const same = spec.filter(([g, , tx]) => g === pm.gen && tx.split("\n").map(normLine).sort().join("|") === k);
      const sp = same.length > 0 && !(m && pool.types.get(m.k)?.includes(m));
      const l = m && pool.types.get(m.k);
      const first = l ? Math.max(0, l.findIndex((x) => x.lv <= it.ilvl)) : 0;
      const i = l && pm.tier ? pm.tier - 1 : null;
      const x = { key: m?.k || "x:" + k, lv: (m && m.n !== pm.name && pm.tier && pool.types.get(m.k)?.[pm.tier - 1]?.lv) || m?.lv, gen: pm.gen, desecrated: pm.desecrated, crafted: pm.crafted, text: pm.lines.join(" / "), shown: pm.lines.join(" "), m, type: m?.k || "x:" + k, gr: m?.gr || [], tier: pm.tier, tn: l?.length, fractured: pm.fractured,
        q: m?.t === "LocalMaximumQuality" ? 1 : i === null ? (m && !l ? GIVEN_Q : 0.7) : tierQ(Math.max(0, i - first), Math.max(1, l.length - first), TYPES[cls].tierRule) };
      if (m?.aug && l?.length === 1) x.q = wideQ(pm.roll); // one tier with a very wide roll
      // most jewel mods have one tier, so the roll decides
      if (TYPES[cls].jewel) Object.assign(x, { roll: pm.roll, q: 0.8 + 0.2 * pm.roll, tier: null, tn: undefined });
      // a tablet mod has one tier: its number and roll decide
      if (tablet) Object.assign(x, { val: valueOf(x.shown), roll: pm.roll, q: 0.8 + 0.2 * pm.roll, tier: null, tn: undefined });
      if (sp) {
        // its place among the tiers of the same special mod, read from the roll range
        const nums = (t) => (t.match(/-?[\d.]+(?=[-)])|-?[\d.]+/g) || []).map(Number), range = (t) => (t.match(/\(-?[\d.]+--?[\d.]+\)/g) || []).join();
        const size = (t) => nums(t).reduce((a, v) => a + Math.abs(v), 0), tiers = [...new Set(same.map((m) => m[2]))].sort((a, b) => size(b) - size(a));
        const at = tiers.findIndex((t) => range(t) === range(x.shown));
        Object.assign(x, { special: true, m: null, key: "x:" + k, type: "x:" + k, gr: [], lv: undefined, q: tiers.length < 2 ? 1 : at < 0 ? 0.7 : tierQ(at, tiers.length, TYPES[cls].tierRule), tn: tiers.length });
        specials.push(x);
      }
      list.push(x);
    }
    // more sockets than normal = exceptional; a corrupted item may have got it from the corruption
    const extra = TYPES[cls].sockets && !it.corrupted ? Math.max(0, it.sockets - TYPES[cls].sockets) : 0;
    // weights nobody has published for any mod of the type (tower / crest shield, targe): the steps are listed, without chances
    // bases with all three attributes: poe2db has no list for them, so each mod gets its weight from the class's other bases
    // (the lower one where those differ: a mod tied to one attribute has half the weight on a two-attribute base); shown as an estimate
    const published = weights[`${cls}|-`] || weights[`${cls}|${attrsOf(pool.tags).join("_")}_armour`], kin = published ? [] : Object.keys(weights).filter((k) => k.startsWith(cls + "|"));
    const own = published || kin.reduce((o, k) => { for (const [id, w] of Object.entries(weights[k])) if (!(o[id] <= w)) o[id] = w; return o; }, {}), noWeights = !Object.values(own).some((w) => w > 1);
    const S = { maxCrafted: 1 + +(text.match(/^Can have (\d+) additional Crafted Modifiers?/m)?.[1] || 0), noWeights, kinWeights: kin.length > 0, it, runes: new Set(text.split("\n").filter((l) => /\(rune\)\s*$/.test(l))).size, extra, source: drop.restricted?.[plain(it.base)] || null, retired: !![...(drop.disabled || []), ...(drop.disabledOffhand || []), ...(drop.disabledWeapon || [])].includes(plain(it.base)), props: bases[it.base].p, pool: poolFor(it.base, augIn), full: pool, augIn, augments, cls, base: slots, all: list, found: specials, veiled: it.unrevealed,
      attrs: attrsOf(pool.tags), weights: { ...(noWeights ? Object.fromEntries(Object.keys(own).map((id) => [id, AUG_WEIGHT])) : own), ...Object.fromEntries([...pool.types.values()].flat().filter((m) => m.aug).map((m) => [m.id, AUG_WEIGHT])) },
      desecrated: it.mods.some((m) => m.desecrated) || it.unrevealed.p + it.unrevealed.s > 0, local: {}, choice: "auto", mode: "mod" };
    arrange(S); return S;
  }
  // Special mods (Genesis tree, Bloodmark ...) count only once the user has rated them. Until then they take a slot and are left out.
  function arrange(S) {
    S.specials = S.found.filter((x) => levelOf(S, x.key) === undefined);
    S.mods = S.all.filter((x) => !S.specials.includes(x));
    S.slots = ["p", "s"].map((g, i) => S.base[i] - S.specials.filter((x) => x.gen === g).length);
    // a random removal could take an unrated one: nobody can say then what would be lost, so nothing is suggested
    S.unsure = S.specials.some((x) => !x.fractured);
    // scored for minions or for the Squire: the kind the item is better for, unless the user picks one
    const kinds = TYPES[S.cls].kinds;
    if (kinds) {
      const as = (k) => { S.kind = k; S.attrs = [k]; return S; };
      S.autoKind = kinds.map((k) => [k, evaluate(as(k), S.mods, null).score]).reduce((a, o) => (o[1] > a[1] ? o : a))[0];
      as(kinds.includes(S.choice) ? S.choice : S.autoKind);
    }
  }


  // the keys of Life and the three elemental resists when they are enough together, or null
  function resistTrio(S, rows, { total, lifeTier }) {
    const res = ["FireResistance", "ColdResistance", "LightningResistance"].map((t) => rows.find((r) => r.x.type === t));
    const life = rows.find((r) => r.x.type === "IncreasedLife" && r.x.tier && r.x.tier <= lifeTier && r.level >= 2);
    if (!life || res.some((r) => !r)) return null;
    const texts = [...rows.map((r) => r.x.text), ...S.it.implicits.flatMap((im) => im.lines)];
    return texts.reduce((a, t) => a + eleResist(t), 0) >= total ? [life, ...res].map((r) => r.x.key) : null;
  }
  // The base's own (implicit) mod: half of an explicit one, it takes no slot.
  function implicitRows(S) {
    const out = [];
    // attack weapons: its own mod is one row; in scoring B the base also counts by its damage (in A the DPS row has it)
    if (TYPES[S.cls].attack) {
      const name = plain(S.it.base), text = S.it.implicits.map((im) => noRange(im.lines.join(" / "))).filter(Boolean).join(" · ");
      const key = "d:" + name, rank = S.mode === "mod" ? weapons.bases[S.it.base].level : 0, level = levelOf(S, key) ?? rank;
      return [{ x: { text: S.it.base }, about: [text, S.mode === "mod" ? (L.en ? "the base's level" : "a base szintje") : (L.en ? "its damage counts in the DPS row" : "a sebzése a DPS sorban számít")].filter(Boolean).join(" · "), keys: [key], p: (POINTS[level] || 0) * 0.5, level, base: true, here: key in S.local, implicit: true }];
    }
    // an armour base is one row with one fixed level (Hubi): its own mod and its defence never change, so they are not scored apart
    if (TYPES[S.cls].armour) {
      const name = plain(S.it.base), l = implicits[S.cls] || [];
      const own = l.find((b) => b.names.includes(name)) || S.it.implicits.map((im) => baseMod(S, im.lines)).find(Boolean) || { key: "d:" + name, level: 0 };
      const level = levelOf(S, own.key) ?? own.level, share = defence[name];
      const about = [...S.it.implicits.map((im) => im.lines.join(" / ").replace(/\(-?[\d.]+--?[\d.]+\)/g, "")), ...(share === undefined ? [] : [(L.en ? `base defence is ${Math.round(share * 100)}% of the best` : `alapvédelme a legjobb ${Math.round(share * 100)}%-a`)])].join(" · ");
      return [{ x: { text: S.it.base }, about, keys: [own.key], p: (POINTS[level] || 0) * 0.5, level, base: true, here: own.key in S.local, implicit: true }];
    }
    // a jewel base with other slot counts, a granted skill or notables: one level for the whole base
    const odd = implicits[S.cls]?.find((b) => b.about && b.names.includes(plain(S.it.base)));
    if (odd) { const level = levelOf(S, odd.key) ?? odd.level; out.push({ x: { text: S.it.base }, about: odd.about, keys: [odd.key], p: (POINTS[level] || 0) * 0.5, level, base: true, here: odd.key in S.local, implicit: true }); return out; }
    for (const im of S.it.implicits) {
      const text = im.lines.join(" / ").replace(/(-?[\d.]+)\(-?[\d.]+--?[\d.]+\)/g, "$1");
      if (!text) continue;
      // a belt's charm slots are always there, only the number matters (Hubi 2026-12-25): 1 weak, 2 medium
      const charm = text.match(/^Has (\d+) Charm Slots?$/);
      if (charm) { const key = `b:Charm Slots ${charm[1]}`, level = levelOf(S, key) ?? (+charm[1] >= 2 ? 2 : 1); out.push({ x: { text }, keys: [key], p: (POINTS[level] || 0) * 0.5, level, base: true, here: key in S.local, implicit: true }); continue; }
      const hit = TYPES[S.cls].implicit.find(([re]) => re.test(text)), own = baseMod(S, im.lines);
      if (own) {
        const level = levelOf(S, own.key) ?? own.level;
        out.push({ x: { text, type: hit?.[1][0] }, keys: [own.key], p: (POINTS[level] || 0) * (0.6 + 0.4 * (im.roll ?? 0.5)) * 0.5, level, base: true, here: own.key in S.local, implicit: true, rarity: /Rarity/i.test(text) });
        continue;
      }
      const keys = hit ? hit[1] : ["x:" + normLine(text)];
      const q = 0.6 + 0.4 * (im.roll ?? 0.5);
      const r = keys.map((k) => { const l = levelOf(S, k); return l > 0 ? rate(S, k, text) : { p: 0, level: 0, none: !(l >= 0) }; });
      const best = r.reduce((a, o) => (o.p > a.p ? o : a));
      out.push({ x: { text }, keys, p: best.p * q * 0.5 * (r.length > 1 ? 1.3 : 1), level: best.level, none: best.none, here: keys.some((k) => k in S.local), implicit: true, rarity: /Rarity/i.test(text) });
    }
    return out;
  }
  // Attack, caster or minion, read from what is on the item. null = no clear direction.
  function sideSums(S) {
    const sum = Object.fromEntries(TYPES[S.cls].directions.map((d) => [d, 0]));
    for (const x of S.mods) { const d = sideIn(S, x.text); if (d) sum[d] += rate(S, x.key, x.text).p * x.q; }
    for (const r of implicitRows(S)) { const d = sideIn(S, r.x.text); if (d) sum[d] += r.p; }
    return sum;
  }
  function themeOf(S) {
    const best = Object.entries(sideSums(S)).reduce((a, o) => (o[1] > a[1] ? o : a), [null, 0]);
    return best[1] < 2 ? null : best[0];
  }
  // The build kinds the item can be scored for. Next to a real key mod the others need at least half as much on the item:
  // a weak mod (T6 Accuracy next to + Spell Skills) must not decide what the item is scored for (Hubi 2026-12-24 17:35).
  function choicesOf(S) {
    const sum = sideSums(S), best = Math.max(0, ...Object.values(sum));
    return TYPES[S.cls].directions.filter((d) => best < CLEAR_SIDE || sum[d] >= best / 2);
  }
  // one of the type's directions | null (general) used for the score
  const direction = (S) => (!TYPES[S.cls].directions.length ? null : S.choice === "auto" ? themeOf(S) : S.choice === "general" || S.choice === "own" ? null : S.choice);

  // the item level a buyer needs: the highest tier of any mod this item can have (all mods, whatever their rating: Hubi)
  const needLevel = (S) => {
    const lv = [...S.pool.types.values()].flat().map((m) => m.lv).filter((v) => v <= S.it.ilvl);
    return lv.length ? Math.max(...lv) : S.it.ilvl;
  };
  // Score of any set of mods on this ring. The visible (rounded) numbers add up to the total.
  function evaluate(S, list, dir = direction(S), veiled = S.veiled) {
    if (TYPES[S.cls].jewel) return jewelEvaluate(S, list, veiled);
    if (TYPES[S.cls].tablet) return tabletEvaluate(S, list, veiled);
    const byDps = TYPES[S.cls].attack && S.mode !== "mod", dps = byDps ? dpsValue(S, list) : null;
    const rows = list.map((x) => {
      // scoring A: the mods that make the DPS get no points of their own, only the DPS row does
      if (byDps && changesDps(x)) {
        const less = dpsValue(S, list.filter((y) => y !== x));
        return { x, keys: [x.key], p: 0, pts: 0, level: dps.pts - less.pts >= 5 ? 3 : 1, est: false, here: false, why: [], adds: Math.round(dps.total - less.total), worth: r1(dps.pts - less.pts) };
      }
      const own = S.all.includes(x), hy = x.unrated ? null : hybridRate(S, x), r = x.unrated ? { p: 0, level: 0, est: false, here: false } : hy || rate(S, x.key, x.text), unknown = r.est && own, p = unknown ? 0 : r.p * (hy ? 1 : x.q);
      return { x, keys: [x.key], p, pts: p, level: r.level, est: r.est, unknown, here: r.here, why: [], rarity: RARITY.test(x.text) };
    });
    const implicit = implicitRows(S).map((r) => ({ ...r, pts: r.p, why: [] })), all = [...rows, ...implicit];
    // the user may say that a clashing mod is fine on this one item ("free:" + key in S.local): it keeps its full points
    const lower = (r, f, why) => { if (why === "ütközik" && isFree(S, r)) { r.freed = true; return; } r.pts *= f; r.why.push(why); };
    if (dir) for (const r of all) { const d = sideIn(S, r.x.text); if (d && d !== dir) lower(r, Math.min(0.35, POINTS[1] / (POINTS[r.level] || 1)), "ütközik"); } // a key mod of another build counts as a weak one
    // on a minion item the wearer's own crit is a weak mod (Hubi); a level set for this one item wins
    if (dir ? dir === "minion" : list.some((x) => MINION_SKILL.test(x.type || ""))) for (const r of rows) if (OWN_CRIT.test(r.x.type || "") && !r.here && r.level > 1) { lower(r, POINTS[1] / POINTS[r.level], MINION_CRIT); r.level = 1; }
    if (TYPES[S.cls].armour) {
      const cap = HYBRID_CAP[S.attrs.length] || 4, up = raises(S, list), byFlat = flatHelp(S, list);
      for (const r of rows) {
        const t = r.x.type || "";
        if (r.here) continue; // a level set for this one item wins
        if (ONE_DEFENCE.has(t) && r.level > cap) { lower(r, POINTS[cap] / POINTS[r.level], HYBRID[S.attrs.length]); r.level = cap; }
        if (ONE_DEFENCE.has(t) && up < 1) lower(r, up, "gyenge a base, kevés a védelem rajta");
        // a mod that also gives something else (Life, Mana, flat defence) only loses on its % half
        if (PURE_PCT.test(t) && byFlat < up) { lower(r, byFlat, NEEDS_FLAT); continue; }
        if (up < 1 && PCT_DEF.test(t) && !FLAT_DEF.test(t)) lower(r, PURE_PCT.test(t) ? up : (1 + up) / 2, "gyenge a base, a %-os védelem keveset ad rajta");
      }
    }
    // body armour: the lowest tier of a mod is worth no more than nothing in its place (Hubi 2026-12-25)
    if (TYPES[S.cls].bottomZero) for (const r of rows) if (!r.here && r.pts && r.x.tier && r.x.tn >= 3 && r.x.tier >= r.x.tn) lower(r, 0, BOTTOM_TIER);
    const el = {};
    for (const r of all) { const e = PERCENT[r.x.type || r.keys[0]]; if (e) (el[e] ||= []).push(r); }
    const els = Object.values(el).sort((a, b) => b.reduce((s, r) => s + r.p, 0) - a.reduce((s, r) => s + r.p, 0));
    for (const g of els.slice(1)) for (const r of g) lower(r, 0.35, "ütközik");
    // amulet: % Armour and % Energy Shield together suit few builds (2026-12-23 data: of 209 amulets with % Armour 28 have both, Hubi judged 13 of them intended; the other pairs are normal)
    const both = ["GlobalPhysicalDamageReductionRatingPercent", "GlobalEnergyShieldPercent"].map((t) => rows.find((r) => r.x.type === t));
    if (both[0] && both[1]) { const weak = both[0].pts < both[1].pts ? both[0] : both[1]; if (!both.some((r) => r.here)) lower(weak, 0.35, ARMOUR_ES); }
    // weapons: which side the damage is on; the other side's mods are worth less
    let side = dps?.side || null;
    if (TYPES[S.cls].attack) {
      const of = (l) => rows.filter((r) => l.includes(r.x.type)).reduce((a, r) => a + r.p, 0);
      if (!byDps) {
        const p = of(DAMAGE), e = of(FLAT_ELE);
        side = p >= e ? "p" : "e";
        // flat elemental and physical mods do not clash on any attack weapon: both raise the DPS (Hubi 2026-12-25 12:47)
      }
      // crossbow: % Elemental Damage is strong next to two Flat elemental mods (28 of the 51 that have it), next to physical mods only medium (Hubi 2026-12-25 12:27),
      // but strong again next to % Physical + a Flat elemental mod (Hubi 14:43: "% phys + flat fire"; Flat Cold / Lightning become Fire with the rune)
      if (TYPES[S.cls].mixed && rows.some((r) => DAMAGE.includes(r.x.type)) && rows.some((r) => FLAT_ELE.includes(r.x.type)) && rows.filter((r) => FLAT_ELE.includes(r.x.type)).length < 2 && !rows.some((r) => r.x.type === "LocalPhysicalDamagePercent")) for (const r of rows) if (r.x.type === "IncreasedWeaponElementalDamagePercent" && !r.here && r.level > 2) { lower(r, POINTS[2] / POINTS[r.level], ONE_FLAT); r.level = 2; }
      // crossbow without a physical mod and without a free prefix for one: nobody plays it, its elemental mods are worth less (Hubi 14:51: Próba 7 about 7.9; the 0.85 is fitted to that)
      if (TYPES[S.cls].mixed && !rows.some((r) => DAMAGE.includes(r.x.type)) && (lockedBy(S) || rows.filter((r) => r.x.gen === "p").length + veiled.p >= S.slots[0])) for (const r of rows) if ((FLAT_ELE.includes(r.x.type) || r.x.type === "IncreasedWeaponElementalDamagePercent") && !r.here && r.level > 1) lower(r, NO_PHYS_KEEP, NO_PHYS);
      for (const r of rows) if (side === "p" && !(TYPES[S.cls].mixed && rows.some((o) => FLAT_ELE.includes(o.x.type))) ? r.x.type === "IncreasedWeaponElementalDamagePercent" : side === "e" && LEECH.test(r.x.type || "")) lower(r, 0.35, "ütközik");
    }
    // Maximum Quality (Hubi): strong only when one catalyst boosts at least two real mods of the item; a level set for this one item wins
    const quality = rows.find((r) => r.x.type === "LocalMaximumQuality");
    if (quality && !quality.here && quality.level > 1 && !Object.values(CATALYST).some((tag) => rows.filter((r) => r.level >= 2 && !r.why.length && tags[r.x.type]?.includes(tag)).length >= 2)) { lower(quality, POINTS[1] / POINTS[quality.level], NO_CATALYST); quality.level = 1; }
    // `worth` = what a mod counts for when its level matters (colours, ideas, trade search)
    for (const r of rows) r.worth ??= r.pts;
    // what the item scores without it decides: up to 5 it counts as a weak mod, from 7 it gets everything (Claude's numbers)
    for (const r of rows) if (r.x.type === AUG_EFFECT && !r.here && r.level > 1) {
      const f = Math.max(0.1, Math.min(1, (evaluate(S, list.filter((x) => x !== r.x), dir, veiled).score - 5) / 2));
      if (f < 1) { lower(r, f, WEAK_REST); r.worth = r.pts; }
    }
    const others = rows.filter((r) => !r.rarity && !r.unknown);
    const good = others.reduce((a, r) => a + r.worth, 0) / Math.max(1, others.length);
    const [low, high] = TYPES[S.cls].rarityGate || [2, 4], gate = Math.max(0, Math.min(1, (good - low) / (high - low))); // rarity never lifts a bad ring
    // armour (Hubi 2026-12-26): Rarity lifts a very good item a lot, a middling one a little, a bad one not at all.
    // It keeps the smallest of: the rarityGate share, what the two best other suffixes allow (a third resist counts half,
    // an empty slot as a middling mod, an unknown mod is left out), and what the item's score without Rarity allows.
    if (RARITY_ARMOUR.has(S.cls) && rows.some((r) => r.rarity)) {
      const sfx = rows.filter((r) => r.x.gen === "s" && !r.rarity && !r.unknown), res = sfx.filter((r) => isResist(r.x)).sort((a, b) => b.worth - a.worth);
      const v = sfx.map((r) => (res.indexOf(r) >= 2 ? r.worth / 2 : r.worth)).sort((a, b) => b - a).slice(0, 2);
      const want = Math.max(0, 2 - rows.filter((r) => r.x.gen === "s" && !r.rarity && r.unknown).length);
      while (v.length < want) v.push(lockedBy(S) ? 0 : 3);
      const part = (n, from, over) => Math.max(0, Math.min(1, (n - from) / over));
      const side = v.length ? part(0.75 * v[0] + 0.25 * (v[1] ?? v[0]), 2.3, 4.7) : 1; // the best one counts most (Hubi 2026-12-26)
      const whole = part(evaluate(S, list.filter((x) => !RARITY.test(x.text) && !rows.some((r) => r.x === x && r.unknown)), dir, veiled).score, 3.9, 2.2);
      let g = Math.min(gate, side, whole);
      // only a pure Energy Shield helmet on a good base is bought for its defence too: there the Rarity keeps its value next to two
      // defence prefixes. Armour / Evasion and hybrid helmets follow the rule of the other armour pieces (Hubi's trade checks 2026-12-26)
      if (S.cls === "Helmet" && S.attrs.length === 1 && S.attrs[0] === "int" && implicitRows(S).some((r) => r.base && r.level >= 3)) {
        const def = rows.filter((r) => r.x.gen === "p" && LOCAL_DEFENCE.test(r.x.type || "")).map((r) => r.worth).sort((a, b) => b - a);
        g = Math.max(g, part(def[1] ?? 0, 1.5, 1.5));
      }
      if (g < 1) for (const r of all) if (r.rarity && !r.here) lower(r, g, whole < Math.min(side, gate) ? RARITY_ITEM : side < gate ? RARITY_SUFFIX : RARITY_MODS);
    } else if (gate < 1) for (const r of all) if (r.rarity) lower(r, gate, RARITY_MODS);
    // ring: good Life and three elemental resists that add up (with the base) belong together: no halving, points on top (Hubi 2026-12-27)
    const trioRes = TYPES[S.cls].resistTrio && resistTrio(S, rows, TYPES[S.cls].resistTrio);
    if (TYPES[S.cls].thirdResist && !trioRes) rows.filter((r) => isResist(r.x)).sort((a, b) => b.pts - a.pts).slice(2).forEach((r) => lower(r, 0.5, THIRD));
    const used = { p: veiled.p, s: veiled.s };
    for (const x of list) used[x.gen]++;
    const open = { p: Math.max(0, S.slots[0] - used.p), s: Math.max(0, S.slots[1] - used.s) };
    // armour: one lone resist next to a wasted suffix, with no free slot for a second one, is worth half (Hubi 2026-12-24 17:57)
    if (TYPES[S.cls].armour && (lockedBy(S) || !open.s) && !veiled.s) {
      const suffixes = rows.filter((r) => r.x.gen === "s"), resist = suffixes.filter((r) => isResist(r.x));
      if (resist.length === 1 && !resist[0].here && suffixes.some((r) => r !== resist[0] && r.pts < 2 && !r.unknown && !(r.rarity && r.worth >= 2))) lower(resist[0], 0.5, LONE);
    }
    // body armour: good prefixes alone sell for little when the suffixes are poor (Hubi 2026-12-27, Brood Sanctuary: 5 with a free suffix, about 4 without)
    if (TYPES[S.cls].wastedSuffixes && !veiled.s) {
      const sfx = rows.filter((r) => r.x.gen === "s"), waste = sfx.filter((r) => r.pts < 2 && !r.unknown && !r.here).length, full = lockedBy(S) || !open.s;
      const [some, most] = TYPES[S.cls].wastedSuffixes, f = waste >= 2 && full ? most : waste && sfx.length - waste < 2 ? some : 1;
      if (f < 1) for (const r of rows) if (r.x.gen === "p" && !r.here && !r.unknown) lower(r, f, f === most ? TWO_WASTED : POOR_SUFFIXES);
    }
    // attack weapons are sold by their damage, which comes from the prefixes: suffixes are worth their full points only next to good ones;
    // a free prefix counts as a middling one, it can still become good (Hubi 2026-12-25 13:29)
    if (TYPES[S.cls].attack && !byDps) {
      const dmg = rows.filter((r) => r.x.gen === "p").reduce((a, r) => a + r.pts, 0) + CARRY.free * (veiled.p + (lockedBy(S) ? 0 : open.p)), f = Math.max(CARRY.least, Math.min(1, dmg / CARRY.full));
      if (f < 0.95) for (const r of rows) if (r.x.gen === "s" && r.level > 1 && !r.here && r.x.type !== AUG_EFFECT) lower(r, f, WEAK_DMG);
    }
    const openV = lockedBy(S) ? 0 : r1(2 * Math.min(1, good / 5)), veiledV = 2.5; // nothing can be crafted into a free slot of a corrupted item
    for (const r of all) r.pts = r1(r.pts);
    for (const r of rows) if (r.adds === undefined) r.worth = r.pts;
    if (dps) dps.v = r1(dps.pts);
    const socketV = r1(SOCKET * S.extra * Math.min(1, good / 5)); // like an open slot: worth little on a bad item
    // two key mods that belong together, both in a good tier and none of them clashing
    const pair = { v: 0 }, strong = (r) => r.x.q >= 0.7 && r.level >= 3 && !r.why.length;
    for (const p of byDps ? [] : typeOf(S).pairs || []) {
      // Squire sceptre: the more of its good mods stand together, the more they are worth, by their tiers together (listings at 15 and 65 divine, Hubi 2026-12-25 12:59)
      if (p.many) {
        const hit = rows.filter((r) => p.many.includes(r.x.type) && r.level >= 2 && !r.why.length), sum = hit.reduce((a, r) => a + r.x.q, 0);
        // the price is made by the key mod: with the same Attack Speed, 73-87% Allies Damage (T3-T4) asks 2 chaos to 2 divine, from 99% (T2) 15 divine and up (Hubi 13:11)
        const v = hit.length >= p.least && hit.some((r) => r.x.type === p.key && r.x.tier <= 2) ? r1(Math.max(0, Math.min(p.max, (sum - p.from) * p.per))) : 0;
        if (v) Object.assign(pair, { v, keys: hit.map((r) => r.x.key) });
        continue;
      }
      if (p.any) {
        const hit = rows.filter((r) => p.any.includes(r.x.type) && r.x.q >= 0.7 && !r.why.length);
        // all three physical prefixes at T4 or better are worth a little more even when the tiers are not good (Hubi 2026-12-25)
        const trio = p.trio && p.when === side ? rows.filter((r) => p.any.includes(r.x.type) && r.x.tier && r.x.tier <= 4 && !r.why.length) : [], more = trio.length > 2 && hit.length < 3 ? p.trio : 0;
        if (more && hit.length < 2) Object.assign(pair, { v: more, keys: trio.map((r) => r.x.key) });
        if ((p.needs ? hit.some((r) => p.needs.includes(r.x.type)) && (!p.also || hit.some((r) => p.also.includes(r.x.type))) : p.when === side) && hit.length >= 2) {
          // + Melee / Projectile Skills in a good tier lift a good physical weapon further (Hubi 2026-12-25: +5 Melee, 375 divine)
          const up = p.skill && rows.find((r) => p.skillOf.includes(r.x.type) && r.x.q >= 0.7 && r.level >= 3 && r.why.every((w) => w === WEAK_DMG));
          Object.assign(pair, { v: r1((hit.length > 2 ? p.all : p.pts) + more + (up ? p.skill * up.x.q : 0)), keys: (more ? trio : hit).map((r) => r.x.key), skill: up ? up.x.key : null });
        }
        continue;
      }
      // sceptre: two core mods in a good tier, a third one on top; the bonus follows the tiers (Hubi: the core ones matter more)
      if (p.core) {
        const [a, b] = p.core.map((g) => rows.find((r) => g.includes(r.x.key) && strong(r))), c = rows.find((r) => p.third.includes(r.x.key) && r.level >= 2 && !r.why.length);
        if (a && b) Object.assign(pair, { v: r1((p.pts * (a.x.q + b.x.q)) / 2 + (c ? p.plus * c.x.q : 0)), keys: [a, b, c].filter(Boolean).map((r) => r.x.key) });
        continue;
      }
      // two groups that belong together, more with a third one next to them
      if (p.groups) {
        const hit = [...p.groups, p.extra].map((g) => rows.find((r) => g.includes(r.x.key) && strong(r)));
        const on = hit.filter(Boolean);
        // the bonus follows the tiers: full with T1 mods only (Hubi 2026-12-24 18:09)
        if (hit[0] && hit[1]) Object.assign(pair, { v: r1((hit[2] ? p.all : p.pts) * (on.reduce((a, r) => a + r.x.q, 0) / on.length)), keys: on.map((r) => r.x.key) });
        continue;
      }
      const one = rows.find((r) => p.one.includes(r.x.key) && strong(r)), two = rows.find((r) => [p.two].flat().includes(r.x.key) && strong(r));
      if (one && two) Object.assign(pair, { v: r1(pair.v + p.pts), keys: [one.x.key, two.x.key] });
    }
    if (trioRes) Object.assign(pair, { v: r1(pair.v + TYPES[S.cls].resistTrio.pts), keys: trioRes });
    const plainSum = r1(all.reduce((a, r) => a + r.pts, 0) + (dps?.v || 0) + pair.v + socketV + openV * (open.p + open.s) + veiledV * (veiled.p + veiled.s));
    // must-have mods (types.js): a missing or low one takes away a part of the whole; not when the user rated it lower than strong
    const missing = { v: 0, list: [] };
    for (const must of typeOf(S).must || []) {
      const is = (x) => must.types.includes(x.key) || must.match?.test(x.key);
      if ((must.types.length && !must.types.some((k) => levelOf(S, k) >= 3)) || (must.when && !rows.some((r) => r.x.key === must.when))) continue;
      // a key mod that lifts only some of the other mods (amulet): without a good tier of it those are worth less, the rest is not touched
      if (must.supports) {
        if (rows.some((r) => (is(r.x) || (r.level === 4 && keyed[S.cls]?.has(r.x.key))) && r.x.q >= 0.7 && r.level >= 3 && !r.why.length)) continue;
        const free = (g) => (lockedBy(S) ? 0 : open[g]) + veiled[g], v = r1(rows.filter((r) => must.supports.test(r.x.type || "")).reduce((a, r) => a + r.pts, 0) * (1 - (free("p") || free("s") ? must.open : must.none)));
        if (v) { missing.v = r1(missing.v + v); missing.list.push({ ...must, gen: free("p") ? "p" : "s", v, has: false }); }
        continue;
      }
      const has = rows.find((r) => is(r.x)), share = !has ? 0 : must.full ? Math.min(1, rows.filter((r) => is(r.x)).reduce((a, r) => a + parseFloat(r.x.text.match(/[\d.]+/)?.[0] || 0), 0) / must.full) : 1;
      const keep = !has && (lockedBy(S) ? 0 : open[must.gen]) + veiled[must.gen] ? must.open : must.none, partner = must.when && rows.find((r) => r.x.key === must.when);
      // a mod without its partner still counts half: a deduction bigger than that would make the item better without the mod (Hubi)
      const v = r1(Math.min((plainSum - missing.v) * (1 - keep) * (1 - share) * (must.defence ? raises(S, list) : 1), partner ? partner.pts / 2 : Infinity));
      if (v) { missing.v = r1(missing.v + v); missing.list.push({ ...must, v, has: !!has }); }
    }
    const sum = r1(plainSum - missing.v);
    // scoring B has a base and keypairs on top, so a 10 needs more points there
    const full = (S.mode === "mod" && TYPES[S.cls].idealMod) || TYPES[S.cls].ideal;
    const ideal = r1((full * (S.slots[0] + S.slots[1])) / 6) || full;
    // Hubi: a 10 is only for a nearly perfect item, so the score follows the type's scale. `raw` stays straight, for comparisons.
    const T = typeOf(S), top = (S.mode === "mod" && T.topMod) || T.top;
    const knots = [[0, 0], ...(T.scale || [[(full * BEND) / 10, BEND], [top, 10]])].map(([p, v]) => [r1((p * ideal) / full), v]);
    const curve = (points) => Math.max(0, Math.min(10, between(knots, points, 0, 1))), raw = Math.max(0, (10 * sum) / ideal);
    // how far the item is worth crafting: without the deduction, as a craft step may just bring the missing mod
    const potential = r1(curve(plainSum));
    return { score: r1(curve(sum)), raw, knots, dpsInfo: TYPES[S.cls].attack ? dps || dpsValue(S, list) : null, rows, implicit, open, used, openV, socketV, veiledV, veiled, ideal, sum, good, dir, missing, pair, potential, dps, side };
  }

  function jewelEvaluate(S, list, veiled) {
    const j = judge(S.cls, list, (x) => levelOf(S, x.key));
    const used = { p: veiled.p, s: veiled.s };
    for (const x of list) used[x.gen]++;
    const open = { p: Math.max(0, S.slots[0] - used.p), s: Math.max(0, S.slots[1] - used.s) };
    // two mods of a set: what it would be with the third one, where it can still be added
    let reach = null;
    const missing = j.two?.missing || j.set?.set.third;
    if (missing && !lockedBy(S)) {
      const fits = missing.flatMap((t) => S.full.types.get(t) || []).filter((m) => open[m.g] - veiled[m.g] >= 0 && open[m.g] > 0);
      if (fits.length) {
        const m = fits[0], t = { key: m.k, gen: m.g, text: m.text, type: m.k, gr: m.gr, q: 0.9, roll: 0.5 };
        const score = judge(S.cls, [...list, t], (x) => levelOf(S, x.key)).score;
        if (score > j.score) reach = { type: m.k, gen: m.g, score };
      }
    }
    return { score: j.score, raw: j.score, knots: [], dpsInfo: null, rows: j.rows, implicit: [], open, used, openV: 0, socketV: 0, veiledV: 0, veiled, ideal: 10, sum: j.sum, good: 0, dir: null, missing: { v: 0, list: [] }, pair: { v: 0 }, potential: j.score, dps: null, side: null, jewel: { set: j.set, two: j.two, reach } };
  }
  const valueOf = (text) => +(text.replace(/\(-?[\d.]+-+-?[\d.]+\)/g, "").match(/-?\d+(\.\d+)?/)?.[0] ?? 1);
  // a mod that could still come, with a middle roll
  const middle = (m) => { const range = m.tx.match(/\((-?[\d.]+)-(-?[\d.]+)\)/); return { key: m.k, gen: m.g, text: m.text, type: m.k, gr: m.gr, val: range ? Math.round((+range[1] + +range[2]) / 2) : valueOf(m.tx), roll: 0.5, q: 0.9 }; };
  // Tablets: the combination gives the score; a free slot adds the average gain of the mods that can still come there.
  function tabletEvaluate(S, list, veiled) {
    const level = (x) => levelOf(S, x.key), j = judgeTablet(S.it.base, list, level, S.it.rarity);
    const used = { p: veiled.p, s: veiled.s };
    for (const x of list) used[x.gen]++;
    const open = { p: Math.max(0, S.slots[0] - used.p), s: Math.max(0, S.slots[1] - used.s) };
    const few = S.it.uses !== null && S.it.uses < 10, sides = [];
    if (!few && !lockedBy(S)) {
      const taken = new Set(list.flatMap((x) => x.gr)), pool = poolFor(S.it.base).types;
      for (const g of ["p", "s"]) {
        if (!open[g]) continue;
        const all = [...pool.values()].map((l) => l[0]).filter((m) => m.g === g && !m.gr.some((k) => taken.has(k)));
        const got = all.map((m) => { const score = judgeTablet(S.it.base, [...list, middle(m)], level, S.it.rarity).score; return { key: m.k, score, gain: Math.max(0, r1(score - j.score)) }; });
        const gain = got.length ? got.reduce((a, o) => a + o.gain, 0) / got.length : 0;
        sides.push({ g, gain: r1(Math.min(1.5, gain)), best: got.filter((o) => o.gain >= 1).sort((a, b) => b.score - a.score).slice(0, 3) });
      }
    }
    const top = sides.reduce((a, o) => (!a || o.gain > a.gain ? o : a), null), freeV = top?.gain || 0;
    let score = r1(Math.min(j.combo ? 10 : S.it.rarity === "Magic" ? NO_COMBO_MAGIC : NO_COMBO_FREE, j.score + freeV));
    if (few) score = Math.min(2, score);
    return { score, raw: score, knots: [], dpsInfo: null, rows: j.rows, implicit: [], open, used, openV: 0, socketV: 0, veiledV: 0, veiled, ideal: 10, sum: j.sum, good: 0, dir: null, missing: { v: 0, list: [] }, pair: { v: 0 }, potential: score, dps: null, side: null, tablet: { combo: j.combo, base: j.score, sides, counted: freeV ? top.g : null, freeV, few, uses: S.it.uses } };
  }
  // Liquid craft: takes a random mod off and puts a certain crafted one on, so it can be computed without weights.
  // A full side of the new mod loses one of that side, else any mod that is not fractured may go (Hubi 2026-12-30).
  function liquids(S) {
    arrange(S);
    if (lockedBy(S) || S.unsure || S.mods.some((x) => x.crafted)) return { list: [], unknown: [] };
    const now = evaluate(S, S.mods), out = [], unknown = [];
    for (const e of targeted) {
      if (e.kind !== "liquid" || e.base !== S.it.base) continue;
      const m = mods[e.id];
      if (!m) continue;
      if (/^CraftedJewel/.test(e.id)) { unknown.push({ name: "Potent Liquid Ferocity", text: m.text }); continue; }
      if (S.mods.some((x) => x.gr.some((g) => m.gr.includes(g)))) continue;
      const g = m.g, full = S.mods.filter((x) => x.gen === g).length + S.veiled[g] >= S.slots[g === "p" ? 0 : 1];
      const from = S.mods.filter((x) => !x.fractured && (!full || x.gen === g));
      if (!from.length) continue;
      const add = { key: m.k, gen: g, text: m.text, type: m.k, gr: m.gr, m, q: 0.9, roll: 0.5, fractured: false, crafted: true };
      const cases = from.map((x) => ({ x, score: evaluate(S, [...S.mods.filter((y) => y !== x), add]).score }));
      const best = Math.max(...cases.map((c) => c.score));
      // a liquid is cheap and a jewel has little to gain: half a point is enough there
      if (best < now.score + (TYPES[S.cls].jewel ? 0.45 : 1) || best < 4) continue;
      const hits = cases.filter((c) => c.score >= best - 0.25), rest = cases.filter((c) => c.score < best - 0.25);
      out.push({ name: e.name, gen: g, text: m.text, add, cost: costOf([e.name]), best, chance: hits.length / cases.length, hits: hits.map((c) => c.x), from, rest: rest.length ? [Math.min(...rest.map((c) => c.score)), Math.max(...rest.map((c) => c.score))] : null, full });
    }
    out.sort((a, b) => b.best * b.chance - a.best * a.chance || (a.cost ?? 1e9) - (b.cost ?? 1e9));
    return { list: out.slice(0, 4), unknown };
  }
  const mk = (m, i, n, real, low) => ({ key: m.k, gen: m.g, text: m.text, m, type: m.k, gr: m.gr, lv: m.lv, tier: real, q: m.aug && n === 1 ? wideQ(0.5) : tierQ(i, n, low), fractured: false });
  // All tiers the item level allows, for a mod family that can still be added next to `keep`.
  function candidates(S, keep, gen, minLv = 0) {
    const taken = new Set(keep.flatMap((x) => x.gr)), out = [];
    for (const [type, l] of S.pool.types) {
      if (l[0].g !== gen || l[0].gr.some((g) => taken.has(g))) continue;
      const ok = l.filter((m) => m.lv <= S.it.ilvl);
      const every = ok.map((m, i) => mk(m, i, ok.length, l.indexOf(m) + 1, TYPES[S.cls].tierRule)), above = every.filter((t) => t.lv >= minLv);
      // game text: at least this level, "except if a specific Modifier type would be excluded entirely": then its highest tier stays
      const tiers = above.length ? above : every.slice(0, 1);
      if (!tiers.length) continue;
      const ws = tiers.map((t) => S.weights[t.m.id]);
      out.push({ type, gen, gr: l[0].gr, tiers, known: ws.every((w) => w > 1), w: ws.reduce((a, w) => a + (w > 1 ? w : 0), 0) });
    }
    return out;
  }
  const GENS = ["p", "s"];
  const removableOf = (S, gen) => S.mods.filter((x) => !x.fractured && (!gen || x.gen === gen));
  const hasRoom = (S, keep, g) => keep.filter((y) => y.gen === g).length + S.veiled[g] < S.slots[g === "p" ? 0 : 1];
  const without = (S, x) => S.mods.filter((y) => y !== x);

  // an essence / alloy that works on this item, and the mod it gives
  // (both add a crafted mod; an item can only have one, two with the rune Astrid's Creativity in a socket)
  const usable = (S, e) => { const m = mods[e.id]; return m && S.all.filter((x) => x.crafted).length < S.maxCrafted && !(e.name === "Essence of the Breach" && S.all.some((x) => x.fractured)) && e.kind !== "liquid" && e.cls.includes(S.cls) && (!e.base || e.base === S.it.base) && (e.kind === "alloy" || S.it.ilvl >= Math.max(e.lv, m.lv)); };
  // (a corrupted essence can give a mod that also rolls normally: that one has its tier)
  const given1 = (S, m) => { const l = S.full.types.get(m.t), i = l ? l.filter((x) => x.lv <= S.it.ilvl || x === m).indexOf(m) : -1; return { ...mk(m, 0, 1, null), q: i < 0 ? GIVEN_Q : tierQ(i, l.length, TYPES[S.cls].tierRule) }; };
  // An essence / alloy always takes one mod off. Without an omen any mod that leaves room for the new one may go; an Omen of
  // Sinistral / Dextral Crystallisation limits it to one side. Every way that is really different: { g, from: mods that may go }
  const swaps = (S, gen) => {
    const res = removableOf(S).filter((x) => hasRoom(S, without(S, x), gen));
    return [null, ...GENS].map((g) => ({ g, from: g ? res.filter((x) => x.gen === g) : res })).filter((v) => v.from.length && (!v.g || v.from.length < res.length));
  };
  // mods only an essence or alloy gives, that this item can get
  const givenOnly = (S) => targeted.filter((e) => usable(S, e) && !S.pool.types.has(mods[e.id].t) && !S.mods.some((x) => x.gr.some((g) => mods[e.id].gr.includes(g))))
    .map((e) => ({ type: mods[e.id].t, gen: mods[e.id].g, gr: mods[e.id].gr, tiers: [given1(S, mods[e.id])], swap: true, source: e.kind }));
  // Bloodmark (a Bloodvial): a chosen suffix becomes one random Bloodforged mod of the vial's list. One goal per vial; `pool`: what may come.
  // Mods the user has not rated count as worth nothing. Works like a Forgemark: not on an item that already has a fractured mod.
  function bloodGoals(S) {
    const drops = removableOf(S, "s");
    if (!drops.length || S.all.some((x) => x.fractured)) return [];
    const fits = (blood[S.cls] || []).filter((b) => !b.attr || S.attrs.includes(b.attr));
    return [...new Set(fits.flatMap((b) => b.vials))].map((vial) => {
      const pool = fits.filter((b) => b.vials.includes(vial)).map((b) => ({ key: b.key, type: b.key, gen: b.gen, gr: b.gr, text: b.tx.replace(/\n/g, " "), q: 1, m: null, special: true, fractured: true, unrated: !(levelOf(S, b.key) > 0), unknown: !(levelOf(S, b.key) >= 0) }));
      return { type: "vial:" + vial, vial, gen: "s", gr: [], tiers: pool, pool, drops, rated: pool.filter((x) => !x.unrated).length };
    });
  }
  // Otherworldly mods that count for something: an Altered Collarbone can put them on (Hubi: only in the list of all mods, no chance is known)
  function otherworldly(S) {
    if (S.desecrated) return [];
    return (genesis[S.cls] || []).filter((b) => b.other && levelOf(S, b.key) > 0 && !S.all.some((x) => x.key === b.key || x.gr.some((g) => b.gr.includes(g)))).flatMap((b) => {
      const drops = hasRoom(S, S.mods, b.gen) ? [] : removableOf(S, b.gen);
      const t = { key: b.key, type: b.key, gen: b.gen, gr: b.gr, text: b.tx.replace(/\n/g, " / "), q: 1, m: null, special: true, desecrated: true };
      return drops.length || hasRoom(S, S.mods, b.gen) ? [{ type: b.key, gen: b.gen, gr: b.gr, tiers: [t], drops, other: true, any: true }] : [];
    });
  }
  // every outcome of a Bloodmark in place of `x`; a mod whose group is already on the item can't come
  const bloodOuts = (S, g, x) => { const keep = without(S, x), l = g.pool.filter((t) => !keep.some((y) => y.gr.some((k) => t.gr.includes(k)))); return l.map((t) => ({ t, list: [...keep, t], p: 1 / l.length })); };
  // the same goal with the suffix that is worth replacing most
  function bloodBest(S, g, dir, x = null) {
    const l = (x ? [x] : g.drops).map((drop) => { const outs = bloodOuts(S, g, drop).map((o) => ({ ...o, e: evaluate(S, o.list, dir) })); return { drop, outs, raw: outs.reduce((a, o) => a + o.p * o.e.raw, 0) }; }).sort((a, b) => b.raw - a.raw)[0];
    return { ...g, drop: l.drop, raw: l.raw, rows: l.outs.map((o) => ({ t: o.t, score: o.e.score })).sort((a, b) => a.t.unrated - b.t.unrated || b.score - a.score) };
  }
  // why the item can no longer be crafted, or null
  const lockedBy = (S) => (S.it.corrupted ? "Corrupted" : S.it.sanctified ? "Sanctified" : S.it.mirrored ? "Mirrored" : null);
  // Why an item below CRAFT_FROM still gets ideas, or null. `reach`: its score with every free slot filled by the best
  // family that can really come there, in its middle tier.
  function promiseOf(S, now, dir) {
    if (now.score >= CRAFT_FROM || lockedBy(S) || S.unsure || !(now.open.p + now.open.s)) return null;
    const good = now.rows.filter((r) => r.worth >= PROMISE.good && fairTier(r.x));
    if (good.length < PROMISE.mods) return null;
    let list = S.mods, at = now;
    for (const gen of GENS) for (let i = 0; i < now.open[gen]; i++) {
      let best = null;
      for (const c of candidates(S, list, gen)) {
        const side = sideIn(S, c.tiers[0].text);
        if (isAug(c.type) || (S.choice === "general" && side) || (dir && side && side !== dir)) continue;
        const t = c.tiers[Math.floor((c.tiers.length - 1) / 2)], after = evaluate(S, [...list, t], dir);
        if (!best || after.raw > best.after.raw) best = { t, after };
      }
      if (best && best.after.raw > at.raw) { list = [...list, best.t]; at = best.after; }
    }
    return at.score >= PROMISE.reach ? { good: good.map((r) => r.x), open: now.open, reach: at.score } : null;
  }
  // Goals: single mods that raise the score, either into an open slot or in place of a mod. Every tier is listed.
  function goals(S) {
    arrange(S); S.pool = poolFor(S.it.base, S.augIn);
    if (TYPES[S.cls].jewel || TYPES[S.cls].tablet) return { now: evaluate(S, S.mods), list: [], removals: [] };
    const dir = direction(S), now = evaluate(S, S.mods, dir);
    if (!lockedBy(S) && !S.unsure) now.promise = promiseOf(S, now, dir);
    if (lockedBy(S) || S.unsure || (now.potential < CRAFT_FROM && !S.anyway && !now.promise)) return { now, list: [], removals: [] };
    // below the limit only a missing key mod makes the item worth crafting: then nothing else is suggested (the rest stays in the list of all mods)
    // (a missing key mod that can still carry the item to the limit keeps that rule)
    if (now.promise && now.missing.list.length && now.potential >= CRAFT_FROM) now.promise = null;
    const keyOnly = now.score < CRAFT_FROM && !S.anyway && !now.promise;
    const fams = new Map(), worth = (x) => now.rows.find((r) => r.x === x).worth;
    for (const drop of [null, ...removableOf(S).sort((a, b) => worth(a) - worth(b))]) {
      const keep = drop ? without(S, drop) : S.mods;
      for (const g of GENS) {
        if (drop ? drop.gen !== g || !hasRoom(S, keep, g) : !hasRoom(S, keep, g)) continue;
        for (const c of candidates(S, keep, g)) {
          if (isAug(c.type)) continue; // rune mods are only offered in the list of all mods (Hubi)
          const side = sideIn(S, c.tiers[0].text);
          if (S.choice === "general" && side) continue; // neutral ideas only
          if (dir && side && side !== dir) continue; // never suggest the clashing kind
          const after = evaluate(S, [...keep, c.tiers[Math.min(1, c.tiers.length - 1)]], dir), gain = after.raw - now.raw;
          if (gain <= 0.1) continue;
          if (keyOnly && evaluate(S, [...keep, c.tiers[0]], dir).missing.list.length >= now.missing.list.length) continue;
          const old = fams.get(c.type), o = { ...c, drop, gain, side, sum: after.sum };
          // filling an open slot beats replacing, unless replacing is clearly better
          if (!old || (!drop ? gain > old.gain - 1 : old.drop ? gain > old.gain + 0.01 : gain > old.gain + 1)) fams.set(c.type, o);
        }
      }
    }
    // mods only an essence or alloy gives: judged by the best way to put them on, so with the mod it takes off (Hubi)
    for (const c of givenOnly(S)) {
      const side = sideIn(S, c.tiers[0].text);
      if (side && (S.choice === "general" || (dir && side !== dir))) continue;
      // stronger resist mods are only worth it next to at least two of them
      const enough = (v) => !/ResistanceModifierEffect/.test(c.type) || v.from.every((x) => without(S, x).filter((y) => /Resist(ance)?s?\b/.test(y.text)).length >= 2);
      const [best] = swaps(S, c.gen).filter(enough).map((v) => {
        const l = v.from.map((x) => evaluate(S, [...without(S, x), c.tiers[0]], dir)), avg = (f) => l.reduce((a, e) => a + f(e), 0) / l.length;
        return { ...v, l, raw: avg((e) => e.raw), sum: avg((e) => e.sum) };
      }).sort((a, b) => b.raw - a.raw);
      if (!best || best.raw - now.raw <= 0.1 || (keyOnly && best.l.some((e) => e.missing.list.length >= now.missing.list.length))) continue;
      const one = best.from.length === 1, sc = best.l.map((e) => e.score);
      fams.set(c.type, { ...c, drop: one ? best.from[0] : null, drops: one ? [] : best.from, gain: best.raw - now.raw, side, sum: best.sum, rows: [{ t: c.tiers[0], low: Math.min(...sc), score: Math.max(...sc) }] });
    }
    for (const f of FAMILIES) {
      const res = alike(S, f, f.types.map((t) => fams.get(t)).filter(Boolean).sort((a, b) => b.gain - a.gain));
      if (res.length < 2) continue;
      const members = candidates(S, res[0].drop ? without(S, res[0].drop) : S.mods, res[0].gen).filter((c) => res.some((o) => o.type === c.type));
      if (members.length > 1) { res.forEach((o) => fams.delete(o.type)); fams.set(f.any, anyElement(f, res[0], members)); }
    }
    // on a tie the common goal comes first: it is about three times as likely as a single mod
    const all = [...fams.values()].sort((a, b) => !!b.types - !!a.types).sort((a, b) => b.gain - a.gain || b.sum - a.sum);
    const list = [], add = (c) => {
      if (!c || list.includes(c) || list.length >= 4) return;
      if (RESIST.test(c.type) && list.filter((o) => RESIST.test(o.type)).length >= 2) return;
      list.push(c);
    };
    // open slots first (replacing makes sense on a full ring), at most three of them
    const adds = all.filter((c) => !c.drop && !c.swap);
    [...adds.filter((c) => dir && c.side === dir).slice(0, 1), ...adds].forEach((c) => { if (list.length < 3) add(c); });
    // with a clash the first idea is to get rid of the clashing mod
    add(all.find((c) => c.drop && dir && !isFree(S, { keys: [c.drop.key] }) && sideIn(S, c.drop.text) && sideIn(S, c.drop.text) !== dir));
    if (dir) all.filter((c) => c.side === dir).slice(0, 2).forEach(add);
    all.forEach(add);
    list.sort((a, b) => !!(a.drop || a.swap) - !!(b.drop || b.swap)); // an open slot comes first: replacing makes sense on a full ring
    // Bloodmark: random, so an idea only when it helps on average and at least half of the possible mods help. A mod the user did not
    // rate and one rated weak give the same answer, so only the good ones have to be rated (Hubi)
    if (!keyOnly) {
      const best = bloodGoals(S).filter((g) => g.rated).map((g) => bloodBest(S, g, dir)).sort((a, b) => b.raw - a.raw)[0];
      const share = (f) => best.rows.filter((r) => f(r.score - now.score)).length;
      if (best && best.raw > now.raw + 0.1 && share((d) => d >= margin(now.score)) * 2 >= best.rows.length) list.push({ ...best, gain: best.raw - now.raw });
    }
    for (const c of list) c.rows ||= c.tiers.map((t) => {
      const l = (c.members ? c.members.map((m) => m.tiers.find((o) => o.tier === t.tier)).filter(Boolean) : [t]).map((o) => evaluate(S, [...(c.drop ? without(S, c.drop) : S.mods), o], dir).score);
      return { t, low: Math.min(...l), score: Math.max(...l) };
    });
    const rem = removableOf(S);
    const removals = keyOnly ? [] : rem.map((x) => {
      const after = evaluate(S, without(S, x), dir), side = rem.filter((y) => y.gen === x.gen);
      // how likely an annulment hits exactly this mod; with a side omen only that side is at risk
      const omen = side.length < rem.length;
      // the same rule as for the steps: on average the removal must not make the ring worse
      const risk = omen ? side : rem, avg = risk.reduce((a, y) => a + evaluate(S, without(S, y), dir).score, 0) / risk.length;
      return { x, gone: risk, cost: costOf(["Orb of Annulment", ...(omen ? [`Omen of ${x.gen === "p" ? "Sinistral" : "Dextral"} Annulment`] : [])]), score: after.score, avg, omen, chance: 1 / (side.length < rem.length ? side.length : rem.length) };
    }).filter((r) => worth(r.x) < GREEN && r.score >= now.score + 0.1 && r.avg >= now.score && (S.showDear || now.potential >= dearFrom(S) || r.cost === null || r.cost <= WARN)).sort((a, b) => b.score - a.score).slice(0, 2);
    return { now, list, removals };
  }

  // the members of a family that may share one row: all of them, or only those rated like the first
  const alike = (S, f, list) => {
    if (!f.alike || !list.length) return list;
    const lv = (c) => rate(S, c.type, (c.tiers[0].text || c.tiers[0].t.text)).level;
    return list.filter((c) => lv(c) === lv(list[0]));
  };

  // Every other mod the item can get (also the ones only an essence or alloy gives), for users who want one on purpose.
  // `any`: the steps count each hit of the mod, even when the score does not get better.
  // `drops`: the mods it could replace (same side); empty when there is an open slot for it.
  function others(S, skip = []) {
    const dir = direction(S), now = evaluate(S, S.mods, dir), fams = new Map();
    if (TYPES[S.cls].jewel || TYPES[S.cls].tablet || lockedBy(S) || S.unsure || (now.potential < CRAFT_FROM && !S.anyway && !promiseOf(S, now, direction(S)))) return [];
    S.pool = S.full; // the rune mods too, whether the rune is there or not
    for (const drop of [null, ...removableOf(S)]) {
      const keep = drop ? without(S, drop) : S.mods;
      for (const g of GENS) {
        if ((drop && drop.gen !== g) || !hasRoom(S, keep, g)) continue;
        for (const c of candidates(S, keep, g)) {
          if (skip.includes(c.type) || (drop?.type === c.type && drop.tier && c.tiers[0].tier >= drop.tier)) continue;
          const old = fams.get(c.type);
          if (!old) fams.set(c.type, { ...c, drops: drop ? [drop] : [], any: true });
          else if (drop && old.drops.length) old.drops.push(drop);
        }
      }
    }
    // an essence or alloy takes a mod off even when there is an open slot, and it may be one of the other side
    for (const c of givenOnly(S)) {
      const drops = removableOf(S).filter((x) => hasRoom(S, without(S, x), c.gen));
      if (drops.length && !skip.includes(c.type)) fams.set(c.type, { ...c, drops, any: true });
    }
    // the common elemental goal is in the list too when it was not recommended; the single elements are always there for those who want one
    for (const f of FAMILIES) {
      const res = alike(S, f, f.types.map((t) => fams.get(t)).filter(Boolean).sort((a, b) => b.drops.length - a.drops.length)), same = res.filter((c) => c.drops.length === res[0].drops.length);
      if (same.length > 1 && !skip.includes(f.any)) fams.set(f.any, anyElement(f, same[0], same));
    }
    for (const g of otherworldly(S)) fams.set(g.type, g);
    // Bloodmark: every mod is listed under its own name. A mod two vials give is listed once, with the vial that has fewer mods
    for (const g of bloodGoals(S).sort((a, b) => a.pool.length - b.pool.length)) for (const t of g.pool) {
      const type = "blood:" + t.key;
      if (!fams.has(type) && bloodOuts(S, g, g.drops[0]).some((o) => o.t === t)) fams.set(type, { ...g, type, blood: t, tiers: [t], any: true });
    }
    for (const c of fams.values()) if (isAug(c.type)) { const [tag, rune] = S.augments.find(([t]) => t === c.tiers[0].m.aug); c.aug = { tag, rune }; }
    for (const c of fams.values()) c.score = Math.max(...instead(S, c).rows.map((r) => r.score));
    return [...fams.values()].sort((a, b) => b.score - a.score);
  }
  // one of the mods above, with the mod it should replace: `x`, or null when any of them may go
  function instead(S, c, x = null) {
    const dir = direction(S);
    if (c.vial) {
      const best = bloodBest(S, c, dir, x);
      return c.blood ? { ...best, rows: best.rows.filter((r) => r.t.key === c.blood.key) } : best;
    }
    const drop = c.drops.length === 1 ? c.drops[0] : x, from = drop ? [drop] : c.drops.length ? c.drops : [null];
    return { ...c, drop, rows: c.tiers.map((t) => {
      const l = from.map((y) => evaluate(S, [...(y ? without(S, y) : S.mods), t], dir).score);
      return { t, low: Math.min(...l), score: Math.max(...l) };
    }) };
  }

  // Mods without a published weight are left out of the chances, which makes the others look a little likelier. Up to this share
  // of the mod kinds that is a small error (belt prefixes: 1 of 6 to 8, a few percentage points); above it no chance is shown.
  const UNKNOWN_MAX = 0.2;
  // Single crafting steps toward one goal mod. Chances come from the roll weights.
  function steps(S, goal) {
    if (lockedBy(S)) return { list: [] };
    // a rune mod: only with its rune in a socket, or when the user wants to see the chances before buying it
    let runeTags = S.augIn;
    if (goal.aug && !runeTags.includes(goal.aug.tag)) {
      if (S.asIf !== goal.aug.rune) return { list: [], groups: [], hidden: false, need: { ...goal.aug, cost: costOf([goal.aug.rune]) } };
      runeTags = runeTags.length < S.it.sockets ? [...runeTags, goal.aug.tag] : [goal.aug.tag];
    }
    S.pool = poolFor(S.it.base, runeTags);
    const dir = direction(S), now = evaluate(S, S.mods, dir), found = [];
    // the chosen mod counts as a hit only when the ring really gets better with it (not when a good mod was lost for it)
    const better = (sc) => goal.any || sc >= now.score + margin(now.score);
    const score = (list) => evaluate(S, list, dir).score;
    const straight = (v) => (10 * between(now.knots, v, 1, 0)) / now.ideal, nowAvg = straight(now.score);
    // the best tier the item level allows; the chance of the goal mod counts every tier that helps
    const isTop = (t) => (goal.types ? goal.types.includes(t.type) && t.tier === goal.tiers[0].tier : t.m?.id === goal.tiers[0].m?.id);
    // one random added mod next to `keep`: weighted outcomes
    const addOne = (keep, gens, minLv = 0, boost = null) => {
      const cs = gens.flatMap((g) => candidates(S, keep, g, minLv));
      const x = (c) => (boost && tags[c.type]?.includes(boost.tag) ? boost.by : 1);
      const total = cs.reduce((a, c) => a + c.w * x(c), 0), unknown = cs.filter((c) => !c.known);
      // `alls`: every mod that can come, also those without a known chance (for the range of the score)
      const outs = [], alls = [];
      for (const c of cs) for (const t of c.tiers) {
        const w = S.weights[t.m.id];
        if (unknown.length || S.noWeights) { const list = [...keep, t], sc = score(list); alls.push({ sc, list, goal: inGoal(goal, c.type) && better(sc) }); }
        if (w > 1) { const list = [...keep, t], sc = score(list); outs.push({ p: (w * x(c)) / total, sc, t, list, goal: inGoal(goal, c.type) && better(sc), top: isTop(t) }); }
      }
      return { outs, alls, sure: total > 0 && unknown.length <= UNKNOWN_MAX * cs.length, approx: unknown.length > 0 || cs.some((c) => isAug(c.type)), goalKnown: !unknown.some((c) => inGoal(goal, c.type)), can: cs.some((c) => inGoal(goal, c.type)) };
    };
    // equal-chance mix of several cases
    const mix = (cases) => ({ alls: cases.flatMap((c) => c.alls || []), outs: cases.flatMap((c) => c.outs.map((o) => ({ ...o, p: o.p / cases.length }))), sure: cases.every((c) => c.sure), approx: cases.some((c) => c.approx), goalKnown: cases.every((c) => c.goalKnown), can: cases.some((c) => c.can) });
    const report = (family, label, name, how, d, extra = {}) => {
      const tot = d.outs.reduce((a, o) => a + o.p, 0);
      if (!tot || !d.can) return; // only steps that can give the chosen mod
      const p = (f) => d.outs.filter(f).reduce((a, o) => a + o.p, 0) / tot;
      const avg = d.outs.reduce((a, o) => a + o.p * straight(o.sc), 0) / tot; // on the straight scale, or good items would hardly differ
      // a chosen mod to replace: only the outcomes count where exactly that one goes
      const fixed = goal.any && goal.drop;
      if (fixed && !d.outs.some((o) => o.gone === goal.drop)) return;
      const hits = d.outs.filter((o) => o.goal && (!fixed || o.gone === goal.drop)), pHit = hits.reduce((a, o) => a + o.p, 0) / tot;
      const pGoal = p((o) => o.goal), up = p((o) => o.sc >= now.score + margin(now.score)), down = p((o) => o.sc <= now.score - margin(now.score));
      // whole percents that add up to 100
      const exact = [up, 1 - up - down, down].map((x) => Math.max(0, x * 100)), pc = exact.map(Math.floor);
      exact.map((x, i) => [x - pc[i], i]).sort((a, b) => b[0] - a[0]).slice(0, 100 - pc[0] - pc[1] - pc[2]).forEach(([, i]) => pc[i]++);
      const pTop = hits.filter((o) => o.top).reduce((a, o) => a + o.p, 0) / tot;
      // what the card shows: the scores a hit can give, and the average when it does not come (`hit`: a hidden mod taken from the three offers)
      const isHit = (o) => (o.goal || o.hit) && (!fixed || o.gone === goal.drop), hitOuts = d.outs.filter(isHit), won = hitOuts.map((o) => o.sc), lost = d.outs.filter((o) => !isHit(o)), pLost = lost.reduce((a, o) => a + o.p, 0);
      // the typical good result, for its price: at least half of the hits are as good as this one or better (not the best tier)
      const aim = (l) => l.find((x) => (goal.vial ? goal.pool.includes(x) : inGoal(goal, x.type) && !(goal.types && S.mods.includes(x)))), rank = [...hitOuts].sort((x, y) => y.sc - x.sc || (aim(x.list)?.tier || 0) - (aim(y.list)?.tier || 0));
      // one of several mods goes at random: the typical result is the one we hope for, the weakest goes (Hubi); the trade link lists all that may go
      const may = fixed ? [] : [...new Set(hitOuts.map((o) => o.gone).filter((x) => S.mods.includes(x)))], value = (x) => now.rows.find((r) => r.x === x)?.worth ?? 0;
      const weakest = may.length > 1 ? may.reduce((a, x) => (value(x) < value(a) ? x : a)) : null, pool = weakest ? rank.filter((o) => o.gone === weakest) : rank;
      const half = pool.reduce((x, o) => x + o.p, 0) / 2;
      let acc = 0; const mid = pool.find((o) => (acc += o.p) >= half - 1e-9);
      // no known chances: the middle tier of those that help
      const guess = !mid && [...S.mods.filter((x) => x !== goal.drop), goal.tiers[Math.floor((goal.tiers.length - 1) / 2)]];
      const list = mid?.list || guess, typical = { list, now: evaluate(S, list, dir), aim: aim(list), may: weakest ? { rows: now.rows.filter((r) => may.includes(r.x)), gone: weakest } : null };
      // attack weapons: the DPS a hit leads to, from the lowest to the highest
      const hd = TYPES[S.cls].attack ? hitOuts.map((o) => { const d = dpsValue(S, o.list); return Math.round(d.p + d.e); }) : [];
      found.push({ dist: d.outs.map((o) => [o.p / tot, o.sc]), dpsLow: Math.min(...hd), dpsHigh: Math.max(...hd), typical, pTop, hitLow: Math.min(...won), hitHigh: Math.max(...won), miss: pLost ? lost.reduce((a, o) => a + o.p * o.sc, 0) / pLost : null, family, label, name, how, cost: costOf(name.split(" + ")), pc, avg, shown: r1(avg), pGoal, ifGoal: pGoal ? r1(d.outs.filter((o) => o.goal).reduce((a, o) => a + o.p * o.sc, 0) / tot / pGoal) : null,
        sure: d.sure && (!S.noWeights || family === "ess" || family === "blood"), approx: d.approx || (S.kinWeights && family !== "ess"), goalKnown: d.goalKnown && (!S.noWeights || family === "ess" || family === "blood"), omen: 0, gone: [...new Set(d.outs.map((o) => o.gone).filter(Boolean))], pHit, ifHit: pHit ? r1(hits.reduce((a, o) => a + o.p * o.sc, 0) / tot / pHit) : null, ...extra });
      const last = found[found.length - 1];
      // the free slots it fills: [surely, at most] per side; a mod that takes the place of a removed one of the same side fills none
      const fill = (g) => { const l = d.outs.filter((o) => o.list).map((o) => Math.max(0, o.list.filter((x) => x.gen === g).length - S.mods.filter((x) => x.gen === g).length)); return l.length ? [Math.min(...l), Math.max(...l)] : [0, 0]; };
      // no chance is known: the score a hit gives and the score any other mod gives can still be told, from the lowest to the highest (Hubi)
      if (!last.sure || !last.goalKnown) {
        const all = d.alls?.length ? d.alls : d.outs, span = (l) => (l.length ? [Math.min(...l), Math.max(...l)] : null), won2 = all.filter(isHit);
        const dp = TYPES[S.cls].attack ? won2.filter((o) => o.list).map((o) => { const v = dpsValue(S, o.list); return Math.round(v.p + v.e); }) : [];
        last.range = { hit: span(won2.map((o) => o.sc)), miss: span(all.filter((o) => !isHit(o)).map((o) => o.sc)), dps: span(dp) };
      }
      last.fill = { p: fill("p"), s: fill("s") };
      // a random mod goes, but the chosen one only counts when certain mods go (Hubi): `can` = only then can it come at all, `chosen` = the user picked the mod to replace, else = only then does it help
      const wins = new Set(hitOuts.map((o) => o.gone)), can = new Set(d.outs.filter((o) => o.list?.some((x) => inGoal(goal, x.type) && !S.mods.includes(x))).map((o) => o.gone));
      if (!goal.vial && wins.size && !wins.has(undefined) && !wins.has(null) && wins.size < last.gone.length) last.onlyIf = { mods: [...wins], others: last.gone.filter((x) => !wins.has(x)), kind: can.size === wins.size ? "can" : fixed ? "chosen" : "helps" };
      if (!fixed) { last.pHit = last.pGoal; last.ifHit = last.ifGoal; }
    };
    const open = GENS.filter((g) => hasRoom(S, S.mods, g));
    const GRADES = [["", 0], ["Greater ", 35], ["Perfect ", 50]];
    const ACC = L.en ? { p: "prefix", s: "suffix" } : { p: "prefixet", s: "suffixot" }, MOD = L.en ? "mod" : "modot";
    const SIDE = { p: ["Sinistral", "prefix"], s: ["Dextral", "suffix"] };
    // several random mods one after the other, estimated by sampling (fixed seed)
    const sample = (cases, N = 600) => {
      let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      const memo = new Map(), outs = [];
      let sure = true, approx = false, goalKnown = true, can = false;
      for (let i = 0; i < N; i++) {
        const { keep, slots, lv } = cases[i % cases.length], list = [...keep];
        let goalHit = false, top = false;
        for (const gens of slots) {
          const g2 = gens.filter((g) => hasRoom(S, list, g));
          const key = lv + g2.join("") + list.map((x) => x.m?.id || x.text).join();
          let c = memo.get(key);
          if (!c) {
            const cs = g2.flatMap((g) => candidates(S, list, g, lv)), total = cs.reduce((a, o) => a + o.w, 0);
            c = { total, l: cs.flatMap((o) => o.tiers.map((t) => ({ t, w: S.weights[t.m.id] })).filter((o2) => o2.w > 1)) };
            can ||= cs.some((o) => inGoal(goal, o.type));
            const unk = cs.filter((o) => !o.known);
            sure = sure && total > 0 && unk.length <= UNKNOWN_MAX * cs.length; approx = approx || unk.length > 0; goalKnown = goalKnown && !unk.some((o) => inGoal(goal, o.type));
            memo.set(key, c);
          }
          let r = rnd() * c.total;
          const hit = c.l.find((o) => (r -= o.w) <= 0);
          if (hit) { list.push(hit.t); goalHit ||= inGoal(goal, hit.t.type); top ||= isTop(hit.t); }
        }
        const sc = score(list);
        outs.push({ p: 1 / N, sc, list, goal: goalHit && better(sc), top });
      }
      const alls = [];
      if (!sure || !goalKnown || S.noWeights) for (let i = 0; i < N; i++) {
        const { keep, slots, lv } = cases[i % cases.length], list = [...keep];
        for (const gens of slots) {
          const l = gens.filter((g) => hasRoom(S, list, g)).flatMap((g) => candidates(S, list, g, lv)).flatMap((o) => o.tiers);
          if (l.length) list.push(l[Math.floor(rnd() * l.length)]);
        }
        const sc = score(list);
        alls.push({ sc, list, goal: list.some((x) => !keep.includes(x) && inGoal(goal, x.type)) && better(sc) });
      }
      return { outs, alls, sure, approx: true, goalKnown, can };
    };
    const free = (g) => S.slots[g === "p" ? 0 : 1] - S.veiled[g] - S.mods.filter((y) => y.gen === g).length;
    const place = (gens) => (gens.length > 1 ? (L.en ? "into a random free slot (prefix or suffix)" : "egy véletlen szabad helyre (prefix vagy suffix)") : (L.en ? `into ${free(gens[0]) === 1 ? (L.en ? "the only" : "az egyetlen") : (L.en ? "a" : "az egyik")} free ${SIDE[gens[0]][1]} slot` : `${free(gens[0]) === 1 ? (L.en ? "the only" : "az egyetlen") : (L.en ? "a" : "az egyik")} szabad ${SIDE[gens[0]][1]} helyre`));
    const places = (gens) => (gens.length > 1 ? (L.en ? "into random free slots (prefix or suffix)" : "véletlen szabad helyekre (prefix vagy suffix)") : (L.en ? `into ${free(gens[0]) === 2 ? (L.en ? "the two" : "a két") : (L.en ? "two" : "két")} free ${SIDE[gens[0]][1]} slots` : `${free(gens[0]) === 2 ? (L.en ? "the two" : "a két") : (L.en ? "two" : "két")} szabad ${SIDE[gens[0]][1]} helyre`));
    const omenText = (l) => l.filter(Boolean).map((x) => ` + Omen of ${x}`).join("");
    // two mods at once and the chosen one is among them: what the other slot gets, and the range of the score
    const second = (gens, lv) => {
      const cs = candidates(S, S.mods, goal.gen, lv).filter((o) => inGoal(goal, o.type)), kinds = new Map(), left = new Set();
      const ts = cs.flatMap((c) => c.tiers).map((t) => ({ t, w: S.weights[t.m.id] })).filter((o) => o.w > 1), all = ts.reduce((a, o) => a + o.w, 0);
      let low = 10, high = 0;
      for (const { t, w } of ts) {
        const keep = [...S.mods, t], g2 = gens.filter((g) => hasRoom(S, keep, g));
        g2.forEach((g) => left.add(g));
        for (const o of addOne(keep, g2, lv).outs) {
          low = Math.min(low, o.sc); high = Math.max(high, o.sc);
          const k = kinds.get(o.t.type) || { type: o.t.type, tiers: [o.t], p: 0 };
          k.p += (o.p * w) / all; kinds.set(o.t.type, k);
        }
      }
      return { low, high, gens: [...left], kinds: [...kinds.values()].sort((a, b) => b.p - a.p) };
    };
    const openCount = open.reduce((a, g) => a + S.slots[g === "p" ? 0 : 1] - S.veiled[g] - S.mods.filter((y) => y.gen === g).length, 0);
    if (goal.other) {
      // a full side loses a random mod of it first; with room on both sides the omen keeps the new mod on the right one
      const room = hasRoom(S, S.mods, goal.gen), from = room ? [null] : removableOf(S, goal.gen), both = room ? open.length > 1 : GENS.every((g) => removableOf(S, g).length);
      const outs = from.map((x) => { const list = [...(x ? without(S, x) : S.mods), goal.tiers[0]]; return { p: 1 / from.length, list, sc: score(list), goal: true, gone: x }; });
      if (room || !open.length) report("other", "félig célzott", `Desecrate (Altered Collarbone)${omenText([both && `${SIDE[goal.gen][0]} Necromancy`])}`,
        (L.en ? `${room ? (L.en ? `Adds a hidden ${ACC[goal.gen]} ${place([goal.gen])}.` : `Rejtett ${ACC[goal.gen]} tesz ${place([goal.gen])}.`) : (L.en ? `The item is full, so it first removes a random ${ACC[goal.gen]} and puts a hidden ${ACC[goal.gen]} in its place.` : `Az item tele van, ezért előbb levesz egy véletlen ${ACC[goal.gen]}, és a helyére rejtett ${ACC[goal.gen]} tesz.`)} You pick 1 of 3 when revealing. An otherworldly mod may be among them.` : `${room ? (L.en ? `Adds a hidden ${ACC[goal.gen]} ${place([goal.gen])}.` : `Rejtett ${ACC[goal.gen]} tesz ${place([goal.gen])}.`) : (L.en ? `The item is full, so it first removes a random ${ACC[goal.gen]} and puts a hidden ${ACC[goal.gen]} in its place.` : `Az item tele van, ezért előbb levesz egy véletlen ${ACC[goal.gen]}, és a helyére rejtett ${ACC[goal.gen]} tesz.`)} Felfedéskor 3 közül választasz. Köztük eséllyel otherworldly mod is van.`),
        { outs, sure: false, approx: true, goalKnown: false, can: true }, { takes: room ? null : from.length === 1 ? noRange(from[0].text) : (L.en ? `random ${SIDE[goal.gen][1]}` : `véletlen ${SIDE[goal.gen][1]}`), omen: both ? 1 : 0 });
    }
    // a Bloodmark goal can only come from its vial, an otherworldly one from the bone above
    if (!goal.vial && !goal.other) {
    // Exalted: side omen and Greater Exaltation (two mods) can be active together
    for (const [grade, lv] of GRADES) for (const g of [null, ...GENS]) for (const two of [false, true]) {
      const gens = g ? open.filter((x) => x === g) : open;
      if (!gens.length || (g && open.length < 2)) continue;
      const room = gens.reduce((a, x) => a + S.slots[x === "p" ? 0 : 1] - S.veiled[x] - S.mods.filter((y) => y.gen === x).length, 0);
      if (two && room < 2) continue;
      // same rule as for Desecrate: never a random side when an omen can choose the side of the chosen mod
      if (!g && open.length > 1 && (two ? free(goal.gen) > 1 : true)) continue;
      report("ex" + lv, g ? "félig célzott" : "random", `${grade}Exalted Orb${omenText([g && `${SIDE[g][0]} Exaltation`, two && "Greater Exaltation"])}`,
        (L.en ? `Adds ${two ? (L.en ? "two random" : "Két véletlen") : (L.en ? "one random" : "Egy véletlen")} ${gens.length === 1 ? ACC[gens[0]] : MOD}${two ? (gens.length === 1 ? "es" : "s") : ""} ${two ? places(gens) : place(gens)}${lv ? (L.en ? ` (at least level ${lv}; if the mod has no such tier, its best one)` : ` (legalább ${lv}-es szintűt; ha a modnak nincs ilyen tierje, akkor a legjobbat)`) : ""}. The current mods stay.` : `${two ? (L.en ? "two random" : "Két véletlen") : (L.en ? "one random" : "Egy véletlen")} ${gens.length === 1 ? ACC[gens[0]] : MOD} ad ${two ? places(gens) : place(gens)}${lv ? (L.en ? ` (at least level ${lv}; if the mod has no such tier, its best one)` : ` (legalább ${lv}-es szintűt; ha a modnak nincs ilyen tierje, akkor a legjobbat)`) : ""}. A mostani modok megmaradnak.`),
        two ? sample([{ keep: S.mods, slots: [gens, gens], lv }]) : addOne(S.mods, gens, lv), { omen: (g ? 1 : 0) + (two ? 1 : 0), lv, two, more: !two && openCount > 1, ...(two ? { second: () => second(gens, lv) } : {}) });
    }
    // the same with catalyst quality used up by an omen: only catalysts that match the chosen mod
    if (TYPES[S.cls].catalysts) for (const [cat, tag] of Object.entries(CATALYST)) if ((goal.types || [goal.type]).some((t) => tags[t]?.includes(tag))) for (const [grade, lv] of GRADES) for (const g of [null, ...GENS]) {
      const gens = g ? open.filter((x) => x === g) : open;
      if (!gens.length || (g && open.length < 2)) continue;
      if (!g && open.length > 1) continue; // the side omen belongs to it
      const q = 20, by = boostOf(q);
      // quality of the same kind that is already there does not have to be paid again; another kind is replaced
      const has = S.it.qualityType?.toLowerCase().includes(tag.slice(0, 5)) ? S.it.quality : 0, most = Math.max(0, q - has), n = Math.ceil((CATALYSTS_FOR_20 * most) / 20), count = n < most ? `${n}–${most}` : `${n}`;
      const price = (k) => costOf([`${grade}Exalted Orb`, "Omen of Catalysing Exaltation", ...Array(k).fill(cat), ...(g ? [`Omen of ${SIDE[g][0]} Exaltation`] : [])]), low = price(n), high = price(most);
      report("cat", "félig célzott", `${grade}Exalted Orb${n ? ` + ${count}× ${cat}` : ""}${omenText(["Catalysing Exaltation", g && `${SIDE[g][0]} Exaltation`])}`,
        (L.en ? `${n ? (L.en ? `First raise the quality ${has ? (L.en ? `from ${has}% ` : `${has}%-ról `) : ""}to ${q}% (${count} ${cat} needed: each gives 1%, sometimes 2%).` : `Előbb ${has ? (L.en ? `from ${has}% ` : `${has}%-ról `) : ""}${q}%-ra viszed a minőséget (${count} ${cat} kell hozzá: egy 1%-ot ad, néha 2%-ot).`) : (L.en ? `The item already has ${q}% quality.` : `Az itemen már rajta van a ${q}% minőség.`)} The Exalted uses it up and in return the fitting mods become more likely. The boost is an estimate (${by}× weight, the Craft of Exile formula), GGG gave no number. The current mods stay.` : `${n ? (L.en ? `First raise the quality ${has ? (L.en ? `from ${has}% ` : `${has}%-ról `) : ""}to ${q}% (${count} ${cat} needed: each gives 1%, sometimes 2%).` : `Előbb ${has ? (L.en ? `from ${has}% ` : `${has}%-ról `) : ""}${q}%-ra viszed a minőséget (${count} ${cat} kell hozzá: egy 1%-ot ad, néha 2%-ot).`) : (L.en ? `The item already has ${q}% quality.` : `Az itemen már rajta van a ${q}% minőség.`)} Az Exalted ezt elhasználja, és cserébe a hozzá illő modok esélye megnő. A növelés mértéke becslés (${by}× súly, a Craft of Exile képlete), a GGG nem adott meg számot. A mostani modok megmaradnak.`),
        addOne(S.mods, gens, lv, { tag, by }), { omen: g ? 2 : 1, approx: true, lv, cost: low === null ? null : (low + high) / 2, costs: low === null || n === most ? null : [low, high] });
    }
    // Chaos only with an omen (a plain one is a pure gamble) and only on a full ring (with an open slot an Exalted is the sensible step): a side omen and Whittling can be active together (lowest mod of that side)
    const rem = removableOf(S);
    const afterRemove = (x, lv) => { const keep = without(S, x); const d = addOne(keep, GENS.filter((g) => hasRoom(S, keep, g)), lv); return { ...d, alls: d.alls.map((o) => ({ ...o, gone: x })), outs: d.outs.map((o) => ({ ...o, gone: x })) }; };
    const lowest = (l) => { const low = Math.min(...l.map((x) => x.lv ?? 99)); return l.filter((x) => (x.lv ?? 99) === low); };
    for (const [grade, lv] of GRADES) for (const g of [null, ...GENS]) for (const whit of [false, true]) {
      const side = removableOf(S, g), from = whit && side.length ? (side.some((x) => x.special) ? [] : lowest(side)) : side;
      if ((!g && !whit) || open.length || !from.length || (g && side.length === rem.length) || (whit && from.length === side.length)) continue;
      report("chaos", g || whit ? "félig célzott" : "random", `${grade}Chaos Orb${omenText([g && `${SIDE[g][0]} Erasure`, whit && "Whittling"])}`,
        whit ? (L.en ? `Removes this: ${from.map((x) => noRange(x.text)).join((L.en ? " or " : " vagy "))}. A random ${GENS.filter((x) => from.some((y) => y.gen === x)).map((x) => SIDE[x][1]).join((L.en ? " or " : " vagy "))} comes instead.` : `Ezt veszi le: ${from.map((x) => noRange(x.text)).join((L.en ? " or " : " vagy "))}. Helyette egy véletlen ${GENS.filter((x) => from.some((y) => y.gen === x)).map((x) => SIDE[x][1]).join((L.en ? " or " : " vagy "))} jön.`) : (L.en ? `Removes a random ${g ? ACC[g] : (L.en ? "mod (prefix or suffix)" : "modot (prefixet vagy suffixot)")} and adds another random ${g ? ACC[g] : MOD}.` : `Levesz egy véletlen ${g ? ACC[g] : (L.en ? "mod (prefix or suffix)" : "modot (prefixet vagy suffixot)")}, és a helyére egy másik véletlen ${g ? ACC[g] : MOD} ad.`),
        mix(from.map((x) => afterRemove(x, lv))), { omen: (g ? 1 : 0) + (whit ? 1 : 0), takes: whit ? from.map((x) => noRange(x.text)).join((L.en ? " or " : " vagy ")) : (L.en ? `random ${g ? SIDE[g][1] : "mod"}` : `véletlen ${g ? SIDE[g][1] : "mod"}`) });
    }
    // Desecrate: 3 offers, the best one is taken
    const bone = TYPES[S.cls].bone || "Collarbone";
    // an Ancient bone only rolls mods of at least level 40; it is dear, so only on a very good item (Hubi)
    const BONES = [["", 0], ...(now.potential >= dearFrom(S) ? [["Ancient ", 40]] : [])];
    const offers = (x, g, lv, echo) => {
      const d = addOne(x ? without(S, x) : S.mods, [g], lv);
      const sorted = [...d.outs].sort((a, b) => a.sc - b.sc), tot = sorted.reduce((a, o) => a + o.p, 0);
      if (!tot) return null;
      let best = [], acc = 0, pg = 0, pt = 0;
      for (const o of sorted) { const lo = acc; acc += o.p / tot; best.push({ sc: o.sc, p: acc ** 3 - lo ** 3, goal: false, hit: o.goal, list: o.list, gone: x }); if (o.goal) { pg += o.p / tot; if (o.top) pt += o.p / tot; } }
      if (echo) { // reroll once when the first best offer is below what a new set is worth
        const mean = best.reduce((a, o) => a + o.p * o.sc, 0), again = best.filter((o) => o.sc < mean).reduce((a, o) => a + o.p, 0);
        best = best.map((o) => ({ ...o, p: (o.sc >= mean ? o.p : 0) + again * o.p }));
      }
      // chance that the goal mod is among the three offers
      const pG = 1 - (1 - pg) ** (echo ? 6 : 3), pT = 1 - (1 - pt) ** (echo ? 6 : 3), gsc = sorted.filter((o) => o.goal);
      return { ...d, x, alls: d.alls.map((o) => ({ ...o, gone: x })), outs: best, pG, pT, gsc: pG > 0 ? gsc.reduce((a, o) => a + o.p * o.sc, 0) / gsc.reduce((a, o) => a + o.p, 0) : 0 };
    };
    const tail = (echo) => (L.en ? ` You pick 1 of 3 when revealing.${echo ? (L.en ? " The 3 offers can be rerolled once." : " A 3 ajánlatot egyszer újra lehet dobni.") : ""}` : ` Felfedéskor 3 közül választasz.${echo ? (L.en ? " The 3 offers can be rerolled once." : " A 3 ajánlatot egyszer újra lehet dobni.") : ""}`);
    const min = (lv) => (lv ? (L.en ? ` The Ancient bone gives a mod of at least level ${lv} (if the mod has no such tier, its best one).` : ` Az Ancient bone legalább ${lv}-es szintű modot ad (ha a modnak nincs ilyen tierje, akkor a legjobbat).`) : "");
    if (!S.desecrated) for (const [grade, lv] of BONES) for (const force of [null, ...GENS]) for (const echo of [false, true]) {
      if (force && open.length && !open.includes(force)) continue; // never remove a mod while another slot is open
      // there is always a chosen mod here: when both sides could get the hidden mod, the omen puts it on that mod's side (Hubi)
      if (force && force !== goal.gen) continue;
      if (!force && (open.length ? open : GENS.filter((g) => removableOf(S, g).length)).length > 1) continue;
      const gens = force ? [force] : open.length ? open : GENS;
      const cases = [];
      for (const g of gens) for (const x of hasRoom(S, S.mods, g) ? [null] : removableOf(S, g)) { const c = offers(x, g, lv, echo); if (c) cases.push(c); }
      if (!cases.length || (force && open.length === 1 && open[0] === force)) continue; // one side only: the omen would be wasted
      const pG = cases.reduce((a, c) => a + c.pG, 0) / cases.length;
      const mine = goal.drop ? cases.find((c) => c.x === goal.drop) : null;
      report("des" + lv, "félig célzott", `Desecrate (${grade}${bone})${omenText([force && `${SIDE[force][0]} Necromancy`, echo && "Abyssal Echoes"])}`,
        `${gens.some((g) => !hasRoom(S, S.mods, g)) ? (L.en ? `The item is full, so it first removes a random ${gens.map((g) => ACC[g]).join((L.en ? " or " : " vagy "))} and puts a hidden ${gens.length === 1 ? ACC[gens[0]] : MOD} in its place.` : `Az item tele van, ezért előbb levesz egy véletlen ${gens.map((g) => ACC[g]).join((L.en ? " or " : " vagy "))}, és a helyére rejtett ${gens.length === 1 ? ACC[gens[0]] : MOD} tesz.`) : (L.en ? `Adds a hidden ${gens.length === 1 ? ACC[gens[0]] : MOD} ${place(gens)}.` : `Rejtett ${gens.length === 1 ? ACC[gens[0]] : MOD} tesz ${place(gens)}.`)}${tail(echo)}${min(lv)}`,
        mix(cases), { takes: open.length ? null : (L.en ? `random ${gens.length === 1 ? SIDE[gens[0]][1] : "mod"}` : `véletlen ${gens.length === 1 ? SIDE[gens[0]][1] : "mod"}`), omen: (force ? 1 : 0) + (echo ? 1 : 0), approx: true, pTop: goal.any && goal.drop ? (mine?.pT || 0) / cases.length : cases.reduce((a, c) => a + c.pT, 0) / cases.length, pGoal: pG, ifGoal: pG ? r1(cases.reduce((a, c) => a + c.pG * (c.gsc || 0), 0) / cases.length / pG) : null, pHit: (mine?.pG || 0) / cases.length, ifHit: mine?.gsc ? r1(mine.gsc) : null });
    }
    // Omen of Light (Hubi): swaps the desecrated mod of a top item, only from 9.0 and only when the goal mod can make it a 10
    const old = now.score >= (TYPES[S.cls].lightFrom ?? LIGHT_FROM) && !S.veiled.p && !S.veiled.s && removableOf(S, goal.gen).find((x) => x.desecrated);
    if (old && rate(S, goal.types ? goal.types[0] : goal.type, goal.tiers[0].text).level >= 3 && !(goal.drop && goal.drop !== old) && goal.tiers.some((t) => evaluate(S, [...without(S, old), t], dir).raw >= 10)) {
      const after = without(S, old);
      // with room on the other side too, an omen has to keep the new mod on this side
      const side = GENS.some((g) => g !== old.gen && hasRoom(S, after, g));
      for (const [grade, lv] of BONES) for (const echo of [false, true]) {
        const c = offers(old, old.gen, lv, echo);
        if (!c) continue;
        report("light" + lv, "célzott csere", `Omen of Light + Orb of Annulment + Desecrate (${grade}${bone})${omenText([side && `${SIDE[old.gen][0]} Necromancy`, echo && "Abyssal Echoes"])}`,
          (L.en ? `Because of the Omen of Light the Annulment surely removes the desecrated mod (${noRange(old.text)}), then a new hidden mod goes into the freed ${SIDE[old.gen][1]} slot.${tail(echo)}${min(lv)} The price is one full attempt: it may not hit the first time.` : `Az Omen of Light miatt az Annulment biztosan a desecrated modot veszi le (${noRange(old.text)}), utána a felszabadult ${SIDE[old.gen][1]} helyre új rejtett mod kerül.${tail(echo)}${min(lv)} Az ár egy teljes próbálkozás: lehet, hogy nem elsőre jön be.`),
          c, { takes: noRange(old.text), omen: 2 + (side ? 1 : 0) + (echo ? 1 : 0), approx: true, pTop: c.pT, pGoal: c.pG, ifGoal: c.pG ? r1(c.gsc) : null, pHit: c.pG, ifHit: c.pG ? r1(c.gsc) : null });
      }
    }
    }
    if (goal.vial) {
      const outs = bloodOuts(S, goal, goal.drop).map((o) => { const sc = score(o.list); return { ...o, sc, goal: goal.blood ? o.t.key === goal.blood.key : !o.t.unrated && sc >= now.score + margin(now.score), gone: goal.drop }; });
      report("blood", "félig célzott", goal.vial, (L.en ? `Replaces this suffix: ${noRange(goal.drop.text)}. One of ${outs.length} possible Bloodmark mods takes its place, and it is fractured. You cannot put a Forgemark or a new Bloodmark on the item afterwards.` : `Ezt a suffixot cseréli: ${noRange(goal.drop.text)}. A helyére ${outs.length} lehetséges Bloodmark mod egyike jön, és az fractured lesz. Az itemre utána nem tehetsz Forgemarkot vagy új Bloodmarkot.`),
        { outs, sure: true, approx: true, goalKnown: true, can: true }, { takes: noRange(goal.drop.text), pTop: 0, count: outs.length, good: outs.filter((o) => o.goal).length,
        // every mod that can come, with the item as it would be: the card lists them
        mods: outs.map((o) => ({ t: o.t, score: o.sc, typical: { list: o.list, now: evaluate(S, o.list, dir), aim: o.t, may: null } })).sort((a, b) => a.t.unknown - b.t.unknown || b.score - a.score) });
    }
    // Forgemark: the chosen bad mods are replaced by random ones. Only on a full item with at least three strong mods (Hubi)
    if (!goal.vial && !goal.other && !S.mods.some((x) => x.fractured) && !open.length && now.rows.filter((r) => r.worth >= GREEN).length >= 3) {
      const bad = now.rows.filter((r) => r.worth < 3 && !r.rarity && !r.why.includes(THIRD) && !r.why.includes(LONE)).map((r) => r.x);
      // one gold per marked mod, so marking only the worst ones is a cheaper variant
      const worst = goal.any && goal.drop ? [goal.drop] : [...bad].sort((a, b) => now.rows.find((r) => r.x === a).worth - now.rows.find((r) => r.x === b).worth);
      for (let k = 1; k <= worst.length; k++) for (const [grade, gold, lv] of TYPES[S.cls].forge) {
        const cut = worst.slice(0, k);
        const d = sample([{ keep: S.mods.filter((x) => !cut.includes(x)), slots: cut.map((b) => [b.gen]), lv }]);
        if (cut.length === 1) for (const o of [...d.outs, ...d.alls]) o.gone = cut[0];
        report("forge", "félig célzott", `${k > 1 ? k + "× " : ""}${gold} (${grade} Forgemark)`, (L.en ? `Replaces these with random mods: ${cut.map((x) => noRange(x.text)).join("; ")}. The result is fractured, no more Forgemarks can be used on the item.` : `Ezeket cseréli véletlen modokra: ${cut.map((x) => noRange(x.text)).join("; ")}. Az eredmény fractured lesz, az itemre utána nem tehetsz több Forgemarkot.`), d, { takes: cut.map((x) => noRange(x.text)).join("; "), gone: cut, cost: costOf(cut.map(() => gold)) });
      }
    }
    // guaranteed mod from an essence / alloy: removes a random mod
    for (const e of targeted) {
      const m = mods[e.id];
      if (!usable(S, e) || !inGoal(goal, m.t)) continue;
      if (S.mods.some((x) => x.gr.some((g) => m.gr.includes(g)))) continue;
      const add = given1(S, m), SIDE_NAME = (l) => (l.every((x) => x.gen === l[0].gen) ? SIDE[l[0].gen][1] : "mod");
      for (const { g, from } of swaps(S, m.g)) {
        const cases = from.map((x) => { const list = [...without(S, x), add]; return { x, list, score: score(list) }; }), one = from.length === 1;
        report("ess", "célzott", e.name + omenText([g && `${SIDE[g][0]} Crystallisation`]),
          (L.en ? `Surely adds: ${m.text}.${e.name === "Essence of the Breach" ? (L.en ? " This mod will be fractured." : " Ez a mod fractured lesz.") : ""} ${g ? (L.en ? `Because of the omen it can only remove a ${ACC[g]}.${one ? "" : (L.en ? " Which one is random:" : " Hogy melyiket, az véletlen:")}` : `Az omen miatt csak ${ACC[g]} vehet le.${one ? "" : (L.en ? " Which one is random:" : " Hogy melyiket, az véletlen:")}`) : one ? (L.en ? "In exchange it removes:" : "Cserébe ezt veszi le:") : (L.en ? "In exchange it removes one of these, at random:" : "Cserébe leveszi ezek egyikét, hogy melyiket, az véletlen:")}` : `Biztosan ráteszi: ${m.text}.${e.name === "Essence of the Breach" ? (L.en ? " This mod will be fractured." : " Ez a mod fractured lesz.") : ""} ${g ? (L.en ? `Because of the omen it can only remove a ${ACC[g]}.${one ? "" : (L.en ? " Which one is random:" : " Hogy melyiket, az véletlen:")}` : `Az omen miatt csak ${ACC[g]} vehet le.${one ? "" : (L.en ? " Which one is random:" : " Hogy melyiket, az véletlen:")}`) : one ? (L.en ? "In exchange it removes:" : "Cserébe ezt veszi le:") : (L.en ? "In exchange it removes one of these, at random:" : "Cserébe leveszi ezek egyikét, hogy melyiket, az véletlen:")}`),
          { outs: cases.map((c) => ({ p: 1 / cases.length, sc: c.score, list: c.list, goal: true, gone: c.x })), sure: true, goalKnown: true, can: true },
          { omen: g ? 1 : 0, takes: one ? noRange(from[0].text) : (L.en ? `random ${SIDE_NAME(from)}` : `véletlen ${SIDE_NAME(from)}`), losses: cases });
      }
    }
    // per price group: the best variant of each tool. The chance of the chosen mod decides first, the expected score second;
    // more omens, or a dearer group, only when they really help
    const step = (s) => (s.goalKnown && s.pHit > 0 ? Math.round(Math.log(s.pHit) / Math.log(1.2)) : -99);
    const beats = (a, b, margin) => step(a) > step(b) || (step(a) === step(b) && a.avg > b.avg + margin);
    const order = (a, b) => step(b) - step(a) || b.avg - a.avg;
    // a step is only offered when the ring gets better on average and is not more likely to get worse than better
    // Exalted takes nothing away, so with an open slot it is always listed with its chance
    // From 6 points a desecrate into a free slot is listed too, even if a weak mod is more likely: the open slot is there to be filled (Hubi 2026-12-26)
    // (below 6 only when it costs about as much as the best affordable Exalted: Oblivion Cloak, 5.9, Rib 0.03 div, Hubi 2026-12-27)
    const slam = found.filter((s) => s.family.startsWith("ex") && !s.two && s.cost !== null && s.cost <= WARN).sort((a, b) => b.pc[0] - a.pc[0] || a.cost - b.cost)[0];
    const fills = (s) => s.family.startsWith("des") && !s.takes && s.pc[0] > 0 && (now.score >= 6 || (slam && s.cost !== null && slam.cost > s.cost * EARLY_PRICE));
    const worth = (s) => goal.any || !s.sure || s.family.startsWith("ex") || s.family === "cat" || fills(s) || (s.avg > nowAvg && s.pc[0] >= s.pc[2]);
    const tooDear = (s) => s.cost !== null && s.cost > WARN && now.potential < dearFrom(S);
    // a dearer step must be clearly better than every cheaper one shown: more points, or a much better chance of the chosen mod
    const PLUS = 0.3, clearly = (s, l) => goal.any ? l.every((o) => (s.pHit >= o.pHit * 2 && s.pHit >= o.pHit + 0.02) || (s.family === "ess" && s.pHit >= o.pHit && s.avg >= o.avg + PLUS)) : l.every((o) => s.avg >= o.avg + PLUS || (s.pGoal >= o.pGoal * 1.5 && s.pGoal >= o.pGoal + 0.05 && s.avg > nowAvg - 0.05));
    // one mod at a time is the better way (Hubi): two at once only when that clearly raises the chance of the chosen mod
    // with one open slot on that side the side omen has exactly the same chance (the sampled numbers only differ by noise)
    const oneSlot = S.slots[goal.gen === "p" ? 0 : 1] - S.veiled[goal.gen] - S.mods.filter((y) => y.gen === goal.gen).length === 1;
    const single = (s) => found.some((o) => o.family === s.family && !o.two && o.goalKnown === s.goalKnown && o.sure === s.sure && groupOf(o.cost) === groupOf(s.cost) && (o.pHit * 1.25 >= s.pHit || (o.omen && oneSlot)));
    const good = found.filter((s) => worth(s) && !(s.two && single(s))), of = (key) => good.filter((s) => groupOf(s.cost) === key && (s.pHit > 0 || !s.sure || !s.goalKnown));
    const kept = new Map(), best = new Map();
    for (const s of of("cheap")) { const o = best.get(s.family); if (!o || beats(s, o, s.omen > o.omen ? 0.05 : 0) || (goal.types && s.omen === o.omen && s.cost < o.cost && !beats(o, s, 0.05))) best.set(s.family, s); }
    // a lower grade of Exalted is only listed when it is better at something than the higher one
    const ex = [...best.values()].filter((s) => s.family.startsWith("ex"));
    for (const s of ex) if (ex.some((o) => o.lv > s.lv && o.pHit >= s.pHit && o.avg >= s.avg)) best.delete(s.family);
    kept.set("cheap", [...best.values()].sort(order).slice(0, 3));
    let same = false; // dearer steps were left out because they give about the same
    const shown = [...kept.get("cheap")];
    for (const key of ["mid", "dear"]) {
      const l = [];
      for (const s of of(key).sort((a, b) => a.cost - b.cost)) if (clearly(s, shown)) { l.push(s); shown.push(s); } else if (key === "dear") same = true;
      kept.set(key, l.sort(order));
    }
    kept.set("none", of("none").sort(order).slice(0, 3));
    // under an Ancient bone step the same one with the Preserved bone, as its own card, to compare (Hubi)
    for (const [key, l] of kept) kept.set(key, l.flatMap((s) => {
      const p = s.name.includes("(Ancient ") && found.find((o) => o.name === s.name.replace("(Ancient ", "("));
      return p && !l.includes(p) ? [s, p] : [s];
    }));
    // inside a price group the cheapest step comes first (Hubi 2026-12-24)
    for (const l of kept.values()) l.sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity) || 0);
    const hidden = [...kept.values()].flat().some(tooDear), list = [], groups = [];
    for (const [key, title] of GROUPS) {
      const l = (kept.get(key) || []).filter((s) => S.showDear || !tooDear(s));
      list.push(...l);
      if (l.length || (key === "cheap" && !kept.get("none").length) || (key === "dear" && same && now.potential >= dearFrom(S))) groups.push({ key, title, list: l });
    }
    for (const s of list) s.guess = runeTags.length > 0 && s.approx; // made with assumed weights
    return { list, groups: list.length ? groups : [], hidden, runeTags, found };
  }
  // only the score, with the present ratings
  const scoreOf = (S) => { arrange(S); return evaluate(S, S.mods).score; };
  // the item as it would be with one more mod on it
  const withMod = (S, t, desecrated) => { const n = { ...S, all: [...S.all, desecrated ? { ...t, desecrated: true } : t], desecrated: S.desecrated || desecrated }; arrange(n); return n; };
  // A desecrated mod that is not revealed yet: what the reveal (3 offers, one is taken) could give, and the score with it.
  // Normal mods, and of the desecrate-only ones the Elemental and Chaos hybrid (the others have no rating).
  function reveal(S) {
    if (lockedBy(S) || !(S.veiled.p + S.veiled.s)) return null;
    arrange(S); S.pool = poolFor(S.it.base, S.augIn);
    const gen = S.veiled.p ? "p" : "s", dir = direction(S), rest = { ...S.veiled, [gen]: S.veiled[gen] - 1 };
    const row = (type, list) => {
      const tiers = list.map((t) => { const aim = { ...t, desecrated: true }, mods = [...S.mods, aim]; return { t, aim, mods, after: evaluate(S, mods, dir, rest) }; });
      return { type, tiers: tiers.map(({ t, aim, mods, after }) => ({ t, score: after.score, typical: { list: mods, now: after, aim } })), raw: tiers[0].after.raw, score: tiers[0].after.score };
    };
    const best = (l) => l.sort((a, b) => b.raw - a.raw);
    let rows = best(candidates(S, S.mods, gen).filter((c) => !isAug(c.type)).map((c) => row(c.type, c.tiers)));
    // fire / cold / lightning are one row, as everywhere (Hubi)
    for (const f of FAMILIES) {
      const ele = alike(S, f, rows.filter((r) => f.types.includes(r.type)));
      if (ele.length > 1) rows = best([...rows.filter((r) => !ele.includes(r)), { ...ele[0], tiers: ele[0].tiers.map((x) => ({ ...x, t: { ...x.t, text: x.t.text.replace(f.re, typeof f.row === "function" ? f.row(ele.map((r) => r.type)) : f.row) } })) }]);
    }
    const taken = new Set(S.mods.flatMap((x) => x.gr));
    const hybrids = Object.values(mods).filter((m) => m.d === "desecrated" && m.g === gen && m.lv <= S.it.ilvl && HYBRID_RES.test(m.text) && spawnable(m, S.pool.tags) && !m.gr.some((g) => taken.has(g)))
      .map((m) => row(m.t, [{ key: m.t, gen, text: m.text, m, type: m.t, gr: m.gr, lv: m.lv, tier: null, q: 1, fractured: false, desecrated: true }]));
    if (hybrids.length) {
      const h = best(hybrids)[0];
      h.tiers[0].t = { ...h.tiers[0].t, text: h.tiers[0].t.text.replace(/(Fire|Cold|Lightning) and Chaos/, "Elemental and Chaos") };
      rows = best([...rows, h]);
    }
    return { gen, rows: rows.slice(0, 5), left: S.veiled.p + S.veiled.s - 1 };
  }
  return { tabletPool: (base) => poolFor(base).types, liquids, kindsOf, costOf, withMod, scoreOf, baseShare, needLevel, load, lockedBy, evaluate, reveal, goals, others, instead, steps, direction, themeOf, choicesOf };
}
