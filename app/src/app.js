import { RULES as TABLET, TABLET_BASES, loadRules, rangeOf, rollMeasured } from "./tablet.js";
import { RULES as MAP, STATS, comboName, judgeMap, mapUrl, mapSearch } from "./map.js";
import { setupRules, rulesPage, showRule, newRule, closeEdit, tabletName } from "./rules_ui.js";
import { SETS, scoreOfSet, setSetScore, resetSets, changedSets, setData, putSets } from "./jewel.js";
import { normLine } from "./parser.js";
import { L, tx } from "./i18n.js";
import { dpsFilter, tradeUrl, searchedOf, crafted, defencesOf, SITE, tradeOpts, extraEle, turned, jewelSearch, tabletSearch } from "./trade.js";
import { ATTRS, TYPES } from "./types.js";
import { BOOT, invoke, listen, openUrl, read, write, setOption } from "./host.js";
import { changesDps } from "./weapons.js";
import { EARLY_PRICE, createAdvisor, isFree, sideOf, WARN, CRAFT_FROM, DEAR_FROM, margin } from "./advisor.js";
const ITEMKEY = "ring-item-v1";
const ratings = Object.fromEntries(Object.entries(TYPES).map(([c, t]) => [c, Object.assign({ ...DEFAULTS[c] }, widen(c, read(t.key)))])), items = read(ITEMKEY);
// the shared defence list of the armour types, and which levels the user chose (they win over the base type exceptions)
const DEFENCE = "armour-defence-ratings-v1", keyOf = (c) => TYPES[c]?.key || DEFENCE;
ratings.Defence = Object.assign({ ...DEFAULTS.Defence }, read(DEFENCE));
ratings.Tablet = { ...DEFAULTS.Tablet };
const touched = Object.fromEntries(Object.keys(ratings).map((c) => [c, new Set(Object.keys(c === "Tablet" ? {} : widen(c, read(keyOf(c)))))]));
// ---- levels by kind of base ("Mod@str"): levelAt = what counts on that base, isSplit = the bases differ
const levelAt = (l, key, a) => l[`${key}@${a}`] ?? l[key];
const kindsOf = (cls, key) => ((TYPES[cls]?.armour || TYPES[cls]?.kinds) && listOf(cls, key) === cls && !/^[bdx]:/.test(key) && !BLOOD[cls]?.[key] ? A.kindsOf(cls, key) : []);
const isSplit = (cls, key, l = ratings[cls]) => new Set(kindsOf(cls, key).map((a) => levelAt(l, key, a))).size > 1;
const isTouched = (at, key) => touched[at].has(key) || ATTRS.some((a) => touched[at].has(`${key}@${a}`));
// `bases`: only on these kinds of base, otherwise on all of them; where everything is the default again, the user's mark goes too
function setLevel(at, key, level, bases) {
  const mine = ratings[at], def = DEFAULTS[at], put = (k) => { mine[k] = level; touched[at].add(k); };
  if (bases) for (const a of bases) put(`${key}@${a}`);
  else { put(key); for (const a of ATTRS) { const k = `${key}@${a}`; if (def[k] !== undefined) put(k); else { delete mine[k]; touched[at].delete(k); } } }
  if (def[key] === undefined || mine[key] !== def[key] || ATTRS.some((a) => levelAt(mine, key, a) !== levelAt(def, key, a))) return;
  for (const k of [key, ...ATTRS.map((a) => `${key}@${a}`)]) { touched[at].delete(k); if (def[k] === undefined) delete mine[k]; }
}
// levels saved before the bases had their own: a mod's level counted on every base. Sceptre levels from before the Squire were
// meant for minions, so they must not reach the Squire's own levels.
function widen(at, l) {
  for (const k of Object.keys(l)) if (!k.includes("@") && !ATTRS.some((a) => `${k}@${a}` in l)) for (const a of ATTRS) if (a !== "squire" && `${k}@${a}` in DEFAULTS[at]) l[`${k}@${a}`] = l[k];
  return l;
}
// the list a mod's level is stored in
const listOf = (cls, key) => (TYPES[cls]?.armour && key in DEFAULTS.Defence ? "Defence" : cls);
// the chosen league decides both the material prices and where the trade link searches
const LEAGUE = "league-v1", P = { ...DATA.prices[0] };
const setLeague = (name) => Object.assign(P, DATA.prices.find((x) => x.league === name) || DATA.prices[0]);
setLeague(read(LEAGUE).name);
// ---- build profiles: a name and only the levels that differ from the user's own ones ("Általános"), laid over them.
// `view` / `viewTouched` are what the scoring reads; `ratings` / `touched` stay the general levels.
const PROFILES = "profiles-v1";
let profiles = read(PROFILES).list || [];
let prof = null, editing = null; // the profile the panel scores with / the one the settings window edits
const view = {}, viewTouched = {}, keyed = {};
const profileById = (id) => profiles.find((p) => p.id === id) || null;
const saveProfiles = () => write(PROFILES, { list: profiles });
// a profile's level for a mod covers every kind of base unless it names one itself
function overlay(levels, own) {
  for (const k of Object.keys(own)) if (!k.includes("@")) for (const a of ATTRS) delete levels[`${k}@${a}`];
  return Object.assign(levels, own);
}
function apply(p) {
  for (const c of Object.keys(ratings)) {
    const own = p?.levels[c] || {};
    view[c] = overlay({ ...ratings[c] }, own);
    viewTouched[c] = new Set([...touched[c], ...Object.keys(own)]);
    keyed[c] = new Set(Object.keys(own).filter((k) => own[k] === 4).map((k) => k.split("@")[0]));
  }
  for (const c of Object.keys(ratings)) if (TYPES[c]?.armour) for (const k of keyed.Defence) keyed[c].add(k);
}
const keysOf = (p, at, key) => Object.keys(p?.levels[at] || {}).filter((k) => k === key || k.startsWith(key + "@"));
const inProfile = (p, at, key) => keysOf(p, at, key).length > 0;
function dropProfile(p, at, key) {
  for (const k of keysOf(p, at, key)) delete p.levels[at][k];
  if (p.levels[at] && !Object.keys(p.levels[at]).length) delete p.levels[at];
}
function setProfile(p, at, key, level, bases) {
  const l = (p.levels[at] ||= {});
  if (bases) for (const a of bases) l[`${key}@${a}`] = level;
  else { for (const k of keysOf(p, at, key)) delete l[k]; l[key] = level; }
  // only what differs is kept
  const merged = overlay({ ...ratings[at] }, Object.fromEntries(keysOf(p, at, key).map((k) => [k, l[k]])));
  if (merged[key] === ratings[at][key] && ATTRS.every((a) => levelAt(merged, key, a) === levelAt(ratings[at], key, a))) dropProfile(p, at, key);
}
apply(null);
const A = createAdvisor({ ...DATA, prices: P, ratings: view, touched: viewTouched, keyed }), $ = (id) => document.getElementById(id);
// "A, B és C"
const list = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")}${L.en ? " and " : " és "}${l.at(-1)}`);
const many = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const hu = (x) => (L.en ? x.toFixed(1) : x.toFixed(1).replace(".", ","));
const col = (v) => (v >= 7.5 ? "var(--c6cc46c)" : v >= 5 ? "var(--cd9b64a)" : "var(--cd9675a)");
const TRADE = () => SITE + encodeURIComponent(P.league);
const BANG = '<span class="bang">⚠</span> ';
// off by default: any base may come, which finds more (Hubi)
const SAMEBASE = "trade-same-base-v1";
let sameBase = read(SAMEBASE).on === true;
const WITHELE = "trade-elemental-v1"; tradeOpts.elemental = read(WITHELE).on !== false;
const searchUrl = (n) => tradeUrl(S, n, DATA.tradeIds, P.league, sameBase, A.needLevel(S));
// the materials of a step, one under the other, with the picture and the name they have in the game
const icon = (name) => { const i = ICONS.of[name]; return `<i class="ic"${i === undefined ? "" : ` style="background-image:url(data:image/webp;base64,${ICONS.pics[i]})"`}></i>`; };
const materials = (name) => name.split(" + ").map((part) => {
  const bone = part.match(/^Desecrate \((.+)\)$/)?.[1];
  if (bone) { const n = /^(Ancient|Altered) /.test(bone) ? bone : "Preserved " + bone; return [n, `${esc(n)} <span class="sub">(desecrate)</span>`]; }
  return [part.replace(/^[\d–]+× /, "").replace(/ \(.+\)$/, ""), esc(part)];
}).map(([n, text]) => `<span class="mat">${icon(n)}<span>${text}</span></span>`).join("");
const mark = (c) => (c !== null && c > WARN ? BANG : "") + money(c);
const LEVEL = { get 4() { return L.en ? "Very strong" : "Nagyon erős"; }, get 3() { return L.en ? "Strong" : "Erős"; }, get 2() { return L.en ? "Medium" : "Közepes"; }, get 1() { return L.en ? "Weak" : "Gyenge"; }, get 0() { return L.en ? "Does not count" : "Nem számít"; }, get [-1]() { return L.en ? "Unknown" : "Nem ismert"; } };
// a mod that has no level from the maker (-1 or nothing): the user is asked to rate it, and can take the rating back
const noDefault = (cls, key) => !!key && key !== "dps" && !((DEFAULTS[listOf(cls, key)][key] ?? -1) >= 0) && !/^[bd]:/.test(key) && !kindsOf(cls, key).some((a) => levelAt(DEFAULTS[cls], key, a) >= 0);
const levelsFor = (cls, key, inProf) => (noDefault(cls, key) ? [4, 3, 2, 1, 0, -1] : inProf && key !== "dps" ? [4, 3, 2, 1, 0] : /^[bdx]:/.test(key) || DEFAULTS[listOf(cls, key)][key] === 0 ? [4, 3, 2, 1, 0] : [4, 3, 2, 1]);
const isUnknown = (r) => !!(r.unknown || r.none || r.level < 0);
// back to the maker's level (or to "unknown")
function dropLevel(at, key) {
  for (const k of [key, ...ATTRS.map((a) => `${key}@${a}`)]) { touched[at].delete(k); if (DEFAULTS[at][k] === undefined) delete ratings[at][k]; else ratings[at][k] = DEFAULTS[at][k]; }
}
const DIR = { attack: "Attack", spell: "Caster", minion: "Minion", squire: "Squire" };
const NAME = Object.fromEntries(Object.entries(NAMES).map(([c, l]) => [c, Object.fromEntries(l)]));
const RUNEOF = DATA.runeOf;
// the type shown in the settings
const byBaseOpen = new Set(); // mods whose levels by base are unfolded
let tab = "Ring", part = (L.en ? "mod" : "mod");
const GEN = { p: "Prefix", s: "Suffix" };
const BASE = { str: "Armour", dex: "Evasion", int: "Energy Shield", minion: "Minion", squire: "Squire" };
let openGroup = null; // null: not touched yet (a lone group is then open by itself), "": closed by the user
const inEx = (c) => Math.max(1, Math.round(c * P.exPerDiv));
// a step whose material count is not fixed has a price from - to
const priceOf = (s) => {
  if (!s.costs || !P.exPerDiv) return money(s.cost);
  const [a, b] = s.costs, f = (c) => (c < 10 ? hu(c) : String(Math.round(c))), span = (x, y) => (x === y ? x : `${x}–${y}`);
  return b < 0.1 ? `~${span(inEx(a), inEx(b))} ex` : `~${span(f(a), f(b))} div${a < 1 ? ` (${span(inEx(a), inEx(b))} ex)` : ""}`;
};
// up to 1 div also in Exalted, so that two steps can be compared at a glance (Hubi thought in ex)
const money = (c) => (c === null ? (L.en ? "price unknown" : "ár nem ismert") : c < 0.1 ? `~${inEx(c)} ex` : `~${c < 10 ? hu(c) : Math.round(c)} div${c < 1 && P.exPerDiv ? ` (${inEx(c)} ex)` : ""}`);
// openGoal: index of a recommended idea, "other" (the type in `other`, picked from the list of all mods) or null
// `instead`: index in S.mods of the mod the other one should replace, "" = any
const mode = "mod";
// the overview of all samples is open
let over = true;
// what the item list shows; empty while the overview is open
let shown = "";
let S, G, other = null, instead = "", sel = null, onlyHere = false, hash = "", settings = false, openGoal = null;

