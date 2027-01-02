import TABLET_IDS from "./tablet_ids.js";
import { TRADE_STAT, rangeOf } from "./tablet.js";
import { L, tx } from "./i18n.js";
import { TYPES } from "./types.js";
import { normLine } from "./parser.js";
import { changesDps, DAMAGE, FLAT_ELE } from "./weapons.js";
import { gzipSync, strToU8 } from "./fflate.js";
// A search link for the official trade site. Only a link: the program itself never calls the trade site.
export const GREEN = 4.5; // from this many points a mod counts as good (green dot)
export const YELLOW = 2; // from here up to GREEN: medium (yellow dot)
const KIND = { f: "fractured", d: "desecrated", c: "crafted" };

// lowest roll of the mod's own tier (the rolled value when the tier is not known); "Adds 5 to 9" is searched by its average
function lowest(S, x) {
  const own = x.tier ? S.full.types.get(x.type)?.[x.tier - 1] : null;
  const lines = own ? own.tx.split("\n") : x.text.split(" / ").map((l) => l.replace(/(^|[^\d.])\((-?[\d.]+)-+([\d.]+)\)/g, (_, b, lo, hi) => b + Math.min(+lo, +hi))); // a mod not on the item yet has only its range
  return lines.map((l) => {
    if (/(^|\s)-\(/.test(l)) return null; // "-(8-3)": a minimum would mean the opposite, any value is searched
    const n = [...l.replace(/\[[^\]|]*\|([^\]]*)\]/g, "$1").matchAll(own ? /\((-?[\d.]+)-(-?[\d.]+)\)|(-?[\d.]+)/g : /(-?[\d.]+)(?:\(-?[\d.]+-+[\d.]+\))?/g)].map((m) => (own ? (m[3] !== undefined ? +m[3] : Math.min(+m[1], +m[2])) : +m[1])); // "(40-36)% reduced" is written the other way round
    return n.length ? Math.round((n.reduce((a, v) => a + v, 0) / n.length) * 100) / 100 : null;
  });
}
function filtersOf(S, x, ids) {
  if (x.special) return x.text.split(" / ").flatMap((l) => {
    const o = ids["t:" + normLine(l)];
    if (!o) return [];
    const id = (e) => `${x.fractured && e.k.includes("f") ? KIND.f : "explicit"}.${e.h}`;
    return [{ id: id(o), ...(/\d/.test(l) ? { value: { min: firstLow(l) } } : {}), ...(o.a ? { alts: o.a.map(id) } : {}) }];
  });
  const m = (x.tier && S.full.types.get(x.type)?.[x.tier - 1]) || x.m;
  if (!m) return [];
  const hits = new Map(); // one entry per trade id, in the order of the mod's stats
  for (const [id] of m.s) if (ids[id]) hits.set(ids[id].h, ids[id]);
  const mins = lowest(S, x);
  const flag = x.fractured ? "f" : x.desecrated ? "d" : x.crafted ? "c" : "";
  return [...hits.values()].map((o, i) => {
    const min = hits.size === mins.length ? mins[i] : null;
    const idOf = (e) => `${flag && e.k.includes(flag) ? KIND[flag] : "explicit"}.${e.h}`;
    return { id: idOf(o), ...(min === null ? {} : { value: { min } }), ...(o.a ? { alts: o.a.map(idOf) } : {}) };
  });
}
// Elemental resistances are searched by their total ("pseudo" on the trade site): 30 + 30 + 40 is worth the same in any order.
// The site counts the base's own resistance too, and "all elemental resistances" three times.
const PSEUDO_ELE = "pseudo.pseudo_total_elemental_resistance";
// only the wearer's own: "Allies in your Presence have +16% to all Elemental Resistances" or a minion's resistance is another stat (Hubi 2026-12-24)
const eleOf = (text) => (!/^[+-]?[\d(]/.test(text.trim()) || /to maximum|Maximum/.test(text) || !/Resistance/i.test(text) ? 0 : /all (?:Elemental )?Resistances/i.test(text) ? 3 : (text.match(/Fire|Cold|Lightning/g) || []).length);
const firstLow = (text) => { const m = text.match(/\((-?[\d.]+)-/) || text.match(/(-?[\d.]+)/); return m ? +m[1] : 0; };

// Armour pieces: the total defences, as on the site (20% quality, no runes), and none of the kinds the base does not have
const DEFS = [["ar", "armour", /Armour/], ["ev", "evasion", /Evasion/], ["es", "energy_shield", /Energy Shield/]];
const LOCAL_DEF = /^local_(base_)?(physical_damage_reduction_rating|evasion_rating|energy_shield|armour_and_)/;
// Free prefix / suffix slots are part of the price: at least as many are asked for. A corrupted or mirrored item can't use them.
const EMPTY = [["p", "pseudo.pseudo_number_of_empty_prefix_mods", "prefix"], ["s", "pseudo.pseudo_number_of_empty_suffix_mods", "suffix"]];
const emptyOf = (S, now) => (S.it.corrupted || S.it.mirrored ? [] : EMPTY.filter(([g]) => now.open[g] > 0).map(([g, id, name]) => ({ id, name, n: now.open[g] })));
// what the search really asks for, in words: `on` = switched on in the link, `out` = left out or switched off. Same rules as groupsOf.
export function searchedOf(S, now, ids, may = null) {
  const name = (r) => r.x.text.replace(/(\d)\(-?[\d.]+--?[\d.]+\)/g, "$1"), on = [], out = [], defs = Object.entries(defencesOf(S)).filter(([, v]) => v);
  const has = (x) => filtersOf(S, x, ids).length > 0, own = new Set(Object.entries(ids).filter(([id]) => LOCAL_DEF.test(id)).map(([, o]) => o.h));
  for (const x of S.specials) (has(x) ? on : out).push(name({ x }));
  const rows = now.rows.filter((r) => !may?.rows.some((m) => m.x === r.x)), ele = rows.filter((r) => eleOf(r.x.text) > 0), eleOn = ele.some((r) => r.worth >= YELLOW) && !S.specials.length;
  for (const r of rows) {
    if (inDps(now, r)) continue;
    if (ele.includes(r)) { if (!eleOn) out.push(name(r)); continue; }
    if (!(r.worth >= GREEN || (r.worth >= YELLOW && !S.specials.length)) || !has(r.x)) { out.push(name(r)); continue; }
    // the defence part of a mod is searched as the item's total; what else the mod gives stays a search of its own
    const f = filtersOf(S, r.x, ids), rest = defs.length && !r.x.fractured ? f.filter((o) => !own.has(o.id.split(".")[1])) : f;
    if (rest.length === f.length) on.push(name(r)); else if (rest.length) on.push(name(r).split(" / ").slice(-rest.length).join(" / "));
  }
  if (eleOn) on.push((L.en ? `Elemental Resistance total (${ele.length} mod${ele.length === 1 ? "" : "s"}${S.it.implicits.some((im) => im.lines.some((l) => eleOf(l) > 0)) ? (L.en ? " and the base" : " és a base") : ""})` : `Elemental Resistance összesen (${ele.length} mod${S.it.implicits.some((im) => im.lines.some((l) => eleOf(l) > 0)) ? (L.en ? " and the base" : " és a base") : ""})`));
  if (defs.length) on.push((L.en ? `${DEFS.filter(([k]) => defs.some(([d]) => d === k)).map(([, k]) => ({ armour: "Armour", evasion: "Evasion", energy_shield: "Energy Shield" })[k]).join((L.en ? " and " : " és "))} total` : `${DEFS.filter(([k]) => defs.some(([d]) => d === k)).map(([, k]) => ({ armour: "Armour", evasion: "Evasion", energy_shield: "Energy Shield" })[k]).join((L.en ? " and " : " és "))} összesen`));
  const dps = dpsFilter(now);
  if (dps) on.push((L.en ? `${dps.name}: at least ${dps.min}` : `${dps.name}: legalább ${dps.min}`));
  if (dps?.also) on.push(L.en ? `Elemental DPS: at least ${dps.also}` : `Elemental DPS: legalább ${dps.also}`);
  if (dps) {
    for (const r of dpsRows(now, may)) if (!turned(S, now) || !FLAT_ELE.includes(r.x.type)) on.push(name(r) + (r.x.tier ? (L.en ? ` (T${r.x.tier} or better)` : ` (legalább T${r.x.tier})`) : ""));
    if (noHybrid(S, now, may)) on.push(L.en ? "no Accuracy above 60 (hybrid mod)" : "nincs rajta 60 fölötti Accuracy (hybrid mod)");
  }
  for (const e of emptyOf(S, now)) on.push((L.en ? `at least ${e.n} empty ${e.name} slot${e.n === 1 ? "" : "s"}` : `legalább ${e.n} üres ${e.name} hely`));
  return { on, out, may: may ? mayOf(S, now, may).map((m) => ({ on: m.on, gone: m.x === may.gone, name: name(m) })) : [] };
}
const LOWER = 0.85; // the search starts this far below the item's own value
const DPS_LOWER = 0.85; // the tiers of the damage mods are searched too, so the DPS may be looser (92% found next to nothing, Hubi 2026-12-25)
// set by the panel: a physical weapon's elemental DPS is asked for too (Hubi 2026-12-25)
export const tradeOpts = { elemental: true };
const MIN_ELE = 20; // less elemental DPS than this changes nothing in the price
export const extraEle = (now) => { const d = now.dps || now.dpsInfo; return d && !d.mixed && d.side === "p" && d.e >= MIN_ELE ? Math.round(d.e) : 0; };
// attack weapons: the DPS of the stronger side (both together on a mixed one) instead of the single damage mods
export function dpsFilter(now) {
  const d = now.dps || now.dpsInfo;
  if (!d) return null;
  const [key, name, v] = d.mixed ? ["dps", "DPS", d.p + d.e] : d.side === "p" ? ["pdps", "Physical DPS", d.p] : ["edps", "Elemental DPS", d.e];
  const e = tradeOpts.elemental && extraEle(now);
  return { key, name, min: Math.floor((v * DPS_LOWER) / 5) * 5, ...(e ? { also: Math.floor((e * DPS_LOWER) / 5) * 5 } : {}) };
}
const inDps = (now, r) => !!dpsFilter(now) && !r.x.fractured && changesDps(r.x);
// The good mods behind the DPS are searched by their tier next to the DPS, on any base too: by DPS alone a high % roll with a T4 flat
// is a hit (Hubi 2026-12-25).
const dpsRows = (now, may) => now.rows.filter((r) => inDps(now, r) && r.worth >= GREEN && !may?.rows.some((m) => m.x === r.x));
// Neighbouring tiers overlap ("Adds 21 to 36" is under the best T3): when the roll allows it, the search starts above the lower tier.
function tierMin(S, x, min) {
  const below = x.tier ? S.full.types.get(x.type)?.[x.tier] : null;
  if (!below || below.tx.includes("\n")) return min;
  const top = [...below.tx.replace(/\[[^\]|]*\|([^\]]*)\]/g, "$1").matchAll(/\((-?[\d.]+)-(-?[\d.]+)\)|(-?[\d.]+)/g)].map((m) => (m[3] !== undefined ? +m[3] : Math.max(+m[1], +m[2])));
  const own = [...x.text.matchAll(/(-?[\d.]+)\(-?[\d.]+-+[\d.]+\)|\((-?[\d.]+)-+(-?[\d.]+)\)|(-?[\d.]+)/g)].map((m) => (m[2] !== undefined ? (+m[2] + +m[3]) / 2 : +(m[1] ?? m[4])));
  const avg = (l) => l.reduce((a, v) => a + v, 0) / l.length;
  return top.length && min <= avg(top) && avg(own) > avg(top) ? avg(top) + 0.5 : min;
}
// The site adds up "% increased Physical Damage" of the plain and the hybrid mod: a T4 with a T4 hybrid would pass as a T2. The hybrid
// always brings Accuracy, so items with Accuracy are left out when this one has none.
// The Light Radius suffix brings Accuracy too, 60 at most: only more than that counts as the hybrid.
const ACC_FROM = 61;
const PCT_ID = "stat_1509134228", HYBRID = "LocalIncreasedPhysicalDamagePercentAndAccuracyRating", PCT_PHYS = "LocalPhysicalDamagePercent", ACC = "local_accuracy_rating";
const noHybrid = (S, now, may) => dpsRows(now, may).some((r) => r.x.type === PCT_PHYS) && !S.all.some((x) => /Accuracy/.test(x.text));
// Crossbow: a Passion of Aldur turns Flat Cold and Lightning into Fire, so the finished crossbows on the site show other elements. With such a
// mod the elemental DPS holds the flat mods, and their own lines wait switched off (Hubi 2026-12-25).
// On every other physical weapon with a flat elemental mod the element does not matter either.
export const turned = (S, now) => {
  const has = (l) => now.rows.some((r) => l.includes(r.x.type));
  return TYPES[S.cls].mixed ? has(["LocalColdDamage", "LocalLightningDamage"]) : !!TYPES[S.cls].attack && has(FLAT_ELE) && has(DAMAGE);
};
function dpsMods(S, now, ids, may) {
  const rows = dpsRows(now, may), lines = merge(rows.flatMap((r) => filtersOf(S, { ...r.x, desecrated: false, crafted: false }, ids).map(({ alts, ...f }) => (f.value ? { ...f, value: { min: tierMin(S, r.x, f.value.min) } } : f))));
  // plain and hybrid % Physical together: their sum may be a bit lower (the DPS holds it), and the hybrid's Accuracy only waits switched off (Hubi 2026-12-25)
  if (new Set(rows.map((r) => r.x.type).filter((t) => t === PCT_PHYS || t === HYBRID)).size > 1) for (const f of lines) if (f.value && f.id.endsWith(PCT_ID)) f.value.min = Math.floor((f.value.min * LOWER) / 5) * 5;
  for (const f of lines) if (f.id.endsWith("." + ids[ACC]?.h)) f.disabled = true;
  if (turned(S, now)) { const flat = new Set(now.rows.filter((r) => inDps(now, r)).filter((r) => FLAT_ELE.includes(r.x.type)).flatMap((r) => filtersOf(S, { ...r.x, desecrated: false, crafted: false }, ids).map((f) => f.id))); for (const f of lines) if (flat.has(f.id)) f.disabled = true; }
  const out = lines.length ? [{ type: "and", filters: lines }] : [];
  if (lines.length && noHybrid(S, now, may) && ids[ACC]) out.push({ type: "not", filters: ["explicit", ...[...ids[ACC].k].map((k) => KIND[k])].map((k) => ({ id: `${k}.${ids[ACC].h}`, value: { min: ACC_FROM } })) });
  return out;
}
export function defencesOf(S) {
  const out = {};
  if (!TYPES[S.cls].armour || !DEFS.some(([, k]) => S.props?.[k]?.max)) return out;
  const st = {};
  for (const x of S.all) {
    // the item's own lines, in any order: "+90(76-95) to Armour" is flat, "41(39-42)% increased Armour" is a percentage
    for (const l of x.text.split(" / ")) {
      const v = +(l.match(/-?[\d.]+/) || [0])[0], inc = /% increased .*(Armour|Evasion|Energy Shield)/.test(l) && !/Rate/.test(l), flat = /^\+?[\d.(). -]+to (Armour|Evasion Rating|maximum Energy Shield)( and .*)?$/.test(l);
      if (inc || flat) for (const [key, , re] of DEFS) if (re.test(l)) { const o = (st[key] ||= { flat: 0, inc: 0 }); o[inc ? "inc" : "flat"] += v; }
    }
  }
  for (const [key, prop] of DEFS) {
    const base = S.props[prop]?.max, o = st[key] || { flat: 0, inc: 0 };
    out[key] = base ? Math.round((base + o.flat) * (1 + o.inc / 100) * 1.2) : 0;
  }
  return out;
}

