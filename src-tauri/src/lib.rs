mod sys;

use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize,
};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Tiny diagnostic log (%TEMP%/poe2scorer.log), only a few lines per hotkey press.
fn log(msg: &str) {
    use std::io::Write;
    let path = std::env::temp_dir().join("poe2scorer.log");
    if let Ok(meta) = std::fs::metadata(&path) {
        if meta.len() > 200_000 {
            let _ = std::fs::remove_file(&path);
        }
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        let _ = writeln!(f, "{t} {msg}");
    }
}

/// The settings file. What the program's page keeps (the user's own levels, theme, league, tour seen) is in `store`.
/// A file of an older version loads too: what it no longer uses is left out.
#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub hotkey: String,
    pub require_game: bool,
    pub restore_clipboard: bool,
    pub close_outside: bool,    // hide the panel when the user clicks elsewhere
    pub close_trade: bool,      // hide the panel once a trade link has opened
    pub language: String,       // "en" | "hu"
    pub seen_changelog: String, // id of the last "What's new" section the user has seen
    /// where the panel was dragged: its right edge and top, in physical px from the game window's corner
    pub pos: Option<(i32, i32)>,
    pub store: serde_json::Map<String, Value>,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            hotkey: "Ctrl+Q".into(),
            require_game: true,
            restore_clipboard: true,
            close_outside: false,
            close_trade: false,
            language: "en".into(),
            seen_changelog: String::new(),
            pos: None,
            store: Default::default(),
        }
    }
}

struct AppState {
    settings: Mutex<Settings>,
    busy: AtomicBool,
    last: Mutex<Instant>,
    game_hwnd: AtomicIsize,
    /// the last window in front that is not ours: closing the panel goes back to it
    behind: AtomicIsize,
    /// size of the panel as last shown (css px), for the next hotkey press
    panel: Mutex<(f64, f64)>,
    /// the panel (not the settings window) is what the window shows
    in_panel: AtomicBool,
    /// the user is dragging the window: its moves are remembered
    dragging: AtomicBool,
    pending: Mutex<Option<String>>,
    update: Mutex<Option<ReadyUpdate>>,
    /// the updater plugin started (without it there is nothing to check with)
    updater_ok: AtomicBool,
}

/// An update that is already downloaded and waits for the app to be closed.
struct ReadyUpdate {
    update: tauri_plugin_updater::Update,
    bytes: Vec<u8>,
}

fn ready_version(app: &AppHandle) -> Option<String> {
    app.state::<AppState>().update.lock().unwrap().as_ref().map(|u| u.update.version.clone())
}

/// Looks for a newer GitHub Release (a few KB request), downloads it quietly, and remembers it; it is installed when the app closes.
/// A download that already waits is replaced when an even newer release is out, so one restart reaches the latest one.
/// Returns the version that waits for the app to close, or None when this is the latest one.
async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    let ready = ready_version(&app);
    match fetch_update(&app, ready.as_deref()).await {
        Ok(Some(v)) => Ok(Some(v)),
        Ok(None) => Ok(ready),
        // the newer one could not be fetched: the download that waits is still good
        Err(e) if ready.is_some() => {
            log(&e);
            Ok(ready)
        }
        Err(e) => Err(e),
    }
}

/// Downloads the latest release unless it is `ready` (already downloaded). None: nothing new was downloaded.
async fn fetch_update(app: &AppHandle, ready: Option<&str>) -> Result<Option<String>, String> {
    use tauri_plugin_updater::UpdaterExt;
    if !app.state::<AppState>().updater_ok.load(Ordering::Relaxed) {
        return Err("updater not started".into());
    }
    let upd = app.updater().map_err(|e| format!("updater unavailable: {e}"))?;
    let Some(update) = upd.check().await.map_err(|e| format!("update check failed: {e}"))? else {
        return Ok(None);
    };
    if ready == Some(update.version.as_str()) {
        return Ok(None);
    }
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| format!("update download failed: {e}"))?;
    let v = update.version.clone();
    log(&format!("update {v} downloaded"));
    *app.state::<AppState>().update.lock().unwrap() = Some(ReadyUpdate { update, bytes });
    let _ = app.emit("update-ready", v.clone());
    Ok(Some(v))
}

