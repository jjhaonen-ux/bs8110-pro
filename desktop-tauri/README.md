# BS8110 Pro Tauri for Windows x64

An alternative to the Electron build. It uses the same BS 8110-1:1997 engine, desktop workspace and launch animation. The installed application does not need an Internet connection. **Preliminary design only. An engineer must review and approve designs.**

- Requires the Microsoft Edge WebView2 Evergreen Runtime already on the PC. This small installer does not include or download WebView2. Microsoft includes it in Windows 11 and most Windows 10 PCs already have it. If yours does not, use Microsoft's [WebView2 download page](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) from a connected device; the Evergreen Standalone Installer can be transferred to an offline PC. The existing Electron edition still works without WebView2.
- Tauri installs alongside Electron and keeps its own data. Export each Electron project as JSON (Ctrl+S while in the project's workspace), then open it in Tauri with Ctrl+O. Reapply local settings and branding where needed.
- The Windows title bar and native dialogs look different. PDF export uses WebView2's local PDF writer. It does not send documents anywhere.
- The executable is unsigned. Windows can show a warning; verify its origin and checksum rather than disabling security settings.

Build on Windows with Node 22, Rust and Visual Studio C++ Build Tools:

```powershell
npm ci
npm test
node desktop-tauri/build.mjs
cd desktop-tauri
npx --yes @tauri-apps/cli@2.13.1 build --ci --target x86_64-pc-windows-msvc --bundles nsis
```
