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
  const sub = el("div", "dim", [it.name ? it.base : "", it.baseClass, it.ilvl ? `ilvl ${it.ilvl}` : ""].filter(Boolean).join(" · ") + "  ");
  sub.append(el("span", "tag", `Base ${r.baseBonus > 0 ? "+" : ""}${r.baseBonus.toFixed(1)}`));
  left.append(sub);
  hd.append(left, el("div", `score ${scoreCls(r.score)}`, r.score.toFixed(1)));
  head.append(hd);
  if (r.lowData) head.append(el("div", "y", r.lowData));
  $body.append(head);

  const weakest = r.suggestion?.replace?.weakest ?? (r.suggestion?.weakest.startsWith("(open") ? null : r.suggestion?.weakest);
  const mods = section("Mods", "pts");
  for (const m of r.mods) {
    const isWeak = m.text === weakest;
    const row = el("div", "mod" + (isWeak ? " weak" : m.desecrated ? " des" : m.crafted ? " cra" : m.fractured ? " fra" : ""));
    row.append(el("span", "t", m.tier ? `T${m.tier}` : "—"));
    const mid = el("div");
    const label = el("span", "", cleanText(m.text) + (m.fractured ? " (fractured)" : m.desecrated ? " (desecrated)" : m.crafted ? " (crafted)" : ""));
    mid.append(label);
    if (isWeak) mid.append(el("span", "r", "  ◄ weakest"));
    const bar = el("div", "bar"), fill = el("i");
    fill.style.width = Math.max(2, Math.min(100, (m.points / 2.0) * 100)) + "%";
    if (m.points <= 0.2) fill.style.background = "#c55";
    bar.append(fill); mid.append(bar);
    row.append(mid, el("span", "n " + (m.points >= 1.2 ? "g" : m.points <= 0.2 ? "r" : ""), m.points.toFixed(2)));
    mods.append(row);
  }
  const sign = (x) => (x > 0 ? "+" : "") + x.toFixed(2);
  const extra = (label, val, dimCls = "dim") => {
    const row = el("div", "mod");
    row.append(el("span", "t", "—"), el("span", dimCls, label), el("span", "n " + dimCls, val));
    mods.append(row);
  };
  for (const [g, n] of Object.entries(r.open || {}))
    for (let i = 0; i < n; i++) extra(`(open ${g === "p" ? "prefix" : "suffix"})`, sign(r.openPts));
  const unrev = (it.unrevealed?.p || 0) + (it.unrevealed?.s || 0);
  for (let i = 0; i < unrev; i++) extra("(unrevealed desecrated)", sign(r.unrevealedPts));
  extra(`Base (${it.base})`, sign(r.baseBonus), "");
  if (r.buildBonus !== null) extra("Build bonus (fits a top build)", sign(r.buildBonus), "");
  else if (Math.abs(r.shrinkAdj) >= 0.05) extra("Small-build correction", sign(r.shrinkAdj));
  $body.append(mods);

  const sg = r.suggestion;
  const candTable = (title, reps, showSlot) => {
    const sec = section(title);
    const tbl = el("table");
    for (const c of reps) {
      const tr = el("tr"); const lab = el("td", "", cleanText(c.text));
      if (showSlot) lab.append(el("span", "dim", c.gen === "p" ? "  prefix" : "  suffix"));
      if (c.builds && r.topBuilds.length > 1) { const bl = el("div", "dim bl", c.builds.length === r.topBuilds.length ? "all top builds" : c.builds.map((b) => b.build).join(", ")); lab.append(bl); }
      tr.append(lab);
      for (const t of c.tiers.slice(0, 3)) {
        const td = el("td", "n dim"); td.append(`T${t.tier} `, el("b", t === c.tiers[0] ? "g" : "", t.newScore.toFixed(1)));
        tr.append(td);
      }
      tbl.append(tr);
    }
    sec.append(tbl);
    return sec;
  };
  if (sg) {
    const isFill = sg.weakest.startsWith("(open");
    if (sg.replacements.length) $body.append(candTable(isFill ? "Fill open slot – best results:" : "Replace the weakest mod – best results:", sg.replacements, isFill));
    if (sg.both) {
      const bs = section();
      const line = el("div"); line.append(el("span", "dim", "Fill both: "), sg.both.picks.map((p) => cleanText(p.text)).join(" + "), " → ", el("b", "g", sg.both.score.toFixed(1)));
      bs.append(line); $body.append(bs);
    }
    if (sg.replace) {
      const rs = candTable("Replace the weakest mod – best results:", sg.replace.replacements, false);
      rs.insertBefore(el("div", "dim", `weakest: ${cleanText(sg.replace.weakest)}`), rs.children[1]);
      $body.append(rs);
    }
  }

  const b = section("Best builds");
  for (const x of r.topBuilds) b.append(el("span", "tag", `${x.build} ${x.score.toFixed(1)}`));
  $body.append(b);

  const warns = [];
  const nF = r.mods.filter((m) => m.fractured).length, nD = r.mods.filter((m) => m.desecrated).length, nC = r.mods.filter((m) => m.crafted).length;
  if (it.corrupted) warns.push(["w-bad", "Corrupted – cannot be modified"]);
  if (nF) warns.push(["w-fra", `Has ${nF} fractured mod${nF > 1 ? "s" : ""} – cannot be changed`]);
  if (nD) warns.push(["w-good", `Already desecrated (${nD} mod${nD > 1 ? "s" : ""})`]);
  if (unrev) warns.push(["w-good", `${unrev} unrevealed desecrated mod${unrev > 1 ? "s" : ""}`]);
  if (nC) warns.push(["w-good", `Forgemastered / crafted mod${nC > 1 ? "s" : ""}`]);
  if (warns.length) {
    const w = section("Notes");
    for (const [c, t] of warns) w.append(el("span", "warn " + c, t));
    $body.append(w);
  }

  const parts = [r.ref.build.startsWith("TYPE:") ? `vs. ${r.ref.build.slice(5).replace("_armour", "").replace("_", "/")} armour (${r.ref.n})` : `vs. ${r.ref.build === "ALL" ? "all builds" : r.ref.build}`];
  if (r.power) parts.push(r.power.kind === "dps" ? `DPS ${r.power.value}${r.power.percentile != null ? ` (p${r.power.percentile})` : ""}` : `Defence${r.power.percentile != null ? ` p${r.power.percentile}` : ""}`);
  $footL.textContent = parts.join(" · ");
}

function fitAndShow() {
  const app = document.getElementById("app");
  app.style.maxHeight = "none";
  const h = Math.ceil(app.offsetHeight);
  app.style.maxHeight = "";
  tauri?.core.invoke("show_fitted", { height: h });
}

function onItemText(text) {
  if (!scorer) return;
  try { render(scorer.score(text)); } catch (e) { render({ error: "Could not read this item." }); console.error(e); }
  fitAndShow();
}

function applyOpacity(st) { document.body.style.opacity = String((st?.opacity ?? 100) / 100); }
tauri?.core.invoke("get_settings").then(applyOpacity).catch(() => {});
tauri?.event.listen("settings-changed", (e) => applyOpacity(e.payload));
document.getElementById("gear")?.addEventListener("click", () => tauri?.core.invoke("open_settings"));
const hide = () => tauri?.core.invoke("hide_panel");
window.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
window.addEventListener("blur", hide);
tauri?.event.listen("item-text", (e) => onItemText(e.payload));
window.__scoreText = onItemText; // used by tests
fetch("version.json").then((r) => r.json()).then((v) => { document.getElementById("ver").textContent = "build " + v.build; }).catch(() => {});
load().catch((e) => $body.replaceChildren(el("div", "msg", "Failed to load data: " + e)));