/// "Check for updates" button of the settings.
#[tauri::command]
async fn check_update_now(app: AppHandle) -> Result<Option<String>, String> {
    let r = check_update(app).await;
    if let Err(e) = &r {
        log(e);
    }
    r
}

fn config_file(app: &AppHandle, name: &str) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join(name))
}

fn write_config(app: &AppHandle, name: &str, text: &str) {
    if let Some(p) = config_file(app, name) {
        if let Some(d) = p.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        let _ = std::fs::write(p, text);
    }
}

fn persist(app: &AppHandle) {
    let s = app.state::<AppState>().settings.lock().unwrap().clone();
    if let Ok(j) = serde_json::to_string_pretty(&s) {
        write_config(app, "settings.json", &j);
    }
}

// ---- the window: as big as what the page shows

/// (left, top, width, height) of the game window, or of the monitor where the game's window is not known; physical px.
fn screen(app: &AppHandle) -> (i32, i32, i32, i32, bool) {
    let mut g = app.state::<AppState>().game_hwnd.load(Ordering::Relaxed);
    if g == 0 {
        g = sys::find_game().unwrap_or(0);
    }
    if let Some((x, y, w, h)) = sys::window_rect(g) {
        if w > 200 && h > 200 {
            return (x, y, w, h, true);
        }
    }
    let monitor = app.get_webview_window("panel").and_then(|p| p.current_monitor().ok().flatten().or_else(|| p.primary_monitor().ok().flatten()));
    match monitor {
        Some(m) => (m.position().x, m.position().y, m.size().width as i32, m.size().height as i32, false),
        None => (0, 0, 1920, 1080, false),
    }
}

fn scale_of(app: &AppHandle) -> f64 {
    app.get_webview_window("panel").and_then(|p| p.scale_factor().ok()).unwrap_or(1.0)
}

/// The game window (or monitor) and where the panel's right edge and top belong in it (css px).
#[derive(Clone, Copy, Serialize)]
struct Area {
    w: f64,
    h: f64,
    right: f64,
    top: f64,
}

fn area(app: &AppHandle) -> Area {
    let (_, _, gw, gh, game) = screen(app);
    let scale = scale_of(app);
    let (right, top) = anchor(app, gw, gh, game);
    Area { w: gw as f64 / scale, h: gh as f64 / scale, right: right as f64 / scale, top: top as f64 / scale }
}

/// The panel's right edge and top: where it was dragged, otherwise at the left of the inventory.
fn anchor(app: &AppHandle, gw: i32, gh: i32, game: bool) -> (i32, i32) {
    let inventory = if game { (gh as f64 * 0.613).round() as i32 } else { 0 };
    let (right, top) = app.state::<AppState>().settings.lock().unwrap().pos.unwrap_or((gw - inventory, 0));
    (right.clamp(0, gw), top.clamp(0, (gh - 120).max(0)))
}

/// Puts the window beside the inventory (or where it was dragged), in the middle for the settings and the help,
/// or over the whole game for the first start tour.
fn dock(app: &AppHandle, mode: &str, width: f64, height: f64) {
    let Some(win) = app.get_webview_window("panel") else { return };
    let st = app.state::<AppState>();
    st.dragging.store(false, Ordering::Relaxed);
    st.in_panel.store(mode == "panel", Ordering::Relaxed);
    let (gx, gy, gw, gh, game) = screen(app);
    let scale = scale_of(app);
    let mut w = ((width * scale).round() as i32).clamp(1, gw);
    let mut h = ((height * scale).round() as i32).clamp(1, gh);
    let (x, y) = if mode == "full" {
        (w, h) = (gw, gh);
        (gx, gy)
    } else if mode == "center" {
        (gx + (gw - w) / 2, gy + (gh - h) / 2)
    } else {
        let (right, top) = anchor(app, gw, gh, game);
        h = h.min(gh - top);
        // grows to the left of its right edge; where there is no room it reaches over to the right
        (gx + (right - w).clamp(0, gw - w), gy + top)
    };
    let _ = win.set_size(PhysicalSize::new(w as u32, h as u32));
    let _ = win.set_position(PhysicalPosition::new(x, y));
}

