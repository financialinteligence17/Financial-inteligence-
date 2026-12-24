import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Clock,
} from 'lucide-react';
import {
  Branch,
  Company,
  FinancialTransaction,
  ModuleId,
  PeriodPreset,
  PermissionSet,
  Product,
  ReceivablePayable,
  Sale,
} from '../types/erp';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getPeriodBounds,
  getProductStock,
  isWithinRange,
  toIsoDateInput,
} from '../utils/format';

interface DashboardViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  permissions: PermissionSet;
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  receivablesPayables: ReceivablePayable[];
  pendingSalesCount: number;
  onNavigate: (module: ModuleId) => void;
}

const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'today', label: 'Hoy' },
  { value: 'yesterday', label: 'Ayer' },
  { value: 'this_week', label: 'Esta semana' },
  { value: 'this_month', label: 'Este mes' },
  { value: 'last_month', label: 'Mes anterior' },
  { value: 'last_30_days', label: 'Últimos 30 días' },
  { value: 'last_90_days', label: 'Últimos 90 días' },
  { value: 'this_year', label: 'Año actual' },
  { value: 'custom', label: 'Personalizado' },
];

export function DashboardView({
  company,
  branches,
  activeBranchId,
  permissions,
  sales,
  transactions,
  products,
  receivablesPayables,
  pendingSalesCount,
  onNavigate,
}: DashboardViewProps) {
  const [preset, setPreset] = useState<PeriodPreset>('this_month');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return toIsoDateInput(d);
  });
  const [customEnd, setCustomEnd] = useState(() => toIsoDateInput());

  const bounds = useMemo(() => getPeriodBounds(preset, customStart, customEnd), [preset, customStart, customEnd]);
  const todayBounds = useMemo(() => getPeriodBounds('today'), []);
  const monthBounds = useMemo(() => getPeriodBounds('this_month'), []);

  const metrics = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'Cancelada');
    const salesToday = validSales.filter((s) => isWithinRange(s.createdAt, todayBounds.start, todayBounds.end));
    const salesMonth = validSales.filter((s) => isWithinRange(s.createdAt, monthBounds.start, monthBounds.end));
    const salesPeriod = validSales.filter((s) => isWithinRange(s.createdAt, bounds.start, bounds.end));

    const txPeriod = transactions.filter((t) => isWithinRange(t.createdAt, bounds.start, bounds.end));

    const totalToday = salesToday.reduce((s, r) => s + r.total, 0);
    const totalMonth = salesMonth.reduce((s, r) => s + r.total, 0);

    // Money actually received = confirmed payments in period
    const moneyReceived = validSales.reduce((sum, sale) => {
      const confirmedInRange = sale.payments
        .filter((p) => p.confirmed && isWithinRange(p.paidAt, bounds.start, bounds.end))
        .reduce((acc, p) => acc + p.amount, 0);
      return sum + confirmedInRange;
    }, 0);

    const income = txPeriod.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const expenses = txPeriod.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const costs = txPeriod.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
    const estimatedProfit = income - costs - expenses;

    const cxc = receivablesPayables
      .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);

    const cxp = receivablesPayables
      .filter((r) => r.kind === 'CXP' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);

    const productsSold = salesPeriod.reduce(
      (sum, sale) => sum + sale.items.reduce((a, it) => a + it.quantity, 0),
      0
    );

    const lowStockProducts = products.filter((p) => {
      const qty = getProductStock(p, activeBranchId);
      return qty <= p.minStock;
    });

    const inventoryValue = products.reduce(
      (sum, p) => sum + getProductStock(p, activeBranchId) * p.purchasePrice,
      0
    );

    // Top products in period
    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();
    salesPeriod.forEach((sale) => {
      sale.items.forEach((it) => {
        const cur = productMap.get(it.productId) || { name: it.productName, qty: 0, revenue: 0 };
        productMap.set(it.productId, {
          name: it.productName,
          qty: cur.qty + it.quantity,
          revenue: cur.revenue + it.total,
        });
      });
    });
    const topProducts = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Payment methods breakdown (confirmed payments in period)
    const payMap = new Map<string, number>();
    validSales.forEach((sale) => {
      sale.payments.forEach((p) => {
        if (p.confirmed && isWithinRange(p.paidAt, bounds.start, bounds.end)) {
          payMap.set(p.method, (payMap.get(p.method) || 0) + p.amount);
        }
      });
    });
    const paymentMethods = Array.from(payMap.entries())
      .map(([method, amount]) => ({ method, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Branch performance in period
    const branchPerf = branches.map((b) => {
      const bSales = salesPeriod.filter((s) => s.branchId === b.id);
      return {
        id: b.id,
        name: b.name,
        total: bSales.reduce((s, r) => s + r.total, 0),
        count: bSales.length,
      };
    });

    // Build timeline buckets for Income vs Expenses chart (last 7 points inside range or 7 recent days)
    const bucketCount = 7;
    const spanMs = Math.max(24 * 60 * 60 * 1000, bounds.end.getTime() - bounds.start.getTime());
    const stepMs = spanMs / bucketCount;
    const series = Array.from({ length: bucketCount }, (_, i) => {
      const bStart = new Date(bounds.start.getTime() + stepMs * i);
      const bEnd = new Date(bounds.start.getTime() + stepMs * (i + 1) - 1);
      const bIncome = txPeriod
        .filter((t) => t.kind === 'INGRESO' && isWithinRange(t.createdAt, bStart, bEnd))
        .reduce((s, t) => s + t.amount, 0);
      const bOut = txPeriod
        .filter((t) => (t.kind === 'GASTO' || t.kind === 'COSTO') && isWithinRange(t.createdAt, bStart, bEnd))
        .reduce((s, t) => s + t.amount, 0);
      const bSales = salesPeriod
        .filter((s) => isWithinRange(s.createdAt, bStart, bEnd))
        .reduce((s, r) => s + r.total, 0);
      const label = new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(bStart);
      return { label, income: bIncome, outflow: bOut, sales: bSales };
    });

    return {
      totalToday,
      totalMonth,
      moneyReceived,
      estimatedProfit,
      income,
      expenses,
      costs,
      cxc,
      cxp,
      productsSold,
      lowStockProducts,
      txCount: txPeriod.length,
      inventoryValue,
      topProducts,
      paymentMethods,
      branchPerf,
      series,
      recentActivity: txPeriod.slice(0, 6),
    };
  }, [sales, transactions, products, receivablesPayables, branches, activeBranchId, bounds, todayBounds, monthBounds]);

  const maxBar = Math.max(1, ...metrics.series.map((s) => Math.max(s.income, s.outflow)));
  const maxPay = Math.max(1, ...metrics.paymentMethods.map((p) => p.amount));
  const maxBranch = Math.max(1, ...metrics.branchPerf.map((b) => b.total));

  const primaryKpis: Array<{
    title: string;
    value: string;
    helper: string;
    target: ModuleId;
    tone?: 'default' | 'positive' | 'negative';
    restricted?: boolean;
  }> = [
    {
      title: 'Ventas de hoy',
      value: formatCurrency(metrics.totalToday, company.currency),
      helper: 'Confirmadas hoy',
      target: 'sales',
    },
    {
      title: 'Ventas del mes',
      value: formatCurrency(metrics.totalMonth, company.currency),
      helper: 'Acumulado mes actual',
      target: 'sales',
    },
    {
      title: 'Dinero recibido',
      value: formatCurrency(metrics.moneyReceived, company.currency),
      helper: 'Pagos confirmados',
      target: 'income',
    },
    {
      title: 'Utilidad estimada',
      value: permissions.viewProfits ? formatCurrency(metrics.estimatedProfit, company.currency) : 'Restringido',
      helper: 'Ingresos menos costos y gastos',
      target: 'accounting',
      tone: permissions.viewProfits ? (metrics.estimatedProfit >= 0 ? 'positive' : 'negative') : 'default',
      restricted: !permissions.viewProfits,
    },
  ];

  const secondaryKpis: Array<{
    title: string;
    value: string;
    target: ModuleId;
    tone?: 'default' | 'warning';
    restricted?: boolean;
  }> = [
    { title: 'Ingresos', value: formatCurrency(metrics.income, company.currency), target: 'income' },
    { title: 'Gastos', value: formatCurrency(metrics.expenses, company.currency), target: 'expenses' },
    {
      title: 'Costos',
      value: permissions.viewCosts ? formatCurrency(metrics.costs, company.currency) : 'Restringido',
      target: 'costs',
      restricted: !permissions.viewCosts,
    },
    { title: 'Por cobrar', value: formatCurrency(metrics.cxc, company.currency), target: 'receivables' },
    { title: 'Por pagar', value: formatCurrency(metrics.cxp, company.currency), target: 'payables' },
    { title: 'Unidades vendidas', value: formatNumber(metrics.productsSold), target: 'statistics' },
    {
      title: 'Stock bajo',
      value: formatNumber(metrics.lowStockProducts.length),
      target: 'inventory',
      tone: metrics.lowStockProducts.length > 0 ? 'warning' : 'default',
    },
    { title: 'Movimientos', value: formatNumber(metrics.txCount), target: 'cash_flow' },
  ];

  return (
    <div className="space-y-5">
      {/* Period Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900">Resumen del negocio</h1>
          <p className="text-xs text-slate-500">
            Período activo: {bounds.label}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar período"
            value={preset}
            onChange={(e) => setPreset(e.target.value as PeriodPreset)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {preset === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              />
              <span className="text-xs text-slate-400">a</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              />
            </>
          )}
        </div>
      </div>

      {/* Primary 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {primaryKpis.map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => onNavigate(card.target)}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 hover:bg-slate-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          >
            <span className="text-xs font-medium text-slate-500">{card.title}</span>
            <p
              className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                card.restricted
                  ? 'text-lg text-slate-400'
                  : card.tone === 'positive'
                  ? 'text-emerald-700'
                  : card.tone === 'negative'
                  ? 'text-red-700'
                  : 'text-slate-900'
              }`}
            >
              {card.value}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">{card.helper}</p>
          </button>
        ))}
      </div>

      {/* Secondary 8 Metrics Strip — single flat bordered container with hairline dividers */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4">
          {secondaryKpis.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onNavigate(item.target)}
              className="flex flex-col items-start px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70"
            >
              <span className="text-[11px] font-medium text-slate-500">{item.title}</span>
              <span
                className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                  item.restricted
                    ? 'text-slate-400'
                    : item.tone === 'warning'
                    ? 'text-amber-700'
                    : 'text-slate-900'
                }`}
              >
                {item.value}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Ingresos vs. salidas
              </h2>
              <p className="text-xs text-slate-500">{bounds.label}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1D4ED8]" />
                Ingresos
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
                Salidas
              </span>
            </div>
          </div>

          <div className="mt-6 flex h-56 items-end justify-between gap-2 sm:gap-4">
            {metrics.series.map((point, idx) => {
              const incH = Math.max(4, Math.round((point.income / maxBar) * 100));
              const outH = Math.max(4, Math.round((point.outflow / maxBar) * 100));
              return (
                <div key={`${point.label}_${idx}`} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-44 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Ingresos: ${formatCurrency(point.income, company.currency)}`}
                      className="w-full max-w-[20px] rounded-t-sm bg-[#1D4ED8] transition-opacity hover:opacity-85"
                      style={{ height: `${point.income > 0 ? incH : 2}%` }}
                    />
                    <div
                      title={`Salidas: ${formatCurrency(point.outflow, company.currency)}`}
                      className="w-full max-w-[20px] rounded-t-sm bg-slate-300 transition-opacity hover:opacity-85"
                      style={{ height: `${point.outflow > 0 ? outH : 2}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap">{point.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="border-b border-slate-100 pb-3.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">Métodos de pago</h2>
            <p className="text-xs text-slate-500">Pagos confirmados</p>
          </div>

          <div className="mt-4 space-y-3.5">
            {metrics.paymentMethods.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Sin pagos registrados en este período.</p>
            ) : (
              metrics.paymentMethods.map((pm) => {
                const pct = Math.round((pm.amount / maxPay) * 100);
                return (
                  <div key={pm.method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{pm.method}</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatCurrency(pm.amount, company.currency)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#0F1D32]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Grids */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Top Products */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Productos más vendidos</h2>
            <button
              type="button"
              onClick={() => onNavigate('statistics')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Ver más
            </button>
          </div>
          <div className="mt-2 divide-y divide-slate-100">
            {metrics.topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">Aún no hay ventas en este rango.</p>
            ) : (
              metrics.topProducts.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{item.name}</p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">{item.qty} uds.</p>
                  </div>
                  <span className="shrink-0 font-mono font-medium tabular-nums text-slate-900">
                    {formatCurrency(item.revenue, company.currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Branch Performance & Inventory Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Rendimiento por sucursal</h2>
            <BarChart3 className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-4 space-y-3.5">
            {metrics.branchPerf.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {b.name} · {b.count} ventas
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatCurrency(b.total, company.currency)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#1D4ED8]"
                    style={{ width: `${Math.round((b.total / maxBranch) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Valor del inventario</span>
              <span className="font-mono font-semibold tabular-nums text-slate-900">
                {permissions.viewCosts ? formatCurrency(metrics.inventoryValue, company.currency) : 'Restringido'}
              </span>
            </div>
          </div>
        </div>

        {/* Alerts & Activity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">Pendientes y actividad</h2>
            <AlertTriangle className="h-4 w-4 text-slate-400" />
          </div>

          <div className="mt-3 space-y-2">
            {pendingSalesCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('pending_sales')}
                className="flex w-full items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-100"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  {pendingSalesCount} venta(s) pendiente(s)
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )}

            {metrics.lowStockProducts.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onNavigate('inventory')}
                className="flex w-full items-center justify-between rounded-lg bg-amber-50/70 px-3 py-2 text-left text-xs text-amber-900 hover:bg-amber-50"
              >
                <span className="truncate font-medium">{p.name}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  {getProductStock(p, activeBranchId)} / mín. {p.minStock}
                </span>
              </button>
            ))}

            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-semibold text-slate-500">Últimos movimientos</p>
              {metrics.recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500">Sin movimientos recientes.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.recentActivity.slice(0, 3).map((tx) => (
                    <div key={tx.id} className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate text-slate-700">{tx.concept}</p>
                        <p className="font-mono text-[10px] text-slate-400">{formatDateTime(tx.createdAt)}</p>
                      </div>
                      <span
                        className={`shrink-0 font-mono tabular-nums ${
                          tx.kind === 'INGRESO' ? 'text-emerald-700' : 'text-slate-700'
                        }`}
                      >
                        {tx.kind === 'INGRESO' ? '+' : '−'}
                        {formatCurrency(tx.amount, company.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
