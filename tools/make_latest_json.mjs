// Writes latest.json (the file the in-app updater reads) next to the release files.
// usage: node tools/make_latest_json.mjs v0.9.1 release-files owner/repo
import fs from "node:fs";
const [tag, dir, repo] = process.argv.slice(2);
const files = fs.readdirSync(dir);
const platforms = {};
const add = (key, re) => {
  const f = files.find((x) => re.test(x) && !x.endsWith(".sig"));
  if (!f || !files.includes(f + ".sig")) throw new Error(`missing signed file for ${key} (${re})`);
  platforms[key] = { signature: fs.readFileSync(`${dir}/${f}.sig`, "utf8").trim(), url: `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(f)}` };
};
add("windows-x86_64", /\.exe$/);
add("linux-x86_64", /\.AppImage$/);
const notes = (fs.existsSync("CHANGELOG.md") ? "See CHANGELOG.md" : "");
fs.writeFileSync(`${dir}/latest.json`, JSON.stringify({ version: tag.replace(/^v/, ""), notes, pub_date: new Date().toISOString(), platforms }, null, 2));
console.log(fs.readFileSync(`${dir}/latest.json`, "utf8"));