const hashOf = (t) => { let h = 5381; for (const c of t.replace(/\r/g, "").replace(/^Note:.*$/m, "").trim()) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return "h" + h.toString(36); };
const nameOf = (key) => NAME[S.cls][key] ?? (TYPES[S.cls].armour ? NAME.Defence[key] : undefined);
const otherNow = () => { const c = G.others.find((o) => o.type === other); return c && A.instead(S, c, instead === "" ? null : S.mods[+instead]); };
const goalNow = () => (openGoal === null ? null : openGoal === "other" ? otherNow() : G.list[openGoal]) || null;
// mods only an essence or alloy gives have no name of their own: the text without its numbers, like the names of the others
const bare = (t) => t.split(" / ").map((p) => { if (/^\S+% increased maximum Life$/.test(p)) return "% maximum Life"; const x = p.replace(/^[+-]?\(?[\d.]+(-[\d.]+\))?%? (to |of |increased )?/, "").replace(/^Gain \S+% of Damage as Extra (\w+) Damage$/, "Gain Damage as Extra $1"); return x[0].toUpperCase() + x.slice(1); }).join(" + ");
// the side is written next to it, so "(prefix)" would say it twice
const bloodName = (t) => t.text.replace(/\(-?[\d.]+-+[\d.]+\)/g, (r) => r.replace("--", "-"));
const plainName = (g) => g.blood ? bloodName(g.blood) : g.types ? (g.type === "DamageGainedAsElemental" ? `Extra ${g.types.map((t) => t.replace("DamageGainedAs", "")).join(" / ")} Damage` : "Elemental Resistance") : (g.vial ? (L.en ? `Bloodmark mod (${g.vial.replace("Bloodvial of ", "")})` : `Bloodmark mod (${g.vial.replace("Bloodvial of ", "")})`) : (nameOf(g.type) || bare(g.tiers[0].text)).replace(/ \((prefix|suffix)\)$/, ""));
// the Bloodmark and Genesis Tree mods as they are listed in the settings
const BLOOD = {};
for (const data of [DATA.blood, DATA.genesis]) for (const [c, l] of Object.entries(data)) for (const b of l) (BLOOD[c] ||= {})[b.key] = b.tx.replace(/\n/g, " ");
const goalName = (g) => esc(plainName(g));
const priceTime = () => new Date(P.time).toLocaleString(L.en ? "en-GB" : "hu-HU", { timeZone: "Europe/Budapest", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const modName = (r) => nameOf(r.keys?.[0] ?? r.key) || r.x?.text || r.text;

// one line when mods pull different ways; which ones is told on the mod itself (Hubi 2026-12-25: fewer boxes)
function clashInfo(n) {
  const all = [...n.rows, ...n.implicit].filter((r) => !isFree(S, r));
  const found = TYPES[S.cls].directions.map((d) => [d, all.filter((r) => sideOf(r.x.text) === d)]).filter(([, l]) => l.length);
  const out = { lines: [], sides: [] }, low = (l) => l.some((r) => r.why.includes("ütközik"));
  if (found.length > 1 && !prof) {
    const others = found.filter(([d]) => d !== n.dir);
    out.sides = n.dir ? others.map(([d]) => d).filter((d) => A.choicesOf(S).includes(d)) : [found.find(([d]) => d === "spell")?.[0] ?? found[0][0]];
    const names = list(others.map(([d]) => DIR[d]));
    if (!n.dir) out.lines.push(T(`Általános buildhez pontozva. ${list(found.map(([d]) => DIR[d]))} mod is van rajta.`, `Scored for a general build. It has ${list(found.map(([d]) => DIR[d]))} mods.`));
    else if (low(others.flatMap(([, l]) => l))) out.lines.push(T(`${DIR[n.dir]} buildhez pontozva. ${names} mod itt kevesebbet ér.`, `Scored for ${DIR[n.dir]}. ${names} mods are worth less.`));
  }
  const el = n.rows.filter((r) => !isFree(S, r) && /^(FireDamagePercentage|ColdDamagePercentage|LightningDamagePercentage|IncreasedChaosDamage)$|SpellSkillGemLevelWeapon$/.test(r.keys[0]) && !/^GlobalIncreaseSpell/.test(r.keys[0]));
  if (el.length > 1 && low(el)) out.lines.push(T("Más-más elemet erősítő modok: a gyengébbik kevesebbet ér.", "Mods for different elements: the weaker one is worth less."));
  if (TYPES[S.cls].attack && !out.lines.length && low(n.rows)) out.lines.push(T(`${n.side === "p" ? "Physical" : "Elemental"} fegyver: ami nem illik hozzá, kevesebbet ér.`, `${n.side === "p" ? "Physical" : "Elemental"} weapon: mods that do not fit it are worth less.`));
  return out;
}

const short = (t) => t.replace(/\(-?[\d.]+--?[\d.]+\)/g, "").replace(/increased /, "inc. ").replace(/ [Dd]amage to Attacks/, " to Attacks");
// the general level of a mod on this item, whatever the open profile says
const generalLevel = (key) => {
  const by = S.attrs.map((a) => ratings[S.cls][`${key}@${a}`]).filter((v) => v !== undefined);
  return by.length ? Math.max(...by) : ratings[S.cls][key] ?? (TYPES[S.cls].armour ? ratings.Defence[key] : undefined);
};
// where the next click saves, while a profile is open: "item" | "profile" | "general"
let target = "profile";
function editor(r, clash, id, question) {
  const base = r.base ? S.it.base : "";
  const p = profileById(prof), keys = r.keys || [];
  const to = !p ? null : r.here || (onlyHere && sel === id) ? "item" : sel === id ? target : "profile";
  const over = !!p && keys.some((k) => inProfile(p, listOf(S.cls, k), k));
  let level = isUnknown(r) ? -1 : r.level;
  if (to === "general" && over) level = generalLevel(keys.find((k) => inProfile(p, listOf(S.cls, k), k))) ?? -1;
  const btns = levelsFor(S.cls, keys[0] || "", to === "profile").map((k) => `<button class="set${level === k ? " on" + (k < 0 ? "x" : k) : ""}" data-k="${k}">${LEVEL[k]}</button>`).join("");
  const shared = TYPES[S.cls].armour && keys.some((k) => k in DEFAULTS.Defence);
  // where the bases differ, the panel changes the level only on bases like this one
  const where = keys.some((k) => isSplit(S.cls, k, view[S.cls])) ? S.attrs.map((a) => BASE[a]).join(" / ") + (S.kind ? " " : T(" alapú ", " ")) : "";
  const everywhere = base ? T(`minden ${base} itemen`, `on every ${base}`) : T(`minden ${shared ? "armouron" : where + TYPES[S.cls].label + " itemen"}`, `on every ${shared ? "armour piece" : where + TYPES[S.cls].label}`);
  const head = `<div class="ask">${question || T("Milyen erős?", "How strong is it?")}</div><div>${btns}</div>`;
  if (p) {
    const choice = (v, text) => `<label><input type="radio" name="to-${id}" class="to" value="${v}"${to === v ? " checked" : ""}> ${text}</label>`;
    return head + `<div class="ask">${T("Hova mentse?", "Where to save it?")}</div>`
      + choice("item", T("Csak ennél az itemnél", "Only on this item"))
      + choice("profile", `${T("Ebbe a profilba", "In this profile")}: <b>${esc(p.name)}</b>`)
      + choice("general", `${T("Általános", "General")}: ${everywhere}`)
      + (to === "general" && over ? `<div class="dim">${T("Ebben a profilban továbbra is a profil szintje számít.", "In this profile the profile's own level still counts.")}</div>` : "");
  }
  const mine = r.here || (onlyHere && sel === id) ? " checked" : "";
  return head + `<label><input type="checkbox" class="only"${mine}> ${T("Csak ennél az itemnél", "Only on this item")} <span class="dim">(${T("pipa nélkül", "unticked")}: ${everywhere})</span></label>`;
}
// Every row reads the same way (Hubi 2026-12-25): signal bars = how strong the mod is (no colour), then where it
// comes from, the tier and the points, both green / yellow / red.
const bars = (level) => `<span class="bars"${level === undefined ? "" : ` title="${LEVEL[level]}"`}>${level === undefined ? "" : [5, 8, 11, 14].map((h, i) => `<i${i < level ? "" : ' class="o"'} style="height:${h}px"></i>`).join("")}</span>`;
// among the tiers this mod has: the top quarter is green, the bottom third red
const tierCol = (t, n) => (!n ? "dim" : t <= Math.max(1, Math.floor(n / 4)) ? "v-g" : t > n - Math.floor(n / 3) ? "v-r" : "v-y");
const ptCol = (v, base) => (v >= (base ? 3.5 : 7) ? "v-g" : v >= (base ? 2 : 4) ? "v-y" : "v-r");
// where a mod comes from: the word and its colour are the same in the settings and on the item (Hubi 2026-12-25 15:25)
const ORIGIN = { base: "Base", genesis: "Genesis Tree", bloodmark: "Bloodmark", essence: "Essence", alloy: "Alloy", desecrated: "Desecrated" };
const originTag = (t) => { const k = { "Genesis Tree": "genesis", Bloodmark: "bloodmark", desecrated: "desecrated", crafted: "essence", fractured: "base" }[t]; return k ? `<span class="org ${k}">${t}</span>` : t; };
// where a special mod comes from, shown next to it
const specialKind = (x) => (!x.special ? "" : DATA.blood[S.cls]?.some((b) => b.key === x.key) ? "Bloodmark" : DATA.genesis[S.cls]?.some((b) => b.key === x.key) ? "Genesis Tree" : "★");
const baseName = (r, id) => (r.base && (id === "i0" || r.x.text === S.it.base) ? `<b${BASES.of[S.it.base] ? ` data-base="${esc(S.it.base)}"` : ""}>${esc(S.it.base)}</b> ` : "");
function modRow(r, id, clash, label) {
  const unknown = isUnknown(r);
  const kind = [r.x.fractured && "fractured", r.x.desecrated && "desecrated", r.x.crafted && "crafted"].filter(Boolean);
  const marks = [originTag(specialKind(r.x)), ...kind.map(originTag), r.here || r.freed ? "✎" : "", prof && !r.here && (r.keys || []).some((k) => inProfile(profileById(prof), listOf(S.cls, k), k)) ? `<span class="org prof">${T("profil", "profile")}</span>` : ""].filter(Boolean).join(" ");
  const tier = r.x.tier && !(r.x.special && r.x.fractured) ? `<span class="tn ${tierCol(r.x.tier, r.x.tn)}">T${r.x.tier}</span>` : "<span></span>";
  const about = r.adds !== undefined ? (L.en ? "counted in the DPS row" : "a DPS sorban számít") : [label, r.x.special && r.level === 0 && !r.none ? (L.en ? "not counted in the score" : "nem számít bele a pontszámba") : ""].filter(Boolean).join(" · ");
  const more = sel === id && !unknown ? `<div class="edit" data-for="${id}"><div>${r.x.tier && !(r.x.special && r.x.fractured) ? `T${r.x.tier} · ` : ""}${esc(r.x.text)}</div>${about ? `<div class="dim">${esc(tx(about))}</div>` : ""}${r.why.length ? (L.en ? `<div class="low">Worth ${hu(r.pts)} points instead of ${hu(r.p)}: ${esc(r.why.map((w) => (w === "ütközik" && !L.en ? "ütközik egy másik moddal" : tx(w))).join(", "))}.</div>` : `<div class="low">${hu(r.pts)} pontot ér ${hu(r.p)} helyett: ${esc(r.why.map((w) => (w === "ütközik" && !L.en ? "ütközik egy másik moddal" : tx(w))).join(", "))}.</div>`) : ""}${r.here ? (L.en ? `<div class="low">you set this for this item · <a href="#" class="undo" data-id="${id}">undo</a></div>` : `<div class="low">ennél az itemnél te állítottad be · <a href="#" class="undo" data-id="${id}">visszavonás</a></div>`) : r.adds === undefined && !unknown && noDefault(S.cls, r.keys[0]) && isTouched(listOf(S.cls, r.keys[0]), r.keys[0]) ? `<div class="low">${T("te soroltad be", "rated by you")} · <a href="#" class="unrate" data-id="${id}">${T("visszavonás", "undo")}</a></div>` : ""}${r.adds === undefined ? editor(r, clash, id, r.base ? T("Mennyire jó ez a base?", "How good is this base?") : "") : ""}${r.why.includes("ütközik") ? (L.en ? `<button class="free" data-id="${id}">It does not clash on this item</button>` : `<button class="free" data-id="${id}">Ezen az itemen nem ütközik</button>`) : r.freed ? (L.en ? `<div class="low">You set that it does not clash on this item · <a href="#" class="free" data-id="${id}">undo</a></div>` : `<div class="low">Beállítottad, hogy ezen az itemen nem ütközik · <a href="#" class="free" data-id="${id}">visszavonás</a></div>`) : ""}</div>` : "";
  const row = `<div class="mod click" data-id="${id}">${bars(unknown ? 0 : r.level)}<span class="txt" title="${esc(r.x.text)}">${baseName(r, id)}${r.base && r.x.text === S.it.base ? "" : esc(short(r.x.text))}</span><span class="marks">${marks}${r.base && !unknown ? `<span class="lvl">${LEVEL[r.level]} ▾</span>` : ""}</span>${tier}<b class="${unknown ? "dim" : r.adds === undefined ? ptCol(r.pts, r.base) : ""}">${unknown ? "?" : r.adds === undefined ? hu(r.pts) : `<span class="sub" title="${T("Ennyit ad a DPS-hez. A pontját a DPS sorban kapja meg.", "What it adds to the DPS. Its points are in the DPS row.")}" style="white-space:nowrap">+${r.adds} DPS</span>`}</b></div>`;
  // the one thing that waits for the user: open, with an orange edge
  return unknown ? `<div class="unk" data-for="${id}">${row}${editor(r, clash, id, T("Még nem soroltuk be, 0-t ér. Milyen erős?", "Not rated yet, counts as 0. How strong is it?"))}</div>` : row + more;
}
const flat = (text, value, free) => `<div class="mod"${free ? ` data-free="${free}"` : ""}><span></span><span class="txt"><span class="dim">${text}</span>${free ? ' <span class="here"></span>' : ""}</span><span></span><span></span><b class="dim">${value}</b></div>`;

// the rows of the score list that wait for the user's rating, in the order they are shown
const unknownIds = (n) => [...["p", "s"].flatMap((g) => n.rows.filter((r) => r.x.gen === g).map((r, j) => [r, g + j])), ...n.implicit.map((r, j) => [r, "i" + j])].filter(([r]) => isUnknown(r)).map(([, id]) => id);
let rowById = {};
// Quality and sockets, always shown where the item type can have them. What is still missing stands out: it raises the finished item.
const DEF_NAMES = { ar: "Armour", ev: "Evasion", es: "Energy Shield" };
function upgrades() {
  const it = S.it, t = TYPES[S.cls], fixed = it.corrupted || it.mirrored || it.sanctified, out = [];
  if (t.quality || it.quality) {
    const miss = !fixed && it.quality < 20, name = it.quality ? `${it.quality}% quality${it.qualityType ? ` (${esc(it.qualityType)})` : ""}` : (L.en ? "no quality" : "nincs quality");
    // defencesOf counts with 20% quality and without runes
    const defs = Object.entries(defencesOf(S)).filter(([, v]) => v).map(([k, v]) => `${DEF_NAMES[k]}: ${Math.round((v / 1.2) * (1 + it.quality / 100))} → ${v}`);
    const gain = t.weapon ? (L.en ? "With 20% quality its damage would be higher." : "20% quality-vel nagyobb lenne a sebzése.") : t.armour ? `20% quality-vel${defs.length ? (L.en ? ` (without runes):\n${defs.join("\n")}` : ` (rúna nélkül):\n${defs.join("\n")}`) : (L.en ? " its defence would be higher." : " nagyobb lenne a védelme.")}` : (L.en ? "A Catalyst can raise it up to 20%, boosting the mods it fits." : "Catalysttal 20%-ig növelhető, ez a hozzá illő modokat erősíti.");
    out.push([miss, name, miss ? (L.en ? `${gain}\n\nThe score does not change, it only looks at mods, but the item may sell for more.${t.armour ? (L.en ? " The trade search already counts 20% quality." : " A trade keresés már 20% quality-vel számol.") : ""}` : `${gain}\n\nA pontszám nem változik tőle, mert az csak a modokat nézi, de az item drágábban kelhet el.${t.armour ? (L.en ? " The trade search already counts 20% quality." : " A trade keresés már 20% quality-vel számol.") : ""}`) : ""]);
  }
  if (t.sockets || it.sockets) {
    const n = it.sockets, less = !fixed && n < t.sockets, empty = n > 0 && !S.runes && !it.mirrored && !it.sanctified;
    const name = `${n ? (S.runes ? (L.en ? `${many(n, "socket")}, with rune` : `${n} socket, rúnával`) : (L.en ? `${many(n, "empty socket")}` : `${n} üres socket`)) : (L.en ? "no socket" : "nincs socket")}${n && less ? (L.en ? ` (can have ${t.sockets})` : ` (${t.sockets} lehet)`) : ""}`;
    const tips = [less ? (L.en ? `An Artificer's Orb can give it ${many(t.sockets, "socket")}.` : `Artificer's Orbbal ${t.sockets} socket lehet rajta.`) : "", empty || less ? (L.en ? `A rune in the socket improves the item further${t.armour ? (L.en ? ", for example its defence" : ", például a védelmét") : ""}. The score does not change, but the price does. The trade search ignores runes.` : `A socketbe tett rúna tovább javítja az itemet${t.armour ? (L.en ? ", for example its defence" : ", például a védelmét") : ""}. A pontszám nem változik tőle, de az item ára igen. A trade keresés rúnák nélkül számol.`) : "", S.runes && S.runes < n ? (L.en ? "Some may be empty: the game writes identical runes in one line." : "Lehet köztük üres is: az egyforma rúnákat a játék egy sorba írja.") : ""];
    out.push([less || empty, name, tips.filter(Boolean).join("\n")]);
  }
  const first = out.findIndex(([miss]) => miss);
  return out.map(([miss, name, text], i) => ` · ${i === first ? BANG : ""}<span class="${text ? "tipped" : ""}${miss ? " miss" : ""}"${text ? tip(text) : ""}>${name}</span>`).join("");
}
// the search leaves the weak mods out: say so under the link, and list both sides in a bubble
function searchText(S2, n, gone = null) {
  const { on, out, may } = searchedOf(S2, n, DATA.tradeIds, gone), lv = A.needLevel(S);
  if (S.it.ilvl) on.push((L.en ? `ilvl: at least ${lv}${lv < S.it.ilvl ? (L.en ? ` (no better tier above this, the item is ${S.it.ilvl})` : ` (e fölött nem jön jobb tier, az itemé ${S.it.ilvl})`) : ""}` : `ilvl: legalább ${lv}${lv < S.it.ilvl ? (L.en ? ` (no better tier above this, the item is ${S.it.ilvl})` : ` (e fölött nem jön jobb tier, az itemé ${S.it.ilvl})`) : ""}`));
  if (sameBase) on.push(S.it.base);
  return { out, text: (L.en ? `Searches for these, from the lowest value of each tier:\n${on.map((t) => "• " + t).join("\n")}${may.length ? (L.en ? `\n\nOne of these is removed, at random. They are in a separate group in the search, where you can tick which one stays:\n${may.map((m) => `• ${tx(m.name)}${m.gone ? (L.en ? " (off: best if this one is removed)" : " (kikapcsolva: a legjobb, ha ez megy le)") : m.on ? "" : (L.en ? " (off, as it is worth little)" : " (kikapcsolva, mert keveset ér)")}`).join("\n")}` : `\n\nEzek közül megy le egy, véletlenül. A keresésben külön csoportban vannak, ott pipálhatod, melyik marad rajta:\n${may.map((m) => `• ${tx(m.name)}${m.gone ? (L.en ? " (off: best if this one is removed)" : " (kikapcsolva: a legjobb, ha ez megy le)") : m.on ? "" : (L.en ? " (off, as it is worth little)" : " (kikapcsolva, mert keveset ér)")}`).join("\n")}`) : ""}${out.length ? `\n\n${L.en ? "Left out" : "Kimarad"}:\n${out.map((t) => "• " + t).join("\n")}` : ""}` : `Erre keres, a tierek legalsó értékétől:\n${on.map((t) => "• " + t).join("\n")}${may.length ? (L.en ? `\n\nOne of these is removed, at random. They are in a separate group in the search, where you can tick which one stays:\n${may.map((m) => `• ${tx(m.name)}${m.gone ? (L.en ? " (off: best if this one is removed)" : " (kikapcsolva: a legjobb, ha ez megy le)") : m.on ? "" : (L.en ? " (off, as it is worth little)" : " (kikapcsolva, mert keveset ér)")}`).join("\n")}` : `\n\nEzek közül megy le egy, véletlenül. A keresésben külön csoportban vannak, ott pipálhatod, melyik marad rajta:\n${may.map((m) => `• ${tx(m.name)}${m.gone ? (L.en ? " (off: best if this one is removed)" : " (kikapcsolva: a legjobb, ha ez megy le)") : m.on ? "" : (L.en ? " (off, as it is worth little)" : " (kikapcsolva, mert keveset ér)")}`).join("\n")}`) : ""}${out.length ? `\n\n${L.en ? "Left out" : "Kimarad"}:\n${out.map((t) => "• " + t).join("\n")}` : ""}`) };
}
function searchNote(n) {
  if (n.tablet) return `<div class="sub">${T("Keresés", "Searches")}: ${tabletSearch(n).map((o) => esc(nameOf(o.x.key)) + (o.min ? ` ${o.min}+` : "")).join(" · ")} · ${Math.min(10, S.it.uses ?? 10)}+ uses · ${T("az utolsó 3 nap", "last 3 days")}</div>`;
  if (n.jewel) return `<div class="sub">${T("Keresés", "Searches")}: ${jewelSearch(n).map((x) => esc(nameOf(x.key))).join(" + ")}</div>`;
  const { out, text } = searchText(S, n), d = dpsFilter(n);
  // attack weapons: the numbers searched are always in sight, and whether the tiers count too
  if (d) {
    const min = `<b>${d.min}+ ${d.name}</b>${d.also ? T(" és ", " and ") + `<b>${d.also}+ Elemental DPS</b>` : ""}`;
    if (turned(S, n)) return `<div class="sub"><span class="tipped"${tip(text)}>${T(`Keresés: ${min}, a jó sebzés modok legalább ilyen tierrel, a Flat elemental bármelyik elemmel`, `Searches: ${min}, with the good damage mods in this tier or better, Flat elemental of any element`)}</span></div>`;
    return `<div class="sub"><span class="tipped"${tip(text)}>${T(`Keresés: ${min}, a jó sebzés modok legalább ilyen tierrel`, `Searches: ${min}, with the good damage mods in this tier or better`)}</span></div>`;
  }
  return `<div class="sub"><span class="tipped"${tip(text)}>${out.length ? (L.en ? `Searches only the important mods (${out.length} left out)` : `Csak a fontos modokra keres (${out.length} kimarad)`) : (L.en ? "Searches every mod" : "Minden modra keres")}</span></div>`;
}
// a Bloodvial gives a random one of its mods: all of them are named, each with its own search. A chosen mod has its link first.
function bloodList(s, goal) {
  const find = (m) => {
    // never a search that leaves the mod itself out
    if (!m.t.text.split(" / ").some((l) => DATA.tradeIds["t:" + normLine(l)])) return null;
    const c = crafted(S, m.typical, true), url = tradeUrl(c.S, c.now, DATA.tradeIds, P.league, sameBase, A.needLevel(S));
    return url && { url, text: searchText(c.S, c.now).text };
  };
  const byHand = T("Ezt a modot nem tudom beírni a keresőbe, a trade site-on kézzel keresd.", "I cannot put this mod into the search, look for it on the trade site by hand.");
  const chosen = goal.blood && s.mods.find((m) => m.t.key === goal.blood.key), link = chosen && find(chosen);
  const main = !chosen ? "" : link ? `<div class="aim"><a class="cta" href="${esc(link.url)}" target="_blank" rel="noopener"${tip(link.text)}>${T("Mennyit érne ezzel", "What would it sell for with")}: ${esc(bloodName(chosen.t))}?</a></div>` : `<div class="sub">${byHand}</div>`;
  const rows = s.mods.filter((m) => m !== chosen).map((m) => {
    const f = find(m), a = f ? `<a class="sells" href="${esc(f.url)}" target="_blank" rel="noopener"${tip(f.text)}>Trade ↗</a>` : `<span class="sells dim"${tip(byHand)}>–</span>`;
    return `<div class="tier"><span style="flex:1">${esc(bloodName(m.t))}</span><b>→ ${m.t.unknown ? "?" : hu(m.score)}</b>${a}</div>`;
  }).join("");
  const head = chosen ? T(`Véletlen! ${s.count} mod egyike jön. Ha nem a kiválasztott, akkor:`, `Random! One of ${s.count} mods comes. If not the chosen one:`) : T(`Véletlen! ${s.count} mod egyike jön:`, `Random! One of ${s.count} mods comes:`);
  return main + (rows ? `<div class="sub">${s.count > 1 ? head : ""}</div>${rows}` : "");
}
// what the finished item would sell for: the same search with the chosen mod on it, in the tier that this step typically gives
function targetLink(s, goal) {
  const c = crafted(S, s.typical, ["forge", "blood"].includes(s.family)), url = tradeUrl(c.S, c.now, DATA.tradeIds, P.league, sameBase, A.needLevel(S), c.may);
  if (!url) return "";
  const t = s.typical.aim, name = goal.vial ? (t?.text || "").replace(/\((-?[\d.]+--?[\d.]+)\)/g, "$1") : `${t?.tier ? `T${t.tier} ` : ""}${plainName(goal)}`;
  const why = !t?.tier || goal.tiers.length < 2 ? "" : s.sure && s.goalKnown ? s.typical.may ? (L.en ? `If it hits, at least half the time you get this tier or better.\n\n` : `Ha bejön, legalább az esetek felében ilyen vagy jobb tier lesz.\n\n`) : (L.en ? `If it hits, at least half the time the item will be this good or better.\n\n` : `Ha bejön, legalább az esetek felében ilyen jó vagy jobb lesz az item.\n\n`) : (L.en ? "The odds are unknown here, so a middle tier is used.\n\n" : "Itt nem ismertek az esélyek, ezért egy közepes tierrel számolok.\n\n");
  return (L.en ? `<div class="aim"><a class="cta" href="${esc(url)}" target="_blank" rel="noopener"${tip(why + searchText(c.S, c.now, c.may).text)}>What would it sell for with: ${esc(name)}?</a></div>` : `<div class="aim"><a class="cta" href="${esc(url)}" target="_blank" rel="noopener"${tip(why + searchText(c.S, c.now, c.may).text)}>Mennyit érne ezzel: ${esc(name)}?</a></div>`);
}
// under the score: another entry of the list that scores much higher, and what to do in an empty build
function notes() {
  const p = profileById(prof), b = better;
  const out = (b ? `<div class="say">${b.prof ? `<b>${esc(profileById(b.prof).name)}</b> ${T("profillal", "profile")}` : b.dir === "auto" ? `<b>${T("Általános", "General")}</b> ${T("nézetben", "view")}` : `<b>${DIR[b.dir]}</b> ${T("buildnek", "build")}`} ${T("sokkal többet ér", "scores it much higher")}: <b style="color:${col(b.score)}">${hu(b.score)}</b> <button id="see">${T("Megnézem", "Show")}</button></div>` : "")
    + (p && !Object.keys(p.levels).length ? `<div class="dim">${T("Ez a profil még üres. Kattints egy modra vagy a base-re, és állítsd be, mennyit ér benne.", "This profile is still empty. Click a mod or the base and set what it is worth here.")}</div>` : "");
  return out ? `<div class="prow">${out}</div>` : "";
}
// an entry of the Build list: "p:<id>" is an own build, anything else a built-in one
function pickBuild(v) {
  prof = v.startsWith("p:") ? v.slice(2) : null; S.choice = prof ? "own" : v;
  target = "profile"; sel = null; onlyHere = false; rescore();
}
function deleteBuild(p) {
  ask(T(`Biztosan törlöd a(z) „${p.name}” profilt? Nem lehet visszavonni.`, `Really delete the profile “${p.name}”? This cannot be undone.`), T("Törlés", "Delete"), () => {
    profiles = profiles.filter((x) => x !== p); saveProfiles();
    if (prof === p.id) { prof = null; if (S && !S.error) S.choice = "auto"; }
    if (settings && page === "profiles") drawProfiles();
    rescore();
  });
}
function newProfile(done) {
  askName(T("Mi legyen az új profil neve?", "Name of the new profile?"), "", (name) => { const p = { id: "p" + Date.now().toString(36), name: freeName(name), levels: {} }; profiles.push(p); saveProfiles(); done(p); });
}
function modBox(n, clash) {
  rowById = {};
  let h = "";
  const inCombo = new Set((n.tablet?.combo?.mods || []).map((o) => o.x));
  // on a tablet the combination decides, so a mod has no points and no strength of its own (Hubi): only the ones that make the combination are marked
  const tabletRow = (r) => `<div class="mod"><span class="v-g" style="font-weight:700">${inCombo.has(r.x) ? "✓" : ""}</span><span class="txt${inCombo.size && !inCombo.has(r.x) ? " dim" : ""}" title="${esc(r.x.text)}">${esc(short(r.x.text))}</span><span></span><span></span><span></span></div>`;
  const put = (r, id, label) => { rowById[id] = r; h += n.tablet ? tabletRow(r) : modRow(r, id, clash, label); };
  if (n.implicit.length) {
    h += (L.en ? `<h4>Base <span class="dim">(worth half as much as a mod)</span></h4>` : `<h4>Base <span class="dim">(fele annyit ér, mint egy mod)</span></h4>`);
    n.implicit.forEach((r, j) => put(r, "i" + j, r.about ?? ""));
    // said openly, so that nobody learns "T1 Armour is bad" from an item on a poor base (Hubi)
    const base = A.baseShare(S);
    if (base !== null && base < 0.8) h += (L.en ? `<div class="sub">${BANG}<b>Weak base:</b> its base defence is only ${Math.round(base * 100)}% of the best. That is why % defence mods are worth less here.</div>` : `<div class="sub">${BANG}<b>Gyenge base:</b> az alapvédelme a legjobbnak csak ${Math.round(base * 100)}%-a. A %-os védelem modok ezért érnek itt kevesebbet, jobb base-en többet érnének.</div>`);
    if (n.implicit.some((r) => /notable/.test(r.about || ""))) h += (L.en ? `<div class="sub">${BANG}Special base: its price may depend on its notables. The score does not look at them.</div>` : `<div class="sub">${BANG}Különleges base: az ára függhet a rajta lévő notable-ektől. Ezeket a pontszám nem nézi.</div>`);
  }
  if (n.dps) {
    const d = n.dps;
    rowById.dps = { keys: ["dps"], here: "dps" in S.local };
    h += (L.en ? `<h4>DPS <span class="dim">(with 20% quality, without runes)</span></h4><div class="mod click" data-id="dps">${bars(d.level)}<span class="txt">${Math.round(d.total)} DPS <span class="dim">physical ${Math.round(d.p)} · elemental ${Math.round(d.e)}</span></span><span></span><span></span><b class="${ptCol(d.share * 10)}">${hu(d.v)}</b></div>` : `<h4>DPS <span class="dim">(20% quality-vel, rúnák nélkül)</span></h4><div class="mod click" data-id="dps">${bars(d.level)}<span class="txt">${Math.round(d.total)} DPS <span class="dim">physical ${Math.round(d.p)} · elemental ${Math.round(d.e)}</span></span><span></span><span></span><b class="${ptCol(d.share * 10)}">${hu(d.v)}</b></div>`);
    if (sel === "dps") h += (L.en ? `<div class="edit" data-for="dps"><div class="dim">How much should the weapon's damage count? Now: ${LEVEL[d.level]}</div>${editor({ keys: ["dps"], level: d.level, here: "dps" in S.local }, null, "dps")}</div>` : `<div class="edit" data-for="dps"><div class="dim">Mennyit számítson a fegyver sebzése? Most: ${LEVEL[d.level]}</div>${editor({ keys: ["dps"], level: d.level, here: "dps" in S.local }, null, "dps")}</div>`);
  }
  for (const [g, i] of [["p", 0], ["s", 1]]) {
    const rows = n.rows.filter((r) => r.x.gen === g), spec = S.specials.filter((x) => x.gen === g);
    h += `<h4>${GEN[g]} (${rows.length + spec.length + n.veiled[g]}/${S.slots[i] + spec.length})</h4>`;
    rows.forEach((r, j) => put(r, g + j));
    spec.forEach((x, j) => {
      const id = "x" + g + j;
      rowById[id] = { keys: [x.key], here: false };
      h += `<div class="mod click special${x.fractured ? " fractured" : ""}" data-id="${id}"><span class="star">★</span><span class="txt" title="${esc(x.text)}">${esc(short(x.text))}</span><span class="marks">${x.fractured ? originTag("fractured") : ""}</span><span></span><b class="dim">?</b></div>`;
      if (sel === id) h += (L.en ? `<div class="edit" data-for="${id}"><div>${esc(x.text)}</div><div class="dim">Special mod: you decide what it is worth.</div>${editor({ level: null, here: false }, null, id)}</div>` : `<div class="edit" data-for="${id}"><div>${esc(x.text)}</div><div class="dim">Különleges mod: te döntöd el, mennyit ér.</div>${editor({ level: null, here: false }, null, id)}</div>`);
    });
    for (let k = 0; k < n.veiled[g]; k++) h += flat((L.en ? "hidden (desecrated) mod" : "rejtett (desecrated) mod"), "+" + hu(n.veiledV));
    for (let k = 0; k < n.open[g]; k++) h += flat((L.en ? `free ${g === "p" ? "prefix" : "suffix"}` : `szabad ${g === "p" ? "prefix" : "suffix"}`), n.jewel || n.tablet ? "" : "+" + hu(n.openV), g + k);
  }
  if (TYPES[S.cls].mixed && S.mods.some((x) => /^Local(Cold|Lightning)Damage$/.test(x.type || ""))) h += L.en ? `<div class="sub">Flat Cold and Lightning are worth as much as Flat Fire here: the rune Passion of Aldur turns them into Fire. Socket it last, mods added later stay as they are.</div>` : `<div class="sub">A Flat Cold és Lightning itt annyit ér, mint a Flat Fire: a Passion of Aldur rune Fire-re alakítja őket. A craftolás végén tedd bele, mert a később rákerülő modokat már nem alakítja át.</div>`;
  if (n.pair.v) h += `<h4>${L.en ? "Stronger together" : "Együtt erősebbek"}</h4><div class="mod"><span></span><span class="txt"><span class="tipped"${tip((L.en ? "These mods are worth more together than apart. The extra points need good tiers." : "Ezek a modok együtt többet érnek, mint külön-külön. A plusz pont csak jó tierekért jár."))}>${TYPES[S.cls].attack ? (L.en ? `${n.pair.keys.length} ${TYPES[S.cls].mixed ? "Flat elemental + Physical / Elemental" : n.side === "p" ? "Physical" : "Flat elemental"} Damage mods${n.pair.skill ? " and + Skills" : ""} together` : `${n.pair.keys.length} ${TYPES[S.cls].mixed ? "Flat elemental + Physical / Elemental" : n.side === "p" ? "Physical" : "Flat elemental"} Damage mod${n.pair.skill ? " és + Skills" : ""} együtt`) : list(n.pair.keys.map((k) => esc(nameOf(k).replace(/^Level of all /, "+ "))))}</span></span><span></span><span></span><b>+${hu(n.pair.v)}</b></div>`;
  if (n.missing.v) h += (L.en ? "<h4>Deduction</h4>" : "<h4>Levonás</h4>");
  for (const m of n.missing.list) h += `<div class="mod"><span></span><span class="txt"><span class="tipped"${tip(m.supports ? T("Az amulettek nagy részén van T1 vagy T2 Spirit vagy + Skills. Nélküle a Life és a többi védekező mod kevesebbet ér.", "Most amulets have T1 or T2 Spirit or + Skills. Without it Life and the other defensive mods are worth less.") : (L.en ? `${tx(m.why)} ${m.has ? (L.en ? `Below ${m.full}%` : `${m.full}% alatt`) : (L.en ? "Without it" : "Nélküle")} the whole item is worth less, however good the other mods are.` : `${tx(m.why)} ${m.has ? (L.en ? `Below ${m.full}%` : `${m.full}% alatt`) : (L.en ? "Without it" : "Nélküle")} az egész item kevesebbet ér, akármilyen jó a többi mod.`))}>${m.has ? (L.en ? "low" : "alacsony") : (L.en ? "no" : "nincs")} ${tx(m.name)}</span></span><span></span><span></span><b class="v-r">−${hu(m.v)}</b></div>`;
  if (S.extra) h += `<h4>Exceptional</h4>` + `<div class="mod"><span></span><span class="txt">${S.it.sockets} socket <span class="dim">(${L.en ? `instead of ${TYPES[S.cls].sockets}` : `${TYPES[S.cls].sockets} helyett`})</span></span><span></span><span></span><b>+${hu(n.socketV)}</b></div>`;
  if (n.jewel || n.tablet) h = testNote() + h;
  if (n.jewel) h += jewelLines(n);
  if (n.tablet) h += tabletLines(n);
  const pt = (v) => hu(v).replace(/[.,]0$/, "");
  const why = (L.en ? `${n.knots.slice(1).map(([p, v]) => (L.en ? `${pt(p)} points = ${hu(v)}` : `${pt(p)} pont = ${hu(v)}`)).join("\n")}\nProportional in between. Only an almost perfect item gets 10.0.` : `${n.knots.slice(1).map(([p, v]) => (L.en ? `${pt(p)} points = ${hu(v)}` : `${pt(p)} pont = ${hu(v)}`)).join("\n")}\nA kettő között arányosan. 10,0-t csak egy szinte tökéletes item kap.`);
  if (!n.jewel && !n.tablet) h += (L.en ? `<div class="sum dim">Total <b>${hu(n.sum)}</b> points → the item <b>${hu(n.score)}</b> / 10${info((L.en ? `For this type:\n${why}` : `Ennél a típusnál:\n${why}`))}</div>` : `<div class="sum dim">Összesen <b>${hu(n.sum)}</b> pont → az item <b>${hu(n.score)}</b> / 10${info((L.en ? `For this type:\n${why}` : `Ennél a típusnál:\n${why}`))}</div>`);
  const url = searchUrl(n);
  if (url) h += (L.en ? `<div class="trade"><a class="cta" href="${esc(url)}" target="_blank" rel="noopener">What does it sell for now? Search the trade site</a>${searchNote(n)}</div><label class="sub same"${n.jewel || n.tablet ? " hidden" : ""}><input type="checkbox" id="samebase"${sameBase ? " checked" : ""}> <span class="tipped"${tip((L.en ? "Fewer results. If the trade site finds no such item, untick this and try again.\nIt also applies to the links of the craft steps." : "Így kevesebb a találat. Ha a trade site nem talál ilyen itemet, vedd ki a pipát, és próbáld újra.\nA craft lépések linkjeire is érvényes."))}>Search the same base only</span></label>` : `<div class="trade"><a class="cta" href="${esc(url)}" target="_blank" rel="noopener">Mennyit ér most? Keresés a trade site-on</a>${searchNote(n)}</div><label class="sub same"${n.jewel || n.tablet ? " hidden" : ""}><input type="checkbox" id="samebase"${sameBase ? " checked" : ""}> <span class="tipped"${tip((L.en ? "Fewer results. If the trade site finds no such item, untick this and try again.\nIt also applies to the links of the craft steps." : "Így kevesebb a találat. Ha a trade site nem talál ilyen itemet, vedd ki a pipát, és próbáld újra.\nA craft lépések linkjeire is érvényes."))}>Csak ugyanilyen base-t keressen</span></label>`);
  if (url && extraEle(n)) h += `<div><label class="sub same"><input type="checkbox" id="withele"${tradeOpts.elemental ? " checked" : ""}> <span class="tipped"${tip(T("Csak olyan fegyvereket keres, amiken a Physical DPS mellett legalább ennyi Elemental DPS is van, bármelyik elemből. A trade site-on az item saját elemére is szűkítheted, az ott kikapcsolva vár.\nA craft lépések linkjeire is érvényes.", "Only finds weapons that also have about this much Elemental DPS next to the Physical DPS, of any element. On the trade site you can narrow it to the item's own element, which waits there switched off.\nIt also applies to the links of the craft steps."))}>${T(`Elemental DPS is kell (${extraEle(n)})`, `Needs Elemental DPS too (${extraEle(n)})`)}</span></label></div>`;
  if (n.tablet) return h + (n.tablet.combo ? `<div class="sub"><span class="v-g">✓</span> ${T("ezek a modok adják a szabályt, a többi nem számít.", "these mods make the rule, the others do not count.")}</div>` : "");
  return h + `<div class="keys dim">${[4, 3, 2, 1, 0].map((k) => `<span>${bars(k)}${LEVEL[k]}</span>`).join("")}<span class="all">${T("Kattints egy modra vagy a base-re a részletekért.", "Click a mod or the base for details.")}</span></div>`;
}

// `fill`: the free slots the new mod goes into, marked the same way (Hubi)
const fillAttr = (fill) => (fill && fill.p[1] + fill.s[1] ? ` data-fill="${["p", "s"].flatMap((g) => Array.from({ length: fill[g][1] }, (_, k) => g + k + (k < fill[g][0] ? "!" : "?"))).join(" ")}"` : "");
// which mods a step may take off: pointing at its card marks them in the score list; `main` is the one it is meant for
const goneAttr = (gone, main) => {
  const id = (x) => Object.keys(rowById).find((k) => /^[ps]\d/.test(k) && rowById[k].x === x), ids = gone.map(id).filter(Boolean);
  return ids.length ? ` data-gone="${ids.join(" ")}" data-main="${(main && id(main)) || ""}"` : "";
};
function markGone(e) {
  const card = e.target.closest?.("[data-gone],[data-fill]"), ids = card?.dataset.gone?.split(" ") || [], fill = card?.dataset.fill?.split(" ") || [];
  for (const m of document.querySelectorAll("#out .mod[data-free]")) {
    const sure = fill.includes(m.dataset.free + "!"), may = fill.includes(m.dataset.free + "?");
    m.classList.toggle("fill", sure || may); m.classList.toggle("perhaps", may);
    m.querySelector(".here").textContent = sure ? (L.en ? "← the new mod goes here" : "← ide kerül az új mod") : may ? (L.en ? "← a new mod may go here" : "← ide kerülhet új mod") : "";
  }
  for (const m of document.querySelectorAll("#out .mod[data-id]")) { m.classList.toggle("may", ids.includes(m.dataset.id)); m.classList.toggle("main", !!card && card.dataset.main === m.dataset.id); }
}
// which of the mods has to go for the chosen one; a long list is turned round
const onlyIf = (o) => {
  if (!o) return "";
  const turned = o.kind !== "chosen" && o.mods.length > 3 && o.others.length < o.mods.length, l = turned ? o.others : o.mods;
  const which = l.length > 1 ? (L.en ? "one of these" : "ezek egyikét") : (L.en ? "this mod" : "ezt a modot"), does = o.kind === "can" ? (L.en ? "come" : "kerülhet rá") : (L.en ? "help" : "javít");
  const head = o.kind === "chosen" ? (L.en ? `The chance is for the case that it replaces ${which}:` : `Az esély arra szól, ha ${which} cseréli le:`) : turned ? (L.en ? `It ${o.kind === "can" ? "cannot" : "does not"} ${does} if it replaces ${which}:` : `Nem ${does}, ha ${which} cseréli le:`) : (L.en ? `It ${o.kind === "can" ? "can only come" : "only helps"} if it replaces ${which}:` : `Csak akkor ${does}, ha ${which} cseréli le:`);
  return `<div class="onlyif"><div>${head}</div>${l.map((x) => `<div class="li">${esc(short(x.text))}</div>`).join("")}</div>`;
};
const RANGE = { get cheap() { return L.en ? "up to 0.5 div" : "0,5 div-ig"; }, get mid() { return L.en ? "0.5–2.5 div" : "0,5–2,5 div"; }, get dear() { return L.en ? "above 2.5 div" : "2,5 div fölött"; }, none: "" };
const LEGEND = () => T(`Minden mod annyi pontot ér, amennyire erős, és amilyen jó a tierje.\nT1-en: Nagyon erős 10, Erős 7, Közepes 4, Gyenge 1.\nA szabad hely is ér egy keveset, mert oda még jöhet jó mod.\n\nA sávok a mod erősségét mutatják. A tier zöld, sárga vagy piros attól függően, hol áll a mod saját tierjei között. A pont zöld 7-től, sárga 4-től, alatta piros (a base-nél ezek fele).`, `Each mod is worth as many points as it is strong and as good as its tier.\nAt T1: Very strong 10, Strong 7, Medium 4, Weak 1.\nA free slot is worth a little too, a good mod can still come there.\n\nThe bars show how strong the mod is. The tier is green, yellow or red by its place among the tiers of that mod. The points are green from 7, yellow from 4, red below (half of these for the base).`);
const TABLET_HINT = () => T("Tabletnél az számít, melyik modok vannak együtt, és milyen jó a rolljuk. A ✓ jelöli, melyikek adják a pontot adó szabályt.", "On a tablet it counts which mods are together and how good their rolls are. ✓ marks the ones of the rule that gives the score.");
const warning = (text) => `<div class="warn">${BANG}${text}</div>`;
// the hidden (desecrated) mod: examples of what revealing it can give; a row opens to the other tiers
function revealBox(n, rv) {
  const line = (x) => { const d = x.score - n.score; return { cls: d >= margin(n.score) ? "up" : d > -margin(n.score) ? "same" : "down", text: `${x.t.tier ? `T${x.t.tier} ` : ""}${esc(x.t.text)}` }; };
  // what the item would sell for with this mod: one link per mod, in the middle one of the tiers that make the item better (Hubi 2026-12-27)
  const sells = (tiers) => { const good = tiers.filter((x) => line(x).cls === "up"), x = good[Math.floor(good.length / 2)] || tiers[0], c = crafted(S, x.typical), url = tradeUrl(c.S, c.now, DATA.tradeIds, P.league, sameBase, A.needLevel(S)); return url ? `<a class="sells" href="${esc(url)}" target="_blank" rel="noopener"${tip((L.en ? "What would it sell for with this mod? Of the green tiers the middle one is searched, or better." : "Mennyit érne ezzel a moddal? A zöld tierek közül a középsőre keres, vagy jobbra.") + "\n\n" + searchText(c.S, c.now).text)}>Trade${x.t.tier && tiers.length > 1 ? ` T${x.t.tier}+` : ""} ↗</a>` : ""; };
  const rows = rv.rows.map((r) => { const best = line(r.tiers[0]); return `<details class="card reveal"><summary><div class="tier ${best.cls}"><span>${best.text}</span><b>→ ${hu(r.score)}</b>${sells(r.tiers)}</div></summary>${r.tiers.slice(1).map((x) => { const l = line(x); return `<div class="tier ${l.cls}"><span>${l.text}</span><b>→ ${hu(x.score)}</b></div>`; }).join("") || `<div class="dim">${L.en ? "Only one tier." : "Csak egy tierje van."}</div>`}</details>`; }).join("");
  const side = GEN[rv.gen].toLowerCase();
  return (L.en ? `<div class="sub">The item has a hidden ${side}. When you reveal it you get 3 mods and pick one. These would be the best for this item; click one for its lower tiers. “Trade” shows what the item would sell for with that mod.</div>` : `<div class="sub">Az itemen van egy rejtett ${side}. Felfedéskor 3 modot kapsz, és egyet választasz. Ezek lennének a legjobbak erre az itemre; kattints egyre a gyengébb tierekért. A „Trade” megmutatja, mennyit érne az item azzal a moddal.</div>`)
    + rows
    + (L.en ? `<div class="sub">Now, with the mod still hidden: ${hu(n.score)}. Of the desecrate-only mods only the Elemental and Chaos hybrid is listed, the others have no rating.</div>` : `<div class="sub">Most, rejtett moddal: ${hu(n.score)}. A csak desecrate-tel kapható modok közül csak az Elemental and Chaos hibrid van a listában, a többinek nincs értékelése.</div>`);
}
function jewelBox(n) {
  const { list: ways, unknown } = A.liquids(S);
  if (S.mods.some((x) => x.crafted)) return `<div class="stop">${T("Már van rajta crafted mod, és csak egy lehet, ezért liquid craft nem jön.", "It already has a crafted mod and only one is allowed, so no liquid craft.")}</div>`;
  let h = ways.map((w) => {
    const side = w.gen === "p" ? "prefix" : "suffix", which = w.full ? T(`véletlen ${side}`, `random ${side}`) : T("véletlen mod", "random mod");
    const only = w.chance < 1 ? `<div class="onlyif">${T("Csak akkor javít ennyit, ha ezt a modot cseréli le:", "It only helps this much if it replaces:")}${w.hits.map((x) => `<div class="li">${esc(short(x.text))}</div>`).join("")}</div>` : "";
    const miss = !w.rest ? "–" : w.rest[0] === w.rest[1] ? hu(w.rest[0]) : `${hu(w.rest[0])}–${hu(w.rest[1])}`;
    return `<div class="card"${goneAttr(w.from, w.hits.length === 1 ? w.hits[0] : null)}><div class="line"><span class="txt"><b>+ ${esc(nameOf(w.add.type) || w.add.type)}</b></span><b style="color:${col(w.best)}">${hu(w.best)}</b></div>${materials(w.name)}<div class="facts"><span class="dim">${T("Ára", "Price")}</span><span>${mark(w.cost)}</span><span class="dim">${T("Leveszi", "Removes")}</span><span>${which}</span><span class="dim">${T("Esélye", "Chance")}</span><span>${Math.round(w.chance * 100)}%</span><span class="dim">${T("Ha bejön", "Hit")}</span><span class="up">${hu(w.best)}</span><span class="dim">${T("Ha nem", "Miss")}</span><span class="${w.rest ? "down" : "dim"}">${miss}</span></div>${only}</div>`;
  }).join("");
  if (!h) h = `<div>${T("Nincs olyan liquid craft, ami egyértelműen javítana rajta.", "No liquid craft would clearly improve it.")}</div>`;
  const reach = n.jewel.reach;
  if (reach) h += `<div class="sub">${T(`A hiányzó ${reach.gen === "p" ? "prefixet" : "suffixot"} Exalted Orb vagy Cranium desecrate is adhatja, de az esélyük nem ismert.`, `An Exalted Orb or a Cranium desecrate may also give the missing ${reach.gen === "p" ? "prefix" : "suffix"}, the chance is not known.`)}</div>`;
  if (unknown.length) h += `<h4 class="more">${T("Egyéb mod", "Other mod")}</h4><div class="sub">Potent Liquid Ferocity: ${unknown.map((u) => esc(u.text)).join(" / ")}. ${T("Ennek a pontját nem tudom megbecsülni.", "Its score cannot be estimated.")}</div>`;
  return h;
}
// tablets: which combination it has, what a free slot adds and could bring
function tabletLines(n) {
  const t = n.tablet, row = (name, v, dim) => `<div class="mod"><span></span><span class="txt${dim ? " dim" : ""}">${name}</span><span></span><span></span><b>${v}</b></div>`;
  let h = "";
  if (t.few) h += `<div class="sub" style="color:var(--cd9675a)">${BANG}<b>${T("Csak a 10/10 use-os tabletnek van valódi értéke", "Only a tablet with all 10 uses has real value")}</b> (${t.uses} uses)${T(", ezért legfeljebb 2 pont.", ", so 2 points at most.")}</div>`;
  if (t.uses === null) h += `<div class="sub">${BANG}${T("A use-ok számát nem tudtam kiolvasni, ezért 10-nek veszem.", "The number of uses could not be read, so it counts as 10.")}</div>`;
  if (t.combo) h += `<h4>${T("Szabály", "Rule")}</h4>` + row(ruleLink(tabletName(t.combo.combo)), hu(t.combo.combo.score)) + (t.combo.rolls >= 0.05 ? row(`<span class="tipped"${tip(T("A szabály modjainak rolljai. Alacsony rollnál a szabály pontja marad, jó rollnál hozzáadódik. ", "The rolls of the rule's mods. Low rolls keep the score of the rule, good rolls add to it. ") + (rollMeasured(t.combo.combo) ? T("Ennél a párnál mért árak alapján.", "For this pair it comes from checked prices.") : T("Ennél a szabálynál ez még óvatos becslés.", "For this rule it is still a careful guess.")))}>${T("jó rollok", "good rolls")} (${t.combo.mods.filter((o) => rangeOf(o.x)).map((o) => o.x.val).join(" / ")})</span>`, "+" + hu(t.combo.rolls), true) : "") + (t.combo.side >= 0.05 ? row(T("második Monster Rarity, Effectiveness vagy Item Rarity", "second Monster Rarity, Effectiveness or Item Rarity"), "+" + hu(t.combo.side), true) : "");
  else h += `<div class="sub">${S.it.rarity === "Magic" ? T("Egyik magic szabály sem illik rá, ezért legfeljebb 4 pontot ér.", "No magic rule fits it, so 4 points at most.") : T("Egyik szabály sem illik rá, ezért a modokból legfeljebb 3,5, szabad hellyel legfeljebb 4,9 pontot ér.", "No rule fits it: 3.5 points at most from the mods, 4.9 with a free slot.")}</div>`;
  for (const s of t.sides) {
    const side = s.g === "p" ? "prefix" : "suffix", counts = t.counted === s.g;
    h += row(`<span class="tipped"${tip(T("Az ide még rakható modok átlagos haszna, egyforma eséllyel számolva. Ha mindkét oldalon van hely, csak a nagyobb számít.", "The average gain of the mods that can still come here, each counted as equally likely. With room on both sides only the larger one counts."))}>${T(`szabad ${side}`, `free ${side}`)}</span>`, counts ? "+" + hu(t.freeV) : `<span class="dim">–</span>`);
    h += s.best.map((b) => `<div class="sub">${T(`Ha <b>${esc(nameOf(b.key))}</b> jön rá`, `If <b>${esc(nameOf(b.key))}</b> comes`)}: ${hu(b.score)}</div>`).join("");
  }
  h += `<button data-fromitem>${T("Szabály ebből a tabletből", "New rule from this tablet")}</button>`;
  return h + `<div class="sum dim">${T(`Az item <b>${hu(n.score)}</b> / 10`, `The item <b>${hu(n.score)}</b> / 10`)}${info(T("Tabletnél az együtt lévő modok adják az árat, nem a modok összege. A szabályokat a Beállítások / Tablet alatt átírhatod.", "On tablets the mods that are together make the price, not the sum of the mods. You can change the rules in Settings / Tablet."))}</div>`;
}
// jewels: which set the item has and what it gives; the sets decide, not the sum of the points
function jewelLines(n) {
  const { set, two, reach } = n.jewel, names = (l) => l.map((k) => esc(nameOf(k) || k)).join(T(" vagy ", " or "));
  let h = "";
  if (set) h += `<h4>Set: ${esc(set.set.name)}</h4><div class="mod"><span></span><span class="txt">${list(set.mods.map((x) => esc(nameOf(x.key))))}</span><span></span><span></span><b>${hu(set.own)}</b></div>${set.set.pair && scoreOfSet(set.set) !== scoreOfSet(set.set, true) ? `<div class="mod"><span></span><span class="txt dim">${T("Ez a pár a roll szerint", "This pair by its rolls")}: min roll <b>${hu(scoreOfSet(set.set))}</b> · max roll <b>${hu(scoreOfSet(set.set, true))}</b></span></div>` : ""}${set.plus?.length ? `<div class="mod"><span></span><span class="txt dim">${T("illő plusz mod", "fitting extra mod")}: ${list(set.plus.map((x) => esc(nameOf(x.key))))}</span><span></span><span></span><b>+${hu(set.add)}</b></div>` : ""}${reach ? `<div class="sub">${T(`Van neki hely: ha rákerül a <b>${names([reach.type])}</b>, kb. <b>${hu(reach.score)}</b> pont.`, `There is room: with <b>${names([reach.type])}</b>, about <b>${hu(reach.score)}</b>.`)}</div>` : ""}`;
  else if (two) h += `<h4>Set: ${esc(two.set.name)} <span class="dim">(2 / 3)</span></h4><div class="sub">${BANG}${T(`Csak 2 modja van meg, így keveset ér. Hiányzik: <b>${names(two.missing)}</b>.`, `It has only 2 of the set, so it is worth little. Missing: <b>${names(two.missing)}</b>.`)}${reach ? T(` Van neki hely: ha rákerül, kb. <b>${hu(reach.score)}</b> pont.`, ` There is room: with it, about <b>${hu(reach.score)}</b>.`) : ""}</div>`;
  else h += `<div class="sub">${T("Nincs rajta teljes set, ezért legfeljebb 4 pontot ér.", "No full set on it, so 4 points at most.")}</div>`;
  return h + `<div class="sum dim">${T(`Az item <b>${hu(n.score)}</b> / 10`, `The item <b>${hu(n.score)}</b> / 10`)}${info(T("Jewelnél a setek döntenek (3 összetartozó mod, vagy egy magában is értékes pár). A roll a teljes setnél kb. ±0,5-öt számít, az értékes pároknál a min és a max rollos pontszám között visz. A setek pontját a Beállítások / Jewel alatt átírhatod.", "On jewels the sets decide (3 mods that belong together, or a pair that is valuable on its own). The rolls move a full set by about ±0.5, a valuable pair goes from its low-roll to its near-max score. You can change the set scores in Settings / Jewel."))}</div>`;
}
function goalBox(n) {
  const off = G.removals.map((r) => (L.en ? `<div class="card"${goneAttr(r.gone, r.x)}><div class="line"><span>✕</span><span class="txt">Remove: <b>${esc(short(r.x.text))}</b></span><b style="color:${col(r.score)}">${hu(r.score)}</b></div><div class="sub in">${mark(r.cost)} · ${r.chance === 1 ? (L.en ? "it surely takes this one" : "biztosan ezt viszi") : Math.round(r.chance * 100) + (L.en ? "% chance it takes this one" : "% eséllyel ezt viszi")}${materials(`Orb of Annulment${r.omen ? ` + Omen of ${r.x.gen === "p" ? "Sinistral" : "Dextral"} Annulment` : ""}`)}</div></div>` : `<div class="card"${goneAttr(r.gone, r.x)}><div class="line"><span>✕</span><span class="txt">Vedd le: <b>${esc(short(r.x.text))}</b></span><b style="color:${col(r.score)}">${hu(r.score)}</b></div><div class="sub in">${mark(r.cost)} · ${r.chance === 1 ? (L.en ? "it surely takes this one" : "biztosan ezt viszi") : Math.round(r.chance * 100) + (L.en ? "% chance it takes this one" : "% eséllyel ezt viszi")}${materials(`Orb of Annulment${r.omen ? ` + Omen of ${r.x.gen === "p" ? "Sinistral" : "Dextral"} Annulment` : ""}`)}</div></div>`)).join("");
  const card = (g, i) => {
    const open = openGoal === i;
    const names = (g.types || []).map((t) => /GainedAs(Fire|Cold|Lightning)$/.exec(t)?.[1] || nameOf(t).replace(" Resistance", "")), any = names.length ? `<div class="dim">${names.slice(0, -1).join(", ")} ${L.en ? "or" : "vagy"} ${names.at(-1)}${L.en ? ", whichever comes" : ", amelyik jön"}</div>` : "";
    const tiers = !open ? "" : any + `<div class="dim">${g.drop ? (L.en ? `in place of: ${esc(short(g.drop.text))}` : `ennek a helyére: ${esc(short(g.drop.text))}`) : g.drops?.length ? (L.en ? "the score depends on which mod is removed" : "a pontszám attól függ, melyik mod megy le") : (L.en ? `into a free ${GEN[g.gen].toLowerCase()} slot` : `szabad ${GEN[g.gen].toLowerCase()} helyre`)}</div>` + g.rows.map(({ t, score, low = score }) => {
      const d = score - n.score, cls = d >= margin(n.score) ? "up" : d > -margin(n.score) ? "same" : "down";
      // the DPS with this tier; not when it is open which mod goes
      let dps = "";
      if (n.dpsInfo && changesDps(t) && (g.drop || !g.drops?.length)) { const d = A.evaluate(S, [...S.mods.filter((x) => x !== g.drop), t]).dpsInfo; dps = ` · ${Math.round(d.p + d.e)} DPS`; }
      if (t.unrated) return (L.en ? `<div class="tier"><span class="dim">${esc(t.text)}</span><b class="dim">${t.unknown ? "unknown" : "does not count"}</b></div>` : `<div class="tier"><span class="dim">${esc(t.text)}</span><b class="dim">${t.unknown ? "nem ismert" : "nem számít"}</b></div>`);
      return `<div class="tier ${cls}"><span>${t.tier ? `T${t.tier} ` : ""}${esc(t.text)}</span><b>→ ${low < score ? hu(low) + "–" : ""}${hu(score)}${dps}</b></div>`;
    }).join("");
    const best = Math.max(...g.rows.map((r) => r.score)), top = (g.blood ? g.blood.unknown : g.vial && !g.rated) ? "?" : (g.vial && !g.blood ? "max. " : "") + hu(best);
    return `<div class="card${open ? " on" : ""}"><div class="line goal" data-i="${i}"><span>${open ? "▾" : "▸"}</span><span class="txt">${GEN[g.gen]}: <b>${goalName(g)}</b></span><b style="color:${top === "?" ? "var(--cc4c4cc)" : col(best)}">${top}</b></div>${tiers}</div>`;
  };
  const none = G.unreachable ? (L.en ? "There is no craft step that would improve this item on average. Leave it as it is." : "Most nincs olyan craft lépés, ami átlagban javítana ezen az itemen. Hagyd így, ahogy van.") : G.now.open.p + G.now.open.s
    ? (L.en ? `This item may already be worth a lot. It still has ${many(G.now.open.p + G.now.open.s, "free slot")}: a good mod can improve it, a bad one can also hurt.` : `Ez az item már így is sokat érhet. Van még ${G.now.open.p + G.now.open.s} szabad hely rajta: ha feltöltöd, egy jó mod javíthat rajta, egy rossz viszont ronthat is.`)
    : (L.en ? "This item may already be worth a lot. No craft step is worth the risk." : "Ez az item már így is sokat érhet. Nincs olyan craft lépés, amit megérne kockáztatni rajta.");
  // below the limit only the missing key mod is suggested: say why there is so little
  const only = n.score < CRAFT_FROM && !S.anyway && !n.promise && n.missing.list.length ? (L.en ? `<div class="sub">This is the only suggestion, because without ${list(n.missing.list.map((m) => tx(m.name)))} the other mods are worth little.</div>` : `<div class="sub">Csak ezt ajánlom, mert ${list(n.missing.list.map((m) => tx(m.name)))} nélkül a többi mod keveset ér.</div>`) : "";
  const ideas = off + G.list.map(card).join("") || `<div class="stop">${none}</div>`;
  const group = (label, l, pre = () => "") => (l.length ? `<optgroup label="${esc(label)}">${l.map((c) => `<option value="${esc(c.type)}"${openGoal === "other" && other === c.type ? " selected" : ""}>${pre(c)}${goalName(c)} (${c.blood?.unknown || (c.vial && !c.rated && !c.blood) ? "?" : hu(c.score)})</option>`).join("")}</optgroup>` : "");
  const options = ["p", "s"].map((g) => group(GEN[g], G.others.filter((c) => c.gen === g && !c.aug && !["essence", "alloy"].includes(c.source) && !c.vial))).join("")
    // mods that never roll by themselves stand apart, on every item type (Hubi 2026-12-25)
    + [["essence", T("Csak Essence-szel", "Only with an Essence")], ["alloy", T("Csak Alloyjal", "Only with an Alloy")]].map(([k, label]) => group(label, G.others.filter((c) => c.source === k && !c.aug), (c) => GEN[c.gen] + ": ")).join("")
    + group(T("Csak Bloodviallel (véletlen)", "Only with a Bloodvial (random)"), G.others.filter((c) => c.vial && !c.aug), (c) => GEN[c.gen] + ": ")
    + S.augments.map(([tag, rune]) => group((L.en ? `Only with this rune: ${rune}${S.augIn.includes(tag) ? (L.en ? " (it is in)" : " (benne van)") : ""}` : `Csak ezzel a rúnával: ${rune}${S.augIn.includes(tag) ? (L.en ? " (it is in)" : " (benne van)") : ""}`), G.others.filter((c) => c.aug?.tag === tag), (c) => GEN[c.gen] + ": ")).join("");
  const chosen = openGoal === "other" ? goalNow() : null;
  const more = options ? (L.en ? `<h4 class="more">Other mod${info((L.en ? "Every other mod this item can get. In brackets the item's new score with the best tier." : "Minden más mod, ami rákerülhet erre az itemre. Zárójelben az item új pontszáma a legjobb tierrel."))}</h4><select id="other"><option value="">Pick from the list…</option>${options}</select>${chosen?.drops.length > 1 ? (L.en ? `<h4>In place of which mod?</h4><select id="instead"><option value="">${chosen.vial ? (L.en ? "In place of the least valuable" : "A legkevésbé értékes helyett") : (L.en ? "Any of them may go" : "Mindegy, melyik megy le")}</option>${chosen.drops.map((x) => { const i = String(S.mods.indexOf(x)); return `<option value="${i}"${instead === i ? " selected" : ""}>${esc(short(x.text))}</option>`; }).join("")}</select>` : `<h4>Melyik mod helyett?</h4><select id="instead"><option value="">${chosen.vial ? (L.en ? "In place of the least valuable" : "A legkevésbé értékes helyett") : (L.en ? "Any of them may go" : "Mindegy, melyik megy le")}</option>${chosen.drops.map((x) => { const i = String(S.mods.indexOf(x)); return `<option value="${i}"${instead === i ? " selected" : ""}>${esc(short(x.text))}</option>`; }).join("")}</select>`) : ""}${chosen ? card(chosen, "other") : ""}` : `<h4 class="more">Egyéb mod${info((L.en ? "Every other mod this item can get. In brackets the item's new score with the best tier." : "Minden más mod, ami rákerülhet erre az itemre. Zárójelben az item új pontszáma a legjobb tierrel."))}</h4><select id="other"><option value="">Válassz a listából…</option>${options}</select>${chosen?.drops.length > 1 ? (L.en ? `<h4>In place of which mod?</h4><select id="instead"><option value="">${chosen.vial ? (L.en ? "In place of the least valuable" : "A legkevésbé értékes helyett") : (L.en ? "Any of them may go" : "Mindegy, melyik megy le")}</option>${chosen.drops.map((x) => { const i = String(S.mods.indexOf(x)); return `<option value="${i}"${instead === i ? " selected" : ""}>${esc(short(x.text))}</option>`; }).join("")}</select>` : `<h4>Melyik mod helyett?</h4><select id="instead"><option value="">${chosen.vial ? (L.en ? "In place of the least valuable" : "A legkevésbé értékes helyett") : (L.en ? "Any of them may go" : "Mindegy, melyik megy le")}</option>${chosen.drops.map((x) => { const i = String(S.mods.indexOf(x)); return `<option value="${i}"${instead === i ? " selected" : ""}>${esc(short(x.text))}</option>`; }).join("")}</select>`) : ""}${chosen ? card(chosen, "other") : ""}`) : "";
  return (G.removals.some((r) => r.cost !== null && r.cost > WARN) ? warning((L.en ? "Before an expensive craft, check what the item sells for now with the link under the score." : "Drága craft előtt nézd meg a pontozás alatti „Mennyit ér most?” linken, mennyit ér most az item.")) : "") + orderHtml() + (L.en ? `<h4 class="two"><span>Suggested mods${G.list.length ? info((L.en ? "These mods would improve the item the most.\nThe number is the item's new score if the mod comes in its best tier." : "Ezek a modok javítanának a legtöbbet az itemen.\nA szám az item új pontszáma, ha a mod a legjobb tierben jön rá.")) : ""}</span>${G.list.length ? (L.en ? "<span>new score</span>" : "<span>új pontszám</span>") : ""}</h4>${G.list.length && openGoal === null ? (L.en ? "<div class=\"dim\">Click a mod to see how to craft it.</div>" : '<div class="dim">Kattints egy modra, és megmutatom, hogyan craftolhatod rá.</div>') : ""}${only}${ideas}${more}` : `<h4 class="two"><span>Ajánlott modok${G.list.length ? info((L.en ? "These mods would improve the item the most.\nThe number is the item's new score if the mod comes in its best tier." : "Ezek a modok javítanának a legtöbbet az itemen.\nA szám az item új pontszáma, ha a mod a legjobb tierben jön rá.")) : ""}</span>${G.list.length ? (L.en ? "<span>new score</span>" : "<span>új pontszám</span>") : ""}</h4>${G.list.length && openGoal === null ? (L.en ? "<div class=\"dim\">Click a mod to see how to craft it.</div>" : '<div class="dim">Kattints egy modra, és megmutatom, hogyan craftolhatod rá.</div>') : ""}${only}${ideas}${more}`);
}

// the chance above is for any tier that helps; the best one is told apart
const topOf = (s, goal) => (goal.tiers.length > 1 && goal.tiers[0].tier && s.pTop < s.pHit - 1e-9 ? (L.en ? `of which T${goal.tiers[0].tier}: ${s.pTop < 0.01 ? "<1" : Math.round(s.pTop * 100)}%` : `ebből T${goal.tiers[0].tier}: ${s.pTop < 0.01 ? "<1" : Math.round(s.pTop * 100)}%`) : "");
// a bubble with the details; the text may have several lines
// a small "?" where a word or a number needs an explanation
const info = (t) => ` <span class="info"${tip(t)}>?</span>`;
const tip = (t) => ` data-tip="${esc(t)}" tabindex="0"`;
const pct = (v) => (v < 0.01 ? "<1" : Math.round(v * 100)) + "%";
// one step is one card, everything else is in the bubbles (Hubi: less text)
function stepHtml(s, n, goal) {
  const known = s.sure && s.goalKnown, [up, same, down] = s.pc, swap = goal.any && goal.drop;
  const how = [s.how, ...(s.losses || []).map((l) => (L.en ? `${short(l.x.text)} → ${hu(l.score)} points` : `${short(l.x.text)} → ${hu(l.score)} pont`)), s.more ? (L.en ? "A free slot is still left. For the next step press the hotkey on the item again." : "Utána marad még szabad hely. A következő lépéshez nyomd meg újra a hotkeyt az itemen.") : ""].filter(Boolean).join("\n");
  let chance;
  if (goal.vial) chance = goal.blood
    ? T(`${s.count} mod jöhet, és véletlen, melyik. Nem ismert, melyik milyen gyakori, ezért mindet egyformán valószínűnek veszem.\nEz becslés.`, `${s.count} mods can come, and which one is random. How common each is, is unknown, so all count as equally likely.\nThis is an estimate.`)
    : T(`${s.count} mod jöhet, ezek közül ${s.good} javítana az itemen a te beállításod szerint. Nem ismert, melyik milyen gyakori, ezért mindet egyformán valószínűnek veszem.\nEz becslés.`, `${s.count} mods can come, ${s.good} of them would improve the item by your settings. How common each is, is unknown, so all count as equally likely.\nThis is an estimate.`);
  else if (goal.other) chance = (L.en ? "There is no official data on how often otherworldly mods come, so no chance can be given." : "Nincs hivatalos adat arról, milyen gyakran jön otherworldly mod, ezért esélyt nem tudok mondani.");
  else if (!known) chance = s.goalKnown ? (L.en ? "No chance can be given: too many of the mods that may come instead have no real weight on poe2db." : "Nem tudok esélyt mondani: a helyette jöhető modok közül túl soknak nincs valódi súlya a poe2db-n.") : (L.en ? "No chance can be given: this mod has no real weight on poe2db." : "Nem tudok esélyt mondani: ennek a modnak nincs valódi súlya a poe2db-n.");
  else if (swap) chance = (L.en ? `The chance that the chosen mod comes and this goes: ${short(goal.drop.text)}.` : `Ennyi eséllyel jön rá a kiválasztott mod, és megy le ez: ${short(goal.drop.text)}.`);
  else {
    chance = goal.any ? (L.en ? "The chance of the chosen mod, in any tier." : "Ennyi eséllyel jön a kiválasztott mod, bármelyik tierben.") : (L.en ? "The chance of the chosen mod in a tier that makes the item better." : "Ennyi eséllyel jön a kiválasztott mod olyan tierben, amitől jobb lesz az item.");
    if (s.two && s.pGoal > 0) {
      const o = s.second();
      chance += (L.en ? `\nOther slot (${o.gens.map((g) => GEN[g].toLowerCase()).join((L.en ? " or " : " vagy "))}): random, most often ${o.kinds.slice(0, 2).map((k) => `${plainName(k)} (${pct(k.p)})`).join((L.en ? " or " : " vagy "))}.` : `\nMásik hely (${o.gens.map((g) => GEN[g].toLowerCase()).join((L.en ? " or " : " vagy "))}): véletlen, legtöbbször ${o.kinds.slice(0, 2).map((k) => `${plainName(k)} (${pct(k.p)})`).join((L.en ? " or " : " vagy "))}.`);
    }
  }
  if (known && s.approx && !goal.vial) chance += s.guess ? (L.en ? "\nThis is an estimate." : "\nEz becslés.") : (L.en ? "\nThis is an approximate value." : "\nEz közelítő érték.");
  // one fact per line, the same order on every card; two outcomes and no average: what a hit gives (weakest helpful tier to best) and what a miss gives
  const range = (a, b) => (a === b ? b : `${a}–${b}`);
  const price = s.cost === null ? (L.en ? "poe.ninja has no price for this step in this league." : "Ennek a lépésnek most nincs ára a poe.ninján ebben a ligában.") : (L.en ? `Price of one attempt.\nSource: poe.ninja, ${priceTime()}` : `Egy próbálkozás ára.\nForrás: poe.ninja, ${priceTime()}`);
  const top = known ? topOf(s, goal) : "", hit = known && s.pHit > 0;
  // an essence / alloy always puts its mod on: only what it takes off is random, so one line per mod that may go (Hubi)
  const certain = hit && s.pHit > 0.995 && s.losses?.length, dpsRow = n.dpsInfo && changesDps(goal.tiers[0]) && ["DPS", `<b>${range(s.dpsLow, s.dpsHigh)}</b>`];
  const rows = [
    [(L.en ? "Price" : "Ára"), `<span class="price"${tip(price)}>${priceOf(s)}</span>${s.cost > WARN ? " " + BANG : ""}`],
    ...(certain ? [[(L.en ? "Gets" : "Rákerül"), `<span class="tipped"${tip(chance)}><b>${L.en ? "surely" : "biztosan"}</b></span>`],
      ...(s.losses.length > 1 ? [[(L.en ? "Removes" : "Leveszi"), (L.en ? "one at random. If this one goes:" : "véletlenül egyet. Ha ez megy le:")]] : []),
      ...s.losses.map((l) => [s.losses.length > 1 ? "" : (L.en ? "Removes" : "Leveszi"), (L.en ? `${esc(short(l.x.text))} → <b style="color:${col(l.score)}">${hu(l.score)}</b> points` : `${esc(short(l.x.text))} → <b style="color:${col(l.score)}">${hu(l.score)}</b> pont`)]), dpsRow] : [
    s.takes && [(L.en ? "Removes" : "Leveszi"), esc(short(s.takes)) + onlyIf(s.onlyIf)],
    [(L.en ? "Chance" : "Esélye"), known ? `<span class="tipped"${tip(chance)}><b>${s.guess || goal.vial ? L.en ? "approx. " : "kb. " : ""}${pct(s.pHit)}</b></span>${top ? ` <span class="dim">${top}</span>` : ""}` : (L.en ? `<span class="tipped"${tip(chance)}>unknown</span>` : `<span class="tipped"${tip(chance)}>nem ismert</span>`)],
    hit && [(L.en ? "If it hits" : "Ha bejön"), (L.en ? `<b style="color:${col(s.hitHigh)}">${range(hu(s.hitLow), hu(s.hitHigh))}</b> points${n.dpsInfo && changesDps(goal.tiers[0]) ? `, <b>${range(s.dpsLow, s.dpsHigh)}</b> DPS` : ""}` : `<b style="color:${col(s.hitHigh)}">${range(hu(s.hitLow), hu(s.hitHigh))}</b> pont${n.dpsInfo && changesDps(goal.tiers[0]) ? `, <b>${range(s.dpsLow, s.dpsHigh)}</b> DPS` : ""}`)],
    ...(!known && s.range ? [
      s.range.hit && [(L.en ? "If it hits" : "Ha bejön"), `<b style="color:${col(s.range.hit[1])}">${range(...s.range.hit.map(hu))}</b> ${L.en ? "points" : "pont"}${s.range.dps && n.dpsInfo && changesDps(goal.tiers[0]) ? `, <b>${range(...s.range.dps)}</b> DPS` : ""}`],
      s.range.miss && [(L.en ? "If not" : "Ha nem"), `<span class="tipped"${tip(L.en ? "It depends on which other mod comes: from the worst to the best. How often each comes is unknown, so no average can be given." : "Attól függ, melyik másik mod jön: a legrosszabbtól a legjobbig. Nem ismert, melyik milyen gyakori, ezért átlagot nem tudok mondani.")}><b>${range(...s.range.miss.map(hu))}</b></span> ${L.en ? "points" : "pont"}`],
    ] : []),
    hit && s.miss !== null && s.pHit < 0.995 && [(L.en ? "If not" : "Ha nem"), (L.en ? `<b>approx. ${hu(s.miss)}</b> points` : `<b>kb. ${hu(s.miss)}</b> pont`)],
    ]),
  ].filter(Boolean).map(([k, v]) => `<span class="dim">${k}</span><span>${v}</span>`).join("");
  const all = tip((L.en ? `Whatever mod comes, these are the chances that the item is better, the same or worse than its ${hu(n.score)} points now.${s.takes ? "" : (L.en ? "\nThe current mods stay. It gets worse if a weak mod takes the free slot." : "\nA mostani modok megmaradnak. Rosszabb akkor lesz, ha gyenge mod foglalja el a szabad helyet.")}` : `Bármelyik mod jön, ennyi eséllyel lesz jobb, ugyanolyan vagy rosszabb az item a mostani ${hu(n.score)} pontnál.${s.takes ? "" : (L.en ? "\nThe current mods stay. It gets worse if a weak mod takes the free slot." : "\nA mostani modok megmaradnak. Rosszabb akkor lesz, ha gyenge mod foglalja el a szabad helyet.")}`));
  return `<div class="card"${goneAttr(s.gone, goal.drop)}${fillAttr(s.fill)}><div class="mats"><b>${materials(s.name)}</b>${info(how)}</div><div class="facts">${rows}</div>${goal.vial ? bloodList(s, goal) : targetLink(s, goal)}`
    + (known ? (L.en ? `<div class="barbox"${all}><div class="dim">The item after the craft:</div><div class="bar"><i class="g" style="width:${up}%"></i><i class="y" style="width:${same}%"></i><i class="r" style="width:${down}%"></i></div><div class="legend"><span class="up">${up}% better</span><span class="same">${same}% same</span><span class="down">${down}% worse</span></div></div>` : `<div class="barbox"${all}><div class="dim">Az item a craft után:</div><div class="bar"><i class="g" style="width:${up}%"></i><i class="y" style="width:${same}%"></i><i class="r" style="width:${down}%"></i></div><div class="legend"><span class="up">${up}% jobb</span><span class="same">${same}% ugyanolyan</span><span class="down">${down}% rosszabb</span></div></div>`) : "") + "</div>";
}

const changed = (c) => [c, ...(TYPES[c].armour ? ["Defence"] : [])].some((l) => touched[l].size > 0);
// what the unrated special mods have in common
const THEMES = [[/Minion|Offering|Spectre|Companion|Command Skill/i, "minion"], [/Spell|Cast Speed|Archon|Infusion|Curse|Hex/i, "caster"], [/Attack|Melee|Projectile/i, "attack"]];
function specialHtml(n) {
  const k = S.found.length, url = searchUrl(n) || TRADE();
  const theme = THEMES.map(([re, name]) => [S.found.filter((x) => re.test(x.text)).length, name]).sort((a, b) => b[0] - a[0])[0];
  const fits = theme[0] > 1 ? (L.en ? `<div class="sub"><b>${theme[0] === k ? (k === 2 ? (L.en ? "Both are" : "Mindkettő") : k === 3 ? (L.en ? "All three are" : "Mindhárom") : (L.en ? "All are" : "Mindegyik")) : theme[0] + (L.en ? " of them are" : " közülük")} for a ${theme[1]} build</b>, which may raise its price.</div>` : `<div class="sub"><b>${theme[0] === k ? (k === 2 ? (L.en ? "Both are" : "Mindkettő") : k === 3 ? (L.en ? "All three are" : "Mindhárom") : (L.en ? "All are" : "Mindegyik")) : theme[0] + (L.en ? " of them are" : " közülük")} ${theme[1]} buildhez való</b>, ez növelheti az árát.</div>`) : "";
  return (L.en ? `<div class="sub"><span class="star">★</span> The item has <b>${many(k, "special mod")}</b>. ${k > 1 ? (L.en ? "They" : "Ezeket") : (L.en ? "It" : "Ezt")} cannot be scored automatically, but may be valuable: <a href="${esc(url)}" target="_blank" rel="noopener">check the trade site</a>.</div>${fits}<div class="sub">If you know how strong ${k > 1 ? (L.en ? "they are" : "erősek") : (L.en ? "it is" : "erős")}, click the ${k > 1 ? "modokra" : "modra"} marked ★ in the Score list and set it. ${S.unsure ? (L.en ? "Then you get a new score and craft ideas." : "Utána új pontszámot és craft ötleteket kapsz.") : (L.en ? "Then the score counts it too." : "Utána a pontszám is számol vele.")} Your setting is remembered.</div>` : `<div class="sub"><span class="star">★</span> <b>${k} különleges mod</b> van az itemen. ${k > 1 ? (L.en ? "They" : "Ezeket") : (L.en ? "It" : "Ezt")} nem tudom magamtól pontozni, de értékes lehet: <a href="${esc(url)}" target="_blank" rel="noopener">nézd meg a trade site-on</a>.</div>${fits}<div class="sub">Ha tudod, mennyire ${k > 1 ? (L.en ? "they are" : "erősek") : (L.en ? "it is" : "erős")}, kattints a ★ jelű ${k > 1 ? "modokra" : "modra"} a Pontozás listában, és állítsd be. ${S.unsure ? (L.en ? "Then you get a new score and craft ideas." : "Utána új pontszámot és craft ötleteket kapsz.") : (L.en ? "Then the score counts it too." : "Utána a pontszám is számol vele.")} A beállítást megjegyzem.</div>`);
}
// a mod that only comes with a rune in a socket, and the rune is not there yet
function needHtml({ rune, cost }) {
  const slot = !S.it.sockets ? (L.en ? "The item has no socket, add one first." : "Az itemen nincs socket, előbb azt is kell rá tenni.") : S.runes ? (L.en ? "With no empty socket, one of the current runes is lost when replaced." : "Ha nincs üres socket, az egyik mostani rúna elveszik a cserénél.") : "";
  return (L.en ? `<div>This needs ${icon(rune)} <b>${esc(rune)}</b> in one of the item's sockets${cost === null ? "" : ` (${money(cost)})`}. Without it this mod cannot come.</div>${slot ? `<div class="sub">${slot}</div>` : ""}<div class="sub">Once it is in, press the hotkey on the item again. You can see the chances before buying:</div><button id="asif">Calculate as if it were in</button>` : `<div>Ehhez ${icon(rune)} <b>${esc(rune)}</b> kell az item egyik socketjébe${cost === null ? "" : ` (${money(cost)})`}. Enélkül ez a mod nem jöhet rá.</div>${slot ? `<div class="sub">${slot}</div>` : ""}<div class="sub">Ha beletetted, nyomd meg újra a hotkeyt az itemen. Az esélyeket már vásárlás előtt is megnézheted:</div><button id="asif">Számolj úgy, mintha benne lenne</button>`);
}
function runeNote(st, goal) {
  if (!st.runeTags?.length) return "";
  const asIf = goal.aug && !S.augIn.includes(goal.aug.tag);
  return (L.en ? `${asIf ? (L.en ? `<div class="sub">Calculating as if this rune were already in: <b>${esc(goal.aug.rune)}</b>.</div>` : `<div class="sub">Úgy számolok, mintha ez a rúna már benne lenne: <b>${esc(goal.aug.rune)}</b>.</div>`) : ""}<div class="sub">${BANG}<b>The chances here are only estimates.</b> There is no data on how often rune mods come, so they count as average.</div>` : `${asIf ? (L.en ? `<div class="sub">Calculating as if this rune were already in: <b>${esc(goal.aug.rune)}</b>.</div>` : `<div class="sub">Úgy számolok, mintha ez a rúna már benne lenne: <b>${esc(goal.aug.rune)}</b>.</div>`) : ""}<div class="sub">${BANG}<b>Az esélyek itt csak becslések.</b> Nincs adat arról, milyen gyakran jönnek a rúnás modok, ezért átlagosnak vettem őket.</div>`);
}
function groupsHtml(st, n, goal) {
  if (goal.vial) {
    const rateIt = (L.en ? `${goal.rated ? "" : (L.en ? `<div class="sub">You have not set how strong each Bloodmark mod is. Rate the ones you know. An unknown one is worth 0 points.</div>` : `<div class="sub">Még nem állítottad be, melyik Bloodmark mod mennyire erős. Amelyik nem ismert, az 0 pontot ér.</div>`)}<button id="ratebm">Set up Bloodmark mods</button>` : `${goal.rated ? "" : (L.en ? `<div class="sub">You have not set how strong each Bloodmark mod is. Rate the ones you know. An unknown one is worth 0 points.</div>` : `<div class="sub">Még nem állítottad be, melyik Bloodmark mod mennyire erős. Amelyik nem ismert, az 0 pontot ér.</div>`)}<button id="ratebm">Bloodmark modok beállítása</button>`);
    // a chosen mod: the step is shown whatever is rated
    if (goal.blood) return st.list.map((s) => stepHtml(s, n, goal)).join("") + (goal.blood.unknown ? rateIt : "");
    if (!goal.rated) return rateIt;
    if (!st.list.some((s) => s.good)) return (L.en ? `<div class="sub">By your settings no Bloodmark mod would improve the item now.</div>${rateIt}` : `<div class="sub">A te beállításod szerint most egyik Bloodmark mod sem javítana az itemen.</div>${rateIt}`);
    return st.list.map((s) => stepHtml(s, n, goal)).join("") + rateIt;
  }
  if (!st.groups.length && goal.any && !st.hidden) return `<div class="sub">${goal.drops.length ? `${goal.drop ? (L.en ? `There is no usable craft step for this swap (in place of ${esc(short(goal.drop.text))}) now.` : `Erre a cserére (${esc(short(goal.drop.text))} helyett) most nincs használható craft lépés.`) : (L.en ? "There is no room for this mod now, and no craft step can swap one of the mods for it." : "Ennek a modnak most nincs hely, és egyik craft lépés sem tudja kicserélni rá valamelyiket.")}${n.open.p + n.open.s ? (L.en ? " There is still a free slot, fill that first." : " Van még szabad hely az itemen, előbb azt érdemes betölteni.") : ""}` : (L.en ? "No known craft step can add this mod right now." : "Ezt a modot most egyik ismert craft lépés sem tudja rátenni.")}</div>`;
  if (!st.groups.length && goal.drop && n.open.p + n.open.s) return (L.en ? "<div class=\"sub\">This would mean replacing a current mod, but there is still a free slot. Fill that first: pick a mod that goes into a free slot.</div>" : '<div class="sub">Ehhez egy mostani modot kellene lecserélni, de van még szabad hely az itemen. Előbb azt töltsd be: válassz egy olyan modot, ami szabad helyre megy.</div>');
  if (!st.groups.length) return (L.en ? "<div class=\"sub\">No craft step for this mod would improve the item on average now.</div>" : '<div class="sub">Ehhez a modhoz most nincs olyan craft lépés, ami átlagban javítana az itemen.</div>');
    // one warning above the groups, visible while they are closed; the removal cards already carry it when they are dear
  const isDear = (s) => s.cost !== null && s.cost > WARN;
  const warn = st.list.some(isDear) ? warning((L.en ? "Before an expensive craft, check the “What would it sell for” link to see if it is worth it." : "Drága craft előtt nézd meg a „Mennyit érne ezzel” linken, megéri-e.")) : "";
  const lone = st.groups.filter((g) => g.list.length).length === 1;
  return warn + st.groups.filter((g) => g.list.length || g.key !== "dear").map((g) => {
    if (!g.list.length) return `<div class="line group none"><span class="txt"><b>${tx(g.title)}</b> <span class="dim">${RANGE[g.key]}</span></span><span class="sub">${g.key === "cheap" ? (goal.any ? (L.en ? "no such step" : "nincs ilyen lépés") : (L.en ? "none that helps on average" : "nincs, ami átlagban javítana")) : (L.en ? "would not be much better" : "nem lenne sokkal jobb")}</span></div>`;
    // one free slot on an item below the limit, with a much cheaper Exalted beside it: the desecrate is not yet worth it (Hubi 2026-12-26)
    const early = (s) => isBone(s) && n.score < EARLY_NEED && n.open.p + n.open.s === 1 && st.list.some((o) => o.family.startsWith("ex") && o.cost !== null && s.cost !== null && o.cost <= s.cost * EARLY_PRICE);
    const cards = g.list.map((s) => stepHtml(s, n, goal) + (early(s) ? `<div class="sub">${L.en ? `Worth it only from ${hu(EARLY_NEED)} points. Try the Exalted first.` : `Csak ${hu(EARLY_NEED)} ponttól éri meg. Előbb az Exaltedet próbáld.`}</div>` : "")).join(""), known = g.list.filter((s) => s.sure && s.goalKnown);
    const best = known.reduce((a, s) => (s.pHit > (a?.pHit ?? -1) ? s : a), null), open = openGroup === null ? lone : openGroup === g.key;
    // closed: only the name, the number of steps and the best chance; what the prices mean is said where the prices are
    const value = best ? (L.en ? `<span class="avg"${tip((L.en ? "The chance of the chosen mod with the best step of this group." : "Ennyi a kiválasztott mod esélye a csoport legjobb lépésével."))}><span class="sub">chance up to</span> <b>${pct(best.pHit)}</b></span>` : `<span class="avg"${tip((L.en ? "The chance of the chosen mod with the best step of this group." : "Ennyi a kiválasztott mod esélye a csoport legjobb lépésével."))}><span class="sub">esély akár</span> <b>${pct(best.pHit)}</b></span>`) : "";
    return `<div class="line group${open ? " on" : ""}" data-g="${g.key}"><span class="txt"><b>${tx(g.title)}</b> <span class="dim">${RANGE[g.key]}</span></span>${open ? "" : value}<span class="tog">${open ? (L.en ? "Hide ▴" : "Elrejtés ▴") : (L.en ? `${many(g.list.length, "step")} ▾` : `${g.list.length} lépés ▾`)}</span></div>${open ? cards : ""}`;
  }).join("");
}
// the base as the game shows it without any mods (Hubi): picture, own stats, requirements. Game words stay in English
function baseHtml(name) {
  const b = BASES.of[name], p = b.p, one = (v) => (typeof v === "object" ? v.max : v), up = (t) => t[0].toUpperCase() + t.slice(1), out = [];
  const line = (k, v) => out.push(`<span class="dim">${k}:</span> <b>${v}</b>`);
  if (p.physical_damage_max) {
    const left = 1 - (b.dmg || []).reduce((a, d) => a + d[3], 0) / 100;
    if (left > 0) line("Physical Damage", `${Math.round(p.physical_damage_min * left)}-${Math.round(p.physical_damage_max * left)}`);
  }
  for (const [kind, lo, hi] of b.dmg || []) line(`${up(kind)} Damage`, `${lo}-${hi}`);
  if (p.critical_strike_chance) line("Critical Hit Chance", (p.critical_strike_chance / 100).toFixed(2) + "%");
  if (p.attack_time) line("Attacks per Second", (1000 / p.attack_time).toFixed(2));
  if (p.block) line("Block Chance", p.block + "%");
  for (const [k, t] of [["armour", "Armour"], ["evasion", "Evasion Rating"], ["energy_shield", "Energy Shield"], ["ward", "Runic Ward"]]) if (p[k]) line(t, one(p[k]));
  if (p.movement_speed) line("Base Movement Speed", p.movement_speed / 100 + "%");
  const need = [b.r[0] > 1 && `Level ${b.r[0]}`, ...["Str", "Dex", "Int"].map((a, i) => b.r[i + 1] > 0 && `${b.r[i + 1]} ${a}`)].filter(Boolean);
  const parts = [out.join("<br>"), (b.imp || []).map(esc).join("<br>"), (b.sk || []).map(([n, d]) => `<span class="dim">Grants Skill:</span> <b>${esc(n)}</b><br>${esc(d)}`).join("<br>"), need.length ? `<span class="dim">Requires:</span> ${need.join(", ")}` : ""].filter(Boolean);
  const pic = BASES.pics[b.i];
  return (L.en ? `<div class="basetip">${pic ? `<img alt="" src="data:image/webp;base64,${pic}">` : ""}<div><b>${esc(name)}</b><br><span class="dim">${esc(TYPES[S.cls].label)}, without mods</span>${parts.map((t) => "<hr>" + t).join("")}</div></div>` : `<div class="basetip">${pic ? `<img alt="" src="data:image/webp;base64,${pic}">` : ""}<div><b>${esc(name)}</b><br><span class="dim">${esc(TYPES[S.cls].label)}, modok nélkül</span>${parts.map((t) => "<hr>" + t).join("")}</div></div>`);
}
// one bubble for the whole page, next to what the mouse (or the keyboard) is on
const bubble = document.createElement("div"); bubble.id = "tip"; bubble.hidden = true; document.body.append(bubble);
const hideTip = () => { bubble.hidden = true; };
function showTip(e) {
  const el = e.target.closest?.("[data-tip],[data-base]");
  if (!el) return hideTip();
  if (el.dataset.base) bubble.innerHTML = baseHtml(el.dataset.base); else bubble.textContent = el.dataset.tip;
  bubble.hidden = false;
  const r = el.getBoundingClientRect(), b = bubble.getBoundingClientRect(), below = r.bottom + 6 + b.height < innerHeight;
  bubble.style.left = Math.max(6, Math.min(r.left, innerWidth - b.width - 6)) + "px";
  bubble.style.top = (below ? r.bottom + 6 : Math.max(6, r.top - b.height - 6)) + "px";
}
for (const type of ["mouseover", "focusin"]) document.addEventListener(type, markGone);
document.addEventListener("mouseover", showTip); document.addEventListener("focusin", showTip); document.addEventListener("scroll", hideTip, true);
// jewels, tablets and waystones are new: said on every such item (Hubi 2026-12-30)
const testNote = () => `<div style="border:2px solid #f0a030;border-radius:8px;padding:6px 10px;margin-top:6px;font-weight:700;color:#f0a030">⚠ ${T("TESZTÜZEM, ELSŐ FÁZIS: a pontozás még kísérleti. Az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket.", "TEST PHASE, FIRST VERSION: this scoring is still experimental. Feedback is welcome, to help us refine the data.")} <a href="${DISCORD}" target="_blank" rel="noopener" style="color:inherit">Discord</a></div>`;
// a waystone has its own small panel: the header lines, the combination found and its search
function renderMap() {
  const out = $("out"), m = S.map, j = judgeMap(m), line = (name, v, dim) => `<div class="mod"><span></span><span class="txt${dim ? " dim" : ""}">${name}</span><span></span><span></span><b>${v}</b></div>`;
  $("head").innerHTML = `<div class="score" style="color:${col(j.score)}">${hu(j.score)}<small>/ 10</small></div><div class="txt"><b>${esc(S.it.name || "")}</b><br><span class="dim">Waystone (Tier ${m.tier})${m.mods ? ` · ${m.mods} mod` : ""}${S.it.corrupted ? " · corrupted" : ""}</span></div>`;
  let h = testNote() + `<h4>${T("A map számai", "The map's numbers")}</h4>` + Object.entries(STATS).map(([k, [name]]) => line(name, m[k] ? `+${m[k]}%` : "–")).join("") + line(T("Modok száma", "Number of mods"), m.mods ?? "?");
  if (m.mods === null) h += `<div class="sub">${BANG}${T("A modokat nem látom (Ctrl+Alt+C kell), ezért a 8 modos szabályokat nem tudom nézni.", "The mods are not in the text (Ctrl+Alt+C is needed), so the 8 mod rules cannot be checked.")}</div>`;
  if (j.combo) h += `<h4>${T("Szabály", "Rule")}</h4>` + line(ruleLink(comboName(j.combo)), hu(j.score));
  else h += `<div class="sub">${T("Egyik szabály sem illik rá.", "No rule fits it.")}${j.near ? `<br>${T("A legközelebbi", "The nearest one")}: <b>${ruleLink(comboName(j.near))}</b>` : ""}</div>`;
  h += `<button data-fromitem>${T("Szabály ebből a mapből", "New rule from this map")}</button>`;
  h += `<div class="sum dim">${T(`A map <b>${hu(j.score)}</b> / 10`, `The map <b>${hu(j.score)}</b> / 10`)}${info(T("Mapnál csak a fejléc százalékai és a modok száma számít. Ha egyik szabály sem illik rá, legfeljebb 2 pont, aszerint, mennyire van közel egyhez.", "On a map only the header percentages and the number of mods count. If no rule fits, 2 points at most, by how close it is to one."))}</div>`;
  const ms = mapSearch(m, j.combo), searched = [[...Object.entries(ms.need).map(([k, v]) => `${STATS[k][0]} ${v}+`), ...(ms.mods ? [`${ms.mods}${ms.exact ? "" : "+"} mod`] : [])].join(" · "), `Tier ${m.tier}`, S.it.corrupted ? "corrupted" : T("nem corrupted", "not corrupted")].filter(Boolean).join(" · ");
  h += `<div class="trade"><a class="cta" href="${esc(mapUrl(SITE, P.league, m, j.combo, S.it.corrupted))}" target="_blank" rel="noopener">${T("Mennyit ér most? Keresés a trade site-on", "What does it sell for now? Search the trade site")}</a><div class="sub">${T("Keresés", "Searches")}: ${esc(searched)} · Instant Buyout · ${T("az utolsó 3 nap", "last 3 days")}</div></div>`;
  out.innerHTML = `<div class="col"><section><h3>${T("Pontozás", "Score")}</h3>${h}</section></div>`;
  $("panel").dataset.cols = 1; place();
  ruleClicks("map", j.combo || j.near, () => ({ tier: m.tier, need: Object.fromEntries(Object.keys(STATS).filter((k) => m[k]).map((k) => [k, m[k]])), mods: (m.mods ?? 0) >= 8 ? 8 : 0, score: Math.round(j.score * 2) / 2 }));
}
const ruleLink = (name) => `<button class="rulelink" data-torule title="${T("Megnyitás a beállításokban", "Open in Settings")}">${esc(name)}</button>`;
function ruleClicks(kind, rule, fresh) {
  for (const b of $("out").querySelectorAll("[data-torule]")) b.addEventListener("click", () => showRule(kind, rule));
  for (const b of $("out").querySelectorAll("[data-fromitem]")) b.addEventListener("click", () => newRule(kind, fresh()));
}
// a new rule filled with the tablet's mods, each from its lowest roll
function fromTablet() {
  const base = S.it.base, pool = A.tabletPool(base), score = Math.round(G.now.score * 2) / 2;
  const need = S.mods.filter((x) => pool.has(x.type)).map((x) => { const low = +(pool.get(x.type)[0].tx.match(/\((\d+)-\d+\)/)?.[1] ?? 0); return low > 0 ? [x.type, low] : [x.type]; });
  return { base, magic: S.it.rarity === "Magic", need, score };
}
function render() {
  const out = $("out");
  hideTip();
  if (!S) return;
  const cols = [...out.querySelectorAll(".col")].map((c) => c.scrollTop);
  if (S.error) { $("panel").dataset.cols = 1; place(); $("head").innerHTML = ""; out.innerHTML = `<div class="stop big">⚠ ${esc(S.error)}</div>`; return; }
  if (S.map) return renderMap();
  const n = G.now, auto = S.autoKind || A.themeOf(S), clash = clashInfo(n);
  // one list for every item of the type: it does not change with the chosen build (Hubi 2026-12-26)
  const kinds = TYPES[S.cls].kinds, dirs = kinds || TYPES[S.cls].directions, chosen = prof ? "p:" + prof : S.choice;
  if (prof) unfolded.add("mine"); else if (dirs.includes(chosen)) unfolded.add("other");
  // "Általános" is the default: it works out the direction from the mods; the fixed directions and the own builds fold away (Hubi 2026-12-26)
  const label = (v) => (v === "auto" ? T("Általános", "General") : DIR[v]);
  const entry = (v, t, small) => `<button class="entry${chosen === v ? " on4" : ""}" data-v="${esc(v)}">${esc(t)}${small ? ` <span class="dim">${esc(small)}</span>` : ""}</button>`;
  const fold = (key, title, body) => `<button class="entry fold" data-fold="${key}" aria-expanded="${unfolded.has(key)}">${unfolded.has(key) ? "▾" : "▸"} ${title}</button><div class="sublist" data-list="${key}"${unfolded.has(key) ? "" : " hidden"}>${body}</div>`;
  const trash = `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v4.5M9.4 6.5v4.5"/></svg>`;
  const menu = entry("auto", label("auto"), autoName ? DIR[autoName] : "")
    + (dirs.length ? fold("other", T("Egyéb", "Other"), dirs.map((v) => entry(v, label(v))).join("")) : "")
    + fold("mine", T("Saját profilok", "My profiles"), profiles.map((p) => `<div class="mybuild">${entry("p:" + p.id, p.name)}<button class="del" data-del="${esc(p.id)}" title="${T("Törlés", "Delete")}" aria-label="${T("Törlés", "Delete")}">${trash}</button></div>`).join("") + `<button class="entry" data-v="+">${T("+ Új profil", "+ New profile")}</button>`);
  const shown = prof ? profileById(prof).name : label(chosen);
  const dpsNow = n.dpsInfo ? Math.round(n.dpsInfo.p + n.dpsInfo.e) : 0;
  // the total and both sides apart, the side the weapon is good for stands out (Hubi 2026-12-25)
  const di = n.dpsInfo, side = (k, name, v) => (v >= 1 ? ` · ${name}: <b${di.mixed || di.side === k ? ' style="color:var(--cc4c4cc)"' : ' class="dim"'}>${Math.round(v)}</b>` : "");
  const dpsLine = di ? `<span class="tipped"${tip(T("PDPS: Physical DPS, EDPS: Elemental DPS.\n20% quality-vel, rúnák nélkül számolva.", "PDPS: Physical DPS, EDPS: Elemental DPS.\nWith 20% quality, without runes."))}>DPS: <b>${dpsNow}</b>${side("p", "PDPS", di.p)}${side("e", "EDPS", di.e)}</span><br>` : "";
  $("head").innerHTML = `<div class="score" style="color:${S.specials.length ? "var(--cc4c4cc)" : col(n.score)}">${S.mods.length ? hu(n.score) : "?"}<small>/ 10</small>${S.specials.length ? '<span class="star">★</span>' : ""}</div><div class="txt"><b>${esc(S.it.name || "")}</b><br>${dpsLine}<span class="dim">${BASES.of[S.it.base] ? `<span class="tipped" data-base="${esc(S.it.base)}" tabindex="0">${esc(S.it.base)}</span>` : esc(S.it.base)} · ilvl ${S.it.ilvl}${TYPES[S.cls].tablet && S.it.uses !== null ? ` · ${S.it.rarity === "Magic" ? "magic · " : ""}<b style="color:${S.it.uses < 10 ? "var(--cd9675a)" : "var(--c6cc46c)"}">${S.it.uses < 10 ? "⚠ " : ""}${S.it.uses} uses</b>` : ""}${upgrades()}${S.extra ? " · exceptional" : ""}${S.source ? (L.en ? ` · <span class="star">◆ special base: ${esc(tx(S.source))}</span>` : ` · <span class="star">◆ különleges base: ${esc(tx(S.source))}</span>`) : S.retired ? (L.en ? " · <span class=\"star\">◆ old base, no longer drops</span>" : ' · <span class="star">◆ régi base, már nem esik</span>') : ""}${A.lockedBy(S) ? " · " + A.lockedBy(S) : ""}${changed(S.cls) ? (L.en ? ` · <span class="tipped"${tip((L.en ? "You changed the strength of some mods for this type. In Settings they are marked, and you can set them back there." : "Ennél a típusnál átállítottad néhány mod erősségét. A Beállításokban lilával látod, melyikekét, és ott vissza is állíthatod."))}>with your settings</span>` : ` · <span class="tipped"${tip((L.en ? "You changed the strength of some mods for this type. In Settings they are marked, and you can set them back there." : "Ennél a típusnál átállítottad néhány mod erősségét. A Beállításokban lilával látod, melyikekét, és ott vissza is állíthatod."))}>saját beállításokkal</span>`) : ""}${S.specials.length ? (L.en ? `<br><span class="star">scored without ${many(S.specials.length, "special mod")}</span>` : `<br><span class="star">${S.specials.length} különleges mod nélkül számolva</span>`) : ""}</span></div><span class="dim"><span class="tipped"${tip(T("Melyik profillal pontozzak? Az Általános a modokból maga ismeri fel az irányt. A saját profiljaidban a te szintjeid számítanak; újat a „Saját profilok” alatt csinálhatsz. Minden új item Általánossal indul.", "Which profile to score with? General works out the direction from the mods. Your own profiles use your own levels; make one under “My profiles”. Every new item starts on General."))}>${T("Profil", "Profile")}</span> <span class="pickwrap"><button id="dir" aria-haspopup="true">${esc(shown)} ▾</button><div id="dirmenu" class="menu" hidden>${menu}</div></span></span>${notes()}`;
  const box = (title, body) => `<section><h3>${title}</h3>${body}</section>`;
  let score = "";
  for (const [i, t] of clash.lines.entries()) score += `<div class="scored"><span>${esc(t)}</span>${i ? "" : clash.sides.map((d) => `<button class="go" data-d="${d}">${T(`Váltás: ${DIR[d]}`, `Switch to ${DIR[d]}`)}</button>`).join("")}</div>`;
  score += modBox(n, clash);
  // below the limit nothing is suggested, unless the user wants to craft this one item anyway
  const anyway = (L.en ? `<div class="sub">If it would still be good for your build:</div><button id="anyway">Show craft ideas</button>` : `<div class="sub">Ha a te buildedhez mégis jó lenne:</div><button id="anyway">Mutass craft ötleteket</button>`);
  let right = "", h = "", first = box((L.en ? `Score${info(TYPES[S.cls].tablet ? TABLET_HINT() : LEGEND())}` : `Pontozás${info(TYPES[S.cls].tablet ? TABLET_HINT() : LEGEND())}`), score);
  const rv = A.reveal(S);
  if (TYPES[S.cls].tablet) {} // no craft advice on tablets, so no box for it either (Hubi)
  else if (rv) h += box((L.en ? "What can the reveal give?" : "Mit adhat a felfedés?"), revealBox(n, rv));
  else if (A.lockedBy(S)) h += box((L.en ? "Craft" : "Craft"), (L.en ? `<div class="stop">${A.lockedBy(S)} item, so it can no longer be crafted.</div>` : `<div class="stop">${A.lockedBy(S)} item, ezért már nem craftolható.</div>`));
  else if (TYPES[S.cls].jewel) h += box("Liquid craft", jewelBox(n));
  else if (S.specials.length && (S.unsure || (n.potential < CRAFT_FROM && !S.anyway && !n.promise))) h += box((L.en ? "Special mods" : "Különleges modok"), specialHtml(n) + (S.unsure ? "" : anyway));
  else if (n.potential < CRAFT_FROM && !S.anyway && !n.promise) h += box("Craft", (L.en ? `<div>Below ${CRAFT_FROM} points crafting is usually not worth it.</div>${anyway}` : `<div>${CRAFT_FROM} pont alatt általában nem éri meg craftolni.</div>${anyway}`));
  else if (G.pending) h += box((L.en ? "What to add?" : "Mit tegyek rá?"), `<div class="dim calc">${T("Craft ötletek számolása…", "Working out craft ideas…")}</div>`);
  else {
    h += box((L.en ? "What to add?" : "Mit tegyek rá?"), `${promiseNote(n)}${unknownIds(n).some((id) => id[0] !== "i") ? `<div class="sub">${T("Előbb állítsd be a nem ismert modot. Amíg nem teszed, az ötletek 0 pontosnak veszik, és le is cserélhetik.", "Rate the unknown mod first. Until then the ideas count it as 0 points and may replace it.")}</div>` : ""}${S.specials.length ? specialHtml(n) : ""}${goalBox(n)}`);
    const goal = goalNow(), st = goal && A.steps(S, goal);
    if (st) right = box((L.en ? `Craft steps: ${goalName(goal)}${info((L.en ? "One card is one attempt.\nPoint at a card and the Score list shows in red which mod it may remove. Solid frame: the one that should go. Dashed frame: this may go too.\nIf the mod goes into a free slot, that slot is marked in green." : "Egy kártya egy próbálkozás.\nHa egy kártyára viszed az egeret, a Pontozás listában pirossal látod, melyik modot veheti le. Folytonos keret: ennek kellene lemennie. Szaggatott keret: ez is lemehet.\nHa a mod szabad helyre megy, azt a helyet zölddel jelöli."))}` : `Craft lépések: ${goalName(goal)}${info((L.en ? "One card is one attempt.\nPoint at a card and the Score list shows in red which mod it may remove. Solid frame: the one that should go. Dashed frame: this may go too.\nIf the mod goes into a free slot, that slot is marked in green." : "Egy kártya egy próbálkozás.\nHa egy kártyára viszed az egeret, a Pontozás listában pirossal látod, melyik modot veheti le. Folytonos keret: ennek kellene lemennie. Szaggatott keret: ez is lemehet.\nHa a mod szabad helyre megy, azt a helyet zölddel jelöli."))}`), st.need ? needHtml(st.need) : `${runeNote(st, goal)}${groupsHtml(st, n, goal)}${S.desecrated && !st.list?.some((x) => x.name.includes("Desecrate")) ? (L.en ? `<div class="sub">Desecrate is not possible now: the item already has a desecrated mod and only one is allowed.</div>` : `<div class="sub">Desecrate most nem lehetséges: az itemen már van desecrated mod, és csak egy lehet rajta.</div>`) : ""}${st.hidden ? `<div class="note">${S.showDear ? (L.en ? "Expensive steps are shown too." : "A drága lépések is látszanak.") : (L.en ? `There are pricier steps too (above ${WARN} div), but below ${hu(DEAR_FROM)} points they rarely pay off.` : `Van drágább lépés is (${hu(WARN).replace(",0", "")} div fölött), de azt ${hu(DEAR_FROM)} pont alatt ritkán éri meg.`)} <a href="#" id="dear">${S.showDear ? (L.en ? "Hide" : "Elrejtés") : (L.en ? "Show" : "Mutasd")}</a></div>` : ""}`);
  }
  const parts = [first, h, right].filter(Boolean);
  out.innerHTML = parts.map((x) => `<div class="col">${x}</div>`).join("");
  if (n.tablet) ruleClicks("tablet", n.tablet.combo?.combo, fromTablet);
  $("panel").dataset.cols = parts.length; place();
  out.querySelectorAll(".col").forEach((c, i) => { c.scrollTop = cols[i] || 0; });
  $("anyway")?.addEventListener("click", () => { S.anyway = true; rescore(); });
  $("withele")?.addEventListener("change", (e) => { tradeOpts.elemental = e.target.checked; write(WITHELE, { on: tradeOpts.elemental }); render(); });
  $("samebase")?.addEventListener("change", (e) => { sameBase = e.target.checked; write(SAMEBASE, { on: sameBase }); render(); });
  $("asif")?.addEventListener("click", () => { S.asIf = goalNow().aug.rune; render(); });
  $("ratebm")?.addEventListener("click", () => { part = "special"; openSettings(S.cls); });
  $("dear")?.addEventListener("click", (e) => { e.preventDefault(); S.showDear = !S.showDear; rescore(true); });
  for (const b of $("head").querySelectorAll("[data-fold]")) b.addEventListener("click", () => { const k = b.dataset.fold, open = !unfolded.has(k); unfolded[open ? "add" : "delete"](k); const l = $("head").querySelector(`[data-list="${k}"]`); l.hidden = !open; b.setAttribute("aria-expanded", open); b.firstChild.textContent = (open ? "▾ " : "▸ ") + b.textContent.slice(2); });
  $("dir")?.addEventListener("click", () => { hideTip(); $("dirmenu").hidden = !$("dirmenu").hidden; });
  for (const b of $("head").querySelectorAll("#dirmenu [data-v]")) b.addEventListener("click", () => { $("dirmenu").hidden = true; const v = b.dataset.v; if (v !== "+") return pickBuild(v); newProfile((p) => pickBuild("p:" + p.id)); });
  for (const b of $("head").querySelectorAll("#dirmenu [data-del]")) b.addEventListener("click", () => { $("dirmenu").hidden = true; deleteBuild(profileById(b.dataset.del)); });
  for (const b of out.querySelectorAll(".go")) b.addEventListener("click", () => { S.choice = b.dataset.d; rescore(); });
  for (const b of out.querySelectorAll(".goal")) b.addEventListener("click", () => { const i = b.dataset.i === "other" ? "other" : +b.dataset.i; openGoal = openGoal === i ? null : i; openGroup = null; render(); });
  $("instead")?.addEventListener("change", (e) => { instead = e.target.value; openGroup = null; render(); });
  $("other")?.addEventListener("change", (e) => { other = e.target.value; instead = ""; openGoal = other ? "other" : null; openGroup = null; render(); });
  for (const b of out.querySelectorAll(".group:not(.none)")) b.addEventListener("click", () => { openGroup = b.classList.contains("on") ? "" : b.dataset.g; render(); });
  for (const m of out.querySelectorAll(".mod.click")) m.addEventListener("click", () => { sel = sel === m.dataset.id ? null : m.dataset.id; onlyHere = false; target = "profile"; render(); });
  for (const a of out.querySelectorAll(".unrate")) a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); for (const k of rowById[a.dataset.id].keys) { dropLevel(listOf(S.cls, k), k); delete S.local[k]; } storeItem(); save(S.cls); });
  for (const a of out.querySelectorAll(".free")) a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); const r = rowById[a.dataset.id]; setHere(r.keys.map((k) => "free:" + k), r.freed ? null : true); });
  for (const a of out.querySelectorAll(".undo")) a.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); setHere(rowById[a.dataset.id].keys, null); });
  $("see")?.addEventListener("click", () => pickBuild(better.prof ? "p:" + better.prof : better.dir));
  for (const c of out.querySelectorAll(".to")) c.addEventListener("change", () => {
    sel = c.closest("[data-for]").dataset.for; const was = onlyHere || rowById[sel].here; target = c.value; onlyHere = c.value === "item";
    if (!onlyHere && rowById[sel].here) setHere(rowById[sel].keys, null); else render();
  });
  for (const c of out.querySelectorAll(".only")) c.addEventListener("change", () => { sel = c.closest("[data-for]").dataset.for; onlyHere = c.checked; if (!onlyHere && rowById[sel].here) setHere(rowById[sel].keys, null); });
  for (const b of out.querySelectorAll(".set")) b.addEventListener("click", () => {
    const box = b.closest("[data-for]");
    sel = box.dataset.for;
    const keys = rowById[sel].keys, k = +b.dataset.k, again = /\bon[x\d]/.test(b.className);
    // a second click on the chosen level takes it off (Hubi 2026-12-25 14:59)
    const to = box.querySelector(".to:checked")?.value || (box.querySelector(".only")?.checked ? "item" : "general");
    if (to === "item") { onlyHere = true; return setHere(keys, again && rowById[sel].here ? null : k); }
    if (to === "profile") {
      const p = profileById(prof);
      for (const key of keys) { const l = listOf(S.cls, key); if (again || k < 0) dropProfile(p, l, key); else setProfile(p, l, key, k, isSplit(S.cls, key, view[S.cls]) ? S.attrs : null); delete S.local[key]; }
      saveProfiles(); storeItem(); return rescore();
    }
    const lists = new Set();
    if (again || k < 0) { for (const key of keys) { const l = listOf(S.cls, key); if (isTouched(l, key) || S.local[key] !== undefined) { dropLevel(l, key); delete S.local[key]; lists.add(l); } } storeItem(); lists.forEach(save); return; }
    for (const key of keys) { const l = listOf(S.cls, key); setLevel(l, key, k, isSplit(S.cls, key) ? S.attrs : null); lists.add(l); delete S.local[key]; }
    storeItem(); lists.forEach(save);
  });
}

