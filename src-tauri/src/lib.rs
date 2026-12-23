mod sys;

use std::sync::atomic::{AtomicBool, AtomicI32, AtomicIsize, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize,
};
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

/// Settings (made editable in the Settings window in a later step).
#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub hotkey: String,
    pub require_game: bool,
    pub restore_clipboard: bool,
    pub advanced_copy: bool, // Ctrl+Alt+C (mod tiers) instead of Ctrl+C
    pub panel_width: f64,    // logical px
    pub anchor: String,      // "inventory" | "right" | "left"
    pub x_offset: i32,       // logical px
    pub opacity: u8,         // 40..=100
    pub language: String,    // "en" | "hu"
    pub layout: String,      // "merged" | "tabs"
    pub seen_changelog: String, // id of the last "What's new" section the user has seen
    pub hide_notice: bool,   // "don't show again" of the start message
    #[serde(default)]
    pub width_rev: u8,       // 0 = saved before the default width grew from 340 to 440
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            hotkey: "Ctrl+Q".into(),
            require_game: true,
            restore_clipboard: true,
            advanced_copy: true,
            panel_width: 440.0,
            anchor: "inventory".into(),
            x_offset: 0,
            opacity: 100,
            language: "en".into(),
            layout: "merged".into(),
            seen_changelog: String::new(),
            hide_notice: false,
            width_rev: 1,
        }
    }
}

struct AppState {
    settings: Mutex<Settings>,
    busy: AtomicBool,
    last: Mutex<Instant>,
    game_hwnd: AtomicIsize,
    max_h: AtomicI32,
    last_h: AtomicI32,
    pending: Mutex<Option<String>>,
    update: Mutex<Option<ReadyUpdate>>,
    /// the updater plugin started (without it there is nothing to check with)
    updater_ok: AtomicBool,
    /// "Check for updates" was picked in the tray menu: the settings window runs the check once it is open
    check_asked: AtomicBool,
}

/// An update that is already downloaded and waits for the app to be closed.
struct ReadyUpdate {
    update: tauri_plugin_updater::Update,
    bytes: Vec<u8>,
}

/// The panel asks at startup whether an update is waiting (version, or null).
#[tauri::command]
fn get_update(app: AppHandle) -> Option<String> {
    app.state::<AppState>().update.lock().unwrap().as_ref().map(|u| u.update.version.clone())
}

/// Looks for a newer GitHub Release (a few KB request), downloads it quietly, and remembers it; it is installed when the app closes.
/// Returns the version that waits for the app to close, or None when this is the latest one.
async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_updater::UpdaterExt;
    if let Some(v) = get_update(app.clone()) {
        return Ok(Some(v));
    }
    if !app.state::<AppState>().updater_ok.load(Ordering::Relaxed) {
        return Err("updater not started".into());
    }
    let upd = app.updater().map_err(|e| format!("updater unavailable: {e}"))?;
    let Some(update) = upd.check().await.map_err(|e| format!("update check failed: {e}"))? else {
        return Ok(None);
    };
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| format!("update download failed: {e}"))?;
    let v = update.version.clone();
    log(&format!("update {v} downloaded"));
    *app.state::<AppState>().update.lock().unwrap() = Some(ReadyUpdate { update, bytes });
    let _ = app.emit("update-ready", v.clone());
    Ok(Some(v))
}

/// "Check for updates" button of the settings window.
#[tauri::command]
async fn check_update_now(app: AppHandle) -> Result<Option<String>, String> {
    let r = check_update(app).await;
    if let Err(e) = &r {
        log(e);
    }
    r
}

/// The settings window asks whether it was opened from the tray's "Check for updates".
#[tauri::command]
fn take_check(app: AppHandle) -> bool {
    app.state::<AppState>().check_asked.swap(false, Ordering::Relaxed)
}


/// Called by the panel after rendering: resize to the content height (css px) and show.
#[tauri::command]
fn show_fitted(app: AppHandle, height: f64) {
    let Some(w) = app.get_webview_window("panel") else { return };
    let scale = w.scale_factor().unwrap_or(1.0);
    let max_h = app.state::<AppState>().max_h.load(Ordering::Relaxed).max(200);
    let h = ((height * scale).ceil() as i32 + 2).clamp(80, max_h);
    app.state::<AppState>().last_h.store(h, Ordering::Relaxed);
    if let Ok(cur) = w.inner_size() {
        let _ = w.set_size(PhysicalSize::new(cur.width, h as u32));
    }
    let _ = w.show();
    let _ = w.set_focus();
}

fn settings_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("settings.json"))
}

#[tauri::command]
fn get_settings(app: AppHandle) -> Settings {
    app.state::<AppState>().settings.lock().unwrap().clone()
}

