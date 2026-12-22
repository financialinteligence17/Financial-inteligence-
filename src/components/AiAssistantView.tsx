import { useMemo, useState } from 'react';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import {
  Account,
  AiConversationMessage,
  Branch,
  Company,
  FinancialTransaction,
  PeriodPreset,
  Product,
  ReceivablePayable,
  Sale,
  UserMember,
} from '../types/erp';
import { createId, formatDateTime, getPeriodBounds, getProductStock, isWithinRange } from '../utils/format';
import { ROLE_LABELS } from '../utils/permissions';

interface AiAssistantViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  activeUser: UserMember;
  sales: Sale[];
  transactions: FinancialTransaction[];
  products: Product[];
  accounts: Account[];
  receivablesPayables: ReceivablePayable[];
  messages: AiConversationMessage[];
  onAppendMessage: (msg: AiConversationMessage) => void;
  onClearMessages: () => void;
}

const SUGGESTIONS = [
  '¿Cuánto vendió mi negocio hoy?',
  '¿Cuánto vendí este mes?',
  '¿Cuánto dinero recibí por Nequi y transferencias?',
  '¿Cuál fue mi producto más vendido?',
  '¿Qué productos están agotándose?',
  '¿Cuáles son mis mayores gastos?',
  '¿Cuál es mi utilidad estimada?',
  '¿Qué sucursal vendió más?',
  '¿Cuánto me deben mis clientes y cuánto debo a proveedores?',
];

