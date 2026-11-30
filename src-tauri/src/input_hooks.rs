use rdev::{listen, Event, EventType};
use serde_json::json;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::Arc;
use tauri::Emitter;

static SCREEN_W: AtomicU32 = AtomicU32::new(1920);
static SCREEN_H: AtomicU32 = AtomicU32::new(1080);

fn init_screen_dims() {
    if let Ok(w) = std::env::var("BONGOCAT_SCREEN_W") {
        if let Ok(val) = w.parse::<u32>() {
            SCREEN_W.store(val, Ordering::Relaxed);
        }
    }
    if let Ok(h) = std::env::var("BONGOCAT_SCREEN_H") {
        if let Ok(val) = h.parse::<u32>() {
            SCREEN_H.store(val, Ordering::Relaxed);
        }
    }
}

/// Spawn global input listener on a background thread.
/// Emits anonymised events only — no key codes or characters are transmitted.
pub fn start(app_handle: tauri::AppHandle) {
    init_screen_dims();

    std::thread::Builder::new()
        .name("input-hooks".to_string())
        .spawn(move || {
            let handle = Arc::new(app_handle);
            // Clone handle for the error block after listen() returns
            let handle_err = Arc::clone(&handle);

            let result = listen(move |event: Event| {
                let h = Arc::clone(&handle);
                match event.event_type {
                    // ── Key pressed → anonymous signal only ───────────────
                    EventType::KeyPress(_) => {
                        let _ = h.emit("input:key", ());
                    }

                    // ── Mouse button pressed ──────────────────────────────
                    EventType::ButtonPress(_) => {
                        let _ = h.emit("input:mouse_click", ());
                    }

                    // ── Mouse moved → normalised coords [0, 1] ────────────
                    EventType::MouseMove { x, y } => {
                        let sw = SCREEN_W.load(Ordering::Relaxed) as f64;
                        let sh = SCREEN_H.load(Ordering::Relaxed) as f64;
                        let nx = (x / sw).clamp(0.0, 1.0);
                        let ny = (y / sh).clamp(0.0, 1.0);
                        let _ = h.emit("input:mouse_move", json!({ "x": nx, "y": ny }));
                    }

                    // ── Scroll wheel ──────────────────────────────────────
                    EventType::Wheel { delta_y, .. } => {
                        let dir = if delta_y > 0 { "up" } else { "down" };
                        let _ = h.emit("input:scroll", json!({ "direction": dir }));
                    }

                    _ => {}
                }
            });

            if let Err(err) = result {
                eprintln!("[BongoCat3D] Input listener stopped: {:?}", err);

                // macOS: accessibility permission not granted
                #[cfg(target_os = "macos")]
                {
                    let _ = handle_err.emit(
                        "input:permission_error",
                        "Enable Accessibility in System Settings → Privacy & Security",
                    );
                }

                #[cfg(not(target_os = "macos"))]
                let _ = &handle_err; // suppress unused warning
            }
        })
        .expect("Failed to spawn input-hooks thread");
}
