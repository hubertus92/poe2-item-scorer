//! Thin Windows helpers: foreground window, window rect, key state, and one atomic Ctrl+Alt+C key sequence.

#[cfg(windows)]
mod imp {
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::UI::Input::KeyboardAndMouse::*;
    use windows::Win32::UI::WindowsAndMessaging::*;

    fn hwnd(h: isize) -> HWND {
        HWND(h as *mut core::ffi::c_void)
    }

    /// (handle, title) of the foreground window.
    pub fn foreground() -> Option<(isize, String)> {
        unsafe {
            let h = GetForegroundWindow();
            if h.0.is_null() {
                return None;
            }
            let mut buf = [0u16; 256];
            let n = GetWindowTextW(h, &mut buf);
            Some((h.0 as isize, String::from_utf16_lossy(&buf[..n.max(0) as usize])))
        }
    }

    /// The game's window, when it runs.
    pub fn find_game() -> Option<isize> {
        unsafe { FindWindowW(None, windows::core::w!("Path of Exile 2")).ok().map(|h| h.0 as isize) }
    }

    pub fn set_foreground(h: isize) {
        unsafe {
            let _ = SetForegroundWindow(hwnd(h));
        }
    }

    /// (left, top, width, height) in physical pixels.
    pub fn window_rect(h: isize) -> Option<(i32, i32, i32, i32)> {
        unsafe {
            let mut r = RECT::default();
            GetWindowRect(hwnd(h), &mut r).ok()?;
            Some((r.left, r.top, r.right - r.left, r.bottom - r.top))
        }
    }

    /// The foreground window is `own` or belongs to it (a dialog, a drop-down list).
    pub fn ours(own: isize) -> bool {
        unsafe {
            let h = GetForegroundWindow();
            !h.0.is_null() && GetAncestor(h, GA_ROOTOWNER).0 as isize == own
        }
    }

    pub fn modifiers_down() -> bool {
        unsafe {
            [VK_CONTROL, VK_MENU, VK_SHIFT, VK_LWIN, VK_RWIN]
                .iter()
                .any(|k| (GetAsyncKeyState(k.0 as i32) as u16 & 0x8000) != 0)
        }
    }

    /// Sends Ctrl(+Alt)+C as ONE SendInput call (one action as far as the game is concerned).
    pub fn send_copy(with_alt: bool) -> Result<(), String> {
        let key = |vk: VIRTUAL_KEY, up: bool| INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: vk,
                    wScan: 0,
                    dwFlags: if up { KEYEVENTF_KEYUP } else { KEYBD_EVENT_FLAGS(0) },
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        };
        let mut v = vec![key(VK_CONTROL, false)];
        if with_alt {
            v.push(key(VK_MENU, false));
        }
        v.push(key(VK_C, false));
        v.push(key(VK_C, true));
        if with_alt {
            v.push(key(VK_MENU, true));
        }
        v.push(key(VK_CONTROL, true));
        unsafe {
            SendInput(&v, std::mem::size_of::<INPUT>() as i32);
        }
        Ok(())
    }
}

#[cfg(target_os = "linux")]
mod imp {
    use std::sync::Mutex;
    use std::time::Duration;
    use x11rb::connection::Connection;
    use x11rb::protocol::xproto::*;
    use x11rb::protocol::xtest::fake_input;
    use x11rb::rust_connection::RustConnection;

    /// One X11 connection kept open: events from a connection that closes right away can get lost under XWayland.
    static X11: Mutex<Option<(RustConnection, u32)>> = Mutex::new(None);

    /// Runs `f` on the shared connection (connection, root window); after an error the next call reconnects.
    fn with_x11<T>(f: impl FnOnce(&RustConnection, u32) -> Result<T, String>) -> Result<T, String> {
        let mut guard = X11.lock().map_err(|e| e.to_string())?;
        let (conn, root) = match guard.take() {
            Some(c) => c,
            None => {
                let (conn, screen) = x11rb::connect(None).map_err(|e| format!("x11 connect: {e}"))?;
                let root = conn.setup().roots[screen].root;
                (conn, root)
            }
        };
        let result = f(&conn, root);
        if result.is_ok() {
            *guard = Some((conn, root));
        }
        result
    }

    pub fn foreground() -> Option<(isize, String)> { None }
    pub fn find_game() -> Option<isize> { None }
    pub fn set_foreground(_h: isize) {}
    pub fn window_rect(_h: isize) -> Option<(i32, i32, i32, i32)> { None }

    pub fn ours(_own: isize) -> bool { false }

    pub fn modifiers_down() -> bool {
        with_x11(|conn, root| {
            let reply = query_pointer(conn, root).map_err(|e| e.to_string())?.reply().map_err(|e| e.to_string())?;
            let mods = KeyButMask::SHIFT | KeyButMask::CONTROL | KeyButMask::MOD1 | KeyButMask::MOD4;
            Ok(u16::from(reply.mask) & u16::from(mods) != 0)
        })
        .unwrap_or(false)
    }

    /// Wayland does not allow fake key events: the user copies by hand there.
    pub fn is_wayland() -> bool {
        std::env::var("WAYLAND_DISPLAY").is_ok() && std::env::var("DISPLAY").is_err()
    }

    /// X11: Ctrl(+Alt)+C through the XTEST extension, with short pauses so XWayland and Proton notice each key
    /// (evdev keycodes: Ctrl 37, Alt 64, C 54).
    pub fn send_copy(with_alt: bool) -> Result<(), String> {
        let keys: &[u8] = if with_alt { &[37, 64, 54] } else { &[37, 54] };
        with_x11(|conn, root| {
            let send = |kind: u8, key: u8| -> Result<(), String> {
                fake_input(conn, kind, key, 0, root, 0, 0, 0)
                    .map_err(|e| format!("xtest key {key}: {e}"))?
                    .check()
                    .map_err(|e| format!("xtest key {key}: {e}"))
            };
            let mut result = Ok(());
            for k in keys {
                result = send(KEY_PRESS_EVENT, *k);
                if result.is_err() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(15));
            }
            std::thread::sleep(Duration::from_millis(15));
            // Always release every key, even after a failed press, so that Ctrl or Alt cannot stay stuck.
            for k in keys.iter().rev() {
                result = result.and(send(KEY_RELEASE_EVENT, *k));
                std::thread::sleep(Duration::from_millis(15));
            }
            result
        })
    }
}

#[cfg(not(any(windows, target_os = "linux")))]
mod imp {
    pub fn foreground() -> Option<(isize, String)> { None }
    pub fn find_game() -> Option<isize> { None }
    pub fn set_foreground(_h: isize) {}
    pub fn window_rect(_h: isize) -> Option<(i32, i32, i32, i32)> { None }
    pub fn ours(_own: isize) -> bool { false }
    pub fn modifiers_down() -> bool { false }
    pub fn is_wayland() -> bool { false }
    pub fn send_copy(_with_alt: bool) -> Result<(), String> { Ok(()) }
}

#[cfg(windows)]
pub fn is_wayland() -> bool { false }

pub use imp::*;
