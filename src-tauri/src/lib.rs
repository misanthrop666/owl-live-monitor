mod input_hooks;
mod tray;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();

            // Set up system tray
            tray::setup_tray(&handle)?;

            // Start global input listener
            input_hooks::start(handle);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running BongoCat3D");
}
