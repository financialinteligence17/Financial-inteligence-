import { useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Download, ImagePlus, MonitorDown, Plus, RotateCcw, Terminal, Trash2, Upload } from 'lucide-react';
import { AuditLog, Company } from '../types/erp';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { formatDateTime } from '../utils/format';
import { compressImageFile } from '../utils/image';
import { Modal } from './Modal';

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildWindowsLauncherBat(): string {
  const rawOrigin = window.location.origin;
  const isSafeHttp = /^https?:\/\/[a-zA-Z0-9.:-]+$/.test(rawOrigin);
  const safeUrl = isSafeHttp ? rawOrigin : 'http://localhost:3000';
  return [
    '@echo off',
    'title FINANCIAL INTELLIGENCE',
    `set "APP_URL=${safeUrl}"`,
    'where msedge >nul 2>nul',
    'if %errorlevel%==0 (',
    '  start "" msedge --app="%APP_URL%" --window-size=1366,840',
    '  exit /b 0',
    ')',
    'where chrome >nul 2>nul',
    'if %errorlevel%==0 (',
    '  start "" chrome --app="%APP_URL%" --window-size=1366,840',
    '  exit /b 0',
    ')',
    'start "" "%APP_URL%"',
    'exit /b 0',
    '',
  ].join('\r\n');
}

function buildWindowsTauriScriptBat(): string {
  return [
    '@echo off',
    'chcp 65001 >nul',
    'title Compilar FINANCIAL INTELLIGENCE para Windows (.exe / .msi)',
    'echo ================================================================',
    'echo  FINANCIAL INTELLIGENCE — Generador de instalador Windows',
    'echo ================================================================',
    'echo.',
    'where node >nul 2>nul || (echo [ERROR] Instala Node.js desde https://nodejs.org/ & pause & exit /b 1)',
    'where cargo >nul 2>nul || (echo [ERROR] Instala Rust desde https://rustup.rs/ & pause & exit /b 1)',
    'echo [1/3] Instalando dependencias...',
    'call npm install || goto :error',
    'echo [2/3] Instalando CLI de Tauri...',
    'call npm install -D @tauri-apps/cli || goto :error',
    'echo [3/3] Compilando instaladores Windows (.exe y .msi)...',
    'call npx tauri build || goto :error',
    'echo.',
    'echo [LISTO] Instaladores generados en:',
    'echo   src-tauri\\target\\release\\bundle\\nsis\\  (.exe)',
    'echo   src-tauri\\target\\release\\bundle\\msi\\   (.msi)',
    'pause',
    'exit /b 0',
    ':error',
    'echo [ERROR] Revisa el mensaje anterior y vuelve a intentar.',
    'pause',
    'exit /b 1',
    '',
  ].join('\r\n');
}

interface SettingsViewProps {
  companies: Company[];
  activeCompany: Company;
  auditLogs: AuditLog[];
  onUpdateCompany: (patch: Partial<Company>) => void;
  onSelectCompany: (id: string) => void;
  onCreateCompany: (payload: {
    name: string;
    tradeId?: string;
    currency?: string;
    country?: string;
    ownerName: string;
    ownerEmail: string;
  }) => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
  onResetDemo: () => void;
}

