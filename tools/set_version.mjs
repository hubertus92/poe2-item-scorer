// Sets the app version in package.json, tauri.conf.json and Cargo.toml. Usage: node tools/set_version.mjs 0.9.1
import fs from "node:fs";
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+(-beta\.\d+)?$/.test(v || "")) { console.error("usage: node tools/set_version.mjs X.Y.Z"); process.exit(1); }
const root = new URL("../", import.meta.url);
for (const f of ["package.json", "src-tauri/tauri.conf.json"]) {
  const u = new URL(f, root);
  fs.writeFileSync(u, fs.readFileSync(u, "utf8").replace(/^(\s*"version": )".*"/m, `$1"${v}"`));
}
const c = new URL("src-tauri/Cargo.toml", root);
fs.writeFileSync(c, fs.readFileSync(c, "utf8").replace(/^version = ".*"$/m, `version = "${v}"`));
console.log("version", v);
