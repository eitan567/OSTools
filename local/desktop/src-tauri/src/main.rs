#![windows_subsystem = "windows"]
use tauri::{WebviewUrl, WebviewWindowBuilder};
fn main() {
    let port = std::env::args().nth(1).and_then(|n| n.parse::<u16>().ok()).expect("Use the OSTools launcher");
    let origin = format!("http://127.0.0.1:{port}");
    let ticket = std::env::var("OST_WINDOW_TICKET").unwrap_or_default();
    std::env::remove_var("OST_WINDOW_TICKET");
    tauri::Builder::default()
        .setup(move |app| {
            let url = format!("{origin}/#{}", ticket).parse().unwrap();
            let win = WebviewWindowBuilder::new(app, "library", WebviewUrl::External(url))
                .title("OSTools").inner_size(1280.,820.).min_inner_size(480.,360.)
                .background_color(tauri::window::Color(29,34,43,255))
                .maximized(true)
                .on_navigation(move |u| u.origin().ascii_serialization()==origin || u.scheme()=="blob")
                .build()?;
            if std::env::var_os("OST_SMOKE").is_some(){
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(30));
                    let _=win.close();
                });
            }
            Ok(())
        }).run(tauri::generate_context!()).expect("OSTools window failed");
}
