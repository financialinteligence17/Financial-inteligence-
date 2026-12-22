import {
  Account,
  Branch,
  Category,
  FinancialTransaction,
  Product,
  ReceivablePayable,
  Sale,
} from '../types/erp';
import { formatCurrency, getProductStock } from './format';

export type ConfidenceLevel = 'Alta' | 'Media' | 'Baja';

export interface BusinessOpportunity {
  id: string;
  kind: 'oportunidad' | 'alerta';
  detected: string;
  evidence: string;
  importance: string;
  action: string;
  expectedResult: string;
  confidence: ConfidenceLevel;
  targetModule?: 'sales_prediction' | 'business_simulator' | 'inventory' | 'expenses';
  targetProductId?: string;
}

export interface HealthScoreComponent {
  id: string;
  label: string;
  score: number | null;
  weight: number;
  explanation: string;
}

export interface BusinessHealthResult {
  overallScore: number | null;
  statusLabel: string;
  hasEnoughData: boolean;
  reason?: string;
  components: HealthScoreComponent[];
}

export interface ForecastHorizonPoint {
  label: string;
  historical: number | null;
  forecast: number | null;
  low: number | null;
  high: number | null;
}

export interface ProductForecast {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  minStock: number;
  soldInHistory: number;
  dailyVelocity: number;
  estimatedUnits: number;
  coverageDays: number | null;
  suggestedReorderQty: number;
  trend: 'Creciente' | 'Estable' | 'Decreciente' | 'Sin historial';
  atRisk: boolean;
  confidence: ConfidenceLevel;
}

export interface BranchForecast {
  branchId: string;
  branchName: string;
  historicalTotal: number;
  dailyAverage: number;
  estimatedTotal: number;
  low: number;
  high: number;
  topProduct: string;
  trendPercent: number;
}

export function getActiveSales(sales: Sale[]): Sale[] {
  return sales.filter((s) => s.status !== 'Cancelada');
}

export function getHistorySpanDays(sales: Sale[]): number {
  const active = getActiveSales(sales);
  if (active.length === 0) return 0;
  const times = active.map((s) => new Date(s.createdAt).getTime());
  const minT = Math.min(...times);
  const maxT = Math.max(Date.now(), ...times);
  return Math.max(1, Math.round((maxT - minT) / (24 * 60 * 60 * 1000)) + 1);
}

/**
 * Computes the Business Health Score (0-100) using transparent weighted real metrics.
 * Returns null overallScore when there is insufficient operational data.
 */
