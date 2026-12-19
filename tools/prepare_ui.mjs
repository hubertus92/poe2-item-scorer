// Copies the engine and data next to the UI so the webview can load them (run before `tauri build`).
import fs from "node:fs";
const root = new URL("../", import.meta.url);
const ui = new URL("ui/", root);
fs.rmSync(new URL("engine/", ui), { recursive: true, force: true });
fs.rmSync(new URL("data/", ui), { recursive: true, force: true });
fs.cpSync(new URL("engine/", root), new URL("engine/", ui), { recursive: true });
fs.mkdirSync(new URL("data/", ui), { recursive: true });
for (const f of ["scoring_data.json", "mods_slim.json", "power_ref.json", "mod_weights.json", "targeted.json"])
  fs.copyFileSync(new URL("data/" + f, root), new URL("data/" + f, ui));
fs.writeFileSync(new URL("version.json", ui), JSON.stringify({ build: (process.env.GITHUB_SHA || "dev").slice(0, 7), version: JSON.parse(fs.readFileSync(new URL("src-tauri/tauri.conf.json", root), "utf8")).version }));
console.log("ui prepared");
