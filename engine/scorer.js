// PoE2 item scorer, rules in docs/SCORING.md. Plain ES module, no dependencies,
// runs in Node (tests) and in the app's webview.
import { parseItem, normLine } from "./parser.js";
import { itemPower, socketRule, QUALITY } from "./power.js";

export const CFG = {
  minIlvl: 65, statCap: { local_accuracy_rating: 0.3, accuracy_rating: 0.3 }, offBuildV: -0.07, vOpenRare: 0.35, vOpenMagic: 0.5, offBuildW: 0.15, goodFracW: 0.5, goodFracMul: 1.15, badFracV: -0.3,
  unseenBase: 0.1, res3: 0.4, essTh: 0.9, essPen: 0.8, essCap: 1.6, essPenStat: { "base_movement_velocity_+%": 2.5 }, openMulByClass: { Belt: { p: 0.4, s: 1.0 } }, baseMulByClass: { Belt: 0.5 }, resMulByClass: { Belt: { ele: 1.1, chaos: 1.0 } }, targetQ: 0.95, baseSigClasses: ["Ring", "Amulet"], baseSigMax: 1.0, baseSigR0: 1.5, baseSigR1: 4.5, liftMin: 0.6, liftMax: 1.3, powerWeight: { dps: 0.3, "Body Armour": 0.25, def: 0.15 }, shrinkK: 8, pairBonus: 0, tripleBonus: 0, lowDataN: 50, unknownTierQ: 0.7,
  openRareMul: 0.5, coreModMax: 1.0, coreMax: 3, baseFullM: 0.4, eleFamClasses: ["Wand", "Staff"], eleFamAllW: 0.5,
  topTierW: 0.5, topTierK: 20, lowTierShare: 0.07, weaponFocusMin: 0.77, wantedW: 0.4, wantedMinN: 30, wantedQ: 0.6, suitsLift: 3, suitsMinScore: 0.6,
  leadGap: 0.3, rarityMax: 1.0, rarityFrom: 0.35, rarityFull: 0.7,
};
// poe2db lists weight 1 when it has no data for a mod.
const UNKNOWN_WEIGHT = 1;
// Item Rarity only changes the loot, not how the character works: it is no part of the ideal item and its absence costs
// nothing. On an item that is good without it, it adds a bonus.
const RARITY = "base_item_found_rarity_+%";
const isRarity = (m) => !!m && m.s.some(([k]) => k === RARITY);
// Local "+% armour / evasion / energy shield" stats, alone or combined.
const LOCAL_DEF = /^local_(?!attr).*(armour|evasion|energy_shield|damage_reduction).*_\+%$/;
// "Gain x% of Damage as Extra <element>": on wands and staves the element hardly matters, so they are one family.
const ELE_GAIN = ["fire", "cold", "lightning", "chaos"].map((e) => `non_skill_base_all_damage_%_to_gain_as_${e}`);
const SLOTS = { Rare: [3, 3], Magic: [1, 1], Normal: [0, 0] };
// Prefix / suffix limit change of special jewelry bases (also read from the item's implicit; this is the fallback).
const BASE_SLOT_DELTA = {
  "Dusk Ring": [1, -1], "Dusk Amulet": [1, -1], "Gloam Ring": [-1, 1], "Gloam Amulet": [-1, 1],
  "Penumbra Ring": [2, -2], "Penumbra Amulet": [2, -2], "Tenebrous Ring": [-2, 2], "Tenebrous Amulet": [-2, 2],
  "Twisted Amulet": [-1, 0], "Distorted Amulet": [0, -1], "Lament Amulet": [-1, 0], "Portent Amulet": [0, -1], "Absent Amulet": [-1, -1],
};
const JEWEL_SLOTS = [2, 2];

// Tier quality: mean of the fixed table and the tier's position in this mod's own ladder (n tiers),
// so T3 of a 3-tier mod (its worst) is worth less than T3 of a 10-tier mod.
export function tierQ(t, n) {
  if (!t) return CFG.unknownTierQ;
  const fixed = t <= 4 ? [1, 0.85, 0.7, 0.55][t - 1] : Math.max(0.2, 0.55 - 0.1 * (t - 4));
  if (!n || n < 2) return fixed;
  const rel = Math.max(0.2, 1 - (0.8 * Math.min(t - 1, n - 1)) / (n - 1));
  return (fixed + rel) / 2;
}

const rangesOf = (s) => (s.match(/\(-?[\d.]+--?[\d.]+\)/g) || []).sort().join("");