#[tauri::command]
fn fit(app: AppHandle, mode: String, width: f64, height: f64) -> Area {
    if mode == "panel" {
        *app.state::<AppState>().panel.lock().unwrap() = (width, height);
    }
    dock(&app, &mode, width, height);
    if let Some(w) = app.get_webview_window("panel") {
        let shown = w.is_visible().unwrap_or(false);
        if !shown {
            let _ = w.show();
        }
        if !shown || mode != "panel" {
            let _ = w.set_focus();
        }
    }
    // What's new stays in front of the tour
    if let Some(n) = app.get_webview_window("whatsnew") {
        let _ = n.set_focus();
    }
    area(&app)
}

#[tauri::command]
fn drag_panel(app: AppHandle) {
    if let Some(w) = app.get_webview_window("panel") {
        app.state::<AppState>().dragging.store(true, Ordering::Relaxed);
        let _ = w.start_dragging();
    }
}

/// The panel was moved during the tour (css px inside the game window).
#[tauri::command]
fn set_pos(app: AppHandle, right: f64, top: f64) {
    let scale = scale_of(&app);
    app.state::<AppState>().settings.lock().unwrap().pos = Some(((right * scale).round() as i32, (top * scale).round() as i32));
    persist(&app);
}

/// "Back beside the inventory"
#[tauri::command]
fn reset_pos(app: AppHandle) {
    app.state::<AppState>().settings.lock().unwrap().pos = None;
    persist(&app);
}

#[tauri::command]
fn hide_panel(app: AppHandle) {
    let st = app.state::<AppState>();
    // Focus is handed back only if the panel holds it, and to what was in front before it: the game,
    // or the browser after a trade link. Never the game over the browser.
    let mut had_focus = false;
    if let Some(w) = app.get_webview_window("panel") {
        had_focus = w.is_focused().unwrap_or(false);
        let _ = w.hide();
    }
    persist(&app);
    if had_focus {
        let behind = st.behind.load(Ordering::Relaxed);
        let back = if behind != 0 { behind } else { st.game_hwnd.load(Ordering::Relaxed) };
        if back != 0 {
            sys::set_foreground(back);
        }
    }
}

// ---- "Close when you click elsewhere"

fn close_panel_if_shown(app: &AppHandle) {
    let st = app.state::<AppState>();
    if st.busy.load(Ordering::SeqCst) || !st.in_panel.load(Ordering::Relaxed) || !st.settings.lock().unwrap().close_outside {
        return;
    }
    let Some(w) = app.get_webview_window("panel") else { return };
    if !w.is_visible().unwrap_or(false) {
        return;
    }
    let _ = w.hide();
    persist(app);
    let _ = app.emit_to("panel", "closed-outside", ());
}

/// Windows: a real mouse click outside the program closes the panel. Losing the focus alone does not
/// (Print Screen's snip, Alt+Tab), and the click counts also when the panel had no focus any more.
#[cfg(windows)]
fn watch_clicks(app: AppHandle) {
    std::thread::spawn(move || {
        let mut held = false;
        loop {
            std::thread::sleep(Duration::from_millis(25));
            if let Some(h) = sys::foreground_other() {
                app.state::<AppState>().behind.store(h, Ordering::Relaxed);
            }
            if sys::mouse_pressed(&mut held) && sys::under_mouse_is_elsewhere() {
                close_panel_if_shown(&app);
            }
        }
    });
}

// ---- what the page asks for and saves

#[derive(Serialize)]
struct Boot {
    settings: Settings,
    version: &'static str,
    build: Option<&'static str>,
    area: Area,
    update: Option<String>,
    prices: Option<String>,
}

