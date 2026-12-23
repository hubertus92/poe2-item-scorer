import { createScorer } from "./engine/scorer.js";
import { t, setLang, getLang } from "./i18n.js";
import { renderHelp } from "./help.js";

const tauri = window.__TAURI__;
const $body = document.getElementById("body");
const $footL = document.getElementById("foot-l");
let scorer = null;
let layout = "merged";
let leagueId = "conquerorsofwraeclast";

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const scoreCls = (s) => (s < 4 ? "r" : s < 6 ? "y" : "g");
const rangeText = (s) => s.replace(/\s+/g, " ").trim(); // keeps the "(a-b)" tier ranges
// colour of a predicted score next to the score now, as shown (one decimal): green = better, red = worse, plain = same
const cmpCls = (score, now) => { const d = Math.round(score * 10) - Math.round(now * 10); return d > 0 ? "g" : d < 0 ? "r" : ""; };
// one line per tier: number, mod text with its range highlighted, score with that tier
const tierRow = (tier, text, score, now) => {
  const l = el("div", "tier"), mid = el("span", "tt");
  for (const part of rangeText(text || "").split(/(\+?\(-?[\d.]+--?[\d.]+\)%?)/)) if (part) mid.append(/^\+?\(/.test(part) ? el("b", "rg", part) : part);
  l.append(el("span", "tn", "T" + tier), mid, el("b", "ts " + cmpCls(score, now), score.toFixed(1)));
  return l;
};
const cleanText = (s) => s.replace(/\(\d+(?:\.\d+)?-\d+(?:\.\d+)?\)/g, "").replace(/\s+/g, " ").trim();

async function load() {
  const j = async (f) => (await fetch(`data/${f}`)).json();
  const [data, slim, power, weights, targeted, special] = await Promise.all([j("scoring_data.json"), j("mods_slim.json"), j("power_ref.json"), j("mod_weights.json"), j("targeted.json"), j("special_mods.json")]);
  leagueId = data.league || leagueId;
  if (data.date) document.getElementById("data-date").textContent = ` (${data.date})`;
  scorer = createScorer(data, slim, power, weights, targeted, special);
  $body.replaceChildren(el("div", "msg", t("ready")));
}

const LORD_CLS = new Set(["Bow", "Crossbow", "Dagger", "Staff", "Wand", "Sceptre", "Spear", "Talisman", "One Hand Mace", "One Hand Sword", "Two Hand Mace", "Two Hand Sword", "Quiver"]);
const boneName = (c) => (["Ring", "Amulet", "Belt"].includes(c) ? "Collarbone" : c === "Jewel" ? "Cranium" : c === "Quiver" || LORD_CLS.has(c) ? "Jawbone" : "Rib");

// poe.ninja build page for a "Class / Skill" label; spirit-gem (minion) skills use the spiritgems filter
const SPIRIT_GEMS = new Set(["Ravenous Swarm", "Skeletal Storm Mage", "Wild Protector"]);
function ninjaUrl(build) {
  const [cls, skill] = build.split(" / ");
  const q = (x) => encodeURIComponent(x).replace(/%20/g, "+");
  return `https://poe.ninja/poe2/builds/${leagueId}?class=${q(cls)}&${SPIRIT_GEMS.has(skill) ? "spiritgems" : "skills"}=${q(skill || "")}`;
}
function openUrl(url) {
  const o = tauri?.opener;
  if (o?.openUrl) o.openUrl(url).catch(() => {});
  else window.open(url, "_blank", "noopener");
}

function section(title, right) {
  const s = el("div", "sec");
  if (title) { const h = el("h4"); h.append(el("span", "", title)); if (right) h.append(el("span", "", right)); s.append(h); }
  return s;
}

let lastResult = null;
// Per-build view: the panel scored for one build. The item's normal result is kept for "Back".
let itemText = "", mainResult = null, listOpen = false;
function showBuild(build) {
  render(build ? scorer.score(itemText, { build }) : mainResult);
  $body.scrollTop = 0;
  fitAndShow();
}
function showHelp() {
  $body.replaceChildren(renderHelp(getLang(), el, t("helpBack"), () => { if (lastResult) render(lastResult); else $body.replaceChildren(el("div", "msg", t("ready"))); fitAndShow(); }, openUrl));
  $footL.textContent = "";
  fitAndShow();
}

export function render(r) {
  lastResult = r;
  $body.replaceChildren();
  $footL.textContent = "";
  if (r.error) {
    const k = ["notItem", "notRare", "noData", "unidentified", "lowIlvl"].includes(r.code) ? r.code : null;
    $body.append(el("div", "msg", k ? t(k, { cls: r.cls || "", n: r.item?.ilvl, min: r.min }) : r.error));
    return;
  }
  const it = r.item;

  // what the score is measured against: the best build, the one picked from the list, or everybody when no build has enough data
  const attrName = r.ref.attr?.replace("_armour", "").split("_").map((a) => ({ str: "Strength", dex: "Dexterity", int: "Intelligence" })[a]).join("/");
  const onBuild = r.ref.build !== "ALL";
  const bar = el("div", "bview"), name = el("div");
  const what = el("b", "", onBuild ? r.ref.build : attrName ? t("bvType", { n: r.ref.n, a: attrName }) : t("allBuilds"));
  if (onBuild) {
    const link = el("a", "blinkout", " ↗");
    link.title = t("buildTip");
    link.addEventListener("click", () => openUrl(ninjaUrl(r.ref.build)));
    what.append(link);
  }
  name.append(el("div", "dim", r.focus ? t("bvFor", { n: r.focus.n }) : t(onBuild ? "bvBest" : "bvAgainst")), what);
  bar.append(name);
  if (r.focus) {
    const back = el("a", "bback", t("bvBack"));
    back.addEventListener("click", () => showBuild(null));
    bar.append(back);
  }
  $body.append(bar);
  const head = section();
  const hd = el("div", "head");
  const left = el("div");
  left.append(el("div", it.rarity === "Magic" ? "magic" : it.rarity === "Rare" ? "rare" : "normal", it.name || it.base || ""));
  left.lastChild.style.fontWeight = "600";
  const sub = el("div", "dim", [it.name ? it.base : "", it.baseClass, it.ilvl ? `ilvl ${it.ilvl}` : ""].filter(Boolean).join(" · ") + "  ");
  if (it.baseClass !== "Jewel") sub.append(el("span", "tag", `${t("base")} ${r.baseBonus >= 0.05 ? "+" : ""}${r.baseBonus.toFixed(1).replace("-0.0", "0.0")}`));
  for (const g of ["p", "s"]) if (r.open?.[g] > 0) sub.append(el("span", "tag opn", t(g === "p" ? "tagOpenP" : "tagOpenS", { n: r.open[g] })));
  left.append(sub);
  if (r.slots && (r.slots[0] !== 3 || r.slots[1] !== 3) && !r.special?.length)
    left.append(el("div", "dim", t("specialBase", { p: r.slots[0], s: r.slots[1] })));
  const scoreEl = el("div", `score ${scoreCls(r.score)}`, r.score.toFixed(1));
  if (r.special?.length) {
    const st = el("span", "spstar", "★");
    st.title = t("spTip") + "\n" + r.special.map((m) => "• " + cleanText(m.text)).join("\n");
    scoreEl.prepend(st);
  }
  hd.append(left, scoreEl);
  head.append(hd);
  if (r.lowDataInfo) head.append(el("div", "y", t("lowData", { cls: r.lowDataInfo.cls, n: r.lowDataInfo.n })));
  // one yellow note at a time: "uncertain score" says more than the one about unknown weights
  if (r.uncertain) head.append(el("div", "y note", t("uncertain", { list: r.uncertain.map(cleanText).join(", ") })));
  else if (r.weightsUnknown) head.append(el("div", "y note", r.weightsUnknown === "all" ? t("weightsUnknown", { cls: r.item.baseClass }) : t("weightsUnknownMods", { list: r.weightsUnknown.map(cleanText).join(", ") })));
  if (r.special?.length) head.append(el("div", "dim note", t("spScore")));
  const keys = r.mods.filter((m) => m.core > 0);
  if (keys.length >= 2) {
    const weak = r.mods.filter((m) => m.w < 0.15 && !m.wantedBy && m.rarity === null).length;
    const list = keys.map((m) => `${cleanText(m.text)} (T${m.tier || "?"})`).join(" + ");
    head.append(el("span", "keyline", t("keyMods", { n: keys.length, list }) + (weak ? t("held", { k: weak }) : "")));
  }
  $body.append(head);

  const weakest = r.reveal ? null : r.suggestion?.replace?.weakest ?? (r.suggestion?.weakest.startsWith("(open") ? null : r.suggestion?.weakest);
  const marked = weakest && r.weakestMod; // nothing is marked when other builds want every mod
  const mods = section(t("mods"), t("pts"));
  const modRows = [], openRows = { p: [], s: [] };
  for (const m of r.mods) {
    const isWeak = !!marked && m.text === weakest;
    const row = el("div", "mod" + (isWeak ? " weak" : m.desecrated ? " des" : m.crafted ? " cra" : m.fractured ? " fra" : "") + (m.core > 0 ? " key" : ""));
    row.append(el("span", "t", (m.tier ? `T${m.tier}` : "—") + (m.gen ? ` ${m.gen === "p" ? "P" : "S"}` : "")));
    const mid = el("div");
    const label = el("span", "", (m.core > 0 ? "" : "") + cleanText(m.text) + (m.fractured ? ` (${t("fractured")})` : m.desecrated ? ` (${t("desecrated")})` : m.crafted ? ` (${t("crafted")})` : ""));
    if (m.core > 0) mid.append(el("span", "star", "★"));
    mid.append(label);
    if (isWeak) mid.append(el("span", "r", "  " + t("weakestTag")));
    if (m.rarity !== null) {
      row.classList.add("rar");
      const tag = el("span", "loot", t("lootTag"));
      tag.title = t("lootTip");
      mid.append(tag);
      if (m.rarity < 1) mid.append(el("div", "dim bl", t(m.rarity > 0 ? "lootPart" : "lootNone")));
    }
    if (m.wantedBy && !r.reveal) mid.append(el("div", "dim bl", t("wantedBy", { b: m.wantedBy })));
    const bar = el("div", "bar"), fill = el("i");
    fill.style.width = Math.max(2, Math.min(100, (m.points / 2.0) * 100)) + "%";
    if (m.rarity !== null) fill.style.background = "#c79a3a"; else if (m.points <= 0.2) fill.style.background = "#c55";
    bar.append(fill); mid.append(bar);
    row.append(mid, el("span", "n " + (m.points >= 1.2 ? "g" : m.rarity !== null ? "" : m.points <= 0.2 ? "r" : ""), m.points.toFixed(2)));
    mods.append(row);
    modRows.push({ row, m });
  }
  // Special mods (Genesis Tree, Bloodmarks, special desecrated, corrupted implicit): flagged, 0 points
  if (r.special?.length) { const h = el("div", "sphead", t("spHead")); h.title = t("spTip"); mods.append(h); }
  for (const m of r.special || []) {
    const row = el("div", "mod sp");
    row.title = t("spTip");
    row.append(el("span", "t", (m.tier ? `T${m.tier}` : "—") + (m.gen ? ` ${m.gen === "p" ? "P" : "S"}` : "")));
    const mid = el("div");
    mid.append(el("span", "spstar", "★"), el("span", "", cleanText(m.text) + ` (${t("spKind_" + m.kind)}${m.fractured ? ", " + t("fractured") : ""})`));
    row.append(mid, el("span", "n", "0.00"));
    mods.append(row);
  }
  for (const gs of r.grantedSkills || []) {
    const row = el("div", "mod");
    row.append(el("span", "t", "—"), el("span", "dim", t("grantedSkill", { name: gs.name, lvl: gs.level ? t("grantedLvl", { n: gs.level }) : "" })), el("span", "n dim", "–"));
    mods.append(row);
  }
  const sign = (x) => (x > 0 ? "+" : "") + x.toFixed(2);
  const extra = (label, val, dimCls = "dim") => {
    const row = el("div", "mod");
    row.append(el("span", "t", "—"), el("span", dimCls, label), el("span", "n " + dimCls, val));
    mods.append(row);
    return row;
  };
  for (const [g, n] of Object.entries(r.open || {}))
    for (let i = 0; i < n; i++) {
      const row = extra(t(g === "p" ? "openPrefix" : "openSuffix"), sign(g === "p" ? r.openPtsP : r.openPtsS), "g");
      row.classList.add("openslot");
      openRows[g]?.push(row);
    }
  const unrev = (it.unrevealed?.p || 0) + (it.unrevealed?.s || 0);
  for (let i = 0; i < unrev; i++) extra(t("unrevealed"), sign(r.unrevealedPts));
  if (r.powerPts != null) extra(t(r.power.kind === "dps" ? "dpsRow" : "defence"), sign(r.powerPts), "");
  if (r.coreBonus > 0) {
    const names = keys.map((m) => cleanText(m.text)).join(" + ");
    const lab = extra(t("coreRow", { m: names }), sign(r.coreBonus), "").children[1];
    lab.classList.add("cut");
    lab.title = names;
  }
  if (r.missPen > 0) extra(t("missRow", { m: r.missing.map(cleanText).join(", ") }), sign(-r.missPen), "");
  if (r.lowPen > 0) extra(t("lowRow", { m: r.low.map(cleanText).join(", ") }), sign(-r.lowPen), "");
  if (it.baseClass !== "Jewel") extra(t("baseRow", { b: it.base }), sign(r.baseBonus), "");
  if (Math.abs(r.shrinkAdj) >= 0.05) extra(t("shrink"), sign(r.shrinkAdj));
  if (Math.abs(r.limitAdj) >= 0.05) extra(t("limitRow"), sign(r.limitAdj));
  const sg = r.suggestion;
  // exalt / chaos / desecrate results are random: say so wherever they are listed
  const luckNote = () => el("div", "luck", t("luckNote"));
  const candTable = (title, reps, showSlot) => {
    const sec = section(title);
    sec.append(luckNote());
    const tbl = el("table");
    for (const c of reps) {
      const tr = el("tr"); const lab = el("td", "", rangeText(c.text));
      if (showSlot) lab.append(el("span", "dim", "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      if (c.target) lab.append(el("div", "dim bl", "↻ " + t("replaces") + cleanText(c.target)));
      if (c.builds && r.topBuilds.length > 1) { const bl = el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((b) => b.build).join(", ")); lab.append(bl); }
      tr.append(lab);
      for (const t of c.tiers.slice(0, 3)) {
        const td = el("td", "n dim"); td.append(`T${t.tier} `, el("b", cmpCls(t.newScore, r.score), t.newScore.toFixed(1)));
        tr.append(td);
      }
      tbl.append(tr);
    }
    sec.append(tbl);
    return sec;
  };
  const buildsSec = () => {
    if (!r.allBuilds.length) return null; // e.g. shields: too few of them on any one build
    const sec = section(t("bvAll"), t("bvScore"));
    const main = mainResult?.allBuilds ? mainResult : r;
    const wants = new Map(main.alsoSuits.map((x) => [x.build, x.mod]));
    const find = el("input"), rows = el("div", "blrows"), more = el("div", "blhead");
    find.placeholder = t("bvSearch");
    // the order of the normal view stays while one build is viewed
    const list = main.allBuilds.map((x, i) => {
      const on = x.build === r.ref.build, mod = wants.get(x.build);
      const row = el("div", "blrow" + (on ? " on" : "")), lab = el("div", "", `${i + 1}. ${x.build}`);
      if (i === 0 && main.leadByWear) lab.append(el("div", "blwant", t("bvLead")));
      if (mod) lab.append(el("div", "blwant", t("bvWants", { m: cleanText(mod) })));
      row.title = t("bvTip");
      row.append(lab, el("b", scoreCls(x.score), x.score.toFixed(1)));
      row.addEventListener("click", () => showBuild(x.build === main.bestBuild ? null : x.build));
      return { row, name: x.build.toLowerCase(), short: i < 3 || on || !!mod };
    });
    const show = () => {
      const words = listOpen ? find.value.toLowerCase().split(/\s+/).filter(Boolean) : [];
      const out = [];
      let last = -1;
      list.forEach((x, i) => {
        if (listOpen ? !words.every((w) => x.name.includes(w)) : !x.short) return;
        if (!listOpen && i > last + 1) out.push(el("div", "blgap", "⋮"));
        last = i;
        out.push(x.row);
      });
      rows.replaceChildren(...out);
      find.hidden = !listOpen;
      more.textContent = listOpen ? `▾ ${t("bvLess")}` : `▸ ${t("bvMore", { n: list.length })}`;
    };
    find.addEventListener("input", show);
    more.addEventListener("click", () => { listOpen = !listOpen; find.value = ""; show(); fitAndShow(); if (listOpen) sec.scrollIntoView({ block: "nearest" }); });
    show();
    sec.append(find, rows);
    if (list.some((x) => !x.short)) sec.append(more);
    return sec;
  };
  const targetedSec = () => {
    const ts = section(t("targTitle"));
    for (const c of r.targeted) {
      const row = el("div", "trow");
      const top = el("div", "tline"); top.append(el("b", "", c.name), el("span", "dim", "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      const nums = el("span", "n dim"); nums.append(`${t("targAvg")} `, el("b", "", c.avg.toFixed(1)), ` · ${t("targBest")} `, el("b", "g", c.best.toFixed(1)));
      top.append(nums);
      row.append(top, el("div", "dim", rangeText(c.text)));
      row.append(el("div", "dim bl", t("targIf") + cleanText(c.removes) + " · " + t("targP", { p: Math.round(c.pImprove * 100) })));
      if (c.builds.length && r.topBuilds.length > 1) row.append(el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((x) => x.build).join(", ")));
      ts.append(row);
    }
    return ts;
  };
  // Lord omen rows: short title (the omen's own name when only one lord is worth it), the best outcome, what has to go for it,
  // and which omens count as "lord omen"
  const LORD_NAME = { Amanamu: "Liege", Ulaman: "Sovereign", Kurgal: "Blackblooded" };
  const omenTitle = (c) => c.lord ? [c.lords.length > 1 ? t("lordOmen") : c.parts[1], ...c.parts.slice(2).map((p) => p.replace("Omen of ", ""))].join(" + ") : c.parts.slice(1).join(" + ") || "Desecrate";
  const lordDet = (c) => {
    const line = (label, ...rest) => { const d = el("div", "dim bl2"); d.append(el("b", "", t(label)), ...rest); return d; };
    const names = Object.keys(LORD_NAME).filter((l) => c.lords.includes(l)).map((l) => LORD_NAME[l]);
    const list = names.length > 1 ? names.slice(0, -1).join(", ") + ` ${t("or")} ` + names.at(-1) : names[0];
    return [
      line("lordBest", rangeText(c.text) + " → ", el("b", "g", c.best.toFixed(1))),
      c.removes ? line("lordRem", cleanText(c.removes) + (marked && c.removes === weakest ? t("lordWeakest") : "")) : el("div", "dim bl2", t("desOpen")),
      names.length > 1 ? el("div", "dim bl", t("lordNote", { l: list })) : null,
    ];
  };
  const desSec = () => {
    const ds = section(t("desTitle"));
    ds.append(luckNote());
    for (const c of r.desecrate) {
      const row = el("div", "trow");
      const top = el("div", "tline"); const bt = el("b", "", omenTitle(c)); bt.title = t("boneTip", { bone: c.parts[0] }); top.append(bt);
      const nums = el("span", "n dim"); nums.append(`${t("targAvg")} `, el("b", "", c.avg.toFixed(1)), ` · ${t("targBest")} `, el("b", "g", c.best.toFixed(1)));
      top.append(nums);
      if (c.lord) { row.append(top, ...lordDet(c).filter(Boolean)); ds.append(row); continue; }
      row.append(top, el("div", "dim", t("desBest") + rangeText(c.text) + "  " + t(c.gen === "p" ? "prefix" : "suffix")));
      if (c.omenGain != null) row.append(el("div", "dim bl", t("omenGain", { g: (c.omenGain > 0 ? "+" : "") + c.omenGain.toFixed(1) })));
      row.append(el("div", "dim bl", c.removes ? t("desRem") + cleanText(c.removes) : t("desOpen")));
      if (c.builds.length && r.topBuilds.length > 1) row.append(el("div", "dim bl", c.builds.length === r.topBuilds.length ? t("allTop") : c.builds.map((x) => x.build).join(", ")));
      ds.append(row);
    }
    return ds;
  };
  // two mods filled together: the tiers of each one while the other stays at the best tier the item level allows
  const bothDet = (both) => both.picks.map((p, i) => {
    const o = both.picks[1 - i], d = el("div", "pair");
    d.append(el("div", "pairh", t("bothTiers", { m: cleanText(p.text), o: `T${o.tier} ${rangeText(o.text)}` })));
    for (const x of p.tiers) d.append(tierRow(x.tier, x.text, x.newScore, r.score));
    return d;
  });
  const isFill = !!sg && sg.weakest.startsWith("(open");
  const fillSecs = () => {
    const out = [];
    if (!sg) return out;
    if (sg.replacements.length) out.push(candTable(t(isFill ? "fillTitle" : sg.anyTarget ? "replaceAnyTitle" : "replaceTitle"), sg.replacements, isFill));
    if (sg.both) {
      const bs = section();
      const line = el("div"); line.append(el("span", "dim", t("fillBoth")), sg.both.picks.map((p) => rangeText(p.text)).join(" + "), " → ", el("b", "g", sg.both.score.toFixed(1)));
      const row = el("div", "move"), det = el("div", "mdet");
      line.append(el("div", "dim bl hint", t("tierHint"))); line.style.cursor = "pointer";
      line.addEventListener("click", () => { row.classList.toggle("open"); fitAndShow(); });
      det.append(...bothDet(sg.both)); row.append(line, det); bs.append(row); out.push(bs);
    }
    if (sg.replace) {
      const rs = candTable(t("replaceTitle"), sg.replace.replacements, false);
      rs.insertBefore(el("div", "dim", t("weakestLabel") + cleanText(sg.replace.weakest)), rs.children[1]);
      out.push(rs);
    }
    return out;
  };

  // hovering a move marks what it removes (red dashed, lucky one struck through) or the open slot it fills
  const clearHl = () => {
    mods.classList.remove("hov");
    for (const { row } of modRows) row.classList.remove("rm-cand", "rm-lucky");
    for (const g of ["p", "s"]) for (const row of openRows[g]) row.classList.remove("op-hl");
  };
  const showHl = (hl) => {
    clearHl();
    if (!hl) return;
    if (hl.fillGens) {
      // one open row per added mod: two mods on the same side light up two rows
      const n = { p: 0, s: 0 };
      for (const g of hl.fillGens) openRows[g]?.[n[g]++]?.classList.add("op-hl");
    } else {
      for (const { row, m } of modRows) {
        if (m.fractured || !hl.cand(m)) continue;
        row.classList.add("rm-cand");
        if (hl.lucky && cleanText(m.text) === cleanText(hl.lucky)) row.classList.add("rm-lucky");
      }
    }
    mods.classList.add("hov");
  };
  const anyMod = () => true;

  // ---- "best moves": every option in one list, best first; tap a row for the details ----
  const movesSec = () => {
    const mv = [];
    const tierList = (tiers, cur) => { const d = el("div", "tl"); for (const x of tiers) { const sc = x.newScore ?? x.score; d.append(tierRow(x.tier, x.text, sc, cur)); } return d; };
    const tierLine = (c) => tierList(c.tiers, r.score);
    const buildLine = (bs) => (bs && bs.length && r.topBuilds.length > 1 ? el("div", "dim bl", bs.length === r.topBuilds.length ? t("allTop") : bs.map((x) => x.build).join(", ")) : null);
    const slot = (g) => t(g === "p" ? "prefix" : "suffix");
    if (sg) {
      for (const c of (isFill ? sg.replacements : sg.replacements.slice(0, 3)))
        mv.push({ chip: isFill ? "chipExalt" : "chipRandom", title: rangeText(c.text), sub: slot(c.gen), score: c.newScore, hl: isFill ? { fillGens: [c.gen] } : { cand: anyMod, lucky: c.target }, det: [c.target ? el("div", "dim bl", t("replaces") + cleanText(c.target)) : null, tierLine(c), buildLine(c.builds)] });
      if (sg.both) mv.push({ chip: "chipExalt2", title: sg.both.picks.map((p) => rangeText(p.text)).join(" + "), sub: "", score: sg.both.score, hl: { fillGens: sg.both.picks.map((p) => p.gen) }, det: bothDet(sg.both) });
      if (sg.replace) {
        const c = sg.replace.replacements[0];
        mv.push({ chip: "chipRandom", title: rangeText(c.text), sub: slot(c.gen), score: c.newScore, hl: { cand: anyMod, lucky: sg.replace.weakest }, det: [el("div", "dim bl", t("replaces") + cleanText(sg.replace.weakest)), tierLine(c), buildLine(c.builds)] });
      }
    }
    for (const c of r.targeted || [])
      mv.push({ chip: c.kind === "alloy" ? "chipAlloy" : c.kind === "liquid" ? "chipLiquid" : "chipEss", title: c.name + " → " + rangeText(c.text), grp: "targ", sub: `${slot(c.gen)} · ${t("targAvg")} ${c.avg.toFixed(1)}`, score: c.best, rnd: true,
        hl: { cand: (m) => (r.open?.[c.gen] || 0) === 0 ? m.gen === c.gen : true, lucky: c.removes },
        det: [el("div", "dim bl", t("targIf") + cleanText(c.removes) + " · " + t("targP", { p: Math.round(c.pImprove * 100) })), buildLine(c.builds)] });
    for (const c of r.desecrate || [])
      mv.push({ chip: "chipDes", grp: c.fill ? "fill" : "rep", lords: c.lords, bone: c.parts[0], title: omenTitle(c), hint: c.lord && "lordHint", sub: c.lord ? "" : `${slot(c.gen)} · ${t("targBest")} ${c.best.toFixed(1)}` + (c.omenGain != null ? ` · ${t("omenGain", { g: (c.omenGain > 0 ? "+" : "") + c.omenGain.toFixed(1) })}` : ""), score: c.avg, avg: true,
        hl: c.fill ? { fillGens: [c.gen] } : { cand: (m) => m.gen === c.gen, lucky: c.removes },
        det: c.lord ? lordDet(c) : [el("div", "dim bl", t("desBest") + rangeText(c.text) + " (" + slot(c.gen) + ")"), el("div", "dim bl", c.removes ? t("desRem") + cleanText(c.removes) : t("desOpen")), c.tiers ? tierList(c.tiers, r.score) : null, buildLine(c.builds)] });
    if (!mv.length) return null;
    // fixed category order, best first inside each category
    const GRP = { chipExalt: "fill", chipExalt2: "fill", chipEss: "targ", chipAlloy: "targ", chipLiquid: "targ" };
    for (const m of mv) m.grp = m.grp === "targ" ? "targ" : m.grp || GRP[m.chip] || "rep";
    const GO = { fill: 0, targ: 1, rep: 2 };
    // with 2+ open slots on one side, desecrate (best of 3) is the better first step, so it leads the fill box
    const desFirst = (r.open?.p || 0) >= 2 || (r.open?.s || 0) >= 2;
    const ORDER = [...(desFirst ? ["chipDes"] : []), "chipExalt", "chipExalt2", "chipDes", "chipEss", "chipAlloy", "chipLiquid", "chipRandom"];
    mv.sort((x, y) => GO[x.grp] - GO[y.grp] || ORDER.indexOf(x.chip) - ORDER.indexOf(y.chip) || y.score - x.score);
    const sec = section(t("movesTitle"));
    const shown = mv.filter((m) => m.chip !== "chipRandom" || mv.filter((q) => q.chip === "chipRandom").indexOf(m) < 2);
    let lastG = null, box = sec;
    const openTypes = ["p", "s"].filter((g) => (r.open?.[g] || 0) > 0).map((g) => t(g === "p" ? "prefix" : "suffix")).join(" / ");
    for (const m of shown) {
      const g = m.grp;
      // fill and replace moves each get their own framed box, so the two kinds don't blur together
      if (g !== lastG) { box = el("div", "mgrp mgrp-" + g); const hdEl = el("div", "dim hd", g === "fill" ? t("hdFill", { s: openTypes }) : g === "targ" ? t("hdTarg") : t("hdReplace")); if (g !== "targ") hdEl.append(luckNote()); box.append(hdEl); sec.append(box); }
      lastG = g;
      const row = el("div", "move");
      const top = el("div", "mtop");
      const mid = el("div", "mmid"); const ttl = el("div", "", m.title); mid.append(ttl); if (m.det.some(Boolean)) mid.append(el("div", "dim bl hint", t(m.hint || "rowHint"))); else if (m.sub) mid.append(el("div", "dim bl", m.sub));
      top.append(el("span", "chip c-" + m.chip, m.lords?.length > 1 ? t("chipDesLords") : m.lords?.length ? t("chipDesLord", { l: m.lords[0] }) : m.chip === "chipDes" && g === "rep" ? t("chipDesRep") : t(m.chip)), mid, el("span", "n", (m.avg ? "ø " : "") + m.score.toFixed(1)));
      if (m.rnd) top.children[0].classList.add("rnd");
      if (m.bone) top.children[0].title = t("boneTip", { bone: m.bone });
      if (m.chip === "chipRandom") top.children[0].title = r.mods.some((x) => x.desecrated) ? t("randomTipDes") : (r.open?.p || 0) + (r.open?.s || 0) > 0 ? t("randomTipOpen") : t("randomTip", { bone: boneName(it.baseClass) });
      top.lastChild.className = "n " + (m.score > r.score + 0.05 ? "g" : "dim");
      const det = el("div", "mdet"); if (m.sub && m.det.some(Boolean)) det.append(el("div", "dim bl", m.sub)); for (const d of m.det) if (d) det.append(d);
      row.append(top, det);
      if (m.hl) { top.addEventListener("mouseenter", () => showHl(m.hl)); top.addEventListener("mouseleave", clearHl); }
      if (m.det.some(Boolean)) top.addEventListener("click", () => { row.classList.toggle("open"); fitAndShow(); });
      box.append(row);
    }
    if (sg?.noBetter) sec.append(el("div", "dim bl", t("noBetter", { m: cleanText(sg.noBetter) })));
    return sec;
  };

  const warns = [];
  const nF = r.mods.filter((m) => m.fractured).length, nD = r.mods.filter((m) => m.desecrated).length, nC = r.mods.filter((m) => m.crafted).length;
  if (it.corrupted) warns.push(["w-bad", t("corrupted")]);
  if (nF) warns.push(["w-fra", t("fractN", { n: nF })]);
  if (nD) warns.push(["w-good", t("desN", { n: nD })]);
  if (unrev) warns.push(["w-good", t("unrevN", { n: unrev })]);
  if (nC) warns.push(["w-good", t("craftN")]);
  const notesSec = () => {
    if (!warns.length) return null;
    const w = section(t("notes"));
    for (const [c, t] of warns) w.append(el("span", "warn " + c, t));
    return w;
  };

  // veiled (unrevealed desecrated) slot: only the reveal outcomes matter until the mod is chosen
  const revealSec = () => {
    const rv = r.reveal, rs = section(t("revTitle", { s: t(rv.gen === "p" ? "prefix" : "suffix") }));
    const rows = (list) => {
      for (const c of list) {
        const row = el("div", "move"), top = el("div", "mtop");
        const mid = el("div", "mmid"); mid.append(el("div", "", rangeText(c.text)));
        top.append(el("span", "chip c-chipDes", c.lord ? t("chipDesLords") : t("chipDes")), mid, el("span", "n " + (c.score > rv.current + 0.05 ? "g" : "dim"), c.score.toFixed(1)));
        row.append(top);
        if (c.tiers) {
          mid.append(el("div", "dim bl", t("tierHint")));
          const det = el("div", "mdet");
          for (const x of c.tiers) det.append(tierRow(x.tier, x.text, x.score, rv.current));
          row.append(det);
          top.style.cursor = "pointer";
          top.addEventListener("click", () => { row.classList.toggle("open"); fitAndShow(); });
        }
        rs.append(row);
      }
    };
    rows(rv.plain);
    if (rv.lord.length) { rs.append(el("div", "dim hd", t("revLord"))); rows(rv.lord); }
    if (!rv.plain.length && !rv.lord.length) rs.append(el("div", "g", t("revNone")));
    rs.append(el("div", "dim bl", t("revNote", { n: rv.current.toFixed(1) })));
    return rs;
  };
  const fillList = r.reveal ? [revealSec()] : fillSecs();
  if (layout === "tabs") {
    const tabs = r.reveal ? [
      ["tabMods", () => [mods, notesSec()], 0],
      ["tabVeiled", () => fillList, r.reveal.plain.length + r.reveal.lord.length],
      r.topBuilds.length && ["tabBuilds", () => [buildsSec()], 0],
    ].filter(Boolean) : [
      ["tabMods", () => [mods, notesSec()], 0],
      [isFill ? "tabFill" : "tabReplace", () => fillList, fillList.length ? (sg.replacements.length + (sg.both ? 1 : 0) + (sg.replace ? 1 : 0)) : 0],
      ["tabCrafts", () => [r.targeted && targetedSec(), r.desecrate && desSec()], (r.targeted?.length || 0) + (r.desecrate?.length || 0)],
      ["tabBuilds", () => [buildsSec()], r.topBuilds.length ? 0 : -1],
    ].filter((x, i, a) => i === 0 || x[2] > 0 || (i === a.length - 1 && x[2] === 0));
    const bar = el("div", "tabs"), pane = el("div");
    const show = (i) => {
      [...bar.children].forEach((b, j) => b.classList.toggle("on", i === j));
      pane.replaceChildren(...tabs[i][1]().filter(Boolean));
    };
    tabs.forEach(([k, , n], i) => {
      const b = el("button", "", t(k) + (n ? ` ${n}` : ""));
      b.addEventListener("click", () => { show(i); fitAndShow(); });
      bar.append(b);
    });
    $body.append(bar, pane);
    show(0);
  } else {
    $body.append(mods);
    const mvs = r.reveal ? revealSec() : movesSec();
    if (mvs) $body.append(mvs);
    const bs = buildsSec(); if (bs) $body.append(bs);
    const n = notesSec(); if (n) $body.append(n);
  }

  const parts = [attrName ? t(r.ref.build === "ALL" ? "vsType" : "vsArmour", { b: r.ref.build, n: r.ref.n, a: attrName }) : t("vs", { x: r.ref.build === "ALL" ? t("allBuilds") : r.ref.build })];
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
  listOpen = false; itemText = text;
  try { render((mainResult = scorer.score(text))); } catch (e) { render({ error: t("readFail") }); console.error(e); }
  fitAndShow();
}

function applyOpacity(st) {
  document.body.style.opacity = String((st?.opacity ?? 100) / 100);
  setLang(st?.language);
  layout = st?.layout === "tabs" ? "tabs" : "merged";
  const g = document.getElementById("gear"); if (g) g.textContent = t("settings");
  const h = document.getElementById("help"); if (h) h.textContent = t("helpLink");
  document.getElementById("esc").textContent = t("esc");
  showUpdate();
}
tauri?.core.invoke("get_settings").then(applyOpacity).catch(() => {});
tauri?.event.listen("settings-changed", (e) => applyOpacity(e.payload));
document.getElementById("help")?.addEventListener("click", (e) => { e.preventDefault(); showHelp(); });
document.getElementById("gear")?.addEventListener("click", () => tauri?.core.invoke("open_settings"));
const hide = () => tauri?.core.invoke("hide_panel");
document.getElementById("esc").addEventListener("click", (e) => { e.preventDefault(); hide(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
window.addEventListener("blur", hide);
let updVer = null;
function showUpdate(v) {
  if (v) updVer = v;
  const u = document.getElementById("upd");
  if (!u || !updVer) return;
  u.textContent = t("updReady").replace("{v}", updVer);
  u.hidden = false;
}
tauri?.event.listen("update-ready", (e) => { showUpdate(e.payload); });
tauri?.core.invoke("get_update").then((v) => showUpdate(v)).catch(() => {});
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
