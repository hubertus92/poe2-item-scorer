import { createScorer } from "./engine/scorer.js";

const tauri = window.__TAURI__;
const $body = document.getElementById("body");
const $footL = document.getElementById("foot-l");
let scorer = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const scoreCls = (s) => (s < 4 ? "r" : s < 6 ? "y" : "g");
const cleanText = (s) => s.replace(/\(\d+(?:\.\d+)?-\d+(?:\.\d+)?\)/g, "").replace(/\s+/g, " ").trim();

async function load() {
  const j = async (f) => (await fetch(`data/${f}`)).json();
  const [data, slim, power] = await Promise.all([j("scoring_data.json"), j("mods_slim.json"), j("power_ref.json")]);
  scorer = createScorer(data, slim, power);
  $body.replaceChildren(el("div", "msg", "Ready. Hover an item and press the hotkey."));
}

function section(title, right) {
  const s = el("div", "sec");
  if (title) { const h = el("h4"); h.append(el("span", "", title)); if (right) h.append(el("span", "", right)); s.append(h); }
  return s;
}

export function render(r) {
  $body.replaceChildren();
  $footL.textContent = "";
  if (r.error) { $body.append(el("div", "msg", r.error)); return; }
  const it = r.item;

  const head = section();
  const hd = el("div", "head");
  const left = el("div");
  left.append(el("div", it.rarity === "Magic" ? "magic" : it.rarity === "Rare" ? "rare" : "normal", it.name || it.base || ""));
  left.lastChild.style.fontWeight = "600";
  left.append(el("div", "dim", [it.name ? it.base : "", it.baseClass, it.ilvl ? `ilvl ${it.ilvl}` : ""].filter(Boolean).join(" · ")));
  hd.append(left, el("div", `score ${scoreCls(r.score)}`, r.score.toFixed(1)));
  head.append(hd);
  if (r.lowData) head.append(el("div", "y", r.lowData));
  $body.append(head);

  const weakest = r.suggestion?.weakest;
  const mods = section("Mods", "pts");
  for (const m of r.mods) {
    const isWeak = m.text === weakest;
    const row = el("div", "mod" + (isWeak ? " weak" : ""));
    row.append(el("span", "t", m.tier ? `T${m.tier}` : "—"));
    const mid = el("div");
    const label = el("span", "", cleanText(m.text) + (m.fractured ? " (fractured)" : ""));
    mid.append(label);
    if (isWeak) mid.append(el("span", "r", "  ◄ weakest"));
    const bar = el("div", "bar"), fill = el("i");
    fill.style.width = Math.max(2, Math.min(100, (m.points / 2.0) * 100)) + "%";
    if (m.points <= 0.2) fill.style.background = "#c55";
    bar.append(fill); mid.append(bar);
    row.append(mid, el("span", "n " + (m.points >= 1.2 ? "g" : m.points <= 0.2 ? "r" : ""), m.points.toFixed(2)));
    mods.append(row);
  }
  for (const [g, n] of Object.entries(r.open || {})) {
    for (let i = 0; i < n; i++) {
      const row = el("div", "mod");
      row.append(el("span", "t", "—"), el("span", "dim", `(open ${g === "p" ? "prefix" : "suffix"})`), el("span", "n dim", ""));
      mods.append(row);
    }
  }
  $body.append(mods);

  const sg = r.suggestion;
  if (sg && sg.replacements.length) {
    const s = section(sg.weakest.startsWith("(open") ? `Fill ${sg.weakest.slice(1, -1)} with` : "Replace weakest mod with");
    const tbl = el("table");
    for (const c of sg.replacements) {
      const tr = el("tr"); tr.append(el("td", "", cleanText(c.text)));
      for (const t of c.tiers.slice(0, 3)) {
        const td = el("td", "n dim"); td.append(`T${t.tier} `, el("b", t === c.tiers[0] ? "g" : "", t.newScore.toFixed(1)));
        tr.append(td);
      }
      tbl.append(tr);
    }
    s.append(tbl); $body.append(s);
  }

  const b = section("Best builds");
  for (const x of r.topBuilds) b.append(el("span", "tag", `${x.build} ${x.score.toFixed(1)}`));
  $body.append(b);

  const parts = [`Base ${r.baseScore.toFixed(1)}/10`];
  if (r.power) parts.push(r.power.kind === "dps" ? `DPS ${r.power.value}${r.power.percentile != null ? ` (p${r.power.percentile})` : ""}` : `Defence${r.power.percentile != null ? ` p${r.power.percentile}` : ""}`);
  $footL.textContent = parts.join(" · ");
}

function onItemText(text) {
  if (!scorer) return;
  try { render(scorer.score(text)); } catch (e) { render({ error: "Could not read this item." }); console.error(e); }
}

const hide = () => tauri?.core.invoke("hide_panel");
window.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
window.addEventListener("blur", hide);
tauri?.event.listen("item-text", (e) => onItemText(e.payload));
window.__scoreText = onItemText; // used by tests
load().catch((e) => $body.replaceChildren(el("div", "msg", "Failed to load data: " + e)));