#[tauri::command]
fn get_boot(app: AppHandle) -> Boot {
    // taken first: area() locks the settings too
    let settings = app.state::<AppState>().settings.lock().unwrap().clone();
    Boot {
        settings,
        version: env!("CARGO_PKG_VERSION"),
        build: option_env!("GITHUB_SHA").map(|s| s.get(..7).unwrap_or(s)),
        area: area(&app),
        update: ready_version(&app),
        prices: config_file(&app, "prices.json").and_then(|p| std::fs::read_to_string(p).ok()),
    }
}

#[tauri::command]
fn set_store(app: AppHandle, key: String, value: Value) {
    app.state::<AppState>().settings.lock().unwrap().store.insert(key, value);
    persist(&app);
}

#[tauri::command]
fn set_option(app: AppHandle, name: String, value: Value) {
    {
        let st = app.state::<AppState>();
        let mut s = st.settings.lock().unwrap();
        match name.as_str() {
            "require_game" => s.require_game = value.as_bool().unwrap_or(true),
            "restore_clipboard" => s.restore_clipboard = value.as_bool().unwrap_or(true),
            "close_outside" => s.close_outside = value.as_bool().unwrap_or(false),
            "close_trade" => s.close_trade = value.as_bool().unwrap_or(false),
            "language" => s.language = if value.as_str() == Some("hu") { "hu".into() } else { "en".into() },
            _ => return,
        }
    }
    persist(&app);
    if name == "language" {
        let language = app.state::<AppState>().settings.lock().unwrap().language.clone();
        let _ = app.emit_to("whatsnew", "language", language);
    }
}

/// The settings record a new hotkey: switch the current one off meanwhile, or its own combo never reaches the window.
#[tauri::command]
fn pause_hotkey(app: AppHandle, paused: bool) {
    let hotkey = app.state::<AppState>().settings.lock().unwrap().hotkey.clone();
    let gs = app.global_shortcut();
    if paused {
        let _ = gs.unregister(hotkey.as_str());
    } else if !gs.is_registered(hotkey.as_str()) {
        if let Err(e) = gs.register(hotkey.as_str()) {
            log(&format!("could not register hotkey {hotkey}: {e}"));
        }
    }
}

#[tauri::command]
fn set_hotkey(app: AppHandle, hotkey: String) -> Result<(), String> {
    let old = app.state::<AppState>().settings.lock().unwrap().hotkey.clone();
    let gs = app.global_shortcut();
    let _ = gs.unregister(old.as_str());
    if let Err(e) = gs.register(hotkey.as_str()) {
        let _ = gs.register(old.as_str());
        return Err(e.to_string());
    }
    app.state::<AppState>().settings.lock().unwrap().hotkey = hotkey;
    persist(&app);
    Ok(())
}

/// Levels files are small; anything bigger is not one.
const LEVELS_MAX: u64 = 200_000;

fn dialog(app: &AppHandle) -> tauri_plugin_dialog::FileDialogBuilder<tauri::Wry> {
    let d = app.dialog().file().add_filter("JSON", &["json"]);
    match app.get_webview_window("panel") {
        Some(w) => d.set_parent(&w),
        None => d,
    }
}

/// false: the user closed the dialog
#[tauri::command]
async fn save_levels_file(app: AppHandle, text: String, name: String) -> Result<bool, String> {
    let Some(file) = dialog(&app).set_file_name(name).blocking_save_file() else { return Ok(false) };
    let path = file.into_path().map_err(|e| e.to_string())?;
    std::fs::write(path, text).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn open_levels_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(file) = dialog(&app).blocking_pick_file() else { return Ok(None) };
    let path = file.into_path().map_err(|e| e.to_string())?;
    if std::fs::metadata(&path).map_err(|e| e.to_string())?.len() > LEVELS_MAX {
        return Err("big".into());
    }
    std::fs::read_to_string(path).map(Some).map_err(|e| e.to_string())
}

/// The one shared price file, made by a scheduled GitHub Action (the program never calls poe.ninja itself).
const PRICES_URL: &str = "https://raw.githubusercontent.com/hubertus92/poe2-item-scorer/prices/prices.json";

