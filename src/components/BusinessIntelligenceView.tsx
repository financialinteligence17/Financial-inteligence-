import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Download,
  FileText,
  Lightbulb,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Account,
  Branch,
  Category,
  Company,
  FinancialTransaction,
  Product,
  ReceivablePayable,
  Sale,
  UserMember,
} from '../types/erp';
import {
  exportRowsToExcel,
  formatCurrency,
  formatDateTime,
  getProductStock,
  isWithinRange,
  toIsoDateInput,
} from '../utils/format';
import {
  computeBusinessHealth,
  generateAutoInsightsAndOpportunities,
  getActiveSales,
} from '../utils/intelligenceEngine';
import { ROLE_LABELS } from '../utils/permissions';

interface BusinessIntelligenceViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  activeUser: UserMember;
  categories: Category[];
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  accounts: Account[];
  receivablesPayables: ReceivablePayable[];
  onNavigate: (module: 'sales_prediction' | 'business_simulator' | 'inventory' | 'expenses', productId?: string) => void;
}

type ReportPeriodKey = 'diario' | 'semanal' | 'mensual' | 'trimestral' | 'anual' | 'personalizado';
type BiTab = 'resumen' | 'oportunidades' | 'salud' | 'asistente' | 'informes';

const BI_QUESTIONS = [
  '¿Cómo está mi negocio?',
  '¿Qué está funcionando mejor?',
  '¿Qué debería mejorar?',
  '¿Dónde estoy gastando más dinero?',
  '¿Qué productos generan más utilidad?',
  '¿Qué problemas debería solucionar?',
  '¿Cómo se comportaron mis ventas?',
  '¿Qué oportunidades detectas?',
];

function getBiPeriodRange(period: ReportPeriodKey, customStart: string, customEnd: string) {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (period) {
    case 'diario':
      return { start: startOfDay(now), end: endOfDay(now), label: 'Informe diario (Hoy)' };
    case 'semanal': {
      const s = new Date(now);
      s.setDate(now.getDate() - 6);
      return { start: startOfDay(s), end: endOfDay(now), label: 'Informe semanal (7 días)' };
    }
    case 'mensual':
      return {
        start: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0),
        end: endOfDay(now),
        label: 'Informe mensual',
      };
    case 'trimestral': {
      const s = new Date(now);
      s.setDate(now.getDate() - 89);
      return { start: startOfDay(s), end: endOfDay(now), label: 'Informe trimestral (90 días)' };
    }
    case 'anual':
      return {
        start: new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0),
        end: endOfDay(now),
        label: `Informe anual (${now.getFullYear()})`,
      };
    case 'personalizado':
      return {
        start: customStart ? startOfDay(new Date(`${customStart}T00:00:00`)) : new Date(now.getFullYear(), now.getMonth(), 1),
        end: customEnd ? endOfDay(new Date(`${customEnd}T00:00:00`)) : endOfDay(now),
        label: customStart && customEnd ? `Personalizado (${customStart} a ${customEnd})` : 'Informe personalizado',
      };
  }
}

