// Posts the published release (name, notes, link) to a Discord channel through a webhook.
// usage: DISCORD_WEBHOOK_URL=... node tools/announce_discord.mjs v0.9.1 owner/repo
// Reads the release text with the GitHub CLI (`gh`), so the notes are exactly what is on the Releases page.
import { execFileSync } from "node:child_process";
const [tag, repo] = process.argv.slice(2);
const url = process.env.DISCORD_WEBHOOK_URL;
if (!url) { console.log("DISCORD_WEBHOOK_URL not set, skipping"); process.exit(0); }
const rel = JSON.parse(execFileSync("gh", ["release", "view", tag, "--repo", repo, "--json", "name,body,url"], { encoding: "utf8" }));
let body = (rel.body || "").trim();
if (body.length > 3500) body = body.slice(0, 3500) + "\n...";
const UPDATES_ROLE = "1584720798734884967";
const payload = { username: "PoE 2 Item Scorer", content: `<@&${UPDATES_ROLE}>`, allowed_mentions: { roles: [UPDATES_ROLE] }, embeds: [{ title: `New version: ${rel.name || tag}`, url: rel.url, description: `${body}\n\n**Download / Letöltés:** ${rel.url}`, color: 0x4caf50 }] };
const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
if (!res.ok) { console.error("Discord answered", res.status, await res.text()); process.exit(1); }
console.log("announced", tag);
