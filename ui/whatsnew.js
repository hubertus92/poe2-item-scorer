import { t, setLang } from "./i18n.js";
const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
async function main() {
  let lang = "en", seen = "";
  try { const st = await tauri.core.invoke("get_settings"); lang = st.language; seen = st.seen_changelog || ""; } catch {}
  setLang(lang);
  $("title").textContent = t("newTitle");
  $("ok").textContent = "OK";
  const all = await (await fetch("changelog.json")).json();
  // every numbered section newer than the last one seen; if none is new, the latest one; before any release: the unreleased notes
  const pub = all.filter((s) => !/unreleased/i.test(s.id));
  const idx = pub.findIndex((s) => s.id === seen);
  const secs = pub.length ? (idx > 0 ? pub.slice(0, idx) : pub.slice(0, 1)) : all.slice(0, 1);
  $("ver").textContent = secs.length > 1 ? `${secs.at(-1).id} → ${secs[0].id}` : secs[0]?.id || "";
  for (const sec of secs) {
    if (secs.length > 1) { const h = document.createElement("h2"); h.textContent = sec.id; $("list").append(h); }
    for (const it of sec.items) {
      const li = document.createElement("li");
      li.textContent = lang === "hu" && it.hu ? it.hu : it.en;
      $("list").append(li);
    }
  }
}
$("ok").addEventListener("click", async () => {
  try { await tauri.core.invoke("ack_changelog"); } catch {}
});
main();
