@echo off
setlocal
cd /d "%~dp0local" || goto fail
set "NEXT_TELEMETRY_DISABLED=1"
set "OST_DATA=%LOCALAPPDATA%\OSTools-Desktop\data"
where node.exe >nul 2>nul || goto neednode
for /f "delims=" %%N in ('where node.exe') do (
  "%%N" -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" && (
    set "PATH=%%~dpN;%PATH%"
    goto nodefound
  )
)
goto neednode
:nodefound
if not exist node_modules\next\package.json call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto fail
if not exist .next\BUILD_ID call npm.cmd run build
if errorlevel 1 goto fail
node launch.mjs
if errorlevel 1 goto fail
exit /b 0
:neednode
echo Install Node.js 24 LTS or later, then open Start-OSTools.cmd again.
start "" "https://nodejs.org/en/download"
pause
exit /b 1
:fail
echo OSTools could not start. See the error above.
pause
exit /b 1