#[tauri::command]
async fn refresh_prices(app: AppHandle) -> Result<String, String> {
    let client = reqwest::Client::builder().user_agent("poe2-item-scorer").timeout(Duration::from_secs(15)).build().map_err(|e| e.to_string())?;
    let mut res = client.get(PRICES_URL).send().await.and_then(|r| r.error_for_status()).map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    while let Some(chunk) = res.chunk().await.map_err(|e| e.to_string())? {
        bytes.extend_from_slice(&chunk);
        if bytes.len() > 1_000_000 {
            return Err("too big".into());
        }
    }
    let text = String::from_utf8(bytes).map_err(|e| e.to_string())?;
    serde_json::from_str::<Vec<Value>>(&text).map_err(|e| e.to_string())?;
    write_config(&app, "prices.json", &text);
    Ok(text)
}

const CHANGELOG: &str = include_str!("../../CHANGELOG.md");

/// Heading of the newest published (numbered) CHANGELOG section, e.g. "v0.8.31 (2026-12-20)".
fn published_id() -> Option<String> {
    CHANGELOG.lines().find(|l| l.starts_with("## ") && !l.contains("Unreleased")).map(|l| l[3..].trim().to_string())
}

fn show_whatsnew(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("whatsnew") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let first = !app.state::<AppState>().settings.lock().unwrap().store.contains_key("tour-seen-v1");
    let mut b = tauri::WebviewWindowBuilder::new(app, "whatsnew", tauri::WebviewUrl::App("whatsnew.html".into()))
        .title("PoE2 Item Scorer - What's new")
        .inner_size(460.0, 520.0)
        .always_on_top(true)
        .focused(true);
    if first {
        // the tour's welcome bubble is in the middle of the screen
        let (gx, gy, gw, gh, _) = screen(app);
        let scale = scale_of(app);
        let (w, h) = (gw as f64 / scale, gh as f64 / scale);
        b = b.position(gx as f64 / scale + (w / 2.0 - 660.0).max(0.0), gy as f64 / scale + ((h - 520.0) / 2.0).max(0.0));
    } else {
        b = b.center();
    }
    if let Some(panel) = app.get_webview_window("panel") {
        b = match b.parent(&panel) {
            Ok(b) => b,
            Err(e) => return log(&format!("what's new: {e}")),
        };
    }
    let _ = b.build();
}

/// The What's new window marks the newest published section as seen.
#[tauri::command]
fn ack_changelog(app: AppHandle) {
    if let Some(w) = app.get_webview_window("whatsnew") {
        let _ = w.close();
    }
    let Some(id) = published_id() else { return };
    app.state::<AppState>().settings.lock().unwrap().seen_changelog = id;
    persist(&app);
}

/// Close button of the What's new window (window.close() leaves a blank webview behind).
#[tauri::command]
fn close_window(window: tauri::WebviewWindow) {
    let _ = window.close();
}

/// The panel asks once it is ready: an item copied while the page was still loading.
#[tauri::command]
fn take_pending(app: AppHandle) -> Option<String> {
    app.state::<AppState>().pending.lock().unwrap().take()
}

fn on_hotkey(app: &AppHandle) {
    trigger(app, false);
}

/// manual: score whatever is on the clipboard now (tray menu; also the Wayland fallback).
fn trigger(app: &AppHandle, manual: bool) {
    let st = app.state::<AppState>();
    if st.busy.swap(true, Ordering::SeqCst) {
        return;
    }
    {
        let mut last = st.last.lock().unwrap();
        if last.elapsed() < Duration::from_millis(300) {
            st.busy.store(false, Ordering::SeqCst);
            return;
        }
        *last = Instant::now();
    }
    let s = st.settings.lock().unwrap().clone();
    log("hotkey");
    run_flow(app, &s, manual);
    st.busy.store(false, Ordering::SeqCst);
}

/// Put on the clipboard on Linux before the copy keystroke; anything else that appears is the game's answer.
const COPY_MARKER: &str = "__poe2_item_scorer_wait__";

