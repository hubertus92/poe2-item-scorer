import { createScorer } from "./engine/scorer.js";
import { t, setLang } from "./i18n.js";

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
  const [data, slim, power, weights, targeted] = await Promise.all([j("scoring_data.json"), j("mods_slim.json"), j("power_ref.json"), j("mod_weights.json"), j("targeted.json")]);
  scorer = createScorer(data, slim, power, weights, targeted);
  $body.replaceChildren(el("div", "msg", t("ready")));
}

function section(title, right) {
  const s = el("div", "sec");
  if (title) { const h = el("h4"); h.append(el("span", "", title)); if (right) h.append(el("span", "", right)); s.append(h); }
  return s;
}

export function render(r) {
  $body.replaceChildren();
  $footL.textContent = "";
  if (r.error) {
    const k = ["notItem", "unique", "magic", "notRare", "noData"].includes(r.code) ? r.code : null;
    $body.append(el("div", "msg", k ? t(k) + (k === "noData" ? r.cls : "") : r.error));
    return;
  }
  const it = r.item;

  const head = section();
  const hd = el("div", "head");
  const left = el("div");
  left.append(el("div", it.rarity === "Magic" ? "magic" : it.rarity === "Rare" ? "rare" : "normal", it.name || it.base || ""));
  left.lastChild.style.fontWeight = "600";
  const sub = el("div", "dim", [it.name ? it.base : "", it.baseClass, it.ilvl ? `ilvl ${it.ilvl}` : ""].filter(Boolean).join(" · ") + "  ");
  if (it.baseClass !== "Jewel") sub.append(el("span", "tag", `${t("base")} ${r.baseBonus > 0 ? "+" : ""}${r.baseBonus.toFixed(1)}`));
  left.append(sub);
  hd.append(left, el("div", `score ${scoreCls(r.score)}`, r.score.toFixed(1)));
  head.append(hd);
  if (r.lowIlvl) head.append(el("div", "warn w-bad", "⚠ " + t("lowIlvl", { n: r.lowIlvl })));
  if (r.lowDataInfo) head.append(el("div", "y", t("lowData", { cls: r.lowDataInfo.cls, n: r.lowDataInfo.n })));
  const keys = r.mods.filter((m) => m.core > 0);
  if (keys.length >= 2) {
    const weak = r.mods.filter((m) => m.w < 0.15).length;
    const list = keys.map((m) => `${cleanText(m.text)} (T${m.tier || "?"})`).join(" + ");
    head.append(el("span", "keyline", t("keyMods", { n: keys.length, list }) + (weak ? t("held", { k: weak }) : "")));
  }
  $body.append(head);

  const weakest = r.suggestion?.replace?.weakest ?? (r.suggestion?.weakest.startsWith("(open") ? null : r.suggestion?.weakest);
  const mods = section(t("mods"), t("pts"));
  for (const m of r.mods) {
    const isWeak = m.text === weakest;
    const row = el("div", "mod" + (isWeak ? " weak" : m.desecrated ? " des" : m.crafted ? " cra" : m.fractured ? " fra" : "") + (m.core > 0 ? " key" : ""));
    row.append(el("span", "t", m.tier ? `T${m.tier}` : "—"));
    const mid = el("div");
    const label = el("span", "", (m.core > 0 ? "" : "") + cleanText(m.text) + (m.fractured ? ` (${t("fractured")})` : m.desecrated ? ` (${t("desecrated")})` : m.crafted ? ` (${t("crafted")})` : ""));
    if (m.core > 0) mid.append(el("span", "star", "★"));
    mid.append(label);
    if (isWeak) mid.append(el("span", "r", "  " + t("weakestTag")));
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
    for (let i = 0; i < n; i++) extra(t(g === "p" ? "openPrefix" : "openSuffix"), sign(r.openPts));
  const unrev = (it.unrevealed?.p || 0) + (it.unrevealed?.s || 0);
  for (let i = 0; i < unrev; i++) extra(t("unrevealed"), sign(r.unrevealedPts));
  if (r.coreBonus > 0) extra(t("coreRow"), sign(r.coreBonus), "");
  if (r.missPen > 0) extra(t("missRow", { m: r.missing.map(cleanText).join(", ") }), sign(-r.missPen), "");
  if (it.baseClass !== "Jewel") extra(t("baseRow", { b: it.base }), sign(r.baseBonus), "");
  if (r.buildBonus !== null) extra(t("buildBonus"), sign(r.buildBonus), "");
  else if (Math.abs(r.shrinkAdj) >= 0.05) extra(t("shrink"), sign(r.shrinkAdj));
  $body.append(mods);

  const sg = r.suggestion;
  const candTable = (title, reps, showSlot) => {
    const sec = section(title);
    const tbl = el("table");
    for (const c of reps) {
      const tr = el("tr"); const lab = el("td", "", cleanText(c.text));
      if (showSlot) lab.append(el("span", "dim", "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      if (c.target) lab.append(el("div", "dim bl", "↻ " + t("replaces") + cleanText(c.target)));
      if (c.builds && r.topBuilds.length > 1) { const bl = el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((b) => b.build).join(", ")); lab.append(bl); }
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
    if (sg.replacements.length) $body.append(candTable(t(isFill ? "fillTitle" : sg.anyTarget ? "replaceAnyTitle" : "replaceTitle"), sg.replacements, isFill));
    if (sg.both) {
      const bs = section();
      const line = el("div"); line.append(el("span", "dim", t("fillBoth")), sg.both.picks.map((p) => cleanText(p.text)).join(" + "), " → ", el("b", "g", sg.both.score.toFixed(1)));
      bs.append(line); $body.append(bs);
    }
    if (sg.replace) {
      const rs = candTable(t("replaceTitle"), sg.replace.replacements, false);
      rs.insertBefore(el("div", "dim", t("weakestLabel") + cleanText(sg.replace.weakest)), rs.children[1]);
      $body.append(rs);
    }
  }

  if (r.targeted) {
    const ts = section(t("targTitle"));
    for (const c of r.targeted) {
      const row = el("div", "trow");
      const top = el("div", "tline"); top.append(el("b", "", c.name), el("span", "dim", "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      const nums = el("span", "n dim"); nums.append(`${t("targAvg")} `, el("b", "", c.avg.toFixed(1)), ` · ${t("targBest")} `, el("b", "g", c.best.toFixed(1)));
      top.append(nums);
      row.append(top, el("div", "dim", cleanText(c.text)));
      row.append(el("div", "dim bl", t("targIf") + cleanText(c.removes) + " · " + t("targP", { p: Math.round(c.pImprove * 100) })));
      if (c.builds.length && r.topBuilds.length > 1) row.append(el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((x) => x.build).join(", ")));
      ts.append(row);
    }
    $body.append(ts);
  }

  if (r.desecrate) {
    const ds = section(t("desTitle"));
    for (const c of r.desecrate) {
      const row = el("div", "trow");
      const top = el("div", "tline"); top.append(el("b", "", c.parts.join(" + ")));
      const nums = el("span", "n dim"); nums.append(`${t("targAvg")} `, el("b", "", c.avg.toFixed(1)), ` · ${t("targBest")} `, el("b", "g", c.best.toFixed(1)));
      top.append(nums);
      row.append(top, el("div", "dim", t("desBest") + cleanText(c.text) + "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      row.append(el("div", "dim bl", c.removes ? t("desRem") + cleanText(c.removes) : t("desOpen")));
      if (c.builds.length && r.topBuilds.length > 1) row.append(el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((x) => x.build).join(", ")));
      ds.append(row);
    }
    $body.append(ds);
  }

  const b = section(t("bestBuilds"));
  for (const x of r.topBuilds) b.append(el("span", "tag", `${x.build} ${x.score.toFixed(1)}`));
  $body.append(b);

  const warns = [];
  const nF = r.mods.filter((m) => m.fractured).length, nD = r.mods.filter((m) => m.desecrated).length, nC = r.mods.filter((m) => m.crafted).length;
  if (it.corrupted) warns.push(["w-bad", t("corrupted")]);
  if (nF) warns.push(["w-fra", t("fractN", { n: nF })]);
  if (nD) warns.push(["w-good", t("desN", { n: nD })]);
  if (unrev) warns.push(["w-good", t("unrevN", { n: unrev })]);
  if (nC) warns.push(["w-good", t("craftN")]);
  if (warns.length) {
    const w = section(t("notes"));
    for (const [c, t] of warns) w.append(el("span", "warn " + c, t));
    $body.append(w);
  }

  const parts = [r.ref.build.startsWith("TYPE:") ? t("vs", { x: `${r.ref.build.slice(5).replace("_armour", "").replace("_", "/")} ${t("armour")} (${r.ref.n})` }) : t("vs", { x: r.ref.build === "ALL" ? t("allBuilds") : r.ref.build })];
  if (r.power) parts.push(r.power.kind === "dps" ? `DPS ${r.power.value}${r.power.percentile != null ? ` (p${r.power.percentile})` : ""}` : `${t("defence")}${r.power.percentile != null ? ` p${r.power.percentile}` : ""}`);
  $footL.textContent = parts.join(" · ");
}

function fitAndShow() {
  const app = document.getElementById("app");
  app.style.maxHeight = "none";
  const h = Math.ceil(app.offsetHeight);
  app.style.maxHeight = "";
  tauri?.core.invoke("show_fitted", { height: h });
}

let pendingText = null;
function onItemText(text) {
  if (!scorer) { pendingText = text; return; } // data still loading: render as soon as it is ready
  try { render(scorer.score(text)); } catch (e) { render({ error: t("readFail") }); console.error(e); }
  fitAndShow();
}

function applyOpacity(st) {
  document.body.style.opacity = String((st?.opacity ?? 100) / 100);
  setLang(st?.language);
  const g = document.getElementById("gear"); if (g) g.textContent = t("settings");
  document.getElementById("esc").textContent = t("esc");
}
tauri?.core.invoke("get_settings").then(applyOpacity).catch(() => {});
tauri?.event.listen("settings-changed", (e) => applyOpacity(e.payload));
document.getElementById("gear")?.addEventListener("click", () => tauri?.core.invoke("open_settings"));
const hide = () => tauri?.core.invoke("hide_panel");
window.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
window.addEventListener("blur", hide);
tauri?.event.listen("item-text", (e) => onItemText(e.payload));
window.__scoreText = onItemText; // used by tests
fetch("version.json").then((r) => r.json()).then((v) => { document.getElementById("ver").textContent = `v${v.version} (${v.build})`; }).catch(() => {});
load().then(async () => {
  // an item copied before this page was ready (event lost, or data still loading)
  let p = pendingText;
  if (!p) { try { p = await tauri?.core.invoke("take_pending"); } catch {} }
  pendingText = null;
  if (p) onItemText(p);
}).catch((e) => $body.replaceChildren(el("div", "msg", t("loadFail") + e)));
