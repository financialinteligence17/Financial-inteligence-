import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Plus, Trash2 } from 'lucide-react';
import {
  AuditLog,
  Branch,
  BusinessTask,
  Company,
  Employee,
  PermissionSet,
  Sale,
  TaskPriority,
  TaskStatus,
} from '../types/erp';
import { formatCurrency, formatShortDate, toIsoDateInput } from '../utils/format';
import { Modal } from './Modal';

/* ===================== 12. RENDIMIENTO DE EMPLEADOS ===================== */
interface StaffPerformanceViewProps {
  company: Company;
  branches: Branch[];
  employees: Employee[];
  sales: Sale[];
  auditLogs: AuditLog[];
  permissions: PermissionSet;
}

export function StaffPerformanceView({
  company,
  branches,
  employees,
  sales,
  auditLogs,
  permissions,
}: StaffPerformanceViewProps) {
  const [periodDays, setPeriodDays] = useState<'7' | '30' | '90' | 'all'>('30');
  const [branchFilter, setBranchFilter] = useState('all');

  const ranking = useMemo(() => {
    const cutoff = periodDays === 'all' ? 0 : Date.now() - Number(periodDays) * 86400000;
    const validSales = sales.filter(
      (s) =>
        s.status !== 'Cancelada' &&
        (branchFilter === 'all' || s.branchId === branchFilter) &&
        new Date(s.createdAt).getTime() >= cutoff
    );

    const map = new Map<string, { name: string; ops: number; total: number; units: number; activities: number }>();
    validSales.forEach((s) => {
      const cur = map.get(s.sellerName) || { name: s.sellerName, ops: 0, total: 0, units: 0, activities: 0 };
      const u = s.items.reduce((a, it) => a + it.quantity, 0);
      map.set(s.sellerName, { ...cur, ops: cur.ops + 1, total: cur.total + s.total, units: cur.units + u });
    });

    employees.forEach((e) => {
      if (!map.has(e.name)) {
        map.set(e.name, { name: e.name, ops: 0, total: 0, units: 0, activities: 0 });
      }
    });

    auditLogs
      .filter((a) => new Date(a.createdAt).getTime() >= cutoff)
      .forEach((a) => {
        const cur = map.get(a.userName);
        if (cur) cur.activities += 1;
      });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [sales, employees, auditLogs, periodDays, branchFilter]);

  if (!permissions.viewSales && !permissions.manageEmployees) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Tu rol actual no tiene permisos para ver métricas de rendimiento del personal.
      </div>
    );
  }

  const maxTotal = Math.max(1, ...ranking.map((r) => r.total));
  const totalTeamSales = ranking.reduce((s, r) => s + r.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Rendimiento comercial del equipo</p>
          <p className="text-xs text-slate-500">
            Total vendido en el período: <strong>{formatCurrency(totalTeamSales, company.currency)}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <select value={periodDays} onChange={(e) => setPeriodDays(e.target.value as typeof periodDays)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
            <option value="all">Todo el historial</option>
          </select>
          <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <option value="all">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Ranking / Colaborador</th>
                <th className="px-4 py-3 text-right font-medium">Operaciones</th>
                <th className="px-4 py-3 text-right font-medium">Unidades</th>
                <th className="px-4 py-3 text-right font-medium">Ticket prom.</th>
                <th className="px-4 py-3 text-right font-medium">Actividad auditada</th>
                <th className="px-4 py-3 text-right font-medium">Total vendido</th>
                <th className="px-4 py-3 font-medium w-40">Participación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ranking.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Sin ventas ni empleados registrados en este período.
                  </td>
                </tr>
              ) : (
                ranking.map((r, idx) => {
                  const avgTicket = r.ops > 0 ? r.total / r.ops : 0;
                  const share = totalTeamSales > 0 ? (r.total / totalTeamSales) * 100 : 0;
                  return (
                    <tr key={r.name} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          <Award className={`h-3.5 w-3.5 ${idx === 0 && r.total > 0 ? 'text-amber-500' : 'text-slate-300'}`} />
                          #{idx + 1} {r.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{r.ops}</td>
                      <td className="px-4 py-3 text-right font-mono">{r.units}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600">
                        {formatCurrency(avgTicket, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500">{r.activities} acc.</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency(r.total, company.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full bg-[#1D4ED8]"
                              style={{ width: `${(r.total / maxTotal) * 100}%` }}
                            />
                          </div>
                          <span className="w-9 text-right font-mono text-[10px] text-slate-500">{share.toFixed(0)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ===================== 13. TAREAS Y ACTIVIDADES ===================== */
interface TasksViewProps {
  branches: Branch[];
  employees: Employee[];
  tasks: BusinessTask[];
  onSaveTask: (payload: Omit<BusinessTask, 'id' | 'companyId' | 'createdAt' | 'createdBy'> & { id?: string }) => void;
  onUpdateStatus: (taskId: string, status: TaskStatus) => void;
  onDeleteTask: (taskId: string) => void;
}

export function TasksView({
  branches,
  employees,
  tasks,
  onSaveTask,
  onUpdateStatus,
  onDeleteTask,
}: TasksViewProps) {
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeName: employees[0]?.name || 'Administrador',
    branchId: branches[0]?.id || '',
    dueDate: toIsoDateInput(new Date(Date.now() + 2 * 86400000)),
    priority: 'Media' as TaskPriority,
    attachmentNote: '',
  });

  const todayStr = toIsoDateInput();
  const normalizedTasks = useMemo(
    () =>
      tasks.map((t) => ({
        ...t,
        effectiveStatus:
          t.status !== 'Completada' && t.dueDate && t.dueDate < todayStr ? ('Vencida' as TaskStatus) : t.status,
      })),
    [tasks, todayStr]
  );

  const assignees = Array.from(new Set([...employees.map((e) => e.name), ...tasks.map((t) => t.assigneeName)])).filter(Boolean);

  const filtered = normalizedTasks.filter(
    (t) =>
      (statusFilter === 'all' || t.effectiveStatus === statusFilter) &&
      (assigneeFilter === 'all' || t.assigneeName === assigneeFilter)
  );

  const counts = {
    pending: normalizedTasks.filter((t) => t.effectiveStatus === 'Pendiente').length,
    progress: normalizedTasks.filter((t) => t.effectiveStatus === 'En proceso').length,
    overdue: normalizedTasks.filter((t) => t.effectiveStatus === 'Vencida').length,
    done: normalizedTasks.filter((t) => t.effectiveStatus === 'Completada').length,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Pendientes</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900">{counts.pending}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">En proceso</p>
          <p className="mt-1 font-mono text-xl font-semibold text-blue-700">{counts.progress}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Vencidas</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700">{counts.overdue}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Completadas</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">{counts.done}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <option value="all">Todos los estados</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En proceso">En proceso</option>
            <option value="Vencida">Vencida</option>
            <option value="Completada">Completada</option>
          </select>
          <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <option value="all">Todos los responsables</option>
            {assignees.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva tarea
        </button>
      </div>

      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No hay tareas para este filtro. Crea actividades para tu equipo o deja que las automatizaciones las generen.
          </div>
        ) : (
          filtered.map((t) => (
            <div key={t.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{t.title}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                      t.priority === 'Alta'
                        ? 'bg-red-50 text-red-700'
                        : t.priority === 'Media'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.priority}
                  </span>
                  {t.source === 'automatizacion' && (
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Auto</span>
                  )}
                </div>
                {t.description && <p className="text-slate-600">{t.description}</p>}
                {t.attachmentNote && <p className="text-[11px] text-slate-400">Adjunto/ref: {t.attachmentNote}</p>}
                <p className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span>Responsable: <strong>{t.assigneeName}</strong></span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Límite: {t.dueDate}
                  </span>
                  {t.completedAt && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Hecha: {formatShortDate(t.completedAt)}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={t.effectiveStatus === 'Vencida' ? 'Pendiente' : t.status}
                  onChange={(e) => onUpdateStatus(t.id, e.target.value as TaskStatus)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
                    t.effectiveStatus === 'Completada'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : t.effectiveStatus === 'Vencida'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <option value="Pendiente">Pendiente</option>
                  <option value="En proceso">En proceso</option>
                  <option value="Completada">Completada</option>
                </select>
                <button
                  type="button"
                  onClick={() => onDeleteTask(t.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="Eliminar tarea"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={open} title="Crear tarea empresarial" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            onSaveTask({
              ...form,
              status: 'Pendiente',
            });
            setOpen(false);
            setForm((prev) => ({ ...prev, title: '', description: '', attachmentNote: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Título de la tarea" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <textarea rows={2} placeholder="Descripción" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Responsable" value={form.assigneeName} onChange={(e) => setForm({ ...form, assigneeName: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="Baja">Prioridad Baja</option>
              <option value="Media">Prioridad Media</option>
              <option value="Alta">Prioridad Alta</option>
            </select>
          </div>
          <input placeholder="Referencia o enlace adjunto (opcional)" value={form.attachmentNote} onChange={(e) => setForm({ ...form, attachmentNote: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar tarea</button>
        </form>
      </Modal>
    </div>
  );
}
