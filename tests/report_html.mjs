// node tests/report_html.mjs <items_dir> <out.html>  -> offline HTML report, click a row for details
import fs from "node:fs";
import path from "node:path";
import { createScorer } from "../engine/scorer.js";
const [dir, out] = process.argv.slice(2), d = new URL("../data/", import.meta.url).pathname;
const s = createScorer(JSON.parse(fs.readFileSync(d + "scoring_data.json")), JSON.parse(fs.readFileSync(d + "mods_slim.json")), JSON.parse(fs.readFileSync(d + "power_ref.json")));
const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const col = (p) => (p >= 1 ? "#4caf50" : p >= 0.4 ? "#d4b106" : "#e05050");
const rows = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".txt"))) {
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  const r = s.score(text);
  let det = "";
  if (!r.error) {
    det += `<table class="m"><tr><th>Pont</th><th>Tier</th><th>Relevancia (w)</th><th>Mod</th></tr>`;
    for (const m of r.mods)
      det += `<tr><td style="color:${col(m.points)}"><b>${m.points.toFixed(2)}</b></td><td>T${m.tier ?? "?"}</td><td>${m.w}</td><td>${m.fractured ? "<span class=f>[Fractured]</span> " : ""}${m.gen === "p" ? "P" : "S"}: ${esc(m.text)}${m.matched ? "" : " <i>(nem azonosított)</i>"}</td></tr>`;
    const o = r.open.p + r.open.s;
    if (o) det += `<tr><td colspan=4>Üres slot: ${r.open.p} prefix, ${r.open.s} suffix${r.item.corrupted ? " (corrupted, nem ér pontot)" : ""}</td></tr>`;
    det += `</table>`;
    if (r.power) {
      const pv = r.power.kind === "dps" ? `DPS: <b>${r.power.value}</b> (phys ${r.power.pdps}, ele ${r.power.edps})` : `Védekezés: <b>${Object.entries(r.power.value).map(([k, v]) => `${v} ${k.replace("energy_shield", "ES")}`).join(", ")}</b>`;
      det += `<p>${pv} – ${r.power.quality}% qualityvel, runák nélkül. A top itemek között: <b>${r.power.percentile ?? "?"}%</b> (100% = a legjobb). Rúna socket: ${r.power.sockets}.</p>`;
    }
    det += `<p>Base pont: <b>${r.baseScore}</b> / 10 (milyen gyakori ez a base a buildben) · Összes build átlagában: <b>${r.globalScore}</b></p>`;
    det += `<p>Top buildek: ${r.topBuilds.map((b) => `${esc(b.build)} <b>${b.score}</b> <small>(${b.n} item)</small>`).join(" · ") || "–"}</p>`;
    if (r.suggestion) {
      det += `<p>Leggyengébb: <b>${esc(r.suggestion.weakest)}</b> (${r.suggestion.weakestPoints.toFixed(2)} pont, jelenleg ${r.score.toFixed(1)}). Ha lecseréled, tierenként ennyit hozna (+pont → új összpont):</p><ol>`;
      det += r.suggestion.replacements.map((c) => `<li>${esc(c.text.replace(/\(([\d.]+)-([\d.]+)\)/g, "#"))}<table class="m">${c.tiers.map((t) => `<tr><td>T${t.tier}</td><td>${esc(t.text)}</td><td style="color:#4caf50">+${t.gain.toFixed(1)}</td><td>${r.score.toFixed(1)} → <b>${t.newScore.toFixed(1)}</b></td></tr>`).join("")}</table></li>`).join("") || "<li>nincs jobb</li>";
      det += "</ol>";
    }
  }
  det += `<pre>${esc(text)}</pre>`;
  rows.push({ f, score: r.error ? -1 : r.score, html: `<tr class="h"><td>${esc(f)}</td><td class="s">${r.error ? "–" : r.score.toFixed(1)}</td><td>${esc(r.item.rarity)}</td><td>${esc(r.item.baseClass || r.item.itemClass)}</td><td>${esc(r.item.base)}</td><td>${esc(r.error || (r.bestBuild === "ALL" ? "(összes build)" : r.bestBuild))}</td><td>${r.power?.percentile ?? ""}${r.power ? "%" : ""}</td><td>${esc(r.lowData || "")}</td></tr><tr class="d"><td colspan=8>${det}</td></tr>` });
}
rows.sort((a, b) => b.score - a.score);
fs.writeFileSync(out, `<!DOCTYPE html><html lang="hu"><meta charset="utf-8"><title>PoE2 item pontok</title><style>
body{background:#1b1b1b;color:#ddd;font:14px Segoe UI,Arial,sans-serif;margin:20px}table{border-collapse:collapse;width:100%}
td,th{padding:5px 8px;border-bottom:1px solid #333;text-align:left;vertical-align:top}tr.h{cursor:pointer}tr.h:hover{background:#2a2a2a}
td.s{font-weight:bold;font-size:16px;color:#ffd166}tr.d{display:none;background:#222}tr.d.open{display:table-row}
table.m{width:auto;margin:6px 0}pre{background:#111;padding:10px;white-space:pre-wrap;color:#bbb}.f{color:#c9a}</style>
<h2>PoE2 item pontozás – teszt (${rows.length} item)</h2><p>Kattints egy sorra a részletekért (modonkénti pont, javaslat, eredeti item szöveg).</p>
<table><tr><th>Fájl</th><th>Pont</th><th>Ritkaság</th><th>Típus</th><th>Base</th><th>Legjobb build</th><th>DPS/véd. %</th><th>Megjegyzés</th></tr>${rows.map((r) => r.html).join("")}</table>
<script>document.querySelectorAll("tr.h").forEach(function(t){t.addEventListener("click",function(){t.nextElementSibling.classList.toggle("open")})})</script></html>`);
console.log("ok", rows.length);
