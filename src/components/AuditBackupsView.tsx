import { useMemo, useState } from 'react';
import { Download, History, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { AuditLog, BackupSnapshotRecord, PermissionSet } from '../types/erp';
import { formatDateTime } from '../utils/format';
import { Modal } from './Modal';

interface AuditBackupsViewProps {
  auditLogs: AuditLog[];
  backupHistory: BackupSnapshotRecord[];
  permissions: PermissionSet;
  onCreateBackup: (kind: 'manual' | 'automatico', note?: string) => void;
  onRestoreBackup: (id: string) => void;
  onDeleteBackup: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => void;
}

export function AuditBackupsView({
  auditLogs,
  backupHistory,
  permissions,
  onCreateBackup,
  onRestoreBackup,
  onDeleteBackup,
  onExportJson,
  onImportJson,
}: AuditBackupsViewProps) {
  const [tab, setTab] = useState<'audit' | 'backups'>('audit');
  const [userFilter, setUserFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [backupNote, setBackupNote] = useState('');
  const [restoreTarget, setRestoreTarget] = useState<BackupSnapshotRecord | null>(null);
  const [confirmWord, setConfirmWord] = useState('');

  const users = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.userName))).sort(), [auditLogs]);
  const modules = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.entity))).sort(), [auditLogs]);
  const actions = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.action))).sort(), [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (userFilter !== 'all' && l.userName !== userFilter) return false;
      if (moduleFilter !== 'all' && l.entity !== moduleFilter) return false;
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      const day = l.createdAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q && !`${l.reference} ${l.detail} ${l.entity} ${l.userName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [auditLogs, userFilter, moduleFilter, actionFilter, dateFrom, dateTo, search]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'audit' ? 'bg-[#0F1D32] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Historial y auditoría ({auditLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('backups')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'backups' ? 'bg-[#0F1D32] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Copias de seguridad ({backupHistory.length})
        </button>
      </div>

      {tab === 'audit' ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-[11px] text-blue-900">
            Registro protegido de solo lectura: los usuarios no pueden editar ni borrar entradas del historial desde la aplicación.
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar detalle..."
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs lg:col-span-2"
            />
            <select value={userFilter} onChange={(e) => setUserFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <option value="all">Todos los usuarios</option>
              {users.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <option value="all">Todos los módulos</option>
              {modules.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <option value="all">Todas las acciones</option>
              {actions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <div className="flex gap-1">
              <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1.5 text-[11px]" />
              <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-1/2 rounded-lg border border-slate-200 px-1.5 py-1.5 text-[11px]" />
            </div>
          </div>

          <div className="max-h-[520px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Fecha y hora</th>
                  <th className="px-3.5 py-2.5 font-medium">Usuario</th>
                  <th className="px-3.5 py-2.5 font-medium">Acción</th>
                  <th className="px-3.5 py-2.5 font-medium">Módulo</th>
                  <th className="px-3.5 py-2.5 font-medium">Registro / detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      Sin registros para los filtros actuales.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-slate-500">{formatDateTime(l.createdAt)}</td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-900">{l.userName}</td>
                      <td className="px-3.5 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">{l.action}</span>
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-700">{l.entity}</td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        <strong className="text-slate-900">{l.reference}</strong>
                        {l.detail ? ` — ${l.detail}` : ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">Crear y verificar respaldo</h2>
            <p className="mt-1 text-xs text-slate-500">
              Cada copia se verifica en JSON antes de marcarse como <strong>Verificado</strong>. Se conservan las últimas 8 copias en este equipo.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={backupNote}
                onChange={(e) => setBackupNote(e.target.value)}
                placeholder="Nota opcional (ej. Cierre de mes)"
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  onCreateBackup('manual', backupNote);
                  setBackupNote('');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Crear respaldo verificado
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar archivo JSON
              </button>
              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                Importar JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') onImportJson(reader.result);
                    };
                    reader.readAsText(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">Historial de respaldos</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {backupHistory.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Aún no hay copias de seguridad guardadas. Pulsa &ldquo;Crear respaldo verificado&rdquo; para guardar la primera.
                </p>
              ) : (
                backupHistory.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {b.note} ·{' '}
                        <span className={b.status === 'Verificado' ? 'text-emerald-700' : 'text-red-600'}>{b.status}</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {formatDateTime(b.createdAt)} · {b.kind} · {b.recordCount} registros · {formatBytes(b.sizeBytes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {permissions.manageUsers && b.payloadJson && (
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreTarget(b);
                            setConfirmWord('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-medium text-amber-800 hover:bg-amber-100"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Restaurar
                        </button>
                      )}
                      {permissions.manageUsers && (
                        <button
                          type="button"
                          onClick={() => onDeleteBackup(b.id)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Eliminar copia"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(restoreTarget)}
        title="Confirmar restauración de respaldo"
        subtitle="Esta acción reemplazará los datos actuales por los del respaldo seleccionado."
        onClose={() => setRestoreTarget(null)}
        size="sm"
      >
        {restoreTarget && (
          <div className="space-y-3 text-xs">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
              <p><strong>Respaldo:</strong> {restoreTarget.note}</p>
              <p><strong>Fecha:</strong> {formatDateTime(restoreTarget.createdAt)}</p>
              <p><strong>Registros:</strong> {restoreTarget.recordCount} · {formatBytes(restoreTarget.sizeBytes)}</p>
            </div>
            <div>
              <label className="font-semibold text-slate-700">Escribe RESTAURAR para confirmar:</label>
              <input
                value={confirmWord}
                onChange={(e) => setConfirmWord(e.target.value)}
                placeholder="RESTAURAR"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono uppercase"
              />
            </div>
            <button
              type="button"
              disabled={confirmWord.trim().toUpperCase() !== 'RESTAURAR'}
              onClick={() => {
                onRestoreBackup(restoreTarget.id);
                setRestoreTarget(null);
              }}
              className="w-full rounded-lg bg-amber-600 py-2 font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
            >
              Confirmar y restaurar
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