export function computeBusinessHealth(params: {
  sales: Sale[];
  transactions: FinancialTransaction[];
  accounts: Account[];
  products: Product[];
  receivablesPayables: ReceivablePayable[];
  activeBranchId: string | 'all';
}): BusinessHealthResult {
  const { sales, transactions, accounts, products, receivablesPayables, activeBranchId } = params;
  const activeSales = getActiveSales(sales);

  if (activeSales.length < 2 && transactions.length < 2) {
    return {
      overallScore: null,
      statusLabel: 'Información insuficiente',
      hasEnoughData: false,
      reason: 'Registra al menos 2 ventas o movimientos financieros para calcular un indicador confiable.',
      components: [],
    };
  }

  const income = transactions.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
  const costs = transactions.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
  const profit = income - costs - expenses;
  const cash = accounts.reduce((s, a) => s + a.balance, 0);

  const cxp = receivablesPayables
    .filter((r) => r.kind === 'CXP' && r.status !== 'Cancelada' && r.status !== 'Pagada')
    .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
  const cxc = receivablesPayables
    .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
    .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  // 1. Liquidez: caja disponible vs compromisos por pagar
  const liquidityRatio = cxp > 0 ? cash / cxp : cash > 0 ? 3 : 0.5;
  const liquidityScore = clamp(liquidityRatio >= 2 ? 95 : liquidityRatio >= 1 ? 65 + (liquidityRatio - 1) * 30 : liquidityRatio * 65);

  // 2. Rentabilidad: margen neto sobre ingresos
  const marginPct = income > 0 ? (profit / income) * 100 : 0;
  const profitabilityScore = income > 0 ? clamp(50 + marginPct * 1.4) : null;

  // 3. Evolución de ventas (última mitad vs primera mitad del historial)
  const midTime =
    activeSales.length >= 2
      ? (Math.min(...activeSales.map((s) => new Date(s.createdAt).getTime())) +
          Math.max(...activeSales.map((s) => new Date(s.createdAt).getTime()))) /
        2
      : Date.now();
  const earlyTotal = activeSales.filter((s) => new Date(s.createdAt).getTime() <= midTime).reduce((s, r) => s + r.total, 0);
  const lateTotal = activeSales.filter((s) => new Date(s.createdAt).getTime() > midTime).reduce((s, r) => s + r.total, 0);
  const growthPct = earlyTotal > 0 ? ((lateTotal - earlyTotal) / earlyTotal) * 100 : lateTotal > 0 ? 20 : 0;
  const salesTrendScore = activeSales.length >= 3 ? clamp(60 + growthPct * 0.6) : null;

  // 4. Control de gastos (gastos / ingresos)
  const expenseRatio = income > 0 ? (expenses / income) * 100 : 100;
  const expenseControlScore = income > 0 ? clamp(100 - Math.max(0, expenseRatio - 20) * 1.1) : null;

  // 5. Rotación / Salud de inventario
  const healthyStockCount = products.filter((p) => getProductStock(p, activeBranchId) > p.minStock).length;
  const inventoryScore = products.length > 0 ? clamp((healthyStockCount / products.length) * 100) : null;

  // 6. Cuentas pendientes (CxC sobre ventas totales)
  const totalSales = activeSales.reduce((s, r) => s + r.total, 0);
  const cxcRatio = totalSales > 0 ? (cxc / totalSales) * 100 : 0;
  const receivablesScore = totalSales > 0 ? clamp(100 - cxcRatio * 1.2) : null;

  // 7. Estabilidad financiera (combinación de liquidez + cobertura de gastos fijos)
  const stabilityScore = income > 0 && expenses > 0 ? clamp(Math.min(100, (cash / Math.max(1, expenses)) * 22)) : cash > 0 ? 75 : 40;

  const components: HealthScoreComponent[] = [
    {
      id: 'liquidity',
      label: 'Liquidez',
      score: liquidityScore,
      weight: 20,
      explanation: cxp > 0 ? `Saldo en cuentas frente a ${formatCurrency(cxp)} por pagar.` : 'Sin deudas vencidas pendientes frente al efectivo disponible.',
    },
    {
      id: 'profitability',
      label: 'Rentabilidad',
      score: profitabilityScore,
      weight: 20,
      explanation: income > 0 ? `Margen estimado actual de ${marginPct.toFixed(1)}% (ingresos − costos − gastos).` : 'Sin ingresos suficientes.',
    },
    {
      id: 'sales_trend',
      label: 'Evolución de ventas',
      score: salesTrendScore,
      weight: 15,
      explanation: salesTrendScore !== null ? `Variación aproximada de ${growthPct >= 0 ? '+' : ''}${growthPct.toFixed(1)}% entre la primera y segunda mitad del historial.` : 'Se requieren al menos 3 ventas para medir tendencia.',
    },
    {
      id: 'expense_control',
      label: 'Control de gastos',
      score: expenseControlScore,
      weight: 15,
      explanation: income > 0 ? `Los gastos representan el ${expenseRatio.toFixed(1)}% de los ingresos confirmados.` : 'Sin ingresos confirmados para comparar.',
    },
    {
      id: 'inventory',
      label: 'Salud de inventario',
      score: inventoryScore,
      weight: 10,
      explanation: products.length > 0 ? `${healthyStockCount} de ${products.length} productos están por encima del stock mínimo.` : 'Aún no hay productos cargados.',
    },
    {
      id: 'receivables',
      label: 'Cuentas pendientes',
      score: receivablesScore,
      weight: 10,
      explanation: totalSales > 0 ? `Las cuentas por cobrar equivalen al ${cxcRatio.toFixed(1)}% del total vendido.` : 'Sin ventas registradas.',
    },
    {
      id: 'stability',
      label: 'Estabilidad financiera',
      score: stabilityScore,
      weight: 10,
      explanation: expenses > 0 ? `Tu caja cubre aproximadamente ${(cash / Math.max(1, expenses)).toFixed(1)}× tus gastos del período.` : 'Basado en liquidez disponible.',
    },
  ];

  const valid = components.filter((c) => c.score !== null);
  const weightSum = valid.reduce((s, c) => s + c.weight, 0);
  const overall = weightSum > 0 ? Math.round(valid.reduce((s, c) => s + (c.score || 0) * c.weight, 0) / weightSum) : null;

  const statusLabel =
    overall === null
      ? 'Información insuficiente'
      : overall >= 80
      ? 'Salud sólida'
      : overall >= 60
      ? 'Estable con oportunidades'
      : overall >= 40
      ? 'Requiere atención'
      : 'Riesgo financiero';

  return { overallScore: overall, statusLabel, hasEnoughData: overall !== null, components };
}