function storeItem() {
  delete items[hash];
  if (Object.keys(S.local).length) items[hash] = S.local;
  Object.keys(items).slice(0, -100).forEach((k) => delete items[k]);
  write(ITEMKEY, items);
}
function setHere(keys, level) {
  for (const k of keys) level === null ? delete S.local[k] : (S.local[k] = level);
  storeItem(); rescore();
}
// only ideas that some step can reach are shown: a goal nothing can aim at is no help
function plan() {
  if (TYPES[S.cls].jewel || TYPES[S.cls].tablet) return { ...A.goals(S), others: [], unreachable: false, order: null };
  // the costly part: each goal's steps are worked out once, orderOf uses them again
  const done = new Map(), stepsOf = (c) => done.get(c) || done.set(c, A.steps(S, c)).get(c);
  const g = A.goals(S), list = g.list.filter((c) => { const st = stepsOf(c); return st.list.length || st.hidden; });
  const others = A.others(S, list.map((c) => c.type));
  return { ...g, list, others, unreachable: g.list.length > 0 && !list.length, order: orderOf(g.now, list, others, stepsOf) };
}
// The score is shown first: the craft ideas of a new item take much longer, so they are worked out once the score is on the screen
// (the window stayed black until then).
const planLater = () => ({ ...A.goals(S), list: [], others: [], unreachable: false, order: null, pending: true });
function afterPaint(fn) {
  let done = false;
  const run = () => { if (!done) { done = true; fn(); } };
  // after the window has its new size and the browser has drawn it; the timer is for a window that draws no frames
  const frame = () => requestAnimationFrame(() => setTimeout(run, 0));
  Promise.resolve(sized).then(frame, frame); setTimeout(run, 300);
}
// The next step for an item with free slots. Only this one step is shown (Hubi 2026-12-26 13:11): what comes after it depends on luck,
// and the program works it out again on the real item when the hotkey is pressed next.
// Two or more free slots: the whole way is still planned inside, one mod at a time, to choose the first step.
// - A side omen is only needed while both sides still have room: the last side is filled without one, so the plan counts the price of all steps together.
// - Desecrate works once per item. A step must help at least as often as it hurts.
// - From the ways that cost about the same (at most NEAR times or CHEAP div more than the cheapest) the one with the better odds is taken, then the cheaper one, then the one that starts cheaper.
// - Under EARLY_UNDER points a much cheaper Exalted goes before the desecrate, even if it hurts more often than it helps (Hubi 2026-12-26):
//   much cheaper = at most EARLY_PRICE of the desecrate, and better in at least EARLY_ODDS %.
// One free slot: the tool with the best odds; under EARLY_NEED points no desecrate when an Exalted is much cheaper (a Collarbone only when the item is worth it).
// An open slot is worth something only because a good mod can go there, so the program never says to keep it empty.
const EARLY_UNDER = 7, EARLY_ODDS = 25, EARLY_NEED = 6;
const NEAR = 1.5, CHEAP = 0.1, SIDE_OMEN = / \+ Omen of (Sinistral|Dextral) (Exaltation|Necromancy)/;
const isBone = (s) => s.name.includes("Desecrate"), bareName = (s) => s.name.replace(SIDE_OMEN, "");
function orderOf(now, list, others, stepsOf) {
  const room = { ...now.open };
  if (room.p + room.s < 1 || !(list.length || S.anyway)) return null;
  const adds = (l, o, gen) => [...l.filter((c) => c.gen === gen && !c.drop && !c.drops?.length && !c.swap && !c.vial).map((c) => ({ c, v: Math.max(...c.rows.map((r) => r.score)) })),
    ...o.filter((c) => c.gen === gen && !c.drops.length && !c.vial && !c.other && !c.aug && !c.swap).map((c) => ({ c, v: c.score }))].sort((a, b) => b.v - a.v).map((x) => x.c).filter((c, i, l) => !l.some((o) => o.types?.includes(c.type)));
  // the tools that put one random mod on a side of this item and take nothing off
  const toolsOf = (goal) => stepsOf(goal).found.filter((s) => s.sure && !s.two && !s.takes && /^(ex|des)/.test(s.family) && !/Abyssal Echoes/.test(s.name));
  // A missing must-have mod goes first, with Exalted (Hubi 2026-12-24 22:32): cheap, and the desecrate is kept for after a hit.
  // It may hurt more often than it helps. When Exalted cannot give the mod, the general planning below stays.
  for (const must of now.missing.list) {
    if (must.has || !room[must.gen]) continue;
    const is = (t) => must.types.includes(t) || must.match?.test(t);
    const goal = adds(list, others, must.gen).find((c) => (c.types || [c.type]).some(is));
    if (!goal) continue;
    const both = room.p > 0 && room.s > 0, st = A.steps(S, goal);
    const usable = (s) => /^ex/.test(s.family) && !s.two && !s.takes && SIDE_OMEN.test(s.name) === both && (s.pHit > 0 || !s.goalKnown) && (s.cost === null || s.cost <= WARN);
    const step = [st.list, st.found || []].map((l) => l.filter(usable).sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity))[0]).find(Boolean);
    // under 10% it is too long a shot to start with (Hubi 2026-12-25): the general planning below decides then
    if (!step || (step.sure && step.goalKnown && step.pHit < 0.1)) continue;
    const first = { gen: must.gen, step, both, slot: must.gen + 0, aims: [plainName(goal)] };
    // one mod can fill the need (Movement Speed), or a whole group (any + Spell Skills, any defence mod)
    const group = !!must.match || must.types.length > 1, label = group ? tx(must.name) : plainName(goal);
    // without a known chance all of the group are named; with one, only the mod the chance belongs to
    if (group && !(step.sure && step.goalKnown)) first.aims = adds(list, others, must.gen).filter((c) => (c.types || [c.type]).some(is)).slice(0, 3).map(plainName);
    return { ...first, must: label };
  }
  // named as good to get: only what lifts the score (from `from` points on), the best three
  const top = (c) => c.score ?? Math.max(...c.rows.map((r) => r.score)), named = (l, from) => { const up = l.filter((c) => top(c) > now.score && Math.round(top(c) * 10) / 10 >= from); return (up.length ? up : l.slice(0, 1)).slice(0, 3).map(plainName); };
  if (room.p + room.s === 1) {
    const gen = room.p ? "p" : "s", good = adds(list, others, gen);
    const all = good.length ? toolsOf(good[0]).filter((s) => !SIDE_OMEN.test(s.name) && !/Perfect|Catalys|Ancient/.test(s.name) && s.cost !== null && s.cost <= WARN) : [];
    // the price of the Exalted that would be advised, not of the cheapest one
    const ex = all.filter((s) => !isBone(s)).sort((a, b) => b.pc[0] - a.pc[0] || a.cost - b.cost)[0]?.cost ?? Infinity;
    const step = all.filter((s) => !isBone(s) || (!S.desecrated && (now.score >= EARLY_NEED || ex > s.cost * EARLY_PRICE))).sort((a, b) => Math.round((b.pc[0] - b.pc[2] - a.pc[0] + a.pc[2]) / 3) || a.cost - b.cost)[0];
    return step ? { gen, step, slot: gen + 0, aims: named(good, 0), last: true } : null;
  }
  const tools = {}, early = [];
  for (const g of ["p", "s"]) {
    tools[g] = [];
    if (!room[g]) continue;
    const goal = adds(list, others, g)[0], all = goal ? toolsOf(goal) : [];
    if (!all.length) return null;
    for (const s of all) {
      const bare = A.costOf(bareName(s).split(" + "));
      if (s.cost === null || bare === null || s.cost > WARN) continue;
      const t = { s, omen: s.cost, bare, bone: isBone(s), good: s.pc[0] - s.pc[2] };
      if (s.pc[0] >= s.pc[2]) tools[g].push(t);
      if (!t.bone && s.family.startsWith("ex") && !/Perfect|Catalys/.test(s.name) && s.pc[0] >= EARLY_ODDS) early.push({ g, t });
    }
  }
  const plans = [];
  const walk = (left, path, bone, cost, good) => {
    if (path.length) plans.push({ path, cost, good, full: path.length });
    for (const g of ["p", "s"]) if (left[g]) for (const t of tools[g]) if (!t.bone || !bone) {
      // one grade of Exalted for the whole way is enough to compare
      const ex = path.find((x) => !x.t.bone && x.g === g);
      if (!t.bone && ex && ex.t !== t) continue;
      walk({ ...left, [g]: left[g] - 1 }, [...path, { g, t }], bone || t.bone, cost + (left.p && left.s ? t.omen : t.bare), good + t.good);
    }
  };
  walk(room, [], S.desecrated, 0, 0);
  if (!plans.length) return null;
  const most = Math.max(...plans.map((x) => x.full)), full = plans.filter((x) => x.full === most), low = Math.min(...full.map((x) => x.cost));
  const first = (x) => (room.p && room.s ? x.path[0].t.omen : x.path[0].t.bare);
  const best = full.filter((x) => x.cost <= Math.max(low * NEAR, low + CHEAP) + 1e-9).sort((a, b) => Math.round((b.good - a.good) / 3) || a.cost - b.cost || first(a) - first(b))[0];
  let way = best.path, firstEx = false;
  if (now.score < EARLY_UNDER && way[0].t.bone) {
    const price = (t) => (room.p && room.s ? t.omen : t.bare), bone = way[0];
    // the better odds first, then the cheaper one; the desecrate keeps its side while a slot is left there
    for (const ex of early.filter((x) => price(x.t) <= price(bone.t) * EARLY_PRICE).sort((a, b) => b.t.good - a.t.good || price(a.t) - price(b.t))) {
      const left = { ...room, [ex.g]: room[ex.g] - 1 };
      const next = left[bone.g] ? bone : ["p", "s"].flatMap((g) => (left[g] ? tools[g].filter((t) => t.bone).map((t) => ({ g, t })) : [])).sort((a, b) => b.t.good - a.t.good)[0];
      if (next) { way = [ex, next]; firstEx = true; break; }
    }
  }
  const { g, t } = way[0], good = adds(list, others, g), both = room.p > 0 && room.s > 0;
  const step = good.length && toolsOf(good[0]).find((s) => bareName(s) === bareName(t.s) && SIDE_OMEN.test(s.name) === both);
  if (!step || step.cost === null) return null;
  const need = Math.max(CRAFT_FROM, now.score);
  return { gen: g, step, slot: g + 0, aims: named(good, firstEx ? EARLY_NEED : 0), need, reach: step.dist.reduce((a, [p, sc]) => a + (Math.round(sc * 10) / 10 >= need ? p : 0), 0) };
}
// why ideas are shown below the limit, with this item's own facts
function promiseNote(n) {
  const p = n.promise;
  if (!p) return "";
  const names = p.good.map((x) => esc(nameOf(x.key) ?? nameOf(x.type) ?? x.text)).join(", "), points = Math.max(6, Math.floor(p.reach));
  const slots = ["p", "s"].filter((g) => p.open[g]).map((g) => (L.en ? `${p.open[g]} free ${GEN[g].toLowerCase()} slot${p.open[g] > 1 ? "s" : ""}` : `${p.open[g]} szabad ${GEN[g].toLowerCase()}`)).join(L.en ? " and " : " és ");
  return `<div class="gate why"><b class="same">${L.en ? `Only ${hu(n.score)} points now, but it may be worth crafting` : `Most csak ${hu(n.score)} pont, de érdemes lehet craftolni`}</b><div>${L.en ? `It has ${p.good.length} good mods (${names}) and ${slots}. With good mods it could reach about ${points} points.` : `${p.good.length} jó mod van rajta (${names}), és ${slots}. Jó modokkal kb. ${points} pont is lehet belőle.`}</div></div>`;
}
function orderHtml() {
  if (!G.order) return "";
  const { gen, step, slot, aims, must, last, need, reach } = G.order, en = L.en, title = en ? "Next step" : "Következő lépés";
  if (reach < 0.01 && need > G.now.score) return `<h4>${title}</h4><div class="order"><div class="gate">${en ? `One step will not take this item to ${hu(need)} points, so better not spend on it.` : `Egy lépéssel ez az item nem jut el ${hu(need)} pontig, ezért inkább ne költs rá.`}</div></div>`;
  // the numbers stay in the bubble: the box itself only says what to use and what to hope for
  const odds = must ? (step.sure && step.goalKnown ? (en ? `Chance of ${must}: ${pct(step.pHit)}.` : `A ${must} esélye: ${pct(step.pHit)}.`) : "")
    : en ? `Chance that the item gets better: ${step.pc[0]}%.` : `${step.pc[0]}% eséllyel lesz jobb az item.`;
  const why = (odds ? odds + "\n\n" : "") + (must ? (en ? `Without ${must} the other mods are worth little, so it comes first.` : `${must} nélkül a többi mod keveset ér, ezért ez jön elsőnek.`)
    : isBone(step) ? (en ? "Desecrate works only once per item." : "Desecrate egy itemen csak egyszer használható.")
    : en ? "An Exalted is cheap, so little money is lost if it misses." : "Az Exalted olcsó, így kevés pénz vész el, ha nem jön be.");
  return `<h4>${title}${info(why)}</h4><div class="order"><div class="turn" style="grid-template-columns:minmax(0,1fr)" data-fill="${slot}!"><div><div><b>${GEN[gen]}</b> · ${priceOf(step)}</div>${materials(step.name)}<div>${en ? "Goal" : "Cél"}: <b>${must ? esc(must) : aims.map(esc).join(", ")}</b></div></div></div>${last ? "" : `<div class="gate">${en ? "Then score it again, and I will show the next step." : "Utána pontozd újra, és mutatom a következő lépést."}</div>`}</div>`;
}
// Another profile or build that scores the item much higher: at least MUCH points more and at least WORTH.
const MUCH = 1.5, WORTH = 6;
const unfolded = new Set(); // open parts of the Build menu
let better = null, autoName = null; // autoName: what "Auto" means on this item, whatever is chosen
function compare() {
  better = null; autoName = null;
  if (!S || S.error || !S.mods.length) return;
  apply(profileById(prof));
  const now = A.scoreOf(S), choice = S.choice, found = [], kinds = TYPES[S.cls].kinds;
  apply(null); S.choice = "auto"; A.scoreOf(S); autoName = kinds ? S.autoKind : A.themeOf(S);
  const builtIn = ["auto", ...(kinds || A.choicesOf(S))];
  for (const v of builtIn) if (prof || v !== choice) { S.choice = v; found.push({ dir: v, score: A.scoreOf(S) }); }
  S.choice = "own";
  for (const p of profiles) if (p.id !== prof) { apply(p); found.push({ prof: p.id, score: A.scoreOf(S) }); }
  S.choice = choice; apply(profileById(prof)); A.scoreOf(S);
  const best = found.sort((a, b) => b.score - a.score)[0];
  if (best && best.score >= WORTH && best.score - now >= MUCH - 1e-9) better = best;
}
function rescore(keep) {
  if (S?.map) return render();
  apply(profileById(prof));
  if (S && !S.error) {
    compare();
    const left = S.specials.length;
    const type = keep ? goalNow()?.type : null;
    openGoal = openGroup = null; G = plan();
    if (S.specials.length !== left) sel = null; // the rows moved
    const i = G.list.findIndex((c) => c.type === type);
    if (i >= 0) openGoal = i; else if (G.others.some((c) => c.type === type)) { openGoal = "other"; other = type; }
  }
  render();
}
// the name of a mod that is in none of the lists (Essence, Alloy, desecrated)
const typeName = (k) => { const m = Object.values(DATA.slim.mods).find((o) => o.t === k); return m ? bare(m.tx.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\n/g, " / ")) : k; };
const TYPE_IDS = new Set(Object.values(DATA.slim.mods).map((m) => m.t));
// the mods only an Essence, an Alloy or a desecrate gives on a type, without those that already stand among its normal mods: { kind: [[key, name, from what]] }
const EXTRA = {};
function extraOf(cls) {
  if (EXTRA[cls]) return EXTRA[cls];
  const known = new Set([...NAMES[cls].map(([k]) => k), ...(DATA.defenceOf[cls] || [])]), out = { essence: [], alloy: [], desecrated: [] }, seen = new Map();
  const bases = Object.values(DATA.slim.bases).filter((b) => b.c === cls), rolls = (m) => bases.some((b) => (m.sw.find(([tag]) => b.t.includes(tag)) || [])[1] > 0);
  // named by the whole text of its best tier, as the Genesis Tree mods are: "% increased maximum Mana" must not look like flat Mana
  const add = (kind, m, from) => {
    const key = m.k || m.t; if (known.has(key)) return;
    let r = seen.get(key); if (!r) { r = [key, "", from]; r.lv = -1; seen.set(key, r); out[kind].push(r); }
    if (from && !r[2].includes(from)) r[2] += (r[2] ? ", " : "") + from;
    if (m.lv > r.lv) { r.lv = m.lv; r[1] = m.tx.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\n/g, " / "); }
  };
  for (const e of DATA.targeted) if (out[e.kind] && e.cls.includes(cls) && DATA.slim.mods[e.id]) add(e.kind, DATA.slim.mods[e.id], e.name);
  for (const [id, m] of Object.entries(DATA.slim.mods)) if (m.d === "desecrated" && !/^GenesisTree/.test(id) && rolls(m)) add("desecrated", m, "");
  for (const l of Object.values(out)) l.sort((a, b) => bare(a[1]).localeCompare(bare(b[1])));
  return EXTRA[cls] = out;
}
const EXTRA_NAMES = { essence: () => T("Essence modok", "Essence mods"), alloy: () => T("Alloy modok", "Alloy mods"), desecrated: () => T("Desecrated modok", "Desecrated mods") };
const finding = () => $("find").value.trim().toLowerCase();
const MAX_FOUND = 200;
// one search over every type; the type that stands open comes first, the shared defence mods once
function drawSearch(find) {
  const list = $("list"), words = find.split(/\s+/); list.textContent = ""; list.classList.remove("rules");
  $("settype").textContent = T("Keresés az összes itemtípusban", "Search in every item type"); $("parttabs").textContent = ""; $("reset").hidden = true;
  let n = 0; const seen = new Set();
  for (const c of [tab, ...Object.keys(TYPES).filter((c) => c !== tab)].filter((c) => !TYPES[c].tablet && !TYPES[c].map)) {
    if (n >= MAX_FOUND) break;
    const box = document.createDocumentFragment(), h = document.createElement("h4"); h.textContent = TYPES[c].label;
    const k = drawRows(c, words, box, MAX_FOUND - n, seen); if (k) { n += k; list.append(h, box); }
  }
  $("on").textContent = !n ? T("Nincs találat. A modot angolul írd, ahogy a játékban van.", "Nothing found.") : n >= MAX_FOUND ? T(`Túl sok találat, az első ${MAX_FOUND} látszik. Írj be több szót, például: ring life.`, `Too many results, the first ${MAX_FOUND} are shown. Add another word, for example: ring life.`) : T(`${n} találat. Itt is átállíthatod a szinteket.`, many(n, "result") + ". You can change the levels here too.");
}
function drawSettings() {
  const list = $("list"), find = finding();
  if (find) { drawEditing(); return drawSearch(find); }
  list.textContent = ""; $("reset").hidden = false;
  drawEditing();
  const kind = TYPES[tab].tablet ? "tablet" : TYPES[tab].map ? "map" : null;
  list.classList.toggle("rules", !!kind);
  if (kind) {
    $("settype").textContent = T(`${TYPES[tab].label} beállítása`, `${TYPES[tab].label} settings`); $("on").textContent = ""; $("parttabs").textContent = ""; $("reset").hidden = true;
    return list.append(rulesPage(kind));
  }
  $("settype").textContent = (L.en ? `${TYPES[tab].label} settings` : `${TYPES[tab].label} beállítása`);
  $("on").textContent = L.en ? "At T1 a Very strong mod is worth 10, Strong 7, Medium 4, Weak 1 point; less at lower tiers. What you change gets a purple background and is remembered." : `T1-en egy Nagyon erős mod 10, egy Erős 7, egy Közepes 4, egy Gyenge 1 pontot ér, alacsonyabb tieren kevesebbet. Amit átállítasz, lila hátteret kap, és megjegyzem.`;
  if (TYPES[tab].armour && NAMES[tab].some(([k]) => kindsOf(tab, k).length > 1)) $("on").textContent += " " + T("A „base-enként” gombbal egy mod mást érhet Armour, Evasion és Energy Shield base-en. Ha egy base-en több védelem is van, az erősebb szint számít.", "With “by base” a mod can be worth something else on Armour, Evasion and Energy Shield bases. On a base with more than one defence the stronger level counts.");
  const p = profileById(editing);
  $("reset").textContent = p ? T(`${TYPES[tab].label}: törlés ebből a profilból`, `${TYPES[tab].label}: remove from this profile`) : (L.en ? `${TYPES[tab].label}: back to the maker's levels${TYPES[tab].armour ? " (shared defence mods too)" : ""}` : `${TYPES[tab].label}: vissza az alapbeállításra${TYPES[tab].armour ? " (a közös védelmi modok is)" : ""}`);
  drawRows(tab, null, list);
  if (TYPES[tab].jewel && part === "mod") list.prepend(tab === "Diamond" ? Object.assign(document.createElement("div"), { className: "sub", textContent: T("Diamondra a Sapphire, Ruby és Emerald setjei érvényesek; a pontjukat ott tudod átírni.", "A Diamond takes the sets of Sapphire, Ruby and Emerald; change their scores there.") }) : setEditor(tab));
}
function setEditor(base) {
  const box = document.createElement("div");
  const name = (alts) => alts.map((k) => esc(NAME[base][k] || k)).join(T(" vagy ", " or "));
  box.innerHTML = testNote() + `<h4>${T("Setek pontja (ezek döntik el a jewel pontszámát)", "Set scores (they decide a jewel's score)")}</h4>` + SETS.filter((s) => s.base === base).map((s) => `<div class="edit" style="display:flex;gap:8px;align-items:center;justify-content:space-between"><span><b>${esc(s.name)}</b><br><span class="dim">${s.two ? T("2 ezekből: ", "2 of: ") + s.two.map(name).join(", ") + " + " : ""}${s.need.map(name).join(" + ")}${Object.entries(s.extra || {}).map(([k, v]) => `<br>+ ${name([k])}: +${hu(v)}`).join("")}</span></span><span style="white-space:nowrap;text-align:right">${(s.pair ? [false, true] : [false]).map((hi) => `<div>${s.pair ? `<span class="dim">${hi ? "max roll" : "min roll"}</span> ` : ""}<button data-s="${s.id}" data-hi="${hi ? 1 : ""}" data-d="-0.5">−</button><b${scoreOfSet(s, hi) !== (hi ? s.max : s.score) ? ' class="on4"' : ""}>${hu(scoreOfSet(s, hi))}</b> <button data-s="${s.id}" data-hi="${hi ? 1 : ""}" data-d="0.5">+</button></div>`).join("")}</span></div>`).join("") + `<button id="setreset">${T("Setek: vissza az alapra", "Sets: back to default")}</button> <button id="setcopy">${T("Változások másolása", "Copy changes")}</button>`;
  const again = () => { rescore(); drawSettings(); };
  for (const b of box.querySelectorAll("[data-s]")) b.addEventListener("click", () => { const s = SETS.find((x) => x.id === b.dataset.s); const hi = !!b.dataset.hi; setSetScore(s.id, scoreOfSet(s, hi) + +b.dataset.d, hi); again(); });
  box.querySelector("#setreset").addEventListener("click", () => { resetSets(base); again(); });
  box.querySelector("#setcopy").addEventListener("click", (e) => {
    // set scores and mod levels that differ from the default, as text for the chat
    const word = (v) => (v > 0 ? LEVEL[v] : v === 0 ? "Nem számít" : "Nem ismert");
    const out = [...changedSets().map((s) => `Set ${s.base} ${s.name}: ${s.score}${s.pair ? " / " + s.max : ""} → ${scoreOfSet(s)}${s.pair ? " / " + scoreOfSet(s, true) : ""}`), ...["Sapphire", "Ruby", "Emerald", "Diamond"].flatMap((c) => Object.keys(ratings[c]).filter((k) => ratings[c][k] !== DEFAULTS[c][k]).map((k) => `${c}: ${NAME[c][k] || k}: ${word(DEFAULTS[c][k])} → ${word(ratings[c][k])}`))].join("\n") || T("Nincs változtatás.", "No changes.");
    copied(e.target, out, T("Ha szerinted más pontszám a jó, küldd el ezt Discordon vagy GitHubon.", "If you think other scores are right, send this on Discord or GitHub."));
  });
  return box;
}
// the changed scores go to the clipboard, to be sent as feedback
function copied(button, text, hint) {
  navigator.clipboard?.writeText(text).catch(() => {});
  const line = document.createElement("div"); line.className = "sub"; line.textContent = `${T("Kimásolva.", "Copied.")} ${hint}`;
  button.parentElement.querySelector(".copied")?.remove(); line.classList.add("copied"); button.after(line);
}
// the rows of a type: the chosen tab of it, or (words) all that match the search; gives back how many
function drawRows(tab, words, list, max = Infinity, seen = null) {
  const find = !!words; let lastRune, count = 0;
  const own = DATA.implicits[tab] || [];
  // an armour type starts with the defence mods it can roll: they are one shared list, but belong to the item just as much (Hubi)
  const shared = (DATA.defenceOf[tab] || []).map((k) => [k, NAME.Defence[k]]), mods = Object.keys(ratings[tab]), head = (text) => { const h = document.createElement("h4"); h.textContent = text; if (!find) list.append(h); return h; };
  // four tabs per type: mods, bases, Bloodmark and Genesis, and what only an Essence, an Alloy or a desecrate gives; a search looks through all of them
  const isSpecial = (k) => !!BLOOD[tab]?.[k], isBase = (k) => own.some((b) => b.key === k), extra = extraOf(tab), given = Object.values(extra).flat(), inExtra = new Set(given.map(([k]) => k));
  // a mod the user rated that is in no list
  const rated = mods.filter((k) => noDefault(tab, k) && !k.includes("@") && !/^[bdx]:/.test(k) && !inExtra.has(k)).map((k) => [k, typeName(k), T("te soroltad be", "rated by you")]); for (const [k] of rated) inExtra.add(k);
  const partOf = (k) => (isSpecial(k) ? "special" : isBase(k) ? "base" : inExtra.has(k) ? "extra" : "mod");
  const parts = [["mod", (L.en ? "Mods" : "Modok")], ["base", T("Base-ek", "Bases")], ["special", (L.en ? "Bloodmark and Genesis Tree" : "Bloodmark és Genesis Tree")], ["extra", "Essence / Alloy / desecrated"]].filter(([k]) => k === "mod" || (k === "extra" ? given.length : false) || (k === "base" ? own.length : k === "special" && BLOOD[tab]));
  if (!find) {
  if (!parts.some(([k]) => k === part)) part = "mod";
  $("parttabs").innerHTML = parts.map(([k, t]) => `<button data-p="${k}"${k === part && !find ? ' class="on4"' : ""}>${t}</button>`).join("");
  for (const b of $("parttabs").children) b.addEventListener("click", () => { part = b.dataset.p; drawSettings(); });
  $("on").textContent = { mod: $("on").textContent, base: (L.en ? `A base is worth half of an equally strong mod: Very strong 5, Strong 3.5, Medium 2, Weak 0.5 points.${TYPES[tab].armour || TYPES[tab].weapon ? "" : (L.en ? " Here the base's own mod counts." : " Itt a base saját modja számít.")}` : `Egy base fele annyit ér, mint egy ugyanilyen erős mod: Nagyon erős 5, Erős 3,5, Közepes 2, Gyenge 0,5 pont.${TYPES[tab].armour || TYPES[tab].weapon ? "" : (L.en ? " Here the base's own mod counts." : " Itt a base saját modja számít.")}`), special: (L.en ? "These are rare, special mods. Rate the ones you know. An unknown one is worth 0 points." : "Ezek ritka, különleges modok. Amit nem állítasz be, az 0 pontot ér, és az itemen külön szólunk miatta."),
    extra: T("Ezek maguktól nem kerülhetnek az itemre, csak Essence, Alloy vagy desecrate adja őket. Amelyik nem ismert, az 0 pontot ér, és az itemen külön szólunk miatta.", "These cannot roll by themselves, only an Essence, an Alloy or a desecrate gives them. An unknown one is worth 0 points, and the item tells you so.") }[part];
  }
  if (shared.length && part === "mod") head((L.en ? "Defence mods (shared by all armour)" : "Védelmi modok (minden armouron közös)"));
  const at_ = (type) => listOf(tab, type);
  // a base: its name first, then what it gives
  const baseRow = (b) => [b.key, b.names.join(", "), [tx(b.about) || (b.key[0] === "d" ? "" : tx(b.text)), b.src && "◆ " + tx(b.src)].filter(Boolean).join(" ")];
  for (const [type, name, small] of [...shared, ...NAMES[tab], ...own.map(baseRow), ...given, ...rated, ...mods.filter((k) => /^[xd]:/.test(k) && !BLOOD[tab]?.[k]).filter((k) => !own.some((b) => b.key === k)).map((k) => [k, k.slice(2)]), ...(DATA.blood[tab] || []).map((b) => [b.key, BLOOD[tab][b.key], [DATA.blood[tab].some((o) => o.vials.length > 1) && b.vials.map((v) => v.replace("Bloodvial of ", "")).join(" / "), b.attr && (L.en ? `only on ${BASE[b.attr]} bases` : `csak ${BASE[b.attr]} alapon`)].filter(Boolean).join(", ")]), ...(DATA.genesis[tab] || []).map((b) => [b.key, BLOOD[tab][b.key], b.other ? (L.en ? "also with an Altered Collarbone" : "Altered Collarbone-nal is jöhet") : ""])]) {
    if (!find && partOf(type) !== part) continue;
    if (count >= max) break;
    const kind = DATA.genesis[tab]?.some((b) => b.key === type) ? "genesis" : isSpecial(type) ? "bloodmark" : isBase(type) ? "base" : Object.keys(extra).find((k) => extra[k].some(([x]) => x === type)) || "";
    if (find) {
      if (seen && at_(type) === "Defence") { if (seen.has(type)) continue; }
      const hay = `${TYPES[tab].label} ${name} ${small || ""} ${ORIGIN[kind] || ""}`.toLowerCase(); if (!words.every((w) => hay.split(/[^a-z0-9%+áéíóöőúüű]+/).some((x) => x.startsWith(w)) || (/[^a-z0-9]/.test(w) && hay.includes(w)))) continue; // "ring" is not "during"
      if (seen && at_(type) === "Defence") seen.add(type);
    }
    for (const k in extra) if (extra[k][0]?.[0] === type) head(EXTRA_NAMES[k]());
    if (type === rated[0]?.[0]) head(T("Amit te soroltál be", "Rated by you"));
    if (type === DATA.genesis[tab]?.[0].key) head((L.en ? "Genesis Tree mods" : "Genesis Tree modok"));
    if (type === DATA.blood[tab]?.[0].key) head((L.en ? "Bloodmark mods" : "Bloodmark modok"));
    if (shared.length && type === NAMES[tab][0][0]) head((L.en ? "Other mods" : "Többi mod"));
    const rune = RUNEOF[tab]?.[type];
    if (rune && rune !== lastRune) head((L.en ? `Only with this rune: ${rune}` : `Csak ezzel a rúnával: ${rune}`));
    lastRune = rune;
    // with a profile open the rows show and change the profile; "default" is then the user's general level
    const p = profileById(editing), at = listOf(tab, type), mine = p ? overlay({ ...ratings[at] }, p.levels[at] || {}) : ratings[at], def = p ? ratings[at] : DEFAULTS[at];
    const base = p ? T("Általános", "General") : T("alap", "default");
    const change = (k, again, bases) => { if (again || k < 0) p ? dropProfile(p, at, type) : dropLevel(at, type); else p ? setProfile(p, at, type, k, bases) : setLevel(at, type, k, bases); };
    const stored = () => { if (!p) return save(at); saveProfiles(); drawSettings(); rescore(); };
    const own_ = at === tab && ["mod", "extra"].includes(partOf(type)) ? kindsOf(tab, type) : [], can = own_.length > 1, split = can && isSplit(tab, type, mine), open = can && (split || byBaseOpen.has(tab + type));
    if (split) byBaseOpen.add(tab + type); // stays unfolded when one click makes the bases equal
    const note = (el, t) => { const s = document.createElement("span"); s.className = "dim"; s.textContent = " " + t; el.append(s); };
    const line = (cls, text, on, set) => {
      const row = document.createElement("div"), b = document.createElement("b"), bs = document.createElement("div"); row.className = "row" + cls; b.textContent = text;
      for (const k of levelsFor(tab, type, !!p)) { const x = document.createElement("button"); x.textContent = LEVEL[k]; if ((on ?? -1) === k) x.className = "on" + (k < 0 ? "x" : k); x.addEventListener("click", () => { set(k, on === k); stored(); }); bs.append(x); }
      row.append(b, bs); return row;
    };
    const row = line(p ? (inProfile(p, at, type) ? " ch" : "") : isTouched(at, type) || mine[type] !== def[type] ? " ch" : "", name, split ? null : can ? levelAt(mine, type, own_[0]) : mine[type], (k, again) => change(k, again)), b = row.firstChild;
    if (kind) { row.classList.add("from", kind); const t = document.createElement("span"); t.className = "org " + kind; t.textContent = ORIGIN[kind]; b.append(" ", t); }
    if (small) note(b, small);
    if (find && at_(type) === "Defence") note(b, T("minden armouron közös", "shared by all armour"));
    if (split) note(b, TYPES[tab].kinds ? T("buildenként eltér; itt egyszerre állítod mindet", "differs by build; this row sets all of them") : T("base-enként eltér; itt egyszerre állítod mindet", "differs by base; this row sets all of them"));
    else if (can) {
      const x = document.createElement("button"); x.className = "bybase"; x.textContent = (open ? "▾ " : "▸ ") + (TYPES[tab].kinds ? T("buildenként", "by build") : T("base-enként", "by base"));
      x.addEventListener("click", () => { open ? byBaseOpen.delete(tab + type) : byBaseOpen.add(tab + type); drawSettings(); }); b.append(x);
    }
    if (!split && def[type] !== undefined) { if (can && isSplit(tab, type, def)) note(b, TYPES[tab].kinds ? `${base}: ${T("buildenként eltér", "differs by build")}` : `${base}: ${T("base-enként eltér", "differs by base")}`); else if (mine[type] !== def[type] && !can || can && levelAt(mine, type, own_[0]) !== levelAt(def, type, own_[0])) note(b, `${base}: ${LEVEL[def[type]]}`); }
    list.append(row); count++;
    if (open) for (const a of own_) {
      const v = levelAt(mine, type, a), d = levelAt(def, type, a), r = line(" kind" + (v !== d ? " ch" : ""), TYPES[tab].kinds ? T(`${BASE[a]} buildnek`, `for ${BASE[a]} builds`) : T(`${BASE[a]} base-en`, `on ${BASE[a]} bases`), v, (k) => change(k, false, [a]));
      if (v !== d) note(r.firstChild, `${base}: ${LEVEL[d]}`);
      list.append(r);
    }
  }
  return count;
}
// says clearly whose levels the page is changing
function drawEditing() {
  const p = profileById(editing), box = $("editing"); box.hidden = !p; $("page").classList.toggle("prof", !!p);
  if (!p) return;
  box.innerHTML = `<span>${T("Ezt a profilt szerkeszted", "You are editing the profile")}: <b>${esc(p.name)}</b>. ${T("A lila sor eltér az Általánostól; a kiválasztott szintre még egyszer kattintva visszaáll.", "A purple row differs from General; click the chosen level again to go back.")}</span><button id="done">${T("Kész", "Done")}</button>`;
  $("done").onclick = () => openSettings("profiles");
}
function save(c) {
  write(keyOf(c), Object.fromEntries(Object.keys(ratings[c]).filter((k) => ratings[c][k] !== DEFAULTS[c][k] || touched[c].has(k)).map((k) => [k, ratings[c][k]])));
  drawSettings(); rescore();
}
function resetType(type) { for (const c of [type, ...(TYPES[type].armour ? ["Defence"] : [])]) { for (const k of Object.keys(ratings[c])) delete ratings[c][k]; Object.assign(ratings[c], DEFAULTS[c]); touched[c].clear(); save(c); } }
$("reset").addEventListener("click", () => { const p = profileById(editing); if (p) return ask(T(`${TYPES[tab].label}: törlöd a(z) „${p.name}” profil itteni szintjeit?`, `${TYPES[tab].label}: remove these levels from “${p.name}”?`), T("Törlés", "Remove"), () => { for (const c of [tab, ...(TYPES[tab].armour ? ["Defence"] : [])]) delete p.levels[c]; saveProfiles(); drawSettings(); rescore(); }); ask(T(`${TYPES[tab].label}: törlöd az itt átállított szinteket?`, `${TYPES[tab].label}: remove the levels you changed here?`), T("Visszaállítás", "Reset"), () => resetType(tab)); });
// ---- the program's shell: panel, settings window, help, first start tour (the preview adds only the sample picker)
const VERSION = "v" + BOOT.version + (BOOT.build ? ` (${BOOT.build})` : "");
const APP = "app-v1", TOUR = "tour-seen-v1";
const app = Object.assign({ opacity: 100, theme: "dark" }, read(APP));
const store = (patch) => { Object.assign(app, patch); write(APP, app); };
L.en = BOOT.settings.language === "en";
let area = BOOT.area, updateReady = BOOT.update, pricemsg = "";
const T = (hu_, en) => (L.en ? en : hu_);
let text = "", page = "general", openNav = "", undo = null, tourAt = -1;

