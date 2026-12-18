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

    pub fn modifiers_down() -> bool {
        unsafe {
            [VK_CONTROL, VK_MENU, VK_SHIFT, VK_LWIN, VK_RWIN]
                .iter()
                .any(|k| (GetAsyncKeyState(k.0 as i32) as u16 & 0x8000) != 0)
        }
    }

    /// Sends Ctrl(+Alt)+C as ONE SendInput call (one action as far as the game is concerned).
    pub fn send_copy(with_alt: bool) {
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
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn foreground() -> Option<(isize, String)> { None }
    pub fn set_foreground(_h: isize) {}
    pub fn window_rect(_h: isize) -> Option<(i32, i32, i32, i32)> { None }
    pub fn modifiers_down() -> bool { false }
    pub fn send_copy(_with_alt: bool) {}
}

pub use imp::*;
