@echo off
chcp 65001 >nul
title Compilar FINANCIAL INTELLIGENCE para Windows (.exe / .msi)
echo ================================================================
echo  FINANCIAL INTELLIGENCE — Generador de instalador Windows
echo ================================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js. Instalalo desde https://nodejs.org/
  pause
  exit /b 1
)

where cargo >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Rust/Cargo. Instalalo desde https://rustup.rs/
  pause
  exit /b 1
)

echo [1/3] Instalando dependencias del proyecto...
call npm install
if errorlevel 1 goto :error

echo [2/3] Verificando CLI de Tauri...
call npm install -D @tauri-apps/cli
if errorlevel 1 goto :error

echo [3/3] Compilando instaladores Windows (.exe NSIS y .msi)...
call npx tauri build
if errorlevel 1 goto :error

echo.
echo [LISTO] Tus instaladores estan en:
echo   src-tauri\target\release\bundle\nsis\  (.exe)
echo   src-tauri\target\release\bundle\msi\   (.msi)
echo.
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante la compilacion. Revisa el mensaje anterior.
pause
exit /b 1
