#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod login;
use tauri::Manager;
use std::sync::atomic::{AtomicBool, Ordering};
static KEEP_RUNNING: AtomicBool = AtomicBool::new(false);
#[tauri::command]
fn background_alerts(enabled: bool) {
    KEEP_RUNNING.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn open_browser() -> Result<(), String> {
    open::that("https://focusgrove-aditox.vercel.app/").map_err(|err| err.to_string())
}

#[tauri::command]
fn open_downloads() -> Result<(), String> {
    open::that("https://focusgrove-aditox.vercel.app/download/").map_err(|err| err.to_string())
}

#[tauri::command]
fn pin_timer(window: tauri::Window, enabled: bool) -> Result<(), String> {
    window
        .set_always_on_top(enabled)
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn notify_user(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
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
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            use tauri::{menu::{Menu,MenuItem}, tray::TrayIconBuilder};
            let show = MenuItem::with_id(app,"show","Open KIT",true,None::<&str>)?;
            let quit = MenuItem::with_id(app,"quit","Quit KIT",true,None::<&str>)?;
            let menu = Menu::with_items(app,&[&show,&quit])?;
            TrayIconBuilder::new().icon(app.default_window_icon().unwrap().clone())
                .tooltip("KIT").menu(&menu)
                .on_menu_event(|app,event| match event.id.as_ref() {
                    "show" => if let Some(window) = app.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.unminimize();
                        let _ = window.set_focus();
                    },
                    "quit" => app.exit(0),
                    _ => {}
                }).build(app)?;
            Ok(())
        })
        .on_window_event(|window,event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if KEEP_RUNNING.load(Ordering::Relaxed) && window.hide().is_ok() {
                    api.prevent_close();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            background_alerts,
            open_browser,
            login::account_browser,
            login::google_browser,
            open_downloads,
            pin_timer,
            timer_done,
            notify_user
        ])
        .run(tauri::generate_context!())
        .expect("Could not start FocusGrove");
}