function go(t = text, later = false) {
  text = t.replace(/\r\n?/g, "\n");
  if (hashOf(text) !== hash) { prof = null; target = "profile"; } // every new item starts on General
  apply(profileById(prof));
  instead = ""; sel = openGoal = openGroup = null;
  try {
    S = A.load(text);
    if (!S.error && !S.all.length) S = { error: T("Ebből a szövegből hiányoznak a modok adatai. A játékban Ctrl+Alt+C-vel másold ki az itemet, ne Ctrl+C-vel.", "The mod details are missing from this text. In the game copy the item with Ctrl+Alt+C, not Ctrl+C.") };
    if (!S.error && S.map) { hash = hashOf(text); G = null; }
    else if (!S.error) { hash = hashOf(text); S.local = { ...items[hash] }; S.mode = mode; if (prof) S.choice = "own"; compare(); G = !later || TYPES[S.cls].jewel || TYPES[S.cls].tablet ? plan() : planLater(); }
  } catch (e) { console.error(e); S = { error: T("Ezt a szöveget nem sikerült feldolgozni. Másold ki újra az itemet a játékból Ctrl+Alt+C-vel.", "This text could not be processed. Copy the item from the game again with Ctrl+Alt+C.") }; }
  // a mod nobody rated stands open, so that the user sees it waits for them (Hubi 2026-12-25 14:59)
  if (!S.error && !S.map) sel = unknownIds(G.now)[0] ?? null;
  $("panel").hidden = false; render();
  const first = G;
  if (first?.pending) afterPaint(() => { if (G === first && !S.error && !S.map) { G = plan(); render(); } });
}