export function BusinessIntelligenceView({
  company,
  branches,
  activeBranchId,
  activeUser,
  categories,
  sales,
  transactions,
  products,
  accounts,
  receivablesPayables,
  onNavigate,
}: BusinessIntelligenceViewProps) {
  const [tab, setTab] = useState<BiTab>('resumen');
  const [period, setPeriod] = useState<ReportPeriodKey>('mensual');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toIsoDateInput(d);
  });
  const [customEnd, setCustomEnd] = useState(() => toIsoDateInput());

  // Embedded AI chat state
  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState<Array<{ id: string; role: 'user' | 'assistant'; text: string; at: string; isError?: boolean }>>([]);

  const perms = activeUser.permissions;
  const range = useMemo(() => getBiPeriodRange(period, customStart, customEnd), [period, customStart, customEnd]);

  const activeSalesAll = useMemo(() => getActiveSales(sales), [sales]);
  const periodSales = useMemo(
    () => activeSalesAll.filter((s) => isWithinRange(s.createdAt, range.start, range.end)),
    [activeSalesAll, range]
  );
  const periodTx = useMemo(
    () => transactions.filter((t) => isWithinRange(t.createdAt, range.start, range.end)),
    [transactions, range]
  );

  // Fallback to full company history when selected period has 0 sales (e.g., diario with no sales today)
  const effectiveSales = periodSales.length > 0 ? periodSales : activeSalesAll;
  const effectiveTx = periodTx.length > 0 ? periodTx : transactions;
  const usingFallbackHistory = periodSales.length === 0 && activeSalesAll.length > 0;

  const summary = useMemo(() => {
    const salesTotal = effectiveSales.reduce((s, r) => s + r.total, 0);
    const income = effectiveTx.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const costs = effectiveTx.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
    const expenses = effectiveTx.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const profit = income - costs - expenses;
    const cash = accounts.reduce((s, a) => s + a.balance, 0);
    const lowStock = products.filter((p) => getProductStock(p, activeBranchId) <= p.minStock).length;
    const inventoryValue = products.reduce((s, p) => s + getProductStock(p, activeBranchId) * p.purchasePrice, 0);
    const cxc = receivablesPayables
      .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
    const cxp = receivablesPayables
      .filter((r) => r.kind === 'CXP' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
    const avgTicket = effectiveSales.length > 0 ? salesTotal / effectiveSales.length : 0;

    return {
      salesTotal,
      salesCount: effectiveSales.length,
      avgTicket,
      income,
      costs,
      expenses,
      profit,
      marginPct: income > 0 ? (profit / income) * 100 : 0,
      cash,
      lowStock,
      inventoryValue,
      cxc,
      cxp,
    };
  }, [effectiveSales, effectiveTx, accounts, products, activeBranchId, receivablesPayables]);

  const health = useMemo(
    () =>
      computeBusinessHealth({
        sales: effectiveSales,
        transactions: effectiveTx,
        accounts,
        products,
        receivablesPayables,
        activeBranchId,
      }),
    [effectiveSales, effectiveTx, accounts, products, receivablesPayables, activeBranchId]
  );

  const insights = useMemo(
    () =>
      generateAutoInsightsAndOpportunities({
        sales: effectiveSales,
        transactions: effectiveTx,
        products,
        categories,
        branches,
        receivablesPayables,
        activeBranchId,
        currency: company.currency,
      }),
    [effectiveSales, effectiveTx, products, categories, branches, receivablesPayables, activeBranchId, company.currency]
  );

  const branchPerf = useMemo(() => {
    const rows = branches.map((b) => ({
      id: b.id,
      name: b.name,
      total: effectiveSales.filter((s) => s.branchId === b.id).reduce((sum, s) => sum + s.total, 0),
      count: effectiveSales.filter((s) => s.branchId === b.id).length,
    }));
    const max = Math.max(1, ...rows.map((r) => r.total));
    return { rows: rows.sort((a, b) => b.total - a.total), max };
  }, [branches, effectiveSales]);

  const handleExportExcel = () => {
    const rows: (string | number)[][] = [
      ['Métrica', 'Valor'],
      ['Empresa', company.name],
      ['Período', range.label],
      ['Business Health Score', health.overallScore !== null ? `${health.overallScore}/100 (${health.statusLabel})` : 'Información insuficiente'],
      ['Ventas registradas', summary.salesCount],
      ['Total ventas', summary.salesTotal],
      ['Ticket promedio', Math.round(summary.avgTicket)],
      ['Ingresos confirmados', summary.income],
      ['Costos', perms.viewCosts ? summary.costs : 'Restringido'],
      ['Gastos operativos', summary.expenses],
      ['Utilidad estimada', perms.viewProfits ? summary.profit : 'Restringido'],
      ['Saldo en cuentas', summary.cash],
      ['Cuentas por cobrar', summary.cxc],
      ['Cuentas por pagar', summary.cxp],
      ['Productos con stock bajo', summary.lowStock],
      ['', ''],
      ['Observaciones automáticas', ''],
      ...insights.observations.map((o, i) => [`Obs ${i + 1}`, o]),
      ['', ''],
      ['Oportunidades y alertas', 'Acción recomendada'],
      ...insights.opportunities.map((op) => [op.detected, `${op.action} (Confianza: ${op.confidence})`]),
    ];
    exportRowsToExcel(
      `informe-bi-${period}-${toIsoDateInput()}.xls`,
      'Business Intelligence',
      ['Concepto', 'Detalle'],
      rows
    );
  };

  const askBiAssistant = async (text: string) => {
    const clean = text.trim();
    if (!clean || chatLoading) return;
    setChatHistory((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean, at: new Date().toISOString() }]);
    setQuestion('');
    setChatLoading(true);

    try {
      const snapshot = {
        empresa: company.name,
        periodo: range.label,
        healthScore: health.overallScore !== null ? `${health.overallScore}/100 (${health.statusLabel})` : 'Información insuficiente',
        resumen: {
          ventasTotal: perms.viewSales ? summary.salesTotal : 'Restringido',
          cantidadVentas: perms.viewSales ? summary.salesCount : 'Restringido',
          ingresos: summary.income,
          gastos: summary.expenses,
          costos: perms.viewCosts ? summary.costs : 'Restringido',
          utilidadEstimada: perms.viewProfits ? summary.profit : 'Restringido',
          efectivoDisponible: summary.cash,
          cuentasPorCobrar: summary.cxc,
          cuentasPorPagar: summary.cxp,
          productosBajoStock: summary.lowStock,
        },
        sucursales: branchPerf.rows,
        observaciones: insights.observations,
        oportunidades: insights.opportunities.map((o) => ({
          detectado: o.detected,
          evidencia: o.evidence,
          accion: o.action,
          confianza: o.confidence,
        })),
      };

      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          contextSnapshot: snapshot,
          roleName: ROLE_LABELS[activeUser.role],
          periodLabel: range.label,
          companyName: company.name,
          currency: company.currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatHistory((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', text: data.error || 'No se pudo consultar la IA.', at: new Date().toISOString(), isError: true },
        ]);
      } else {
        setChatHistory((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', text: data.answer, at: data.generatedAt || new Date().toISOString() },
        ]);
      }
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: 'Sin conexión con el servidor de IA.', at: new Date().toISOString(), isError: true },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const scoreColor =
    health.overallScore === null
      ? '#64748B'
      : health.overallScore >= 80
      ? '#059669'
      : health.overallScore >= 60
      ? '#1D4ED8'
      : health.overallScore >= 40
      ? '#D97706'
      : '#DC2626';
  const ringCircumference = 2 * Math.PI * 44;
  const ringDashOffset = health.overallScore !== null ? ringCircumference * (1 - health.overallScore / 100) : ringCircumference;

  return (
    <div className="space-y-5">
      {/* Header & Period Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">BUSINESS INTELLIGENCE</h2>
            <p className="text-xs text-slate-500">
              Análisis automático sobre los datos reales de <strong>{company.name}</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReportPeriodKey)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700"
          >
            <option value="diario">Diario (Hoy)</option>
            <option value="semanal">Semanal (7 días)</option>
            <option value="mensual">Mensual</option>
            <option value="trimestral">Trimestral (90 días)</option>
            <option value="anual">Anual</option>
            <option value="personalizado">Personalizado</option>
          </select>
          {period === 'personalizado' && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1.5" />
            </>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-medium text-white hover:bg-[#1E40AF]"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF
          </button>
        </div>
      </div>

      {usingFallbackHistory && (
        <div className="no-print rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          Sin movimientos registrados en <strong>{range.label}</strong>; mostrando el historial completo disponible para ofrecerte análisis útiles.
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="no-print flex flex-wrap gap-1.5 border-b border-slate-200 pb-2 text-xs font-medium">
        {[
          { id: 'resumen' as const, label: 'Resumen inteligente', icon: Activity },
          { id: 'oportunidades' as const, label: `Oportunidades (${insights.opportunities.length})`, icon: Lightbulb },
          { id: 'salud' as const, label: 'Salud empresarial', icon: ShieldCheck },
          { id: 'asistente' as const, label: 'Asistente IA', icon: Sparkles },
          { id: 'informes' as const, label: 'Informe imprimible', icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition-colors ${
                active ? 'bg-[#0F1D32] text-white' : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB: RESUMEN INTELIGENTE */}
      {tab === 'resumen' && (
        <div className="space-y-5">
          {/* Health Score + KPI Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-5 text-center shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-4">
              <p className="text-[11px] font-semibold tracking-wider text-slate-400">BUSINESS HEALTH SCORE</p>
              <div className="relative mt-3 flex h-28 w-28 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#E2E8F0" strokeWidth="9" />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke={scoreColor}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
                <span className="absolute font-mono text-2xl font-bold tabular-nums text-slate-900">
                  {health.overallScore !== null ? health.overallScore : '—'}
                </span>
              </div>
              <p className="mt-2 font-display text-sm font-bold text-slate-900">{health.statusLabel}</p>
              <p className="mt-1 max-w-[230px] text-[11px] text-slate-500">
                {health.hasEnoughData
                  ? 'Calculado con liquidez, rentabilidad, ventas, gastos, inventario y cartera.'
                  : health.reason}
              </p>
              <button
                type="button"
                onClick={() => setTab('salud')}
                className="mt-3 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Ver desglose completo →
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <p className="text-xs text-slate-500">Ventas del análisis</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {perms.viewSales ? formatCurrency(summary.salesTotal, company.currency) : 'Restringido'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {summary.salesCount} venta(s) · Ticket prom. {formatCurrency(summary.avgTicket, company.currency)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <p className="text-xs text-slate-500">Rentabilidad estimada</p>
                <p className={`mt-1 font-mono text-xl font-bold tabular-nums ${summary.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                  {perms.viewProfits ? formatCurrency(summary.profit, company.currency) : 'Restringido'}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Margen neto estimado: {perms.viewProfits ? `${summary.marginPct.toFixed(1)}%` : 'Restringido'}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <p className="text-xs text-slate-500">Gastos y costos</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                  {formatCurrency(summary.expenses + (perms.viewCosts ? summary.costs : 0), company.currency)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Gastos: {formatCurrency(summary.expenses, company.currency)}
                  {perms.viewCosts ? ` · Costos: ${formatCurrency(summary.costs, company.currency)}` : ''}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <p className="text-xs text-slate-500">Inventario y liquidez</p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#1D4ED8]">
                  {formatCurrency(summary.cash, company.currency)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {summary.lowStock} prod. bajo mínimo · CxC {formatCurrency(summary.cxc, company.currency)}
                </p>
              </div>
            </div>
          </div>

          {/* Auto observations + Branch Chart */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900">Observaciones automáticas (datos reales)</h3>
                <TrendingUp className="h-4 w-4 text-[#1D4ED8]" />
              </div>
              <div className="mt-3 space-y-2.5">
                {insights.observations.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                    Registra más ventas, gastos o productos para que el motor genere observaciones automáticas respaldadas por cifras.
                  </p>
                ) : (
                  insights.observations.map((obs, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 font-mono text-[10px] font-bold text-[#1D4ED8]">
                        {idx + 1}
                      </span>
                      <span>{obs}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Quick cross-module shortcuts */}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 text-xs">
                <button
                  type="button"
                  onClick={() => onNavigate('sales_prediction')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 font-medium text-[#1D4ED8] hover:bg-blue-100"
                >
                  Ver predicción de ventas <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('business_simulator')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Abrir simulador de decisiones <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-5">
              <h3 className="font-display text-sm font-semibold text-slate-900">Rendimiento por sucursal</h3>
              <div className="mt-4 space-y-3.5 text-xs">
                {branchPerf.rows.map((b) => (
                  <div key={b.id}>
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-800">{b.name}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(b.total, company.currency)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8]"
                        style={{ width: `${Math.round((b.total / branchPerf.max) * 100)}%` }}
                      />
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{b.count} venta(s)</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent activity */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <h3 className="font-display text-sm font-semibold text-slate-900">Actividad reciente del negocio</h3>
            <div className="mt-3 divide-y divide-slate-100 text-xs">
              {effectiveTx.slice(0, 6).map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">{t.concept}</p>
                    <p className="text-[11px] text-slate-500">
                      {t.kind} · {t.accountName} · {formatDateTime(t.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      t.kind === 'INGRESO' ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {t.kind === 'INGRESO' ? '+' : '−'}
                    {formatCurrency(t.amount, company.currency)}
                  </span>
                </div>
              ))}
              {effectiveTx.length === 0 && (
                <p className="py-6 text-center text-slate-500">Sin movimientos registrados todavía.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: OPORTUNIDADES */}
      {tab === 'oportunidades' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
            Todas las recomendaciones se generan con datos registrados en tu empresa. Son estimaciones de apoyo a la decisión y no constituyen resultados garantizados.
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {insights.opportunities.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                No hay alertas ni oportunidades detectadas con el volumen de datos actual.
              </div>
            ) : (
              insights.opportunities.map((op) => (
                <div
                  key={op.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {op.kind === 'alerta' ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                        ) : (
                          <Lightbulb className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                        )}
                        <h3 className="font-display text-sm font-bold text-slate-900">{op.detected}</h3>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                        Confianza: {op.confidence}
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-slate-700">
                      <p><strong>Datos de respaldo:</strong> {op.evidence}</p>
                      <p><strong>Por qué importa:</strong> {op.importance}</p>
                      <p><strong>Acción recomendada:</strong> {op.action}</p>
                      <p><strong>Resultado esperado:</strong> {op.expectedResult}</p>
                    </div>
                  </div>

                  {op.targetModule && (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => onNavigate(op.targetModule!, op.targetProductId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
                      >
                        {op.targetModule === 'sales_prediction'
                          ? 'Ir a Predicción de ventas'
                          : op.targetModule === 'business_simulator'
                          ? 'Probar en Simulador'
                          : 'Revisar Inventario'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: SALUD EMPRESARIAL */}
      {tab === 'salud' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-slate-400">BUSINESS HEALTH SCORE</p>
                <h3 className="mt-1 font-display text-2xl font-bold text-slate-900">
                  {health.overallScore !== null ? `${health.overallScore} / 100 — ${health.statusLabel}` : 'Información insuficiente'}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {health.hasEnoughData
                    ? 'Cada componente tiene un peso transparente y se calcula únicamente con cifras registradas.'
                    : health.reason}
                </p>
              </div>
              <div className="text-right font-mono text-xs text-slate-500">
                <p>Base: {effectiveSales.length} ventas</p>
                <p>{effectiveTx.length} movimientos financieros</p>
              </div>
            </div>

            {health.hasEnoughData && (
              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                {health.components.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{c.label}</span>
                      <span className="font-mono font-bold tabular-nums text-slate-800">
                        {c.score !== null ? `${c.score}/100` : 'N/D'} <span className="font-normal text-slate-400">({c.weight}%)</span>
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${c.score ?? 0}%`,
                          backgroundColor:
                            c.score === null ? '#CBD5E1' : c.score >= 75 ? '#059669' : c.score >= 50 ? '#1D4ED8' : '#D97706',
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">{c.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: ASISTENTE IA */}
      {tab === 'asistente' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {BI_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={chatLoading}
                onClick={() => askBiAssistant(q)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-blue-400 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex min-h-[340px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {chatHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Sparkles className="h-6 w-6 text-[#1D4ED8]" />
                  <p className="mt-2 font-display text-sm font-semibold text-slate-900">
                    Conversa con el centro de inteligencia empresarial
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Responde únicamente con los datos reales y autorizados de {company.name} para el período seleccionado ({range.label}).
                  </p>
                </div>
              ) : (
                chatHistory.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-3xl rounded-xl px-4 py-3 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-auto bg-[#0F1D32] text-white'
                        : m.isError
                        ? 'border border-red-200 bg-red-50 text-red-800'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                ))
              )}
              {chatLoading && (
                <div className="max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
                  Analizando indicadores del negocio...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askBiAssistant(question);
              }}
              className="flex gap-2 border-t border-slate-200 p-3"
            >
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Pregunta cómo está tu negocio, gastos, utilidades u oportunidades..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                Preguntar
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB: INFORME IMPRIMIBLE / PDF */}
      {tab === 'informes' && (
        <div className="print-area space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              {company.logoUrl && (
                <img src={company.logoUrl} alt={company.name} className="h-12 w-12 rounded-xl border border-slate-200 object-cover" />
              )}
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">{company.name}</h2>
                <p className="text-slate-500">Informe Inteligente — {range.label}</p>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-500">
              <p>Generado: {formatDateTime(new Date().toISOString())}</p>
              <p>Health Score: {health.overallScore !== null ? `${health.overallScore}/100` : 'Información insuficiente'}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-slate-500">Ventas</p>
              <p className="mt-1 font-mono text-sm font-bold">{formatCurrency(summary.salesTotal, company.currency)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-slate-500">Ingresos</p>
              <p className="mt-1 font-mono text-sm font-bold">{formatCurrency(summary.income, company.currency)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-slate-500">Gastos</p>
              <p className="mt-1 font-mono text-sm font-bold">{formatCurrency(summary.expenses, company.currency)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-slate-500">Utilidad estimada</p>
              <p className="mt-1 font-mono text-sm font-bold">{perms.viewProfits ? formatCurrency(summary.profit, company.currency) : 'Restringido'}</p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">Observaciones detectadas</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
              {insights.observations.length > 0 ? insights.observations.map((o, i) => <li key={i}>{o}</li>) : <li>Sin observaciones automáticas suficientes.</li>}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">Recomendaciones prioritarias</h3>
            <div className="mt-2 space-y-2">
              {insights.opportunities.map((op) => (
                <div key={op.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="font-semibold text-slate-900">{op.detected} (Confianza: {op.confidence})</p>
                  <p className="mt-0.5 text-slate-600">{op.action} — {op.expectedResult}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="no-print flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 font-medium hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" /> Descargar Excel
            </button>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]">
              <Printer className="h-3.5 w-3.5" /> Imprimir / Guardar PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
