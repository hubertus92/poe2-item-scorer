// Start message: the database is not expanded any more, use at your own responsibility.
import { t, setLang } from "./i18n.js";
const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
async function main() {
  let lang = "en";
  try { lang = (await tauri.core.invoke("get_settings")).language; } catch {}
  setLang(lang);
  $("title").textContent = t("noticeTitle");
  $("text").textContent = t("noticeText");
  $("hideL").textContent = t("noticeHide");
  $("ok").textContent = "OK";
}
$("ok").addEventListener("click", async () => {
  try { await tauri.core.invoke("ack_notice", { hide: $("hide").checked }); } catch {}
});
main();
