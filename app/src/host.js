// The page's link to the Rust side: settings file (instead of browser storage), window size, dialogs, prices.
const tauri = window.__TAURI__;
export const BOOT = window.BOOT; // what get_boot returned (boot.js)
export const invoke = (cmd, args) => tauri.core.invoke(cmd, args);
export const listen = (event, fn) => tauri.event.listen(event, fn);
export const openUrl = (url) => invoke("keep_open").then(() => tauri.opener.openUrl(url)).catch(() => {});
const copy = (v) => JSON.parse(JSON.stringify(v));
export const read = (k) => copy(BOOT.settings.store[k] ?? {});
export const write = (k, v) => { BOOT.settings.store[k] = copy(v); invoke("set_store", { key: k, value: v }); };
export function setOption(name, value) { BOOT.settings[name] = value; invoke("set_option", { name, value }); }
