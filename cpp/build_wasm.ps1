# Build script for compiling cpp/game_wasm.cpp to WebAssembly (Windows PowerShell)
# Usage: .\cpp\build_wasm.ps1

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$srcFile = Join-Path $PSScriptRoot "game_wasm.cpp"
$outDir = Join-Path $repoRoot "wasm"
$outFile = Join-Path $outDir "guessing_game.js"

if (!(Test-Path $outDir)) {
    New-Item -ItemType Directory -Path $outDir | Out-Null
}

# Load emsdk if em++ is not already in PATH
if (!(Get-Command em++ -ErrorAction SilentlyContinue)) {
    $emsdkEnv = Join-Path $env:USERPROFILE "emsdk\emsdk_env.ps1"
    if (Test-Path $emsdkEnv) {
        . $emsdkEnv
    } else {
        throw "Emscripten (em++) not found in PATH or at $emsdkEnv. Please install and activate emsdk first."
    }
}

Write-Host "Compiling $srcFile -> $outFile ..."

em++ $srcFile `
    -O2 `
    -std=c++17 `
    -sMODULARIZE=1 `
    -sEXPORT_NAME=createGuessingGameModule `
    -sENVIRONMENT=web `
    -sEXPORTED_FUNCTIONS="['_startGame','_restartGame','_submitGuess','_getAttempts','_getSecretNumber','_isGameWon','_getLastStatus','_getLastGuess','_getMinRange','_getMaxRange','_getLastMessage']" `
    -sEXPORTED_RUNTIME_METHODS="['ccall','cwrap','UTF8ToString']" `
    -o $outFile

if ($LASTEXITCODE -ne 0) {
    throw "Emscripten compilation failed with exit code $LASTEXITCODE"
}

Write-Host "Build complete! Generated files in ${outDir}:"
Get-ChildItem $outDir | Select-Object Name, Length
