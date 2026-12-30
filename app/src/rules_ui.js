// The settings page of the tablet and waystone rules: rows with a switch, edited in place
import { RULES as TABLET, TABLET_BASES, onBase, GOOD } from "./tablet.js";
import { RULES as MAP, STATS, comboName } from "./map.js";
import { L } from "./i18n.js";

const T = (hu_, en) => (L.en ? en : hu_);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (v) => (L.en ? String(v) : String(v).replace(".", ","));
const SHORT = { MapMonsterRarityIncrease: "Monster Rarity", MapMonsterEffectiveness: "Effectiveness", MapDroppedItemRarityIncrease: "Item Rarity", MapAdditionalModifier: "Random Modifier",
  ExpeditionChanceForVerisiumRemnant: "Verisium Remnant", RitualAdditionalReroll: "Ritual reroll", DeliriumAdditionalShardsChance: "Mirror Shards", DeliriumDoodadsIncrease: "Fracturing Mirrors",
  AbyssExtraModifiers: "Abyssal Modifiers", AbyssDepthsChance: "Depths", BreachAdditionalRares: "Breach Rare Monsters", BreachRareMonsterPotency: "Rare Breach Effectiveness",
  BreachHivebloodQuantity: "Hiveblood", BreachWombgiftQuantity: "Wombgifts", IncursionTokenChance: "Crystal", MapRarePackIncrease: "Rare Monsters", MapDroppedMapsIncrease: "Waystones",
  RitualOmenChance: "Omen chance", MapDroppedGoldIncrease: "Gold", MapPackSizeIncrease: "Pack Size" };
export const goodLabel = () => T("Monster Rarity, Effectiveness vagy Item Rarity (10%+)", "Monster Rarity, Effectiveness or Item Rarity (10%+)");

// set by the app: names, the mods of a base, colours, redraw, question box, text box
let X;
export const setupRules = (ctx) => { X = ctx; };
const view = { base: TABLET_BASES.includes("Irradiated Tablet") ? "Irradiated Tablet" : TABLET_BASES[0], magic: false, tier: 15, edit: null, hl: null };

const modName = (type) => SHORT[type] || X.nameOf(type) || type;
const percent = (type) => /%/.test(X.pool(view.base).get(type)?.[0]?.tx ?? X.anyPool(type) ?? "");
const least = (type, v) => (v === undefined ? "" : `${v}${percent(type) ? "%" : ""}+`);
export const tabletName = (c) => c.need.map((n) => (n === "good" ? goodLabel() : [modName(n[0]), least(n[0], n[1])].filter(Boolean).join(" "))).join(" + ");
export const mapName = (c) => comboName(c);
const chip = (name, value) => `<span class="chip2">${esc(name)}${value ? ` <b>${esc(value)}</b>` : ""}</span>`;
const chips = (kind, c) => (kind === "tablet"
  ? c.need.map((n) => (n === "good" ? chip(goodLabel()) : chip(modName(n[0]), least(n[0], n[1]))))
  : [...Object.entries(c.need).map(([k, v]) => chip(STATS[k][0], `${v}%+`)), ...(c.mods ? [chip(`${c.mods} mod`)] : [])]).join('<span class="dim">+</span>');

const store = (kind) => (kind === "tablet" ? TABLET : MAP);
const shown = (kind) => store(kind).all().filter((c) => (kind === "tablet" ? onBase(c, view.base) && !!c.magic === view.magic : c.tier === view.tier)).sort((a, b) => b.score - a.score);
const newId = () => "own-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e4);
const draftOf = (c) => structuredClone({ ...c, def: undefined });
const blank = (kind) => (kind === "tablet" ? { id: newId(), base: view.base, magic: view.magic, need: [], score: 5 } : { id: newId(), tier: view.tier, need: {}, mods: 0, score: 5 });

// from the score panel: show a rule, or start one from the item
export function showRule(kind, c) {
  if (kind === "tablet") { view.base = c.base === "Any Tablet" ? view.base : c.base; view.magic = !!c.magic; } else view.tier = c.tier;
  view.edit = null; view.hl = c.id; X.open(kind);
}
export function newRule(kind, from) {
  Object.assign(view, kind === "tablet" ? { base: from.base, magic: from.magic } : { tier: from.tier });
  view.edit = { ...blank(kind), ...from }; view.hl = view.edit.id; X.open(kind);
}
export const closeEdit = () => { view.edit = null; view.hl = null; };

