import * as store from "./host.js";
// Rare jewels (Sapphire / Ruby / Emerald): the SETS decide the score (docs/plan_jewels.md). Levels only count without a set.
import { L } from "./i18n.js";
export const JEWELS = ["Sapphire", "Ruby", "Emerald", "Diamond"];
// mod type ids from the data
const M = { mSpeed: "MinionAttackSpeedAndCastSpeed", mDmg: "MinionDamage", mCrit: "MinionCriticalStrikeMultiplier", cDelay: "CurseDelay", cArea: "CurseAreaOfEffect", spell: "WeaponSpellDamage",
  fire: "FireDamagePercentage", ignite: "IgniteEffect", flam: "IgniteChanceIncrease", impale: "ImpaleEffect", crit: "CriticalStrikeMultiplier", proj: "ProjectileDamage", attack: "AttackDamage",
  melee: "MeleeDamage", rage: "RageOnHit", sword: "IncreasedSwordDamageForJewel", armour: "GlobalPhysicalDamageReductionRatingPercent", dagger: "IncreasedDaggerDamageForJewel", es: "GlobalEnergyShieldPercent",
  mok: "ManaGainedOnKillPercentage", cast: "IncreasedCastSpeed", phys: "PhysicalDamagePercent", block: "IncreasedBlockChance", bow: "IncreasedBowDamageForJewel", aspeed: "IncreasedAttackSpeed" };
// need: one of each group; extra: what a fitting fourth mod adds (at most cap)
export const SETS = [
  { id: "minion", base: "Sapphire", name: "Minion", score: 9, need: [[M.mSpeed], [M.mDmg], [M.mCrit]] },
  { id: "curse", base: "Sapphire", name: "Curse", score: 8.5, need: [[M.cDelay], [M.cArea], [M.spell]], extra: { [M.mok]: 0.5, [M.es]: 0.5 }, cap: 1 },
  { id: "dagger", base: "Sapphire", name: "Dagger", score: 5, need: [[M.dagger], [M.crit], [M.es]], extra: { [M.mok]: 1 }, cap: 1 },
  { id: "caster", base: "Sapphire", name: "Caster", score: 4.5, need: [[M.spell], [M.cast], [M.crit]], extra: { [M.es]: 1.5, [M.mok]: 1.5 }, cap: 1.5 },
  { id: "ignite", base: "Ruby", name: "Ignite", score: 8, need: [[M.fire], [M.ignite], [M.flam]] },
  { id: "melee", base: "Ruby", name: "Melee (sword)", score: 7.5, need: [[M.melee], [M.rage], [M.sword]], extra: { [M.armour]: 0.5 }, cap: 0.5 },
  // two of the melee set next to Armour are still acceptable
  { id: "melee2", base: "Ruby", name: "Melee + Armour", score: 6, need: [[M.armour]], two: [[M.melee], [M.rage], [M.sword]] },
  { id: "physcrit", base: "Ruby", name: "Physical crit", score: 4, need: [[M.attack], [M.phys], [M.crit]], extra: { [M.armour]: 1, [M.block]: 1 }, cap: 1 },
  { id: "impale", base: "Emerald", name: "Impale", score: 8, need: [[M.impale], [M.crit], [M.proj, M.attack]] },
  { id: "bow", base: "Emerald", name: "Bow / Projectile", score: 3.5, need: [[M.bow], [M.proj], [M.crit, M.aspeed]] },
];
const SAVE = "jewel-sets-v1";
const read = () => store.read(SAVE);
let own = read();
export const scoreOfSet = (s) => own[s.id] ?? s.score;
export const changedSets = () => SETS.filter((s) => own[s.id] !== undefined && own[s.id] !== s.score);
export function setSetScore(id, v) {
  const s = SETS.find((x) => x.id === id);
  if (v === null || v === s.score) delete own[id]; else own[id] = Math.max(0, Math.min(10, v));
  store.write(SAVE, own);
}
export const resetSets = (base) => { for (const s of SETS) if (s.base === base) delete own[s.id]; store.write(SAVE, own); };

const r1 = (x) => Math.round(x * 10 + 1e-7) / 10;
export const POINTS = { 4: 10, 3: 7, 2: 4, 1: 1 };
// the mods of the item that fill the slots of a set: one mod per slot, in the order of the slots
const fill = (need, list) => { const used = new Set(); return need.map((alts) => { const x = list.find((y) => alts.includes(y.type) && !used.has(y)); if (x) used.add(x); return x || null; }); };
const rollAdjust = (l) => (l.length ? l.reduce((a, x) => a + (x.roll ?? 0.5), 0) / l.length - 0.5 : 0);

// the score of a list of mods. `level(x)` = the user's level of a mod (0..4, or -1 / undefined: not known)
export function judge(base, list, level) {
  const rows = list.map((x) => { const l = level(x), known = l >= 0; return { x, keys: [x.key], p: known ? (POINTS[l] || 0) * (x.q ?? 1) : 0, level: known ? l : 0, est: !known, unknown: !known, here: false, why: [] }; });
  for (const r of rows) r.pts = r.worth = r1(r.p);
  const sum = r1(rows.reduce((a, r) => a + r.pts, 0));
  const singles = Math.min(4, sum / 8);
  let best = null, two = null;
  for (const s of SETS.filter((s) => s.base === base || base === "Diamond")) {
    if (s.two) {
      const a = fill(s.need, list)[0], got = fill(s.two, list).filter(Boolean);
      if (a && got.length >= 2) { const v = scoreOfSet(s) + rollAdjust([a, ...got]); if (!best || v > best.v) best = { set: s, v, mods: [...got, a], full: true }; }
      continue;
    }
    const hit = fill(s.need, list), got = hit.filter(Boolean);
    if (got.length === s.need.length) {
      const rest = list.filter((x) => !got.includes(x));
      let add = 0, plus = [];
      for (const x of rest) if (s.extra?.[x.type]) { add += s.extra[x.type]; plus.push(x); }
      add = Math.min(s.cap ?? 0, add);
      // any other good mod next to the set is worth a little too
      if (!plus.length) { const x = rest.find((x) => level(x) >= 3); if (x) { add = 0.5; plus = [x]; } }
      const v = scoreOfSet(s) + rollAdjust(got) + add;
      if (!best || v > best.v) best = { set: s, v, mods: got, plus, add, full: true };
    } else if (got.length === 2) {
      const c = { set: s, mods: got, missing: s.need[hit.indexOf(null)], full: false };
      if (!two || scoreOfSet(s) > scoreOfSet(two.set)) two = c;
    }
  }
  let score = Math.min(two ? 3 : 4, singles);
  if (best && best.v >= score) score = best.v; else best = null;
  score = r1(Math.max(0, Math.min(10, score)));
  return { score, rows, sum, set: best, two: best ? null : two };
}
// the changed set scores, for the settings export / import / reset
export const setData = () => ({ ...own });
export function putSets(data) {
  own = {};
  for (const s of SETS) { const v = data?.[s.id]; if (Number.isFinite(v) && v >= 0 && v <= 10 && v !== s.score) own[s.id] = v; }
  store.write(SAVE, own);
}
