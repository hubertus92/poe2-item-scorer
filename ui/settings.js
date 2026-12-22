import { t, setLang } from "./i18n.js";
const tauri = window.__TAURI__;
const $ = (id) => document.getElementById(id);
let cur = null;

function comboFrom(e) {
  const k = e.code;
  let key = null;
  if (/^Key[A-Z]$/.test(k)) key = k.slice(3);
  else if (/^Digit\d$/.test(k)) key = k.slice(5);
  else if (/^F\d{1,2}$/.test(k)) key = k;
  else if (["Space", "Enter", "Tab", "Backquote", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash", "Semicolon", "Quote", "Comma", "Period", "Slash",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Insert", "Delete", "Home", "End", "PageUp", "PageDown"].includes(k)) key = k;
  else if (/^Numpad/.test(k)) key = k;
  if (!key) return null;
  const mods = [];
  if (e.ctrlKey) mods.push("Ctrl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  if (e.metaKey) mods.push("Super");
  if (!mods.length && !/^F\d/.test(key)) return "needmod";
  return [...mods, key].join("+");
}

function applyLang(l) {
  setLang(l);
  for (const e of document.querySelectorAll("[data-i]")) e.textContent = t(e.dataset.i);
}

function fill(s) {
  cur = s;
  $("lang").value = s.language === "hu" ? "hu" : "en";
  applyLang(s.language);
  $("hotkey").value = s.hotkey;
  $("copy").value = s.advanced_copy ? "adv" : "plain";
  $("req").checked = s.require_game;
  $("restore").checked = s.restore_clipboard;
  $("layout").value = s.layout === "tabs" ? "tabs" : "merged";
  $("anchor").value = s.anchor;
  $("xoff").value = s.x_offset;
  $("width").value = s.panel_width;
  $("opacity").value = s.opacity;
  $("opv").textContent = s.opacity + "%";
}

// While a new combo is being recorded the current hotkey is switched off: otherwise the system keeps that key press for
// the scorer and this window never sees it, so the old combo could not be picked again.
const hk = $("hotkey");
hk.addEventListener("focus", () => { hk.classList.add("rec"); hk.value = t("pressKeys"); tauri.core.invoke("pause_hotkey", { paused: true }); });
hk.addEventListener("blur", () => { hk.classList.remove("rec"); hk.value = cur.hotkey; tauri.core.invoke("pause_hotkey", { paused: false }); });
hk.addEventListener("keydown", (e) => {
  e.preventDefault();
  if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
  const c = comboFrom(e);
  if (c === "needmod") { $("msg").className = ""; $("msg").textContent = t("needMod"); return; }
  if (!c) return;
  cur.hotkey = c; hk.value = c; hk.blur(); $("msg").textContent = "";
});
$("opacity").addEventListener("input", () => { $("opv").textContent = $("opacity").value + "%"; });
$("cancel").addEventListener("click", () => tauri.core.invoke("close_window"));
$("save").addEventListener("click", async () => {
  const s = {
    hotkey: cur.hotkey,
    require_game: $("req").checked,
    restore_clipboard: $("restore").checked,
    advanced_copy: $("copy").value === "adv",
    panel_width: +$("width").value || 440,
    anchor: $("anchor").value,
    layout: $("layout").value,
    x_offset: parseInt($("xoff").value || "0", 10) || 0,
    opacity: +$("opacity").value,
    language: $("lang").value,
  };
  try { await tauri.core.invoke("save_settings", { settings: s }); cur = s; applyLang(s.language); $("msg").className = "ok"; $("msg").textContent = t("saved"); }
  catch (err) { $("msg").className = ""; $("msg").textContent = String(err); }
});

// Updates: the same check as the automatic one, started by hand (this button, or "Check for updates" in the tray menu).
async function checkUpdate() {
  const m = $("updmsg"), b = $("updbtn");
  if (b.disabled) return;
  b.disabled = true; m.className = ""; m.textContent = t("updChecking");
  try {
    const v = await tauri.core.invoke("check_update_now");
    m.className = "ok"; m.textContent = v ? t("updReady").replace("{v}", v) : t("updLatest");
  } catch { m.className = "bad"; m.textContent = t("updError"); }
  b.disabled = false;
}
$("updbtn").addEventListener("click", checkUpdate);
const checkIfAsked = async () => { if (await tauri.core.invoke("take_check")) checkUpdate(); };
tauri.event.listen("check-update", checkIfAsked);
fetch("version.json").then((r) => r.json()).then((v) => { $("ver").textContent = "v" + v.version; }).catch(() => {});
tauri.core.invoke("get_settings").then(fill).then(checkIfAsked);