function ruleText(kind, c) {
  const at = kind === "tablet" ? `Tablet, ${c.base}${c.magic ? " (magic)" : ""}` : `Waystone T${c.tier}`, name = kind === "tablet" ? tabletName : mapName;
  if (!c.ours) return `${at}: ${T("saját szabály", "own rule")}: ${name(c)} = ${num(c.score)}${c.off ? T(", kikapcsolva", ", off") : ""}`;
  const changed = name(c) !== name(c.def) ? ` → ${name(c)}` : "";
  return `${at}: ${name(c.def)}${changed}: ${num(c.def.score)}${c.score !== c.def.score ? ` → ${num(c.score)}` : ""}${c.off ? T(", kikapcsolva", ", off") : ""}`;
}
const isChanged = (kind, c) => c.ours && (c.score !== c.def.score || JSON.stringify(c.need) !== JSON.stringify(c.def.need) || c.mods !== c.def.mods);

function row(kind, c) {
  const badge = c.off ? `<span class="dim">${T("kikapcsolva", "off")}</span>` : !c.ours ? `<span class="badge own2">${T("saját", "own")}</span>` : isChanged(kind, c) ? `<span class="badge">${T("átírva, alap", "changed, default")}: ${num(c.def.score)}</span>` : "";
  const every = c.base === "Any Tablet" ? `<span class="dim">${T("minden base", "every base")}</span>` : "";
  return `<div class="rule${c.off ? " isoff" : ""}${view.hl === c.id ? " hl" : ""}" data-rule="${c.id}"><button class="sw${c.off ? "" : " on"}" data-sw="${c.id}" role="switch" aria-checked="${!c.off}" title="${c.off ? T("Bekapcsolás", "Switch on") : T("Kikapcsolás", "Switch off")}"><i></i></button><div class="chips">${chips(kind, c)}${every}</div>${badge}<b class="pts" style="color:${X.col(c.score)}">${num(c.score)}</b><button data-edit="${c.id}">${T("Átírom", "Edit")}</button></div>`;
}

// the mods a tablet rule may hold: those that roll on the base, "any tablet" rules only those that roll on all
function options(d) {
  const bases = d.base === "Any Tablet" ? TABLET_BASES : [d.base], first = X.pool(bases[0]);
  return [...first].filter(([t]) => bases.every((b) => X.pool(b).has(t))).map(([type, l]) => ({ type, g: l[0].g, name: modName(type) })).sort((a, b) => a.name.localeCompare(b.name));
}
const sideOf = (n, opts) => (n === "good" ? "p" : n ? opts.find((o) => o.type === n[0])?.g : null);
const room = (d, opts, i) => { const left = { p: d.magic ? 1 : 2, s: d.magic ? 1 : 2 }; d.need.forEach((n, k) => { const g = k !== i && sideOf(n, opts); if (g) left[g]--; }); return left; };

