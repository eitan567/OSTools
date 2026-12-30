@echo off
setlocal
cd /d "%~dp0local" || exit /b 1
set "OST_DATA=%LOCALAPPDATA%\OSTools-Desktop\data"
set "OST_SHELL=electron"
if /i "%~1"=="tauri" set "OST_SHELL=tauri"
if not defined OST_SMOKE if exist "..\OSTools.exe" (
  "..\OSTools.exe" %OST_SHELL%
  exit /b
)
if exist "desktop\runtime\node.exe" (
  "desktop\runtime\node.exe" desktop/host.mjs %OST_SHELL%
  exit /b
)
for /f "delims=" %%N in ('where node.exe') do (
  "%%N" -e "process.exit(parseInt(process.versions.node)>=24?0:1)" && (
    "%%N" desktop/host.mjs %OST_SHELL%
    exit /b
  )
)
echo Node.js 24 or later required
exit /b 1


