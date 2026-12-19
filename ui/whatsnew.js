import { t, setLang } from "./i18n.js";
const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
async function main() {
  let lang = "en";
  try { lang = (await tauri.core.invoke("get_settings")).language; } catch {}
  setLang(lang);
  $("title").textContent = t("newTitle");
  $("ok").textContent = "OK";
  const all = await (await fetch("changelog.json")).json();
  // newest published section, or the unreleased notes when nothing is published yet
  const sec = all.find((s) => !/unreleased/i.test(s.id)) || all[0];
  if (!sec) return;
  $("ver").textContent = sec.id;
  for (const it of sec.items) {
    const li = document.createElement("li");
    li.textContent = lang === "hu" && it.hu ? it.hu : it.en;
    $("list").append(li);
  }
}
$("ok").addEventListener("click", async () => {
  try { await tauri.core.invoke("ack_changelog"); } catch {}
});
main();
