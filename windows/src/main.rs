//! Plow Weather for Windows: a window of its own for https://jngor.github.io/plow-weather/
//! The forecast and the look come from that page, so this program hardly ever needs a new version.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{
    webview::{Color, NewWindowResponse},
    AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

const PAGE: &str = "https://jngor.github.io/plow-weather/";

/// The plow page and the app's own first screen (ui/) stay in the window. Any other link opens in the normal browser.
fn stays(app: &AppHandle, url: &Url) -> bool {
    let ours = url.as_str().starts_with(PAGE)
        || url.host_str() == Some("tauri.localhost")
        || url.scheme() == "about";
    if !ours && matches!(url.scheme(), "http" | "https") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
    ours
}

/// Windows 11 can give the title bar the navy of the page. Windows 10 refuses and keeps its dark one.
#[cfg(windows)]
fn paint_title_bar(window: &WebviewWindow) {
    use windows_sys::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_CAPTION_COLOR};
    let navy: u32 = 0x007d_3a1f; // blue, green, red
    if let Ok(handle) = window.hwnd() {
        unsafe {
            DwmSetWindowAttribute(
                handle.0 as _,
                DWMWA_CAPTION_COLOR as u32,
                std::ptr::from_ref(&navy).cast(),
                4,
            );
        }
    }
}
#[cfg(not(windows))]
fn paint_title_bar(_: &WebviewWindow) {}

fn main() {
    tauri::Builder::default()
        // Opening the app a second time brings the open window to the front.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .setup(|app| {
            let (links, popups) = (app.handle().clone(), app.handle().clone());
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Plow Weather")
                .inner_size(1120.0, 860.0)
                .min_inner_size(360.0, 480.0)
                .prevent_overflow()
                .center()
                .theme(Some(Theme::Dark))
                .background_color(Color(0x1f, 0x3a, 0x7d, 0xff))
                .zoom_hotkeys_enabled(true)
                .initialization_script("window.PLOW_APP = 'windows';")
                .on_navigation(move |url| stays(&links, url))
                .on_new_window(move |url, _| {
                    stays(&popups, &url);
                    NewWindowResponse::Deny
                })
                .build()?;
            paint_title_bar(&window);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Plow Weather could not start");
}