export function SettingsView({
  companies,
  activeCompany,
  auditLogs,
  onUpdateCompany,
  onSelectCompany,
  onCreateCompany,
  onExportBackup,
  onImportBackup,
  onResetDemo,
}: SettingsViewProps) {
  const [name, setName] = useState(activeCompany.name);
  const [tradeId, setTradeId] = useState(activeCompany.tradeId);
  const [address, setAddress] = useState(activeCompany.address);
  const [phone, setPhone] = useState(activeCompany.phone);
  const [email, setEmail] = useState(activeCompany.email);
  const [currency, setCurrency] = useState(activeCompany.currency);
  const [receiptFooter, setReceiptFooter] = useState(activeCompany.receiptFooter);
  const [allowNegativeStock, setAllowNegativeStock] = useState(activeCompany.allowNegativeStock);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(activeCompany.logoUrl);
  const [logoError, setLogoError] = useState('');
  const pwa = usePWAInstall();

  const [newCmpOpen, setNewCmpOpen] = useState(false);
  const [cmpForm, setCmpForm] = useState({ name: '', tradeId: '', currency: 'COP', country: 'Colombia', ownerName: '', ownerEmail: '' });
  const fileRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(activeCompany.name);
    setTradeId(activeCompany.tradeId);
    setAddress(activeCompany.address);
    setPhone(activeCompany.phone);
    setEmail(activeCompany.email);
    setCurrency(activeCompany.currency);
    setReceiptFooter(activeCompany.receiptFooter);
    setAllowNegativeStock(activeCompany.allowNegativeStock);
    setLogoUrl(activeCompany.logoUrl);
    setLogoError('');
  }, [activeCompany.id, activeCompany.logoUrl]);

  const handleLogoUpload = async (file?: File) => {
    if (!file) return;
    setLogoError('');
    try {
      const compressed = await compressImageFile(file, 360, 0.85);
      setLogoUrl(compressed);
      onUpdateCompany({ logoUrl: compressed });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'No se pudo cargar la imagen.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Multi-company spaces */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900">Empresas (arquitectura multiempresa)</h2>
            <p className="text-xs text-slate-500">Cada negocio mantiene datos, inventario, usuarios y cuentas totalmente aislados.</p>
          </div>
          <button
            type="button"
            onClick={() => setNewCmpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Crear empresa limpia
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {companies.map((c) => {
            const active = c.id === activeCompany.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCompany(c.id)}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left text-xs transition-colors ${
                  active ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                {c.logoUrl ? (
                  <img src={c.logoUrl} alt={c.name} className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <Building2 className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{c.name}</p>
                  <p className="mt-0.5 text-slate-500">
                    {c.country} · {c.currency} · {c.isDemoData ? 'Demo' : 'Espacio propio'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Business profile + Logo upload */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onUpdateCompany({ name, tradeId, address, phone, email, currency, receiptFooter, allowNegativeStock, logoUrl });
        }}
        className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
      >
        <h2 className="font-display text-sm font-semibold text-slate-900">Configuración e imagen del negocio activo</h2>

        {/* Business logo uploader */}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Logo del negocio"
              className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 bg-white object-cover shadow-xs"
            />
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400">
              <ImagePlus className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">Logo del negocio</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Se mostrará en el menú lateral, en los recibos impresos y en los informes PDF. PNG, JPG o WebP (se optimiza automáticamente).
            </p>
            {logoError && <p className="mt-1 text-[11px] font-medium text-red-600">{logoError}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-100"
            >
              <Upload className="h-3.5 w-3.5" />
              {logoUrl ? 'Cambiar logo' : 'Subir logo'}
            </button>
            {logoUrl && (
              <button
                type="button"
                onClick={() => {
                  setLogoUrl(undefined);
                  onUpdateCompany({ logoUrl: undefined });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 font-medium text-red-700 hover:bg-red-100"
                title="Quitar logo"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Quitar
              </button>
            )}
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleLogoUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="font-medium text-slate-700">Nombre comercial</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Identificación comercial opcional</label>
            <input value={tradeId} onChange={(e) => setTradeId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Teléfono</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Correo</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Dirección</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Moneda</label>
            <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2">
              <option value="COP">Peso colombiano (COP)</option>
              <option value="USD">Dólar estadounidense (USD)</option>
              <option value="MXN">Peso mexicano (MXN)</option>
              <option value="EUR">Euro (EUR)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="font-medium text-slate-700">Pie de recibo comercial</label>
            <input value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" />
          </div>
        </div>

        <label className="flex items-center gap-2 text-slate-700">
          <input type="checkbox" checked={allowNegativeStock} onChange={(e) => setAllowNegativeStock(e.target.checked)} />
          Permitir ventas con existencias negativas (desactivado por defecto por integridad de inventario)
        </label>

        <div className="flex justify-end">
          <button type="submit" className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]">
            Guardar configuración
          </button>
        </div>
      </form>

      {/* Backup, PWA & Desktop Status */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-sm font-semibold text-slate-900">Respaldo y portabilidad local</h2>
          <p className="mt-1 text-slate-500">
            Tus datos (ventas, inventario, imágenes, clientes, simulaciones y configuración) se guardan directamente en este navegador de forma rápida y privada, sin depender de bases de datos externas. Puedes descargar un respaldo JSON en cualquier momento o importarlo en otro equipo.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') onImportBackup(reader.result);
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 font-medium text-amber-800 hover:bg-amber-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar demo
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MonitorDown className="h-4 w-4 text-[#1D4ED8]" />
              <h2 className="font-display text-sm font-semibold text-slate-900">Instalar o descargar para Windows</h2>
            </div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
              Recomendado: App PWA en Escritorio
            </span>
          </div>
          <p className="mt-1 text-slate-500">
            La forma más fácil de tener <strong>FINANCIAL INTELLIGENCE</strong> fija en el Escritorio de Windows es instalarla como App (Edge/Chrome). Crea icono real en Escritorio y Menú Inicio, abre sin pestañas y se mantiene actualizada. Si prefieres un instalador <code className="font-mono">.exe / .msi</code>, también incluimos Tauri v2 en <code className="font-mono">/src-tauri</code>.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {pwa.isInstalled ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                App ya instalada en este equipo
              </span>
            ) : pwa.isInstallable ? (
              <button
                type="button"
                onClick={() => pwa.install()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 font-semibold text-white hover:bg-[#1E40AF]"
              >
                <MonitorDown className="h-3.5 w-3.5" />
                Instalar en Windows (1 clic)
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => downloadTextFile('Abrir-Financial-Intelligence.bat', buildWindowsLauncherBat())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 font-semibold text-[#1D4ED8] hover:bg-blue-100"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar lanzador Windows (.bat)
            </button>

            <button
              type="button"
              onClick={() => downloadTextFile('Compilar-Windows-Tauri.bat', buildWindowsTauriScriptBat())}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              Script compilador .exe / .msi
            </button>
          </div>

          <ul className="mt-3 space-y-1 text-[11px] text-slate-500">
            <li>• <strong>Lanzador .bat:</strong> Abre la app publicada en una ventana propia de Edge/Chrome sin pestañas (funciona de inmediato en Windows).</li>
            <li>• <strong>Instalador nativo (.exe/.msi):</strong> El proyecto incluye <code className="font-mono">/src-tauri</code> y <code className="font-mono">/desktop-windows/README-WINDOWS.md</code> para compilarlo en tu PC con Node.js y Rust (no se entregan ejecutables sin firmar desde la nube).</li>
          </ul>
        </div>
      </div>

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-sm font-semibold text-slate-900">Historial de auditoría</h2>
        <div className="mt-3 max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
          {auditLogs.slice(0, 25).map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <span className="font-semibold text-slate-900">{log.action}</span>
                <span className="text-slate-400"> · </span>
                <span className="text-slate-700">{log.entity} ({log.reference})</span>
                {log.detail && <span className="text-slate-500"> — {log.detail}</span>}
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {log.userName} · {formatDateTime(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Modal open={newCmpOpen} title="Crear nueva empresa" subtitle="Inicia un espacio completamente limpio y aislado." onClose={() => setNewCmpOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!cmpForm.name.trim()) return;
            onCreateCompany(cmpForm);
            setNewCmpOpen(false);
            setCmpForm({ name: '', tradeId: '', currency: 'COP', country: 'Colombia', ownerName: '', ownerEmail: '' });
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre comercial de la empresa" value={cmpForm.name} onChange={(e) => setCmpForm({ ...cmpForm, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Identificación comercial" value={cmpForm.tradeId} onChange={(e) => setCmpForm({ ...cmpForm, tradeId: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={cmpForm.currency} onChange={(e) => setCmpForm({ ...cmpForm, currency: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="COP">COP</option>
              <option value="USD">USD</option>
              <option value="MXN">MXN</option>
            </select>
          </div>
          <input required placeholder="Nombre del propietario" value={cmpForm.ownerName} onChange={(e) => setCmpForm({ ...cmpForm, ownerName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input required type="email" placeholder="Correo del propietario" value={cmpForm.ownerEmail} onChange={(e) => setCmpForm({ ...cmpForm, ownerEmail: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Crear empresa</button>
        </form>
      </Modal>
    </div>
  );
}