/**
 * Generates real data-backed observations & opportunities (no invented claims).
 */
export function generateAutoInsightsAndOpportunities(params: {
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  categories: Category[];
  branches: Branch[];
  receivablesPayables: ReceivablePayable[];
  activeBranchId: string | 'all';
  currency: string;
}): { observations: string[]; opportunities: BusinessOpportunity[] } {
  const { sales, transactions, products, categories, branches, receivablesPayables, activeBranchId, currency } = params;
  const activeSales = getActiveSales(sales);
  const observations: string[] = [];
  const opportunities: BusinessOpportunity[] = [];

  const income = transactions.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
  const costs = transactions.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);

  if (income > 0 && expenses > income * 0.5) {
    observations.push(
      `Tus gastos operativos (${formatCurrency(expenses, currency)}) representan más del 50% de tus ingresos confirmados (${formatCurrency(income, currency)}).`
    );
    opportunities.push({
      id: 'opp_expenses',
      kind: 'alerta',
      detected: 'Alta proporción de gastos sobre ingresos',
      evidence: `Gastos ${formatCurrency(expenses, currency)} frente a ingresos ${formatCurrency(income, currency)}.`,
      importance: 'Reduce el margen neto disponible y presiona el flujo de caja.',
      action: 'Revisa los gastos de mayor monto y prueba un recorte en el Simulador de Gastos.',
      expectedResult: 'Aumento directo en utilidad estimada y liquidez.',
      confidence: 'Alta',
      targetModule: 'business_simulator',
    });
  } else if (income > costs + expenses && income > 0) {
    observations.push(
      `Tu operación mantiene balance positivo con utilidad estimada de ${formatCurrency(income - costs - expenses, currency)}.`
    );
  }

  // Product demand & margin opportunities
  const productAgg = new Map<string, { product: Product; qty: number; rev: number; cost: number }>();
  activeSales.forEach((s) => {
    s.items.forEach((it) => {
      const prod = products.find((p) => p.id === it.productId);
      if (!prod) return;
      const cur = productAgg.get(prod.id) || { product: prod, qty: 0, rev: 0, cost: 0 };
      productAgg.set(prod.id, {
        product: prod,
        qty: cur.qty + it.quantity,
        rev: cur.rev + it.total,
        cost: cur.cost + it.unitCost * it.quantity,
      });
    });
  });

  const sortedByQty = Array.from(productAgg.values()).sort((a, b) => b.qty - a.qty);
  if (sortedByQty[0]) {
    const top = sortedByQty[0];
    const marginPct = top.rev > 0 ? ((top.rev - top.cost) / top.rev) * 100 : 0;
    observations.push(`El producto "${top.product.name}" lidera la demanda con ${top.qty} unidades vendidas.`);
    opportunities.push({
      id: `opp_top_${top.product.id}`,
      kind: 'oportunidad',
      detected: `Alta demanda y margen de ${marginPct.toFixed(0)}% en "${top.product.name}"`,
      evidence: `${top.qty} uds. vendidas por un total de ${formatCurrency(top.rev, currency)}.`,
      importance: 'Un pequeño ajuste de precio o asegurar su stock protege tu principal fuente de ingresos.',
      action: 'Evalúa su reposición en Predicción de ventas o prueba un ajuste de precio en el Simulador.',
      expectedResult: 'Continuidad de ventas sin quiebres de inventario o mejora de margen.',
      confidence: activeSales.length >= 4 ? 'Alta' : 'Media',
      targetModule: 'sales_prediction',
      targetProductId: top.product.id,
    });
  }

  // Low stock alerts
  const lowStock = products.filter((p) => getProductStock(p, activeBranchId) <= p.minStock);
  if (lowStock.length > 0) {
    observations.push(`Existen ${lowStock.length} producto(s) en o por debajo de su stock mínimo.`);
    const worst = lowStock[0];
    opportunities.push({
      id: `opp_stock_${worst.id}`,
      kind: 'alerta',
      detected: `Riesgo de agotamiento en ${lowStock.length} producto(s)`,
      evidence: `"${worst.name}" tiene ${getProductStock(worst, activeBranchId)} uds. (mínimo configurado: ${worst.minStock}).`,
      importance: 'Quedarse sin inventario ocasiona pérdida directa de ventas y clientes.',
      action: 'Revisa la cantidad sugerida de reposición en Predicción de ventas.',
      expectedResult: 'Evitar quiebres de stock en productos clave.',
      confidence: 'Alta',
      targetModule: 'inventory',
    });
  }

  // Top branch comparison
  if (branches.length > 1 && activeSales.length > 0) {
    const byBranch = branches
      .map((b) => ({
        name: b.name,
        total: activeSales.filter((s) => s.branchId === b.id).reduce((sum, s) => sum + s.total, 0),
      }))
      .sort((a, b) => b.total - a.total);
    if (byBranch[0].total > 0) {
      observations.push(
        `La sucursal "${byBranch[0].name}" genera la mayor facturación registrada (${formatCurrency(byBranch[0].total, currency)}).`
      );
      if (byBranch[1] && byBranch[0].total > byBranch[1].total * 1.35) {
        opportunities.push({
          id: 'opp_branch_gap',
          kind: 'oportunidad',
          detected: `Brecha de rendimiento entre "${byBranch[0].name}" y "${byBranch[1].name}"`,
          evidence: `${formatCurrency(byBranch[0].total, currency)} frente a ${formatCurrency(byBranch[1].total, currency)}.`,
          importance: 'Replicar el surtido y prácticas comerciales de tu mejor sede puede elevar ventas globales.',
          action: 'Revisa las predicciones por sucursal y evalúa redistribuir stock de alta rotación.',
          expectedResult: 'Equilibrio comercial entre sedes sin aumentar costos fijos.',
          confidence: 'Media',
          targetModule: 'sales_prediction',
        });
      }
    }
  }

  // Top category
  const catRev = new Map<string, number>();
  activeSales.forEach((s) => {
    s.items.forEach((it) => {
      const p = products.find((x) => x.id === it.productId);
      const catName = categories.find((c) => c.id === p?.categoryId)?.name || 'General';
      catRev.set(catName, (catRev.get(catName) || 0) + it.total);
    });
  });
  const topCat = Array.from(catRev.entries()).sort((a, b) => b[1] - a[1])[0];
  if (topCat) {
    observations.push(`La categoría "${topCat[0]}" concentra ${formatCurrency(topCat[1], currency)} en ventas.`);
  }

  // Low rotation products
  const unsold = products.filter((p) => !productAgg.has(p.id) && getProductStock(p, activeBranchId) > 0);
  if (unsold.length > 0) {
    opportunities.push({
      id: 'opp_low_rotation',
      kind: 'oportunidad',
      detected: `${unsold.length} producto(s) con baja rotación`,
      evidence: `Ejemplo: "${unsold[0].name}" tiene ${getProductStock(unsold[0], activeBranchId)} uds. sin ventas registradas en el período.`,
      importance: 'El inventario inmóvil retiene capital que podría invertirse en productos de mayor salida.',
      action: 'Simula un descuento promocional en el Simulador de Precios para liberar liquidez.',
      expectedResult: 'Recuperación de caja y mejor rotación de inventario.',
      confidence: activeSales.length >= 4 ? 'Media' : 'Baja',
      targetModule: 'business_simulator',
      targetProductId: unsold[0].id,
    });
  }

  // Pending AR alert
  const cxcPending = receivablesPayables
    .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
    .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
  if (cxcPending > 0) {
    opportunities.push({
      id: 'opp_cxc',
      kind: 'alerta',
      detected: 'Capital pendiente en cuentas por cobrar',
      evidence: `${formatCurrency(cxcPending, currency)} aún por recaudar de clientes.`,
      importance: 'Cobrar a tiempo mejora el flujo de caja sin necesidad de endeudarse.',
      action: 'Gestiona recordatorios de cobro desde el módulo de Cuentas por cobrar.',
      expectedResult: 'Mayor efectivo disponible en caja y bancos.',
      confidence: 'Alta',
    });
  }

  return { observations, opportunities };
}