// ---- the window is as big as what is shown: the panel, or the settings / help window. Rust puts it in its place.
// During the tour it covers the whole game, so everything but the explained part dims, and the panel stands in it as usual.
let winKey = "";
const panelLeft = (w) => Math.max(0, Math.min(area.right - w, area.w - w));
let sized = null; // the latest window resize
function place() {
  const p = $("panel"), open = !$("win").hidden || !$("helpwin").hidden, touring = tourAt >= 0;
  document.body.classList.toggle("win", open); document.body.classList.toggle("touring", touring);
  p.style.maxHeight = area.h - (touring ? area.top : 0) + "px"; p.style.opacity = app.opacity / 100;
  Object.assign(p.style, touring ? { left: panelLeft(p.offsetWidth) + "px", right: "auto", top: area.top + "px" } : { left: "", right: "", top: "" });
  const want = touring ? ["full", area.w, area.h] : open ? ["center", 1040, 720] : p.hidden ? null : ["panel", p.offsetWidth, Math.max(440, p.offsetHeight)];
  const key = String(want);
  if (key === winKey) return;
  winKey = key;
  if (!want) return void invoke("hide_panel");
  sized = invoke("fit", { mode: want[0], width: want[1], height: Math.ceil(want[2]) }).then((a) => { if (JSON.stringify(a) !== JSON.stringify(area)) { area = a; winKey = ""; place(); if (tourAt >= 0) tourShow(); } });
}
new ResizeObserver(() => place()).observe($("panel"));
$("head").addEventListener("pointerdown", (e) => {
  if (e.button || e.target.closest("select,button,a,[data-tip],[data-base],label,.menu") || tourAt >= 0) return;
  e.preventDefault(); invoke("drag_panel");
});
// during the tour the dimming lies over the panel and the window is the whole screen: the panel is moved inside it
document.addEventListener("pointerdown", (e) => {
  const p = $("panel");
  if (e.button || tourAt < 0 || p.hidden || document.body.classList.contains("win") || e.target.closest("#bubble")) return;
  const head = $("head").getBoundingClientRect();
  if (e.clientX < head.left || e.clientX > head.right || e.clientY < head.top || e.clientY > head.bottom) return;
  e.preventDefault();
  const x = e.clientX - (p.offsetLeft + p.offsetWidth), y = e.clientY - p.offsetTop;
  const move = (m) => {
    $("tour").style.visibility = "hidden";
    area.right = Math.max(0, Math.min(area.w, m.clientX - x)); area.top = Math.max(0, Math.min(area.h - 120, m.clientY - y));
    place();
  };
  const up = () => {
    removeEventListener("pointermove", move); removeEventListener("pointerup", up);
    $("tour").style.visibility = "";
    invoke("set_pos", { right: area.right, top: area.top });
    if (tourAt >= 0) tourShow();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up);
});
for (const bar of document.querySelectorAll(".winbar")) bar.addEventListener("pointerdown", (e) => { if (!e.button && !e.target.closest("button, input")) { e.preventDefault(); invoke("drag_panel"); } });
addEventListener("resize", () => { if (tourAt >= 0) tourShow(); });
// web links open in the user's browser
document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="http"]'); if (a) { e.preventDefault(); if (tourAt < 0) { openUrl(a.href); if (BOOT.settings.close_trade && /pathofexile2?\.com\/trade/.test(a.href)) closeForTrade(); } } }, true);
// hidden only once the browser has taken over, so it comes up in front (Hubi 2026-12-25)
function closeForTrade() {
  let done = false;
  const go = () => { if (done) return; done = true; removeEventListener("blur", go); closePanel(); };
  addEventListener("blur", go); setTimeout(go, 1500);
}