/// The settings window records a new hotkey: switch the current one off meanwhile, or its own combo never reaches the window.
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
fn save_settings(app: AppHandle, settings: Settings) -> Result<(), String> {
    let st = app.state::<AppState>();
    let old = st.settings.lock().unwrap().clone();
    let mut s = settings;
    s.seen_changelog = old.seen_changelog.clone();
    s.hide_notice = old.hide_notice;
    s.width_rev = 1;
    s.panel_width = s.panel_width.clamp(260.0, 700.0);
    s.opacity = s.opacity.clamp(40, 100);
    s.x_offset = s.x_offset.clamp(-3000, 3000);
    if s.hotkey != old.hotkey {
        let gs = app.global_shortcut();
        let _ = gs.unregister(old.hotkey.as_str());
        if let Err(e) = gs.register(s.hotkey.as_str()) {
            let _ = gs.register(old.hotkey.as_str());
            return Err(format!("Cannot use this hotkey ({e}). Maybe another program uses it."));
        }
    }
    if let Some(p) = settings_path(&app) {
        if let Some(d) = p.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        if let Ok(j) = serde_json::to_string_pretty(&s) {
            let _ = std::fs::write(p, j);
        }
    }
    *st.settings.lock().unwrap() = s.clone();
    let _ = app.emit("settings-changed", &s);
    Ok(())
}

#[tauri::command]
async fn open_settings(app: AppHandle) {
    show_settings(&app);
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
    let _ = tauri::WebviewWindowBuilder::new(app, "whatsnew", tauri::WebviewUrl::App("whatsnew.html".into()))
        .title("PoE2 Item Scorer - What's new")
        .inner_size(460.0, 520.0)
        .center()
        .always_on_top(true)
        .focused(true)
        .build();
}

/// The What's new window marks the newest published section as seen.
#[tauri::command]
fn ack_changelog(app: AppHandle) {
    if let Some(w) = app.get_webview_window("whatsnew") {
        let _ = w.close();
    }
    let Some(id) = published_id() else { return };
    let st = app.state::<AppState>();
    let mut cur = st.settings.lock().unwrap();
    cur.seen_changelog = id;
    if let Some(p) = settings_path(&app) {
        if let Ok(j) = serde_json::to_string_pretty(&*cur) {
            let _ = std::fs::write(p, j);
        }
    }
}

/// Start message (final version, own responsibility). It never takes the focus from the game.
fn show_notice(app: &AppHandle) {
    if app.state::<AppState>().settings.lock().unwrap().hide_notice || app.get_webview_window("notice").is_some() {
        return;
    }
    let _ = tauri::WebviewWindowBuilder::new(app, "notice", tauri::WebviewUrl::App("notice.html".into()))
        .title("PoE2 Item Scorer")
        .inner_size(420.0, 230.0)
        .resizable(false)
        .center()
        .always_on_top(true)
        .focused(false)
        .build();
}

#[tauri::command]
fn ack_notice(app: AppHandle, hide: bool) {
    if let Some(w) = app.get_webview_window("notice") {
        let _ = w.close();
    }
    if !hide {
        return;
    }
    let st = app.state::<AppState>();
    let mut cur = st.settings.lock().unwrap();
    cur.hide_notice = true;
    if let Some(p) = settings_path(&app) {
        if let Some(d) = p.parent() {
            let _ = std::fs::create_dir_all(d);
        }
        if let Ok(j) = serde_json::to_string_pretty(&*cur) {
            let _ = std::fs::write(p, j);
        }
    }
}

fn show_settings(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.unminimize();
        let _ = w.set_always_on_top(true);
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let built = tauri::WebviewWindowBuilder::new(app, "settings", tauri::WebviewUrl::App("settings.html".into()))
        .title("PoE2 Item Scorer - Settings")
        .inner_size(480.0, 690.0)
        .resizable(false)
        .always_on_top(true)
        .focused(true)
        .build();
    if let Ok(w) = built {
        // closed while recording a hotkey: switch the saved one on again
        let app = app.clone();
        w.on_window_event(move |ev| {
            if let tauri::WindowEvent::Destroyed = ev {
                pause_hotkey(app.clone(), false);
            }
        });
    }
}

/// Close button of the Settings / What's new windows (window.close() leaves a blank webview behind).
#[tauri::command]
fn close_window(window: tauri::WebviewWindow) {
    let _ = window.close();
}

/// The panel asks once it is ready: an item copied while the page was still loading.
#[tauri::command]
fn take_pending(app: AppHandle) -> Option<String> {
    app.state::<AppState>().pending.lock().unwrap().take()
}