/**
 * Simple transparent statistical sales forecast with uncertainty band.
 */
export function buildSalesForecast(params: {
  sales: Sale[];
  horizonDays: number;
}): {
  points: ForecastHorizonPoint[];
  estimatedTotal: number;
  lowTotal: number;
  highTotal: number;
  dailyAverage: number;
  trendPercent: number;
  historyDays: number;
  confidence: ConfidenceLevel;
  weekdayPattern: Array<{ day: string; total: number }>;
  estimatedErrorPct: number | null;
} {
  const activeSales = getActiveSales(params.sales);
  const historyDays = Math.max(7, getHistorySpanDays(activeSales));
  const totalHistorical = activeSales.reduce((s, r) => s + r.total, 0);
  const dailyAvg = totalHistorical / historyDays;

  // Compute day-by-day series over last 7 windows to estimate slope & variability
  const buckets = 6;
  const now = new Date();
  const bucketSpan = Math.max(1, Math.round(historyDays / buckets));
  const bucketTotals = Array.from({ length: buckets }, (_, i) => {
    const end = new Date(now.getTime() - (buckets - 1 - i) * bucketSpan * 86400000);
    const start = new Date(end.getTime() - bucketSpan * 86400000);
    return activeSales
      .filter((s) => {
        const t = new Date(s.createdAt).getTime();
        return t >= start.getTime() && t <= end.getTime();
      })
      .reduce((sum, s) => sum + s.total, 0);
  });

  // Simple linear regression slope across buckets
  const n = bucketTotals.length;
  const meanX = (n - 1) / 2;
  const meanY = bucketTotals.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  bucketTotals.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) * (x - meanX);
  });
  const slopePerBucket = den > 0 ? num / den : 0;
  const dampedGrowthRatio = meanY > 0 ? Math.max(-0.25, Math.min(0.3, slopePerBucket / meanY)) : 0;

  // Historical variability -> honest uncertainty band
  const variance =
    meanY > 0
      ? bucketTotals.reduce((acc, y) => acc + Math.pow(y - meanY, 2), 0) / n
      : 0;
  const cv = meanY > 0 ? Math.min(0.55, Math.sqrt(variance) / meanY) : 0.35;
  const uncertaintySpread = Math.max(0.15, Math.min(0.45, cv * 0.65));

  const projectedDailyBase = Math.max(0, dailyAvg * (1 + dampedGrowthRatio * 0.5));
  const estimatedTotal = Math.round(projectedDailyBase * params.horizonDays);
  const lowTotal = Math.round(estimatedTotal * (1 - uncertaintySpread));
  const highTotal = Math.round(estimatedTotal * (1 + uncertaintySpread));

  const confidence: ConfidenceLevel =
    activeSales.length >= 15 && historyDays >= 30 ? 'Alta' : activeSales.length >= 5 ? 'Media' : 'Baja';

  // Build 4 historical chart points + 4 forecast chart points
  const histStep = Math.max(1, Math.ceil(historyDays / 4));
  const histPoints: ForecastHorizonPoint[] = Array.from({ length: 4 }, (_, i) => {
    const end = new Date(now.getTime() - (3 - i) * histStep * 86400000);
    const start = new Date(end.getTime() - histStep * 86400000);
    const val = activeSales
      .filter((s) => {
        const t = new Date(s.createdAt).getTime();
        return t > start.getTime() && t <= end.getTime();
      })
      .reduce((sum, s) => sum + s.total, 0);
    return {
      label: new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(end),
      historical: val,
      forecast: null,
      low: null,
      high: null,
    };
  });

  const fcStep = Math.max(1, Math.ceil(params.horizonDays / 4));
  const fcPoints: ForecastHorizonPoint[] = Array.from({ length: 4 }, (_, i) => {
    const stepDays = i === 3 ? params.horizonDays - fcStep * 3 : fcStep;
    const safeDays = Math.max(1, stepDays);
    const base = Math.round(projectedDailyBase * safeDays * (1 + (dampedGrowthRatio * 0.08 * i)));
    return {
      label: `+${Math.min(params.horizonDays, (i + 1) * fcStep)}d`,
      historical: null,
      forecast: base,
      low: Math.round(base * (1 - uncertaintySpread)),
      high: Math.round(base * (1 + uncertaintySpread)),
    };
  });

  // Weekday pattern (Lun - Dom)
  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const dayTotals = new Array(7).fill(0);
  activeSales.forEach((s) => {
    dayTotals[new Date(s.createdAt).getDay()] += s.total;
  });
  const weekdayPattern = [1, 2, 3, 4, 5, 6, 0].map((idx) => ({
    day: dayNames[idx],
    total: dayTotals[idx],
  }));

  // Simple backtest error on last bucket when sufficient data exists
  const estimatedErrorPct =
    activeSales.length >= 6 && bucketTotals[buckets - 1] > 0
      ? Math.min(85, Math.round((Math.abs(meanY - bucketTotals[buckets - 1]) / bucketTotals[buckets - 1]) * 100))
      : null;

  return {
    points: [...histPoints, ...fcPoints],
    estimatedTotal,
    lowTotal,
    highTotal,
    dailyAverage: Math.round(dailyAvg),
    trendPercent: Math.round(dampedGrowthRatio * 100),
    historyDays,
    confidence,
    weekdayPattern,
    estimatedErrorPct,
  };
}