// ---- settings window
function comboFrom(e) {
  const k = e.code;
  let key = null;
  if (/^Key[A-Z]$/.test(k)) key = k.slice(3);
  else if (/^Digit\d$/.test(k)) key = k.slice(5);
  else if (/^F\d{1,2}$/.test(k)) key = k;
  else if (["Space", "Enter", "Tab", "Backquote", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash", "Semicolon", "Quote", "Comma", "Period", "Slash",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Insert", "Delete", "Home", "End", "PageUp", "PageDown"].includes(k)) key = k;
  else if (/^Numpad/.test(k)) key = k;
  if (!key) return null;
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super"].filter(Boolean);
  if (!mods.length && !/^F\d/.test(key)) return "needmod";
  return [...mods, key].join("+");
}
const GROUP_NAMES = ["Jewellery", "Armour", "Off-hand", "Weapon", "Jewel", "Tablet", "Waystone"];
const FIRST = { Ring: "Jewellery", Sapphire: "Jewel", Tablet: "Tablet", Waystone: "Waystone", "Body Armour": "Armour", TowerShield: "Off-hand", "One Hand Sword": "Weapon" };
const GROUP_OF = {}; { let g; for (const c of Object.keys(TYPES)) GROUP_OF[c] = g = FIRST[c] || g; }
function drawNav() {
  const nav = $("tabs"); nav.textContent = "";
  const btn = (label, cls, on, fn) => { const b = document.createElement("button"); b.innerHTML = label; b.className = cls + (on ? " on4" : ""); b.addEventListener("click", fn); nav.append(b); return b; };
  btn(T("Általános", "General"), "top", page === "general" && !finding(), () => openSettings("general"));
  btn(T("Profilok", "Profiles"), "top", (page === "profiles" || !!editing) && !finding(), () => openSettings("profiles"));
  for (const g of GROUP_NAMES) {
    btn(`<span>${g}</span><span>${openNav === g ? "▾" : "▸"}</span>`, "grp", false, () => { openNav = openNav === g ? "" : g; drawNav(); });
    if (openNav === g) for (const [c, t] of Object.entries(TYPES)) if (GROUP_OF[c] === g) btn(esc(t.label), "type", page === c && !finding(), () => openSettings(c));
  }
}
function openSettings(which) {
  if (which !== page) closeEdit();
  const was = editing; hideTip(); hideWins(); page = which; settings = true; $("win").hidden = false;
  editing = TYPES[which] ? was : null;
  if (TYPES[which]) { tab = which; openNav = GROUP_OF[which]; }
  $("find").value = "";
  drawNav(); drawPage(); place();
}
function drawPage() {
  const plain = (page === "general" || page === "profiles") && !finding();
  $("typepage").hidden = plain; $("general").hidden = !plain;
  if (!plain) drawSettings(); else if (page === "profiles") drawProfiles(); else drawGeneral();
}
const hideWins = () => { settings = false; editing = null; $("win").hidden = $("helpwin").hidden = true; };
const closeWins = () => { hideWins(); place(); };
const leagueName = (n) => (n.startsWith("HC ") ? `${n.slice(3)} (Hardcore)` : DATA.prices.some((x) => x.league === "HC " + n) ? `${n} (Softcore)` : n);
const info2 = () => `<div class="note2"><b>${T("Fontos:", "Important:")}</b> ${T("Az alap szinteket a program készítője kézzel állította be. Ezek kiindulópontok: neked vagy a piacon egy mod többet vagy kevesebbet is érhet, ezért nézd át, és szabd személyre őket. Amit átállítasz, minden itemnél úgy számít, és új verzió után is megmarad.", "The maker of the program set the default levels by hand. They are a starting point: to you or on the market a mod may be worth more or less, so look them over and make them yours. What you change counts that way on every item, and stays after an update.")}</div>`;
const changedCount = () => Object.entries(ratings).reduce((a, [c, l]) => a + new Set(Object.keys(l).filter((k) => l[k] !== DEFAULTS[c][k]).map((k) => k.split("@")[0])).size, 0);
function drawGeneral() {
  const row = (title, about, control) => `<div class="opt"><div><div>${title}</div>${about ? `<div class="dim">${about}</div>` : ""}</div><div class="ctl">${control}</div></div>`;
  const check = (id, on) => `<input type="checkbox" id="${id}"${on ? " checked" : ""}>`;
  const count = changedCount();
  $("general").innerHTML = `<h2>${T("Általános", "General")}</h2><h3>${T("Használat", "Use")}</h3>`
    + row("Hotkey", T("Vidd az egeret az itemre, és nyomd meg.", "Put the mouse over the item and press it."), `<button id="hotkey">${esc(BOOT.settings.hotkey)}</button>`)
    + row(T("Liga", "League"), T("Ennek a ligának az áraival számol a craft, és itt keres a trade link.", "Craft prices come from this league, and the trade link searches it."), `<select id="league">${DATA.prices.map((x) => `<option value="${esc(x.league)}"${x.league === P.league ? " selected" : ""}>${esc(leagueName(x.league))}</option>`).join("")}</select>`)
    + row(T("Craft árak", "Craft prices"), T(`poe.ninja árak, lekérve: ${priceTime()}. Maguktól frissülnek, a gombbal azonnal is.`, `poe.ninja prices from ${priceTime()}. They update by themselves; the button does it right away.`) + `<div id="pricemsg">${pricemsg}</div>`, `<button id="prices">${T("Árak frissítése", "Refresh prices")}</button>`)
    + row(T("Csak akkor működjön, ha a PoE2 az aktív ablak", "Only work while PoE2 is the active window"), "", check("onlygame", BOOT.settings.require_game))
    + row(T("Az item szövege ne maradjon a vágólapon", "Do not leave the item text on the clipboard"), T("Pontozás után a Ctrl+V újra azt illeszti be, amit előtte másoltál.", "After scoring, Ctrl+V pastes what you had copied before."), check("clip", BOOT.settings.restore_clipboard))
    + row(T("Bezárás, ha máshova kattintasz", "Close when you click elsewhere"), T("Kikapcsolva csak a Bezár gombbal vagy az Esc-kel tűnik el a panel.", "When off, only the Close button or Esc closes the panel."), check("outside", BOOT.settings.close_outside))
    + row(T("Bezárás a trade link megnyitásakor is", "Also close when you open a trade link"), T("A trade link megnyitása után a panel magától eltűnik.", "The panel disappears once a trade link has opened."), check("closetrade", BOOT.settings.close_trade))
    + `<h3>${T("Megjelenés", "Appearance")}</h3>`
    + row(T("Nyelv", "Language"), T("A játék kifejezései mindig angolul maradnak.", "Game terms are always in English."), `<select id="lang"><option value="hu">Magyar</option><option value="en"${L.en ? " selected" : ""}>English</option></select>`)
    + row(T("Színek", "Colours"), "", [["light", T("Világos", "Light")], ["dark", T("Sötét", "Dark")], ["black", T("Extra sötét", "Extra dark")]].map(([v, t]) => `<button data-th="${v}"${app.theme === v ? ' class="on4"' : ""}>${t}</button>`).join(" "))
    + row(T("Panel helye", "Panel position"), T("Alapból az inventory mellett nyílik. A tetejénél fogva bárhova elhúzhatod, és legközelebb is ott nyílik meg.", "It opens beside the inventory. Drag it by its top to anywhere, and it will open there next time."), `<button id="home">${T("Vissza az inventory mellé", "Back beside the inventory")}</button>`)
    + row(T("Átlátszóság", "Opacity"), "", `<input type="range" id="opacity" min="40" max="100" value="${app.opacity}"> <span id="opval">${app.opacity}%</span>`)
    + `<h3>${T("Saját szintjeim", "My levels")}</h3>${info2()}<p class="sub">${T("Itemtípusonként állíthatod őket a bal oldali listában. Ha csak egy itemnél változtatnál, kattints a panelen a modra.", "Set them per item type in the list on the left. To change one item only, click the mod on the panel.")}</p>`
    + row(T("Modok, base-ek, Bloodmark és Genesis Tree szintjei", "Levels of mods, bases, Bloodmark and Genesis Tree"), T(`${count} szintet és ${TABLET.count() + MAP.count() + changedSets().length} jewel / tablet / Waystone szabályt állítottál át. Fájlba mentheted, átadhatod másnak, vagy betöltheted valaki másét.`, `You changed ${many(count, "level")} and ${many(TABLET.count() + MAP.count() + changedSets().length, "jewel / tablet / Waystone rule")}. Save them to a file, give it to someone, or load someone else's.`), `<button id="export">${T("Mentés fájlba", "Save to file")}</button> <button id="import">${T("Betöltés fájlból", "Load from file")}</button>${undo ? ` <button id="undo">${T("Betöltés visszavonása", "Undo load")}</button>` : ""}`)
    + row(T("Vissza a készítő szintjeire", "Back to the maker's levels"), T("Törli a módosításaidat, és a mostani verzió alap szintjei jönnek vissza. Előtte rákérdez.", "Removes your changes and brings back the default levels of this version. Asks first."), `<button id="resetall">${T("Visszaállítás", "Reset")}</button>`)
    + `<div id="msg" class="note"></div><h3>${T("Frissítés", "Update")}</h3>`
    + row(`${T("Verzió", "Version")}: ${VERSION}`, "", `<button id="update">${T("Frissítés keresése", "Check for updates")}</button>`)
    + row(T("Bemutató", "Tour"), T("Végigvezet a panelen és a beállításokon.", "Walks you through the panel and the settings."), `<button id="retour">${T("Bemutató újra", "Show the tour again")}</button>`);
  $("hotkey").addEventListener("click", (e) => {
    const button = e.target; button.textContent = T("Nyomd meg az új billentyűket…", "Press the new keys…");
    invoke("pause_hotkey", { paused: true });
    let failed = "";
    const stop = () => { removeEventListener("keydown", key, true); button.removeEventListener("blur", stop); invoke("pause_hotkey", { paused: false }).then(() => { drawGeneral(); if (failed) say(failed); }); };
    const key = (k) => {
      k.preventDefault(); k.stopPropagation();
      if (["Control", "Shift", "Alt", "Meta"].includes(k.key)) return;
      if (k.key === "Escape") return stop();
      const c = comboFrom(k);
      if (c === "needmod") return void (button.textContent = T("Ctrl vagy Alt is kell hozzá…", "Add Ctrl or Alt…"));
      if (!c) return;
      removeEventListener("keydown", key, true);
      invoke("set_hotkey", { hotkey: c }).then(() => { BOOT.settings.hotkey = c; }, () => { failed = T("Ezt a billentyűt nem lehet használni, talán egy másik program foglalja.", "This hotkey cannot be used, maybe another program has it."); }).then(stop);
    };
    addEventListener("keydown", key, true); button.addEventListener("blur", stop);
  });
  $("prices").addEventListener("click", () => refreshPrices(true));
  $("league").addEventListener("change", (e) => { setLeague(e.target.value); write(LEAGUE, { name: P.league }); rescore(true); });
  $("onlygame").addEventListener("change", (e) => setOption("require_game", e.target.checked));
  $("clip").addEventListener("change", (e) => setOption("restore_clipboard", e.target.checked));
  $("outside").addEventListener("change", (e) => setOption("close_outside", e.target.checked));
  $("closetrade").addEventListener("change", (e) => setOption("close_trade", e.target.checked));
  $("lang").addEventListener("change", (e) => setLang(e.target.value === "en"));
  for (const b of $("general").querySelectorAll("[data-th]")) b.addEventListener("click", () => { store({ theme: b.dataset.th }); applyTheme(); drawGeneral(); });
  $("home").addEventListener("click", () => invoke("reset_pos"));
  $("opacity").addEventListener("input", (e) => { store({ opacity: +e.target.value }); $("opval").textContent = app.opacity + "%"; place(); });
  $("export").addEventListener("click", exportLevels);
  $("import").addEventListener("click", async () => { try { const t = await invoke("open_levels_file"); if (t != null) importLevels(t); } catch (err) { say(err === "big" ? T("Ez a fájl túl nagy, nem szintfájl.", "This file is too big, it is not a levels file.") : T("A fájlt nem sikerült megnyitni.", "The file could not be opened.")); } });
  $("undo")?.addEventListener("click", () => { putLevels(undo.levels); putRules(undo.rules); undo = null; drawGeneral(); say(T("Visszaállítottam a betöltés előtti szinteket.", "Your levels from before the load are back.")); });
  $("resetall").addEventListener("click", () => ask(T("Biztosan törlöd az összes saját szintedet és jewel / tablet / Waystone szabályodat? A készítő beállításai jönnek vissza.", "Remove all your own levels and jewel / tablet / Waystone rules? The maker's settings come back."), T("Visszaállítás", "Reset"), () => { putLevels({}); putRules(null); undo = null; drawGeneral(); say(T("A készítő szintjei vannak érvényben.", "The maker's levels are in use.")); }));
  $("update").addEventListener("click", checkUpdate);
  $("retour").addEventListener("click", () => startTour());
}
const say = (t) => { $("msg").textContent = t; $("msg").scrollIntoView({ block: "nearest" }); };
function ask(question, yes, fn, alt, altFn) {
  const d = $("ask"); d.hidden = false; $("askname").hidden = true;
  $("askalt").hidden = !alt; $("askalt").textContent = alt || ""; $("askalt").onclick = () => { d.hidden = true; altFn(); }; $("askq").textContent = question; $("askyes").textContent = yes; $("askno").textContent = T("Mégse", "Cancel");
  $("askyes").onclick = () => { d.hidden = true; fn(); }; $("askno").onclick = () => { d.hidden = true; };
}
function askName(question, value, fn) {
  const i = $("askname"), done = () => { if (i.value.trim()) { $("ask").hidden = true; fn(i.value.trim().slice(0, 40)); } };
  ask(question, T("Rendben", "OK"), () => {}); i.hidden = false; i.value = value; i.focus(); i.select();
  $("askyes").onclick = done; i.onkeydown = (e) => { if (e.key === "Enter") done(); };
}
// two profiles never share a name
const freeName = (name, but) => { const taken = (n) => profiles.some((p) => p !== but && p.name.toLowerCase() === n.toLowerCase()); let n = name, i = 2; while (taken(n)) n = `${name} (${i++})`; return n; };

