import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Info,
  LineChart,
  Package,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Branch, Company, Product, Sale } from '../types/erp';
import { formatCurrency } from '../utils/format';
import {
  buildBranchForecasts,
  buildProductForecasts,
  buildSalesForecast,
  getActiveSales,
} from '../utils/intelligenceEngine';

interface SalesPredictionViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  sales: Sale[];
  products: Product[];
  highlightedProductId?: string;
  onSimulateProduct: (productId: string) => void;
}

const HORIZONS = [
  { days: 1, label: 'Próximo día' },
  { days: 7, label: '7 días' },
  { days: 15, label: '15 días' },
  { days: 30, label: '30 días' },
  { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '12 meses' },
];

export function SalesPredictionView({
  company,
  branches,
  activeBranchId,
  sales,
  products,
  highlightedProductId,
  onSimulateProduct,
}: SalesPredictionViewProps) {
  const [horizonDays, setHorizonDays] = useState(30);
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);

  const activeSales = useMemo(() => getActiveSales(sales), [sales]);
  const forecast = useMemo(() => buildSalesForecast({ sales, horizonDays }), [sales, horizonDays]);
  const productForecasts = useMemo(
    () => buildProductForecasts({ sales, products, activeBranchId, horizonDays }),
    [sales, products, activeBranchId, horizonDays]
  );
  const branchForecasts = useMemo(
    () => buildBranchForecasts({ sales, branches, horizonDays }),
    [sales, branches, horizonDays]
  );

  const visibleProducts = onlyAtRisk ? productForecasts.filter((p) => p.atRisk) : productForecasts;
  const riskCount = productForecasts.filter((p) => p.atRisk).length;
  const horizonLabel = HORIZONS.find((h) => h.days === horizonDays)?.label || `${horizonDays} días`;

  // SVG chart scaling for Historical vs Forecast + uncertainty band
  const chartW = 720;
  const chartH = 220;
  const padL = 56;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const pts = forecast.points;
  const maxVal = Math.max(
    1,
    ...pts.map((p) => Math.max(p.historical || 0, p.high || 0, p.forecast || 0))
  );
  const xAt = (i: number) => padL + (pts.length > 1 ? (i / (pts.length - 1)) * innerW : innerW / 2);
  const yAt = (v: number) => padT + innerH - (v / maxVal) * innerH;

  const histPath = pts
    .map((p, i) => (p.historical !== null ? `${xAt(i)},${yAt(p.historical)}` : null))
    .filter(Boolean)
    .join(' ');
  const lastHistIdx = pts.reduce((last, p, i) => (p.historical !== null ? i : last), -1);
  const fcCoords = pts
    .map((p, i) => {
      if (i === lastHistIdx && p.historical !== null) return `${xAt(i)},${yAt(p.historical)}`;
      if (p.forecast !== null) return `${xAt(i)},${yAt(p.forecast)}`;
      return null;
    })
    .filter(Boolean)
    .join(' ');

  const bandPointsUpper = pts
    .map((p, i) => (p.high !== null ? `${xAt(i)},${yAt(p.high)}` : null))
    .filter(Boolean);
  const bandPointsLower = pts
    .map((p, i) => (p.low !== null ? `${xAt(i)},${yAt(p.low)}` : null))
    .filter(Boolean)
    .reverse();
  const bandPolygon = bandPointsUpper.length > 0 ? [...bandPointsUpper, ...bandPointsLower].join(' ') : '';

  const maxWeekday = Math.max(1, ...forecast.weekdayPattern.map((w) => w.total));

  return (
    <div className="space-y-5">
      {/* Header & Horizon Picker */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <LineChart className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">SALES PREDICTION AI</h2>
            <p className="text-xs text-slate-500">
              Estimaciones estadísticas basadas en tu historial comercial real ({activeSales.length} venta(s), {forecast.historyDays} días analizados).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" />
          Imprimir / PDF
        </button>
      </div>

      {/* Horizon Buttons */}
      <div className="no-print flex flex-wrap gap-1.5">
        {HORIZONS.map((h) => (
          <button
            key={h.days}
            type="button"
            onClick={() => setHorizonDays(h.days)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              horizonDays === h.days
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {h.label}
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <p className="text-xs text-slate-500">Venta estimada ({horizonLabel})</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1D4ED8]">
            {formatCurrency(forecast.estimatedTotal, company.currency)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
            Rango: {formatCurrency(forecast.lowTotal, company.currency)} – {formatCurrency(forecast.highTotal, company.currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <p className="text-xs text-slate-500">Promedio diario histórico</p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
            {formatCurrency(forecast.dailyAverage, company.currency)}
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
            {forecast.trendPercent >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-amber-600" />
            )}
            Tendencia detectada: {forecast.trendPercent >= 0 ? '+' : ''}
            {forecast.trendPercent}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <p className="text-xs text-slate-500">Productos en alerta de stock</p>
          <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${riskCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {riskCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Recomendación de compra solo lectura
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <p className="text-xs text-slate-500">Nivel de confianza</p>
          <p className="mt-1 font-display text-xl font-bold text-slate-900">{forecast.confidence}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            {forecast.estimatedErrorPct !== null
              ? `Error estimado (backtest): ±${forecast.estimatedErrorPct}%`
              : 'Muestra insuficiente para backtest exacto'}
          </p>
        </div>
      </div>

      {/* Historical vs Forecast Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Ventas reales vs. proyección ({horizonLabel})
              </h3>
              <p className="text-[11px] text-slate-500">La banda sombreada muestra el rango probable de variación.</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-[#1D4ED8]" /> Histórico real
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-b-2 border-dashed border-emerald-600" /> Pronóstico
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-56 w-full min-w-[480px]">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = padT + innerH * (1 - t);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="#E2E8F0" strokeDasharray={t === 0 ? '' : '3 3'} />
                    <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748B">
                      {Math.round((maxVal * t) / 1000)}k
                    </text>
                  </g>
                );
              })}

              {/* Uncertainty band */}
              {bandPolygon && <polygon points={bandPolygon} fill="#10B981" fillOpacity="0.14" />}

              {/* Historical line */}
              {histPath && <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.5" points={histPath} />}

              {/* Forecast dashed line */}
              {fcCoords && (
                <polyline fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="6 4" points={fcCoords} />
              )}

              {/* Data points & X labels */}
              {pts.map((p, i) => {
                const x = xAt(i);
                const val = p.historical !== null ? p.historical : p.forecast;
                return (
                  <g key={`${p.label}_${i}`}>
                    {val !== null && (
                      <circle
                        cx={x}
                        cy={yAt(val)}
                        r={3.5}
                        fill={p.historical !== null ? '#1D4ED8' : '#059669'}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    )}
                    <text x={x} y={chartH - 12} textAnchor="middle" fontSize="10" fill="#475569">
                      {p.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Weekday pattern */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">Patrón por día de la semana</h3>
          <p className="text-[11px] text-slate-500">Distribución real de ventas históricas.</p>
          <div className="mt-4 space-y-2.5 text-xs">
            {forecast.weekdayPattern.map((w) => (
              <div key={w.day} className="flex items-center gap-2.5">
                <span className="w-8 font-mono font-medium text-slate-600">{w.day}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0F1D32]"
                    style={{ width: `${Math.round((w.total / maxWeekday) * 100)}%` }}
                  />
                </div>
                <span className="w-20 text-right font-mono text-[11px] tabular-nums text-slate-700">
                  {formatCurrency(w.total, company.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Product forecasts & reorder suggestions (read-only) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900">
              <Package className="h-4 w-4 text-[#1D4ED8]" />
              Predicción por producto y sugerencia de reposición
            </h3>
            <p className="text-[11px] text-slate-500">
              Las cantidades sugeridas son informativas (no generan compras automáticas).
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={onlyAtRisk} onChange={(e) => setOnlyAtRisk(e.target.checked)} />
            Mostrar solo en riesgo ({riskCount})
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 text-right font-medium">Stock actual</th>
                <th className="px-4 py-3 text-right font-medium">Demanda est. ({horizonLabel})</th>
                <th className="px-4 py-3 text-right font-medium">Cobertura</th>
                <th className="px-4 py-3 font-medium">Tendencia</th>
                <th className="px-4 py-3 text-right font-medium">Reposición sugerida</th>
                <th className="no-print px-4 py-3 text-right font-medium">Simular</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No hay productos que coincidan con el filtro actual.
                  </td>
                </tr>
              ) : (
                visibleProducts.map((pf) => {
                  const isHighlighted = highlightedProductId === pf.productId;
                  return (
                    <tr
                      key={pf.productId}
                      className={isHighlighted ? 'bg-blue-50/70' : pf.atRisk ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {pf.atRisk && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                          <div>
                            <p className="font-semibold text-slate-900">{pf.productName}</p>
                            <p className="font-mono text-[10px] text-slate-400">
                              {pf.sku} · Confianza {pf.confidence}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                        {pf.currentStock} <span className="text-[10px] text-slate-400">(mín. {pf.minStock})</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#1D4ED8]">
                        {pf.estimatedUnits} uds.
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {pf.coverageDays !== null ? `${pf.coverageDays} días` : 'Sin salida'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{pf.trend}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {pf.suggestedReorderQty > 0 ? `+${pf.suggestedReorderQty} uds.` : 'Cubierto'}
                      </td>
                      <td className="no-print px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSimulateProduct(pf.productId)}
                          className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
                        >
                          Probar <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Branch Forecasts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {branchForecasts.map((bf) => (
          <div key={bf.branchId} className="rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-slate-400" />
                {bf.branchName}
              </span>
              <span className={`font-mono font-semibold ${bf.trendPercent >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                {bf.trendPercent >= 0 ? '+' : ''}
                {bf.trendPercent}%
              </span>
            </div>
            <p className="mt-2 font-mono text-lg font-bold tabular-nums text-[#1D4ED8]">
              {formatCurrency(bf.estimatedTotal, company.currency)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Rango est.: {formatCurrency(bf.low, company.currency)} – {formatCurrency(bf.high, company.currency)}
            </p>
            <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
              Producto líder: <strong>{bf.topProduct}</strong>
            </p>
          </div>
        ))}
      </div>

      {/* Honest Transparency Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
        <div>
          <p className="font-semibold text-slate-800">Metodología y honestidad estadística</p>
          <p className="mt-0.5">
            Este pronóstico utiliza regresión lineal amortiguada sobre ventanas temporales reales e intervalos de incertidumbre calculados con la variabilidad histórica de tus ventas. A mayor cantidad de meses registrados, mayor precisión. No garantiza ventas futuras.
          </p>
        </div>
      </div>
    </div>
  );
}
