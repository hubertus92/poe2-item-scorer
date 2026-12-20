// Copies the engine and data next to the UI so the webview can load them (run before `tauri build`).
import fs from "node:fs";
const root = new URL("../", import.meta.url);
const ui = new URL("ui/", root);
fs.rmSync(new URL("engine/", ui), { recursive: true, force: true });
fs.rmSync(new URL("data/", ui), { recursive: true, force: true });
fs.cpSync(new URL("engine/", root), new URL("engine/", ui), { recursive: true });
fs.mkdirSync(new URL("data/", ui), { recursive: true });
for (const f of ["scoring_data.json", "mods_slim.json", "power_ref.json", "mod_weights.json", "targeted.json", "catalyst.json", "special_mods.json"])
  fs.copyFileSync(new URL("data/" + f, root), new URL("data/" + f, ui));
fs.writeFileSync(new URL("version.json", ui), JSON.stringify({ build: (process.env.GITHUB_SHA || "dev").slice(0, 7), version: JSON.parse(fs.readFileSync(new URL("src-tauri/tauri.conf.json", root), "utf8")).version }));
// CHANGELOG.md -> ui/changelog.json: [{ id, items: [{ en, hu }] }], newest first ("Unreleased" has id "Unreleased")
const sections = [];
for (const line of fs.readFileSync(new URL("CHANGELOG.md", root), "utf8").split(/\r?\n/)) {
  if (line.startsWith("## ")) sections.push({ id: line.slice(3).trim(), items: [] });
  else if (sections.length && line.startsWith("- ")) sections.at(-1).items.push({ en: line.slice(2).trim(), hu: "" });
  else if (sections.length && /^\s+HU:/.test(line)) sections.at(-1).items.at(-1).hu = line.replace(/^\s+HU:\s*/, "").trim();
}
fs.writeFileSync(new URL("changelog.json", ui), JSON.stringify(sections));
console.log("ui prepared");
