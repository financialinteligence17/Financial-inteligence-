import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  Branch,
  Company,
  Customer,
  EmployeeExpense,
  FinancialTransaction,
  PeriodPreset,
  PermissionSet,
  Product,
  Purchase,
  Sale,
} from '../types/erp';
import {
  exportRowsToCsv,
  exportRowsToExcel,
  formatCurrency,
  getPeriodBounds,
  getProductStock,
  isWithinRange,
} from '../utils/format';

/* ===================== ESTADÍSTICAS (F4) ===================== */
interface StatisticsViewProps {
  company: Company;
  branches: Branch[];
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  permissions: PermissionSet;
}

export function StatisticsView({
  company,
  branches,
  sales,
  transactions,
  products,
  permissions,
}: StatisticsViewProps) {
  const [preset, setPreset] = useState<PeriodPreset>('last_30_days');
  const bounds = useMemo(() => getPeriodBounds(preset), [preset]);

  const stats = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'Cancelada' && isWithinRange(s.createdAt, bounds.start, bounds.end));
    const txRange = transactions.filter((t) => isWithinRange(t.createdAt, bounds.start, bounds.end));

    const totalSales = validSales.reduce((s, r) => s + r.total, 0);
    const totalCostOfGoods = validSales.reduce((s, r) => s + r.totalCost, 0);
    const expenses = txRange.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const income = txRange.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const avgTicket = validSales.length > 0 ? totalSales / validSales.length : 0;

    // Product profitability
    const prodAgg = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    products.forEach((p) => prodAgg.set(p.id, { name: p.name, qty: 0, revenue: 0, cost: 0 }));
    validSales.forEach((s) => {
      s.items.forEach((it) => {
        const cur = prodAgg.get(it.productId) || { name: it.productName, qty: 0, revenue: 0, cost: 0 };
        prodAgg.set(it.productId, {
          name: it.productName,
          qty: cur.qty + it.quantity,
          revenue: cur.revenue + it.total,
          cost: cur.cost + it.unitCost * it.quantity,
        });
      });
    });

    const ranked = Array.from(prodAgg.values()).map((r) => ({ ...r, margin: r.revenue - r.cost }));
    const mostProfitable = [...ranked].sort((a, b) => b.margin - a.margin).slice(0, 5);
    const leastSold = [...ranked].sort((a, b) => a.qty - b.qty).slice(0, 5);

    // Seller performance
    const sellerMap = new Map<string, { name: string; count: number; total: number }>();
    validSales.forEach((s) => {
      const cur = sellerMap.get(s.sellerId) || { name: s.sellerName, count: 0, total: 0 };
      sellerMap.set(s.sellerId, { name: s.sellerName, count: cur.count + 1, total: cur.total + s.total });
    });
    const sellers = Array.from(sellerMap.values()).sort((a, b) => b.total - a.total);

    // Branch summary
    const branchRows = branches.map((b) => {
      const bSales = validSales.filter((s) => s.branchId === b.id);
      return {
        name: b.name,
        count: bSales.length,
        total: bSales.reduce((s, r) => s + r.total, 0),
      };
    });

    return { totalSales, totalCostOfGoods, expenses, income, avgTicket, count: validSales.length, mostProfitable, leastSold, sellers, branchRows };
  }, [sales, transactions, products, branches, bounds]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Estadísticas comerciales (F4)</p>
          <p className="text-xs text-slate-500">Indicadores calculados sobre operaciones reales del período {bounds.label.toLowerCase()}.</p>
        </div>
        <select
          value={preset}
          onChange={(e) => setPreset(e.target.value as PeriodPreset)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="today">Hoy</option>
          <option value="this_week">Esta semana</option>
          <option value="this_month">Este mes</option>
          <option value="last_30_days">Últimos 30 días</option>
          <option value="last_90_days">Últimos 90 días</option>
          <option value="this_year">Año actual</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ventas totales</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(stats.totalSales, company.currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{stats.count} operaciones</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ticket promedio</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(stats.avgTicket, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ingresos confirmados</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            {formatCurrency(stats.income, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Gastos operativos</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(stats.expenses, company.currency)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900">Productos más rentables</h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {stats.mostProfitable.map((p) => (
              <div key={p.name} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <p className="font-mono text-[11px] text-slate-500">{p.qty} uds. vendidas</p>
                </div>
                <span className="font-mono font-semibold tabular-nums text-emerald-700">
                  {permissions.viewProfits ? formatCurrency(p.margin, company.currency) : 'Restringido'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900">Productos menos vendidos</h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {stats.leastSold.map((p) => (
              <div key={p.name} className="flex items-center justify-between py-2.5">
                <span className="font-medium text-slate-800">{p.name}</span>
                <span className="font-mono tabular-nums text-slate-600">{p.qty} uds.</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900">Rendimiento por vendedor</h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {stats.sellers.length === 0 ? (
              <p className="py-6 text-center text-slate-500">Sin ventas en el período.</p>
            ) : (
              stats.sellers.map((s) => (
                <div key={s.name} className="flex items-center justify-between py-2.5">
                  <span className="font-medium text-slate-800">
                    {s.name} · {s.count} ventas
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">
                    {formatCurrency(s.total, company.currency)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900">Comparación de sucursales</h2>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {stats.branchRows.map((b) => (
              <div key={b.name} className="flex items-center justify-between py-2.5">
                <span className="font-medium text-slate-800">
                  {b.name} · {b.count} ventas
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {formatCurrency(b.total, company.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===================== REPORTES EXPORTABLES ===================== */
interface ReportsViewProps {
  company: Company;
  activeBranchId: string | 'all';
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  purchases: Purchase[];
  customers: Customer[];
  employeeExpenses: EmployeeExpense[];
  permissions: PermissionSet;
}

export function ReportsView({
  company,
  activeBranchId,
  sales,
  transactions,
  products,
  purchases,
  customers,
  employeeExpenses,
  permissions,
}: ReportsViewProps) {
  const [reportType, setReportType] = useState<'sales' | 'inventory' | 'transactions' | 'purchases' | 'customers' | 'employees'>('sales');
  const [periodMode, setPeriodMode] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual'>('monthly');

  if (!permissions.viewReports) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Tu rol actual no tiene permisos para consultar o exportar informes.
      </div>
    );
  }

  const periodDays =
    periodMode === 'daily' ? 1 : periodMode === 'weekly' ? 7 : periodMode === 'monthly' ? 30 : periodMode === 'quarterly' ? 90 : periodMode === 'annual' ? 365 : 0;

  const inCurrent = (iso: string) => {
    if (!periodDays) return true;
    const ms = new Date(iso).getTime();
    return Date.now() - ms <= periodDays * 86400000;
  };
  const inPrev = (iso: string) => {
    if (!periodDays) return false;
    const age = Date.now() - new Date(iso).getTime();
    return age > periodDays * 86400000 && age <= periodDays * 2 * 86400000;
  };

  const summary = useMemo(() => {
    const curSales = sales.filter((s) => s.status !== 'Cancelada' && inCurrent(s.createdAt));
    const prevSales = sales.filter((s) => s.status !== 'Cancelada' && inPrev(s.createdAt));
    const curTx = transactions.filter((t) => inCurrent(t.createdAt));
    const revenue = curSales.reduce((s, r) => s + r.total, 0);
    const prevRevenue = prevSales.reduce((s, r) => s + r.total, 0);
    const expenses = curTx.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const costs = curTx.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
    const income = curTx.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const profit = income - expenses - costs;
    const deltaPct = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null;
    return { revenue, prevRevenue, expenses, costs, income, profit, deltaPct, count: curSales.length };
  }, [sales, transactions, periodDays]);

  const dataset = useMemo(() => {
    switch (reportType) {
      case 'sales':
        return {
          title: 'Reporte de ventas',
          headers: ['Número', 'Fecha', 'Cliente', 'Vendedor', 'Canal', 'Estado', 'Pagado', 'Total'],
          rows: sales
            .filter((s) => inCurrent(s.createdAt))
            .map((s) => [s.number, s.createdAt.slice(0, 10), s.customerName, s.sellerName, s.channel, s.status, s.amountPaid, s.total]),
        };
      case 'inventory':
        return {
          title: 'Reporte de inventario',
          headers: ['SKU', 'Producto', 'Unidad', 'Stock', 'Stock mínimo', 'Costo', 'Precio venta'],
          rows: products.map((p) => [p.sku, p.name, p.unit, getProductStock(p, activeBranchId), p.minStock, p.purchasePrice, p.salePrice]),
        };
      case 'transactions':
        return {
          title: 'Reporte financiero (Ingresos, Gastos y Costos)',
          headers: ['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Cuenta', 'Método', 'Valor'],
          rows: transactions
            .filter((t) => inCurrent(t.createdAt))
            .map((t) => [t.date, t.kind, t.category, t.concept, t.accountName, t.paymentMethod, t.amount]),
        };
      case 'purchases':
        return {
          title: 'Reporte de compras',
          headers: ['Número', 'Fecha', 'Proveedor', 'Estado', 'Pagado', 'Total'],
          rows: purchases
            .filter((p) => inCurrent(p.createdAt))
            .map((p) => [p.number, p.createdAt.slice(0, 10), p.supplierName, p.status, p.amountPaid, p.total]),
        };
      case 'customers':
        return {
          title: 'Reporte de clientes',
          headers: ['Nombre', 'Identificación', 'Teléfono', 'Correo', 'Dirección'],
          rows: customers.map((c) => [c.name, c.identification, c.phone, c.email, c.address]),
        };
      case 'employees':
        return {
          title: 'Reporte de gastos de empleados',
          headers: ['Empleado', 'Concepto', 'Período', 'Fecha', 'Estado', 'Pagado', 'Total'],
          rows: employeeExpenses.map((e) => [e.employeeName, e.concept, e.period, e.date, e.status, e.amountPaid, e.amount]),
        };
    }
  }, [reportType, sales, products, transactions, purchases, customers, employeeExpenses, activeBranchId, periodDays]);

  return (
    <div className="space-y-4">
      <div className="no-print grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Ventas ({summary.count})</p>
          <p className="mt-1 font-mono text-base font-semibold text-slate-900">{formatCurrency(summary.revenue, company.currency)}</p>
          {summary.deltaPct !== null && (
            <p className={`text-[10px] font-medium ${summary.deltaPct >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
              {summary.deltaPct >= 0 ? '+' : ''}{summary.deltaPct.toFixed(1)}% vs período ant.
            </p>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Ingresos</p>
          <p className="mt-1 font-mono text-base font-semibold text-emerald-700">{formatCurrency(summary.income, company.currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Gastos</p>
          <p className="mt-1 font-mono text-base font-semibold text-slate-900">{formatCurrency(summary.expenses, company.currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Costos</p>
          <p className="mt-1 font-mono text-base font-semibold text-slate-900">{formatCurrency(summary.costs, company.currency)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] text-slate-500">Ganancia estimada</p>
          <p className={`mt-1 font-mono text-base font-semibold ${summary.profit >= 0 ? 'text-[#1D4ED8]' : 'text-red-700'}`}>
            {formatCurrency(summary.profit, company.currency)}
          </p>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-2">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as typeof reportType)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="sales">Ventas</option>
            <option value="inventory">Inventario</option>
            <option value="transactions">Ingresos, Gastos y Costos</option>
            <option value="purchases">Compras</option>
            <option value="customers">Clientes</option>
            <option value="employees">Gastos de empleados</option>
          </select>
          <select
            value={periodMode}
            onChange={(e) => setPeriodMode(e.target.value as typeof periodMode)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800"
          >
            <option value="daily">Informe Diario (Hoy)</option>
            <option value="weekly">Informe Semanal (7 días)</option>
            <option value="monthly">Informe Mensual (30 días)</option>
            <option value="quarterly">Informe Trimestral (90 días)</option>
            <option value="annual">Informe Anual (365 días)</option>
            <option value="all">Todo el historial</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportRowsToCsv(`fi-${reportType}-${periodMode}`, dataset.headers, dataset.rows)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportRowsToExcel(`fi-${reportType}-${periodMode}`, dataset.title, dataset.headers, dataset.rows)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="print-area overflow-hidden rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 border-b border-slate-200 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">{dataset.title}</h2>
          <p className="text-xs text-slate-500">
            {company.name} · Moneda {company.currency} · {dataset.rows.length} registros
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                {dataset.headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataset.rows.length === 0 ? (
                <tr>
                  <td colSpan={dataset.headers.length} className="px-3 py-8 text-center text-slate-500">
                    Sin datos para este reporte.
                  </td>
                </tr>
              ) : (
                dataset.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className={`px-3 py-2 ${typeof cell === 'number' ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'}`}>
                        {typeof cell === 'number' && (dataset.headers[cIdx].includes('Total') || dataset.headers[cIdx].includes('Pagado') || dataset.headers[cIdx].includes('Valor') || dataset.headers[cIdx].includes('Costo') || dataset.headers[cIdx].includes('Precio'))
                          ? formatCurrency(cell, company.currency)
                          : cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