export function createScorer(data, slim, powerRef = {}, modWeights = {}, targetedList = [], specialData = {}) {
  const mods = slim.mods, bases = slim.bases;
  // Special mods (Genesis Tree, Bloodmarks, jewel desecrated "Lightless"): not targetable, often very expensive.
  // They give 0 points and take no slot from the score; the panel flags them for a manual price check.
  const normKey = (tx) => tx.split("\n").map(normLine).sort().join("|");
  const specialBy = new Map();
  for (const [cls, list] of Object.entries(specialData)) {
    const byName = new Map(), byNorm = new Map();
    for (const [g, n, tx, kind] of list) {
      const k = g + normKey(tx);
      byName.set(k + "|" + n, kind);
      if (!byNorm.has(k)) byNorm.set(k, kind);
    }
    specialBy.set(cls, { byName, byNorm });
  }
  const byName = new Map(), byText = new Map();
  for (const [id, m] of Object.entries(mods)) {
    m.id = id;
    m.norm = m.tx.split("\n").map(normLine).sort().join("|");
    m.ranges = rangesOf(m.tx);
    push(byName, m.g + m.n, m);
    push(byText, m.g + m.norm, m);
  }
  const groupsByClass = new Map();
  const initGroup = (g, build, cls) => {
    g.build = build;
    g.cls = cls;
    g.wCache = new Map();
    g.maxStat = Math.max(...Object.entries(g.stat).filter(([k]) => k !== RARITY).map(([, v]) => v), 1e-9);
    g.maxBase = Math.max(...Object.values(g.base), 1e-9);
    g.pairSet = new Set((g.pairs || []).map((p) => p[0] + "|" + p[1]));
    g.tripleSet = new Set((g.triples || []).map((p) => p.slice(0, 3).join("|")));
    return g;
  };
  // Rare armour: per class and attribute type, only the builds that really wear that type, plus "ALL" (the whole type).
  // Their shares are already blended with the type (tools/build_scoring_data.py), so they need no small-build correction.
  const armourGroups = new Map();
  for (const [key, gs] of Object.entries(data.armour || {})) {
    const [cls, attr] = key.split("|");
    armourGroups.set(key, Object.entries(gs).map(([build, g]) => Object.assign(initGroup(g, build, cls), { attr })));
  }
  // rares of the class behind a group: an armour group's n is only the pieces of one attribute type
  const sizeOf = (g) => g.tot ?? g.n;
  for (const [key, g] of Object.entries(data.groups)) {
    const [build, cls] = key.split("|");
    initGroup(g, build, cls);
    if (!groupsByClass.has(cls)) groupsByClass.set(cls, []);
    groupsByClass.get(cls).push(g);
  }
  // Rings / amulets: a base that is far more common than chance (Gold Ring, Gold Amulet, Solar Amulet: the implicit matters)
  // gets an extra bonus; classes whose base hardly matters (belts) get none. Uses the all-builds base shares.
  const baseSig = new Map();
  for (const cls of CFG.baseSigClasses) {
    const all = groupsByClass.get(cls)?.find((g) => g.build === "ALL");
    if (!all) continue;
    const nb = Object.keys(all.base).length;
    baseSig.set(cls, (base) => {
      const r = (all.base[base] || 0) * nb;
      return Math.max(0, Math.min(1, (r - CFG.baseSigR0) / (CFG.baseSigR1 - CFG.baseSigR0)));
    });
  }
  const poolCache = new Map();
  const attrOf = (base) => (bases[base]?.t || []).find((t) => t.endsWith("_armour") && t !== "body_armour");
  // Key mods (T1/T2 of a build-relevant mod) get a bonus, bigger when the mod is hard to roll (spawn weight).
  // Pages are per class and defence type, or per class only (shields, bucklers, foci).
  const weightPage = (item) => modWeights[`${item.baseClass}|${attrOf(item.base) || "-"}`] || modWeights[`${item.baseClass}|-`] || {};
  // Share of the top characters' items with this mod that have this tier or a worse one (T1 = 1), or null without data.
  const tierData = (m, cls) => groupsByClass.get(cls)?.find((g) => g.build === "ALL")?.tiers?.[m.t]; // [n, share of T1, T2, ...]
  const tierShare = (m, tier, cls) => {
    const d = tierData(m, cls);
    return !d || !tier ? null : d.slice(tier).reduce((a, b) => a + b, 0);
  };
  // Tier quality measured against the tiers top characters wear: a tier most of them have outgrown is worth less.
  // It only ever lowers the fixed value, so new data makes the scoring stricter by itself.
  const topTierQ = (m, tier, n, cls) => {
    const q = tierQ(tier, n), share = tierShare(m, tier, cls);
    if (share === null) return q;
    const count = tierData(m, cls)[0], t = (CFG.topTierW * count) / (count + CFG.topTierK); // few items = less trust
    return Math.min(q, (1 - t) * q + t * share);
  };
  // Which roll weights behind the score are not known: "all" (no real weight for the whole item type), or the texts of the
  // item's key mods without one. Weights only change the key mod bonus, so an unknown weight on any other mod doesn't matter.
  // Jewels don't use roll weights.
  function weightsUnknownFor(item, modsV) {
    if (item.baseClass === "Jewel") return null;
    const page = weightPage(item);
    if (Object.values(page).every((w) => w === UNKNOWN_WEIGHT)) return "all";
    const list = modsV.filter((x) => x.core > 0 && page[x.pm.match?.id] === UNKNOWN_WEIGHT).map((x) => x.pm.lines.join(" / "));
    return list.length ? list : null;
  }
  const coreBonusOf = (w, q, weight) => {
    if (w < 0.75 || q < 0.85) return 0;
    const r = weight && weight !== UNKNOWN_WEIGHT ? Math.max(1, Math.min(10, 1000 / weight)) : 1;
    return Math.min(CFG.coreModMax, 0.4 * (1 + Math.log2(r)) * w);
  };

  function spawnable(m, tags) {
    for (const [tag, w] of m.sw) if (tags.has(tag)) return w > 0;
    return false;
  }

  // Mods that can roll on this base (natural affixes), grouped by mod type, tiers sorted best first.
  function poolFor(base) {
    if (poolCache.has(base)) return poolCache.get(base);
    const tags = new Set(bases[base]?.t || []);
    const types = new Map();
    for (const m of Object.values(mods)) {
      if (!(m.d === "item" || (m.d === "misc" && tags.has("jewel"))) || !spawnable(m, tags)) continue;
      if (!types.has(m.t)) types.set(m.t, []);
      types.get(m.t).push(m);
    }
    for (const l of types.values()) l.sort((a, b) => b.lv - a.lv);
    const pool = { base, cls: bases[base]?.c, tags, types, ideal: new Map(), ess: new Map() };
    poolCache.set(base, pool);
    return pool;
  }

  function matchMod(pm, pool) {
    const norm = pm.lines.map(normLine).sort().join("|");
    const rng = rangesOf(pm.lines.join("\n"));
    let cands = (byName.get(pm.gen + pm.name) || []).filter((m) => m.norm === norm);
    if (!cands.length) cands = byText.get(pm.gen + norm) || [];
    if (!cands.length) return null;
    const score = (m) => (m.ranges === rng ? 2 : 0) + (pool.types.get(m.t)?.includes(m) ? 1 : 0) + (m.n === pm.name ? 1 : 0);
    return cands.reduce((a, b) => (score(b) > score(a) ? b : a));
  }

  // Kind of a special mod, or null. A mod that also rolls normally on the base (same text, and same name when
  // the copy has names) is not special.
  function specialKind(pm, cls, pool) {
    const sp = specialBy.get(cls);
    if (!sp) return null;
    const k = pm.gen + pm.lines.map(normLine).sort().join("|");
    const named = pm.name ? sp.byName.get(k + "|" + pm.name) : null;
    const kind = named || sp.byNorm.get(k);
    if (!kind) return null;
    const normal = (byText.get(k) || []).some((m) => pool.types.get(m.t)?.includes(m) && (!named || m.n === pm.name));
    return normal ? null : kind;
  }

  const alias = data.alias || {};
  // an alias may be one stat or a list (hybrid mods count for several stats): the shares add up (the mod's w is capped at 1)
  const aliasList = (id) => { const a = alias[id]; return a === undefined ? [id] : Array.isArray(a) ? a : [a]; };
  const aliasKey = (id) => { const a = alias[id]; return Array.isArray(a) ? a[0] : a; };
  // Lift (top-item share / share expected from real roll weights) of the class: sought-after mods are worth
  // a bit more, mods that are common only because they roll often a bit less.
  const liftOf = new Map();
  for (const [key, g] of Object.entries(data.groups)) if (key.startsWith("ALL|") && g.lift) liftOf.set(key.slice(4), g.lift);
  let curLift = null;
  const liftF = (t) => {
    const l = curLift?.[t];
    return l === undefined ? 1 : Math.min(CFG.liftMax, Math.max(CFG.liftMin, Math.sqrt(l)));
  };
  // Hybrid res (e.g. lightning_and_chaos) have no lift of their own: use the lift of their elemental part.
  const liftType = (m) => {
    if (m.lt === undefined) {
      const h = m.s.find((x) => Array.isArray(alias[x[0]]));
      const el = h && h[0].split("_and_")[0];
      m.lt = el ? el[0].toUpperCase() + el.slice(1) + "Resistance" : m.t;
    }
    return curLift?.[m.t] === undefined ? m.lt : m.t;
  };
  // weight of mod m in group g (groups are per class, so the class lift is fixed per group and the value can be kept)
  const wOf = (m, g) => {
    let w = g.wCache.get(m);
    if (w === undefined) g.wCache.set(m, (w = weightOf(m, g)));
    return w;
  };
  // Best roll of a stat within a mod family, and among the mods that give only that stat.
  const famTop = new Map(), pureTop = new Map();
  for (const m of Object.values(mods)) {
    if (m.d !== "item") continue;
    for (const [k, , max] of m.s) {
      const key = m.t + "|" + k;
      famTop.set(key, Math.max(famTop.get(key) || 0, max));
      if (m.s.length === 1) pureTop.set(k, Math.max(pureTop.get(k) || 0, max));
    }
  }
  const isHybridDef = (m) => m.s.length > 1 && m.s.some(([k]) => LOCAL_DEF.test(k));
  const isEleGain = (m, cls) => CFG.eleFamClasses.includes(cls) && m.s.some(([k]) => ELE_GAIN.includes(k));
  const eleGainShare = (g) => Math.min(1, ELE_GAIN.reduce((a, k) => a + (g.stat[k] || 0), 0) / g.maxStat);
  function weightOf(m, g) {
    if (isRarity(m)) return 0; // see rarityBonus in scoreInGroup
    // A hybrid defence mod rolls much lower values than the pure mods, so each stat counts for the part of the pure roll it gives.
    if (isHybridDef(m))
      return Math.min(1, m.s.reduce((a, [k]) => a + Math.min(1, (g.stat[k] || 0) / g.maxStat) * (pureTop.has(k) ? Math.min(1, famTop.get(m.t + "|" + k) / pureTop.get(k)) : 0), 0));
    const w = Math.min(1, liftF(liftType(m)) * Math.max(0, ...m.s.map((s) => Math.min(CFG.statCap[s[0]] ?? 1, aliasList(s[0]).reduce((a, t) => a + (g.stat[t] || 0), 0) / g.maxStat))));
    if (!isEleGain(m, g.cls)) return w;
    const all = groupsByClass.get(g.cls).find((x) => x.build === "ALL");
    return Math.max(w, eleGainShare(g), CFG.eleFamAllW * eleGainShare(all));
  }

  // Ideal sum: top-N prefix + top-N suffix weights, one per mod group.
  function idealFor(g, pool, nP, nS) {
    const key = `${g.build}|${nP}|${nS}`;
    if (!pool.ideal.has(key)) pool.ideal.set(key, calcIdeal(g, pool, nP, nS));
    return pool.ideal.get(key);
  }
  function calcIdeal(g, pool, nP, nS) {
    const best = { p: [], s: [] };
    const entry = (m) => ({ w: wOf(m, g), gr: m.gr.join(","), al: isEleGain(m, g.cls) ? "ele_gain" : m.s.map((s) => aliasKey(s[0])).find(Boolean) });
    for (const list of pool.types.values()) best[list[0].g].push(entry(list[0]));
    // An aliased stat (e.g. elemental res) or mod family fills at most 2 slots of the ideal item.
    const top = (arr, n) => {
      const seen = new Set(), alCount = {}, out = [];
      for (const x of arr.sort((a, b) => b.w - a.w)) {
        if (seen.has(x.gr) || (x.al && (alCount[x.al] || 0) >= 2)) continue;
        seen.add(x.gr); out.push(x.w);
        if (x.al) alCount[x.al] = (alCount[x.al] || 0) + 1;
        if (out.length === n) break;
      }
      return out.reduce((a, b) => a + b, 0);
    };
    const natural = [top(best.p, nP), top(best.s, nS)];
    // Some of the most wanted mods only come from an essence or alloy: the ideal item may have one of them.
    let ideal = natural;
    for (const e of targetedList) {
      const m = mods[e.id];
      if (!m || e.kind === "liquid" || !e.cls.includes(pool.cls) || (e.base && e.base !== pool.base)) continue;
      const withE = m.g === "p" ? [top([...best.p, entry(m)], nP), natural[1]] : [natural[0], top([...best.s, entry(m)], nS)];
      if (withE[0] + withE[1] > ideal[0] + ideal[1]) ideal = withE;
    }
    return ideal;
  }

  function ilvlFactor(g, pool, ilvl) {
    const core = [...pool.types.values()].map((l) => ({ l, w: wOf(l[0], g) })).sort((a, b) => b.w - a.w).slice(0, 3);
    if (!core.length) return 1;
    let sum = 0;
    for (const { l } of core) {
      const idx = l.findIndex((m) => m.lv <= ilvl);
      sum += idx < 0 ? 0 : tierQ(idx + 1, l.length);
    }
    return sum / core.length;
  }

  const rollAdj = (pm) => (pm.tier ? (pm.roll - 0.5) * 0.1 : 0);
  function modValue(pm, w, pool) {
    if (pm.fractured && w < CFG.offBuildW) return CFG.badFracV;
    if (w < CFG.offBuildW) return CFG.offBuildV;
    const n = pm.match && pool.types.get(pm.match.t)?.length;
    let v = w * ((pm.match ? topTierQ(pm.match, pm.tier, n, pool.cls) : tierQ(pm.tier, n)) + rollAdj(pm));
    if (pm.fractured && w >= CFG.goodFracW) v *= CFG.goodFracMul;
    return v;
  }

  // class-specific multiplier for resistance mods (belts: elemental a bit more than chaos)
  function resMulOf(rm, s) {
    const ks = s.flatMap((q) => aliasList(q[0]));
    return ks.includes("pseudo_elemental_resistance") ? rm.ele : ks.includes("base_chaos_damage_resistance_%") ? rm.chaos : 1;
  }
  const vOpenOf = (rg, g) => (g === "p" ? rg.vOpenP : rg.vOpenS);

  function essentialsOf(g, pool) {
    if (!pool.ess.has(g.build)) {
      const canRoll = (k) => [...pool.types.values()].some((l) => l[0].s.some((q) => aliasList(q[0]).includes(k)));
      pool.ess.set(g.build, Object.entries(g.stat).filter(([k, v]) => v / g.maxStat >= CFG.essTh && k !== RARITY && canRoll(k)).map(([k]) => k));
    }
    return pool.ess.get(g.build);
  }

  function scoreInGroup(item, g, pool) {
    const isMagic = item.rarity !== "Rare";
    const [nP, nS] = item.slots;
    const vOpen = item.corrupted ? 0 : isMagic ? CFG.vOpenMagic : CFG.vOpenRare * CFG.openRareMul;
    const modsV = item.mods.map((pm) => {
      const w = pm.match ? wOf(pm.match, g) : 0;
      const v = modValue(pm, w, pool);
      return { pm, w, v, v1: v };
    });
    // a third (or more) elemental resistance is worth much less: top items rarely have three
    const isEleMod = (m) => m.s.some((q) => aliasList(q[0]).includes("pseudo_elemental_resistance"));
    const rm = CFG.resMulByClass[item.baseClass];
    if (rm) for (const x of modsV) { if (!x.pm.match || x.v <= 0) continue; x.v *= resMulOf(rm, x.pm.match.s); }
    for (const x of modsV) x.v0 = x.v;
    modsV.filter((x) => x.pm.match && isEleMod(x.pm.match)).sort((a, b) => b.v - a.v).slice(2).forEach((x) => { x.v *= CFG.res3; });
    const [idealP, idealS] = idealFor(g, pool, nP, nS);
    const ideal = Math.max(idealP + idealS, 1e-6);
    // Rarity: up to an average ideal mod each, by its tier and by how good the other mods are (nothing on a bad item).
    const rar = modsV.filter((x) => isRarity(x.pm.match));
    if (rar.length) {
      const slots = nP + nS, rest = modsV.reduce((a, x) => a + (rar.includes(x) ? 0 : x.v), 0) / (ideal * Math.max(1, slots - rar.length) / slots);
      const f = Math.max(0, Math.min(1, (rest - CFG.rarityFrom) / (CFG.rarityFull - CFG.rarityFrom)));
      for (const x of rar) {
        x.rarity = f;
        x.v = x.v0 = x.v1 = CFG.rarityMax * f * (ideal / slots) * (topTierQ(x.pm.match, x.pm.tier, pool.types.get(x.pm.match.t)?.length, pool.cls) + rollAdj(x.pm));
      }
    }
    // essential stats: on (nearly) every top item of the group, so missing one is a penalty
    const essList = isMagic || item.baseClass === "Jewel" ? [] : essentialsOf(g, pool);
    const haveCnt = new Map();
    for (const pm of item.mods) if (pm.match) for (const q of pm.match.s) for (const t of aliasList(q[0])) haveCnt.set(t, (haveCnt.get(t) || 0) + 1);
    // one entry per missing mod: "Adds X to Y Damage" has two stats (min and max), but it is one mod
    const missMods = new Map();
    for (const k of essList) {
      if (haveCnt.get(k) > 0) continue;
      const m = [...pool.types.values()].find((l) => l[0].s.some((q) => aliasList(q[0]).includes(k)))?.[0];
      if (!missMods.has(m?.t ?? k)) missMods.set(m?.t ?? k, { k, text: m ? clean(m.tx) : k });
    }
    const miss = [...missMods.values()].map((x) => x.k);
    const missPen = miss.reduce((a, k) => a + (CFG.essPenStat[k] || 0), 0) + Math.min(CFG.essCap, CFG.essPen * miss.filter((k) => !CFG.essPenStat[k]).length);
    // A tier almost no top item has (e.g. T6 movement speed) is close to not having the stat at all: it gets that share of the penalty.
    let lowPen = 0;
    const low = [];
    if (essList.length) for (const x of modsV) {
      const pen = x.pm.match ? Math.max(0, ...x.pm.match.s.map(([k]) => (essList.includes(k) && CFG.essPenStat[k]) || 0)) : 0;
      const share = pen ? tierShare(x.pm.match, x.pm.tier, item.baseClass) : null;
      if (share === null || share >= CFG.lowTierShare) continue;
      lowPen += pen * (1 - share / CFG.lowTierShare);
      low.push(x.pm.lines.join(" / "));
    }
    let coreSum = 0;
    if (!isMagic && item.baseClass !== "Jewel") {
      const wp = weightPage(item);
      // the plain tier value decides what a key mod is (T1 / T2), incl. what the slot rules above did to the mod
      const coreQ = (x) => (tierQ(x.pm.tier, x.pm.match && pool.types.get(x.pm.match.t)?.length) + rollAdj(x.pm)) * (x.v / x.v1) * (x.pm.fractured ? CFG.goodFracMul : 1);
      for (const x of modsV) { x.core = x.v <= 0 ? 0 : coreBonusOf(x.w, coreQ(x), wp[x.pm.match?.id]); coreSum += x.core; }
    }
    // An open slot is worth a share of an average ideal mod for this build, so it scales with the build's data.
    // Per side: a prefix slot is worth a share of the ideal prefixes, a suffix slot of the ideal suffixes (equal on normal 3/3 items).
    const unit = ideal / Math.max(1, nP + nS);
    const unitP = nP ? idealP / nP : unit, unitS = nS ? idealS / nS : unit;
    const vOpenU = vOpen * unit;
    const om = CFG.openMulByClass[item.baseClass] || { p: 1, s: 1 };
    const vOpenP = vOpen * unitP * om.p, vOpenS = vOpen * unitS * om.s;
    const unrevV = (item.unrevealed.p * unitP + item.unrevealed.s * unitS) * CFG.vOpenRare;
    const filledV = modsV.reduce((a, x) => a + x.v, 0);
    const sumV = filledV + item.open.p * vOpenP + item.open.s * vOpenS + unrevV;
    const M = Math.min(1, sumV / ideal);
    const B = g.base[item.base] ? g.base[item.base] / g.maxBase : CFG.unseenBase;
    const fams = [...new Set(item.mods.filter((m) => m.match).map((m) => m.match.t))].sort();
    let C = 0;
    if (!isMagic) {
      for (let i = 0; i < fams.length && C < CFG.pairBonus; i++)
        for (let j = i + 1; j < fams.length; j++) if (g.pairSet.has(fams[i] + "|" + fams[j])) { C = CFG.pairBonus; break; }
      outer: for (let i = 0; i < fams.length; i++)
        for (let j = i + 1; j < fams.length; j++)
          for (let k = j + 1; k < fams.length; k++)
            if (g.tripleSet.has([fams[i], fams[j], fams[k]].join("|"))) { C = CFG.tripleBonus; break outer; }
    }
    // score = clamp(mw * M + fixed)
    let mw, fixed, modW, bb;
    const coreBonus = Math.min(CFG.coreMax, coreSum);
    if (isMagic) {
      const L = ilvlFactor(g, pool, item.ilvl);
      mw = 5.5; fixed = 10 * (0.25 * B + 0.2 * L); modW = 0.55; bb = 10 * 0.25 * B;
    } else {
      bb = item.baseClass === "Jewel" ? 0 : g.base[item.base] ? -0.5 + 1.5 * B : -0.5;
      bb *= CFG.baseMulByClass[item.baseClass] ?? 1;
      bb += (baseSig.get(item.baseClass)?.(item.base) || 0) * CFG.baseSigMax;
      // On jewellery a good base is only worth its bonus when the mods are good too.
      if (bb > 0 && CFG.baseSigClasses.includes(item.baseClass)) bb *= Math.max(0, Math.min(1, filledV / ideal / CFG.baseFullM));
      mw = 9; fixed = bb + C + coreBonus - missPen - lowPen; modW = 0.9;
    }
    const score = Math.max(0, Math.min(10, mw * M + fixed));
    return { g, score, M, B, C, ideal, sumV, modsV, vOpen: vOpenU, vOpenP, vOpenS, unrevV, unit, mw, fixed, modW, bb, coreSum, coreBonus, missPen, lowPen, low, missList: [...missMods.values()].map((x) => x.text) };
  }

  const ELE_RES = new Set(["base_fire_damage_resistance_%", "base_cold_damage_resistance_%", "base_lightning_damage_resistance_%"]);

  // ctx: { disp, score, pts, sim, real, now }: score / sim are for one build, now / real for the item. sim and real(removed mod or null, [added mods]) is the score the changed item would really get:
  // the hypothetical item goes through the very same evaluate() as a real one, so a prediction cannot drift from the result.
  function suggest(item, ctx, pool) {
    if (item.corrupted) return null;
    const { disp: r, pts, sim } = ctx;

    // Candidate mods (best tier the item level allows) for one target slot / mod.
    const collect = (target) => {
      const out = [];
      const rem = target.open ? null : target.pm;
      const taken = new Set(item.mods.filter((m) => m.match && m !== target.pm).flatMap((m) => m.match.gr));
      for (const list of pool.types.values()) {
        if (list[0].g !== target.gen || list[0].gr.some((x) => taken.has(x))) continue;
        const idx = list.findIndex((m) => m.lv <= item.ilvl);
        if (idx < 0) continue;
        const m = list[idx];
        if (wOf(m, r.g) < CFG.offBuildW && !isRarity(m)) continue;
        // it has to help this build, and the item's own score too (the shown number is always the item's new score)
        if (sim(rem, [m]) - ctx.score < 0.05) continue;
        const newScore = ctx.real(rem, [m]);
        if (newScore - ctx.now < 0.05) continue;
        const ele = m.s.length === 1 && ELE_RES.has(m.s[0][0]);
        out.push({ text: clean(m.tx), tier: idx + 1, w: wOf(m, r.g), newScore, gen: target.gen, ele, _m: m, _rem: rem });
      }
      return out;
    };
    const tiersFor = (c, others = []) => pool.types.get(c._m.t).map((m, i) => ({ m, i })).filter(({ m }) => m.lv <= item.ilvl)
      .map(({ m, i }) => { const newScore = ctx.real(c._rem, [m, ...others]); return { id: m.id, tier: i + 1, text: clean(m.tx), gain: newScore - ctx.now, newScore }; });
    // fire / cold / lightning resistance are worth the same: show them as one row.
    const merge = (cands, n = ctx.n ?? 3) => {
      const isEleRow = (c) => c.ele || /to all Elemental Resistances/.test(c.text || "");
      const eleRows = cands.filter(isEleRow);
      let m = cands;
      if (eleRows.length > 1) {
        const byGen = {};
        for (const c of eleRows) if (!byGen[c.gen] || c.newScore > byGen[c.gen].newScore) byGen[c.gen] = c;
        m = cands.filter((c) => !isEleRow(c));
        for (const c of Object.values(byGen)) {
          const which = elementsOf(eleRows.filter((x) => x.gen === c.gen));
          m.push(which.length > 1 ? { ...c, text: eleText(c.text, which), which } : c);
        }
      }
      m.sort((a, b) => b.newScore - a.newScore);
      return topWithRes(m, n).map(({ ele, which, _m, _rem, ...c }) => {
        const tiers = tiersFor({ _m, _rem });
        return { ...c, tiers: which ? tiers.map((x) => ({ ...x, text: eleText(x.text, which) })) : tiers };
      });
    };
    const weakestMod = () => {
      if (ctx.forceWeakest) {
        const x = r.modsV.find((y) => y.pm === ctx.forceWeakest);
        return x ? { v: x.v, pm: x.pm, gen: x.pm.gen } : null;
      }
      let t = null;
      for (const x of r.modsV) if (!x.pm.fractured && (!t || x.v < t.v)) t = { v: x.v, pm: x.pm, gen: x.pm.gen };
      return t;
    };

    const openTargets = ["p", "s"].filter((g) => item.open[g] > 0).map((gen) => ({ open: true, gen }));
    if (!openTargets.length) {
      const t = weakestMod();
      if (!t) return null;
      // No open slot: every replaceable mod is tried (not only the weakest); the best candidate per mod, best rows first.
      const rows = [];
      let noBetter = null;
      for (const x of r.modsV) {
        if (x.pm.fractured) continue;
        const best = merge(collect({ v: x.v, pm: x.pm, gen: x.pm.gen }), 1)[0];
        if (best) rows.push({ ...best, target: x.pm.lines.join(" / "), targetPoints: pts(x.v) });
        else if (x.pm === t.pm) noBetter = x.pm.lines.join(" / ");
      }
      rows.sort((a, b) => b.newScore - a.newScore);
      const seen = new Set();
      const uniq = rows.filter((c) => !seen.has(c.gen + c.text) && seen.add(c.gen + c.text));
      return { weakest: t.pm.lines.join(" / "), weakestPoints: pts(t.v), replacements: uniq, anyTarget: true, replace: null, both: null, noBetter };
    }

    // Open slots: fill first; a replacement is offered only if it beats the best fill.
    const fillAll = openTargets.flatMap((t) => collect(t));
    const fill = merge(fillAll);
    let replace = null;
    const wt = weakestMod();
    if (wt) {
      const rep = merge(collect(wt));
      if (rep.length && (ctx.noGate || !fill.length || rep[0].newScore > fill[0].newScore + 0.05))
        replace = { weakest: wt.pm.lines.join(" / "), weakestPoints: pts(wt.v), replacements: rep };
    }
    // Two (or more) open slots: best pair filled together.
    let both = null;
    const nOpen = item.open.p + item.open.s;
    if (nOpen >= 2 && fillAll.length >= 2) {
      const top = (gen) => fillAll.filter((c) => c.gen === gen).sort((a, b) => b.newScore - a.newScore).slice(0, 8);
      const combos = [];
      if (item.open.p >= 1 && item.open.s >= 1) combos.push([top("p"), top("s")]);
      if (item.open.p >= 2) combos.push([top("p"), top("p")]);
      if (item.open.s >= 2) combos.push([top("s"), top("s")]);
      for (const [A, B] of combos)
        for (const c1 of A)
          for (const c2 of B) {
            if (c1 === c2 || c1._m.gr.some((x) => c2._m.gr.includes(x))) continue;
            const sc = ctx.real(null, [c1._m, c2._m]);
            if (!both || sc > both.score) both = { score: sc, _c: [c1, c2] };
          }
      // a pair is only worth showing if it beats the best single fill
      if (both && fill.length && both.score <= fill[0].newScore) both = null;
      // each mod of the pair per tier, with the other one at its best tier
      if (both) {
        const { score, _c } = both, name = (c, tx) => (c.ele ? eleText(tx, elementsOf(fillAll.filter((x) => x.gen === c.gen))) : tx);
        both = { score, picks: _c.map((c, i) => ({ text: name(c, c.text), gen: c.gen, tier: c.tier,
          tiers: tiersFor(c, [_c[1 - i]._m]).map((x) => ({ ...x, text: name(c, x.text) })) })) };
      }
    }
    return { weakest: "(open slot)", weakestPoints: pts((r.vOpenP + r.vOpenS) / 2), replacements: fill, replace, both };
  }

  // Perfect Essences / Alloys: a random modifier is removed and a guaranteed one added. For each applicable craft the
  // outcome is averaged over every modifier that could be removed ("avg"); "best" is the lucky case.
  function targetedFor(item, variants, pool, curScore) {
    if (item.corrupted || item.rarity !== "Rare" || !targetedList.length) return null;
    const cls = item.baseClass;
    const taken = new Set(item.mods.filter((m) => m.match).flatMap((m) => m.match.gr));
    const usedGen = { p: item.unrevealed.p, s: item.unrevealed.s };
    for (const pm of item.mods) usedGen[pm.gen]++;
    const map = new Map();
    // headline numbers are for the best build (the one the score belongs to); another build only wins if the best build gains nothing
    const prio = (e) => (e.main && e.gBest >= 0.3 ? 100 : 0) + e.gAvg;
    // Alloys work on any item level (they only raise the required level of the item); Perfect Essences are kept to the level of their mod
    for (const e of targetedList) {
      const m = mods[e.id];
      if (!m || !e.cls.includes(cls) || (e.base && e.base !== item.base) || (e.kind !== "alloy" && item.ilvl > 0 && item.ilvl < Math.max(e.lv, m.lv)) || m.gr.some((x) => taken.has(x))) continue;
      variants.forEach((v, vi) => {
        const { disp, sim } = v.ctx;
        if (wOf(m, disp.g) < CFG.offBuildW) return;
        const outs = [];
        for (const x of disp.modsV) {
          if (x.pm.fractured) continue;
          const room = usedGen[m.g] - (x.pm.gen === m.g ? 1 : 0) < item.slots[m.g === "p" ? 0 : 1];
          if (!room) continue;
          outs.push({ sc: sim(x.pm, [m]), pm: x.pm });
        }
        if (!outs.length) return;
        const avg = outs.reduce((a, o) => a + o.sc, 0) / outs.length;
        const bestO = outs.reduce((a, o) => (o.sc > a.sc ? o : a));
        const base = v.ctx.score;
        const entry = { build: v.label, base, main: vi === 0, gAvg: avg - base, gBest: bestO.sc - base, best: bestO.sc, removes: bestO.pm.lines.join(" / "), pImprove: outs.filter((o) => o.sc > base + 0.05).length / outs.length, n: outs.length };
        const k = e.name + "|" + e.id;
        const old = map.get(k);
        if (!old) map.set(k, { name: e.name, kind: e.kind, text: clean(m.tx), gen: m.g, builds: [entry], ...entry });
        else { old.builds.push(entry); if (prio(entry) > prio(old)) Object.assign(old, entry, { builds: old.builds }); }
      });
    }
    const out = [...map.values()].filter((x) => x.main && x.gBest >= 0.3)
      .sort((a, b) => b.base + b.gAvg - (a.base + a.gAvg)).slice(0, 3)
      .map((x) => ({ name: x.name, kind: x.kind, text: x.text, gen: x.gen, avg: cap10(x.base + x.gAvg), best: cap10(x.base + x.gBest), build: x.build, removes: x.removes,
        pImprove: +x.pImprove.toFixed(2), n: x.n, builds: x.builds.sort((a, b) => b.gAvg - a.gAvg).map((b) => ({ build: b.build, avg: cap10(b.base + b.gAvg), best: cap10(b.base + b.gBest) })) }));
    return out.length ? out : null;
  }

  // Desecration (Abyssal Bone): a desecrated mod goes to an open slot, otherwise a random mod of that type is removed
  // first. Omens: Sinistral / Dextral Necromancy force prefix / suffix; Liege / Sovereign / Blackblooded guarantee one
  // Amanamu / Ulaman / Kurgal mod among the offered options (weapons and jewellery only). The reveal offers OPTIONS = 3 mods; the best is taken.
  const LORD_OMEN = { Amanamu: "Omen of the Liege", Ulaman: "Omen of the Sovereign", Kurgal: "Omen of the Blackblooded" };
  const LORD_CLASSES = new Set(["Ring", "Amulet", "Belt", "Bow", "Crossbow", "Dagger", "Staff", "Warstaff", "TrapTool", "Wand", "Sceptre", "Spear", "Talisman", "One Hand Mace", "One Hand Sword", "Two Hand Mace", "Two Hand Sword"]);
  const desList = Object.entries(mods).filter(([, m]) => m.d === "desecrated" && m.tx && (m.g === "p" || m.g === "s"))
    .map(([id, m]) => ({ id, m, lord: (id.match(/Amanamu|Kurgal|Ulaman/) || [])[0] || null }));
  const OPTIONS = 3;
  // expected best of k random picks (without replacement) from values (any order)
  const eMaxK = (vals, k) => {
    const v = vals.slice().sort((a, b) => b - a), n = v.length;
    k = Math.min(k, n);
    if (!k) return -Infinity;
    let tot = 0, c = 1; // P(max is i-th best) = C(n-i, k-1) / C(n, k)
    const comb = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1); return r; };
    for (let i = 1; i <= n - k + 1; i++) tot += v[i - 1] * comb(n - i, k - 1) / comb(n, k);
    return tot + 0 * c;
  };
  // Score of a candidate mod at each tier the item level allows. Tiers above the item level are left out, the rest keep
  // their real number (an ilvl 80 item starts at T2 when T1 needs 82). Desecrated-only mods have a single tier: no list.
  function tiersOf(m, scoreOf, ilvl, pool) {
    const list = pool.types.get(m.t);
    if (!list || list.length < 2 || m.d === "desecrated") return null;
    return list.map((x, i) => ({ x, i })).filter(({ x }) => x.lv <= ilvl)
      .map(({ x, i }) => ({ id: x.id, tier: i + 1, text: clean(x.tx), score: round1(scoreOf(x)) }));
  }
  function desecrateFor(item, variants, pool, curScore) {
    const cls = item.baseClass;
    if (item.corrupted || item.rarity !== "Rare" || item.unrevealed.p + item.unrevealed.s > 0 || [...item.mods, ...item.special].some((m) => m.desecrated || m.special === "desecrated")) return null;
    const lordOk = LORD_CLASSES.has(cls);
    // Plain bones can reveal ANY mod that could normally roll on the item (both types, best reachable tier) as well as the
    // desecrated-only mods; only the Amanamu / Kurgal / Ulaman mods are suffix-only.
    const normal = [];
    for (const list of pool.types.values()) {
      const m = list.find((x) => x.lv <= item.ilvl);
      if (m && (m.g === "p" || m.g === "s")) normal.push({ id: m.id, m, lord: null });
    }
    // Jewels: one of the three offered mods is a desecrated-only one ("Lightless" / "of the Abyss"). Those are special mods
    // that are not scored, so only the other two count.
    const jewel = cls === "Jewel", options = jewel ? OPTIONS - 1 : OPTIONS;
    const cands = jewel ? normal : [...desList.filter(({ m }) => spawnable(m, pool.tags) && item.ilvl >= m.lv), ...normal];
    if (!cands.length) return null;
    const usedGen = { p: item.unrevealed.p, s: item.unrevealed.s };
    for (const pm of item.mods) usedGen[pm.gen]++;
    const rows = new Map();
    const prio = (e) => (e.main && e.gBest >= 0.3 ? 100 : 0) + e.gAvg;
    variants.forEach((v, vi) => {
      const { disp, sim } = v.ctx;
      const base = v.ctx.score;
      const removable = (g) => disp.modsV.filter((x) => !x.pm.fractured && x.pm.gen === g);
      for (const lord of [null, ...(lordOk ? ["Amanamu", "Ulaman", "Kurgal"] : [])]) {
        // outcome types this bone (+ lord omen) can produce
        const possible = ["p", "s"].filter((g) => cands.some((c) => c.m.g === g && (lord ? c.lord === lord : !c.lord)));
        // no forcing omen: an open slot of a possible type takes the mod; otherwise a random mod of a possible type is removed
        const openPossible = possible.filter((g) => item.open[g] > 0);
        const plainGens = openPossible.length ? openPossible : possible;
        for (const force of [null, "p", "s"]) {
          const gens = force ? possible.filter((g) => g === force) : plainGens;
          if (!gens.length) continue;
          // a forcing omen that changes nothing is not shown
          if (force && plainGens.length === 1 && plainGens[0] === force) continue;
          let sumAvg = 0, best = -Infinity, bestC = null, bestX = null, removes = "", lordBest = { score: -Infinity, text: "" };
          for (const g of gens) {
            const rem = item.open[g] > 0 ? [null] : removable(g);
            if (!rem.length) continue;
            let gAvg = 0;
            for (const x of rem) {
              const taken = new Set(item.mods.filter((m) => m.match && m !== x?.pm).flatMap((m) => m.match.gr));
              const opts = cands.filter((c) => c.m.g === g && (!c.lord || c.lord === lord) && !c.m.gr.some((q) => taken.has(q))); // a plain bone never offers lord mods
              if (!opts.length) continue;
              const val = new Map(opts.map((c) => [c, sim(x && x.pm, [c.m])]));
              let e;
              if (!lord) e = eMaxK(opts.map((c) => val.get(c)), options);
              else {
                const L = opts.filter((c) => c.lord === lord);
                if (!L.length) continue;
                e = 0;
                for (const c of L) {
                  const rest = opts.filter((o) => o !== c).map((o) => val.get(o)).sort((a, b) => b - a);
                  const n = rest.length, k = Math.min(OPTIONS - 1, n), x0 = val.get(c);
                  let t = 0;
                  if (!k) t = x0;
                  else if (k === 1) t = rest.reduce((a, w) => a + Math.max(w, x0), 0) / n;
                  else for (let j = 1; j <= n - 1; j++) t += Math.max(rest[j - 1], x0) * (n - j) / ((n * (n - 1)) / 2);
                  e += t;
                }
                e /= L.length;
              }
              gAvg += e / rem.length;
              // lucky case: the best of all the mods that can be offered (with a lord omen two of the three are still ordinary ones)
              for (const c of opts) if (c.lord && val.get(c) > lordBest.score) lordBest = { score: val.get(c), text: clean(c.m.tx) };
              for (const c of opts) if (val.get(c) > best) { best = val.get(c); bestC = c; bestX = x; removes = x ? x.pm.lines.join(" / ") : ""; }
            }
            sumAvg += gAvg / gens.length;
          }
          if (best === -Infinity) continue;
          const key = (lord || "") + "|" + (force || "");
          const entry = { build: v.label, base, main: vi === 0, tiers: vi === 0 ? tiersOf(bestC.m, (m) => sim(bestX && bestX.pm, [m]), item.ilvl, pool) : null, gAvg: sumAvg - base, gBest: best - base, text: clean(bestC.m.tx), gen: bestC.m.g, removes, force, lord, lordBest };
          const old = rows.get(key);
          if (!old) rows.set(key, { ...entry, builds: [entry] });
          else { old.builds.push(entry); if (prio(entry) > prio(old)) Object.assign(old, { ...entry, builds: old.builds }); }
        }
      }
    });
    const boneOf = (c) => (["Ring", "Amulet", "Belt"].includes(c) ? "Collarbone" : c === "Jewel" ? "Cranium" : c === "Quiver" || LORD_CLASSES.has(c) ? "Jawbone" : "Rib");
    const label = (r) => [boneOf(cls), r.lord && (r.lords || [r.lord]).map((l) => LORD_OMEN[l].replace("Omen of the ", "")).join(" / ").replace(/^/, "Omen of the "), r.force === "p" ? "Omen of Sinistral Necromancy" : r.force === "s" ? "Omen of Dextral Necromancy" : null].filter(Boolean);
    // Lord omens whose best outcome is a resistance mod of about the same value are one row (the element does not matter)
    // A lord omen takes one of the three offered mods, so with weak lord mods it lowers the average. It is only worth its price
    // when the average or the lucky case is better than without it.
    // The same goes for Sinistral / Dextral Necromancy (e.g. it can push a mod off although the other side has a free slot):
    // every omen row has to beat the rows that do the same with fewer omens.
    const omenHelps = (x) => [x.lord && "|" + (x.force || ""), x.force && (x.lord || "") + "|", (x.lord || x.force) && "|"]
      .map((k) => k && rows.get(k)).every((y) => !y || x.base + x.gAvg > y.base + y.gAvg + 0.05 || x.base + x.gBest > y.base + y.gBest + 0.05);
    const all0 = [...rows.values()].filter((x) => x.main && x.gBest >= 0.3 && omenHelps(x)).sort((a, b) => b.base + b.gAvg - (a.base + a.gAvg));
    const merged = [];
    for (const x of all0) {
      const twin = x.lord && merged.find((y) => y.lord && y.force === x.force && /Resist/.test(y.lordBest.text) && /Resist/.test(x.lordBest.text) && Math.abs(y.gAvg - x.gAvg) < 0.3);
      if (twin) twin.lords = [...(twin.lords || [twin.lord]), x.lord];
      else merged.push(x);
    }
    const out = merged
      .filter((x, _, all) => all.filter((y) => !y.removes === !x.removes).indexOf(x) < 3) // 3 fills + 3 replacements
      .map((x) => ({ fill: !x.removes, parts: label(x), build: x.build, avg: cap10(x.base + x.gAvg), best: cap10(x.base + x.gBest), text: x.lord ? x.text.replace(/(Fire|Cold|Lightning) and Chaos Resistances/, "any Elemental and Chaos Resistance") : x.text, gen: x.gen, removes: x.removes, lord: x.lord, lordMod: x.lord ? { text: x.lordBest.text.replace(/(Fire|Cold|Lightning) and Chaos Resistances/, "any Elemental and Chaos Resistance"), score: cap10(x.lordBest.score) } : null, lords: x.lords || (x.lord ? [x.lord] : []),
        omenGain: x.force && rows.get((x.lord || "") + "|") ? +(x.gAvg - rows.get((x.lord || "") + "|").gAvg).toFixed(2) : null,
        tiers: x.tiers, builds: x.builds.sort((a, b) => b.gAvg - a.gAvg).map((b) => ({ build: b.build, avg: cap10(b.base + b.gAvg) })) }));
    return out.length ? out : null;
  }

  // An unrevealed desecrated slot ("veiled" mod): which mods could the reveal offer, and what would each one score?
  // Plain bones offer normal mods and non-lord desecrated mods; a lord omen adds that lord's mods.
  function revealFor(item, variants, pool) {
    if (item.corrupted || item.rarity !== "Rare" || item.unrevealed.p + item.unrevealed.s < 1) return null;
    const gen = item.unrevealed.p > 0 ? "p" : "s";
    const v = variants[0];
    const taken = new Set(item.mods.filter((m) => m.match).flatMap((m) => m.match.gr));
    const scoreOf = (m) => v.ctx.sim(null, [m], gen);
    const plain = [], lord = [];
    for (const list of pool.types.values()) {
      const m = list.find((x) => x.lv <= item.ilvl);
      if (m && m.g === gen && !m.gr.some((x) => taken.has(x))) plain.push({ text: clean(m.tx), score: scoreOf(m), tiers: tiersOf(m, scoreOf, item.ilvl, pool) });
    }
    for (const { m, lord: l } of item.baseClass === "Jewel" ? [] : desList) { // on jewels these are special mods, not scored
      if (m.g !== gen || !spawnable(m, pool.tags) || item.ilvl < m.lv || m.gr.some((x) => taken.has(x))) continue;
      (l ? lord : plain).push({ text: clean(m.tx), score: scoreOf(m), lord: l });
    }
    // fire / cold / lightning resistance are one row, as in the other suggestions
    const mergeEle = (l) => {
      const ele = l.filter((c) => /to (Fire|Cold|Lightning) Resistance$/.test(c.text));
      if (ele.length < 2) return l;
      const c = ele.reduce((a, b) => (b.score > a.score ? b : a));
      return [...l.filter((x) => !ele.includes(x)), { ...c, text: eleText(c.text, elementsOf(ele)), tiers: c.tiers && c.tiers.map((x) => ({ ...x, text: eleText(x.text, elementsOf(ele)) })) }];
    };
    const top = (l, n) => {
      const seen = new Set();
      return topWithRes(mergeEle(l).sort((a, b) => b.score - a.score).map((c) => ({ ...c, text: c.lord ? c.text.replace(/(Fire|Cold|Lightning) and Chaos Resistances/, "any Elemental and Chaos Resistance") : c.text }))
        .filter((c) => c.score > v.ctx.score + 0.05 && !seen.has(c.text) && seen.add(c.text)), n)
        .map((c) => ({ text: c.text, score: round1(Math.min(10, c.score)), lord: c.lord || null, tiers: c.tiers || null }));
    };
    const out = { gen, current: round1(v.ctx.score), plain: top(plain, 5), lord: LORD_CLASSES.has(item.baseClass) ? top(lord, 3) : [] };
    return out;
  }

  // opts.allowAll: also score non-rare items (used by tests); the app scores rare equipment and jewels only.
  // The whole scoring pipeline for an item whose mods are already matched. Used for the real item and, by simulator(),
  // for every hypothetical one.
  // focus: a build name = everything is measured against that build only (the per-build view of the panel).
  function evaluate(item, pool, groups, focus) {
    const cls = item.baseClass;
    const used = { p: item.unrevealed.p, s: item.unrevealed.s };
    for (const pm of item.mods) used[pm.gen]++;
    item.open = { p: Math.max(0, item.slots[0] - used.p), s: Math.max(0, item.slots[1] - used.s) };
    const results = groups.map((g) => scoreInGroup(item, g, pool));

    // Power (DPS / defences at 20% quality, no runes) as percentile among top items; blended into the score.
    const st = {};
    for (const pm of item.mods) for (const [k, v] of Object.entries(statValues(pm))) st[k] = (st[k] || 0) + v;
    const power = itemPower(bases[item.base]?.p, st);
    const pctFor = (build) => {
      if (!power) return null;
      const keys = power.kind === "dps" ? ["dps"] : Object.keys(power.defs);
      const ps = keys.map((d) => {
        // Compared with all top items of the class (per-build lists are too small and noisy).
        const ref = powerRef[`ALL|${cls}|${power.sig}|${d}`];
        return ref && ref.n >= 5 ? percentile(ref.q, power.kind === "dps" ? power.value : power.defs[d]) : null;
      }).filter((x) => x !== null);
      return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
    };
    const pw = !power ? 0 : power.kind === "dps" ? CFG.powerWeight.dps : CFG.powerWeight[cls] ?? CFG.powerWeight.def;
    const pct = pctFor("ALL");
    for (const r of results) r.raw = r.score;
    for (const r of results) {
      r.pct = pct;
      r.factor = 1;
      if (pct !== null) {
        r.score = (1 - pw) * r.score + pw * 10 * pct;
        r.factor = 1 - pw;
      }
    }
    // Small builds are pulled towards the all-builds score (less data = less trust).
    const allR = results.find((r) => r.g.build === "ALL");
    for (const r of results) {
      if (r === allR || r.g.attr) continue;
      const t = r.g.n / (r.g.n + CFG.shrinkK);
      r.score = t * r.score + (1 - t) * allR.score;
      r.factor *= t;
    }
    const builds = results.filter((r) => r.g.build !== "ALL").sort((a, b) => b.score - a.score);
    // Armour: builds with nearly the same score are led by the one that wears this armour type the most, so a build with a
    // few such pieces does not win by a tenth of a point.
    if (!focus && builds[0]?.g.attr) {
      const share = (r) => r.g.n / r.g.tot, gap = (r) => Math.round(builds[0].score * 10) - Math.round(r.score * 10);
      const lead = builds.filter((r) => gap(r) <= CFG.leadGap * 10).reduce((a, b) => (share(b) > share(a) ? b : a));
      builds.unshift(...builds.splice(builds.indexOf(lead), 1));
    }
    const globalR = results.find((r) => r.g.build === "ALL");
    const best = builds.find((r) => r.g.build === focus) || builds[0] || globalR;
    const pwEff = pct === null ? 0 : pw;
    const blend = (x) => (1 - pwEff) * x + pwEff * 10 * (pct ?? 0);
    // what the small-build correction moved the score by (0 on armour)
    const shrinkAdj = best.score - blend(best.raw);
    return { power, pwEff, powerPts: pwEff * 10 * (pct ?? 0), builds, globalR, best, allR, disp: best, scale: 1 - pwEff, finalScore: best.score, shrinkAdj };
  }

  // (removed mod or null, [mods to add], revealed slot type) => evaluate() of the item after that change, average rolls.
  function simulator(item, pool, groups, focus) {
    const cache = new Map();
    const pmOf = (m) => ({ gen: m.g, name: m.n, tier: Math.max(0, pool.types.get(m.t)?.indexOf(m) ?? 0) + 1, lines: [], match: m, roll: 0.5, fractured: false });
    return (rem, adds, reveal) => {
      const key = `${rem ? item.mods.indexOf(rem) : ""}|${adds.map((m) => m.id).join("+")}|${reveal || ""}`;
      if (!cache.has(key)) {
        const unrevealed = { ...item.unrevealed };
        if (reveal) unrevealed[reveal]--;
        cache.set(key, evaluate({ ...item, unrevealed, mods: [...item.mods.filter((pm) => pm !== rem), ...adds.map(pmOf)] }, pool, groups, focus));
      }
      return cache.get(key);
    };
  }

  // opts.build: score the item for this build instead of the best one (ignored when the build has no data for the item type)
  function score(text, opts = {}) {
    const item = parseItem(text, bases);
    if (!item.rarity || !item.itemClass) return { item, error: "Not an item.", code: "notItem" };
    if (item.unidentified) return { item, error: "Identify the item first.", code: "unidentified" };
    const unsupported = { item, error: "Only rare equipment and jewels are scored.", code: "notRare" };
    if (item.rarity !== "Rare" && !opts.allowAll) return unsupported;
    // Endgame tool: the reference items are endgame gear, so a score for a levelling item would mislead.
    if (item.ilvl > 0 && item.ilvl < CFG.minIlvl && !opts.anyIlvl) return { item, error: `Item level ${item.ilvl} is below ${CFG.minIlvl}.`, code: "lowIlvl", min: CFG.minIlvl };
    const cls = item.baseClass;
    if (!cls || cls === "FishingRod" || cls === "HiddenItem") return unsupported;
    const groupsAll = groupsByClass.get(cls);
    let groups = (item.rarity === "Rare" && armourGroups.get(cls + "|" + attrOf(item.base))) || groupsAll;
    // A build that hardly cares about its weapon finds nearly every mod fine, so it can't be what a weapon is measured by.
    if (groups && bases[item.base]?.t?.includes("weapon")) {
      const all = groups.find((g) => g.build === "ALL");
      groups = groups.filter((g) => g === all || g.maxStat >= CFG.weaponFocusMin * all.maxStat);
    }
    if (!cls || !groups) return { item, error: `Too few builds use this item type (${item.itemClass}) for reliable data.`, code: "noData", cls: item.itemClass };
    const pool = poolFor(item.base);
    curLift = liftOf.get(cls) || null;
    let slots = cls === "Jewel" ? JEWEL_SLOTS : SLOTS[item.rarity] || SLOTS.Rare;
    if (item.rarity === "Rare" && (cls === "Ring" || cls === "Amulet")) {
      const d = item.slotDelta || BASE_SLOT_DELTA[item.base];
      if (d) slots = [Math.max(0, slots[0] + d[0]), Math.max(0, slots[1] + d[1])];
    }
    // Special mods leave the scoring entirely: 0 points, and their slot is neither filled nor open.
    item.special = item.mods.filter((pm) => (pm.special = specialKind(pm, cls, pool)));
    if (item.special.length) {
      item.mods = item.mods.filter((pm) => !pm.special);
      const n = (g) => item.special.filter((pm) => pm.gen === g).length;
      slots = [Math.max(0, slots[0] - n("p")), Math.max(0, slots[1] - n("s"))];
    }
    item.slots = slots;
    for (const pm of item.mods) pm.match = matchMod(pm, pool);
    const all = groups.find((g) => g.build === "ALL"), classN = groupsAll.find((g) => g.build === "ALL").n;
    const focus = groups.some((g) => g.build === opts.build && g !== all) ? opts.build : null;
    const ev = evaluate(item, pool, groups, focus);
    const { power, pwEff, powerPts, builds, globalR, best, allR, disp, scale, finalScore, shrinkAdj } = ev;
    const pts = (v) => (10 * disp.modW * v * scale) / disp.ideal;
    // Suggestions are scored for the top 3 builds (not just the best one).
    const simulate = simulator(item, pool, groups, focus);
    const real = (...a) => simulate(...a).finalScore;
    const mkVariant = (b) => {
      if (b === best) return { label: b.g.build, ctx: { disp, score: finalScore, now: finalScore, pts, sim: real, real } };
      const sim = (...a) => simulate(...a).builds.find((r) => r.g.build === b.g.build).score;
      return { label: b.g.build, ctx: { disp: b, score: b.score, now: finalScore, real, pts: (v) => (10 * b.modW * v * scale) / b.ideal, sim } };
    };
    const variants = focus || best === allR ? [mkVariant(best)] : builds.slice(0, 3).map(mkVariant);
    // The points come from one build, but a decent mod that another build wants is not junk: it is never marked "weakest".
    const others = groups.filter((g) => g.build !== "ALL" && sizeOf(g) >= CFG.wantedMinN);
    const plainQ = (pm) => tierQ(pm.tier, pool.types.get(pm.match.t)?.length);
    const wantedBy = (pm) => {
      if (focus || !pm.match || plainQ(pm) < CFG.wantedQ) return null; // for a chosen build only its own wishes count
      const top = others.filter((g) => g !== disp.g).map((g) => ({ g, w: wOf(pm.match, g) })).sort((a, b) => b.w - a.w)[0];
      return top && top.w >= CFG.wantedW ? top.g.build : null;
    };
    const byValue = disp.modsV.filter((x) => !x.pm.fractured && x.rarity === undefined).sort((a, b) => a.v - b.v);
    // Nothing is marked when only mods are left that some build wants, the shown one included.
    const next = byValue.find((x) => !wantedBy(x.pm));
    const weakestX = next && (next === byValue[0] || next.w < CFG.wantedW) ? next : null;
    // mods below the marked one get a note instead (without a mark only the lowest one)
    const noted = new Map((weakestX ? byValue.slice(0, byValue.indexOf(weakestX)) : byValue.slice(0, 1)).filter((x) => x.w < CFG.wantedW).map((x) => [x.pm, wantedBy(x.pm)]));
    // Builds outside the top 3 that look for a good (T1 / T2) mod of this item much more than players in general do.
    const suitedMod = (g) => item.mods.filter((pm) => pm.match && pm.tier && pm.tier <= 2)
      .map((pm) => ({ pm, w: wOf(pm.match, g) }))
      .filter(({ pm, w }) => w >= CFG.wantedW && w >= CFG.suitsLift * wOf(pm.match, all))
      .sort((a, b) => b.w - a.w)[0]?.pm;
    const alsoSuits = builds.slice(3).filter((r) => sizeOf(r.g) >= CFG.wantedMinN && r.score >= CFG.suitsMinScore * best.score)
      .map((r) => ({ build: r.g.build, pm: suitedMod(r.g) })).filter((x) => x.pm).slice(0, 2)
      .map((x) => ({ build: x.build, mod: x.pm.lines.join(" / ") }));
    // "Uncertain score": a top build-defining mod (T1 / T2) that no known build wants, on an item that otherwise makes sense (3+ other good
    // mods for one and the same build). Such a mod may belong to a build we have no data on. The score is not changed.
    const uncertain = (() => {
      const known = groups.filter((g) => g !== all), matched = item.mods.filter((pm) => pm.match && !isRarity(pm.match));
      // only mods that can define a build (skill levels, damage, Spirit): junk like Accuracy is unwanted, not unknown
      const buildMod = (pm) => { const tx = pm.lines.join(" "); return /to Level of|Damage|Spirit/.test(tx) && !/Leech|Recoup|taken/i.test(tx); };
      const odd = matched.filter((pm) => pm.tier && pm.tier <= 2 && buildMod(pm) && known.every((g) => wOf(pm.match, g) < CFG.wantedW));
      if (!odd.length) return null;
      const good = matched.filter((pm) => !odd.includes(pm) && plainQ(pm) >= CFG.wantedQ);
      return known.some((g) => good.filter((pm) => wOf(pm.match, g) >= CFG.wantedW).length >= 3) ? odd.map((pm) => pm.lines.join(" / ")) : null;
    })();
    const suggestion = (() => {
      if (item.corrupted) return null;
      const fm = weakestX || byValue[0] || null;
      const outs = variants.map((v) => suggest(item, { ...v.ctx, n: 10, noGate: true, forceWeakest: fm?.pm }, pool));
      if (!outs[0]) return null;
      const comb = (get) => {
        const map = new Map();
        outs.forEach((o, vi) => {
          for (const c of get(o) || []) {
            const k = c.gen + c.text + (c.target || ""), e = map.get(k), entry = { build: variants[vi].label, newScore: c.newScore };
            if (!e) map.set(k, { ...c, builds: [entry] });
            else { e.builds.push(entry); if (c.newScore > e.newScore) Object.assign(e, { tiers: c.tiers, tier: c.tier, newScore: c.newScore, w: c.w }); }
          }
        });
        return [...map.values()].map((e) => ({ ...e, builds: e.builds.sort((a, b) => b.newScore - a.newScore) })).sort((a, b) => b.newScore - a.newScore);
      };
      const dedupe = (l) => { const seen = new Set(); const key = (c) => c.gen + (isEleRes(c) ? "ele" : c.text); return l.filter((c) => !seen.has(key(c)) && seen.add(key(c))); };
      const out = { weakest: outs[0].weakest, weakestPoints: outs[0].weakestPoints, anyTarget: !!outs[0].anyTarget, replace: null, both: null, noBetter: weakestX && outs.every((o) => o.noBetter) ? outs[0].noBetter : null };
      out.replacements = outs[0].anyTarget ? dedupe(comb((o) => o.replacements)).slice(0, 4) : topWithRes(comb((o) => o.replacements), 3);
      const isFill = out.weakest.startsWith("(open");
      if (isFill) {
        const rep = comb((o) => o.replace?.replacements).slice(0, 3), from = outs.find((o) => o.replace)?.replace;
        if (rep.length && (!out.replacements.length || rep[0].newScore > out.replacements[0].newScore + 0.05))
          out.replace = { weakest: from.weakest, weakestPoints: from.weakestPoints, replacements: rep };
        outs.forEach((o, vi) => { if (o.both && (!out.both || o.both.score > out.both.score)) out.both = { ...o.both, build: variants[vi].label }; });
      }
      return out;
    })();
    const targeted = targetedFor(item, variants, pool, finalScore);
    const desecrate = desecrateFor(item, variants, pool, finalScore);
    const reveal = revealFor(item, variants, pool);
    // The rows of the panel (mods, open slots, power, base, ...) add up to the score; limitAdj is what the 0-10 limits cut off.
    const nUnrev = item.unrevealed.p + item.unrevealed.s;
    const rows = pts(disp.sumV) + powerPts + scale * (disp.bb + disp.coreBonus - disp.missPen - disp.lowPen) + shrinkAdj;
    return {
      item,
      score: round1(finalScore),
      bestBuild: best.g.build,
      globalScore: round1(globalR.score),
      weakestMod: weakestX ? weakestX.pm.lines.join(" / ") : null,
      alsoSuits,
      focus: focus && { build: focus, n: best.g.n },
      allBuilds: builds.map((r) => ({ build: r.g.build, score: round1(r.score), n: r.g.n })),
      // the leading build is not the one with the highest score (see leadGap)
      leadByWear: !focus && builds.length > 1 && round1(builds[0].score) < round1(builds[1].score),
      topBuilds: builds.slice(0, 3).map((r) => ({ build: r.g.build, score: round1(r.score), n: r.g.n })),
      baseBonus: +(scale * disp.bb).toFixed(2),
      coreBonus: +(scale * disp.coreBonus).toFixed(2),
      missPen: +(scale * disp.missPen).toFixed(2),
      lowPen: +(scale * disp.lowPen).toFixed(2),
      low: disp.low,
      powerPts: pwEff ? +powerPts.toFixed(2) : null,
      limitAdj: +(finalScore - rows).toFixed(2),
      missing: disp.missList,
      // attr: the armour type the item is compared within (n = pieces of that type), null on other items
      ref: { build: disp.g.build, n: disp.g.n, attr: disp.g.attr || null },
      lowDataInfo: classN < CFG.lowDataN ? { cls, n: classN } : null,
      lowData: classN < CFG.lowDataN ? `Few data for ${cls} (${classN} rares)` : null,
      weightsUnknown: weightsUnknownFor(item, disp.modsV),
      uncertain,
      mods: disp.modsV.map((x) => ({
        text: x.pm.lines.join(" / "), gen: x.pm.gen, tier: x.pm.tier, fractured: x.pm.fractured,
        desecrated: !!x.pm.desecrated, crafted: !!x.pm.crafted,
        wantedBy: noted.get(x.pm) || null,
        rarity: x.rarity === undefined ? null : +x.rarity.toFixed(2),
        matched: !!x.pm.match, w: +x.w.toFixed(2), points: +pts(x.v).toFixed(2), core: +(x.core || 0).toFixed(2),
      })),
      special: [
        ...item.special.map((pm) => ({ text: pm.lines.join(" / "), gen: pm.gen, tier: pm.tier, kind: pm.special, fractured: pm.fractured, desecrated: !!pm.desecrated })),
        ...item.corruptLines.map((l) => ({ text: l, gen: null, tier: null, kind: "corrupted" })),
      ],
      open: item.open,
      slots: item.slots,
      grantedSkills: item.grantedSkills || [],
      power: power && {
        kind: power.kind, quality: QUALITY,
        value: power.kind === "dps" ? Math.round(power.value) : power.defs,
        pdps: power.pdps && Math.round(power.pdps), edps: power.edps && Math.round(power.edps),
        percentile: best.pct === null ? null : Math.round(best.pct * 100),
        sockets: Math.max(item.sockets, socketRule(cls, bases[item.base]?.t)),
      },
      openPts: +pts((disp.vOpenP + disp.vOpenS) / 2).toFixed(2),
      openPtsP: +pts(disp.vOpenP).toFixed(2),
      openPtsS: +pts(disp.vOpenS).toFixed(2),
      unrevealedPts: nUnrev ? +pts(disp.unrevV / nUnrev).toFixed(2) : 0,
      shrinkAdj: +shrinkAdj.toFixed(2),
      suggestion,
      targeted,
      desecrate,
      reveal,
    };
  }

  return { score };
}