// ---- profiles page
const summary = (p) => Object.entries(p.levels).map(([c, l]) => `${c === "Defence" ? T("Védelmi modok", "Defence mods") : TYPES[c].label}: ${new Set(Object.keys(l).map((k) => k.split("@")[0])).size} mod`).join(" · ") || T("még üres", "still empty");
function drawProfiles() {
  const row = (p) => `<div class="opt" data-id="${esc(p.id)}"><div><div><b>${esc(p.name)}</b></div><div class="dim">${esc(summary(p))}</div></div><div class="ctl"><button data-do="edit">${T("Szerkesztés", "Edit")}</button> <button data-do="rename">${T("Átnevezés", "Rename")}</button> <button data-do="export">Export</button> <button data-do="delete">${T("Törlés", "Delete")}</button></div></div>`;
  $("general").innerHTML = `<h2>${T("Saját profilok", "My profiles")}</h2><p>${T("Van, hogy egy item más modokkal egészen mást ér, mint ahogy az Általános látja, például egy attribute stackernek. Ilyenkor csinálj hozzá profilt, és állítsd be benne, mi mennyit ér.", "Sometimes an item is worth something quite different from what General sees, for an attribute stacker for example. Make a profile for that and set in it what each mod is worth.")}</p><ul class="sub"><li>${T("A panel mindig az <b>Általánossal</b> indul.", "The panel always starts on <b>General</b>.")}</li><li>${T("Ha valamelyik profiloddal az item jóval többet ér, a program <b>magától szól</b>.", "If one of your profiles scores an item much higher, the program <b>tells you</b>.")}</li><li>${T("A profil csak azt tárolja, amit átállítasz benne; a többi az Általános szerint számít. Egy profilban több itemtípus is lehet.", "A profile keeps only what you change in it; the rest counts as in General. One profile can hold several item types.")}</li></ul>`
    + (profiles.map(row).join("") || `<p class="dim">${T("Még nincs saját profilod.", "You have no profile of your own yet.")}</p>`)
    + `<p><button id="pnew">${T("+ Új profil", "+ New profile")}</button> <button id="pimport">${T("Profil importálása", "Import a profile")}</button></p><p class="sub">${T("Az import új profilként kerül a listába, az Általános szintjeid és a többi profilod nem változik.", "An import is added to the list; your General levels and your other profiles stay as they are.")}</p><div id="msg" class="note"></div>`;
  const edit = (p) => { editing = p.id; const c = Object.keys(p.levels).find((c) => TYPES[c]) || (S && !S.error ? S.cls : tab); openSettings(c); };
  $("pnew").onclick = () => newProfile(edit);
  $("pimport").onclick = async () => {
    try { const t = await invoke("open_levels_file"); if (t != null) importProfile(t); }
    catch (err) { say(err === "big" ? T("Ez a fájl túl nagy, nem profilfájl.", "This file is too big, it is not a profile file.") : T("A fájlt nem sikerült megnyitni.", "The file could not be opened.")); }
  };
  for (const b of $("general").querySelectorAll("[data-do]")) b.onclick = () => {
    const p = profileById(b.closest("[data-id]").dataset.id);
    if (b.dataset.do === "edit") edit(p);
    else if (b.dataset.do === "export") exportProfile(p);
    else if (b.dataset.do === "rename") askName(T("A profil új neve?", "New name of the profile?"), p.name, (n) => { p.name = freeName(n, p); saveProfiles(); drawProfiles(); render(); });
    else deleteBuild(p);
  };
}
function setLang(en) {
  L.en = en; setOption("language", en ? "en" : "hu");
  labels(); if (S) { const was = sel, open = !$("panel").hidden; go(); sel = was; render(); $("panel").hidden = !open; }
  if (settings) { drawNav(); drawPage(); }
  if (!$("helpwin").hidden) drawHelp();
  if (tourAt >= 0) tourShow();
}
const applyTheme = () => { document.documentElement.dataset.theme = app.theme; };

