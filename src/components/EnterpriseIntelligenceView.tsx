import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  AutomationEvent,
  AutomationRule,
  AutomationRuleType,
  BudgetPlan,
  Company,
  FinancialTransaction,
  Product,
  Sale,
} from '../types/erp';
import { formatCurrency, formatDateTime, formatShortDate } from '../utils/format';
import { Modal } from './Modal';

/* ===================== 7. AUTOMATIZACIONES EMPRESARIALES ===================== */
interface AutomationsViewProps {
  company: Company;
  rules: AutomationRule[];
  events: AutomationEvent[];
  onSaveRule: (payload: Omit<AutomationRule, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onRunChecks: () => void;
}

const RULE_LABELS: Record<AutomationRuleType, { label: string; unit: string; defaultThreshold: number }> = {
  low_stock: { label: 'Alerta de inventario bajo', unit: 'unidades mínimas', defaultThreshold: 5 },
  due_soon_arap: { label: 'Cuenta próxima a vencer o vencida', unit: 'días antes', defaultThreshold: 7 },
  expense_limit: { label: 'Gasto mensual supera límite', unit: 'valor', defaultThreshold: 2000000 },
  sales_drop: { label: 'Disminución de ventas semanales', unit: '% de caída', defaultThreshold: 20 },
  purchase_registered: { label: 'Notificar compras recientes', unit: 'días', defaultThreshold: 7 },
};

export function AutomationsView({
  company,
  rules,
  events,
  onSaveRule,
  onToggleRule,
  onDeleteRule,
  onRunChecks,
}: AutomationsViewProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<AutomationRuleType>('low_stock');
  const [threshold, setThreshold] = useState('5');
  const [createTask, setCreateTask] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveRule({
      name: name.trim(),
      type,
      threshold: Math.max(0, Number(threshold) || 0),
      active: true,
      createTask,
    });
    setOpen(false);
    setName('');
    setThreshold('5');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Centro de automatizaciones empresariales</p>
          <p className="text-xs text-slate-500">
            Evalúa reglas reales sobre inventario, cartera, gastos, compras y ventas. Las ejecuciones corren al abrir o pulsar Verificar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onRunChecks}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Play className="h-3.5 w-3.5 text-emerald-700" />
            Ejecutar verificación ahora
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva regla
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">
            Reglas configuradas ({rules.length})
          </div>
          <div className="divide-y divide-slate-100">
            {rules.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                Aún no tienes reglas. Crea una alerta de stock bajo, vencimiento o límite de gastos.
              </p>
            ) : (
              rules.map((r) => {
                const meta = RULE_LABELS[r.type];
                return (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Zap className={`h-3.5 w-3.5 ${r.active ? 'text-amber-500' : 'text-slate-300'}`} />
                        {r.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {meta.label} · Umbral:{' '}
                        <span className="font-mono font-medium">
                          {r.type === 'expense_limit' ? formatCurrency(r.threshold, company.currency) : `${r.threshold} ${meta.unit}`}
                        </span>
                        {r.createTask ? ' · Genera tarea' : ''}
                      </p>
                      {r.lastTriggeredAt && (
                        <p className="mt-0.5 text-[10px] text-slate-400">Última alerta: {formatDateTime(r.lastTriggeredAt)}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleRule(r.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          r.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {r.active ? 'Activa' : 'Pausada'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(r.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Eliminar regla"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">
            Historial de alertas generadas ({events.length})
          </div>
          <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto">
            {events.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                Sin alertas registradas todavía. Pulsa «Ejecutar verificación ahora».
              </p>
            ) : (
              events.map((ev) => (
                <div key={ev.id} className="px-4 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        ev.severity === 'critical'
                          ? 'text-red-700'
                          : ev.severity === 'warning'
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {ev.severity === 'info' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {ev.ruleName}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{formatDateTime(ev.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-slate-600">{ev.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Modal open={open} title="Nueva regla de automatización" onClose={() => setOpen(false)} size="sm">
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="font-medium text-slate-700">Nombre de la regla</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Alerta stock crítico"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <div>
            <label className="font-medium text-slate-700">Tipo de disparador</label>
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as AutomationRuleType;
                setType(next);
                setThreshold(String(RULE_LABELS[next].defaultThreshold));
              }}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {(Object.keys(RULE_LABELS) as AutomationRuleType[]).map((k) => (
                <option key={k} value={k}>
                  {RULE_LABELS[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-medium text-slate-700">Umbral ({RULE_LABELS[type].unit})</label>
            <input
              type="number"
              min={0}
              required
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
            />
          </div>
          <label className="flex items-center gap-2 text-slate-700">
            <input type="checkbox" checked={createTask} onChange={(e) => setCreateTask(e.target.checked)} />
            Crear tarea automática en el módulo de Tareas al activarse
          </label>
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">
            Guardar regla
          </button>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== 9. RENTABILIDAD POR PRODUCTO ===================== */
interface ProfitabilityViewProps {
  company: Company;
  products: Product[];
  sales: Sale[];
  onSaveProduct: (payload: Omit<Product, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
}

export function ProfitabilityView({ company, products, sales, onSaveProduct }: ProfitabilityViewProps) {
  const [sortBy, setSortBy] = useState<'totalProfit' | 'marginPct' | 'unitsSold' | 'lowMargin'>('totalProfit');
  const [editingExtra, setEditingExtra] = useState<Product | null>(null);
  const [extraCostInput, setExtraCostInput] = useState('0');

  const rows = useMemo(() => {
    const soldMap = new Map<string, { qty: number; revenue: number }>();
    sales
      .filter((s) => s.status !== 'Cancelada')
      .forEach((s) => {
        s.items.forEach((it) => {
          const prev = soldMap.get(it.productId) || { qty: 0, revenue: 0 };
          soldMap.set(it.productId, { qty: prev.qty + it.quantity, revenue: prev.revenue + it.total });
        });
      });

    const computed = products.map((p) => {
      const extra = p.extraUnitCost || 0;
      const totalUnitCost = p.purchasePrice + extra;
      const unitProfit = p.salePrice - totalUnitCost;
      const marginPct = p.salePrice > 0 ? (unitProfit / p.salePrice) * 100 : 0;
      const sold = soldMap.get(p.id) || { qty: 0, revenue: 0 };
      const cumulativeProfit = sold.revenue - sold.qty * totalUnitCost;
      return {
        product: p,
        extra,
        totalUnitCost,
        unitProfit,
        marginPct,
        unitsSold: sold.qty,
        revenue: sold.revenue,
        cumulativeProfit,
      };
    });

    if (sortBy === 'marginPct') return computed.sort((a, b) => b.marginPct - a.marginPct);
    if (sortBy === 'unitsSold') return computed.sort((a, b) => b.unitsSold - a.unitsSold);
    if (sortBy === 'lowMargin') return computed.sort((a, b) => a.marginPct - b.marginPct);
    return computed.sort((a, b) => b.cumulativeProfit - a.cumulativeProfit);
  }, [products, sales, sortBy]);

  const avgMargin = rows.length > 0 ? rows.reduce((s, r) => s + r.marginPct, 0) / rows.length : 0;
  const totalProfit = rows.reduce((s, r) => s + r.cumulativeProfit, 0);
  const lowMarginCount = rows.filter((r) => r.marginPct < 20).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Margen neto promedio</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#1D4ED8]">{avgMargin.toFixed(1)}%</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ganancia acumulada neta (ventas reales)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
            {formatCurrency(totalProfit, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Productos con margen &lt; 20%</p>
          <p className="mt-1 font-mono text-xl font-semibold text-amber-700">{lowMarginCount}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-xs text-slate-600">
          Calculado sin doble conteo: <strong>Precio venta − (Costo compra + Costo adicional unitario)</strong>.
        </p>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="totalProfit">Mayor ganancia acumulada</option>
          <option value="marginPct">Mayor margen %</option>
          <option value="unitsSold">Más unidades vendidas</option>
          <option value="lowMargin">Menor rentabilidad (alerta)</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 text-right font-medium">Venta</th>
                <th className="px-4 py-3 text-right font-medium">Costo compra</th>
                <th className="px-4 py-3 text-right font-medium">Costo adic.</th>
                <th className="px-4 py-3 text-right font-medium">Ganancia / ud</th>
                <th className="px-4 py-3 text-right font-medium">Margen</th>
                <th className="px-4 py-3 text-right font-medium">Uds. vend.</th>
                <th className="px-4 py-3 text-right font-medium">Ganancia acum.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Registra productos para analizar su rentabilidad.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.product.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.product.name}
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">{r.product.sku}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatCurrency(r.product.salePrice, company.currency)}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600">{formatCurrency(r.product.purchasePrice, company.currency)}</td>
                    <td className="px-4 py-3 text-right font-mono">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingExtra(r.product);
                          setExtraCostInput(String(r.extra));
                        }}
                        className="text-blue-700 underline-offset-2 hover:underline"
                        title="Configurar costo adicional (empaque, comisión, flete)"
                      >
                        {formatCurrency(r.extra, company.currency)}
                      </button>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-semibold ${r.unitProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatCurrency(r.unitProfit, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                          r.marginPct >= 30
                            ? 'bg-emerald-50 text-emerald-700'
                            : r.marginPct >= 15
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {r.marginPct >= 20 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {r.marginPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{r.unitsSold}</td>
                    <td className={`px-4 py-3 text-right font-mono font-semibold ${r.cumulativeProfit >= 0 ? 'text-slate-900' : 'text-red-700'}`}>
                      {formatCurrency(r.cumulativeProfit, company.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editingExtra)}
        title={`Costo adicional: ${editingExtra?.name || ''}`}
        subtitle="Ej. empaque, comisión de venta, transporte o etiqueta por unidad."
        onClose={() => setEditingExtra(null)}
        size="sm"
      >
        {editingExtra && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveProduct({
                ...editingExtra,
                extraUnitCost: Math.max(0, Number(extraCostInput) || 0),
              });
              setEditingExtra(null);
            }}
            className="space-y-3 text-xs"
          >
            <input
              type="number"
              min={0}
              value={extraCostInput}
              onChange={(e) => setExtraCostInput(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
            />
            <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">
              Guardar costo adicional
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ===================== 10. PRESUPUESTOS INTELIGENTES ===================== */
interface BudgetsViewProps {
  company: Company;
  budgets: BudgetPlan[];
  transactions: FinancialTransaction[];
  sales: Sale[];
  onSaveBudget: (payload: Omit<BudgetPlan, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onDeleteBudget: (id: string) => void;
}

export function BudgetsView({
  company,
  budgets,
  transactions,
  sales,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsViewProps) {
  const currentPeriod = new Date().toISOString().slice(0, 7);
  const [period, setPeriod] = useState(currentPeriod);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    period: currentPeriod,
    category: 'General',
    kind: 'GASTO_LIMITE' as BudgetPlan['kind'],
    limitAmount: '',
    notes: '',
  });

  const periodBudgets = budgets.filter((b) => b.period === period);
  const availablePeriods = Array.from(new Set([currentPeriod, ...budgets.map((b) => b.period)])).sort().reverse();

  const getActualForBudget = (b: BudgetPlan) => {
    const txs = transactions.filter((t) => t.date.startsWith(b.period));
    if (b.kind === 'INGRESO_META') {
      const catMatches = b.category.toLowerCase() === 'general';
      if (catMatches) {
        return sales
          .filter((s) => s.status !== 'Cancelada' && s.createdAt.startsWith(b.period))
          .reduce((sum, s) => sum + s.total, 0);
      }
      return txs
        .filter((t) => t.kind === 'INGRESO' && t.category.toLowerCase().includes(b.category.toLowerCase()))
        .reduce((sum, t) => sum + t.amount, 0);
    }
    const targetKind = b.kind === 'COSTO_LIMITE' ? 'COSTO' : 'GASTO';
    const catMatches = b.category.toLowerCase() === 'general';
    return txs
      .filter(
        (t) =>
          t.kind === targetKind &&
          (catMatches || t.category.toLowerCase().includes(b.category.toLowerCase()))
      )
      .reduce((sum, t) => sum + t.amount, 0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-slate-600">Período:</span>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono font-medium"
          >
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm((prev) => ({ ...prev, period }));
            setOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo presupuesto
        </button>
      </div>

      {periodBudgets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No hay presupuestos configurados para {period}. Define metas de ingresos o límites de gastos y costos.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {periodBudgets.map((b) => {
            const actual = getActualForBudget(b);
            const pct = b.limitAmount > 0 ? Math.min(100, (actual / b.limitAmount) * 100) : 0;
            const deviation = b.kind === 'INGRESO_META' ? actual - b.limitAmount : b.limitAmount - actual;
            const isOverLimit = b.kind !== 'INGRESO_META' && actual > b.limitAmount;
            const isNearLimit = b.kind !== 'INGRESO_META' && actual >= b.limitAmount * 0.8 && !isOverLimit;
            const isGoalMet = b.kind === 'INGRESO_META' && actual >= b.limitAmount;

            return (
              <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {b.kind === 'INGRESO_META'
                        ? 'Meta de ingresos'
                        : b.kind === 'COSTO_LIMITE'
                        ? 'Límite de costos'
                        : 'Límite de gastos'}
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900">{b.category}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBudget(b.id)}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Eliminar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all ${
                      isOverLimit
                        ? 'bg-red-600'
                        : isNearLimit
                        ? 'bg-amber-500'
                        : isGoalMet
                        ? 'bg-emerald-600'
                        : 'bg-[#1D4ED8]'
                    }`}
                    style={{ width: `${Math.max(2, pct)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-700">
                    Real: <strong>{formatCurrency(actual, company.currency)}</strong>
                  </span>
                  <span className="text-slate-500">
                    Presup: {formatCurrency(b.limitAmount, company.currency)} ({pct.toFixed(0)}%)
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                  <span
                    className={`font-semibold ${
                      isOverLimit ? 'text-red-700' : isNearLimit ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {isOverLimit
                      ? 'Excedido'
                      : isNearLimit
                      ? 'Cerca del límite (>80%)'
                      : isGoalMet
                      ? 'Meta alcanzada'
                      : 'En rango'}
                  </span>
                  <span className="font-mono text-slate-500">
                    Desviación: {deviation >= 0 ? '+' : ''}
                    {formatCurrency(deviation, company.currency)}
                  </span>
                </div>
                {b.notes && <p className="text-[11px] text-slate-500">{b.notes} · {formatShortDate(b.createdAt)}</p>}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} title="Nuevo presupuesto mensual" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveBudget({
              period: form.period,
              category: form.category.trim() || 'General',
              kind: form.kind,
              limitAmount: Math.max(0, Number(form.limitAmount) || 0),
              notes: form.notes.trim(),
            });
            setOpen(false);
            setForm((prev) => ({ ...prev, limitAmount: '', notes: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <input type="month" required value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as BudgetPlan['kind'] })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
            <option value="GASTO_LIMITE">Límite de gastos</option>
            <option value="COSTO_LIMITE">Límite de costos</option>
            <option value="INGRESO_META">Meta de ingresos</option>
          </select>
          <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Categoría (ej. General, Arriendo, Marketing)" className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input type="number" min={1} required value={form.limitAmount} onChange={(e) => setForm({ ...form, limitAmount: e.target.value })} placeholder={`Monto (${company.currency})`} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notas opcionales" className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar presupuesto</button>
        </form>
      </Modal>
    </div>
  );
}