// Rolled value per stat id: ranged numbers are matched to the stat with the same (min-max), fixed stats use their value.
function statValues(pm) {
  const out = {};
  if (!pm.match) return out;
  const vals = [];
  const re = /(-?\d+(?:\.\d+)?)\((-?[\d.]+)-(-?[\d.]+)\)/g;
  for (const l of pm.lines) { let m; while ((m = re.exec(l))) vals.push({ v: +m[1], a: +m[2], b: +m[3], used: false }); }
  for (const [id, mn, mx] of pm.match.s) {
    if (mn === mx) { out[id] = mn; continue; }
    const lo = Math.min(Math.abs(mn), Math.abs(mx)), hi = Math.max(Math.abs(mn), Math.abs(mx));
    let x = vals.find((x) => !x.used && Math.min(x.a, x.b) === lo && Math.max(x.a, x.b) === hi) || vals.find((x) => !x.used);
    if (!x) { out[id] = (mn + mx) / 2; continue; }
    x.used = true;
    out[id] = mn < 0 ? -Math.abs(x.v) : x.v;
  }
  return out;
}

function percentile(q, v) {
  if (v <= q[0]) return 0;
  if (v >= q[q.length - 1]) return 1;
  for (let i = 1; i < q.length; i++)
    if (v <= q[i]) return (i - 1 + (v - q[i - 1]) / Math.max(1e-9, q[i] - q[i - 1])) / (q.length - 1);
  return 1;
}

