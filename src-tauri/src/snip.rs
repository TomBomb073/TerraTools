use serde::Serialize;
use std::sync::Mutex;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SnipRect {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[tauri::command]
pub fn snip_region() -> Result<Option<SnipRect>, String> {
    #[cfg(windows)]
    {
        select_region()
    }
    #[cfg(not(windows))]
    {
        Err("Snipping the screen is only available on Windows".into())
    }
}

#[cfg(windows)]
fn select_region() -> Result<Option<SnipRect>, String> {
    use std::ptr::null_mut;
    use windows::core::w;
    use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, SIZE, WPARAM};
    use windows::Win32::Graphics::Gdi::{
        CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject, AC_SRC_ALPHA,
        AC_SRC_OVER, BI_RGB, BITMAPINFO, BITMAPINFOHEADER, BLENDFUNCTION, DIB_RGB_COLORS, HBITMAP, HDC, RGBQUAD,
    };
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Input::KeyboardAndMouse::{ReleaseCapture, SetCapture, SetFocus, VK_ESCAPE};
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, GetSystemMetrics, LoadCursorW,
        PostQuitMessage, RegisterClassExW, SetCursor, SetForegroundWindow, ShowWindow, TranslateMessage,
        UpdateLayeredWindow, CS_HREDRAW, CS_VREDRAW, IDC_CROSS, MSG, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN,
        SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN, SW_SHOW, ULW_ALPHA, WNDCLASSEXW, WM_DESTROY, WM_KEYDOWN, WM_LBUTTONDOWN,
        WM_LBUTTONUP, WM_MOUSEMOVE, WM_RBUTTONDOWN, WM_SETCURSOR, WS_EX_LAYERED, WS_EX_TOOLWINDOW, WS_EX_TOPMOST,
        WS_POPUP,
    };

    struct Snip {
        origin_x: i32,
        origin_y: i32,
        width: i32,
        height: i32,
        dragging: bool,
        anchor: (i32, i32),
        pointer: (i32, i32),
        last: Option<(i32, i32, i32, i32)>,
        result: Option<SnipRect>,
        bits: *mut u8,
        mem_dc: HDC,
        dib: HBITMAP,
        screen_dc: HDC,
    }

    unsafe impl Send for Snip {}

    static SNIP: Mutex<Option<Snip>> = Mutex::new(None);

    unsafe fn client_point(lparam: LPARAM) -> (i32, i32) {
        let packed = lparam.0 as u32;
        let x = (packed & 0xffff) as u16 as i16 as i32;
        let y = (packed >> 16) as u16 as i16 as i32;
        (x, y)
    }

    unsafe fn fill(pixels: &mut [u32], stride: i32, left: i32, top: i32, right: i32, bottom: i32, color: u32) {
        for y in top..bottom {
            let row = (y as usize) * (stride as usize);
            for x in left..right {
                pixels[row + (x as usize)] = color;
            }
        }
    }

    unsafe fn paint(state: &mut Snip, hwnd: HWND) {
        let count = (state.width as usize).saturating_mul(state.height as usize);
        let pixels = std::slice::from_raw_parts_mut(state.bits as *mut u32, count);
        if state.last.is_none() && !state.dragging {
            pixels.fill(0x6E00_0000);
        }
        if let Some((left, top, right, bottom)) = state.last.take() {
            fill(pixels, state.width, left, top, right, bottom, 0x6E00_0000);
        }
        if state.dragging {
            let left = state.anchor.0.min(state.pointer.0).clamp(0, state.width);
            let top = state.anchor.1.min(state.pointer.1).clamp(0, state.height);
            let right = state.anchor.0.max(state.pointer.0).clamp(0, state.width);
            let bottom = state.anchor.1.max(state.pointer.1).clamp(0, state.height);
            fill(pixels, state.width, left, top, right, bottom, 0);
            let border = 2;
            fill(pixels, state.width, left, top, right, (top + border).min(bottom), 0xFFED_B658);
            fill(pixels, state.width, left, (bottom - border).max(top), right, bottom, 0xFFED_B658);
            fill(pixels, state.width, left, top, (left + border).min(right), bottom, 0xFFED_B658);
            fill(pixels, state.width, (right - border).max(left), top, right, bottom, 0xFFED_B658);
            state.last = Some((left, top, right, bottom));
        }
        let blend = BLENDFUNCTION {
            BlendOp: AC_SRC_OVER as u8,
            BlendFlags: 0,
            SourceConstantAlpha: 255,
            AlphaFormat: AC_SRC_ALPHA as u8,
        };
        let destination = POINT { x: state.origin_x, y: state.origin_y };
        let size = SIZE { cx: state.width, cy: state.height };
        let source = POINT { x: 0, y: 0 };
        let _ = UpdateLayeredWindow(
            hwnd,
            None,
            Some(&destination),
            Some(&size),
            Some(state.mem_dc),
            Some(&source),
            COLORREF(0),
            Some(&blend),
            ULW_ALPHA,
        );
    }

    unsafe fn release_snip_window(hwnd: HWND, screen_dc: HDC) {
        let _ = DestroyWindow(hwnd);
        ReleaseDC(None, screen_dc);
        let mut message = MSG::default();
        loop {
            let status = GetMessageW(&mut message, None, 0, 0);
            if status.0 == 0 || status.0 == -1 {
                break;
            }
            let _ = TranslateMessage(&message);
            DispatchMessageW(&message);
        }
    }

    unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        match msg {
            WM_SETCURSOR => {
                let _ = SetCursor(LoadCursorW(None, IDC_CROSS).ok());
                LRESULT(1)
            }
            WM_LBUTTONDOWN => {
                if let Ok(mut guard) = SNIP.lock() {
                    if let Some(state) = guard.as_mut() {
                        let point = client_point(lparam);
                        state.dragging = true;
                        state.anchor = point;
                        state.pointer = point;
                        let _ = SetCapture(hwnd);
                        paint(state, hwnd);
                    }
                }
                LRESULT(0)
            }
            WM_MOUSEMOVE => {
                if let Ok(mut guard) = SNIP.lock() {
                    if let Some(state) = guard.as_mut() {
                        if state.dragging {
                            state.pointer = client_point(lparam);
                            paint(state, hwnd);
                        }
                    }
                }
                LRESULT(0)
            }
            WM_LBUTTONUP => {
                let mut close = false;
                if let Ok(mut guard) = SNIP.lock() {
                    if let Some(state) = guard.as_mut() {
                        state.pointer = client_point(lparam);
                        let left = state.anchor.0.min(state.pointer.0);
                        let top = state.anchor.1.min(state.pointer.1);
                        let right = state.anchor.0.max(state.pointer.0);
                        let bottom = state.anchor.1.max(state.pointer.1);
                        let width = (right - left).max(0) as u32;
                        let height = (bottom - top).max(0) as u32;
                        state.dragging = false;
                        let _ = ReleaseCapture();
                        if width >= 20 && height >= 20 {
                            state.result = Some(SnipRect {
                                x: state.origin_x + left,
                                y: state.origin_y + top,
                                width,
                                height,
                            });
                            close = true;
                        } else {
                            paint(state, hwnd);
                        }
                    }
                }
                if close {
                    let _ = DestroyWindow(hwnd);
                }
                LRESULT(0)
            }
            WM_RBUTTONDOWN | WM_KEYDOWN => {
                let escape = msg == WM_RBUTTONDOWN || wparam.0 == VK_ESCAPE.0 as usize;
                if escape {
                    if let Ok(mut guard) = SNIP.lock() {
                        if let Some(state) = guard.as_mut() {
                            state.result = None;
                            state.dragging = false;
                        }
                    }
                    let _ = DestroyWindow(hwnd);
                    LRESULT(0)
                } else {
                    DefWindowProcW(hwnd, msg, wparam, lparam)
                }
            }
            WM_DESTROY => {
                PostQuitMessage(0);
                LRESULT(0)
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    unsafe {
        let origin_x = GetSystemMetrics(SM_XVIRTUALSCREEN);
        let origin_y = GetSystemMetrics(SM_YVIRTUALSCREEN);
        let width = GetSystemMetrics(SM_CXVIRTUALSCREEN);
        let height = GetSystemMetrics(SM_CYVIRTUALSCREEN);
        if width < 20 || height < 20 {
            return Err("Couldn't measure the screen".into());
        }
        if (width as i64) * (height as i64) > 40_000_000 {
            return Err("The combined screen is too large to snip".into());
        }

        let instance = GetModuleHandleW(None).map_err(|error| error.to_string())?;
        let class_name = w!("TerraToolsSnip");
        let cursor = LoadCursorW(None, IDC_CROSS).unwrap_or_default();
        let class = WNDCLASSEXW {
            cbSize: std::mem::size_of::<WNDCLASSEXW>() as u32,
            style: CS_HREDRAW | CS_VREDRAW,
            lpfnWndProc: Some(wndproc),
            cbClsExtra: 0,
            cbWndExtra: 0,
            hInstance: instance.into(),
            hIcon: Default::default(),
            hCursor: cursor,
            hbrBackground: Default::default(),
            lpszMenuName: windows::core::PCWSTR::null(),
            lpszClassName: class_name,
            hIconSm: Default::default(),
        };
        RegisterClassExW(&class);

        let hwnd = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TOOLWINDOW,
            class_name,
            w!("TerraTools"),
            WS_POPUP,
            origin_x,
            origin_y,
            width,
            height,
            None,
            None,
            Some(instance.into()),
            None,
        )
        .map_err(|error| error.to_string())?;

        let screen_dc = GetDC(None);
        let info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                biHeight: -height,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..BITMAPINFOHEADER::default()
            },
            bmiColors: [RGBQUAD::default()],
        };
        let mut bits = null_mut();
        let dib = match CreateDIBSection(Some(screen_dc), &info, DIB_RGB_COLORS, &mut bits, None, 0) {
            Ok(dib) if !bits.is_null() => dib,
            Ok(_) => {
                release_snip_window(hwnd, screen_dc);
                return Err("Couldn't prepare the snip overlay".into());
            }
            Err(error) => {
                release_snip_window(hwnd, screen_dc);
                return Err(error.to_string());
            }
        };
        let mem_dc = CreateCompatibleDC(Some(screen_dc));
        SelectObject(mem_dc, dib.into());

        {
            let mut guard = SNIP.lock().map_err(|_| "The snip tool is busy".to_string())?;
            *guard = Some(Snip {
                origin_x,
                origin_y,
                width,
                height,
                dragging: false,
                anchor: (0, 0),
                pointer: (0, 0),
                last: None,
                result: None,
                bits: bits as *mut u8,
                mem_dc,
                dib,
                screen_dc,
            });
            if let Some(state) = guard.as_mut() {
                paint(state, hwnd);
            }
        }

        let _ = ShowWindow(hwnd, SW_SHOW);
        let _ = SetForegroundWindow(hwnd);
        let _ = SetFocus(Some(hwnd));

        let mut message = MSG::default();
        loop {
            let status = GetMessageW(&mut message, None, 0, 0);
            if status.0 == 0 || status.0 == -1 {
                break;
            }
            let _ = TranslateMessage(&message);
            DispatchMessageW(&message);
        }

        let result = SNIP.lock().ok().and_then(|mut guard| guard.take()).and_then(|state| {
            let _ = DeleteDC(state.mem_dc);
            let _ = DeleteObject(state.dib.into());
            ReleaseDC(None, state.screen_dc);
            state.result
        });
        Ok(result)
    }
}
