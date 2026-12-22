import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  Circle,
  Compass,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  Account,
  Company,
  FinancialTransaction,
  ModuleId,
  Product,
  Sale,
  UserMember,
} from '../types/erp';
import { formatCurrency } from '../utils/format';
import { getActiveSales } from '../utils/intelligenceEngine';
import { ROLE_LABELS } from '../utils/permissions';

interface AnalysisAiGuideViewProps {
  company: Company;
  activeUser: UserMember;
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  accounts: Account[];
  onNavigate: (module: ModuleId) => void;
}

type HubTab = 'evaluador' | 'chat' | 'guia';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const GUIDE_STORAGE_KEY = 'fi_analysis_guide_done_v1';

const ANALYSIS_STEPS: Array<{
  id: string;
  title: string;
  module: ModuleId;
  where: string;
  howTo: string[];
  outcome: string;
}> = [
  {
    id: 'resumen',
    title: '1. Resumen inteligente',
    module: 'business_intelligence',
    where: 'ANÁLISIS → Inteligencia empresarial → Resumen inteligente',
    howTo: [
      'Elige el período (Diario, Semanal, Mensual, Trimestral, Anual o Personalizado).',
      'Revisa las tarjetas de ventas, rentabilidad estimada, gastos y liquidez.',
      'Lee las observaciones automáticas generadas con tus datos reales.',
    ],
    outcome: 'Entiendes en 30 segundos cómo está funcionando tu negocio hoy.',
  },
  {
    id: 'oportunidades',
    title: '2. Oportunidades y alertas',
    module: 'business_intelligence',
    where: 'ANÁLISIS → Inteligencia empresarial → Oportunidades',
    howTo: [
      'Abre cada tarjeta de oportunidad o alerta detectada.',
      'Verifica qué datos respaldan la observación y su nivel de confianza.',
      'Usa el botón de acción para saltar a Predicción, Simulador o Inventario.',
    ],
    outcome: 'Identificas acciones concretas para ganar más o evitar pérdidas.',
  },
  {
    id: 'salud',
    title: '3. Salud empresarial (Health Score 0–100)',
    module: 'business_intelligence',
    where: 'ANÁLISIS → Inteligencia empresarial → Salud empresarial',
    howTo: [
      'Consulta tu puntuación global de 0 a 100 (o "Información insuficiente" si faltan datos).',
      'Revisa las 7 barras por separado: liquidez, rentabilidad, ventas, gastos, inventario, cartera y estabilidad.',
      'Enfócate primero en mejorar el indicador con el puntaje más bajo.',
    ],
    outcome: 'Sabes exactamente qué área financiera necesita refuerzo.',
  },
  {
    id: 'asistente',
    title: '4. Asistente IA y Evaluador de productos',
    module: 'analysis_ai',
    where: 'ANÁLISIS → Asistente IA y Guía',
    howTo: [
      'En "Evaluador de producto", ingresa costo, precio de venta y unidades diarias.',
      'Revisa la utilidad proyectada a 1 día, 5 días, 1 semana, 1 mes y 1 año.',
      'Pulsa "Analizar ventajas y desventajas con IA" o usa el "Chat IA" para preguntar de todo.',
    ],
    outcome: 'Validas si un nuevo producto o idea vale la pena antes de invertir.',
  },
  {
    id: 'informe',
    title: '5. Informe imprimible y Excel',
    module: 'business_intelligence',
    where: 'ANÁLISIS → Inteligencia empresarial → Informe imprimible',
    howTo: [
      'Selecciona el rango de fechas que deseas reportar.',
      'Haz clic en "Descargar Excel" para trabajar con los datos en hoja de cálculo.',
      'Haz clic en "Imprimir / Guardar PDF" para obtener un informe limpio con tu logo.',
    ],
    outcome: 'Tienes un reporte profesional listo para guardar o compartir.',
  },
  {
    id: 'prediccion',
    title: '6. Predicción de ventas',
    module: 'sales_prediction',
    where: 'ANÁLISIS → Predicción de ventas',
    howTo: [
      'Elige el horizonte: próximo día, 7d, 15d, 30d, 3, 6 o 12 meses.',
      'Compara la línea azul (ventas reales) contra la línea verde punteada (proyección con rango).',
      'Activa "Mostrar solo en riesgo" para ver qué productos conviene reponer.',
    ],
    outcome: 'Anticipas la demanda y evitas quedarte sin mercancía clave.',
  },
  {
    id: 'simulador',
    title: '7. Simulador de decisiones (Sandbox)',
    module: 'business_simulator',
    where: 'ANÁLISIS → Simulador empresarial',
    howTo: [
      'Elige qué probar: Precios, Gastos, Contratación, Inventario o Crecimiento.',
      'Mueve los deslizadores y revisa el Comparador (Actual vs. Conservador, Moderado y Optimista).',
      'Guarda tu escenario favorito para consultarlo después sin tocar datos reales.',
    ],
    outcome: 'Tomas decisiones estratégicas sabiendo su impacto estimado antes de actuar.',
  },
];

