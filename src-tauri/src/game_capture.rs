//! Capture pixels from the Terraria window only, even when another app is in front.

use image::RgbaImage;
use std::sync::Mutex;
#[cfg(windows)]
use windows::core::Interface;

#[cfg(windows)]
pub fn capture_game_region(x: i32, y: i32, width: u32, height: u32) -> Result<RgbaImage, String> {
    use windows::Win32::UI::WindowsAndMessaging::IsIconic;
    let hwnd = terraria_window()?;
    if unsafe { IsIconic(hwnd) }.as_bool() {
        return Err("Terraria is minimized".into());
    }
    let mut guard = SESSION.lock().map_err(|_| "Terraria capture is busy".to_string())?;
    if guard.as_ref().map(|session| session.hwnd != hwnd || !session.alive()).unwrap_or(true) {
        *guard = Some(open_session(hwnd).map_err(|error| error.to_string())?);
    }
    guard.as_mut().ok_or("Terraria capture is unavailable")?.crop(x, y, width, height)
}

/// The menu titles the window "Terraria". A loaded world uses "Terraria: World Name".
#[cfg(windows)]
pub fn terraria_window() -> Result<windows::Win32::Foundation::HWND, String> {
    use windows::Win32::Foundation::{FALSE, HWND, LPARAM, TRUE};
    use windows::Win32::UI::WindowsAndMessaging::{EnumWindows, GetWindowTextW, IsWindowVisible};

    unsafe extern "system" fn visit(hwnd: HWND, param: LPARAM) -> windows::core::BOOL {
        let slot = &mut *(param.0 as *mut Option<HWND>);
        if !IsWindowVisible(hwnd).as_bool() {
            return TRUE;
        }
        let mut buffer = [0u16; 512];
        let length = GetWindowTextW(hwnd, &mut buffer);
        if length <= 0 {
            return TRUE;
        }
        let title = String::from_utf16_lossy(&buffer[..length as usize]);
        if title == "Terraria" || title.starts_with("Terraria:") {
            *slot = Some(hwnd);
            return FALSE;
        }
        TRUE
    }

    let mut found: Option<HWND> = None;
    let param = LPARAM(&mut found as *mut Option<HWND> as isize);
    let _ = unsafe { EnumWindows(Some(visit), param) };
    found.ok_or_else(|| "Terraria isn't open".to_string())
}

#[cfg(not(windows))]
pub fn capture_game_region(_x: i32, _y: i32, _width: u32, _height: u32) -> Result<RgbaImage, String> {
    Err("Terraria capture is only available on Windows".into())
}

#[cfg(windows)]
static SESSION: Mutex<Option<GameSession>> = Mutex::new(None);

#[cfg(windows)]
struct GameSession {
    hwnd: windows::Win32::Foundation::HWND,
    context: windows::Win32::Graphics::Direct3D11::ID3D11DeviceContext,
    device: windows::Win32::Graphics::Direct3D11::ID3D11Device,
    pool: windows::Graphics::Capture::Direct3D11CaptureFramePool,
    /// Held so Windows keeps sending frames. The session is started once and then left running.
    #[allow(dead_code)]
    session: windows::Graphics::Capture::GraphicsCaptureSession,
    staging: Option<(u32, u32, windows::Win32::Graphics::Direct3D11::ID3D11Texture2D)>,
}

#[cfg(windows)]
impl GameSession {
    fn alive(&self) -> bool {
        use windows::Win32::UI::WindowsAndMessaging::{IsIconic, IsWindow};
        unsafe { IsWindow(Some(self.hwnd)).as_bool() && !IsIconic(self.hwnd).as_bool() }
    }