function editor(kind, d) {
  const all = store(kind).all(), now = all.find((c) => c.id === d.id), def = now?.ours ? now.def : null, isNew = !now;
  let body = "";
  if (kind === "tablet") {
    const opts = options(d), used = new Set(d.need.map((n) => (n === "good" ? n : n?.[0])));
    body = d.need.map((n, i) => {
      const cur = n === "good" ? "good" : n?.[0] || "", left = room(d, opts, i);
      const opt = (value, name, g) => `<option value="${value}"${cur === value ? " selected" : ""}${cur !== value && (used.has(value) || !left[g]) ? " disabled" : ""}>${esc(name)}</option>`;
      const group = (g, label) => `<optgroup label="${label}">${g === "p" ? opt("good", goodLabel(), "p") : ""}${opts.filter((o) => o.g === g).map((o) => opt(o.type, o.name, g)).join("")}</optgroup>`;
      return `<div class="cond"><select data-mod="${i}"><option value="">${T("Válassz modot…", "Choose a mod…")}</option>${group("p", "Prefix")}${group("s", "Suffix")}</select>`
        + (n && n !== "good" ? `<span class="dim">${T("legalább", "at least")}</span><input type="number" min="0" data-min="${i}" value="${n[1] ?? ""}" placeholder="–"><span class="dim unit">${percent(n[0]) ? "%" : ""}</span>` : "<span></span><span></span><span></span>")
        + `<button data-del="${i}" title="${T("Mod törlése", "Remove the mod")}">✕</button></div>`;
    }).join("");
    const left = room(d, opts, -1);
    if (d.need.every(Boolean) && (left.p || left.s)) body += `<button data-add>${d.need.length ? T("+ Még egy mod", "+ Another mod") : T("+ Mod", "+ Mod")}</button>`;
  } else {
    body = Object.entries(STATS).map(([k, [name]]) => `<div class="cond"><span>${name}</span><span class="dim">${T("legalább", "at least")}</span><input type="number" min="0" data-stat="${k}" value="${d.need[k] ?? ""}" placeholder="–"><span class="dim unit">%</span><span></span></div>`).join("")
      + `<label class="same"><input type="checkbox" data-eight${d.mods ? " checked" : ""}> ${T("Legyen rajta 8 mod", "It must have 8 mods")}</label>`;
  }
  const back = def && isChanged(kind, now) ? `<button data-back>${T("Vissza az alapra", "Back to default")} (${esc(kind === "tablet" ? tabletName(def) : mapName(def))}, ${num(def.score)} ${T("pont", "points")})</button>` : now && !def ? `<button data-remove>${T("Törlés", "Delete")}</button>` : "<span></span>";
  return `<div class="ruleedit" data-rule="${d.id}"><div><b>${isNew ? T("Új szabály", "New rule") : T("Szabály átírása", "Edit the rule")}</b> <span class="dim">· ${kind === "tablet" ? T("akkor számít, ha mindegyik mod rajta van", "it counts when all of the mods are on it") : T("akkor számít, ha mindegyik feltétel teljesül", "it counts when all of the conditions are met")}</span></div>${body}`
    + `<div class="ptsrow"><span>${T("Pont", "Points")}</span><button data-score="-0.5">−</button><b class="pts" style="color:${X.col(d.score)}">${num(d.score)}</b><button data-score="0.5">+</button></div><div class="need" data-err hidden></div>`
    + `<div class="foot2">${back}<span><button data-cancel>${T("Mégse", "Cancel")}</button> <button class="on4" data-save>${T("Mentés", "Save")}</button></span></div></div>`;
}