const QUICK_PROMPTS = [
  'Quiero implementar un producto que me cuesta $15.000 y venderlo en $32.000 vendiendo 4 diarios: ¿qué ventajas, desventajas y utilidad tendría en 1 día, 5 días, 1 semana, 1 mes y 1 año?',
  '¿Cómo puedo aumentar mis ventas este mes sin subir mucho mis gastos?',
  '¿Qué ventajas y desventajas tiene dar crédito a mis clientes?',
  '¿Dónde debería enfocarme primero según los números reales de mi empresa?',
];

export function AnalysisAiGuideView({
  company,
  activeUser,
  sales,
  transactions,
  products,
  accounts,
  onNavigate,
}: AnalysisAiGuideViewProps) {
  const [tab, setTab] = useState<HubTab>('evaluador');
  const [productName, setProductName] = useState('Producto nuevo');
  const [unitCost, setUnitCost] = useState(15000);
  const [salePrice, setSalePrice] = useState(32000);
  const [extraCostPerUnit, setExtraCostPerUnit] = useState(1500);
  const [unitsPerDay, setUnitsPerDay] = useState(4);
  const [initialStockUnits, setInitialStockUnits] = useState(50);

  const [evalAiLoading, setEvalAiLoading] = useState(false);
  const [evalAiReply, setEvalAiReply] = useState('');

  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);

  const [doneSteps, setDoneSteps] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(GUIDE_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(GUIDE_STORAGE_KEY, JSON.stringify(doneSteps));
    } catch {
      // ignore storage errors
    }
  }, [doneSteps]);

  const toggleStep = (id: string) => {
    setDoneSteps((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const companyContext = useMemo(() => {
    const active = getActiveSales(sales);
    return {
      empresa: company.name,
      cantidadVentasReales: active.length,
      totalVentasReales: active.reduce((s, r) => s + r.total, 0),
      totalProductosEnCatalogo: products.length,
      saldoCuentas: accounts.reduce((s, a) => s + a.balance, 0),
      gastosRegistrados: transactions.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0),
      ingresosRegistrados: transactions.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0),
    };
  }, [company.name, sales, transactions, products.length, accounts]);

  const metrics = useMemo(() => {
    const totalUnitCost = Math.max(0, unitCost) + Math.max(0, extraCostPerUnit);
    const unitProfit = salePrice - totalUnitCost;
    const marginPct = salePrice > 0 ? (unitProfit / salePrice) * 100 : 0;
    const roiPct = totalUnitCost > 0 ? (unitProfit / totalUnitCost) * 100 : 0;
    const initialInvestment = Math.max(0, unitCost) * Math.max(0, initialStockUnits);
    const breakEvenUnits = salePrice > 0 && unitProfit > 0 ? Math.ceil(initialInvestment / unitProfit) : null;
    const breakEvenDays = breakEvenUnits !== null && unitsPerDay > 0 ? Math.ceil(breakEvenUnits / unitsPerDay) : null;

    const horizons = [
      { key: '1d', label: '1 día', days: 1 },
      { key: '5d', label: '5 días', days: 5 },
      { key: '7d', label: '1 semana', days: 7 },
      { key: '30d', label: '1 mes (30d)', days: 30 },
      { key: '365d', label: '1 año (365d)', days: 365 },
    ].map((h) => {
      const units = Math.max(0, unitsPerDay) * h.days;
      const revenue = units * salePrice;
      const cost = units * totalUnitCost;
      const profit = revenue - cost;
      return { ...h, units, revenue, cost, profit };
    });

    const pros: string[] = [];
    const cons: string[] = [];

    if (marginPct >= 40) pros.push(`Excelente margen bruto (${marginPct.toFixed(1)}%), te da espacio para promociones o descuentos.`);
    else if (marginPct >= 20) pros.push(`Margen saludable (${marginPct.toFixed(1)}%), rentable si mantienes rotación constante.`);
    else if (marginPct > 0) cons.push(`Margen ajustado (${marginPct.toFixed(1)}%), cualquier imprevisto reduce tu ganancia.`);
    else cons.push('El precio de venta no cubre el costo total por unidad: generarías pérdida.');

    if (breakEvenDays !== null && breakEvenDays <= 15) {
      pros.push(`Recuperas la inversión inicial del lote en aprox. ${breakEvenDays} día(s) al ritmo estimado.`);
    } else if (breakEvenDays !== null && breakEvenDays > 45) {
      cons.push(`El capital invertido tardaría aprox. ${breakEvenDays} días en recuperarse; evalúa un lote menor.`);
    }

    if (initialInvestment > companyContext.saldoCuentas && companyContext.saldoCuentas > 0) {
      cons.push('La inversión inicial supera el saldo actual registrado en tus cuentas.');
    } else if (initialInvestment > 0 && companyContext.saldoCuentas > 0) {
      pros.push('La compra inicial cabe dentro de la liquidez actual registrada en tus cuentas.');
    }

    if (extraCostPerUnit === 0) {
      cons.push('No incluiste empaque, envío o comisión por unidad; considera sumarlo.');
    }

    if (pros.length === 0) pros.push('Sirve como prueba controlada si validas primero con pocas unidades.');

    return { totalUnitCost, unitProfit, marginPct, roiPct, initialInvestment, breakEvenUnits, breakEvenDays, horizons, pros, cons };
  }, [unitCost, extraCostPerUnit, salePrice, unitsPerDay, initialStockUnits, companyContext.saldoCuentas]);

  const askProductAi = async () => {
    if (evalAiLoading) return;
    setEvalAiLoading(true);
    setEvalAiReply('');
    try {
      const prompt = `Evalúa la idea de implementar este nuevo producto (cálculo hipotético):
- Producto: ${productName || 'Nuevo producto'}
- Costo de compra: ${formatCurrency(unitCost, company.currency)}
- Gasto extra por unidad (empaque/envío): ${formatCurrency(extraCostPerUnit, company.currency)}
- Precio de venta planeado: ${formatCurrency(salePrice, company.currency)}
- Unidades estimadas por día: ${unitsPerDay}
- Lote inicial: ${initialStockUnits} unidades (inversión ${formatCurrency(metrics.initialInvestment, company.currency)})
- Utilidad estimada: ${metrics.horizons.map((h) => `${h.label}: ${formatCurrency(h.profit, company.currency)}`).join(' | ')}

Dime claramente: 1) ¿Vale la pena implementarlo? 2) Ventajas principales. 3) Desventajas y riesgos. 4) Consejos prácticos. Aclara que son estimaciones.`;

      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'advisor',
          question: prompt,
          contextSnapshot: { empresa: companyContext, evaluacionProducto: metrics },
          roleName: ROLE_LABELS[activeUser.role],
          periodLabel: 'Evaluación hipotética de producto',
          companyName: company.name,
          currency: company.currency,
        }),
      });
      const data = await res.json();
      setEvalAiReply(res.ok ? data.answer : data.error || 'No se pudo consultar la IA.');
    } catch {
      setEvalAiReply('Sin conexión con el servidor de IA.');
    } finally {
      setEvalAiLoading(false);
    }
  };

  const sendOpenChat = async (text: string) => {
    const clean = text.trim();
    if (!clean || chatLoading) return;
    setChatMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: clean }]);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'advisor',
          question: clean,
          contextSnapshot: companyContext,
          roleName: ROLE_LABELS[activeUser.role],
          periodLabel: 'Asesoría empresarial y proyecciones',
          companyName: company.name,
          currency: company.currency,
        }),
      });
      const data = await res.json();
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.ok ? data.answer : data.error || 'No se pudo obtener respuesta.',
          isError: !res.ok,
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: 'No se pudo conectar con el servidor de IA.', isError: true },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const maxBar = Math.max(1, ...metrics.horizons.map((h) => Math.abs(h.profit)));
  const progressPct = Math.round((doneSteps.length / ANALYSIS_STEPS.length) * 100);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-slate-900">Asistente IA, Evaluador de Productos y Guía</h2>
            <p className="text-xs text-slate-500">
              Calcula utilidades a 1 día, 5 días, 1 semana, 1 mes y 1 año, pregunta de todo y sigue la guía paso a paso.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs font-medium">
          {[
            { id: 'evaluador' as const, label: 'Evaluador de producto', icon: Calculator },
            { id: 'chat' as const, label: 'Chat IA (pregunta de todo)', icon: Sparkles },
            { id: 'guia' as const, label: `Guía paso a paso (${doneSteps.length}/${ANALYSIS_STEPS.length})`, icon: Compass },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 transition-colors ${
                  active ? 'bg-[#0F1D32] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'evaluador' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-5 text-xs shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-5">
              <h3 className="font-display text-sm font-bold text-slate-900">¿Qué producto quieres probar?</h3>
              <div>
                <label className="font-medium text-slate-700">Nombre del producto o idea</label>
                <input
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700">Costo unitario ({company.currency})</label>
                  <input type="number" min={0} value={unitCost} onChange={(e) => setUnitCost(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
                </div>
                <div>
                  <label className="font-medium text-slate-700">Precio de venta ({company.currency})</label>
                  <input type="number" min={0} value={salePrice} onChange={(e) => setSalePrice(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-medium text-slate-700">Extra/ud.</label>
                  <input type="number" min={0} value={extraCostPerUnit} onChange={(e) => setExtraCostPerUnit(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums" />
                </div>
                <div>
                  <label className="font-medium text-slate-700">Uds. / día</label>
                  <input type="number" min={0} value={unitsPerDay} onChange={(e) => setUnitsPerDay(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums" />
                </div>
                <div>
                  <label className="font-medium text-slate-700">Lote inicial</label>
                  <input type="number" min={0} value={initialStockUnits} onChange={(e) => setInitialStockUnits(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[10px] text-slate-500">Ganancia/ud.</p>
                  <p className={`font-mono text-xs font-bold ${metrics.unitProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {formatCurrency(metrics.unitProfit, company.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">Margen</p>
                  <p className="font-mono text-xs font-bold text-[#1D4ED8]">{metrics.marginPct.toFixed(1)}%</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">ROI</p>
                  <p className="font-mono text-xs font-bold text-slate-900">{metrics.roiPct.toFixed(1)}%</p>
                </div>
              </div>
              <button
                type="button"
                disabled={evalAiLoading}
                onClick={askProductAi}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {evalAiLoading ? 'Analizando con IA...' : 'Analizar ventajas y desventajas con IA'}
              </button>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {metrics.horizons.map((h) => (
                  <div
                    key={h.key}
                    className={`rounded-2xl border p-3.5 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                      h.key === '30d' || h.key === '365d' ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200/90 bg-white'
                    }`}
                  >
                    <p className="font-semibold text-slate-700">{h.label}</p>
                    <p className={`mt-1.5 font-mono text-sm font-bold tabular-nums ${h.profit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {formatCurrency(h.profit, company.currency)}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-500 tabular-nums">{h.units} uds.</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <h3 className="font-display text-sm font-semibold text-slate-900">Utilidad proyectada acumulada</h3>
                <div className="mt-4 space-y-2.5 text-xs">
                  {metrics.horizons.map((h) => (
                    <div key={h.key} className="flex items-center gap-3">
                      <span className="w-24 shrink-0 font-medium text-slate-700">{h.label}</span>
                      <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${h.profit >= 0 ? 'bg-[#1D4ED8]' : 'bg-red-500'}`}
                          style={{ width: `${Math.max(2, Math.round((Math.abs(h.profit) / maxBar) * 100))}%` }}
                        />
                      </div>
                      <span className="w-28 shrink-0 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-900">
                        {formatCurrency(h.revenue, company.currency)} ing.
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
                  <h4 className="flex items-center gap-1.5 font-display font-bold text-emerald-900">
                    <ThumbsUp className="h-4 w-4 text-emerald-700" /> Ventajas detectadas
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-emerald-900/90">
                    {metrics.pros.map((p, i) => <li key={i}>• {p}</li>)}
                  </ul>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 text-xs">
                  <h4 className="flex items-center gap-1.5 font-display font-bold text-amber-900">
                    <ThumbsDown className="h-4 w-4 text-amber-700" /> Desventajas / qué revisar
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-amber-900/90">
                    {metrics.cons.map((c, i) => <li key={i}>• {c}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {evalAiReply && (
            <div className="rounded-2xl border border-blue-200 bg-white p-5 text-xs leading-relaxed text-slate-800 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
              <p className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold text-[#1D4ED8]">
                <Sparkles className="h-4 w-4" /> Opinión estratégica de la IA
              </p>
              <div className="whitespace-pre-wrap">{evalAiReply}</div>
            </div>
          )}
        </div>
      )}

      {tab === 'chat' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={chatLoading}
                onClick={() => sendOpenChat(q)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-700 hover:border-blue-400 hover:text-[#1D4ED8] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
          <div className="flex min-h-[380px] flex-col justify-between rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <p className="text-xs font-semibold text-slate-700">Asesor abierto ({company.name})</p>
              {chatMessages.length > 0 && (
                <button type="button" onClick={() => setChatMessages([])} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600">
                  <Trash2 className="h-3.5 w-3.5" /> Limpiar
                </button>
              )}
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {chatMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Bot className="h-8 w-8 text-[#1D4ED8]" />
                  <p className="mt-2 font-display text-sm font-bold text-slate-900">Pregúntame lo que necesites</p>
                </div>
              ) : (
                chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-3xl rounded-xl px-4 py-3 text-xs leading-relaxed ${
                      m.role === 'user' ? 'ml-auto bg-[#0F1D32] text-white' : m.isError ? 'border border-red-200 bg-red-50 text-red-800' : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                ))
              )}
              {chatLoading && <div className="max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">Analizando...</div>}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendOpenChat(chatInput);
              }}
              className="flex gap-2 border-t border-slate-200 p-3"
            >
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Escribe tu pregunta..." className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none" />
              <button type="submit" disabled={chatLoading || !chatInput.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45">
                <Send className="h-3.5 w-3.5" /> Enviar
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === 'guia' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">Ruta paso a paso de la sección ANÁLISIS</h3>
              <span className="font-mono text-xs font-bold text-[#1D4ED8]">{progressPct}% completado</span>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[#1D4ED8] transition-all" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ANALYSIS_STEPS.map((step) => {
              const checked = doneSteps.includes(step.id);
              return (
                <div
                  key={step.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 text-xs ${
                    checked ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200/90 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
                  }`}
                >
                  <div>
                    <button type="button" onClick={() => toggleStep(step.id)} className="flex items-center gap-2 text-left">
                      {checked ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <Circle className="h-5 w-5 shrink-0 text-slate-300" />}
                      <span className={`font-display text-sm font-bold ${checked ? 'text-emerald-900' : 'text-slate-900'}`}>{step.title}</span>
                    </button>
                    <p className="mt-1.5 text-[11px] font-medium text-[#1D4ED8]">{step.where}</p>
                    <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-slate-700">
                      {step.howTo.map((line, i) => <li key={i}>{line}</li>)}
                    </ol>
                    <p className="mt-3 rounded-lg bg-slate-100/80 px-3 py-2 text-[11px] text-slate-600">
                      <strong>Resultado:</strong> {step.outcome}
                    </p>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button type="button" onClick={() => onNavigate(step.module)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F1D32] px-3.5 py-2 font-medium text-white hover:bg-slate-800">
                      Abrir sección <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
