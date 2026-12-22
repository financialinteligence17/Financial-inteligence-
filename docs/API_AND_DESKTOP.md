# FINANCIAL INTELLIGENCE — API REST, Webhooks y Guía de Escritorio (Windows / macOS)

## 1. Estado actual de implementación

| Componente | Estado | Detalle |
| --- | --- | --- |
| Interfaz multiempresa (6 secciones, 31 pantallas) | Operativo | Menú lateral azul marino colapsable, carga de logo y fotos de productos, cálculos reales en COP |
| POS, pagos divididos, caja y recibo PDF/impresión | Operativo | Descuento automático de inventario, prevención de duplicados, apertura/cierre de caja |
| Ventas pendientes (F3) | Operativo | Estados, historial y conversión única a venta |
| BUSINESS INTELLIGENCE (Módulo 1) | Operativo | Health Score 0–100, insights automáticos, detector de oportunidades, informes PDF/Excel e IA |
| SALES PREDICTION AI (Módulo 2) | Operativo | Pronósticos 1d–12m con bandas de incertidumbre, patrones diarios, stock de seguridad y alertas por sucursal |
| BUSINESS SIMULATOR AI (Módulo 3) | Operativo | Simulaciones aisladas de precios, gastos, contratación, inventario, crecimiento y escenarios guardados |
| Estadísticas (F4) y reportes CSV/Excel/PDF | Operativo | Filtros de fecha, márgenes, sucursales, vendedores |
| Inteligencia artificial (F5) | Operativo (requiere `GEMINI_API_KEY` en servidor) | Ruta `/api/ai/analyze` usando `@google/genai` con permisos del usuario activo |
| Integraciones web (F6) | Operativo en servidor de ejecución | Validación URL segura contra redes privadas + webhook `POST /api/webhooks/orders/:id` idempotente |
| PWA instalable y modo offline | Operativo | Manifest, iconos PNG 192/512/maskable, `vite-plugin-pwa`, cola local |
| Persistencia local y respaldo JSON | Operativo | Almacenamiento 100% local en navegador (`localStorage`) con exportación e importación JSON (sin dependencias externas de base de datos) |
| Instaladores Windows (`.exe`/`.msi`) y macOS (`.dmg`) | Preparación documentada | No se muestran botones de descarga falsos |

## 2. Endpoints de API del servidor (`server.ts`)

- `GET /api/health` — Verifica estado del API y si `GEMINI_API_KEY` está configurada.
- `POST /api/ai/analyze` — Recibe `{ question, contextSnapshot, roleName, periodLabel, companyName, currency }`, consulta Gemini desde el servidor (`gemini-helium`) y devuelve análisis en español basado únicamente en los datos autorizados.
- `POST /api/integrations/validate-url` — Valida protocolo HTTP/HTTPS, bloquea direcciones privadas/localhost y comprueba respuesta real HEAD del sitio externo.
- `POST /api/integrations/register-token` — Registra en memoria de servidor el token de verificación para una integración.
- `POST /api/webhooks/orders/:integrationId` — Recibe pedidos externos con header `X-FI-Token` y previene duplicados mediante `externalOrderId` (HTTP `409` en duplicados).
- `GET /api/webhooks/orders/:integrationId` — Consulta pedidos recibidos en el webhook (protegido por `X-FI-Token`).

## 3. Empaquetado de escritorio con Tauri (Windows y macOS)

Se recomienda **Tauri v2** sobre Electron por menor consumo de RAM, instaladores livianos y buena integración con el WebView del sistema.

1. Instala Rust y CLI de Tauri en una máquina de compilación:
   ```bash
   npm install -D @tauri-apps/cli
   npx tauri init
   ```
2. Configura en `src-tauri/tauri.conf.json`:
   - `productName`: `"FINANCIAL INTELLIGENCE"`
   - `identifier`: `"com.financialintelligence.app"`
   - `build.frontendDist`: `"../dist"`
   - `build.beforeBuildCommand`: `"npm run build"`
   - `app.windows[0].title`: `"FINANCIAL INTELLIGENCE"`
3. Compila instaladores:
   - **Windows (`.exe` / `.msi`):** `npx tauri build` en Windows.
   - **macOS (`.dmg`):** `npx tauri build` en macOS (requiere certificado de firma Apple para distribución pública).

## 4. Variables de entorno (`.env.example`)

- `GEMINI_API_KEY` — Clave de servidor para el módulo Inteligencia artificial (F5).
- `APP_URL` — URL pública donde corre la aplicación (usada para webhooks externos).