    fn crop(&mut self, x: i32, y: i32, width: u32, height: u32) -> Result<RgbaImage, String> {
        let texture = self.latest_texture()?;
        let mut desc = windows::Win32::Graphics::Direct3D11::D3D11_TEXTURE2D_DESC::default();
        unsafe { texture.GetDesc(&mut desc) };
        let origin = window_origin(self.hwnd, desc.Width, desc.Height)?;
        let scale_x = desc.Width as f32 / origin.width.max(1) as f32;
        let scale_y = desc.Height as f32 / origin.height.max(1) as f32;
        let src_x = ((x - origin.x) as f32 * scale_x).round() as i32;
        let src_y = ((y - origin.y) as f32 * scale_y).round() as i32;
        let src_w = (width as f32 * scale_x).round().max(1.0) as i32;
        let src_h = (height as f32 * scale_y).round().max(1.0) as i32;
        let left = src_x.clamp(0, desc.Width as i32);
        let top = src_y.clamp(0, desc.Height as i32);
        let right = (src_x + src_w).clamp(0, desc.Width as i32);
        let bottom = (src_y + src_h).clamp(0, desc.Height as i32);
        if right <= left || bottom <= top {
            return Err("That spot is outside the Terraria window".into());
        }

        let copy_w = (right - left) as u32;
        let copy_h = (bottom - top) as u32;
        let staging = self.staging(copy_w, copy_h)?;
        let box_rect = windows::Win32::Graphics::Direct3D11::D3D11_BOX {
            left: left as u32,
            top: top as u32,
            front: 0,
            right: right as u32,
            bottom: bottom as u32,
            back: 1,
        };
        let image = unsafe {
            self.context.CopySubresourceRegion(&staging, 0, 0, 0, 0, &texture, 0, Some(&box_rect));
            let mut mapped = windows::Win32::Graphics::Direct3D11::D3D11_MAPPED_SUBRESOURCE::default();
            self.context
                .Map(&staging, 0, windows::Win32::Graphics::Direct3D11::D3D11_MAP_READ, 0, Some(&mut mapped))
                .map_err(|error| error.to_string())?;
            let mut image = RgbaImage::new(width, height);
            let dest_x = (left - src_x).max(0) as u32;
            let dest_y = (top - src_y).max(0) as u32;
            let src = mapped.pData as *const u8;
            for row in 0..copy_h {
                let src_row = src.add((row * mapped.RowPitch) as usize);
                for col in 0..copy_w {
                    let pixel = src_row.add(col as usize * 4);
                    let dx = dest_x + col;
                    let dy = dest_y + row;
                    if dx < width && dy < height {
                        image.put_pixel(dx, dy, image::Rgba([*pixel.add(2), *pixel.add(1), *pixel, 255]));
                    }
                }
            }
            self.context.Unmap(&staging, 0);
            image
        };
        Ok(image)
    }

    fn latest_texture(&mut self) -> Result<windows::Win32::Graphics::Direct3D11::ID3D11Texture2D, String> {
        use windows::Graphics::Capture::Direct3D11CaptureFrame;
        use windows::Win32::Graphics::Direct3D11::ID3D11Texture2D;
        use windows::Win32::System::WinRT::Direct3D11::IDirect3DDxgiInterfaceAccess;
        let mut latest: Option<Direct3D11CaptureFrame> = None;
        for _ in 0..8 {
            match self.pool.TryGetNextFrame() {
                Ok(frame) => {
                    if let Some(previous) = latest.take() {
                        let _ = previous.Close();
                    }
                    latest = Some(frame);
                }
                Err(_) if latest.is_none() => std::thread::sleep(std::time::Duration::from_millis(20)),
                Err(_) => break,
            }
        }
        let frame = latest.ok_or("Terraria didn't produce a frame")?;
        let surface = frame.Surface().map_err(|error| error.to_string())?;
        let access: IDirect3DDxgiInterfaceAccess = surface.cast().map_err(|error| error.to_string())?;
        let texture = unsafe { access.GetInterface::<ID3D11Texture2D>() }.map_err(|error| error.to_string())?;
        let _ = frame.Close();
        Ok(texture)
    }

    fn staging(&mut self, width: u32, height: u32) -> Result<windows::Win32::Graphics::Direct3D11::ID3D11Texture2D, String> {
        use windows::Win32::Graphics::Direct3D11::{
            D3D11_CPU_ACCESS_READ, D3D11_TEXTURE2D_DESC, D3D11_USAGE_STAGING,
        };
        use windows::Win32::Graphics::Dxgi::Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC};
        if let Some((cached_w, cached_h, texture)) = &self.staging {
            if *cached_w == width && *cached_h == height {
                return Ok(texture.clone());
            }
        }
        let desc = D3D11_TEXTURE2D_DESC {
            Width: width,
            Height: height,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC { Count: 1, Quality: 0 },
            Usage: D3D11_USAGE_STAGING,
            BindFlags: 0,
            CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32,
            MiscFlags: 0,
        };
        let mut texture = None;
        unsafe {
            self.device
                .CreateTexture2D(&desc, None, Some(&mut texture))
                .map_err(|error| error.to_string())?;
        }
        let texture = texture.ok_or("Couldn't read the Terraria frame")?;
        self.staging = Some((width, height, texture.clone()));
        Ok(texture)
    }
}

