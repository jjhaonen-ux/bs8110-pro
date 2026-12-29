#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{os::windows::ffi::OsStrExt, path::PathBuf};
use tauri::{
    ipc::{InvokeBody, Request},
    webview::{Color, NewWindowResponse},
    Manager, Theme, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_dialog::DialogExt;
use tokio::sync::oneshot;
use webview2_com::{
    Microsoft::Web::WebView2::Win32::*, PermissionRequestedEventHandler, PrintToPdfCompletedHandler,
};
use windows_core::{Interface, PCWSTR};

const ALLOWED: &[(&str, &str)] = &[
    ("dxf", "AutoCAD DXF"),
    ("csv", "CSV"),
    ("json", "BS8110 Pro JSON"),
    ("png", "PNG"),
    ("svg", "SVG"),
    ("pdf", "PDF"),
];

fn safe_name(value: &str) -> String {
    let s: String = value
        .chars()
        .map(|c| {
            if c.is_control() || matches!(c, '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
                '_'
            } else {
                c
            }
        })
        .take(116)
        .collect();
    let s = s.trim_matches([' ', '.']);
    if s.is_empty() {
        "BS8110 Pro".to_owned()
    } else {
        s.to_owned()
    }
}

async fn save_dialog(
    win: &WebviewWindow,
    name: String,
    ext: &str,
    label: &str,
) -> Result<Option<PathBuf>, String> {
    let (tx, rx) = oneshot::channel();
    let dialog = win
        .dialog()
        .file()
        .set_parent(win)
        .set_title("BS8110 Pro: Save file")
        .set_file_name(name)
        .add_filter(label, &[ext]);
    let dialog = match win.path().document_dir() {
        Ok(dir) if dir.is_dir() => dialog.set_directory(dir),
        _ => dialog,
    };
    dialog.save_file(move |file| {
        let _ = tx.send(file);
    });
    rx.await
        .map_err(|_| "Save dialog closed unexpectedly".to_string())?
        .map(|p| p.into_path().map_err(|e| e.to_string()))
        .transpose()
}

#[tauri::command]
async fn save_export(window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let chosen_name = request
        .headers()
        .get("X-Export-Name")
        .and_then(|n| n.to_str().ok())
        .ok_or("Missing file name")?;
    let decoded = percent_encoding::percent_decode_str(chosen_name)
        .decode_utf8()
        .map_err(|_| "Invalid file name")?;
    let (base, ext) = decoded.rsplit_once('.').ok_or("Missing extension")?;
    let (ext, label) = ALLOWED
        .iter()
        .copied()
        .find(|(e, _)| *e != "pdf" && ext.eq_ignore_ascii_case(e))
        .ok_or("Unsupported format")?;
    let name = format!("{}.{ext}", safe_name(base));
    let data = match request.body() {
        InvokeBody::Raw(bytes) if bytes.len() <= 32 * 1024 * 1024 => bytes.clone(),
        _ => return Err("Invalid export data or file exceeds 32 MiB".into()),
    };
    let Some(path) = save_dialog(&window, name, ext, label).await? else {
        return Ok(false);
    };
    tokio::fs::write(path, data)
        .await
        .map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
async fn export_pdf(window: WebviewWindow, name: String) -> Result<bool, String> {
    let Some(path) =
        save_dialog(&window, format!("{}.pdf", safe_name(&name)), "pdf", "PDF").await?
    else {
        return Ok(false);
    };
    let wide: Vec<_> = path.as_os_str().encode_wide().chain(Some(0)).collect();
    let (tx, rx) = oneshot::channel();
    window
        .with_webview(move |wv| {
            // WebView2 COM interfaces are used only on their owning UI thread.
            let call = || unsafe {
                let core = wv.controller().CoreWebView2()?.cast::<ICoreWebView2_7>()?;
                let settings = wv
                    .environment()
                    .cast::<ICoreWebView2Environment6>()?
                    .CreatePrintSettings()?;
                settings.SetShouldPrintBackgrounds(true)?;
                settings.SetShouldPrintHeaderAndFooter(false)?;
                settings.SetPageWidth(210.0 / 25.4)?;
                settings.SetPageHeight(297.0 / 25.4)?;
                settings.SetMarginTop(0.0)?;
                settings.SetMarginBottom(0.0)?;
                settings.SetMarginLeft(0.0)?;
                settings.SetMarginRight(0.0)?;
                let cb = PrintToPdfCompletedHandler::create(Box::new(move |status, success| {
                    let _ = tx.send(status.map_err(|e| e.to_string()).and_then(|_| {
                        if success {
                            Ok(true)
                        } else {
                            Err("WebView2 could not save the PDF".into())
                        }
                    }));
                    Ok(())
                }));
                core.PrintToPdf(PCWSTR(wide.as_ptr()), &settings, &cb)
            };
            if let Err(err) = call() {
                eprintln!("WebView2 PDF: {err}");
            }
        })
        .map_err(|e| e.to_string())?;
    rx.await
        .map_err(|_| "WebView2 PDF did not complete".to_string())?
}

#[tauri::command]
async fn open_printer(window: WebviewWindow) -> Result<(), String> {
    let (tx, rx) = oneshot::channel();
    window
        .with_webview(move |wv| {
            let r = (|| unsafe {
                wv.controller()
                    .CoreWebView2()?
                    .cast::<ICoreWebView2_16>()?
                    .ShowPrintUI(COREWEBVIEW2_PRINT_DIALOG_KIND_SYSTEM)
            })();
            let _ = tx.send(r.map_err(|e| e.to_string()));
        })
        .map_err(|e| e.to_string())?;
    rx.await
        .map_err(|_| "Print dialog did not open".to_string())?
}

#[tauri::command]
fn set_chrome(window: WebviewWindow, dark: bool) -> Result<(), String> {
    window
        .set_theme(Some(if dark { Theme::Dark } else { Theme::Light }))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_fullscreen(window: WebviewWindow) -> Result<(), String> {
    let now = window.is_fullscreen().map_err(|e| e.to_string())?;
    window.set_fullscreen(!now).map_err(|e| e.to_string())
}

#[tauri::command]
fn set_zoom(window: WebviewWindow, zoom: f64) -> Result<(), String> {
    if !(0.67..=1.73).contains(&zoom) {
        return Err("Zoom out of range".into());
    }
    window.set_zoom(zoom).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            save_export,
            export_pdf,
            open_printer,
            set_chrome,
            toggle_fullscreen,
            set_zoom
        ])
        .setup(|app| {
            let win = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("BS8110 Pro · Tauri")
                .inner_size(1440.0, 900.0)
                .min_inner_size(960.0, 640.0)
                .background_color(Color(13, 40, 51, 255))
                .theme(Some(Theme::Dark))
                .devtools(false)
                .disable_drag_drop_handler()
                .on_navigation(|url| {
                    url.scheme() == "http"
                        && url.host_str() == Some("tauri.localhost")
                        && url.port().is_none()
                        && matches!(url.path(), "/" | "/index.html")
                })
                .on_new_window(|_, _| NewWindowResponse::Deny)
                .on_download(|_, _| false)
                .build()?;
            win.with_webview(|wv| unsafe {
                if let Ok(core) = wv.controller().CoreWebView2() {
                    if let Ok(settings) = core.Settings() {
                        let _ = settings.SetAreDefaultContextMenusEnabled(false);
                        if let Ok(keyboard) = settings.cast::<ICoreWebView2Settings3>() {
                            let _ = keyboard.SetAreBrowserAcceleratorKeysEnabled(false);
                        }
                    }
                    let handler = PermissionRequestedEventHandler::create(Box::new(|_, args| {
                        if let Some(args) = args {
                            args.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?;
                        }
                        Ok(())
                    }));
                    let _ = core.add_PermissionRequested(&handler, &mut 0);
                }
            })?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect(
            "Cannot start BS8110 Pro. Check that Microsoft Edge WebView2 Runtime is installed.",
        );
}
