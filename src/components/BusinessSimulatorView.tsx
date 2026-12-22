import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Layers,
  Package,
  Printer,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import {
  Account,
  Company,
  FinancialTransaction,
  Product,
  Sale,
  SavedSimulation,
  UserMember,
} from '../types/erp';
import { formatCurrency, formatDateTime, getProductStock } from '../utils/format';
import { getActiveSales } from '../utils/intelligenceEngine';
import { ROLE_LABELS } from '../utils/permissions';

interface BusinessSimulatorViewProps {
  company: Company;
  activeBranchId: string | 'all';
  activeUser: UserMember;
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  accounts: Account[];
  savedSimulations: SavedSimulation[];
  initialProductId?: string;
  onSaveSimulation: (payload: Omit<SavedSimulation, 'id' | 'companyId' | 'createdAt' | 'createdBy'>) => void;
  onDeleteSimulation: (id: string) => void;
}

type SimTab = 'precios' | 'gastos' | 'contratacion' | 'inventario' | 'crecimiento' | 'comparador' | 'guardadas';

export function BusinessSimulatorView({
  company,
  activeBranchId,
  activeUser,
  sales,
  transactions,
  products,
  accounts,
  savedSimulations,
  initialProductId,
  onSaveSimulation,
  onDeleteSimulation,
}: BusinessSimulatorViewProps) {
  const [tab, setTab] = useState<SimTab>(initialProductId ? 'precios' : 'precios');
  const [selectedProductId, setSelectedProductId] = useState(initialProductId || products[0]?.id || '');

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
      setTab('precios');
    }
  }, [initialProductId]);

  // Baseline real monthly-equivalent snapshot
  const baseline = useMemo(() => {
    const active = getActiveSales(sales);
    const salesTotal = active.reduce((s, r) => s + r.total, 0);
    const income = transactions.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0) || salesTotal;
    const costs = transactions.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
    const expenses = transactions.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const cash = accounts.reduce((s, a) => s + a.balance, 0);
    return {
      income,
      costs,
      expenses,
      profit: income - costs - expenses,
      cash,
    };
  }, [sales, transactions, accounts]);

  // 3.1 Price Simulator
  const product = products.find((p) => p.id === selectedProductId) || products[0];
  const [priceChangePct, setPriceChangePct] = useState(10);
  const [volumeImpactPct, setVolumeImpactPct] = useState(-3);
  const [monthlyUnitsEst, setMonthlyUnitsEst] = useState(25);

  const priceSim = useMemo(() => {
    if (!product) return { currentRev: 0, newRev: 0, newPrice: 0, newProfit: 0, currentProfit: 0, deltaProfit: 0 };
    const currentPrice = product.salePrice;
    const cost = product.purchasePrice;
    const newPrice = Math.max(0, Math.round(currentPrice * (1 + priceChangePct / 100)));
    const newUnits = Math.max(0, Math.round(monthlyUnitsEst * (1 + volumeImpactPct / 100)));
    const currentRev = currentPrice * monthlyUnitsEst;
    const currentProfit = (currentPrice - cost) * monthlyUnitsEst;
    const newRev = newPrice * newUnits;
    const newProfit = (newPrice - cost) * newUnits;
    return { currentPrice, newPrice, newUnits, currentRev, newRev, currentProfit, newProfit, deltaProfit: newProfit - currentProfit };
  }, [product, priceChangePct, volumeImpactPct, monthlyUnitsEst]);

  // 3.2 Expense Simulator
  const [expenseDeltaPct, setExpenseDeltaPct] = useState(-15);
  const expenseSim = useMemo(() => {
    const newExpenses = Math.max(0, Math.round(baseline.expenses * (1 + expenseDeltaPct / 100)));
    const savings = baseline.expenses - newExpenses;
    const newProfit = baseline.income - baseline.costs - newExpenses;
    return { newExpenses, savings, newProfit };
  }, [baseline, expenseDeltaPct]);

  // 3.3 Hiring Simulator
  const [newHires, setNewHires] = useState(1);
  const [hireSalary, setHireSalary] = useState(1800000);
  const [hireExtraPct, setHireExtraPct] = useState(25);
  const hiringSim = useMemo(() => {
    const monthlyCost = Math.round(newHires * hireSalary * (1 + hireExtraPct / 100));
    const marginRatio = baseline.income > 0 ? Math.max(0.15, (baseline.income - baseline.costs) / baseline.income) : 0.35;
    const breakEvenSales = Math.round(monthlyCost / marginRatio);
    const newProfit = baseline.profit - monthlyCost;
    return { monthlyCost, breakEvenSales, newProfit };
  }, [newHires, hireSalary, hireExtraPct, baseline]);

  // 3.4 Inventory / Purchase Simulator
  const [purchaseUnits, setPurchaseUnits] = useState(40);
  const [supplierDiscountPct, setSupplierDiscountPct] = useState(8);
  const inventorySim = useMemo(() => {
    const unitCost = product ? Math.round(product.purchasePrice * (1 - supplierDiscountPct / 100)) : 0;
    const investment = unitCost * purchaseUnits;
    const expectedRevenue = product ? product.salePrice * purchaseUnits : 0;
    const grossGain = expectedRevenue - investment;
    const currentStock = product ? getProductStock(product, activeBranchId) : 0;
    return { unitCost, investment, expectedRevenue, grossGain, currentStock, resultingStock: currentStock + purchaseUnits };
  }, [product, purchaseUnits, supplierDiscountPct, activeBranchId]);

  // 3.5 Growth Simulator
  const [salesGrowthPct, setSalesGrowthPct] = useState(20);
  const [marketingDeltaPct, setMarketingDeltaPct] = useState(10);
  const growthSim = useMemo(() => {
    const factor = 1 + salesGrowthPct / 100;
    const projIncome = Math.round(baseline.income * factor);
    const projCosts = Math.round(baseline.costs * factor);
    const projExpenses = Math.round(baseline.expenses * (1 + marketingDeltaPct / 100));
    const projProfit = projIncome - projCosts - projExpenses;
    return { projIncome, projCosts, projExpenses, projProfit, yearlyProfit: projProfit * 12 };
  }, [baseline, salesGrowthPct, marketingDeltaPct]);

  // Active scenario snapshot for saving & AI what-if
  const activeScenario = useMemo(() => {
    switch (tab) {
      case 'precios':
        return {
          category: 'precios' as const,
          label: `Precio ${priceChangePct >= 0 ? '+' : ''}${priceChangePct}% en ${product?.name || 'producto'}`,
          income: baseline.income + (priceSim.newRev - priceSim.currentRev),
          costs: baseline.costs,
          expenses: baseline.expenses,
          profit: baseline.profit + priceSim.deltaProfit,
          cashImpact: priceSim.deltaProfit,
        };
      case 'gastos':
        return {
          category: 'gastos' as const,
          label: `Gastos ${expenseDeltaPct >= 0 ? '+' : ''}${expenseDeltaPct}%`,
          income: baseline.income,
          costs: baseline.costs,
          expenses: expenseSim.newExpenses,
          profit: expenseSim.newProfit,
          cashImpact: expenseSim.savings,
        };
      case 'contratacion':
        return {
          category: 'contratacion' as const,
          label: `Contratar ${newHires} persona(s) (${formatCurrency(hireSalary, company.currency)}/mes)`,
          income: baseline.income,
          costs: baseline.costs,
          expenses: baseline.expenses + hiringSim.monthlyCost,
          profit: hiringSim.newProfit,
          cashImpact: -hiringSim.monthlyCost,
        };
      case 'inventario':
        return {
          category: 'inventario' as const,
          label: `Comprar ${purchaseUnits} uds. de ${product?.name || 'producto'} (-${supplierDiscountPct}% costo)`,
          income: baseline.income + inventorySim.expectedRevenue,
          costs: baseline.costs + inventorySim.investment,
          expenses: baseline.expenses,
          profit: baseline.profit + inventorySim.grossGain,
          cashImpact: -inventorySim.investment,
        };
      default:
        return {
          category: 'crecimiento' as const,
          label: `Crecimiento ventas ${salesGrowthPct >= 0 ? '+' : ''}${salesGrowthPct}%, gastos ${marketingDeltaPct >= 0 ? '+' : ''}${marketingDeltaPct}%`,
          income: growthSim.projIncome,
          costs: growthSim.projCosts,
          expenses: growthSim.projExpenses,
          profit: growthSim.projProfit,
          cashImpact: growthSim.projProfit - baseline.profit,
        };
    }
  }, [tab, product, priceChangePct, priceSim, expenseDeltaPct, expenseSim, newHires, hireSalary, hiringSim, purchaseUnits, supplierDiscountPct, inventorySim, salesGrowthPct, marketingDeltaPct, growthSim, baseline, company.currency]);

  // 3.6 Scenarios comparison
  const comparisonRows = useMemo(() => {
    const build = (name: string, incMult: number, expMult: number) => {
      const income = Math.round(baseline.income * incMult);
      const costs = Math.round(baseline.costs * incMult);
      const expenses = Math.round(baseline.expenses * expMult);
      return { name, income, costs, expenses, profit: income - costs - expenses };
    };
    return [
      build('Actual', 1, 1),
      build('Conservador', 1.05, 1.02),
      build('Moderado', 1.15, 1.05),
      build('Optimista', 1.3, 1.08),
      {
        name: 'Tu simulación',
        income: Math.round(activeScenario.income),
        costs: Math.round(activeScenario.costs),
        expenses: Math.round(activeScenario.expenses),
        profit: Math.round(activeScenario.profit),
      },
    ];
  }, [baseline, activeScenario]);

  // Save simulation form state
  const [simName, setSimName] = useState('');
  const [simNotes, setSimNotes] = useState('');

  // AI What-if assistant
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = simName.trim() || `Escenario ${activeScenario.category} (${new Date().toLocaleDateString('es-CO')})`;
    onSaveSimulation({
      name: finalName,
      category: activeScenario.category,
      notes: simNotes.trim(),
      assumptionsSummary: activeScenario.label,
      projectedIncome: activeScenario.income,
      projectedExpenses: activeScenario.expenses,
      projectedCosts: activeScenario.costs,
      projectedProfit: activeScenario.profit,
      cashImpact: activeScenario.cashImpact,
    });
    setSimName('');
    setSimNotes('');
  };

  const askWhatIf = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || aiLoading) return;
    setAiLoading(true);
    setAiReply('');
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: `Escenario simulado (NO altera datos reales): ${activeScenario.label}. Pregunta del propietario: ${clean}`,
          contextSnapshot: {
            lineaBaseReal: baseline,
            escenarioSimulado: activeScenario,
            nota: 'Indica riesgos, ventajas y qué verificar antes de ejecutar esta decisión.',
          },
          roleName: ROLE_LABELS[activeUser.role],
          periodLabel: 'Simulación hipotética',
          companyName: company.name,
          currency: company.currency,
        }),
      });
      const data = await res.json();
      setAiReply(res.ok ? data.answer : data.error || 'No se pudo generar el análisis.');
    } catch {
      setAiReply('No se pudo conectar con el servidor de IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const maxChartProfit = Math.max(1, ...comparisonRows.map((r) => Math.max(r.income, Math.abs(r.profit))));

  return (
    <div className="space-y-5">
      {/* Header & Sandbox Notice */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <SlidersHorizontal className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">BUSINESS SIMULATOR AI</h2>
            <p className="text-xs text-slate-500">
              Prueba decisiones de precios, gastos, contratación, compras y crecimiento antes de ejecutarlas.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" />
          PDF
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
        <ShieldAlert className="h-4 w-4 shrink-0 text-emerald-700" />
        <span>
          <strong>Modo sandbox seguro:</strong> Todas las simulaciones son aisladas y <strong>nunca modifican</strong> tus ventas, inventario, gastos ni cuentas reales.
        </span>
      </div>

      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-1.5 border-b border-slate-200 pb-2 text-xs font-medium">
        {[
          { id: 'precios' as const, label: 'Precios', icon: Tag },
          { id: 'gastos' as const, label: 'Gastos', icon: TrendingDown },
          { id: 'contratacion' as const, label: 'Contratación', icon: UserPlus },
          { id: 'inventario' as const, label: 'Inventario', icon: Package },
          { id: 'crecimiento' as const, label: 'Crecimiento', icon: TrendingUp },
          { id: 'comparador' as const, label: 'Comparador', icon: Layers },
          { id: 'guardadas' as const, label: `Guardadas (${savedSimulations.length})`, icon: BookmarkPlus },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition-colors ${
                active ? 'bg-[#0F1D32] text-white' : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 3.1 PRECIOS */}
      {tab === 'precios' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-slate-900">Simulador de precios</h3>
            <div>
              <label className="font-medium text-slate-700">Producto</label>
              <select
                value={product?.id || ''}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrency(p.salePrice, company.currency)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Ajuste de precio (%)</label>
                <span className="font-mono font-bold text-[#1D4ED8]">{priceChangePct >= 0 ? '+' : ''}{priceChangePct}%</span>
              </div>
              <input type="range" min={-30} max={50} value={priceChangePct} onChange={(e) => setPriceChangePct(Number(e.target.value))} className="mt-1 w-full accent-[#1D4ED8]" />
            </div>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Efecto estimado en unidades vendidas (%)</label>
                <span className="font-mono font-bold text-slate-800">{volumeImpactPct >= 0 ? '+' : ''}{volumeImpactPct}%</span>
              </div>
              <input type="range" min={-40} max={40} value={volumeImpactPct} onChange={(e) => setVolumeImpactPct(Number(e.target.value))} className="mt-1 w-full accent-[#0F1D32]" />
            </div>
            <div>
              <label className="font-medium text-slate-700">Unidades mensuales actuales (referencia)</label>
              <input type="number" min={1} value={monthlyUnitsEst} onChange={(e) => setMonthlyUnitsEst(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Nuevo precio unitario</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1D4ED8]">{formatCurrency(priceSim.newPrice, company.currency)}</p>
              <p className="mt-1 text-[11px] text-slate-400">Antes: {formatCurrency(product?.salePrice || 0, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Ingresos proyectados</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{formatCurrency(priceSim.newRev, company.currency)}</p>
              <p className="mt-1 text-[11px] text-slate-400">Antes: {formatCurrency(priceSim.currentRev, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:col-span-2">
              <p className="text-xs text-slate-500">Impacto mensual en utilidad bruta del producto</p>
              <p className={`mt-1 font-mono text-2xl font-bold ${priceSim.deltaProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {priceSim.deltaProfit >= 0 ? '+' : ''}
                {formatCurrency(priceSim.deltaProfit, company.currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Utilidad proyectada: {formatCurrency(priceSim.newProfit, company.currency)} con {priceSim.newUnits} uds. vendidas.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3.2 GASTOS */}
      {tab === 'gastos' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-slate-900">Simulador de gastos operativos</h3>
            <p className="text-slate-500">Gastos actuales registrados: <strong>{formatCurrency(baseline.expenses, company.currency)}</strong>.</p>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Variación de gastos (%)</label>
                <span className="font-mono font-bold text-[#1D4ED8]">{expenseDeltaPct >= 0 ? '+' : ''}{expenseDeltaPct}%</span>
              </div>
              <input type="range" min={-50} max={50} value={expenseDeltaPct} onChange={(e) => setExpenseDeltaPct(Number(e.target.value))} className="mt-1 w-full accent-[#1D4ED8]" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Gastos simulados</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{formatCurrency(expenseSim.newExpenses, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">{expenseSim.savings >= 0 ? 'Ahorro estimado' : 'Sobrecosto estimado'}</p>
              <p className={`mt-1 font-mono text-xl font-bold ${expenseSim.savings >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatCurrency(Math.abs(expenseSim.savings), company.currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:col-span-2">
              <p className="text-xs text-slate-500">Nueva utilidad neta estimada</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1D4ED8]">{formatCurrency(expenseSim.newProfit, company.currency)}</p>
            </div>
          </div>
        </div>
      )}

      {/* 3.3 CONTRATACIÓN */}
      {tab === 'contratacion' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-slate-900">Simulador de contratación</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-700">Nuevos empleados</label>
                <input type="number" min={1} max={50} value={newHires} onChange={(e) => setNewHires(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="font-medium text-slate-700">Salario base ({company.currency})</label>
                <input type="number" min={0} step={50000} value={hireSalary} onChange={(e) => setHireSalary(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Gastos asociados (transporte, bonos, etc.)</label>
                <span className="font-mono font-bold">{hireExtraPct}%</span>
              </div>
              <input type="range" min={0} max={60} value={hireExtraPct} onChange={(e) => setHireExtraPct(Number(e.target.value))} className="mt-1 w-full accent-[#1D4ED8]" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Costo mensual adicional</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-700">{formatCurrency(hiringSim.monthlyCost, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Ventas extra p/ punto equilibrio</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1D4ED8]">{formatCurrency(hiringSim.breakEvenSales, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:col-span-2">
              <p className="text-xs text-slate-500">Utilidad estimada tras contratar (sin ventas adicionales)</p>
              <p className={`mt-1 font-mono text-2xl font-bold ${hiringSim.newProfit >= 0 ? 'text-slate-900' : 'text-red-700'}`}>
                {formatCurrency(hiringSim.newProfit, company.currency)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3.4 INVENTARIO / COMPRAS */}
      {tab === 'inventario' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-slate-900">Simulador de compras e inventario</h3>
            <div>
              <label className="font-medium text-slate-700">Producto</label>
              <select value={product?.id || ''} onChange={(e) => setSelectedProductId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2">
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (costo: {formatCurrency(p.purchasePrice, company.currency)})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-700">Unidades a comprar</label>
                <input type="number" min={1} value={purchaseUnits} onChange={(e) => setPurchaseUnits(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="font-medium text-slate-700">Descuento proveedor (%)</label>
                <input type="number" min={0} max={50} value={supplierDiscountPct} onChange={(e) => setSupplierDiscountPct(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Inversión en caja requerida</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">{formatCurrency(inventorySim.investment, company.currency)}</p>
              <p className="mt-1 text-[11px] text-slate-400">Stock result.: {inventorySim.currentStock} → {inventorySim.resultingStock} uds.</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Utilidad bruta al vender el lote</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-700">{formatCurrency(inventorySim.grossGain, company.currency)}</p>
              <p className="mt-1 text-[11px] text-slate-400">Venta total est.: {formatCurrency(inventorySim.expectedRevenue, company.currency)}</p>
            </div>
          </div>
        </div>
      )}

      {/* 3.5 CRECIMIENTO */}
      {tab === 'crecimiento' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
            <h3 className="font-display text-sm font-bold text-slate-900">Simulador de crecimiento</h3>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Crecimiento proyectado de ventas (%)</label>
                <span className="font-mono font-bold text-emerald-700">{salesGrowthPct >= 0 ? '+' : ''}{salesGrowthPct}%</span>
              </div>
              <input type="range" min={-30} max={100} value={salesGrowthPct} onChange={(e) => setSalesGrowthPct(Number(e.target.value))} className="mt-1 w-full accent-emerald-600" />
            </div>
            <div>
              <div className="flex justify-between">
                <label className="font-medium text-slate-700">Aumento de gastos / mercadeo (%)</label>
                <span className="font-mono font-bold text-amber-700">{marketingDeltaPct >= 0 ? '+' : ''}{marketingDeltaPct}%</span>
              </div>
              <input type="range" min={-20} max={60} value={marketingDeltaPct} onChange={(e) => setMarketingDeltaPct(Number(e.target.value))} className="mt-1 w-full accent-amber-600" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Ingresos proyectados</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#1D4ED8]">{formatCurrency(growthSim.projIncome, company.currency)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
              <p className="text-xs text-slate-500">Utilidad estimada (período)</p>
              <p className={`mt-1 font-mono text-xl font-bold ${growthSim.projProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatCurrency(growthSim.projProfit, company.currency)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:col-span-2">
              <p className="text-xs text-slate-500">Proyección anualizada (12× ritmo simulado)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{formatCurrency(growthSim.yearlyProfit, company.currency)}</p>
            </div>
          </div>
        </div>
      )}

      {/* 3.6 COMPARADOR */}
      {tab === 'comparador' && (
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h3 className="font-display text-sm font-bold text-slate-900">Comparador de escenarios</h3>
          <div className="space-y-3">
            {comparisonRows.map((row) => (
              <div key={row.name} className="space-y-1 text-xs">
                <div className="flex justify-between font-medium text-slate-800">
                  <span>{row.name}</span>
                  <span className="font-mono tabular-nums">
                    Ing: {formatCurrency(row.income, company.currency)} · Util:{' '}
                    <strong className={row.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}>
                      {formatCurrency(row.profit, company.currency)}
                    </strong>
                  </span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="bg-[#1D4ED8]" style={{ width: `${Math.round((row.income / maxChartProfit) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto border-t border-slate-100 pt-4">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Escenario</th>
                  <th className="px-3 py-2 text-right font-medium">Ingresos</th>
                  <th className="px-3 py-2 text-right font-medium">Costos</th>
                  <th className="px-3 py-2 text-right font-medium">Gastos</th>
                  <th className="px-3 py-2 text-right font-medium">Utilidad est.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisonRows.map((r) => (
                  <tr key={r.name} className={r.name === 'Tu simulación' ? 'bg-blue-50/60 font-semibold' : ''}>
                    <td className="px-3 py-2.5">{r.name}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(r.income, company.currency)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(r.costs, company.currency)}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCurrency(r.expenses, company.currency)}</td>
                    <td className={`px-3 py-2.5 text-right font-mono tabular-nums ${r.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatCurrency(r.profit, company.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3.8 GUARDADAS */}
      {tab === 'guardadas' && (
        <div className="space-y-3">
          {savedSimulations.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              Aún no has guardado simulaciones. Configura un escenario y guárdalo abajo para consultarlo después.
            </div>
          ) : (
            savedSimulations.map((sim) => (
              <div key={sim.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <div>
                  <p className="font-display text-sm font-bold text-slate-900">{sim.name}</p>
                  <p className="mt-0.5 text-slate-600">{sim.assumptionsSummary}</p>
                  {sim.notes && <p className="mt-1 text-[11px] italic text-slate-500">{sim.notes}</p>}
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {sim.createdBy} · {formatDateTime(sim.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-slate-500">Utilidad proyectada</p>
                    <p className={`text-sm font-bold ${sim.projectedProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatCurrency(sim.projectedProfit, company.currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSimulation(sim.id)}
                    aria-label="Eliminar simulación"
                    className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Save scenario + AI What-If Assistant */}
      {tab !== 'guardadas' && (
        <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900">
              <BookmarkPlus className="h-4 w-4 text-[#1D4ED8]" />
              Guardar esta simulación
            </h3>
            <p className="text-[11px] text-slate-500">Resumen activo: <strong>{activeScenario.label}</strong></p>
            <input
              value={simName}
              onChange={(e) => setSimName(e.target.value)}
              placeholder="Nombre (ej. Subir café 10% en Q1)"
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
            <input
              value={simNotes}
              onChange={(e) => setSimNotes(e.target.value)}
              placeholder="Notas o supuestos adicionales..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2"
            />
            <button type="submit" className="w-full rounded-lg bg-[#0F1D32] py-2 font-semibold text-white hover:bg-slate-800">
              Guardar escenario en historial
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-7">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-[#1D4ED8]" />
              Asistente IA “¿Qué pasaría si…?”
            </h3>
            <div className="flex gap-2">
              <input
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ej. ¿Qué riesgos ves al aplicar este cambio?"
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                disabled={aiLoading || !aiQuestion.trim()}
                onClick={() => askWhatIf(aiQuestion)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" />
                Evaluar
              </button>
            </div>
            {aiLoading && <p className="text-slate-500">Evaluando impacto del escenario...</p>}
            {aiReply && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 leading-relaxed text-slate-800 whitespace-pre-wrap">
                {aiReply}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
