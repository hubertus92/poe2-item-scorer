mod sys;

use std::sync::atomic::{AtomicBool, AtomicI32, AtomicIsize, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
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
#[derive(Clone)]
pub struct Settings {
    pub hotkey: String,
    pub require_game: bool,
    pub restore_clipboard: bool,
    pub advanced_copy: bool, // Ctrl+Alt+C (mod tiers) instead of Ctrl+C
    pub panel_width: f64,    // logical px
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            hotkey: "Ctrl+Q".into(),
            require_game: true,
            restore_clipboard: true,
            advanced_copy: true,
            panel_width: 340.0,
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
}

/// Called by the panel after rendering: resize to the content height (css px) and show.
#[tauri::command]
fn show_fitted(app: AppHandle, height: f64) {
    let Some(w) = app.get_webview_window("panel") else { return };
    let scale = w.scale_factor().unwrap_or(1.0);
    let max_h = app.state::<AppState>().max_h.load(Ordering::Relaxed).max(200);
    let h = ((height * scale).ceil() as i32 + 2).clamp(80, max_h);
    app.state::<AppState>().last_h.store(h, Ordering::Relaxed);
    if let Ok(cur) = w.outer_size() {
        let _ = w.set_size(PhysicalSize::new(cur.width, h as u32));
    }
    let _ = w.show();
    let _ = w.set_focus();
}

#[tauri::command]
fn hide_panel(app: AppHandle) {
    if let Some(w) = app.get_webview_window("panel") {
        let _ = w.hide();
    }
    let g = app.state::<AppState>().game_hwnd.load(Ordering::Relaxed);
    if g != 0 {
        sys::set_foreground(g);
    }
}

fn on_hotkey(app: &AppHandle) {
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
    run_flow(app, &s);
    st.busy.store(false, Ordering::SeqCst);
}

fn run_flow(app: &AppHandle, s: &Settings) {
    let st = app.state::<AppState>();
    let Some(panel) = app.get_webview_window("panel") else { return };
    let own = panel.hwnd().map(|h| h.0 as isize).unwrap_or(0);

    // Which window is the game? If our own panel has focus, the game is the one we remembered.
    let (fg, title) = sys::foreground().unwrap_or((0, String::new()));
    if fg != 0 && fg == own {
        let g = st.game_hwnd.load(Ordering::Relaxed);
        if g == 0 {
            return;
        }
        sys::set_foreground(g);
        std::thread::sleep(Duration::from_millis(60));
    } else if s.require_game && !title.contains("Path of Exile 2") {
        log(&format!("ignored: foreground window is '{title}'"));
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
    let old = if s.restore_clipboard { cb.get_text().ok() } else { None };
    let _ = cb.clear();
    sys::send_copy(s.advanced_copy);

    let mut text = String::new();
    let t1 = Instant::now();
    while t1.elapsed() < Duration::from_millis(350) {
        std::thread::sleep(Duration::from_millis(10));
        if let Ok(t) = cb.get_text() {
            if !t.is_empty() {
                text = t;
                break;
            }
        }
    }
    if let Some(o) = old {
        let _ = cb.set_text(o);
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
        let x = gx + gw - inv - pw;
        st.max_h.store(gh, Ordering::Relaxed);
        let lh = st.last_h.load(Ordering::Relaxed).clamp(80, gh);
        let _ = panel.set_size(PhysicalSize::new(pw as u32, lh as u32));
        let _ = panel.set_position(PhysicalPosition::new(x.max(gx), gy));
    }
    // Show right away (hidden webviews may not run scripts); the panel then resizes itself to its content.
    let _ = panel.show();
    let _ = panel.set_focus();
    let _ = app.emit_to("panel", "item-text", text);
    log("panel shown");
}

pub fn run() {
    tauri::Builder::default()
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
        })
        .invoke_handler(tauri::generate_handler![hide_panel, show_fitted])
        .setup(|app| {
            let hotkey = app.state::<AppState>().settings.lock().unwrap().hotkey.clone();
            app.global_shortcut().register(hotkey.as_str())?;

            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&quit])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("PoE2 Item Scorer")
                .menu(&menu)
                .on_menu_event(|app, event| {
                    if event.id.as_ref() == "quit" {
                        app.exit(0)
                    }
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running app");
}
