const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
let seen = "", all = [];
function draw(lang) {
  $("title").textContent = lang === "hu" ? "Újdonságok" : "What's new";
  $("ok").textContent = "OK";
  $("list").textContent = "";
  // every numbered section newer than the last one seen; if none is new, the latest one; before any release: the unreleased notes
  const pub = all.filter((s) => !/unreleased/i.test(s.id));
  const idx = pub.findIndex((s) => s.id === seen);
  const secs = pub.length ? (idx > 0 ? pub.slice(0, idx) : pub.slice(0, 1)) : all.slice(0, 1);
  const num = (s) => s.id.replace(/\s*\(.*\)/, ""); // the note after the number is English only
  $("ver").textContent = secs.length > 1 ? `${num(secs.at(-1))} → ${num(secs[0])}` : secs[0] ? num(secs[0]) : "";
  for (const sec of secs) {
    if (secs.length > 1) { const h = document.createElement("h2"); h.textContent = num(sec); $("list").append(h); }
    for (const it of sec.items) {
      const li = document.createElement("li");
      li.textContent = lang === "hu" && it.hu ? it.hu : it.en;
      if (li.textContent.startsWith("⚠")) li.className = "test"; // a test phase must stand out
      $("list").append(li);
    }
  }
}
async function main() {
  let lang = "en";
  try { const st = (await tauri.core.invoke("get_boot")).settings; lang = st.language; seen = st.seen_changelog || ""; } catch {}
  all = await (await fetch("changelog.json")).json();
  draw(lang);
  tauri.event.listen("language", (e) => draw(e.payload));
}
$("ok").addEventListener("click", async () => {
  try { await tauri.core.invoke("ack_changelog"); } catch {}
});
main();
