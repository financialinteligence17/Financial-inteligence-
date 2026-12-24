import { useState } from 'react';
import { Cloud, CloudOff, Download, Loader2, LogOut, Menu, ShoppingCart, WifiOff } from 'lucide-react';
import { Branch, Company, ModuleId, UserMember } from '../types/erp';
import { ROLE_LABELS } from '../utils/permissions';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { CloudSyncStatus } from '../store/useErpStore';
import { MODULE_TITLES } from './Sidebar';

interface TopbarProps {
  activeModule: ModuleId;
  companies: Company[];
  activeCompany: Company;
  onSelectCompany: (id: string) => void;
  branches: Branch[];
  activeBranchId: string | 'all';
  onSelectBranch: (id: string | 'all') => void;
  users: UserMember[];
  activeUser: UserMember;
  onSelectUser: (id: string) => void;
  isOnline: boolean;
  offlineQueueCount: number;
  onOpenMobileMenu: () => void;
  onGoToPos: () => void;
  cloudStatus?: CloudSyncStatus;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export function Topbar({
  activeModule,
  companies,
  activeCompany,
  onSelectCompany,
  branches,
  activeBranchId,
  onSelectBranch,
  users,
  activeUser,
  onSelectUser,
  isOnline,
  offlineQueueCount,
  onOpenMobileMenu,
  onGoToPos,
  cloudStatus,
  userEmail,
  onSignOut,
}: TopbarProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menú"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold text-slate-900 sm:text-lg">
              {MODULE_TITLES[activeModule]}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {activeCompany.name}
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              {activeCompany.currency}
              {!isOnline && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                    <WifiOff className="h-3 w-3" />
                    Sin conexión{offlineQueueCount > 0 ? ` (${offlineQueueCount} pendientes)` : ''}
                  </span>
                </>
              )}
              {isOnline && cloudStatus === 'saving' && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#1D4ED8]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Guardando en la nube...
                  </span>
                </>
              )}
              {isOnline && cloudStatus === 'saved' && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <Cloud className="h-3 w-3" />
                    Guardado en la nube
                  </span>
                </>
              )}
              {isOnline && cloudStatus === 'error' && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-red-700">
                    <CloudOff className="h-3 w-3" />
                    Error al guardar
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {companies.length > 1 && (
            <select
              aria-label="Empresa activa"
              value={activeCompany.id}
              onChange={(e) => onSelectCompany(e.target.value)}
              className="hidden max-w-[170px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none md:block"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Sucursal activa"
            value={activeBranchId}
            onChange={(e) => onSelectBranch(e.target.value)}
            className="hidden max-w-[155px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none sm:block"
          >
            <option value="all">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Usuario y rol activo"
            value={activeUser.id}
            onChange={(e) => onSelectUser(e.target.value)}
            className="hidden max-w-[185px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none xl:block"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {ROLE_LABELS[u.role]}
              </option>
            ))}
          </select>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 md:inline-flex"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar app
            </button>
          )}

          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIosGuide(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Instalar
            </button>
          )}

          {activeModule !== 'pos' && (
            <button
              type="button"
              onClick={onGoToPos}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Abrir POS</span>
            </button>
          )}

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={userEmail ? `Cerrar sesión (${userEmail})` : 'Cerrar sesión'}
              aria-label="Cerrar sesión"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Salir</span>
            </button>
          )}
        </div>
      </header>

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Instalar FINANCIAL INTELLIGENCE
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              1. Toca el botón <strong>Compartir</strong> en Safari.
              <br />
              2. Elige <strong>Añadir a pantalla de inicio</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-4 w-full rounded-lg bg-[#1D4ED8] py-2 text-sm font-medium text-white hover:bg-[#1E40AF]"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