export function buildProductForecasts(params: {
  sales: Sale[];
  products: Product[];
  activeBranchId: string | 'all';
  horizonDays: number;
}): ProductForecast[] {
  const activeSales = getActiveSales(params.sales);
  const historyDays = Math.max(7, getHistorySpanDays(activeSales));
  const midTime = Date.now() - (historyDays / 2) * 86400000;

  return params.products
    .filter((p) => p.active)
    .map((p) => {
      let sold = 0;
      let soldEarly = 0;
      let soldLate = 0;

      activeSales.forEach((s) => {
        const line = s.items.find((it) => it.productId === p.id);
        if (!line) return;
        sold += line.quantity;
        if (new Date(s.createdAt).getTime() <= midTime) soldEarly += line.quantity;
        else soldLate += line.quantity;
      });

      const currentStock = getProductStock(p, params.activeBranchId);
      const dailyVelocity = sold / historyDays;
      const estimatedUnits = Math.round(dailyVelocity * params.horizonDays);
      const coverageDays = dailyVelocity > 0 ? Math.round(currentStock / dailyVelocity) : null;
      const targetBuffer = Math.max(p.minStock, Math.ceil(estimatedUnits * 1.15));
      const suggestedReorderQty = Math.max(0, targetBuffer - currentStock);

      let trend: ProductForecast['trend'] = 'Sin historial';
      if (sold > 0) {
        if (soldLate > soldEarly * 1.15) trend = 'Creciente';
        else if (soldLate < soldEarly * 0.85) trend = 'Decreciente';
        else trend = 'Estable';
      }

      const atRisk = currentStock <= p.minStock || (coverageDays !== null && coverageDays <= Math.min(14, params.horizonDays));
      const confidence: ConfidenceLevel = sold >= 5 ? 'Alta' : sold >= 2 ? 'Media' : 'Baja';

      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        currentStock,
        minStock: p.minStock,
        soldInHistory: sold,
        dailyVelocity,
        estimatedUnits,
        coverageDays,
        suggestedReorderQty,
        trend,
        atRisk,
        confidence,
      };
    })
    .sort((a, b) => Number(b.atRisk) - Number(a.atRisk) || b.estimatedUnits - a.estimatedUnits);
}