// two mods with the same trade id (prefix and suffix rarity) are one line on the item: their values add up
function merge(list) {
  const out = new Map();
  for (const f of list) { const o = out.get(f.id); if (o?.value && f.value) o.value.min += f.value.min; else if (!o) out.set(f.id, structuredClone(f)); }
  return [...out.values()];
}
// `may` (crafted): the mods of which one goes at random. They get a group of their own, the one we hope to lose switched off (Hubi).
function groupsOf(S, now, ids, may) {
  const isEle = (r) => eleOf(r.x.text) > 0, get = (l) => l.flatMap((r) => filtersOf(S, r.x, ids));
  const free = (r) => !may?.rows.some((m) => m.x === r.x);
  const rows = now.rows.filter((r) => !inDps(now, r) && free(r));
  const green = rows.filter((r) => r.worth >= GREEN && !isEle(r)), yellow = rows.filter((r) => r.worth >= YELLOW && r.worth < GREEN && !isEle(r)), ele = now.rows.filter((r) => isEle(r) && free(r));
  // unrated special mods are what may give the price: they are searched first, and the medium mods only wait switched off
  const rare = S.specials.flatMap((x) => filtersOf(S, x, ids));
  const all = merge(get([...green, ...yellow])), wanted = new Set(get(yellow).map((f) => f.id));
  const and = (filters) => ({ type: "and", filters });
  // each line switched off, not the group: the site folds a switched-off group, so its lines could not be seen
  const off = (filters) => and(filters.map((f) => ({ ...f, disabled: true })));
  // the same mods without the fracture, switched off: easy to swap when there are too few hits. A total where the item has the mod twice.
  const good = [...green, ...yellow], plain = (l) => l.flatMap((r) => filtersOf(S, { ...r.x, fractured: false }, ids));
  const swap = new Set(plain(good.filter((r) => r.x.fractured)).map((f) => f.id));
  const swaps = merge(plain(good)).filter((f) => swap.has(f.id));
  // a stat with several ids is a "count" group of its own: any one of the ids is enough
  const either = ({ alts, id, ...f }) => {
    const more = swaps.filter((o) => o.alts && o.alts.length === alts.length && o.id.split(".")[1] === id.split(".")[1] && o.id !== id);
    return { type: "count", value: { min: 1 }, filters: [...[id, ...alts].map((i) => ({ id: i, ...f })), ...more.flatMap((o) => [o.id, ...o.alts].map((i) => ({ id: i, value: o.value, disabled: true })))] };
  };
  const groups = (l) => [and(l.filter((f) => !f.alts)), ...l.filter((f) => f.alts).map(either)];
  const out = [...groups(merge(get(green))), ...(rare.length ? [off(all.filter((f) => wanted.has(f.id) && !f.alts))] : groups(all.filter((f) => wanted.has(f.id))))];
  out.unshift(...groups(merge(rare))); // yellow ones apart, so they can be switched off
  if (may) {
    const main = new Map(out.flatMap((g) => g.filters).map((f) => [f.id, f.value?.min || 0]));
    out.push(and(mayOf(S, now, may).flatMap(({ x, on, total }) => (total ? [{ id: PSEUDO_ELE, value: { min: total } }] : filtersOf(S, x, ids).map(({ alts, ...f }) => ({ ...f, ...(f.value ? { value: { min: f.value.min + (main.get(f.id) || 0) } } : {}) }))).map((f) => ({ ...f, ...(on ? {} : { disabled: true }) })))));
  }
  // each fractured mod in a group of its own with its plain version, switched off, right under it (Hubi)
  for (const r of good.filter((o) => o.x.fractured)) {
    const twins = swaps.filter((f) => !f.alts && plain([r]).some((o) => o.id === f.id)), marked = new Set(twins.map((f) => "fractured." + f.id.split(".")[1])), pair = [];
    for (const g of out) if (g.type === "and") { pair.push(...g.filters.filter((f) => marked.has(f.id))); g.filters = g.filters.filter((f) => !marked.has(f.id)); }
    if (twins.length) out.push({ ...and([...pair, ...twins.map((f) => ({ ...f, disabled: true }))]) });
  }
  if (ele.some((r) => r.worth >= YELLOW)) {
    const total = ele.reduce((a, r) => a + eleOf(r.x.text) * (lowest(S, r.x)[0] || 0), 0) + S.it.implicits.reduce((a, im) => a + im.lines.reduce((b, l) => b + eleOf(l) * firstLow(l), 0), 0);
    // one group: the total, and the exact ones right under it, switched off (Hubi)
    out.push(and([{ id: PSEUDO_ELE, value: { min: total }, ...(rare.length ? { disabled: true } : {}) }, ...off(merge(get(ele))).filters]));
  }
  if (Object.keys(defencesOf(S)).length) {
    // the total defence is what counts there: the single defence mods wait switched off (a fractured one stays, it is a value of its own)
    const own = new Set(Object.entries(ids).filter(([id]) => LOCAL_DEF.test(id)).map(([, o]) => o.h)), isDef = (f) => !f.disabled && !f.id.startsWith("fractured.") && own.has(f.id.split(".")[1]);
    const singles = out.flatMap((g) => g.filters.filter(isDef));
    for (const g of out) g.filters = g.filters.filter((f) => !isDef(f));
    out.push(off(singles));
  }
  doubleRarity(S, now, ids, may, out);
  craftedTotals(S, now, ids, may, out);
  return desecratedToo(out).filter((g) => g.filters.length);
}
// Rarity comes as a prefix and as a suffix. The site's plain line adds them up, a crafted (or desecrated) one included, so with two such
// mods the plain line asks for more than any single mod can roll: only items with both match (Hubi 2026-12-29).
// Not with a fractured one: not known whether the plain line counts it.
const RARITY = "base_item_found_rarity_+%", RARITY_TYPES = ["ItemFoundRarityIncreasePrefix", "ItemFoundRarityIncrease"];
function doubleRarity(S, now, ids, may, groups) {
  const two = now.rows.filter((r) => r.x.m?.s.some(([id]) => id === RARITY) && r.x !== may?.gone && r.worth >= (S.specials.length ? GREEN : YELLOW));
  if (two.length < 2 || two.some((r) => r.x.fractured)) return;
  const single = Math.max(...RARITY_TYPES.flatMap((t) => (S.full.types.get(t) || []).flatMap((m) => [...m.tx.matchAll(/(\d+)\)?%/g)].map((n) => +n[1]))));
  const min = Math.max(two.reduce((a, r) => a + lowest(S, r.x)[0], 0), single + 1), id = `explicit.${ids[RARITY]?.h}`;
  for (const f of groups.flatMap((g) => g.filters)) if (f.id === id && !f.disabled) f.value = { min };
}
// The same for Life and Mana when one of the two mods is crafted (an Essence next to a hybrid mod): the plain line holds their total.
function craftedTotals(S, now, ids, may, groups) {
  for (const stat of ["base_maximum_life", "base_maximum_mana"]) {
    const rows = now.rows.filter((r) => r.x.m?.s.some(([id]) => id === stat) && r.x !== may?.gone && r.worth >= (S.specials.length ? GREEN : YELLOW));
    if (rows.length < 2 || !rows.some((r) => r.x.crafted) || rows.some((r) => r.x.fractured)) continue;
    const id = `explicit.${ids[stat]?.h}`;
    const min = rows.reduce((a, r) => a + (filtersOf(S, { ...r.x, crafted: false, desecrated: false }, ids).find((f) => f.id === id)?.value?.min || 0), 0);
    for (const f of groups.flatMap((g) => g.filters)) if (f.id === id && !f.disabled) f.value = { min };
  }
}
// the mods that may go: switched on when they matter and stay in the best case. A lone elemental resistance is searched by the total.
function mayOf(S, now, may) {
  const ele = (r) => eleOf(r.x.text) > 0, lone = may.rows.filter(ele).length === 1 && now.rows.filter((r) => ele(r) && !may.rows.some((m) => m.x === r.x)).length === 0;
  const base = S.it.implicits.reduce((a, im) => a + im.lines.reduce((b, l) => b + eleOf(l) * firstLow(l), 0), 0);
  return may.rows.map((r) => ({ x: r.x, on: r.x !== may.gone && !inDps(now, r) && r.worth >= (S.specials.length ? GREEN : YELLOW), total: lone && ele(r) ? eleOf(r.x.text) * (lowest(S, r.x)[0] || 0) + base : 0 }));
}
// A desecrated mod is worth as much as the same mod without it: either kind is a hit
function desecratedToo(groups) {
  const isDes = (f) => f.id.startsWith("desecrated."), twin = (f) => ({ ...f, id: "explicit." + f.id.split(".")[1] }), pair = (f) => (isDes(f) ? [f, twin(f)] : [f]);
  return groups.flatMap((g) => {
    if (g.type !== "and") return [{ ...g, filters: g.filters.flatMap(pair) }];
    const on = g.filters.filter((f) => isDes(f) && !f.disabled);
    return [{ ...g, filters: g.filters.filter((f) => !on.includes(f)).flatMap(pair) }, ...on.map((f) => ({ type: "count", value: { min: 1 }, filters: pair(f) }))];
  });
}
// The item as a craft step would leave it: `typical` from advisor.js. The new mod is always searched, whatever its points are.
export function crafted(S, { list, now, aim, may }, fractured) {
  const it = { ...S.it, fractured: S.it.fractured || fractured };
  return { may, S: { ...S, it, mods: list, all: [...list, ...S.specials], desecrated: null }, now: { ...now, rows: now.rows.map((r) => (r.x === aim ? { ...r, pts: Math.max(r.pts, GREEN), worth: Math.max(r.worth, GREEN) } : r)) } };
}
// The trade site of PoE2 1.0: the whole search is the last part of the address, gzipped JSON in base64url (checked on a real address
// of Hubi's, 2026-12-24). It ignores the old site's ?q=. The JSON is the bare query; results come sorted by price anyway.
export const SITE = "https://pathofexile2.com/trade/search/poe2/";
const packed = (query) => btoa(String.fromCharCode(...gzipSync(strToU8(JSON.stringify(query)), { mtime: 0, level: 9 }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// A fractured item is always searched as fractured (Hubi): by its fractured mod when that is in the search, and the item filter stays "any",
// so switching to the plain version of the mod is enough; by the item filter otherwise. A desecrated item is searched as "any".
// So is one without a free slot: whether it can still be desecrated only matters while there is room (Hubi 2026-12-25).
// the good mods of the item as it is now, on the same base; null when nothing is worth searching for
// Jewels: the set's mods (else the good ones), by the base name. Mana on Kill has its own id on jewels.
const JEWEL_IDS = { "maximum_mana_%_gained_on_kill": "stat_1604736568" };
export function jewelSearch(now) {
  const set = now.jewel?.set, two = now.jewel?.two;
  if (set) return [...set.mods, ...(set.plus || [])];
  if (two) return two.mods;
  return now.rows.filter((r) => r.level >= 3).map((r) => r.x);
}
function jewelUrl(S, now, ids, league) {
  const filters = jewelSearch(now).flatMap((x) => (x.m?.s || []).map(([id]) => ({ h: JEWEL_IDS[id] || ids[id]?.h })).filter((o) => o.h).map((o) => ({ id: "explicit." + o.h })));
  if (!filters.length) return null;
  const yes = (v) => ({ option: v ? "true" : "false" });
  const query = { status: { option: "securable" }, type: S.it.base, stats: [{ type: "and", filters }], filters: { type_filters: { filters: { rarity: { option: "rare" } } }, trade_filters: { filters: { price: { option: "exalted_chaos_divine" } } }, misc_filters: { filters: { corrupted: yes(S.it.corrupted), mirrored: yes(S.it.mirrored) } } } };
  return `${SITE}${encodeURIComponent(league)}/${packed(query)}`;
}
// Tablets: the combination's mods from the tablet's own rolls (Hubi 2027-01-02: the lowest rolls of the same pair sell for a third).
export function tabletSearch(now) {
  const c = now.tablet?.combo;
  if (c) return c.mods.map((h) => ({ x: h.x, min: rangeOf(h.x) ? h.x.val : h.min }));
  // no combination: the tablet's own mods, no least values, to check what such a tablet really sells for (Hubi 2026-12-30)
  return now.rows.filter((r) => TABLET_IDS[r.x.type]).map((r) => ({ x: r.x }));
}
function tabletUrl(S, now, league) {
  const one = [], either = [];
  for (const o of tabletSearch(now)) {
    const ids = [].concat(TRADE_STAT[o.x.type] ? "stat_" + TRADE_STAT[o.x.type] : TABLET_IDS[o.x.type] || []).map((h) => ({ id: "explicit." + h, ...(o.min ? { value: { min: o.min } } : {}) }));
    // "1 additional ..." and "(1-2) additional ..." are two lines on the site: either of them
    if (ids.length > 1) either.push({ type: "count", value: { min: 1 }, filters: ids }); else one.push(...ids);
  }
  if (!one.length && !either.length) return null;
  const query = { status: { option: "securable" }, type: S.it.base, filters: { type_filters: { filters: { rarity: { option: S.it.rarity.toLowerCase() } } }, trade_filters: { filters: { indexed: { option: "3days" }, price: { option: "exalted_chaos_divine" } } }, misc_filters: { filters: { corrupted: { option: S.it.corrupted ? "true" : "false" }, mirrored: { option: S.it.mirrored ? "true" : "false" } } } },
    stats: [{ type: "and", filters: [{ id: "pseudo.pseudo_number_of_uses_remaining", value: { min: Math.min(10, S.it.uses ?? 10) } }] }, ...(one.length ? [{ type: "and", filters: one }] : []), ...either] };
  return `${SITE}${encodeURIComponent(league)}/${packed(query)}`;
}
export function tradeUrl(S, now, ids, league, sameBase = false, needLevel = S.it.ilvl, may = null) {
  if (TYPES[S.cls].jewel) return jewelUrl(S, now, ids, league);
  if (TYPES[S.cls].tablet) return tabletUrl(S, now, league);
  const stats = groupsOf(S, now, ids, may);
  const dps = dpsFilter(now);
  if (!stats.length && !dps) return null;
  // the exact element waits switched off on the site: any element is enough unless the user ticks it
  if (dps?.also && !turned(S, now)) { const f = now.rows.filter((r) => inDps(now, r) && FLAT_ELE.includes(r.x.type)).flatMap((r) => filtersOf(S, r.x, ids)).map(({ alts, ...o }) => ({ ...o, disabled: true })); if (f.length) stats.push({ type: "and", filters: f }); }
  if (dps) stats.push(...dpsMods(S, now, ids, may));
  const empty = emptyOf(S, now);
  if (empty.length) stats.push({ type: "and", filters: empty.map((e) => ({ id: e.id, value: { min: e.n } })) }); // a group of its own, easy to switch off
  const defs = Object.entries(defencesOf(S)).map(([k, v]) => [k, v ? { min: Math.floor((v * LOWER) / 5) * 5 } : { max: 0 }]);
  const byMod = stats.some((g) => g.type !== "not" && g.filters.some((f) => !f.disabled && f.id.startsWith("fractured.")));
  const yes = (v) => ({ option: v ? "true" : "false" });
  const query = {
    status: { option: "securable" }, ...(sameBase ? { type: S.it.base } : {}), stats,
    filters: {
      trade_filters: { filters: { price: { option: "exalted_chaos_divine" } } }, type_filters: { filters: { category: { option: TYPES[S.cls].category }, rarity: { option: "rare" }, ...(S.it.quality && !TYPES[S.cls].armour && !TYPES[S.cls].weapon ? { quality: { min: S.it.quality } } : {}), ...(S.it.ilvl ? { ilvl: { min: needLevel } } : {}) } },
      ...(defs.length ? { equipment_filters: { filters: { ...Object.fromEntries(defs), ...(S.extra ? { rune_sockets: { min: S.it.sockets } } : {}) } } } : {}),
      ...(dps ? { equipment_filters: { filters: { [dps.key]: { min: dps.min }, ...(dps.also ? { edps: { min: dps.also } } : {}), ...(S.extra ? { rune_sockets: { min: S.it.sockets } } : {}) } } } : {}),
      misc_filters: { filters: { corrupted: yes(S.it.corrupted), ...(byMod ? {} : { fractured_item: yes(S.it.fractured || S.it.mods.some((m) => m.fractured)) }), ...(S.desecrated === null || S.desecrated || !empty.length ? {} : { desecrated: yes(false) }), sanctified: yes(S.it.sanctified), mirrored: yes(S.it.mirrored) } },
    },
  };
  return `${SITE}${encodeURIComponent(league)}/${packed(query)}`;
}
