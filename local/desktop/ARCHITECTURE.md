# OSTools desktop

Both shells use the same local Next.js production build and the separate desktop SQLite workspace. A single supervisor owns the HTTP listener on an ephemeral loopback port and the selected window. Closing the window ends its server. Electron uses Chromium and Tauri uses WebView2. Use one shell at a time per workspace. Untrusted content has no privileged renderer bridge.

Keep feature code in the shared app. Product plugins declare presets, buyer file rules, mockups and seller drafts. Store connections use the encrypted workspace, scoped to the verified shop ID. Cloud analysis and generation remain optional. Rust handles native jobs through bounded stdin/stdout, and the UI reports if the optional similarity executable is unavailable. Sharp performs native image processing. Keep AI inference off the user's PC.

Start with Etsy digital products. Never publish on export. Build locally, check files, explicitly confirm a single destination, create a draft, then attach images and buyer downloads. Keep a partial draft ID on failure so the user can recover it without duplicating posts.

## Windows development

Use Node 24+ in local/. Run npm ci, npm run build, then npm test. Run npm ci in desktop/ and install Electron's runtime (node install.js from desktop/node_modules/electron if scripts are disabled). Run desktop/build-native.ps1 -Tauri with Rust, a compatible Windows toolchain and WebView2. Without -Tauri only the optional similarity executable is built. Cargo debug artifacts and the development toolchain stay local. This is a source checkout launcher, not an installer.

Open OSTools.vbs for Electron or OSTools-Tauri.vbs for WebView2 from the repository root. Use Start-OSTools-Desktop.cmd [electron|tauri] for diagnostics. Start-OSTools.cmd remains the browser launcher. All use %LOCALAPPDATA%/OSTools-Desktop/data. Close windows before rebuilding. If OST_SMOKE=1 the shells exit automatically for testing.

## Digital products

Select 1–100 finished designs and open Etsy products. Image sets retain proportions. Other templates center crop to the indicated aspect, and do not draw, trace, remove backgrounds or add print bleed. Clip art and stickers require new imports with actual transparency. Re-importing an old flattened record under the same hash retains its previous stored version. Check source resolution and all outputs before listing. The optional similarity check compares luminance gradients and flags possible matches for human review.

The seller ZIP contains separate Listing and Buyer directories. Only Buyer archives belong in downloads. Gallery displays the first nine assets at most. Frame and Card use the first. AI disclosure is mandatory for newly generated assets. Mark imported AI artwork manually.

For drafts save your registered Etsy app keystring and shared secret under Settings → Etsy. Register `http://localhost:38417/etsy` once as a callback URL of the Etsy app. Connecting opens the default browser; after approval Etsy returns to a listener on this computer, which is open only while a connection waits (ten minutes) and accepts only the state it issued. Etsy's reference asks for HTTPS callbacks while its quickstart uses localhost, so an own HTTPS address remains available: the resulting address is then pasted once per shop. Access is renewed with the refresh token, which lasts 90 days from its last use. Disconnect removes the workspace connection. Revoke access on Etsy separately if required.

Choose one verified shop, price in its currency and numeric seller taxonomy ID. Review the shop and contents before confirming. Designed for your own digital artwork created in the current period. No publishing endpoint. After a timeout or partial error check Shop Manager before retrying. Tests simulate Etsy, without credentials or real listings.
## Starting the Windows desktop build

OSTools.exe opens the Tauri shell. OSTools.exe electron starts the alternative Electron shell. Both display the same workspace. The Windows launcher reads an optional per-user startup.dpapi file from the desktop data directory, protected with Windows DPAPI CurrentUser. If absent, the password form remains available. Sign out locks the running session. Restarting through the launcher signs in again when automatic login is configured. Removing the local startup.dpapi file disables automatic sign-in.

To rebuild the launcher, run the following from local in PowerShell after installing Node 24 and building the application. The runtime, personal credentials and compiled executables are excluded from Git.

~~~powershell
New-Item -ItemType Directory -Force desktop/runtime
Copy-Item -LiteralPath (Get-Command node.exe).Source -Destination desktop/runtime/node.exe
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /reference:System.Security.dll /win32icon:desktop\src-tauri\icons\icon.ico /out:..\OSTools.exe .\desktop\Launcher.cs
~~~
## Workbench and processing

The Queue button on the left of the status bar shows the current session's batches. Generation, analysis and upscaling run sequentially. Pause or stop between requests. A failed batch stops without automatically repeating paid operations. Other queued batches can continue. Keep the window open until work finishes. The status bar ends with the selected provider and the About button.

The Electron shell follows the [VS Code window options](https://github.com/microsoft/vscode/blob/main/src/vs/platform/windows/electron-main/windows.ts) and [Electron title bar overlay](https://www.electronjs.org/docs/latest/tutorial/custom-title-bar) approach. The Tauri shell uses [Tauri window customization](https://v2.tauri.app/learn/window-customization/). Window commands are restricted to the library window on the current loopback port. Desktop frame resources are served by desktop/host.mjs, not the web app.