export function buildBranchForecasts(params: {
  sales: Sale[];
  branches: Branch[];
  horizonDays: number;
}): BranchForecast[] {
  const activeSales = getActiveSales(params.sales);
  const historyDays = Math.max(7, getHistorySpanDays(activeSales));
  const midTime = Date.now() - (historyDays / 2) * 86400000;

  return params.branches.map((b) => {
    const bSales = activeSales.filter((s) => s.branchId === b.id);
    const historicalTotal = bSales.reduce((s, r) => s + r.total, 0);
    const early = bSales.filter((s) => new Date(s.createdAt).getTime() <= midTime).reduce((s, r) => s + r.total, 0);
    const late = bSales.filter((s) => new Date(s.createdAt).getTime() > midTime).reduce((s, r) => s + r.total, 0);
    const trendRatio = early > 0 ? Math.max(-0.25, Math.min(0.3, (late - early) / early)) : 0;
    const dailyAverage = historicalTotal / historyDays;
    const estimatedTotal = Math.round(dailyAverage * (1 + trendRatio * 0.4) * params.horizonDays);

    const pMap = new Map<string, number>();
    bSales.forEach((s) => s.items.forEach((it) => pMap.set(it.productName, (pMap.get(it.productName) || 0) + it.quantity)));
    const topProduct = Array.from(pMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Sin datos';

    return {
      branchId: b.id,
      branchName: b.name,
      historicalTotal,
      dailyAverage: Math.round(dailyAverage),
      estimatedTotal,
      low: Math.round(estimatedTotal * 0.8),
      high: Math.round(estimatedTotal * 1.2),
      topProduct,
      trendPercent: Math.round(trendRatio * 100),
    };
  });
}
