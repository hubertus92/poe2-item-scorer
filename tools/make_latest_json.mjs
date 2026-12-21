// Collects the build artifacts into one flat folder and writes latest.json (the file the in-app updater reads).
// GitHub stores release files with spaces replaced by dots, so the files are renamed the same way here.
// usage: node tools/make_latest_json.mjs v0.9.1 release-files release-out owner/repo
import fs from "node:fs";
import path from "node:path";
const [tag, dir, out, repo] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(dir)) fs.copyFileSync(f, path.join(out, path.basename(f).replace(/ /g, ".")));
const files = fs.readdirSync(out);
const platforms = {};
const add = (key, re) => {
  const f = files.find((x) => re.test(x) && !x.endsWith(".sig"));
  if (!f || !files.includes(f + ".sig")) throw new Error(`missing signed file for ${key} (${re}); have: ${files.join(", ")}`);
  platforms[key] = { signature: fs.readFileSync(path.join(out, f + ".sig"), "utf8").trim(), url: `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(f)}` };
};
add("windows-x86_64", /\.exe$/);
add("linux-x86_64", /\.AppImage$/);
fs.writeFileSync(path.join(out, "latest.json"), JSON.stringify({ version: tag.replace(/^v/, ""), notes: "See CHANGELOG.md", pub_date: new Date().toISOString(), platforms }, null, 2));
console.log(fs.readFileSync(path.join(out, "latest.json"), "utf8"));
