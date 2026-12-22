import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import {
  Branch,
  BusinessGoal,
  CalendarEvent,
  Company,
  Employee,
  FinancialTransaction,
  GoalMetric,
  ReceivablePayable,
  Sale,
} from '../types/erp';
import { formatCurrency, toIsoDateInput } from '../utils/format';
import { Modal } from './Modal';

/* ===================== 18. CALENDARIO FINANCIERO ===================== */
interface FinancialCalendarViewProps {
  company: Company;
  branches: Branch[];
  receivablesPayables: ReceivablePayable[];
  events: CalendarEvent[];
  onSaveEvent: (payload: Omit<CalendarEvent, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onToggleEvent: (id: string) => void;
  onDeleteEvent: (id: string) => void;
}

export function FinancialCalendarView({
  company,
  branches,
  receivablesPayables,
  events,
  onSaveEvent,
  onToggleEvent,
  onDeleteEvent,
}: FinancialCalendarViewProps) {
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [kindFilter, setKindFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    kind: 'PAGO' as CalendarEvent['kind'],
    category: 'General',
    amount: '',
    date: toIsoDateInput(),
    branchId: branches[0]?.id || '',
    notes: '',
  });

  const todayStr = toIsoDateInput();

  const mergedItems = useMemo(() => {
    const arApItems = receivablesPayables
      .filter((r) => r.status !== 'Pagada' && r.status !== 'Cancelada')
      .map((r) => ({
        id: `rp_${r.id}`,
        isCustom: false,
        title: `${r.kind === 'CXC' ? 'Cobro' : 'Pago'}: ${r.thirdPartyName} — ${r.concept}`,
        kind: r.kind === 'CXC' ? 'COBRO' : 'PAGO',
        amount: Math.max(0, r.totalAmount - r.paidAmount),
        date: r.dueDate,
        completed: false,
        overdue: r.dueDate < todayStr,
      }));

    const customItems = events.map((e) => ({
      id: e.id,
      isCustom: true,
      title: e.title,
      kind: e.kind,
      amount: e.amount,
      date: e.date,
      completed: e.completed,
      overdue: !e.completed && e.date < todayStr,
    }));

    const maxDays = viewMode === 'daily' ? 1 : viewMode === 'weekly' ? 7 : 31;
    const cutoffMax = new Date(Date.now() + maxDays * 86400000).toISOString().slice(0, 10);

    return [...arApItems, ...customItems]
      .filter((it) => kindFilter === 'all' || it.kind === kindFilter)
      .filter((it) => it.date <= cutoffMax || it.overdue)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [receivablesPayables, events, viewMode, kindFilter, todayStr]);

  const totalPendingIn = mergedItems
    .filter((i) => !i.completed && i.kind === 'COBRO')
    .reduce((s, i) => s + i.amount, 0);
  const totalPendingOut = mergedItems
    .filter((i) => !i.completed && i.kind !== 'COBRO' && i.kind !== 'RECORDATORIO')
    .reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Cobros previstos</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
            {formatCurrency(totalPendingIn, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Pagos y gastos programados</p>
          <p className="mt-1 font-mono text-xl font-semibold text-red-700">
            {formatCurrency(totalPendingOut, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Vencidos sin completar</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-700">
            {mergedItems.filter((i) => i.overdue).length}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(['daily', 'weekly', 'monthly'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded-md px-2.5 py-1 font-medium ${
                  viewMode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                {m === 'daily' ? 'Diaria' : m === 'weekly' ? 'Semanal' : 'Mensual'}
              </button>
            ))}
          </div>
          <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <option value="all">Todos los eventos</option>
            <option value="COBRO">Cobros</option>
            <option value="PAGO">Pagos</option>
            <option value="GASTO_PROGRAMADO">Gastos programados</option>
            <option value="COMPRA_PREVISTA">Compras previstas</option>
            <option value="RECORDATORIO">Recordatorios</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Agendar evento
        </button>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {mergedItems.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">
            No hay vencimientos ni eventos programados en este rango.
          </p>
        ) : (
          mergedItems.map((it) => (
            <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
              <div className="flex items-start gap-3">
                <CalendarDays className={`mt-0.5 h-4 w-4 ${it.overdue ? 'text-red-600' : it.completed ? 'text-emerald-600' : 'text-blue-600'}`} />
                <div>
                  <p className={`font-semibold ${it.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                    {it.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Fecha: <span className="font-mono">{it.date}</span> · {it.kind}
                    {it.overdue && <span className="ml-1.5 font-semibold text-red-600">Vencido</span>}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-mono font-semibold ${it.kind === 'COBRO' ? 'text-emerald-700' : 'text-slate-900'}`}>
                  {it.amount > 0 ? formatCurrency(it.amount, company.currency) : '—'}
                </span>
                {it.isCustom && (
                  <>
                    <button
                      type="button"
                      onClick={() => onToggleEvent(it.id)}
                      className={`rounded p-1 ${it.completed ? 'text-emerald-600' : 'text-slate-400 hover:text-emerald-600'}`}
                      title="Marcar completado"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(it.id)}
                      className="rounded p-1 text-slate-400 hover:text-red-600"
                      title="Eliminar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={open} title="Agendar evento financiero" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            onSaveEvent({
              title: form.title.trim(),
              kind: form.kind,
              category: form.category,
              amount: Math.max(0, Number(form.amount) || 0),
              date: form.date,
              branchId: form.branchId,
              notes: form.notes,
              completed: false,
            });
            setOpen(false);
            setForm((prev) => ({ ...prev, title: '', amount: '', notes: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Título (ej. Pago de arriendo)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CalendarEvent['kind'] })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="PAGO">Pago</option>
              <option value="COBRO">Cobro</option>
              <option value="GASTO_PROGRAMADO">Gasto programado</option>
              <option value="COMPRA_PREVISTA">Compra prevista</option>
              <option value="RECORDATORIO">Recordatorio</option>
            </select>
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <input type="number" min={0} placeholder={`Monto (${company.currency})`} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar evento</button>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== 19. OBJETIVOS Y METAS EMPRESARIALES ===================== */
interface BusinessGoalsViewProps {
  company: Company;
  branches: Branch[];
  employees: Employee[];
  sales: Sale[];
  transactions: FinancialTransaction[];
  goals: BusinessGoal[];
  onSaveGoal: (payload: Omit<BusinessGoal, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onDeleteGoal: (id: string) => void;
}

export function BusinessGoalsView({
  company,
  branches,
  employees,
  sales,
  transactions,
  goals,
  onSaveGoal,
  onDeleteGoal,
}: BusinessGoalsViewProps) {
  const [open, setOpen] = useState(false);
  const firstDay = `${new Date().toISOString().slice(0, 7)}-01`;
  const [form, setForm] = useState({
    name: '',
    metric: 'ventas' as GoalMetric,
    scope: 'empresa' as BusinessGoal['scope'],
    branchId: branches[0]?.id || '',
    employeeName: employees[0]?.name || '',
    periodStart: firstDay,
    periodEnd: toIsoDateInput(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)),
    targetAmount: '',
    notes: '',
  });

  const computeActual = (g: BusinessGoal) => {
    const inPeriod = (iso: string) => {
      const d = iso.slice(0, 10);
      return d >= g.periodStart && d <= g.periodEnd;
    };
    const filteredSales = sales.filter(
      (s) =>
        s.status !== 'Cancelada' &&
        inPeriod(s.createdAt) &&
        (g.scope !== 'sucursal' || s.branchId === g.branchId) &&
        (g.scope !== 'empleado' || s.sellerName === g.employeeName)
    );
    if (g.metric === 'ventas' || g.metric === 'crecimiento') {
      return filteredSales.reduce((s, r) => s + r.total, 0);
    }
    const filteredTx = transactions.filter(
      (t) => inPeriod(t.date) && (g.scope !== 'sucursal' || t.branchId === g.branchId)
    );
    const inc = filteredTx.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    if (g.metric === 'ingresos') return inc;
    const out = filteredTx.filter((t) => t.kind !== 'INGRESO').reduce((s, t) => s + t.amount, 0);
    return inc - out;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Objetivos y metas empresariales</p>
          <p className="text-xs text-slate-500">Seguimiento en tiempo real por empresa, sucursal o colaborador con datos reales.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva meta
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          Define tu primera meta mensual de ventas, ingresos o utilidad para medir el progreso automático.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const actual = computeActual(g);
            const pct = g.targetAmount > 0 ? Math.min(100, (actual / g.targetAmount) * 100) : 0;
            const remaining = Math.max(0, g.targetAmount - actual);
            const totalDays = Math.max(1, (new Date(g.periodEnd).getTime() - new Date(g.periodStart).getTime()) / 86400000);
            const elapsedPct = Math.min(100, Math.max(0, ((Date.now() - new Date(g.periodStart).getTime()) / 86400000 / totalDays) * 100));
            const atRisk = pct < elapsedPct - 20 && pct < 100;

            return (
              <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <Target className="h-4 w-4 text-[#1D4ED8]" />
                      {g.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {g.scope === 'sucursal'
                        ? branches.find((b) => b.id === g.branchId)?.name || 'Sucursal'
                        : g.scope === 'empleado'
                        ? g.employeeName || 'Empleado'
                        : 'Toda la empresa'}{' '}
                      · {g.periodStart} → {g.periodEnd}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Eliminar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full ${pct >= 100 ? 'bg-emerald-600' : atRisk ? 'bg-amber-500' : 'bg-[#1D4ED8]'}`}
                    style={{ width: `${Math.max(2, pct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(actual, company.currency)} ({pct.toFixed(0)}%)
                  </span>
                  <span className="text-slate-500">Meta: {formatCurrency(g.targetAmount, company.currency)}</span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                  <span className={`font-semibold ${pct >= 100 ? 'text-emerald-700' : atRisk ? 'text-amber-700' : 'text-blue-700'}`}>
                    {pct >= 100 ? 'Meta cumplida' : atRisk ? 'En riesgo — reforzar ventas' : 'En progreso'}
                  </span>
                  <span className="font-mono text-slate-500">
                    Falta: {formatCurrency(remaining, company.currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} title="Nueva meta empresarial" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            onSaveGoal({
              name: form.name.trim(),
              metric: form.metric,
              scope: form.scope,
              branchId: form.scope === 'sucursal' ? form.branchId : undefined,
              employeeName: form.scope === 'empleado' ? form.employeeName : undefined,
              periodStart: form.periodStart,
              periodEnd: form.periodEnd,
              targetAmount: Math.max(1, Number(form.targetAmount) || 0),
              notes: form.notes,
            });
            setOpen(false);
            setForm((prev) => ({ ...prev, name: '', targetAmount: '', notes: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre de la meta (ej. Meta ventas Diciembre)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <select value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value as GoalMetric })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="ventas">Ventas</option>
              <option value="ingresos">Ingresos</option>
              <option value="utilidad">Utilidad</option>
              <option value="crecimiento">Crecimiento</option>
            </select>
            <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as BusinessGoal['scope'] })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="empresa">Empresa</option>
              <option value="sucursal">Sucursal</option>
              <option value="empleado">Empleado</option>
            </select>
          </div>
          {form.scope === 'sucursal' && (
            <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
          {form.scope === 'empleado' && (
            <input placeholder="Nombre del empleado / vendedor" value={form.employeeName} onChange={(e) => setForm({ ...form, employeeName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          )}
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={form.periodStart} onChange={(e) => setForm({ ...form, periodStart: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input type="date" value={form.periodEnd} onChange={(e) => setForm({ ...form, periodEnd: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <input type="number" min={1} required placeholder={`Valor objetivo (${company.currency})`} value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar meta</button>
        </form>
      </Modal>
    </div>
  );
}
