mod capture;
mod game_capture;
mod hotkey;
mod snip;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            hotkey::install(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            storage::read_save,
            storage::write_save,
            capture::list_monitors,
            capture::capture_region,
            capture::mouse_click,
            capture::mouse_move,
            snip::snip_region,
        ])
        .run(tauri::generate_context!())
        .expect("error while running TerraTools");
}