fn run_flow(app: &AppHandle, s: &Settings, manual: bool) {
    let st = app.state::<AppState>();
    let Some(panel) = app.get_webview_window("panel") else { return };
    #[cfg(windows)]
    let own = panel.hwnd().map(|h| h.0 as isize).unwrap_or(0);
    #[cfg(not(windows))]
    let own = 0isize;
    // Wayland cannot send a copy keystroke: the user copies the item by hand, then presses the hotkey / tray entry.
    let manual = manual || sys::is_wayland();

    // Which window is the game? If our own panel has focus, the game is the one we remembered.
    let (fg, title) = sys::foreground().unwrap_or((0, String::new()));
    if manual {
    } else if fg != 0 && fg == own {
        let g = st.game_hwnd.load(Ordering::Relaxed);
        if g == 0 {
            return;
        }
        sys::set_foreground(g);
        std::thread::sleep(Duration::from_millis(60));
    } else if s.require_game && fg != 0 && !title.contains("Path of Exile 2") {
        log("ignored: foreground window is not Path of Exile 2");
        return;
    } else if fg != 0 {
        st.game_hwnd.store(fg, Ordering::Relaxed);
    }

    // Wait until the user lets go of the hotkey modifiers, then send ONE copy keystroke.
    let t0 = Instant::now();
    while sys::modifiers_down() && t0.elapsed() < Duration::from_millis(400) {
        std::thread::sleep(Duration::from_millis(10));
    }
    let Ok(mut cb) = arboard::Clipboard::new() else { return };
    let old = if s.restore_clipboard && !manual { cb.get_text().ok() } else { None };
    if !manual {
        // Linux clipboard managers (e.g. KDE Klipper) may undo a clear, so a marker text is written there instead.
        if cfg!(target_os = "linux") {
            let _ = cb.set_text(COPY_MARKER);
        } else {
            let _ = cb.clear();
        }
        // Ctrl+Alt+C: the mod details are needed
        if let Err(e) = sys::send_copy(true) {
            log(&format!("copy keystroke failed: {e}"));
        }
    }

    let mut text = String::new();
    let t1 = Instant::now();
    // Proton can answer the copy more slowly than the native Windows game.
    let copy_wait = if cfg!(target_os = "linux") { 600 } else { 350 };
    while t1.elapsed() < Duration::from_millis(if manual { 20 } else { copy_wait }) {
        std::thread::sleep(Duration::from_millis(10));
        if let Ok(t) = cb.get_text() {
            if !t.is_empty() && t != COPY_MARKER {
                text = t;
                break;
            }
        }
    }
    if let Some(o) = old {
        let _ = cb.set_text(o);
    } else if cfg!(target_os = "linux") && !manual && text.is_empty() {
        let _ = cb.clear(); // do not leave the marker behind
    }
    if text.is_empty() {
        log("clipboard stayed empty (no item under cursor or copy not accepted)");
        return;
    }
    log(&format!("copied {} chars", text.len()));

    // Beside the inventory, in the size it had last time; the page then resizes the window to what it shows.
    // Shown right away (hidden webviews may not run scripts).
    let (w, h) = *st.panel.lock().unwrap();
    dock(app, "panel", w, h);
    let _ = panel.show();
    let _ = panel.set_focus();
    *st.pending.lock().unwrap() = Some(text.clone());
    #[derive(Clone, Serialize)]
    struct Item {
        text: String,
        area: Area,
    }
    let _ = app.emit_to("panel", "item-text", Item { text, area: area(app) });
    log("panel shown");
}