function push(map, k, v) {
  if (!map.has(k)) map.set(k, []);
  map.get(k).push(v);
}
// Fire, cold and lightning resistance share their ranges, so they are one row. It names only the elements the item can
// still get: "+(41-45)% to any Elemental Resistance", or "... Fire or Lightning Resistance" when cold is already there.
const ELE = /(Fire|Cold|Lightning) Resistance$/;
const elementsOf = (rows) => ["Fire", "Cold", "Lightning"].filter((e) => rows.some((c) => c.text.endsWith("% to " + e + " Resistance")));
const eleText = (s, which) => (which.length < 2 ? s : s.replace(ELE, which.length > 2 ? "any Elemental Resistance" : which.join(" or ") + " Resistance"));
const isEleRes = (c) => /^\+\(?[\d.-]+\)?% to (any Elemental Resistance|all Elemental Resistances|(Fire|Cold|Lightning)( or (Fire|Cold|Lightning))? Resistance)$/.test(c.text);
// Best n rows of a sorted list, plus the best elemental resistance row when it did not make the cut: it helps nearly
// every build and is by far the most likely good result, so it is always listed when it improves the item.
const topWithRes = (l, n) => {
  const out = l.slice(0, n), res = l.find(isEleRes);
  return res && !out.some(isEleRes) ? [...out, res] : out;
};
const clean = (tx) => tx.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\n/g, " / ");
const round1 = (x) => Math.round(x * 10) / 10;
const cap10 = (x) => round1(Math.max(0, Math.min(10, x)));
