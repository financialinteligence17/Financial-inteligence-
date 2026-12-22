import { useMemo, useState } from 'react';
import { Award, Building2 } from 'lucide-react';
import { Branch, Company, FinancialTransaction, Product, Sale } from '../types/erp';
import { formatCurrency, toIsoDateInput } from '../utils/format';

interface BranchComparisonViewProps {
  company: Company;
  branches: Branch[];
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
}

export function BranchComparisonView({
  company,
  branches,
  sales,
  transactions,
  products,
}: BranchComparisonViewProps) {
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toIsoDateInput(d);
  });
  const [dateTo, setDateTo] = useState(() => toIsoDateInput());

  const rows = useMemo(() => {
    return branches
      .map((branch) => {
        const bSales = sales.filter((s) => {
          const day = s.createdAt.slice(0, 10);
          return s.branchId === branch.id && s.status !== 'Cancelada' && (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo);
        });
        const bTx = transactions.filter((t) => {
          return t.branchId === branch.id && (!dateFrom || t.date >= dateFrom) && (!dateTo || t.date <= dateTo);
        });
        const revenue = bSales.reduce((s, r) => s + r.total, 0);
        const cogs = bSales.reduce((s, r) => s + r.totalCost, 0);
        const expenses = bTx.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
        const manualCosts = bTx.filter((t) => t.kind === 'COSTO' && t.referenceType !== 'purchase').reduce((s, t) => s + t.amount, 0);
        const costs = cogs + manualCosts;
        const profit = revenue - costs - expenses;
        const stockUnits = products.reduce((s, p) => s + Number(p.stockByBranch[branch.id] || 0), 0);
        const stockValue = products.reduce((s, p) => s + Number(p.stockByBranch[branch.id] || 0) * p.purchasePrice, 0);

        const productTotals = new Map<string, { name: string; qty: number }>();
        bSales.forEach((s) => {
          s.items.forEach((it) => {
            const cur = productTotals.get(it.productId) || { name: it.productName, qty: 0 };
            cur.qty += it.quantity;
            productTotals.set(it.productId, cur);
          });
        });
        const topProduct = Array.from(productTotals.values()).sort((a, b) => b.qty - a.qty)[0];

        return { branch, revenue, costs, expenses, profit, salesCount: bSales.length, stockUnits, stockValue, topProduct };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [branches, sales, transactions, products, dateFrom, dateTo]);

  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => ({
          revenue: acc.revenue + r.revenue,
          costs: acc.costs + r.costs,
          expenses: acc.expenses + r.expenses,
          profit: acc.profit + r.profit,
          stockValue: acc.stockValue + r.stockValue,
          salesCount: acc.salesCount + r.salesCount,
        }),
        { revenue: 0, costs: 0, expenses: 0, profit: 0, stockValue: 0, salesCount: 0 }
      ),
    [rows]
  );

  const maxRev = Math.max(1, ...rows.map((r) => r.revenue));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#1D4ED8]" />
          <span className="font-semibold text-slate-900">Comparación entre {branches.length} sucursal(es)</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-slate-500">Desde</label>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
          <label className="text-slate-500">Hasta</label>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
        </div>
      </div>

      {/* Consolidated summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: 'Ventas consolidadas', val: formatCurrency(totals.revenue, company.currency) },
          { label: 'Costos totales', val: formatCurrency(totals.costs, company.currency) },
          { label: 'Gastos totales', val: formatCurrency(totals.expenses, company.currency) },
          { label: 'Utilidad estimada', val: formatCurrency(totals.profit, company.currency) },
          { label: 'Valor inventario', val: formatCurrency(totals.stockValue, company.currency) },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[11px] text-slate-500">{k.label}</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Ranking bars */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-500" />
          <h2 className="font-display text-sm font-semibold text-slate-900">Ranking de sucursales por ventas</h2>
        </div>
        <div className="mt-4 space-y-3">
          {rows.map((r, i) => (
            <div key={r.branch.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  #{i + 1} {r.branch.name} <span className="font-normal text-slate-500">({r.salesCount} ventas)</span>
                </span>
                <span className="font-mono font-semibold text-slate-900">{formatCurrency(r.revenue, company.currency)}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all"
                  style={{ width: `${Math.max(r.revenue > 0 ? 4 : 0, (r.revenue / maxRev) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Sucursal</th>
              <th className="px-4 py-3 text-right font-medium">Ventas</th>
              <th className="px-4 py-3 text-right font-medium">Costos</th>
              <th className="px-4 py-3 text-right font-medium">Gastos</th>
              <th className="px-4 py-3 text-right font-medium">Utilidad est.</th>
              <th className="px-4 py-3 text-right font-medium">Stock (uds.)</th>
              <th className="px-4 py-3 font-medium">Producto estrella</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.branch.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-semibold text-slate-900">{r.branch.name}</td>
                <td className="px-4 py-3 text-right font-mono">{formatCurrency(r.revenue, company.currency)}</td>
                <td className="px-4 py-3 text-right font-mono text-slate-600">{formatCurrency(r.costs, company.currency)}</td>
                <td className="px-4 py-3 text-right font-mono text-red-700">{formatCurrency(r.expenses, company.currency)}</td>
                <td className={`px-4 py-3 text-right font-mono font-semibold ${r.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {formatCurrency(r.profit, company.currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono">{r.stockUnits}</td>
                <td className="px-4 py-3 text-slate-600">
                  {r.topProduct ? `${r.topProduct.name} (${r.topProduct.qty} uds.)` : 'Sin ventas'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
