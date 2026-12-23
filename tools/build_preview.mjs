// Builds dist/preview/index.html (controls) + panel.html (panel, engine and data inlined) to try the scorer without installing anything.
// Paste an item (Ctrl+Alt+C text) on the left, the same panel as in the app appears on the right.
// usage: node tools/build_preview.mjs   (needs network once for esbuild via npx)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const root = new URL("../", import.meta.url).pathname;
execFileSync("node", ["tools/prepare_ui.mjs"], { cwd: root, stdio: "inherit" });
const bundle = execFileSync("npx", ["--yes", "esbuild", "ui/panel.js", "--bundle", "--format=iife", "--minify"], { cwd: root, maxBuffer: 1 << 28 }).toString();
const css = fs.readFileSync(root + "ui/panel.css", "utf8");
const data = {};
for (const f of fs.readdirSync(root + "ui/data")) data["data/" + f] = fs.readFileSync(root + "ui/data/" + f, "utf8");
const ver = JSON.parse(fs.readFileSync(root + "ui/version.json", "utf8"));
data["version.json"] = JSON.stringify({ build: "preview", version: ver.version });
const safe = (s) => s.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
const panelHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${css}</style></head><body>
<div id="app"><div id="body"><div class="msg">Loading data…</div></div><div id="upd" hidden></div><div class="foot"><span id="foot-l"></span><span><span id="ver"></span> · <a id="help" href="#" style="color:#aaa;text-decoration:none">? Help</a> · <a id="gear" href="#" style="color:#aaa;text-decoration:none">⚙ Settings</a> · <a id="esc" href="#" style="color:#aaa;text-decoration:none">✕ Close (Esc)</a></span></div><div class="credit">Data: poe.ninja<span id="data-date"></span> · poe2db · RePoE</div></div>
<script>
const FILES=${safe(JSON.stringify(data))};
const S={hotkey:"Ctrl+Q",opacity:100,language:"en",layout:"merged"},L={};
window.fetch=(u)=>{const k=String(u).replace(/^\\.?\\//,"");return FILES[k]!==undefined?Promise.resolve({json:()=>Promise.resolve(JSON.parse(FILES[k]))}):Promise.reject(new Error("no "+k));};
window.__TAURI__={core:{invoke:(c)=>c==="get_settings"?Promise.resolve({...S}):Promise.resolve()},event:{listen:(n,f)=>{(L[n]=L[n]||[]).push(f);return Promise.resolve();}}};
window.__setSettings=(p)=>{Object.assign(S,p);(L["settings-changed"]||[]).forEach((f)=>f({payload:{...S}}));};
window.addEventListener("message",(e)=>{const d=e.data||{};if(d.type==="settings")window.__setSettings(d.s);else if(d.type==="update")(L["update-ready"]||[]).forEach((f)=>f({payload:"0.9.1"}));else if(d.type==="score")window.__scoreText(d.text);});
</script>
<script>${safe(bundle)}</script></body></html>`;
const samples = {};
for (const f of fs.readdirSync(root + "tests/preview_samples")) if (f.endsWith(".txt")) samples[f.replace(/\.txt$/, "").replace(/_/g, " ")] = fs.readFileSync(root + "tests/preview_samples/" + f, "utf8");
const page = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>PoE2 Item Scorer – preview</title>
<meta name="claude:search" content="Preview of a Path of Exile 2 item scorer. Paste an item's text and see its 0-10 score, a per-mod points breakdown and a few simple crafting ideas in a compact dark panel, with sample items, English/Hungarian and two panel layouts.">
<style>*{box-sizing:border-box}body{margin:0;background:#0c0c0e;color:#ddd;font:13px "Segoe UI",Arial,sans-serif;display:flex;gap:16px;padding:12px;height:100vh}
#l{flex:1;min-width:260px;display:flex;flex-direction:column;gap:8px}textarea{flex:1;background:#161619;color:#ddd;border:1px solid #333;border-radius:4px;padding:8px;font:12px Consolas,monospace;resize:none}
select,button{background:#222228;color:#ddd;border:1px solid #3a3a40;border-radius:4px;padding:5px 9px;font:inherit;cursor:pointer}button.p{background:#2f5b34;border-color:#4a8f52}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}small{color:#888}iframe{width:440px;height:100%;border:1px solid #333;border-radius:4px;background:#121214}</style></head><body>
<div id="l"><div class="row"><b>PoE2 Item Scorer – preview</b> <small>v${ver.version} · snapshot, no hotkey/overlay</small></div>
<small>In game: hover an item, press Ctrl+Alt+C, paste here.</small>
<textarea id="t" placeholder="Paste item text here…" spellcheck="false"></textarea>
<div class="row"><button class="p" id="go">Score</button><button id="upd">Simulate update</button><select id="s"><option value="">Sample items…</option></select>
<select id="lang"><option value="en">English</option><option value="hu">Magyar</option></select>
<select id="lay"><option value="merged">Advanced (one list)</option><option value="tabs">Simple (tabs)</option></select></div></div>
<iframe id="f"></iframe>
<script>
const SAMPLES=${safe(JSON.stringify(samples))};
const f=document.getElementById("f"),t=document.getElementById("t"),s=document.getElementById("s");
for(const k of Object.keys(SAMPLES))s.add(new Option(k,k));
f.src="panel.html?v=${Date.now()}";
const post=(m)=>f.contentWindow&&f.contentWindow.postMessage(m,"*");
const go=()=>post({type:"score",text:t.value});
const cfg=()=>post({type:"settings",s:{language:document.getElementById("lang").value,layout:document.getElementById("lay").value}});
f.addEventListener("load",()=>{cfg();if(t.value)setTimeout(go,300)});
document.getElementById("go").onclick=go;document.getElementById("upd").onclick=()=>{post({type:"update"});go();};
s.onchange=()=>{if(s.value){t.value=SAMPLES[s.value];go();}};
document.getElementById("lang").onchange=()=>{cfg();go();};document.getElementById("lay").onchange=()=>{cfg();go();};
t.addEventListener("paste",()=>setTimeout(go,50));
</script></body></html>`;
fs.mkdirSync(root + "dist/preview", { recursive: true });
fs.writeFileSync(root + "dist/preview/index.html", page);
fs.writeFileSync(root + "dist/preview/panel.html", panelHtml);
console.log("dist/preview/{index,panel}.html", ((page.length + panelHtml.length) / 1e6).toFixed(1), "MB");