export function AiAssistantView({
  company,
  branches,
  activeBranchId,
  activeUser,
  sales,
  transactions,
  products,
  accounts,
  receivablesPayables,
  messages,
  onAppendMessage,
  onClearMessages,
}: AiAssistantViewProps) {
  const [question, setQuestion] = useState('');
  const [preset, setPreset] = useState<PeriodPreset>('this_month');
  const [loading, setLoading] = useState(false);

  const bounds = useMemo(() => getPeriodBounds(preset), [preset]);
  const todayBounds = useMemo(() => getPeriodBounds('today'), []);
  const monthBounds = useMemo(() => getPeriodBounds('this_month'), []);

  const buildAuthorizedSnapshot = () => {
    const perms = activeUser.permissions;
    const validSales = sales.filter((s) => s.status !== 'Cancelada');
    const periodSales = validSales.filter((s) => isWithinRange(s.createdAt, bounds.start, bounds.end));
    const todaySales = validSales.filter((s) => isWithinRange(s.createdAt, todayBounds.start, todayBounds.end));
    const monthSales = validSales.filter((s) => isWithinRange(s.createdAt, monthBounds.start, monthBounds.end));
    const periodTx = transactions.filter((t) => isWithinRange(t.createdAt, bounds.start, bounds.end));

    const payByMethod: Record<string, number> = {};
    validSales.forEach((s) => {
      s.payments.forEach((p) => {
        if (p.confirmed && isWithinRange(p.paidAt, bounds.start, bounds.end)) {
          payByMethod[p.method] = (payByMethod[p.method] || 0) + p.amount;
        }
      });
    });

    const prodSalesMap = new Map<string, { name: string; qty: number; revenue: number }>();
    periodSales.forEach((s) => {
      s.items.forEach((it) => {
        const cur = prodSalesMap.get(it.productId) || { name: it.productName, qty: 0, revenue: 0 };
        prodSalesMap.set(it.productId, { name: it.productName, qty: cur.qty + it.quantity, revenue: cur.revenue + it.total });
      });
    });

    const expensesByCategory: Record<string, number> = {};
    periodTx
      .filter((t) => t.kind === 'GASTO')
      .forEach((t) => {
        expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
      });

    const income = periodTx.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const expenses = periodTx.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const costs = periodTx.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);

    return {
      empresa: company.name,
      esDatosDemo: company.isDemoData,
      sucursalFiltro: activeBranchId === 'all' ? 'Todas las sucursales' : branches.find((b) => b.id === activeBranchId)?.name,
      periodoAnalizado: bounds.label,
      ventasHoyTotal: perms.viewSales ? todaySales.reduce((s, r) => s + r.total, 0) : null,
      ventasMesTotal: perms.viewSales ? monthSales.reduce((s, r) => s + r.total, 0) : null,
      ventasPeriodo: perms.viewSales
        ? {
            cantidad: periodSales.length,
            total: periodSales.reduce((s, r) => s + r.total, 0),
          }
        : 'Restringido por permisos del usuario',
      pagosConfirmadosPorMetodo: perms.viewSales ? payByMethod : 'Restringido',
      productosMasVendidos: perms.viewSales
        ? Array.from(prodSalesMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 6)
        : 'Restringido',
      inventarioBajo: products
        .filter((p) => getProductStock(p, activeBranchId) <= p.minStock)
        .map((p) => ({ nombre: p.name, stock: getProductStock(p, activeBranchId), minimo: p.minStock })),
      finanzas: {
        ingresosConfirmados: income,
        gastos: expenses,
        gastosPorCategoria: expensesByCategory,
        costos: perms.viewCosts ? costs : 'Restringido por permisos del usuario',
        utilidadEstimada: perms.viewProfits ? income - costs - expenses : 'Restringido por permisos del usuario',
      },
      cuentasPorCobrar: receivablesPayables
        .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
        .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0),
      cuentasPorPagar: receivablesPayables
        .filter((r) => r.kind === 'CXP' && r.status !== 'Cancelada' && r.status !== 'Pagada')
        .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0),
      saldosCuentas: accounts.map((a) => ({ nombre: a.name, tipo: a.type, saldo: a.balance })),
      ventasPorSucursal: branches.map((b) => ({
        sucursal: b.name,
        total: periodSales.filter((s) => s.branchId === b.id).reduce((s, r) => s + r.total, 0),
        cantidad: periodSales.filter((s) => s.branchId === b.id).length,
      })),
    };
  };

  const askAi = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    onAppendMessage({
      id: createId('msg'),
      role: 'user',
      text: clean,
      periodLabel: bounds.label,
      createdAt: new Date().toISOString(),
    });
    setQuestion('');
    setLoading(true);

    try {
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          contextSnapshot: buildAuthorizedSnapshot(),
          roleName: ROLE_LABELS[activeUser.role],
          periodLabel: bounds.label,
          companyName: company.name,
          currency: company.currency,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        onAppendMessage({
          id: createId('msg'),
          role: 'assistant',
          text: data.error || 'No fue posible completar el análisis en este momento.',
          periodLabel: bounds.label,
          createdAt: new Date().toISOString(),
          isError: true,
        });
      } else {
        onAppendMessage({
          id: createId('msg'),
          role: 'assistant',
          text: data.answer,
          periodLabel: data.periodLabel,
          createdAt: data.generatedAt || new Date().toISOString(),
        });
      }
    } catch {
      onAppendMessage({
        id: createId('msg'),
        role: 'assistant',
        text: 'No se pudo conectar con el servidor de IA. Verifica tu conexión a internet.',
        periodLabel: bounds.label,
        createdAt: new Date().toISOString(),
        isError: true,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Asistente empresarial con datos reales (F5)</p>
          <p className="text-xs text-slate-500">
            Consultando como <strong>{ROLE_LABELS[activeUser.role]}</strong> · Solo accede a módulos autorizados y nunca modifica registros.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PeriodPreset)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="today">Hoy</option>
            <option value="this_week">Esta semana</option>
            <option value="this_month">Este mes</option>
            <option value="last_30_days">Últimos 30 días</option>
            <option value="this_year">Año actual</option>
          </select>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => askAi(s)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 transition-colors hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Conversation Feed */}
      <div className="flex min-h-[380px] flex-col justify-between rounded-xl border border-slate-200 bg-white">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Sparkles className="h-7 w-7 text-[#1D4ED8]" />
              <p className="mt-3 font-display text-sm font-semibold text-slate-900">
                Pregunta sobre las finanzas y operación de {company.name}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                El análisis se ejecuta en el servidor con las cifras reales del período seleccionado y respetando los permisos de tu rol.
              </p>
            </div>
          ) : (
            messages.map((m) => (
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
                <p className={`mt-1.5 font-mono text-[10px] ${m.role === 'user' ? 'text-slate-300' : 'text-slate-400'}`}>
                  {m.periodLabel ? `${m.periodLabel} · ` : ''}
                  {formatDateTime(m.createdAt)}
                </p>
              </div>
            ))
          )}
          {loading && (
            <div className="max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
              Analizando datos autorizados de la empresa...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAi(question);
          }}
          className="flex gap-2 border-t border-slate-200 p-3"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Escribe una pregunta sobre ventas, gastos, inventario o utilidades..."
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            Analizar
          </button>
        </form>
      </div>
    </div>
  );
}
