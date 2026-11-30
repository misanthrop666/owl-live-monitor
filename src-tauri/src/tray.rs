use tauri::{
    menu::{Menu, MenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, Runtime,
};

pub fn setup_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let reset = MenuItem::with_id(app, "reset_position", "Position zurücksetzen", true, None::<&str>)?;
    let toggle_top = MenuItem::with_id(app, "toggle_top", "Always on Top umschalten", true, None::<&str>)?;
    let separator = MenuItem::with_id(app, "sep", "─────────────────", false, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Beenden", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&reset, &toggle_top, &separator, &quit])?;

    TrayIconBuilder::new()
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app_handle, event| {
            match event.id.as_ref() {
                "reset_position" => {
                    if let Some(window) = app_handle.get_webview_window("main") {
                        let _ = window.center();
                    }
                }
                "toggle_top" => {
                    if let Some(window) = app_handle.get_webview_window("main") {
                        let current = window.is_always_on_top().unwrap_or(true);
                        let _ = window.set_always_on_top(!current);
                    }
                }
                "quit" => {
                    app_handle.exit(0);
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|_tray, event| {
            if let TrayIconEvent::Click { .. } = event {
                // Left-click on tray: show/hide window
            }
        })
        .build(app)?;

    Ok(())
}
