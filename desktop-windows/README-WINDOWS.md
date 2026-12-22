# Instalar o Compilar FINANCIAL INTELLIGENCE en Windows

Tienes **dos formas reales** de usar la aplicación como programa de escritorio en Windows:

## Opción 1 — Instalación rápida sin compilar (recomendada)
1. Abre la aplicación publicada en **Microsoft Edge** o **Google Chrome** en tu PC con Windows.
2. En **Configuración → Instalar o descargar para Windows**, pulsa **Instalar en Windows (App de escritorio)** o usa el botón **Instalar** de la barra de direcciones del navegador.
3. También puedes descargar el lanzador `Abrir-Financial-Intelligence.bat` desde Configuración y guardarlo en tu Escritorio; abre la app en una ventana independiente sin pestañas del navegador.

## Opción 2 — Generar instalador nativo `.exe` / `.msi` (Tauri v2)
Este repositorio ya incluye la configuración completa de **Tauri v2** en `/src-tauri/`:
- `src-tauri/tauri.conf.json`
- `src-tauri/Cargo.toml`
- `src-tauri/build.rs`
- `src-tauri/src/main.rs`

### Requisitos en Windows
1. **Node.js LTS** (https://nodejs.org/)
2. **Rust** (https://rustup.rs/)
3. **Visual Studio C++ Build Tools** (incluido al instalar Rust en Windows)

### Pasos
1. Coloca `desktop-windows/Compilar-Windows-Tauri.bat` en la carpeta raíz del proyecto descargado (junto a `package.json`).
2. Haz doble clic en `Compilar-Windows-Tauri.bat`.
3. Al finalizar, encontrarás tus instaladores listos en:
   - `src-tauri\target\release\bundle\nsis\` (instalador `.exe`)
   - `src-tauri\target\release\bundle\msi\` (instalador `.msi`)
