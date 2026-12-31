import * as store from "./host.js";
// Rare jewels (Sapphire / Ruby / Emerald): the SETS decide the score (docs/plan_jewels.md). Levels only count without a set.
import { L } from "./i18n.js";
export const JEWELS = ["Sapphire", "Ruby", "Emerald", "Diamond"];
// mod type ids from the data
const M = { mSpeed: "MinionAttackSpeedAndCastSpeed", mDmg: "MinionDamage", mCrit: "MinionCriticalStrikeMultiplier", cDelay: "CurseDelay", cArea: "CurseAreaOfEffect", spell: "WeaponSpellDamage",
  fire: "FireDamagePercentage", ignite: "IgniteEffect", flam: "IgniteChanceIncrease", impale: "ImpaleEffect", crit: "CriticalStrikeMultiplier", proj: "ProjectileDamage", attack: "AttackDamage",
  melee: "MeleeDamage", rage: "RageOnHit", sword: "IncreasedSwordDamageForJewel", armour: "GlobalPhysicalDamageReductionRatingPercent", dagger: "IncreasedDaggerDamageForJewel", es: "GlobalEnergyShieldPercent",
  mok: "ManaGainedOnKillPercentage", cast: "IncreasedCastSpeed", phys: "PhysicalDamagePercent", block: "IncreasedBlockChance", bow: "IncreasedBowDamageForJewel", aspeed: "IncreasedAttackSpeed", ms: "MovementVelocity" };