export function rulesPage(kind) {
  const box = document.createElement("div"), s = store(kind), list = shown(kind), d = view.edit, fresh = d && !list.some((c) => c.id === d.id);
  const pick = (label, on, data) => `<button ${data}${on ? ' class="on4"' : ""}>${label}</button>`;
  const top = kind === "tablet"
    ? `<div class="pick"><span>${TABLET_BASES.map((b) => pick(b.replace(" Tablet", ""), view.base === b, `data-base="${b}"`)).join("")}</span><span>${pick("Rare", !view.magic, 'data-magic="0"')}${pick("Magic", view.magic, 'data-magic="1"')}</span></div>`
    : `<div class="pick"><span>${[15, 16].map((t) => pick(`Tier ${t}`, view.tier === t, `data-tier="${t}"`)).join("")}</span></div>`;
  box.innerHTML = X.note() + `<h4>${kind === "tablet" ? T("Tablet szabályok", "Tablet rules") : T("Waystone szabályok", "Waystone rules")}</h4><div class="sub">${kind === "tablet"
    ? T("A tablet annyi pontot kap, amennyit a legmagasabb pontú illő szabály ad; a magas roll és a szabad hely adhat még egy kicsit. A mi szabályaink csak kiindulópontok: írd át, kapcsold ki őket, vagy vegyél fel sajátot.", "A tablet gets the score of the highest rule that fits it; high rolls and a free slot may add a little. Our rules are only a starting point: edit them, switch them off, or add your own.")
    : T("A map annyi pontot kap, amennyit a legmagasabb pontú illő szabály ad. Csak a map tetején lévő számok és a modok száma számít. A mi szabályaink csak kiindulópontok: írd át, kapcsold ki őket, vagy vegyél fel sajátot.", "A map gets the score of the highest rule that fits it. Only the numbers at the top of the map and the number of mods count. Our rules are only a starting point: edit them, switch them off, or add your own.")}</div>${top}`
    + list.map((c) => (d?.id === c.id ? editor(kind, d) : row(kind, c))).join("") + (fresh ? editor(kind, d) : "")
    + `<div class="foot2"><button class="on4" data-new>${T("+ Új szabály", "+ New rule")}</button><span><button data-reset>${T("Az alap szabályok vissza", "Restore the default rules")}</button> <button data-copy>${T("Változtatásaim szövegként", "My changes as text")}</button></span></div>`
    + `<div class="sum dim">${kind === "tablet" ? T("Ha egyik szabály sem illik rá: legfeljebb 3,5 pont (szabad hellyel 4,9; magic tableten 4). 10 use alatt: legfeljebb 2 pont.", "If no rule fits: 3.5 points at most (4.9 with a free slot; 4 on a magic tablet). Under 10 uses: 2 points at most.") : T("Ha egyik szabály sem illik rá: legfeljebb 3,5 pont, aszerint, mennyire van közel egyhez.", "If no rule fits: 3.5 points at most, by how close it is to one.")}</div>`;
  const on = (sel, fn, ev = "click") => { for (const e of box.querySelectorAll(sel)) e.addEventListener(ev, () => fn(e)); };
  const draw = () => X.redraw(), go = () => { closeEdit(); draw(); };
  on("[data-base]", (e) => { view.base = e.dataset.base; go(); });
  on("[data-magic]", (e) => { view.magic = e.dataset.magic === "1"; go(); });
  on("[data-tier]", (e) => { view.tier = +e.dataset.tier; go(); });
  on("[data-sw]", (e) => { s.toggle(e.dataset.sw); X.changed(); });
  on("[data-edit]", (e) => { view.edit = draftOf(s.all().find((c) => c.id === e.dataset.edit)); view.hl = null; draw(); });
  on("[data-new]", () => { view.edit = blank(kind); if (kind === "tablet") view.edit.need = [null]; view.hl = view.edit.id; draw(); });
  on("[data-reset]", () => X.ask(T("Visszaállítod az összes alap szabályt ezen a fülön? A saját szabályaid megmaradnak.", "Restore all default rules on this page? Your own rules stay."), T("Visszaállítás", "Restore"), () => { s.resetOurs(); closeEdit(); X.changed(); }));
  on("[data-copy]", (e) => X.showText(s.all().filter((c) => !c.ours || c.off || isChanged(kind, c)).map((c) => ruleText(kind, c)).join("\n") || T("Nincs változtatás.", "No changes."), e));
  // the edited or shown rule must be in sight, also at the end of a long list
  queueMicrotask(() => box.querySelector(".ruleedit, .rule.hl")?.scrollIntoView({ block: "nearest" }));
  if (!d) return box;
  on("[data-mod]", (e) => { const i = +e.dataset.mod; d.need[i] = e.value === "good" ? "good" : e.value ? [e.value] : null; draw(); }, "change");
  on("[data-min]", (e) => { const n = d.need[+e.dataset.min]; if (+e.value > 0) n[1] = +e.value; else n.length = 1; }, "input");
  on("[data-del]", (e) => { d.need.splice(+e.dataset.del, 1); draw(); });
  on("[data-add]", () => { d.need.push(null); draw(); });
  on("[data-stat]", (e) => { if (+e.value > 0) d.need[e.dataset.stat] = Math.round(+e.value); else delete d.need[e.dataset.stat]; }, "input");
  on("[data-eight]", (e) => { d.mods = e.checked ? 8 : 0; }, "change");
  on("[data-score]", (e) => { d.score = Math.max(0, Math.min(10, d.score + +e.dataset.score)); draw(); });
  on("[data-cancel]", go);
  on("[data-back]", () => { s.remove(d.id); closeEdit(); X.changed(); });
  on("[data-remove]", () => { s.remove(d.id); closeEdit(); X.changed(); });
  on("[data-save]", () => {
    const rule = { ...d, ...(kind === "tablet" ? { need: d.need.filter(Boolean) } : {}) }, err = box.querySelector("[data-err]");
    delete rule.def;
    if (kind === "tablet" ? !rule.need.length : !Object.keys(rule.need).length && !rule.mods) { err.textContent = kind === "tablet" ? T("Válassz legalább egy modot.", "Choose at least one mod.") : T("Adj meg legalább egy feltételt.", "Give at least one condition."); err.hidden = false; return; }
    // the order of a map rule's numbers is always the same
    if (kind === "map") rule.need = Object.fromEntries(Object.keys(STATS).filter((k) => rule.need[k]).map((k) => [k, rule.need[k]]));
    s.save(rule); view.edit = null; view.hl = rule.id; X.changed();
  });
  return box;
}