#[cfg(windows)]
#[derive(Clone, Copy)]
struct Origin {
    x: i32,
    y: i32,
    width: i32,
    height: i32,
}

#[cfg(windows)]
fn window_origin(hwnd: windows::Win32::Foundation::HWND, texture_w: u32, texture_h: u32) -> Result<Origin, String> {
    use windows::Win32::Foundation::{POINT, RECT};
    use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_EXTENDED_FRAME_BOUNDS};
    use windows::Win32::Graphics::Gdi::ClientToScreen;
    use windows::Win32::UI::WindowsAndMessaging::GetClientRect;
    unsafe {
        let mut client = RECT::default();
        GetClientRect(hwnd, &mut client).map_err(|error| error.to_string())?;
        let mut top_left = POINT { x: 0, y: 0 };
        let mut bottom_right = POINT { x: client.right, y: client.bottom };
        if !ClientToScreen(hwnd, &mut top_left).as_bool() || !ClientToScreen(hwnd, &mut bottom_right).as_bool() {
            return Err("Couldn't find the Terraria window".into());
        }
        let client_box = Origin {
            x: top_left.x,
            y: top_left.y,
            width: bottom_right.x - top_left.x,
            height: bottom_right.y - top_left.y,
        };
        let mut frame = RECT::default();
        let frame_box = if DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut frame as *mut RECT as *mut _,
            std::mem::size_of::<RECT>() as u32,
        )
        .is_ok()
        {
            Origin {
                x: frame.left,
                y: frame.top,
                width: frame.right - frame.left,
                height: frame.bottom - frame.top,
            }
        } else {
            client_box
        };
        let frame_fit = (frame_box.width - texture_w as i32).abs() <= 4 && (frame_box.height - texture_h as i32).abs() <= 4;
        Ok(if frame_fit { frame_box } else { client_box })
    }
}

#[cfg(windows)]
fn open_session(hwnd: windows::Win32::Foundation::HWND) -> windows::core::Result<GameSession> {
    use windows::Win32::Graphics::Direct3D::{D3D_DRIVER_TYPE_HARDWARE, D3D_FEATURE_LEVEL_11_0};
    use windows::Win32::Graphics::Direct3D11::{
        D3D11CreateDevice, D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_SDK_VERSION,
        ID3D11Multithread,
    };
    use windows::Win32::Graphics::Dxgi::IDXGIDevice;
    use windows::Win32::System::WinRT::Direct3D11::CreateDirect3D11DeviceFromDXGIDevice;
    use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;
    use windows::Graphics::Capture::{Direct3D11CaptureFramePool, GraphicsCaptureItem};
    use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
    use windows::Graphics::DirectX::DirectXPixelFormat;

    unsafe {
        let mut device = None;
        let mut context = None;
        D3D11CreateDevice(
            None,
            D3D_DRIVER_TYPE_HARDWARE,
            Default::default(),
            D3D11_CREATE_DEVICE_BGRA_SUPPORT,
            Some(&[D3D_FEATURE_LEVEL_11_0]),
            D3D11_SDK_VERSION,
            Some(&mut device),
            None,
            Some(&mut context),
        )?;
        let device = device.ok_or_else(windows::core::Error::from_win32)?;
        let context = context.ok_or_else(windows::core::Error::from_win32)?;
        if let Ok(guard) = device.cast::<ID3D11Multithread>() {
            let _ = guard.SetMultithreadProtected(true);
        }
        let dxgi: IDXGIDevice = device.cast()?;
        let winrt_device: IDirect3DDevice = CreateDirect3D11DeviceFromDXGIDevice(&dxgi)?.cast()?;
        let interop = windows::core::factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>()?;
        let item: GraphicsCaptureItem = interop.CreateForWindow(hwnd)?;
        let size = item.Size()?;
        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(
            &winrt_device,
            DirectXPixelFormat::B8G8R8A8UIntNormalized,
            2,
            size,
        )?;
        let session = pool.CreateCaptureSession(&item)?;
        let _ = session.SetIsCursorCaptureEnabled(false);
        let _ = session.SetIsBorderRequired(false);
        session.StartCapture()?;
        Ok(GameSession {
            hwnd,
            context,
            device,
            pool,
            session,
            staging: None,
        })
    }
}

#[cfg(windows)]
unsafe impl Send for GameSession {}