// need: one of each group; extra: what a fitting fourth mod adds (at most cap)
export const SETS = [
  { id: "minion", base: "Sapphire", name: "Minion", score: 9, need: [[M.mSpeed], [M.mDmg], [M.mCrit]] },
  { id: "curse", base: "Sapphire", name: "Curse", score: 8.5, need: [[M.cDelay], [M.cArea], [M.spell]], extra: { [M.mok]: 0.5, [M.es]: 0.5 }, cap: 1 },
  { id: "dagger", base: "Sapphire", name: "Dagger", score: 5, need: [[M.dagger], [M.crit], [M.es]], extra: { [M.mok]: 1 }, cap: 1 },
  { id: "caster", base: "Sapphire", name: "Caster", score: 4.5, need: [[M.spell], [M.cast], [M.crit]], extra: { [M.es]: 1.5, [M.mok]: 1.5 }, cap: 1.5 },
  { id: "ignite", base: "Ruby", name: "Ignite", score: 8, need: [[M.fire], [M.ignite], [M.flam]] },
  { id: "melee", base: "Ruby", name: "Melee (sword)", score: 7.5, need: [[M.melee], [M.rage], [M.sword]], extra: { [M.armour]: 0.5 }, cap: 0.5 },
  { id: "physcrit", base: "Ruby", name: "Physical crit", score: 4, need: [[M.attack], [M.phys], [M.crit]], extra: { [M.armour]: 1, [M.block]: 1 }, cap: 1 },
  { id: "impale", base: "Emerald", name: "Impale", score: 8, need: [[M.impale], [M.crit], [M.proj, M.attack]] },
  { id: "bow", base: "Emerald", name: "Bow / Projectile", score: 3.5, need: [[M.bow], [M.proj], [M.crit, M.aspeed]] },
];
const ES = { extra: { [M.es]: 0.5 }, cap: 0.5 };
// What a supporting mod adds to a pair: the price gap, pair alone → pair + mod, on the same scale (Hubi's Instant Buyout prices 2026-12-31). No gap, no points.
const THIRD = {
  "p-speed-crit": { [M.es]: 0.5 }, // 11 → 13 div
  "p-speed-dmg": { [M.es]: 1 }, // 7-8 → 22c
  // p-dmg-crit: 8-9 → 10c, no real gap
  "p-delay-area": { [M.es]: 0.5, [M.mok]: 2 }, // 5 div → 7 / 25 div
  "p-delay-spell": { [M.es]: 0.5, [M.mok]: 2 }, // 35c → 5 / 14 div
  "p-ignite-flam": { [M.armour]: 1.5 }, // 1 → 5c
  "p-melee-rage": { [M.armour]: 0.5 }, // 1 → 2c
  "p-rage-sword": { [M.armour]: 0.5 }, // 7-8 → 10c
  "p-crit-attack": { [M.ms]: 3 }, // 1c → 3 div
};
// Pairs that are valuable on their own: [id, base, short name, mods, score at low rolls, score near max rolls, the mod completing the full set]
// Hubi's Instant Buyout prices 2026-12-30 (cheapest at any roll → near max). Scale: 1c 4, 5c 5.5, 10c 6, 1 div 6.5, 2.5 div 7, 5 div 7.5, 7 div 8, 11 div 8, 15 div 9.
for (const [id, base, name, mods, score, max, third] of [
  ["p-speed-crit", "Sapphire", "Speed + Crit", [M.mSpeed, M.mCrit], 8, 9, M.mDmg], // 11 → 15 div
  ["p-speed-dmg", "Sapphire", "Speed + Minion Damage", [M.mSpeed, M.mDmg], 5.5, 6.5, M.mCrit], // 7-8c → 1 div
  ["p-dmg-crit", "Sapphire", "Minion Damage + Crit", [M.mDmg, M.mCrit], 5.5, 6.5, M.mSpeed], // 8-9c → 1 div
  ["p-delay-area", "Sapphire", "Curse Activation + Area", [M.cDelay, M.cArea], 7.5, 8, M.spell], // 5 → 7 div
  ["p-delay-spell", "Sapphire", "Curse Activation + Spell", [M.cDelay, M.spell], 7, 7, M.cArea], // 35c → 33c
  ["p-fire-ignite", "Ruby", "Fire + Ignite", [M.fire, M.ignite], 4, 5.5, M.flam], // 1 → 6c
  ["p-ignite-flam", "Ruby", "Ignite + Flammability", [M.ignite, M.flam], 4, 5, M.fire], // 1 → 3c
  ["p-melee-rage", "Ruby", "Melee + Rage", [M.melee, M.rage], 4, 4, M.sword], // 1c → 1c
  ["p-melee-sword", "Ruby", "Melee + Sword", [M.melee, M.sword], 5.5, 6, M.rage], // 5 → 10c
  ["p-rage-sword", "Ruby", "Rage + Sword", [M.rage, M.sword], 5.5, 5.5, M.melee], // 7-8c → 7c
  ["p-crit-attack", "Emerald", "Crit + Attack Damage", [M.crit, M.attack], 4, 5.5, M.impale], // 1 → 5c
]) SETS.push({ id, base, name, need: mods.map((m) => [m]), score, max, pair: true, third: [third], ...(THIRD[id] && { extra: THIRD[id], cap: Math.max(...Object.values(THIRD[id])) }) });
// Energy Shield next to the full minion set: no prices, +0.5 (Hubi: it raises a good Sapphire almost always)
for (const s of SETS) if (s.id === "minion") Object.assign(s, ES);
// mods without a roll say nothing about it
const FIXED = [M.cDelay, M.rage];
// 0 at the lowest roll, 1 from three quarters of the range up (that is what the near-max search asked for)
const high = (l) => { const r = l.filter((x) => !FIXED.includes(x.type)); return r.length ? r.reduce((a, x) => a + Math.min(1, (x.roll ?? 0.5) / 0.75), 0) / r.length : 0; };
const SAVE = "jewel-sets-v1";
const read = () => store.read(SAVE);
let own = read();
// `hi`: the near-max score of a pair
const key = (id, hi) => (hi ? id + ":max" : id), base0 = (s, hi) => (hi ? s.max : s.score);
export const scoreOfSet = (s, hi) => own[key(s.id, hi)] ?? base0(s, hi);
export const changedSets = () => SETS.filter((s) => scoreOfSet(s) !== s.score || (s.pair && scoreOfSet(s, true) !== s.max));
export function setSetScore(id, v, hi) {
  const s = SETS.find((x) => x.id === id);
  if (v === null || v === base0(s, hi)) delete own[key(id, hi)]; else own[key(id, hi)] = Math.max(0, Math.min(10, v));
  store.write(SAVE, own);
}
export const resetSets = (base) => { for (const s of SETS) if (s.base === base) { delete own[s.id]; delete own[key(s.id, true)]; } store.write(SAVE, own); };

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
      if (a && got.length >= 2) { const v = scoreOfSet(s) + rollAdjust([a, ...got]); if (!best || v > best.v) best = { set: s, v, own: scoreOfSet(s), mods: [...got, a], full: true }; }
      continue;
    }
    const hit = fill(s.need, list), got = hit.filter(Boolean);
    if (got.length === s.need.length) {
      const rest = list.filter((x) => !got.includes(x));
      let add = 0, plus = [];
      for (const x of rest) if (s.extra?.[x.type]) { add += s.extra[x.type]; plus.push(x); }
      add = Math.min(s.cap ?? 0, add);
      // any other good mod next to the set is worth a little too
      if (!plus.length && !s.pair) { const x = rest.find((x) => level(x) >= 3); if (x) { add = 0.5; plus = [x]; } }
      // a pair goes from its low-roll score to its near-max score, a set moves ±0.5 around its own
      const own = s.pair ? scoreOfSet(s) + (scoreOfSet(s, true) - scoreOfSet(s)) * high(got) : scoreOfSet(s);
      const v = s.pair ? own + add : own + rollAdjust(got) + add;
      if (!best || v > best.v) best = { set: s, v, own: r1(own), mods: got, plus, add, full: true };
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
  for (const s of SETS) for (const hi of s.pair ? [false, true] : [false]) { const v = data?.[key(s.id, hi)]; if (Number.isFinite(v) && v >= 0 && v <= 10 && v !== base0(s, hi)) own[key(s.id, hi)] = v; }
  store.write(SAVE, own);
}