async fn tokio_sleep(d: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(d)).await;
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _sc, ev| {
                    if ev.state() == ShortcutState::Pressed {
                        let app = app.clone();
                        std::thread::spawn(move || on_hotkey(&app));
                    }
                })
                .build(),
        )
        .manage(AppState {
            settings: Mutex::new(Settings::default()),
            busy: AtomicBool::new(false),
            last: Mutex::new(Instant::now() - Duration::from_secs(5)),
            game_hwnd: AtomicIsize::new(0),
            behind: AtomicIsize::new(0),
            panel: Mutex::new((418.0, 700.0)),
            in_panel: AtomicBool::new(true),
            dragging: AtomicBool::new(false),
            pending: Mutex::new(None),
            update: Mutex::new(None),
            updater_ok: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![get_boot, fit, drag_panel, set_pos, reset_pos, hide_panel, set_store, set_option, set_hotkey, pause_hotkey, save_levels_file, open_levels_file, refresh_prices, ack_changelog, take_pending, close_window, check_update_now])
        .on_window_event(|window, event| {
            // elsewhere there is no click to watch: losing the focus closes the panel
            #[cfg(not(windows))]
            if let tauri::WindowEvent::Focused(false) = event {
                if window.label() == "panel" {
                    close_panel_if_shown(window.app_handle());
                }
            }
            // remember where the user dragged the panel
            let tauri::WindowEvent::Moved(p) = event else { return };
            let app = window.app_handle();
            let st = app.state::<AppState>();
            if window.label() != "panel" || !st.dragging.load(Ordering::Relaxed) || !st.in_panel.load(Ordering::Relaxed) {
                return;
            }
            let Ok(size) = window.outer_size() else { return };
            let (gx, gy, ..) = screen(app);
            st.settings.lock().unwrap().pos = Some((p.x + size.width as i32 - gx, p.y - gy));
        })
        .setup(|app| {
            if let Some(txt) = config_file(app.handle(), "settings.json").and_then(|p| std::fs::read_to_string(p).ok()) {
                if let Ok(saved) = serde_json::from_str::<Settings>(&txt) {
                    *app.state::<AppState>().settings.lock().unwrap() = saved;
                }
            }
            let (hotkey, seen) = {
                let g = app.state::<AppState>().settings.lock().unwrap().clone();
                (g.hotkey, g.seen_changelog)
            };
            if published_id().map(|id| id != seen).unwrap_or(false) {
                show_whatsnew(app.handle());
            }
            // Auto-update: check shortly after start and then every hour. Failures (offline, no key yet) are only logged.
            if let Err(e) = app.handle().plugin(tauri_plugin_updater::Builder::new().build()) {
                log(&format!("updater plugin not started: {e}"));
            } else {
                app.state::<AppState>().updater_ok.store(true, Ordering::Relaxed);
                let h = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    tokio_sleep(Duration::from_secs(20)).await;
                    loop {
                        if let Err(e) = check_update(h.clone()).await {
                            log(&e);
                        }
                        tokio_sleep(Duration::from_secs(3600)).await;
                    }
                });
            }
            #[cfg(windows)]
            watch_clicks(app.handle().clone());
            if let Err(e) = app.global_shortcut().register(hotkey.as_str()) {
                log(&format!("could not register hotkey {hotkey}: {e}"));
            }

            let settings = MenuItem::with_id(app, "settings", "Settings...", true, None::<&str>)?;
            let clip = MenuItem::with_id(app, "clip", "Score clipboard", true, None::<&str>)?;
            let news = MenuItem::with_id(app, "news", "What's new", true, None::<&str>)?;
            let update = MenuItem::with_id(app, "update", "Check for updates", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&clip, &settings, &news, &update, &quit])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip(concat!("PoE2 Item Scorer v", env!("CARGO_PKG_VERSION")))
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    "settings" => {
                        let _ = app.emit_to("panel", "open-settings", false);
                    }
                    "news" => show_whatsnew(app),
                    "update" => {
                        let _ = app.emit_to("panel", "open-settings", true);
                    }
                    "clip" => {
                        let app = app.clone();
                        std::thread::spawn(move || trigger(&app, true));
                    }
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building app")
        .run(|app, event| {
            // Install a downloaded update when the app closes (on Windows the installer starts and takes over).
            if let tauri::RunEvent::Exit = event {
                persist(app);
                if let Some(r) = app.state::<AppState>().update.lock().unwrap().take() {
                    if let Err(e) = r.update.install(r.bytes) {
                        log(&format!("update install failed: {e}"));
                    }
                }
            }
        });
}
