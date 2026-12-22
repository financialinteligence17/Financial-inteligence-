import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import {
  Account,
  AccountType,
  ArApKind,
  Branch,
  Company,
  FinancialTransaction,
  ModuleId,
  PaymentMethodType,
  PermissionSet,
  Product,
  ReceivablePayable,
  TransactionKind,
} from '../types/erp';
import { formatCurrency, getProductStock, toIsoDateInput } from '../utils/format';
import { Modal } from './Modal';

interface FinanceViewsProps {
  mode: ModuleId;
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
  accounts: Account[];
  transactions: FinancialTransaction[];
  receivablesPayables: ReceivablePayable[];
  products: Product[];
  permissions: PermissionSet;
  onSaveAccount: (payload: Omit<Account, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onRecordTx: (payload: {
    branchId: string;
    accountId: string;
    kind: TransactionKind;
    category: string;
    concept: string;
    amount: number;
    paymentMethod: PaymentMethodType;
    bankName?: string;
    description: string;
    date: string;
  }) => void;
  onCreateArAp: (payload: {
    branchId: string;
    kind: ArApKind;
    thirdPartyName: string;
    concept: string;
    totalAmount: number;
    dueDate: string;
  }) => void;
  onPayArAp: (id: string, amount: number, accountId: string, method: PaymentMethodType, notes: string) => void;
}

export function FinanceViews({
  mode,
  company,
  branches,
  activeBranchId,
  accounts,
  transactions,
  receivablesPayables,
  products,
  permissions,
  onSaveAccount,
  onRecordTx,
  onCreateArAp,
  onPayArAp,
}: FinanceViewsProps) {
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txKind, setTxKind] = useState<TransactionKind>(mode === 'income' ? 'INGRESO' : mode === 'costs' ? 'COSTO' : 'GASTO');
  const [txCategory, setTxCategory] = useState(mode === 'income' ? 'Otros ingresos' : mode === 'costs' ? 'Costo de mercancía' : 'Operación');
  const [txConcept, setTxConcept] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txAccountId, setTxAccountId] = useState(accounts[0]?.id || '');
  const [txMethod, setTxMethod] = useState<PaymentMethodType>('Transferencia');
  const [txDate, setTxDate] = useState(() => toIsoDateInput());
  const [txDesc, setTxDesc] = useState('');

  const [accOpen, setAccOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('Banco');
  const [accBankName, setAccBankName] = useState('');
  const [accBalance, setAccBalance] = useState('0');
  const [accActive, setAccActive] = useState(true);

  const [rpOpen, setRpOpen] = useState(false);
  const [rpParty, setRpParty] = useState('');
  const [rpConcept, setRpConcept] = useState('');
  const [rpTotal, setRpTotal] = useState('');
  const [rpDue, setRpDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return toIsoDateInput(d);
  });

  const [payTarget, setPayTarget] = useState<ReceivablePayable | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccId, setPayAccId] = useState(accounts[0]?.id || '');
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('Transferencia');

  const totals = useMemo(() => {
    const income = transactions.filter((t) => t.kind === 'INGRESO').reduce((s, t) => s + t.amount, 0);
    const expenses = transactions.filter((t) => t.kind === 'GASTO').reduce((s, t) => s + t.amount, 0);
    const costs = transactions.filter((t) => t.kind === 'COSTO').reduce((s, t) => s + t.amount, 0);
    const totalCash = accounts.reduce((s, a) => s + a.balance, 0);
    const cxc = receivablesPayables
      .filter((r) => r.kind === 'CXC' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
    const cxp = receivablesPayables
      .filter((r) => r.kind === 'CXP' && r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);
    const inventoryValue = products.reduce(
      (s, p) => s + getProductStock(p, activeBranchId) * p.purchasePrice,
      0
    );
    const totalAssets = totalCash + cxc + inventoryValue;
    const totalLiabilities = cxp;
    const equity = totalAssets - totalLiabilities;
    return { income, expenses, costs, profit: income - costs - expenses, totalCash, cxc, cxp, inventoryValue, totalAssets, totalLiabilities, equity };
  }, [transactions, accounts, receivablesPayables, products, activeBranchId]);

  const effectiveBranch = activeBranchId === 'all' ? branches[0]?.id || '' : activeBranchId;

  /* ---- CUENTAS ---- */
  if (mode === 'accounts') {
    const openCreateAccount = () => {
      setEditingAccount(null);
      setAccName('');
      setAccType('Banco');
      setAccBankName('');
      setAccBalance('0');
      setAccActive(true);
      setAccOpen(true);
    };

    const openEditAccount = (acc: Account) => {
      setEditingAccount(acc);
      setAccName(acc.name);
      setAccType(acc.type);
      setAccBankName(acc.bankName || '');
      setAccBalance(String(acc.balance));
      setAccActive(acc.active);
      setAccOpen(true);
    };

    const parsedBalance = Number(accBalance);
    const balanceValid = Number.isFinite(parsedBalance);
    const balanceDiff = editingAccount && balanceValid ? parsedBalance - editingAccount.balance : 0;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Cuentas financieras</p>
            <p className="text-xs text-slate-500">
              Saldo consolidado: <strong className="font-mono text-slate-900">{formatCurrency(totals.totalCash, company.currency)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateAccount}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva cuenta
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => (
            <div key={acc.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{acc.type}{acc.bankName ? ` · ${acc.bankName}` : ''}</p>
                  <p className="mt-1 truncate font-display text-base font-semibold text-slate-900">{acc.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openEditAccount(acc)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-[#1D4ED8]"
                  title={`Editar ${acc.name}`}
                >
                  <Pencil className="h-3 w-3" />
                  Editar
                </button>
              </div>
              <p className="mt-4 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                {formatCurrency(acc.balance, acc.currency)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Moneda {acc.currency} · {acc.active ? 'Activa' : 'Inactiva'}</p>
            </div>
          ))}
        </div>

        <Modal
          open={accOpen}
          title={editingAccount ? `Editar ${editingAccount.name}` : 'Crear cuenta financiera'}
          onClose={() => {
            setAccOpen(false);
            setEditingAccount(null);
          }}
          size="sm"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!accName.trim()) return;
              onSaveAccount({
                ...(editingAccount ? { id: editingAccount.id } : {}),
                name: accName.trim(),
                type: accType,
                bankName: accType === 'Banco' && accBankName.trim() ? accBankName.trim() : undefined,
                currency: editingAccount?.currency || company.currency,
                balance: Number.isFinite(parsedBalance) ? parsedBalance : 0,
                active: editingAccount ? accActive : true,
              });
              setAccOpen(false);
              setEditingAccount(null);
              setAccName('');
              setAccBankName('');
              setAccBalance('0');
              setAccActive(true);
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Nombre de la cuenta</label>
              <input
                required
                placeholder="Ej. Caja Principal o Davivienda"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">Tipo de cuenta</label>
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 outline-none focus:border-[#1D4ED8]"
              >
                <option value="Caja">Caja</option>
                <option value="Banco">Banco</option>
                <option value="Nequi">Nequi</option>
                <option value="Otro">Otro</option>
              </select>
            </div>

            {accType === 'Banco' && (
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Banco (opcional)</label>
                <input
                  placeholder="Ej. Bancolombia, Davivienda"
                  value={accBankName}
                  onChange={(e) => setAccBankName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 outline-none focus:border-[#1D4ED8]"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                {editingAccount ? `Saldo actual (${editingAccount.currency})` : `Saldo inicial (${company.currency})`}
              </label>
              <input
                type="number"
                step="any"
                required
                placeholder="0"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-[#1D4ED8]"
              />
              {editingAccount && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Saldo anterior: <span className="font-mono font-medium text-slate-700">{formatCurrency(editingAccount.balance, editingAccount.currency)}</span>
                  {balanceValid && balanceDiff !== 0 && (
                    <span className={`ml-2 font-mono font-semibold ${balanceDiff > 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      ({balanceDiff > 0 ? '+' : ''}{formatCurrency(balanceDiff, editingAccount.currency)})
                    </span>
                  )}
                </p>
              )}
            </div>

            {editingAccount && (
              <label className="flex items-center gap-2 pt-1 text-slate-700">
                <input
                  type="checkbox"
                  checked={accActive}
                  onChange={(e) => setAccActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                />
                <span>Cuenta activa</span>
              </label>
            )}

            <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">
              {editingAccount ? 'Guardar cambios' : 'Guardar cuenta'}
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  /* ---- CUENTAS POR COBRAR / PAGAR ---- */
  if (mode === 'receivables' || mode === 'payables') {
    const kind: ArApKind = mode === 'receivables' ? 'CXC' : 'CXP';
    const items = receivablesPayables.filter((r) => r.kind === kind);
    const pendingSum = items
      .filter((r) => r.status !== 'Cancelada' && r.status !== 'Pagada')
      .reduce((s, r) => s + Math.max(0, r.totalAmount - r.paidAmount), 0);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {kind === 'CXC' ? 'Cuentas por cobrar (Clientes)' : 'Cuentas por pagar (Proveedores)'}
            </p>
            <p className="text-xs text-slate-500">
              Saldo pendiente total:{' '}
              <strong className="font-mono text-slate-900">{formatCurrency(pendingSum, company.currency)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo registro
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Tercero</th>
                <th className="px-4 py-3 font-medium">Concepto</th>
                <th className="px-4 py-3 font-medium">Vencimiento</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Pagado / Total</th>
                <th className="px-4 py-3 text-right font-medium">Saldo</th>
                <th className="px-4 py-3 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Sin registros pendientes.
                  </td>
                </tr>
              ) : (
                items.map((r) => {
                  const balance = Math.max(0, r.totalAmount - r.paidAmount);
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.thirdPartyName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.concept}</td>
                      <td className="px-4 py-3 font-mono text-slate-500">{r.dueDate}</td>
                      <td className="px-4 py-3 font-medium text-slate-700">{r.status}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(r.paidAmount, company.currency)} / {formatCurrency(r.totalAmount, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatCurrency(balance, company.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {balance > 0 && r.status !== 'Cancelada' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(r);
                              setPayAmount(String(balance));
                              setPayAccId(accounts[0]?.id || '');
                            }}
                            className="font-semibold text-blue-700 hover:underline"
                          >
                            Registrar abono
                          </button>
                        ) : (
                          <span className="text-emerald-700">Al día</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Modal open={rpOpen} title={kind === 'CXC' ? 'Nueva cuenta por cobrar' : 'Nueva cuenta por pagar'} onClose={() => setRpOpen(false)} size="sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rpParty.trim() || !(Number(rpTotal) > 0)) return;
              onCreateArAp({
                branchId: effectiveBranch,
                kind,
                thirdPartyName: rpParty.trim(),
                concept: rpConcept.trim() || 'Saldo comercial',
                totalAmount: Number(rpTotal),
                dueDate: rpDue,
              });
              setRpOpen(false);
              setRpParty('');
              setRpConcept('');
              setRpTotal('');
            }}
            className="space-y-3 text-xs"
          >
            <input required placeholder="Nombre del tercero" value={rpParty} onChange={(e) => setRpParty(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
            <input placeholder="Concepto" value={rpConcept} onChange={(e) => setRpConcept(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
            <input type="number" min={1} required placeholder="Valor total" value={rpTotal} onChange={(e) => setRpTotal(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
            <input type="date" value={rpDue} onChange={(e) => setRpDue(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
            <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar</button>
          </form>
        </Modal>

        <Modal open={Boolean(payTarget)} title={`Registrar abono — ${payTarget?.thirdPartyName || ''}`} onClose={() => setPayTarget(null)} size="sm">
          {payTarget && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPayArAp(payTarget.id, Number(payAmount) || 0, payAccId, payMethod, 'Abono registrado');
                setPayTarget(null);
              }}
              className="space-y-3 text-xs"
            >
              <p className="text-slate-600">
                Saldo pendiente: <strong className="font-mono">{formatCurrency(payTarget.totalAmount - payTarget.paidAmount, company.currency)}</strong>
              </p>
              <input type="number" min={1} required value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
              <select value={payAccId} onChange={(e) => setPayAccId(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethodType)} className="w-full rounded-lg border border-slate-200 px-3 py-2">
                <option value="Transferencia">Transferencia</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Nequi">Nequi</option>
                <option value="Tarjeta">Tarjeta</option>
              </select>
              <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Aplicar abono</button>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  /* ---- SALDOS Y PATRIMONIO ---- */
  if (mode === 'equity') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Activos administrativos</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {formatCurrency(totals.totalAssets, company.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Pasivos pendientes (CxP)</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-700">
              {formatCurrency(totals.totalLiabilities, company.currency)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs text-slate-500">Patrimonio estimado</p>
            <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1D4ED8]">
              {formatCurrency(totals.equity, company.currency)}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 text-xs">
          <h2 className="font-display text-sm font-semibold text-slate-900">Composición del balance administrativo</h2>
          <div className="mt-4 divide-y divide-slate-100">
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Dinero en cuentas (Caja, Bancos, Nequi)</span>
              <span className="font-mono font-medium tabular-nums">{formatCurrency(totals.totalCash, company.currency)}</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Cuentas por cobrar a clientes</span>
              <span className="font-mono font-medium tabular-nums">{formatCurrency(totals.cxc, company.currency)}</span>
            </div>
            <div className="flex justify-between py-2.5">
              <span className="text-slate-600">Inventario valorizado al costo</span>
              <span className="font-mono font-medium tabular-nums">
                {permissions.viewCosts ? formatCurrency(totals.inventoryValue, company.currency) : 'Restringido'}
              </span>
            </div>
            <div className="flex justify-between py-2.5 text-amber-800">
              <span>(−) Cuentas por pagar a proveedores</span>
              <span className="font-mono font-medium tabular-nums">−{formatCurrency(totals.totalLiabilities, company.currency)}</span>
            </div>
            <div className="flex justify-between py-3 text-sm font-bold text-slate-900">
              <span>Patrimonio administrativo neto</span>
              <span className="font-mono tabular-nums">{formatCurrency(totals.equity, company.currency)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---- CONTABILIDAD / FINANZAS / INGRESOS / GASTOS / COSTOS / FLUJO DE CAJA ---- */
  const filteredTx = transactions.filter((t) => {
    if (mode === 'income') return t.kind === 'INGRESO';
    if (mode === 'expenses') return t.kind === 'GASTO';
    if (mode === 'costs') return t.kind === 'COSTO';
    return true;
  });

  const runningFlow = (() => {
    const sorted = [...filteredTx].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let acc = 0;
    return sorted.map((t) => {
      acc += t.kind === 'INGRESO' ? t.amount : -t.amount;
      return { ...t, balanceAfter: acc };
    }).reverse();
  })();

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Ingresos</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
            {formatCurrency(totals.income, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Costos</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {permissions.viewCosts ? formatCurrency(totals.costs, company.currency) : 'Restringido'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Gastos</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900">
            {formatCurrency(totals.expenses, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Utilidad estimada</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#1D4ED8]">
            {permissions.viewProfits ? formatCurrency(totals.profit, company.currency) : 'Restringido'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">
          {mode === 'cash_flow' ? 'Flujo de caja acumulado' : 'Movimientos financieros'}
        </p>
        {permissions.manageExpenses && (
          <button
            type="button"
            onClick={() => {
              setTxKind(mode === 'income' ? 'INGRESO' : mode === 'costs' ? 'COSTO' : 'GASTO');
              setTxAccountId(accounts[0]?.id || '');
              setTxModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar movimiento
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Tipo</th>
                <th className="px-4 py-3 font-medium">Categoría / Concepto</th>
                <th className="px-4 py-3 font-medium">Cuenta / Método</th>
                <th className="px-4 py-3 text-right font-medium">Valor</th>
                {mode === 'cash_flow' && <th className="px-4 py-3 text-right font-medium">Saldo flujo</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runningFlow.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Sin movimientos para mostrar.
                  </td>
                </tr>
              ) : (
                runningFlow.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-500">{tx.date}</td>
                    <td className="px-4 py-3 font-medium text-slate-700">{tx.kind}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{tx.concept}</p>
                      <p className="text-[11px] text-slate-500">{tx.category} · {tx.responsibleName}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {tx.accountName} · {tx.paymentMethod}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        tx.kind === 'INGRESO' ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {tx.kind === 'INGRESO' ? '+' : '−'}
                      {formatCurrency(tx.amount, company.currency)}
                    </td>
                    {mode === 'cash_flow' && (
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(tx.balanceAfter, company.currency)}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={txModalOpen} title="Registrar movimiento financiero" onClose={() => setTxModalOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!txConcept.trim() || !(Number(txAmount) > 0)) return;
            onRecordTx({
              branchId: effectiveBranch,
              accountId: txAccountId,
              kind: txKind,
              category: txCategory.trim() || 'General',
              concept: txConcept.trim(),
              amount: Number(txAmount),
              paymentMethod: txMethod,
              description: txDesc.trim(),
              date: txDate,
            });
            setTxModalOpen(false);
            setTxConcept('');
            setTxAmount('');
            setTxDesc('');
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-2 gap-3">
            <select value={txKind} onChange={(e) => setTxKind(e.target.value as TransactionKind)} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="INGRESO">Ingreso</option>
              <option value="GASTO">Gasto</option>
              <option value="COSTO">Costo</option>
            </select>
            <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <input required placeholder="Categoría (ej. Arriendo, Servicios, Publicidad)" value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input required placeholder="Concepto" value={txConcept} onChange={(e) => setTxConcept(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input type="number" min={1} required placeholder={`Valor (${company.currency})`} value={txAmount} onChange={(e) => setTxAmount(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
          <div className="grid grid-cols-2 gap-3">
            <select value={txAccountId} onChange={(e) => setTxAccountId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
            <select value={txMethod} onChange={(e) => setTxMethod(e.target.value as PaymentMethodType)} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="Transferencia">Transferencia</option>
              <option value="Efectivo">Efectivo</option>
              <option value="Nequi">Nequi</option>
              <option value="Tarjeta">Tarjeta</option>
            </select>
          </div>
          <input placeholder="Descripción / observación" value={txDesc} onChange={(e) => setTxDesc(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">
            Guardar movimiento
          </button>
        </form>
      </Modal>
    </div>
  );
}
