// PoE2 item scorer, rules in docs/SCORING.md. Plain ES module, no dependencies,
// runs in Node (tests) and in the app's webview.
import { parseItem, normLine } from "./parser.js";
import { itemPower, socketRule, QUALITY } from "./power.js";

export const CFG = {
  lowIlvl: 65, typeMinN: 30, buildBonusMax: 0.5, buildCoreW: 0.75, buildBonusK: 2, statCap: { local_accuracy_rating: 0.3, accuracy_rating: 0.3 }, offBuildV: -0.07, vOpenRare: 0.35, vOpenMagic: 0.5, offBuildW: 0.15, goodFracW: 0.5, goodFracMul: 1.15, badFracV: -0.3,
  unseenBase: 0.1, res3: 0.4, essTh: 0.9, essPen: 0.8, essCap: 1.6, essPenStat: { "base_movement_velocity_+%": 2.5 }, openMulByClass: { Belt: { p: 0.4, s: 1.0 } }, baseMulByClass: { Belt: 0.5 }, resMulByClass: { Belt: { ele: 1.1, chaos: 1.0 } }, targetQ: 0.95, baseSigClasses: ["Ring", "Amulet"], baseSigMax: 1.0, baseSigR0: 1.5, baseSigR1: 4.5, liftMin: 0.6, liftMax: 1.3, powerWeight: { dps: 0.3, "Body Armour": 0.25, def: 0.15 }, shrinkK: 8, pairBonus: 0, tripleBonus: 0, lowDataN: 50, unknownTierQ: 0.7,
};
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
  for (const [key, g] of Object.entries(data.groups)) {
    const [build, cls] = key.split("|");
    g.build = build;
    g.maxStat = Math.max(...Object.values(g.stat), 1e-9);
    g.maxBase = Math.max(...Object.values(g.base), 1e-9);
    g.pairSet = new Set(g.pairs.map((p) => p[0] + "|" + p[1]));
    g.tripleSet = new Set(g.triples.map((p) => p.slice(0, 3).join("|")));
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
  const weightPage = (item) => modWeights[`${item.baseClass}|${attrOf(item.base) || "-"}`] || {};
  const coreBonusOf = (w, v, weight) => {
    if (w < 0.75 || v < 0.85 * w) return 0;
    const r = weight ? Math.max(1, Math.min(10, 1000 / weight)) : 1;
    return 0.4 * (1 + Math.log2(r)) * w;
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
    const pool = { tags, types };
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
  const wOf = (m, g) => Math.min(1, liftF(liftType(m)) * Math.max(0, ...m.s.map((s) => Math.min(CFG.statCap[s[0]] ?? 1, aliasList(s[0]).reduce((a, t) => a + (g.stat[t] || 0), 0) / g.maxStat))));

  // Ideal sum: top-N prefix + top-N suffix weights, one per mod group.
  function idealFor(g, pool, nP, nS) {
    const best = { p: [], s: [] };
    for (const list of pool.types.values()) {
      const m = list[0];
      const al = m.s.map((s) => aliasKey(s[0])).find(Boolean);
      best[m.g].push({ w: wOf(m, g), gr: m.gr.join(","), al });
    }
    // An aliased stat (e.g. elemental res) fills at most 2 slots of the ideal item.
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
    return [top(best.p, nP), top(best.s, nS)];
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

  function modValue(pm, w, pool) {
    if (pm.fractured && w < CFG.offBuildW) return CFG.badFracV;
    if (w < CFG.offBuildW) return CFG.offBuildV;
    const q = tierQ(pm.tier, pm.match && pool.types.get(pm.match.t)?.length) + (pm.tier ? (pm.roll - 0.5) * 0.1 : 0);
    let v = w * q;
    if (pm.fractured && w >= CFG.goodFracW) v *= CFG.goodFracMul;
    return v;
  }

  // class-specific multiplier for resistance mods (belts: elemental a bit more than chaos)
  function resMulOf(rm, s) {
    const ks = s.flatMap((q) => aliasList(q[0]));
    return ks.includes("pseudo_elemental_resistance") ? rm.ele : ks.includes("base_chaos_damage_resistance_%") ? rm.chaos : 1;
  }
  const vOpenOf = (rg, g) => (g === "p" ? rg.vOpenP : rg.vOpenS);

  function scoreInGroup(item, g, pool, wBoost) {
    const isMagic = item.rarity !== "Rare";
    const [nP, nS] = item.slots;
    const vOpen = item.corrupted ? 0 : isMagic ? CFG.vOpenMagic : CFG.vOpenRare;
    const modsV = item.mods.map((pm) => {
      const w = pm.match ? Math.max(wOf(pm.match, g), wBoost ? wBoost(pm.match) : 0) : 0;
      return { pm, w, v: modValue(pm, w, pool) };
    });
    // a third (or more) elemental resistance is worth much less: top items rarely have three
    const isEleMod = (m) => m.s.some((q) => aliasList(q[0]).includes("pseudo_elemental_resistance"));
    const rm = CFG.resMulByClass[item.baseClass];
    if (rm) for (const x of modsV) { if (!x.pm.match || x.v <= 0) continue; x.v *= resMulOf(rm, x.pm.match.s); }
    for (const x of modsV) x.v0 = x.v;
    modsV.filter((x) => x.pm.match && isEleMod(x.pm.match)).sort((a, b) => b.v - a.v).slice(2).forEach((x) => { x.v *= CFG.res3; });
    // essential stats: on (nearly) every top item of the group, so missing one is a penalty
    const essList = [];
    if (!isMagic && item.baseClass !== "Jewel") {
      for (const [k, v] of Object.entries(g.stat)) {
        if (v / g.maxStat < CFG.essTh) continue;
        if ([...pool.types.values()].some((l) => l[0].s.some((q) => aliasList(q[0]).includes(k)))) essList.push(k);
      }
    }
    const haveCnt = new Map();
    for (const pm of item.mods) if (pm.match) for (const q of pm.match.s) for (const t of aliasList(q[0])) haveCnt.set(t, (haveCnt.get(t) || 0) + 1);
    // penalty after removing the stats of `rem` mods and adding those of `add` mods
    const penWith = (rem, add) => {
      const h = new Map(haveCnt);
      for (const sl of rem) for (const q of sl || []) for (const t of aliasList(q[0])) h.set(t, (h.get(t) || 0) - 1);
      for (const sl of add) for (const q of sl || []) for (const t of aliasList(q[0])) h.set(t, (h.get(t) || 0) + 1);
      const miss = essList.filter((k) => !(h.get(k) > 0));
      const own = miss.filter((k) => CFG.essPenStat[k]).reduce((a, k) => a + CFG.essPenStat[k], 0);
      return own + Math.min(CFG.essCap, CFG.essPen * miss.filter((k) => !CFG.essPenStat[k]).length);
    };
    const missPen = penWith([], []);
    let coreSum = 0;
    if (!isMagic && item.baseClass !== "Jewel") {
      const wp = weightPage(item);
      for (const x of modsV) { x.core = coreBonusOf(x.w, x.v, wp[x.pm.match?.id]); coreSum += x.core; }
    }
    const [idealP, idealS] = idealFor(g, pool, nP, nS);
    const ideal = Math.max(idealP + idealS, 1e-6);
    // An open slot is worth a share of an average ideal mod for this build, so it scales with the build's data.
    // Per side: a prefix slot is worth a share of the ideal prefixes, a suffix slot of the ideal suffixes (equal on normal 3/3 items).
    const unit = ideal / Math.max(1, nP + nS);
    const unitP = nP ? idealP / nP : unit, unitS = nS ? idealS / nS : unit;
    const vOpenU = vOpen * unit;
    const om = CFG.openMulByClass[item.baseClass] || { p: 1, s: 1 };
    const vOpenP = vOpen * unitP * om.p, vOpenS = vOpen * unitS * om.s;
    const openV = item.open.p * vOpenP + item.open.s * vOpenS + (item.unrevealed.p * unitP + item.unrevealed.s * unitS) * CFG.vOpenRare;
    const sumV = modsV.reduce((a, x) => a + x.v, 0) + openV;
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
    // score = clamp(mw * M + fixed): M is the only part a replaced mod changes.
    let mw, fixed, modW, bb;
    const coreBonus = Math.min(3, coreSum);
    if (isMagic) {
      const L = ilvlFactor(g, pool, item.ilvl);
      mw = 5.5; fixed = 10 * (0.25 * B + 0.2 * L); modW = 0.55; bb = 10 * 0.25 * B;
    } else {
      bb = item.baseClass === "Jewel" ? 0 : g.base[item.base] ? -0.5 + 1.5 * B : -0.5;
      bb *= CFG.baseMulByClass[item.baseClass] ?? 1;
      bb += (baseSig.get(item.baseClass)?.(item.base) || 0) * CFG.baseSigMax;
      mw = 9; fixed = bb + C + coreBonus - missPen; modW = 0.9;
    }
    const score = Math.max(0, Math.min(10, mw * M + fixed));
    return { g, score, M, B, C, ideal, sumV, modsV, vOpen: vOpenU, vOpenP, vOpenS, unit, mw, fixed, modW, bb, coreSum, coreBonus, missPen, penWith, missList: essList.filter((k) => !(haveCnt.get(k) > 0)).map((k) => { for (const l of pool.types.values()) if (l[0].s.some((q) => aliasList(q[0]).includes(k))) return clean(l[0].tx); return k; }) };
  }

  const ELE_RES = new Set(["base_fire_damage_resistance_%", "base_cold_damage_resistance_%", "base_lightning_damage_resistance_%"]);
  const clamp10 = (x) => Math.max(0, Math.min(10, x));

  // ctx: { disp, groups, finalOf, score, pts } - hypothetical scores run through the same pipeline as the real one.
  // finalOf(hm) gives the final score when hm(group) is the group's (hypothetical) mod share M.
  function suggest(item, ctx, pool) {
    if (item.corrupted) return null;
    const { disp: r, groups, finalOf, pts } = ctx;
    const tv = (t, rg) => (t.open ? vOpenOf(rg, t.gen) : rg.modsV.find((x) => x.pm === t.pm).v);

    const wp = weightPage(item);
    const isEle = (m) => m.s.some((q) => aliasList(q[0]).includes("pseudo_elemental_resistance"));
    // Candidate mods (every reachable tier, best first) for one target slot / mod.
    const collect = (target, all = false) => {
      const out = [];
      const eleOthers = item.mods.filter((m) => m !== target.pm && m.match && isEle(m.match)).length;
      const tcore = (rg) => (target.open ? 0 : rg.modsV.find((x) => x.pm === target.pm).core || 0);
      const taken = new Set(item.mods.filter((m) => m.match && m !== target.pm).flatMap((m) => m.match.gr));
      const tvs = new Map(groups.map((rg) => [rg, tv(target, rg)]));
      for (const list of pool.types.values()) {
        if (list[0].g !== target.gen || list[0].gr.some((x) => taken.has(x))) continue;
        const idx = list.findIndex((m) => m.lv <= item.ilvl);
        if (idx < 0) continue;
        if (!all && wOf(list[idx], r.g) < CFG.offBuildW) continue;
        const ws = new Map(groups.map((rg) => [rg, wOf(list[idx], rg.g)]));
        const cm = CFG.resMulByClass[item.baseClass] ? resMulOf(CFG.resMulByClass[item.baseClass], list[0].s) : 1;
        const eleF = isEle(list[0]) && eleOthers >= 2 ? CFG.res3 : 1;
        const rem = target.open ? [] : [target.pm.match?.s];
        const vAt = (rg, i) => {
          const wg = ws.get(rg);
          return wg < CFG.offBuildW ? CFG.offBuildV : wg * tierQ(i + 1, list.length) * eleF * cm;
        };
        const tiers = [];
        // elemental resistances: only the third and later one is discounted, so a better candidate may push another mod down
        const isEleC = isEle(list[0]);
        const eleOthersOf = (rg) => rg.modsV.filter((x) => x.pm !== target.pm && x.pm.match && isEle(x.pm.match));
        const eleCalc = (rg, i) => {
          const vc = ws.get(rg) < CFG.offBuildW ? CFG.offBuildV : ws.get(rg) * tierQ(i + 1, list.length) * cm;
          const o = eleOthersOf(rg);
          if (!isEleC || vc <= 0) return { adj: vAt(rg, i) - tvs.get(rg), vEff: vAt(rg, i) };
          const all2 = [...o.map((x) => x.v0 ?? x.v), vc].sort((a, b) => b - a);
          const tot = all2.slice(0, 2).reduce((a, b) => a + b, 0) + all2.slice(2).reduce((a, b) => a + b, 0) * CFG.res3;
          return { adj: tot - o.reduce((a, x) => a + x.v, 0) - tvs.get(rg), vEff: all2.indexOf(vc) >= 2 ? vc * CFG.res3 : vc };
        };
        for (let i = idx; i < list.length && (all || tiers.length < 4); i++) {
          const hm = (rg) => (ws.has(rg) ? Math.min(1, (rg.sumV + eleCalc(rg, i).adj) / rg.ideal) : rg.M);
          const hc = (rg) => coreBonusOf(ws.get(rg), eleCalc(rg, i).vEff, wp[list[i].id]) - tcore(rg);
          const hp = (rg) => rg.penWith(rem, [list[i].s]) - rg.missPen;
          const newScore = Math.min(10, finalOf(hm, hc, hp));
          tiers.push({ id: list[i].id, tier: i + 1, text: clean(list[i].tx), gain: newScore - ctx.score, newScore });
        }
        if (!all && tiers[0].gain < 0.05) continue;
        const ele = list[0].s.length === 1 && ELE_RES.has(list[0].s[0][0]);
        out.push({ text: clean(list[idx].tx), tier: tiers[0].tier, w: wOf(list[idx], r.g), newScore: tiers[0].newScore, tiers, gen: target.gen, ele,
          _gr: list[0].gr, _v: new Map(groups.map((rg) => [rg, vAt(rg, idx)])), _s: list[idx].s,
          _c: new Map(groups.map((rg) => [rg, coreBonusOf(ws.get(rg), vAt(rg, idx), wp[list[idx].id])])) });
      }
      return out;
    };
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
          const k = eleRows.filter((x) => x.gen === c.gen).length;
          m.push(k > 1 ? { ...c, text: "+% to any Elemental Resistance" } : c);
        }
      }
      m.sort((a, b) => b.newScore - a.newScore);
      return m.slice(0, n).map(({ ele, _gr, _v, _c, _s, ...c }) => c);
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
    if (ctx.rawCands) return openTargets.flatMap((t) => collect(t, true));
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
    const fillAll = openTargets.flatMap(collect);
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
            if (c1 === c2 || c1._gr.some((x) => c2._gr.includes(x))) continue;
            const hm = (rg) => Math.min(1, (rg.sumV - vOpenOf(rg, c1.gen) - vOpenOf(rg, c2.gen) + c1._v.get(rg) + c2._v.get(rg)) / rg.ideal);
            const sc = Math.min(10, finalOf(hm, (rg) => c1._c.get(rg) + c2._c.get(rg), (rg) => rg.penWith([], [c1._s, c2._s]) - rg.missPen));
            if (!both || sc > both.score) both = { score: sc, picks: [c1, c2].map((c) => ({ text: c.ele || /to all Elemental Resistances/.test(c.text || "") ? "+% to any Elemental Resistance" : c.text, gen: c.gen, tier: c.tier })) };
          }
      // a pair is only worth showing if it beats the best single fill
      if (both && fill.length && both.score <= fill[0].newScore) both = null;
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
    const wp = weightPage(item);
    const map = new Map();
    // headline numbers are for the best build (the one the score belongs to); another build only wins if the best build gains nothing
    const prio = (e) => (e.main && e.gBest >= 0.3 ? 100 : 0) + e.gAvg;
    for (const e of targetedList) {
      const m = mods[e.id];
      if (!m || !e.cls.includes(cls) || (e.base && e.base !== item.base) || (item.ilvl > 0 && item.ilvl < e.lv) || m.gr.some((x) => taken.has(x))) continue;
      variants.forEach((v, vi) => {
        const { disp, groups, finalOf } = v.ctx;
        if (wOf(m, disp.g) < CFG.offBuildW) return;
        const vE = new Map(groups.map((rg) => { const w = wOf(m, rg.g); return [rg, w < CFG.offBuildW ? CFG.offBuildV : w * CFG.targetQ]; }));
        const cE = new Map(groups.map((rg) => [rg, item.baseClass === "Jewel" ? 0 : coreBonusOf(wOf(m, rg.g), vE.get(rg), wp[m.id])]));
        const outs = [];
        for (const x of disp.modsV) {
          if (x.pm.fractured) continue;
          const room = usedGen[m.g] - (x.pm.gen === m.g ? 1 : 0) < item.slots[m.g === "p" ? 0 : 1];
          if (!room) continue;
          const at = (rg) => rg.modsV.find((y) => y.pm === x.pm);
          const hm = (rg) => Math.min(1, (rg.sumV - at(rg).v + vE.get(rg)) / rg.ideal);
          const hc = (rg) => cE.get(rg) - (at(rg).core || 0);
          const hp = (rg) => rg.penWith([x.pm.match?.s], [m.s]) - rg.missPen;
          outs.push({ sc: Math.min(10, finalOf(hm, hc, hp)), pm: x.pm });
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
  // Score of a candidate mod at each reachable tier (T1 = best tier the item level allows); score(q) gets the tier quality.
  // Desecrated-only mods have a single tier, so no list is returned for them.
  function tiersOf(c, score, ilvl, pool) {
    const list = pool?.types.get(c.m.t);
    if (!list || c.m.d === "desecrated") return null;
    const reach = list.filter((x) => x.lv <= ilvl);
    if (reach.length < 2) return null;
    return reach.map((x, i) => ({ tier: i + 1, text: clean(x.tx), score: round1(Math.min(10, score(CFG.targetQ * tierQ(i + 1, reach.length)))) }));
  }
  function desecrateFor(item, variants, pool, curScore) {
    const cls = item.baseClass;
    if (item.corrupted || item.rarity !== "Rare" || cls === "Jewel" || item.unrevealed.p + item.unrevealed.s > 0 || item.mods.some((m) => m.desecrated)) return null;
    const lordOk = LORD_CLASSES.has(cls);
    const wp = weightPage(item);
    // Plain bones can reveal ANY mod that could normally roll on the item (both types, best reachable tier) as well as the
    // desecrated-only mods; only the Amanamu / Kurgal / Ulaman mods are suffix-only.
    const normal = [];
    for (const list of pool.types.values()) {
      const m = list.find((x) => x.lv <= item.ilvl);
      if (m && (m.g === "p" || m.g === "s")) normal.push({ id: m.id, m, lord: null });
    }
    const cands = [...desList.filter(({ m }) => spawnable(m, pool.tags) && item.ilvl >= m.lv), ...normal];
    if (!cands.length) return null;
    const usedGen = { p: item.unrevealed.p, s: item.unrevealed.s };
    for (const pm of item.mods) usedGen[pm.gen]++;
    const rows = new Map();
    const prio = (e) => (e.main && e.gBest >= 0.3 ? 100 : 0) + e.gAvg;
    variants.forEach((v, vi) => {
      const { disp, groups, finalOf } = v.ctx;
      const base = v.ctx.score;
      // score of adding candidate c in place of removed mod x (x = null: open slot)
      const scoreOf = (c, x, q = CFG.targetQ) => {
        const m = c.m;
        const vE = new Map(groups.map((rg) => { const w = wOf(m, rg.g); return [rg, w < CFG.offBuildW ? CFG.offBuildV : w * q]; }));
        const at = (rg) => (x ? rg.modsV.find((y) => y.pm === x.pm) : null);
        const hm = (rg) => Math.min(1, (rg.sumV - (x ? at(rg).v : vOpenOf(rg, m.g)) + vE.get(rg)) / rg.ideal);
        const hc = (rg) => coreBonusOf(wOf(m, rg.g), vE.get(rg), wp[c.id]) - (x ? at(rg).core || 0 : 0);
        const hp = (rg) => rg.penWith(x ? [x.pm.match?.s] : [], [m.s]) - rg.missPen;
        return Math.min(10, finalOf(hm, hc, hp));
      };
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
          let sumAvg = 0, best = -Infinity, bestC = null, bestX = null, removes = "";
          for (const g of gens) {
            const rem = item.open[g] > 0 ? [null] : removable(g);
            if (!rem.length) continue;
            let gAvg = 0;
            for (const x of rem) {
              const taken = new Set(item.mods.filter((m) => m.match && m !== x?.pm).flatMap((m) => m.match.gr));
              const opts = cands.filter((c) => c.m.g === g && (!c.lord || c.lord === lord) && !c.m.gr.some((q) => taken.has(q))); // a plain bone never offers lord mods
              if (!opts.length) continue;
              const val = new Map(opts.map((c) => [c, scoreOf(c, x)]));
              let e;
              if (!lord) e = eMaxK(opts.map((c) => val.get(c)), OPTIONS);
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
              for (const c of opts) if ((!lord || c.lord === lord) && val.get(c) > best) { best = val.get(c); bestC = c; bestX = x; removes = x ? x.pm.lines.join(" / ") : ""; }
            }
            sumAvg += gAvg / gens.length;
          }
          if (best === -Infinity) continue;
          const key = (lord || "") + "|" + (force || "");
          const entry = { build: v.label, base, main: vi === 0, tiers: vi === 0 ? tiersOf(bestC, (q) => scoreOf(bestC, bestX, q), item.ilvl, pool) : null, gAvg: sumAvg - base, gBest: best - base, text: clean(bestC.m.tx), gen: bestC.m.g, removes, force, lord };
          const old = rows.get(key);
          if (!old) rows.set(key, { ...entry, builds: [entry] });
          else { old.builds.push(entry); if (prio(entry) > prio(old)) Object.assign(old, { ...entry, builds: old.builds }); }
        }
      }
    });
    const boneOf = (c) => (["Ring", "Amulet", "Belt"].includes(c) ? "Collarbone" : c === "Jewel" ? "Cranium" : c === "Quiver" || LORD_CLASSES.has(c) ? "Jawbone" : "Rib");
    const label = (r) => [boneOf(cls), r.lord && (r.lords || [r.lord]).map((l) => LORD_OMEN[l].replace("Omen of the ", "")).join(" / ").replace(/^/, "Omen of the "), r.force === "p" ? "Omen of Sinistral Necromancy" : r.force === "s" ? "Omen of Dextral Necromancy" : null].filter(Boolean);
    // Lord omens whose best outcome is a resistance mod of about the same value are one row (the element does not matter)
    const all0 = [...rows.values()].filter((x) => x.main && x.gBest >= 0.3).sort((a, b) => b.base + b.gAvg - (a.base + a.gAvg));
    const merged = [];
    for (const x of all0) {
      const twin = x.lord && merged.find((y) => y.lord && y.force === x.force && /Resist/.test(y.text) && /Resist/.test(x.text) && Math.abs(y.gAvg - x.gAvg) < 0.3);
      if (twin) twin.lords = [...(twin.lords || [twin.lord]), x.lord];
      else merged.push(x);
    }
    const out = merged
      .filter((x, _, all) => all.filter((y) => !y.removes === !x.removes).indexOf(x) < 3) // 3 fills + 3 replacements
      .map((x) => ({ fill: !x.removes, parts: label(x), build: x.build, avg: cap10(x.base + x.gAvg), best: cap10(x.base + x.gBest), text: x.lord ? x.text.replace(/(Fire|Cold|Lightning) and Chaos Resistances/, "any Elemental and Chaos Resistance") : x.text, gen: x.gen, removes: x.removes, lord: x.lord, lords: x.lords || (x.lord ? [x.lord] : []),
        omenGain: x.force && rows.get((x.lord || "") + "|") ? +(x.gAvg - rows.get((x.lord || "") + "|").gAvg).toFixed(2) : null,
        tiers: x.tiers, builds: x.builds.sort((a, b) => b.gAvg - a.gAvg).map((b) => ({ build: b.build, avg: cap10(b.base + b.gAvg) })) }));
    return out.length ? out : null;
  }

  // An unrevealed desecrated slot ("veiled" mod): which mods could the reveal offer, and what would each one score?
  // Plain bones offer normal mods and non-lord desecrated mods; a lord omen adds that lord's mods.
  function revealFor(item, variants, pool) {
    if (item.corrupted || item.rarity !== "Rare" || item.baseClass === "Jewel" || item.unrevealed.p + item.unrevealed.s < 1) return null;
    const gen = item.unrevealed.p > 0 ? "p" : "s";
    const wp = weightPage(item);
    const v = variants[0], { groups, finalOf } = v.ctx;
    const taken = new Set(item.mods.filter((m) => m.match).flatMap((m) => m.match.gr));
    const scoreOf = (m, id, q = CFG.targetQ) => {
      const vE = new Map(groups.map((rg) => { const w = wOf(m, rg.g); return [rg, w < CFG.offBuildW ? CFG.offBuildV : w * q]; }));
      const hm = (rg) => Math.min(1, (rg.sumV - vOpenOf(rg, gen) + vE.get(rg)) / rg.ideal);
      const hc = (rg) => coreBonusOf(wOf(m, rg.g), vE.get(rg), wp[id]);
      const hp = (rg) => rg.penWith([], [m.s]) - rg.missPen;
      return Math.min(10, finalOf(hm, hc, hp));
    };
    const plain = [], lord = [];
    for (const list of pool.types.values()) {
      const m = list.find((x) => x.lv <= item.ilvl);
      if (m && m.g === gen && !m.gr.some((x) => taken.has(x))) plain.push({ text: clean(m.tx), score: scoreOf(m, m.id), tiers: tiersOf({ m }, (q) => scoreOf(m, m.id, q), item.ilvl, pool) });
    }
    for (const { id, m, lord: l } of desList) {
      if (m.g !== gen || !spawnable(m, pool.tags) || item.ilvl < m.lv || m.gr.some((x) => taken.has(x))) continue;
      (l ? lord : plain).push({ text: clean(m.tx), score: scoreOf(m, id), lord: l });
    }
    const top = (l, n) => {
      const seen = new Set();
      return l.sort((a, b) => b.score - a.score).map((c) => ({ ...c, text: c.lord ? c.text.replace(/(Fire|Cold|Lightning) and Chaos Resistances/, "any Elemental and Chaos Resistance") : c.text }))
        .filter((c) => c.score > v.ctx.score + 0.05 && !seen.has(c.text) && seen.add(c.text)).slice(0, n)
        .map((c) => ({ text: c.text, score: round1(Math.min(10, c.score)), lord: c.lord || null, tiers: c.tiers || null }));
    };
    const out = { gen, current: round1(v.ctx.score), plain: top(plain, 5), lord: LORD_CLASSES.has(item.baseClass) ? top(lord, 3) : [] };
    return out;
  }

  // opts.allowAll: also score non-rare items (used by tests); the app scores rare equipment and jewels only.
  function score(text, opts = {}) {
    const item = parseItem(text, bases);
    if (!item.rarity || !item.itemClass) return { item, error: "Not an item.", code: "notItem" };
    if (item.unidentified) return { item, error: "Identify the item first.", code: "unidentified" };
    const unsupported = { item, error: "Only rare equipment and jewels are scored.", code: "notRare" };
    if (item.rarity !== "Rare" && !opts.allowAll) return unsupported;
    const cls = item.baseClass;
    if (!cls || cls === "FishingRod" || cls === "HiddenItem") return unsupported;
    const groupsAll = groupsByClass.get(cls);
    const groups = groupsAll && groupsAll.filter((g) => !g.build.startsWith("TYPE:"));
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
    const used = { p: item.unrevealed.p, s: item.unrevealed.s };
    for (const pm of item.mods) used[pm.gen]++;
    item.open = { p: Math.max(0, slots[0] - used.p), s: Math.max(0, slots[1] - used.s) };

    const all = groups.find((g) => g.build === "ALL");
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
      if (r === allR) continue;
      const t = r.g.n / (r.g.n + CFG.shrinkK);
      r.score = t * r.score + (1 - t) * allR.score;
      r.factor *= t;
    }
    const builds = results.filter((r) => r.g.build !== "ALL").sort((a, b) => b.score - a.score);
    const globalR = results.find((r) => r.g.build === "ALL");
    const best = builds[0] || globalR;
    const pwEff = pct === null ? 0 : pw;
    const blend = (x) => (1 - pwEff) * x + pwEff * 10 * (pct ?? 0);
    const clamp = (x) => Math.max(0, Math.min(10, x));
    const raw = (rg, M, dc = 0, dp = 0) => rg.mw * M + rg.fixed - dp + (dc ? Math.min(3, rg.coreSum + dc) - rg.coreBonus : 0);
    let disp = best, scale = 1, finalScore = best.score, shrinkAdj = 0, buildBonus = null, finalOf, hGroups;
    // Rare armour: mods are measured against the base type (e.g. str armour gloves, all builds), no shrink,
    // plus a small bonus when the best build values the mods more than the type does.
    const attr = attrOf(item.base);
    const tg = item.rarity === "Rare" && attr && groupsAll.find((g) => g.build === "TYPE:" + attr);
    if (tg && tg.n >= CFG.typeMinN) {
      // Build-defining mods (e.g. +minion levels for minion builds) are rare on the type as a whole:
      // a mod that a top build has on nearly every item counts at that build's weight (shrunk by its size).
      const coreW = (m) => Math.max(0, ...builds.slice(0, 3).map((r) => {
        const wb = wOf(m, r.g);
        return wb >= CFG.buildCoreW ? wb * (r.g.n / (r.g.n + CFG.shrinkK)) : 0;
      }));
      const rt = scoreInGroup(item, tg, pool, coreW);
      const bonusOf = (Mt, Mb) => Math.min(CFG.buildBonusMax, CFG.buildBonusK * Math.max(0, Mb - Mt));
      finalOf = (hm, hc, hp) => clamp(blend(raw(rt, hm(rt), hc?.(rt), hp?.(rt))) + bonusOf(hm(rt), builds.length ? Math.max(...builds.map(hm)) : hm(rt)));
      hGroups = [rt, ...builds];
      disp = rt; scale = 1 - pwEff;
      buildBonus = bonusOf(rt.M, builds.length ? Math.max(...builds.map((r) => r.M)) : rt.M);
      finalScore = finalOf((rg) => rg.M);
    } else {
      const tBest = best === allR ? 1 : best.g.n / (best.g.n + CFG.shrinkK);
      finalOf = (hm, hc, hp) => {
        const sa = blend(clamp(raw(allR, hm(allR), hc?.(allR), hp?.(allR))));
        return best === allR ? sa : tBest * blend(clamp(raw(best, hm(best), hc?.(best), hp?.(best)))) + (1 - tBest) * sa;
      };
      hGroups = best === allR ? [allR] : [best, allR];
      shrinkAdj = best.score - blend(best.raw);
    }
    const pts = (v) => (10 * disp.modW * v * scale) / disp.ideal;
    // Suggestions are scored for the top 3 builds (not just the best one); armour is measured against its type instead.
    const mkVariant = (b) => {
      if (b === best) return { label: b.g.build, ctx: { disp, groups: hGroups, finalOf, score: finalScore, pts } };
      const tB = b.g.n / (b.g.n + CFG.shrinkK);
      const fo = (hm, hc, hp) => tB * blend(clamp(raw(b, hm(b), hc?.(b), hp?.(b)))) + (1 - tB) * blend(clamp(raw(allR, hm(allR), hc?.(allR), hp?.(allR))));
      return { label: b.g.build, ctx: { disp: b, groups: [b, allR], finalOf: fo, score: b.score, pts: (v) => (10 * b.modW * v) / b.ideal } };
    };
    const variants = buildBonus !== null || best === allR ? [mkVariant(best)] : builds.slice(0, 3).map(mkVariant);
    const suggestion = (() => {
      if (item.corrupted) return null;
      const v0 = variants[0].ctx;
      let fm = null;
      for (const x of v0.disp.modsV) if (!x.pm.fractured && (!fm || x.v < fm.v)) fm = x;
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
      const dedupe = (l) => { const seen = new Set(); return l.filter((c) => !seen.has(c.gen + c.text) && seen.add(c.gen + c.text)); };
      const out = { weakest: outs[0].weakest, weakestPoints: outs[0].weakestPoints, anyTarget: !!outs[0].anyTarget, replace: null, both: null, noBetter: outs.every((o) => o.noBetter) ? outs[0].noBetter : null };
      out.replacements = outs[0].anyTarget ? dedupe(comb((o) => o.replacements)).slice(0, 4) : comb((o) => o.replacements).slice(0, 3);
      const isFill = out.weakest.startsWith("(open");
      if (isFill) {
        const rep = comb((o) => o.replace?.replacements).slice(0, 3);
        if (rep.length && (!out.replacements.length || rep[0].newScore > out.replacements[0].newScore + 0.05))
          out.replace = { weakest: outs[0].replace.weakest, weakestPoints: outs[0].replace.weakestPoints, replacements: rep };
        outs.forEach((o, vi) => { if (o.both && (!out.both || o.both.score > out.both.score)) out.both = { ...o.both, build: variants[vi].label }; });
      }
      return out;
    })();
    const targeted = targetedFor(item, variants, pool, finalScore);
    const desecrate = desecrateFor(item, variants, pool, finalScore);
    const reveal = revealFor(item, variants, pool);
    return {
      item,
      score: round1(finalScore),
      bestBuild: best.g.build,
      globalScore: round1(globalR.score),
      topBuilds: builds.slice(0, 3).map((r) => ({ build: r.g.build, score: round1(r.score), n: r.g.n })),
      baseBonus: +disp.bb.toFixed(2),
      coreBonus: +disp.coreBonus.toFixed(2),
      missPen: +disp.missPen.toFixed(2),
      missing: disp.missList,
      buildBonus: buildBonus === null ? null : +buildBonus.toFixed(2),
      ref: { build: disp.g.build, n: disp.g.n },
      lowIlvl: item.ilvl > 0 && item.ilvl < CFG.lowIlvl ? item.ilvl : null,
      lowDataInfo: all.n < CFG.lowDataN ? { cls, n: all.n } : null,
      lowData: all.n < CFG.lowDataN ? `Few data for ${cls} (${all.n} rares)` : null,
      mods: disp.modsV.map((x) => ({
        text: x.pm.lines.join(" / "), gen: x.pm.gen, tier: x.pm.tier, fractured: x.pm.fractured,
        desecrated: !!x.pm.desecrated, crafted: !!x.pm.crafted,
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
      unrevealedPts: +pts(CFG.vOpenRare * disp.unit).toFixed(2),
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
const clean = (tx) => tx.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\n/g, " / ");
const round1 = (x) => Math.round(x * 10) / 10;
const cap10 = (x) => round1(Math.max(0, Math.min(10, x)));
