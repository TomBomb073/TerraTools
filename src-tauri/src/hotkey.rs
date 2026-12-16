//! Backspace stops fishing from any window. Terraria does not bind it.
//! The key is not swallowed, so it still deletes text when you are typing.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter};

static APP: Mutex<Option<AppHandle>> = Mutex::new(None);
static BACK_HELD: AtomicBool = AtomicBool::new(false);

pub fn install(app: AppHandle) {
    if let Ok(mut slot) = APP.lock() {
        *slot = Some(app);
    }
    std::thread::spawn(|| {
        if let Err(error) = listen() {
            eprintln!("Backspace stop key unavailable: {error}");
        }
    });
}

#[cfg(windows)]
fn listen() -> Result<(), String> {
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::WindowsAndMessaging::{GetMessageW, SetWindowsHookExW, MSG, WH_KEYBOARD_LL};
    unsafe {
        let module = GetModuleHandleW(None).map_err(|error| error.to_string())?;
        let _hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(keyboard_hook), Some(module.into()), 0)
            .map_err(|error| error.to_string())?;
        let mut message = MSG::default();
        loop {
            let status = GetMessageW(&mut message, None, 0, 0);
            if status.0 == 0 || status.0 == -1 {
                break;
            }
        }
    }
    Ok(())
}

#[cfg(windows)]
unsafe extern "system" fn keyboard_hook(
    code: i32,
    wparam: windows::Win32::Foundation::WPARAM,
    lparam: windows::Win32::Foundation::LPARAM,
) -> windows::Win32::Foundation::LRESULT {
    use windows::Win32::UI::Input::KeyboardAndMouse::VK_BACK;
    use windows::Win32::UI::WindowsAndMessaging::{CallNextHookEx, KBDLLHOOKSTRUCT, LLKHF_UP};
    if code >= 0 {
        let info = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
        if info.vkCode == VK_BACK.0 as u32 {
            if info.flags.contains(LLKHF_UP) {
                BACK_HELD.store(false, Ordering::Relaxed);
            } else if !BACK_HELD.swap(true, Ordering::Relaxed) {
                if let Some(app) = APP.lock().ok().and_then(|slot| slot.clone()) {
                    let _ = app.emit("fishing-stop", ());
                }
            }
        }
    }
    CallNextHookEx(None, code, wparam, lparam)
}

#[cfg(not(windows))]
fn listen() -> Result<(), String> {
    Err("The stop key is only available on Windows".into())
}
