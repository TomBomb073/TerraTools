use std::fs;
use std::path::PathBuf;

const FILES: &[&str] = &[
    "ui-mode.json",
    "ui-theme.json",
    "ui-scale.json",
    "housing-presets.json",
    "housing-board.json",
    "hooks-collected.json",
    "consumables.json",
    "ores-progress.json",
    "potion-plan.json",
    "dps-setup.json",
    "angler-quest.json",
    "secret-settings.json",
    "updater-settings.json",
];

fn app_dir() -> Result<PathBuf, String> {
    let base = std::env::var("APPDATA").map_err(|_| "APPDATA is not set".to_string())?;
    let dir = PathBuf::from(base).join("TerraTools");
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    Ok(dir)
}

fn known(name: &str) -> Result<(), String> {
    if FILES.contains(&name) {
        Ok(())
    } else {
        Err("That save file is not part of TerraTools".into())
    }
}

fn readable(name: &str) -> Result<PathBuf, String> {
    known(name)?;
    let current = app_dir()?.join(name);
    if current.exists() {
        return Ok(current);
    }
    if let Some(parent) = current.parent().and_then(|path| path.parent()) {
        let legacy = parent.join("TerrraToolbox").join(name);
        if legacy.exists() {
            return Ok(legacy);
        }
    }
    Ok(current)
}

#[tauri::command]
pub fn read_save(name: String) -> Result<Option<String>, String> {
    let path = readable(&name)?;
    if !path.exists() {
        return Ok(None);
    }
    fs::read_to_string(path).map(Some).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn write_save(name: String, contents: String) -> Result<(), String> {
    known(&name)?;
    let path = app_dir()?.join(name);
    fs::write(path, contents).map_err(|error| error.to_string())
}
