#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn open_browser() -> Result<(), String> {
    open::that("https://focusgrove-aditox.vercel.app/").map_err(|err| err.to_string())
}

#[tauri::command]
fn pin_timer(window: tauri::Window, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn timer_done(window: tauri::Window) {
    if !window.is_focused().unwrap_or(true) {
        let _ = window.request_user_attention(Some(tauri::UserAttentionType::Informational));
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            open_browser,
            pin_timer,
            timer_done
        ])
        .run(tauri::generate_context!())
        .expect("Could not start FocusGrove");
}
