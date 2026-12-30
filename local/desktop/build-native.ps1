param([switch]$Tauri)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$tools=Join-Path $PSScriptRoot '../data/desktop-tools'
if(Test-Path "$tools/cargo/bin/rustc.exe"){
 $env:RUSTUP_HOME="$tools/rustup"
 $env:CARGO_HOME="$tools/cargo"
 $env:Path="$tools/cargo/bin;$tools/llvm-mingw-20261215-ucrt-x86_64/bin;$env:Path"
}
New-Item -ItemType Directory -Force native/bin | Out-Null
rustc --edition=2021 -O native/similar.rs -o native/bin/ost-similar.exe
if($LASTEXITCODE){exit $LASTEXITCODE}
if($Tauri){cargo build -j 2 --manifest-path src-tauri/Cargo.toml; exit $LASTEXITCODE}
