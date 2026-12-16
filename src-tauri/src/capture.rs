use base64::{engine::general_purpose::STANDARD, Engine};
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::{imageops::FilterType, ExtendedColorType, ImageEncoder};
use serde::Serialize;
use std::io::Cursor;
use xcap::Monitor;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    name: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CapturedFrame {
    width: u32,
    height: u32,
    screen_width: u32,
    screen_height: u32,
    png_base64: String,
}

#[tauri::command]
pub fn list_monitors() -> Result<Vec<MonitorInfo>, String> {
    Monitor::all()
        .map_err(|error| error.to_string())?
        .into_iter()
        .map(|monitor| {
            Ok(MonitorInfo {
                name: monitor.name().map_err(|error| error.to_string())?,
                x: monitor.x().map_err(|error| error.to_string())?,
                y: monitor.y().map_err(|error| error.to_string())?,
                width: monitor.width().map_err(|error| error.to_string())?,
                height: monitor.height().map_err(|error| error.to_string())?,
            })
        })
        .collect()
}

#[tauri::command]
pub fn capture_region(x: i32, y: i32, width: u32, height: u32, max_width: Option<u32>) -> Result<CapturedFrame, String> {
    if width == 0 || height == 0 || width > 8000 || height > 8000 {
        return Err("That region is empty or too large".into());
    }
    let mut image = crate::game_capture::capture_game_region(x, y, width, height)?;
    let screen_width = image.width();
    let screen_height = image.height();
    if let Some(limit) = max_width {
        if limit > 0 && screen_width > limit {
            let scaled_height = ((screen_height as f32) * (limit as f32) / (screen_width as f32)).round().max(1.0) as u32;
            image = image::imageops::resize(&image, limit, scaled_height, FilterType::Triangle);
        }
    }
    let mut bytes = Cursor::new(Vec::new());
    PngEncoder::new_with_quality(&mut bytes, CompressionType::Fast, PngFilter::Sub)
        .write_image(image.as_raw(), image.width(), image.height(), ExtendedColorType::Rgba8)
        .map_err(|error| error.to_string())?;
    Ok(CapturedFrame {
        width: image.width(),
        height: image.height(),
        screen_width,
        screen_height,
        png_base64: STANDARD.encode(bytes.get_ref()),
    })
}

#[tauri::command]
pub fn mouse_click(x: i32, y: i32) -> Result<(), String> {
    click_at(x, y)
}

#[tauri::command]
pub fn mouse_move(x: i32, y: i32) -> Result<(), String> {
    move_to(x, y)
}

#[cfg(windows)]
fn move_to(x: i32, y: i32) -> Result<(), String> {
    use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    unsafe {
        let game = crate::game_capture::terraria_window()?;
        if game != GetForegroundWindow() {
            return Ok(());
        }
        place_cursor(x, y)
    }
}

#[cfg(windows)]
fn click_at(x: i32, y: i32) -> Result<(), String> {
    use std::thread;
    use std::time::Duration;
    use windows::Win32::UI::Input::KeyboardAndMouse::{MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP};
    use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, SetForegroundWindow};

    unsafe {
        if let Ok(game) = crate::game_capture::terraria_window() {
            if game != GetForegroundWindow() {
                let _ = SetForegroundWindow(game);
                thread::sleep(Duration::from_millis(80));
            }
        }
        place_cursor(x, y)?;
        thread::sleep(Duration::from_millis(20));
        place_cursor(x, y)?;
        pulse(0, 0, MOUSEEVENTF_LEFTDOWN)?;
        thread::sleep(Duration::from_millis(45));
        pulse(0, 0, MOUSEEVENTF_LEFTUP)?;
    }
    Ok(())
}

#[cfg(windows)]
fn place_cursor(x: i32, y: i32) -> Result<(), String> {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_MOVE, MOUSEEVENTF_VIRTUALDESK,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetSystemMetrics, SetCursorPos, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN, SM_YVIRTUALSCREEN,
    };
    unsafe {
        SetCursorPos(x, y).map_err(|error| error.to_string())?;
        let origin_x = GetSystemMetrics(SM_XVIRTUALSCREEN);
        let origin_y = GetSystemMetrics(SM_YVIRTUALSCREEN);
        let width = (GetSystemMetrics(SM_CXVIRTUALSCREEN) - 1).max(1);
        let height = (GetSystemMetrics(SM_CYVIRTUALSCREEN) - 1).max(1);
        let absolute_x = (((x - origin_x) as i64) * 65535 / width as i64) as i32;
        let absolute_y = (((y - origin_y) as i64) * 65535 / height as i64) as i32;
        pulse(absolute_x, absolute_y, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK)
    }
}

#[cfg(windows)]
unsafe fn pulse(x: i32, y: i32, flag: windows::Win32::UI::Input::KeyboardAndMouse::MOUSE_EVENT_FLAGS) -> Result<(), String> {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_MOUSE, MOUSEINPUT,
    };
    let input = INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx: x,
                dy: y,
                mouseData: 0,
                dwFlags: flag,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    };
    let sent = SendInput(&[input], std::mem::size_of::<INPUT>() as i32);
    if sent == 0 {
        Err("The click did not reach the game".into())
    } else {
        Ok(())
    }
}

#[cfg(not(windows))]
fn click_at(_x: i32, _y: i32) -> Result<(), String> {
    Err("Mouse control is implemented for Windows".into())
}

#[cfg(not(windows))]
fn move_to(_x: i32, _y: i32) -> Result<(), String> {
    Err("Mouse control is implemented for Windows".into())
}