// ---- own levels and rules to a file and back: only what differs from the maker's
const ruleData = () => ({ tablet: TABLET.snapshot(), waystone: MAP.snapshot(), jewel: setData() });
const putRules = (r) => { TABLET.restore(r?.tablet); MAP.restore(r?.waystone); putSets(r?.jewel); closeEdit(); rescore(); };
const ruleCount = (d) => Object.keys(d.base).length + d.own.length;
const snapshot = () => Object.fromEntries(Object.entries(ratings).map(([c, l]) => [c, Object.fromEntries(Object.keys(l).filter((k) => l[k] !== DEFAULTS[c][k] || touched[c].has(k)).map((k) => [k, l[k]]))]).filter(([, l]) => Object.keys(l).length));
function putLevels(levels) {
  for (const c of Object.keys(ratings)) {
    for (const k of Object.keys(ratings[c])) delete ratings[c][k];
    Object.assign(ratings[c], DEFAULTS[c], levels[c]); touched[c] = new Set(Object.keys(levels[c] || {}));
    write(keyOf(c), levels[c] || {});
  }
  rescore();
}
async function exportLevels() {
  const date = new Date().toISOString().slice(0, 10), json = JSON.stringify({ format: "poe2-item-scorer-levels", version: 1, date, levels: snapshot(), rules: ruleData() }, null, 1);
  saveFile(json, T(`poe2-szintjeim-${date}.json`, `poe2-my-levels-${date}.json`));
}
function exportProfile(p) {
  const file = `poe2-profil-${p.name.toLowerCase().replace(/[^a-z0-9áéíóöőúüű]+/g, "-")}.json`;
  saveFile(JSON.stringify({ format: "poe2-item-scorer-profile", version: 1, name: p.name, levels: p.levels }, null, 1), file);
}
async function saveFile(text, name) {
  try { if (await invoke("save_levels_file", { text, name })) say(T("Elmentettem a fájlt.", "The file is saved.")); }
  catch { say(T("A fájlt nem sikerült elmenteni.", "The file could not be saved.")); }
}
// what loading would really change, one line each: "Ring · Life: Unknown → Weak"
function levelChanges(levels) {
  const lines = new Set();
  for (const c of Object.keys(ratings)) {
    const next = { ...DEFAULTS[c], ...levels[c] };
    for (const full of new Set([...Object.keys(ratings[c]), ...Object.keys(next)])) {
      const [k, a] = full.split("@"), was = levelAt(ratings[c], k, a) ?? -1, will = levelAt(next, k, a) ?? -1;
      if (was === will) continue;
      const name = NAME[c]?.[k] || NAME.Defence[k] || BLOOD[c]?.[k] || DATA.implicits[c]?.find((b) => b.key === k)?.names.join(", ") || Object.values(extraOf(c)).flat().find(([x]) => x === k)?.[1] || k.replace(/^[a-z]+:/, "");
      lines.add(`${c === "Defence" ? T("Védelem", "Defence") : TYPES[c].label} · ${name}${a ? ` (${BASE[a]})` : ""}: ${LEVEL[was]} → ${LEVEL[will]}`);
    }
  }
  return [...lines];
}
const knownLevel = (c, full) => {
  const [k, a] = full.split("@");
  return c !== "Tablet" && Object.hasOwn(ratings, c) && (Object.hasOwn(DEFAULTS[c], k) || !!BLOOD[c]?.[k] || TYPE_IDS.has(k) || /^[bdx]:/.test(k) && Object.hasOwn(ratings[c], k) || c === "Belt" && /^b:Charm Slots \d$/.test(k)) && (a === undefined || (ATTRS.includes(a) && (!!TYPES[c]?.armour || !!TYPES[c]?.kinds?.includes(a))));
};
function importProfile(json) {
  let d; try { d = JSON.parse(json); } catch {}
  const name = typeof d?.name === "string" ? d.name.trim().slice(0, 40) : "";
  if (d?.format !== "poe2-item-scorer-profile" || d.version !== 1 || !name || !d.levels || typeof d.levels !== "object") return say(T("Ez nem profilfájl, semmit nem változtattam.", "This is not a profile file, nothing was changed."));
  const levels = {}; let skipped = 0, n = 0;
  for (const [c, l] of Object.entries(d.levels)) for (const [k, v] of Object.entries(l || {})) {
    if (knownLevel(c, k) && Number.isInteger(v) && v >= 0 && v <= 4) { (levels[c] ||= {})[k] = v; n++; } else skipped++;
  }
  if (!n && Object.keys(d.levels).length) return say(T("Ebben a fájlban nincs betölthető szint, semmit nem változtattam.", "There is no level to load in this file, nothing was changed."));
  const left = skipped ? T(` ${skipped} ismeretlen bejegyzés kimaradt.`, ` ${skipped} unknown entries were left out.`) : "";
  const done = (p) => { saveProfiles(); drawProfiles(); rescore(); say(T(`Betöltöttem: ${p.name}.`, `Loaded: ${p.name}.`) + left); };
  const add = () => { const p = { id: "p" + Date.now().toString(36), name: freeName(name), levels }; profiles.push(p); done(p); };
  const same = profiles.find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (!same) return add();
  ask(T(`Már van „${same.name}” nevű profilod. Lecseréljem, vagy tegyem mellé?`, `You already have a profile named “${same.name}”. Replace it, or keep both?`), T("Lecserélem", "Replace"), () => { same.levels = levels; done(same); }, T("Mellé teszem", "Keep both"), add);
}
function importLevels(json) {
  let d; try { d = JSON.parse(json); } catch {}
  if (d?.format !== "poe2-item-scorer-levels" || d.version !== 1 || !d.levels || typeof d.levels !== "object") return say(T("Ez nem szintfájl, semmit nem változtattam.", "This is not a levels file, nothing was changed."));
  const out = {}, seen = new Set(); let skipped = 0;
  for (const [c, l] of Object.entries(d.levels)) for (const [full, v] of Object.entries(l || {})) {
    const k = full.split("@")[0];
    if (knownLevel(c, full) && Number.isInteger(v) && v >= -1 && v <= 4) { (out[c] ||= {})[full] = v; seen.add(c + k); } else skipped++;
  }
  const n = seen.size; for (const c of Object.keys(out)) widen(c, out[c]);
  // a file of an earlier version has no rules: the present ones stay
  const rules = d.rules && typeof d.rules === "object" ? { tablet: TABLET.clean(d.rules.tablet), waystone: MAP.clean(d.rules.waystone), jewel: d.rules.jewel } : null;
  const r = rules ? ruleCount(rules.tablet) + ruleCount(rules.waystone) + Object.keys(rules.jewel || {}).length : 0;
  if (!n && !r) return say(T("Ebben a fájlban nincs betölthető szint, semmit nem változtattam.", "There is no level to load in this file, nothing was changed."));
  const left = skipped ? T(` ${skipped} ismeretlen bejegyzés kimarad.`, ` ${skipped} unknown entries are left out.`) : "";
  const huWhat = [n && `${n} szintet`, r && `${r} jewel / tablet / Waystone szabályt`].filter(Boolean).join(" és "), enWhat = [n && many(n, "level"), r && many(r, "jewel / tablet / Waystone rule")].filter(Boolean).join(" and ");
  ask(T(`A fájl ${huWhat} állít át. A mostani saját beállításaid helyére kerül.`, `The file changes ${enWhat}. It replaces your current settings.`) + left, T("Betöltés", "Load"), () => {
    undo = { levels: snapshot(), rules: ruleData() }; putLevels(out); if (rules) putRules(rules); drawGeneral(); say(T(`Betöltöttem: ${[n && `${n} szint`, r && `${r} szabály`].filter(Boolean).join(", ")}.`, `Loaded: ${[n && many(n, "level"), r && many(r, "rule")].filter(Boolean).join(", ")}.`) + left);
  });
}

// ---- help
const ISSUES = "https://github.com/hubertus92/poe2-item-scorer/issues/new?template=bug_report.yml", DISCORD = "https://discord.gg/TWQjbKbwtS";
function drawHelp() {
  const sec = (h, body) => `<h3>${h}</h3>${body}`, p = (hu_, en) => `<p>${T(hu_, en)}</p>`;
  const mark = (sample, hu_, en) => `<div class="hm"><span>${sample}</span><span>${T(hu_, en)}</span></div>`;
  $("help").innerHTML = `<p><a class="btn" href="${ISSUES}" target="_blank" rel="noopener">${T("Hibajelzés (GitHub Issues)", "Report a problem (GitHub Issues)")}</a> <a class="btn" href="${DISCORD}" target="_blank" rel="noopener">Discord</a> <button id="retour2">${T("Bemutató újra", "Show the tour again")}</button></p>`
    + sec(T("Mire való", "What it is for"), p("Megmondja egy rare itemről, hány pontos 10-ből, mit érdemes még rátenni craftolással, és megnyitja hozzá a keresést a trade site-on.", "It tells you how many points out of 10 a rare item is worth, what is worth adding by crafting, and opens a matching search on the trade site.")
      + p("Csak 65-ös vagy magasabb item levelű rare felszerelést pontoz. Ezen kívül a rare Sapphire, Ruby, Emerald és Diamond jewelt, a rare és magic tableteket és a rare T15–T16 Waystone-okat pontozza (jewel, tablet, Waystone: tesztüzem, első fázis; az adatok pontosítása érdekében szívesen fogadunk visszajelzéseket). Magic itemet (a tableten kívül) és unique itemet nem.", "Only rare equipment of item level 65 or higher is scored. It also scores rare Sapphire, Ruby, Emerald and Diamond jewels, rare and magic tablets and rare Tier 15-16 Waystones (jewels, tablets, Waystones: test phase, first version; feedback is welcome). No unique items, and no magic ones except tablets."))
    + sec(T("Ha nem történik semmi", "If nothing happens"), p(`Ellenőrizd, hogy a játék fut-e és az-e az aktív ablak, a hotkeyt (${esc(BOOT.settings.hotkey)}) nem használja-e más program, és a játék „Windowed Fullscreen” módban van-e.`, `Check that the game is running and is the active window, that no other program uses the hotkey (${esc(BOOT.settings.hotkey)}), and that the game is in “Windowed Fullscreen” mode.`))
    + sec(T("Pontszám", "Score"), p("Minden mod annyi pontot ér, amennyire erős, és amilyen jó a tierje. A base fele annyit ér, mint egy mod, és a szabad hely is ér egy keveset. Az összes pontból jön az item 0 és 10 közötti pontszáma; 10,0-t csak egy szinte tökéletes item kap. A pontszám nem ár, és a quality, a socket nem számít bele.", "Each mod is worth points by how strong it is and how good its tier is. The base is worth half a mod, and a free slot is worth a little. The total gives the item's score from 0 to 10; only an almost perfect item gets 10.0. The score is not a price, and quality and sockets are not counted."))
    + sec(T("Modok listája", "The mod list"), p("Kattints egy modra, ha szerinted többet vagy kevesebbet ér. A „Csak ennél az itemnél” pipával az alap szintje nem változik. A Profil választóval megadhatod, melyik profillal pontozzon.", "Click a mod if you think it is worth more or less. With “Only on this item” ticked, its usual level does not change. The Profile selector sets which profile to score with."))
    + sec(T("Saját profilok", "Own profiles"), p("Ha szerinted egy item más modokkal egészen mást ér (például egy attribute stackernek), a „Profil” menüben nyisd ki a „Saját profilok” részt, és válaszd a „+ Új profil” sort. Utána a modra vagy a base-re kattintva választhatsz, hova mentse a szintet. A pontszám, a craft ötletek és a trade link is a kiválasztott profilt követi. Saját profilban Attack / Caster ütközés miatt nincs levonás, és a „Nagyon erős” modjai amuleten kulcsmodnak számítanak.", "If you think an item is worth something quite different for some build (an attribute stacker, say), open “My profiles” in the Profile menu and choose “+ New profile”. Then click a mod or the base and choose where to save the level. The score, the craft ideas and the trade link all follow the chosen profile. An own profile takes nothing off for Attack / Caster clashes, and on amulets its “Very strong” mods count as key mods.")
      + p("A panel mindig az Általánossal indul. Ha a lista egy másik elemével az item legalább 1,5 ponttal többet ér (és legalább 6,0), a program szól. Szerkeszteni, törölni, exportálni és importálni a Beállítások „Profilok” oldalán tudod.", "The panel always starts on General. If another entry of the list scores the item at least 1.5 higher (and at least 6.0), the program tells you. Edit, delete, export and import your profiles on the Profiles page of Settings."))
    + sec(T("Craft lépések", "Craft steps"), p("A „Mit tegyek rá?” rész azt mutatja, melyik mod javítana az itemen. Kattints egyre, és mellette megjelennek a craft lépések az árukkal és az esélyükkel, olcsó, közepes és drága csoportban. Egy kártya egy próbálkozás. Az árak a poe.ninja adatai a kiválasztott ligában, és maguktól frissülnek; az esélyek egy része becslés.", "The “What to add?” box shows which mods would improve the item. Click one and the craft steps appear beside it with price and chance, grouped as cheap, medium and expensive. One card is one attempt. Prices are from poe.ninja for the chosen league and update by themselves; some chances are estimates."))
    + sec(T("Trade linkek", "Trade links"), p("A pontozás alatti link a mostanihoz hasonló itemeket keres, csak a jó modokra. A craft kártyán lévő link egy lehetséges kimenetelre keres, így még craft előtt látod, megéri-e. A link a böngésződben nyílik meg, a program maga nem keres a trade site-on.", "The link under the score searches for items like yours, by the good mods only. The link on a craft card searches for one possible result, so you can see before crafting whether it pays. The link opens in your browser; the program itself does not search the trade site."))
    + sec(T("Saját szintek", "Own levels"), info2() + p("Itemtípusonként a Beállításokban állíthatod. Páncélon egy modnak külön szintet adhatsz Armour, Evasion és Energy Shield base-en. Az „Általános” fülön fájlba mentheted, betöltheted, vagy visszaállhatsz a készítő szintjeire.", "Change them per item type in Settings. On armour a mod can have its own level on Armour, Evasion and Energy Shield bases. On the General page you can save them to a file, load them, or go back to the maker's levels."))
    + sec(T("Színek és jelek", "Colours and marks"),
      mark(bars(4), "Sávok: milyen erős a mod. 4 sáv Nagyon erős (T1-en 10 pont), 3 Erős (7), 2 Közepes (4), 1 Gyenge (1), üres: nem számít.", "Bars: how strong the mod is. 4 bars Very strong (10 points at T1), 3 Strong (7), 2 Medium (4), 1 Weak (1), empty: does not count.")
      + mark('<span class="tn v-g">T1</span> <span class="tn v-y">T3</span> <span class="tn v-r">T8</span>', "A tier színe: hol áll a mod saját tierjei között. Zöld a teteje, piros az alja.", "Tier colour: its place among the tiers of that mod. Green is the top, red the bottom.")
      + mark('<b class="v-g">8,0</b> <b class="v-y">5,0</b> <b class="v-r">1,0</b>', "A pont színe: zöld 7-től, sárga 4-től, alatta piros (a base-nél ezek fele).", "Points colour: green from 7, yellow from 4, red below (half of these for the base).")
      + mark('<span class="org desecrated">desecrated</span> <span class="org genesis">Genesis Tree</span>', "Honnan van a mod.", "Where the mod comes from.")
      + mark('<span class="unk">?</span>', "Narancs szél: a modot még nem soroltuk be, 0 pontot ér, amíg be nem állítod.", "Orange edge: the mod is not rated yet, it is worth 0 points until you rate it.") + p("Ha a kiválasztott szintre még egyszer rákattintasz, a mod visszaáll az eredeti szintjére.", "Click the chosen level once more and the mod goes back to its original level.")
+ mark('<span class="mod may main">mod</span>', "Ha egy craft kártyára viszed az egeret: ezt veheti le.", "When pointing at a craft card: it may remove this.") + mark('<span class="mod fill">mod</span>', "Ha egy craft kártyára viszed az egeret: ide kerül az új mod.", "When pointing at a craft card: the new mod goes here.")
      + mark('<span class="star">★</span>', "Különleges mod: a pontszámban nincs benne, amíg be nem állítod.", "Special mod: not in the score until you rate it.") + mark('<span class="bang">⚠</span>', "Figyelmeztetés: drága lépés vagy hiányzó quality / socket.", "Warning: an expensive step, or missing quality / socket.")
      + mark("◆", "Különleges vagy régi base: a mellette lévő szöveg írja le, honnan van.", "Special or old base: the text next to it says where it comes from.") + mark("✎", "Ennél az itemnél te állítottad be.", "You set it for this item.") + mark('<span class="row ch">Mod</span>', "A beállításokban lila háttér: átállítottad a szintjét.", "Purple background in Settings: you changed its level."))
    + `<p class="dim">${T("Adatok: Grinding Gear Games (játékadatok), RePoE, poe2db.tw (CC BY-NC-SA 3.0), poe.ninja. Ez a program nem áll kapcsolatban a Grinding Gear Gamesszel, és ők nem hagyták jóvá.", "Data: Grinding Gear Games (game data), RePoE, poe2db.tw (CC BY-NC-SA 3.0), poe.ninja. This product isn't affiliated with or endorsed by Grinding Gear Games in any way.")}</p>`;
  $("retour2").addEventListener("click", () => startTour());
}
function openHelp() { hideWins(); $("helpwin").hidden = false; drawHelp(); place(); }

// ---- first start tour: the real screens with a built-in item, everything dims except what is explained
let before = null;
const bestGoal = () => (G.list.length ? G.list.reduce((a, g, i) => (g.rows.length > G.list[a].rows.length ? i : a), 0) : null);
const firstGoal = () => { openGoal = bestGoal(); openGroup = null; render(); const g = document.querySelector("#out .group:not(.none):not(.on)"); if (g && !document.querySelector("#out .card .aim")) g.click(); };
const DEMO = DATA.demo;
const demo = () => { hideWins(); if (text !== DEMO) go(DEMO); else { $("panel").hidden = false; openGoal = null; sel = null; render(); } };
const STEPS = [
  { show: demo },
  { show: demo, at: "#out .col section", t: () => T(`Vidd az egeret egy itemre, és nyomd meg a hotkeyt (${BOOT.settings.hotkey}). Itt látod, hány pontos az item a 10-ből, és melyik mod mennyit ad hozzá.`, `Put the mouse over an item and press the hotkey (${BOOT.settings.hotkey}). Here you see how many points out of 10 the item is, and what each mod adds.`), with: "#head", note: () => `<p class="dim">${T("A panelt a tetejénél fogva elhúzhatod, Esc-kel bezárod. A súgó alul, a ? gombnál van.", "Drag the panel by its top, close it with Esc. Help is at the bottom, under the ? button.")}</p>` },
  { show: () => { demo(); sel = document.querySelector("#out .mod.click").dataset.id; render(); }, at: "#out .col .mod.click", to: "#out .col .edit", t: () => T("Ha szerinted egy mod többet vagy kevesebbet ér, kattints rá, és állítsd át. Ha bepipálod, hogy csak ennél az itemnél, az alap szintje nem változik.", "If you think a mod is worth more or less, click it and change it. Tick “only on this item” and its usual level stays.") },
  { show: () => { demo(); firstGoal(); }, at: "#out .col + .col section", to: "#out .col + .col + .col section", t: () => T("Ezek a modok javítanának rajta. Kattints egyre, és mellette megjelennek a craft lépések az árukkal és az esélyükkel.", "These mods would improve it. Click one, and the craft steps appear beside it with price and chance.") },
  { show: demo, at: "#out .trade", to: "#out label.same", t: () => T("Mennyit ér most? Ezzel a trade site-on a mostani itemhez hasonlókat keresel. Csak a jó modokra keres, a gyengéket kihagyja. Ha bepipálod, hogy csak ugyanilyen base-t keressen, és túl kevés a találat, vedd ki a pipát: így nem biztos, hogy pontos, de megközelítő árat kapsz.", "What does it sell for now? This searches the trade site for items like this one. It searches the good mods only and leaves the weak ones out. If you tick “Search the same base only” and get too few results, untick it: you will get an approximate price rather than an exact one.") },
  { show: () => { demo(); firstGoal(); }, at: "#out .card:has(.aim)", t: () => T("Mennyit érne craft után? Ez egy lehetséges kimenetelre keres rá, így még a craft előtt látod, megéri-e.", "What would it sell for after crafting? This searches one possible result, so you see before crafting whether it pays.") },
  { show: () => openSettings("Ring"), at: "#win", t: () => T("Itt minden mod és base szintjét látod.", "Here you see the level of every mod and base."), note: info2 },
  { show: () => openSettings("general"), at: "#win", t: () => T("Itt állítod a ligát, a hotkeyt és a színeket. A szintjeidet fájlba is mentheted, vagy betöltheted valaki másét.", "Set the league, the hotkey and the colours here. You can also save your levels to a file, or load someone else's.") },
];
function startTour() { if (tourAt < 0) before = text; tourAt = 0; tourShow(); }
// back to what was on the panel before the tour; with nothing there, the panel closes
function endTour() {
  tourAt = -1; $("tour").hidden = true; write(TOUR, { seen: true }); hideWins();
  if (before) go(before); else { S = null; openGoal = sel = null; text = ""; closePanel(); }
}
function tourShow() {
  const i = tourAt, st = STEPS[i], n = STEPS.length, box = $("tour"), hole = $("hole"), b = $("bubble");
  st.show(); box.hidden = false; hideTip(); place();
  if (i === 0) {
    b.innerHTML = `<p><b>${T("Üdv! Megmutatom fél perc alatt, mi hol van.", "Welcome! A half-minute look at what is where.")}</b></p><p><button data-lang="hu"${L.en ? "" : ' class="on4"'}>Magyar</button> <button data-lang="en"${L.en ? ' class="on4"' : ""}>English</button></p><p class="tb"><button id="skip">${T("Kihagyom", "Skip")}</button><button id="next" class="on4">${T("Mutasd", "Show me")}</button></p>`;
  } else b.innerHTML = `<p>${st.t()}</p>${st.note ? st.note() : ""}<p class="tb"><button id="skip">${T("Kihagyom", "Skip")}</button><span class="dim">${i + 1} / ${n}</span><button id="prev">${T("Vissza", "Back")}</button><button id="next" class="on4">${i === n - 1 ? T("Kezdjük!", "Let's start!") : T("Tovább", "Next")}</button></p>`;
  const el = st.at && document.querySelector(st.at);
  hole.className = el ? "" : "none";
  if (el) { document.querySelector(st.to || st.at)?.scrollIntoView({ block: "nearest" }); el.scrollIntoView({ block: "nearest" }); }
  const end = st.to && document.querySelector(st.to), a = el?.getBoundingClientRect(), z = end?.getBoundingClientRect() || a, W = innerWidth, H = innerHeight;
  const r = a && { left: Math.min(a.left, z.left), top: Math.min(a.top, z.top), right: Math.max(a.right, z.right), width: Math.max(a.right, z.right) - Math.min(a.left, z.left), height: Math.max(a.bottom, z.bottom) - Math.min(a.top, z.top) };
  if (el) Object.assign(hole.style, { left: r.left - 4 + "px", top: r.top - 4 + "px", width: r.width + 8 + "px", height: r.height + 8 + "px" });
  const bw = b.offsetWidth, bh = b.offsetHeight;
  let x = (W - bw) / 2, y = (H - bh) / 2;
  if (el) {
    y = Math.max(8, Math.min(r.top, H - bh - 8));
    if (r.left - bw - 14 >= 8) x = r.left - bw - 14; else if (r.right + 14 + bw <= W - 8) x = r.right + 14; else { x = W - bw - 16; y = H - bh - 16; }
  }
  b.style.left = x + "px"; b.style.top = y + "px";
  $("skip").onclick = endTour; $("next").onclick = () => (tourAt === n - 1 ? endTour() : (tourAt++, tourShow())); if ($("prev")) $("prev").onclick = () => { tourAt = Math.max(0, tourAt - 1); tourShow(); };
  for (const l of b.querySelectorAll("[data-lang]")) l.onclick = () => setLang(l.dataset.lang === "en");
}

// ---- footer, keys
// footer icons: plain one-colour marks, they take the colour of the other footer links
const ICON = {
  discord: "M13.55 3.04A13.2 13.2 0 0 0 10.29 2l-.4.82a12.2 12.2 0 0 0-3.78 0L5.7 2a13.2 13.2 0 0 0-3.26 1.04C.38 6.13-.18 9.14.1 12.1a13.3 13.3 0 0 0 4 2.02l.86-1.4a8.6 8.6 0 0 1-1.35-.65l.33-.26a9.5 9.5 0 0 0 8.12 0l.33.26c-.43.26-.88.47-1.35.65l.86 1.4a13.3 13.3 0 0 0 4-2.02c.34-3.43-.57-6.41-2.35-9.06zM5.35 10.3c-.79 0-1.43-.72-1.43-1.61s.63-1.62 1.43-1.62c.81 0 1.45.73 1.43 1.62 0 .89-.63 1.61-1.43 1.61zm5.3 0c-.79 0-1.43-.72-1.43-1.61s.63-1.62 1.43-1.62c.81 0 1.45.73 1.43 1.62 0 .89-.62 1.61-1.43 1.61z",
  github: "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z",
};
const iconLink = (url, name, tip) => `<a class="ficon" href="${url}" target="_blank" rel="noopener" title="${tip}" aria-label="${tip}"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="${ICON[name]}"/></svg></a>`;
function labels() {
  document.documentElement.lang = L.en ? "en" : "hu";
  $("foot").innerHTML = `<span title="${VERSION}">v${BOOT.version}</span> <a href="#" id="fhelp">? ${T("Súgó", "Help")}</a> <a href="#" id="gear">⚙ ${T("Beállítások", "Settings")}</a>${updateReady ? ` <span class="up" data-tip="${esc(T("Letöltve. Ha kilépsz a programból (tálca ikon, Quit), feltelepül.", "Downloaded. It is installed when you quit the program (tray icon, Quit)."))}">⬆ v${esc(updateReady)}</span>` : ""} <span class="ficons">${iconLink(DISCORD, "discord", T("Discord: kérdés, ötlet", "Discord: questions, ideas"))}${iconLink(ISSUES, "github", T("GitHub: hibajelentés", "GitHub: report a bug"))}</span> <a href="#" id="fclose">✕ ${T("Bezár", "Close")} (Esc)</a>`;
  $("fhelp").onclick = (e) => { e.preventDefault(); openHelp(); }; $("gear").onclick = (e) => { e.preventDefault(); openSettings("general"); }; $("fclose").onclick = (e) => { e.preventDefault(); closePanel(); };
  $("find").placeholder = T("Keresés minden itemtípusban, pl. ring life vagy essence", "Search every item type, e.g. ring life or essence");
  $("wintitle").textContent = T("Beállítások", "Settings"); $("helptitle").textContent = T("Súgó", "Help");
  $("winclose").textContent = $("helpclose").textContent = T("✕ Bezár", "✕ Close");
}
const closePanel = () => { $("panel").hidden = true; hideTip(); winKey = ""; hideWins(); place(); };
$("winclose").addEventListener("click", closeWins); $("helpclose").addEventListener("click", closeWins);
document.addEventListener("mousedown", (e) => { if ($("dirmenu") && !e.target.closest(".pickwrap")) $("dirmenu").hidden = true; });
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("dirmenu") && !$("dirmenu").hidden) return void ($("dirmenu").hidden = true);
  if (tourAt >= 0) endTour(); else if (!$("ask").hidden) $("ask").hidden = true; else if (!$("win").hidden || !$("helpwin").hidden) closeWins(); else closePanel();
});
$("find").addEventListener("input", () => { drawNav(); drawPage(); place(); });

loadRules(Object.values(DATA.slim.mods).map((m) => m.t));
MAP.load();
setupRules({ nameOf: (t) => NAME.Tablet[t] || nameOf(t), pool: (base) => A.tabletPool(base), anyPool: (t) => Object.values(DATA.slim.mods).find((m) => m.t === t)?.tx, col: (v) => col(v), note: () => testNote(), ask,
  redraw: () => drawSettings(), changed: () => { rescore(); drawSettings(); }, open: (kind) => { page = kind === "tablet" ? "Tablet" : "Waystone"; openSettings(page); }, /* page first: the rule to show stays marked */
  showText: (text, button) => copied(button, text, T("Ha szerinted más a jó, küldd el ezt Discordon vagy GitHubon.", "If you think otherwise, send this on Discord or GitHub.")) });

// ---- what the program sends: a copied item, the tray menu, updates, prices
async function checkUpdate() {
  say(T("Keresem a frissítést…", "Looking for an update…"));
  try { const v = await invoke("check_update_now"); say(v ? T(`Letöltöttem a ${v} verziót. Ha kilépsz a programból, feltelepül.`, `Version ${v} is downloaded. It is installed when you quit the program.`) : T("Ez a legfrissebb verzió.", "This is the latest version.")); }
  catch { say(T("Nem sikerült a frissítést keresni. Van internet?", "Could not look for an update. Is there internet?")); }
}
// the shared price file: the newer of the shipped and the downloaded one counts
function usePrices(json) {
  let list; try { list = JSON.parse(json); } catch { return false; }
  const good = Array.isArray(list) && list.length && list.every((x) => typeof x?.league === "string" && Number.isFinite(Date.parse(x.time)) && x.exPerDiv > 0 && x.div && typeof x.div === "object" && Object.values(x.div).every((v) => typeof v === "number" && v > 0));
  if (!good) return false;
  if (Date.parse(list[0].time) > Date.parse(DATA.prices[0].time)) { DATA.prices.splice(0, DATA.prices.length, ...list); setLeague(P.league); rescore(true); }
  return true;
}
async function refreshPrices(asked) {
  const msg = (t) => { if (!asked) return; pricemsg = t; if (settings && page === "general") drawGeneral(); };
  msg(T("Letöltöm…", "Downloading…"));
  try { if (!usePrices(await invoke("refresh_prices"))) throw 0; msg(T("Megvan, a legfrissebb árakkal számolok.", "Done, the latest prices are in use.")); }
  catch { msg(T("Most nem sikerült letölteni, a fenti időpont árai maradnak.", "Could not download now, the prices of the time above stay.")); }
}
function newItem(t) {
  if (!t) return;
  if (tourAt >= 0) { tourAt = -1; $("tour").hidden = true; write(TOUR, { seen: true }); }
  hideWins(); winKey = ""; go(t, true);
}
listen("item-text", (e) => { invoke("take_pending"); area = e.payload.area; newItem(e.payload.text); });
listen("open-settings", (e) => { if (tourAt < 0) { winKey = ""; openSettings("general"); if (e.payload) checkUpdate(); } });
listen("panel-hidden", () => { winKey = ""; });
listen("closed-outside", () => { $("panel").hidden = true; hideTip(); hideWins(); winKey = ""; });
listen("update-ready", (e) => { updateReady = e.payload; labels(); });
const tourOnce = () => { if (tourAt < 0 && !read(TOUR).seen) startTour(); };
applyTheme(); labels(); $("panel").hidden = true;
if (BOOT.prices) usePrices(BOOT.prices);
refreshPrices(false); setInterval(() => refreshPrices(false), 3600e3);
invoke("take_pending").then((t) => (t ? newItem(t) : tourOnce()));
