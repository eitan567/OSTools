#![windows_subsystem = "windows"]
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
fn main() {
    let port = std::env::args().nth(1).and_then(|n| n.parse::<u16>().ok()).expect("Use the OSTools launcher");
    let origin = format!("http://127.0.0.1:{port}");
    let ticket = std::env::var("OST_WINDOW_TICKET").unwrap_or_default();
    std::env::remove_var("OST_WINDOW_TICKET");
    tauri::Builder::default()
        .setup(move |app| {
            let url = format!("{origin}/#{}", ticket).parse().unwrap();
            let capability = r#"{
                "identifier":"library-window",
                "local":false,
                "remote":{"urls":["ORIGIN/*"]},
                "windows":["library"],
                "permissions":[
                  "core:window:allow-minimize","core:window:allow-close",
                  "core:window:allow-is-maximized","core:window:allow-toggle-maximize",
                  "core:window:allow-start-dragging","core:window:allow-internal-toggle-maximize"
                ]
            }"#.replace("ORIGIN", &origin);
            app.add_capability(capability.as_str())?;
            let win = WebviewWindowBuilder::new(app, "library", WebviewUrl::External(url))
                .title("OSTools").inner_size(1280.,820.).min_inner_size(480.,360.)
                .background_color(tauri::window::Color(17,21,27,255))
                .decorations(false)
                .maximized(true)
                .initialization_script(r#"
                    if (window.top === window && location.hostname === '127.0.0.1') {
                      addEventListener('DOMContentLoaded', () => {
                        const js = document.createElement('script');
                        js.src = '/_desktop/tauri-frame.js';
                        document.head.appendChild(js);
                      }, {once:true});
                    }
                "#)
                .on_navigation(move |u| u.origin().ascii_serialization()==origin)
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