#[tauri::command]
fn hide_panel(app: AppHandle) {
    *app.state::<AppState>().pending.lock().unwrap() = None;
    if let Some(w) = app.get_webview_window("panel") {
        let _ = w.hide();
    }
    // Don't pull focus back to the game while our own settings window is open (it would hide behind the game).
    let settings_open = app.get_webview_window("settings").map(|w| w.is_visible().unwrap_or(false)).unwrap_or(false);
    let g = app.state::<AppState>().game_hwnd.load(Ordering::Relaxed);
    if g != 0 && !settings_open {
        sys::set_foreground(g);
    }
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
        if let Err(e) = sys::send_copy(s.advanced_copy) {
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

    // Dock the panel at the left of the PoE2 inventory (full game height).
    let g = st.game_hwnd.load(Ordering::Relaxed);
    if let Some((gx, gy, gw, gh)) = sys::window_rect(g) {
        let scale = panel.scale_factor().unwrap_or(1.0);
        let pw = (s.panel_width * scale).round() as i32;
        let inv = (gh as f64 * 0.613).round() as i32;
        let off = (s.x_offset as f64 * scale).round() as i32;
        let x = match s.anchor.as_str() {
            "right" => gx + gw - pw + off,
            "left" => gx + off,
            _ => gx + gw - inv - pw + off,
        };
        st.max_h.store(gh, Ordering::Relaxed);
        let lh = st.last_h.load(Ordering::Relaxed).clamp(80, gh);
        let _ = panel.set_size(PhysicalSize::new(pw as u32, lh as u32));
        let _ = panel.set_position(PhysicalPosition::new(x.max(gx), gy));
    } else if let Ok(Some(m)) = panel.current_monitor().or_else(|_| panel.primary_monitor()) {
        // no game window rect on this platform: dock at the right edge of the monitor
        let scale = panel.scale_factor().unwrap_or(1.0);
        let pw = (s.panel_width * scale).round() as i32;
        let (mp, ms) = (m.position(), m.size());
        let lh = st.last_h.load(Ordering::Relaxed).clamp(80, ms.height as i32);
        st.max_h.store(ms.height as i32, Ordering::Relaxed);
        let _ = panel.set_size(PhysicalSize::new(pw as u32, lh as u32));
        let _ = panel.set_position(PhysicalPosition::new(mp.x + ms.width as i32 - pw - (s.x_offset as f64 * scale) as i32, mp.y));
    }
    // Show right away (hidden webviews may not run scripts); the panel then resizes itself to its content.
    let _ = panel.show();
    let _ = panel.set_focus();
    *st.pending.lock().unwrap() = Some(text.clone());
    let _ = app.emit_to("panel", "item-text", text);
    log("panel shown");
}

async fn tokio_sleep(d: Duration) {
    let _ = tauri::async_runtime::spawn_blocking(move || std::thread::sleep(d)).await;
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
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
            max_h: AtomicI32::new(900),
            last_h: AtomicI32::new(400),
            pending: Mutex::new(None),
            update: Mutex::new(None),
            updater_ok: AtomicBool::new(false),
            check_asked: AtomicBool::new(false),
        })
        .invoke_handler(tauri::generate_handler![hide_panel, show_fitted, get_settings, pause_hotkey, save_settings, open_settings, ack_changelog, ack_notice, take_pending, close_window, get_update, check_update_now, take_check])
        .setup(|app| {
            if let Some(p) = settings_path(app.handle()) {
                if let Ok(txt) = std::fs::read_to_string(p) {
                    if let Ok(mut saved) = serde_json::from_str::<Settings>(&txt) {
                        // the old default width moves to the new default once; a width the user picked is kept
                        if saved.width_rev == 0 && saved.panel_width == 340.0 {
                            saved.panel_width = 440.0;
                        }
                        saved.width_rev = 1;
                        *app.state::<AppState>().settings.lock().unwrap() = saved;
                    }
                }
            }
            let (hotkey, seen) = {
                let g = app.state::<AppState>().settings.lock().unwrap().clone();
                (g.hotkey, g.seen_changelog)
            };
            if published_id().map(|id| id != seen).unwrap_or(false) {
                show_whatsnew(app.handle());
                // one window at a time: the start message comes after "What's new" is closed
                if let Some(w) = app.get_webview_window("whatsnew") {
                    let h = app.handle().clone();
                    w.on_window_event(move |ev| {
                        if let tauri::WindowEvent::Destroyed = ev {
                            // a new window must not be built inside the event handler (deadlock on Windows)
                            let h = h.clone();
                            std::thread::spawn(move || show_notice(&h));
                        }
                    });
                }
            } else {
                show_notice(app.handle());
            }
            // Auto-update: check shortly after start and then every 6 hours. Failures (offline, no key yet) are only logged.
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
                        tokio_sleep(Duration::from_secs(6 * 3600)).await;
                    }
                });
            }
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
                    "settings" => show_settings(app),
                    "news" => show_whatsnew(app),
                    "update" => {
                        app.state::<AppState>().check_asked.store(true, Ordering::Relaxed);
                        show_settings(app);
                        let _ = app.emit_to("settings", "check-update", ());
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
                if let Some(r) = app.state::<AppState>().update.lock().unwrap().take() {
                    if let Err(e) = r.update.install(r.bytes) {
                        log(&format!("update install failed: {e}"));
                    }
                }
            }
        });
}
