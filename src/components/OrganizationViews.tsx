import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Account,
  Branch,
  Company,
  Customer,
  Employee,
  EmployeeExpense,
  EmployeeExpenseConcept,
  LoyaltyPointTransaction,
  PaymentMethodType,
  PermissionSet,
  RoleKey,
  Sale,
  UserMember,
} from '../types/erp';
import { formatCurrency, formatShortDate, toIsoDateInput } from '../utils/format';
import { PERMISSION_LABELS, ROLE_LABELS, getDefaultPermissionsForRole } from '../utils/permissions';
import { Modal } from './Modal';

/* ===================== CLIENTES Y FIDELIZACIÓN ===================== */
interface CustomersViewProps {
  company: Company;
  customers: Customer[];
  sales: Sale[];
  loyaltyTransactions?: LoyaltyPointTransaction[];
  onSaveCustomer: (payload: Omit<Customer, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onAdjustPoints?: (customerId: string, type: 'ACUMULACION' | 'CANJE' | 'AJUSTE', points: number, reason: string) => void;
  onUpdateCompany?: (patch: Partial<Company>) => void;
}

export function CustomersView({
  company,
  customers,
  sales,
  loyaltyTransactions = [],
  onSaveCustomer,
  onAdjustPoints,
  onUpdateCompany,
}: CustomersViewProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [pointsModal, setPointsModal] = useState<Customer | null>(null);
  const [pointsType, setPointsType] = useState<'CANJE' | 'ACUMULACION' | 'AJUSTE'>('CANJE');
  const [pointsAmount, setPointsAmount] = useState('10');
  const [pointsReason, setPointsReason] = useState('Canje de recompensa');
  const [configOpen, setConfigOpen] = useState(false);
  const [segmentFilter, setSegmentFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    name: '',
    identification: '',
    phone: '',
    email: '',
    address: '',
    notes: '',
    birthday: '',
    segment: 'Nuevo' as NonNullable<Customer['segment']>,
  });
  const [loyaltyCfg, setLoyaltyCfg] = useState({
    loyaltyCurrencyUnit: company.loyaltyCurrencyUnit ?? 10000,
    loyaltyPointsPerAmount: company.loyaltyPointsPerAmount ?? 1,
    loyaltyRewardThreshold: company.loyaltyRewardThreshold ?? 50,
    loyaltyRewardValue: company.loyaltyRewardValue ?? 10000,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', identification: '', phone: '', email: '', address: '', notes: '', birthday: '', segment: 'Nuevo' });
    setOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name,
      identification: c.identification,
      phone: c.phone,
      email: c.email,
      address: c.address,
      notes: c.notes,
      birthday: c.birthday || '',
      segment: c.segment || 'Ocasional',
    });
    setOpen(true);
  };

  const customerStats = (c: Customer) => {
    const cSales = sales.filter((s) => s.customerId === c.id && s.status !== 'Cancelada');
    const total = cSales.reduce((s, r) => s + r.total, 0);
    const paid = cSales.reduce((s, r) => s + r.amountPaid, 0);
    const lastSale = cSales.length > 0 ? [...cSales].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : null;
    const prodCounts = new Map<string, number>();
    cSales.forEach((s) =>
      s.items.forEach((it) => prodCounts.set(it.productName, (prodCounts.get(it.productName) || 0) + it.quantity))
    );
    const favProd = Array.from(prodCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    const autoSegment: NonNullable<Customer['segment']> =
      c.segment || (cSales.length >= 5 ? 'VIP' : cSales.length >= 2 ? 'Frecuente' : cSales.length === 1 ? 'Ocasional' : 'Nuevo');
    return { count: cSales.length, total, pending: Math.max(0, total - paid), lastDate: lastSale?.createdAt || null, favProd, autoSegment };
  };

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    const st = customerStats(c);
    const matchesQ = !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.phone.includes(q);
    const matchesSeg = segmentFilter === 'all' || st.autoSegment === segmentFilter;
    return matchesQ && matchesSeg;
  });

  const totalPoints = customers.reduce((s, c) => s + (c.pointsBalance || 0), 0);
  const rewardReady = customers.filter((c) => (c.pointsBalance || 0) >= (company.loyaltyRewardThreshold ?? 50)).length;

  return (
    <div className="space-y-4">
      {/* Loyalty KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Clientes registrados</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900">{customers.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Puntos acumulados en circulación</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#1D4ED8]">{totalPoints} pts</p>
          <p className="text-[11px] text-slate-400">
            Regla: {company.loyaltyPointsPerAmount ?? 1} pt por cada {formatCurrency(company.loyaltyCurrencyUnit ?? 10000, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Listos para recompensa</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">{rewardReady}</p>
          <p className="text-[11px] text-slate-400">
            Meta: {company.loyaltyRewardThreshold ?? 50} pts → {formatCurrency(company.loyaltyRewardValue ?? 10000, company.currency)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente..."
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
          />
          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Todos los segmentos</option>
            <option value="VIP">VIP</option>
            <option value="Frecuente">Frecuente</option>
            <option value="Ocasional">Ocasional</option>
            <option value="Nuevo">Nuevo</option>
            <option value="Inactivo">Inactivo</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {onUpdateCompany && (
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reglas de puntos
            </button>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo cliente
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Cliente / Segmento</th>
                <th className="px-4 py-3 font-medium">Contacto / Cumpleaños</th>
                <th className="px-4 py-3 font-medium">Producto favorito</th>
                <th className="px-4 py-3 text-right font-medium">Compras / Última</th>
                <th className="px-4 py-3 text-right font-medium">Puntos</th>
                <th className="px-4 py-3 text-right font-medium">Total comprado</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Sin clientes para este filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const st = customerStats(c);
                  const pts = c.pointsBalance || 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{c.name}</p>
                        <p className="text-[11px] text-slate-500">
                          <span className="font-semibold text-blue-700">{st.autoSegment}</span>
                          {c.identification ? ` · ${c.identification}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <p>{c.phone || '—'} · {c.email || '—'}</p>
                        {c.birthday && <p className="text-[11px] text-slate-400">Cumple: {c.birthday}</p>}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{st.favProd}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <p>{st.count}</p>
                        <p className="text-[10px] text-slate-400">{st.lastDate ? formatShortDate(st.lastDate) : 'Sin compras'}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#1D4ED8]">
                        {pts} pts
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        <p>{formatCurrency(st.total, company.currency)}</p>
                        {st.pending > 0 && (
                          <p className="text-[10px] text-amber-700">Pend: {formatCurrency(st.pending, company.currency)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        {onAdjustPoints && (
                          <button
                            type="button"
                            onClick={() => {
                              setPointsModal(c);
                              setPointsType('CANJE');
                              setPointsAmount('10');
                              setPointsReason('Canje de recompensa');
                            }}
                            className="font-medium text-emerald-700 hover:underline"
                          >
                            Puntos
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="font-medium text-blue-700 hover:underline"
                        >
                          Editar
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

      {/* Historial de puntos */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">
          Historial de puntos y fidelización ({loyaltyTransactions.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">Fecha</th>
                <th className="px-4 py-2 font-medium">Cliente</th>
                <th className="px-4 py-2 font-medium">Tipo</th>
                <th className="px-4 py-2 font-medium">Motivo</th>
                <th className="px-4 py-2 text-right font-medium">Puntos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loyaltyTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    Los puntos se acumularán automáticamente al registrar ventas con cliente.
                  </td>
                </tr>
              ) : (
                loyaltyTransactions.slice(0, 20).map((lt) => (
                  <tr key={lt.id}>
                    <td className="px-4 py-2 font-mono text-slate-500">{formatShortDate(lt.createdAt)}</td>
                    <td className="px-4 py-2 font-medium text-slate-900">{lt.customerName}</td>
                    <td className="px-4 py-2 text-slate-700">{lt.type}</td>
                    <td className="px-4 py-2 text-slate-600">{lt.reason}</td>
                    <td className={`px-4 py-2 text-right font-mono font-semibold ${lt.points >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                      {lt.points >= 0 ? '+' : ''}{lt.points}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear/Editar Cliente */}
      <Modal open={open} title={editing ? 'Editar cliente' : 'Nuevo cliente'} onClose={() => setOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            onSaveCustomer({
              id: editing?.id,
              ...form,
              pointsBalance: editing?.pointsBalance ?? 0,
              active: true,
            });
            setOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre completo o empresa" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Identificación opcional" value={form.identification} onChange={(e) => setForm({ ...form, identification: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input placeholder="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input placeholder="Correo electrónico" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input type="date" title="Cumpleaños opcional" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Dirección" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value as NonNullable<Customer['segment']> })} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="Nuevo">Segmento: Nuevo</option>
              <option value="Ocasional">Segmento: Ocasional</option>
              <option value="Frecuente">Segmento: Frecuente</option>
              <option value="VIP">Segmento: VIP</option>
              <option value="Inactivo">Segmento: Inactivo</option>
            </select>
          </div>
          <textarea placeholder="Observaciones" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar cliente</button>
        </form>
      </Modal>

      {/* Modal Ajustar/Canjear Puntos */}
      <Modal open={Boolean(pointsModal)} title={`Puntos de ${pointsModal?.name || ''}`} subtitle={`Saldo actual: ${pointsModal?.pointsBalance || 0} pts`} onClose={() => setPointsModal(null)} size="sm">
        {pointsModal && onAdjustPoints && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onAdjustPoints(pointsModal.id, pointsType, Math.abs(Number(pointsAmount) || 0), pointsReason);
              setPointsModal(null);
            }}
            className="space-y-3 text-xs"
          >
            <select value={pointsType} onChange={(e) => setPointsType(e.target.value as 'CANJE' | 'ACUMULACION' | 'AJUSTE')} className="w-full rounded-lg border border-slate-200 px-3 py-2">
              <option value="CANJE">Canjear recompensa (restar)</option>
              <option value="ACUMULACION">Sumar puntos</option>
              <option value="AJUSTE">Ajuste manual (sumar)</option>
            </select>
            <input type="number" min={1} required value={pointsAmount} onChange={(e) => setPointsAmount(e.target.value)} placeholder="Cantidad de puntos" className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
            <input required value={pointsReason} onChange={(e) => setPointsReason(e.target.value)} placeholder="Motivo" className="w-full rounded-lg border border-slate-200 px-3 py-2" />
            <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Aplicar movimiento</button>
          </form>
        )}
      </Modal>

      {/* Modal Configurar Reglas de Puntos */}
      <Modal open={configOpen} title="Reglas de fidelización" subtitle="Define cómo acumulan puntos los clientes al pagar ventas." onClose={() => setConfigOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateCompany?.(loyaltyCfg);
            setConfigOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="font-medium text-slate-700">Monto por cada ciclo ({company.currency})</label>
            <input type="number" min={100} value={loyaltyCfg.loyaltyCurrencyUnit} onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, loyaltyCurrencyUnit: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Puntos otorgados por ciclo</label>
            <input type="number" min={1} value={loyaltyCfg.loyaltyPointsPerAmount} onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, loyaltyPointsPerAmount: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Puntos mínimos para recompensa</label>
            <input type="number" min={1} value={loyaltyCfg.loyaltyRewardThreshold} onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, loyaltyRewardThreshold: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          </div>
          <div>
            <label className="font-medium text-slate-700">Valor sugerido de la recompensa ({company.currency})</label>
            <input type="number" min={0} value={loyaltyCfg.loyaltyRewardValue} onChange={(e) => setLoyaltyCfg({ ...loyaltyCfg, loyaltyRewardValue: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono" />
          </div>
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar reglas</button>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== SUCURSALES ===================== */
interface BranchesViewProps {
  company: Company;
  branches: Branch[];
  sales: Sale[];
  onSaveBranch: (payload: Omit<Branch, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
}

export function BranchesView({ company, branches, sales, onSaveBranch }: BranchesViewProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', phone: '', managerName: '' });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">Sucursales y comparación</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva sucursal
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {branches.map((b) => {
          const bSales = sales.filter((s) => s.branchId === b.id && s.status !== 'Cancelada');
          const revenue = bSales.reduce((s, r) => s + r.total, 0);
          return (
            <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">{b.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{b.address || 'Sin dirección'} · {b.phone || '—'}</p>
                </div>
                <span className="text-xs font-medium text-emerald-700">{b.active ? 'Activa' : 'Inactiva'}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
                <div>
                  <p className="text-slate-500">Responsable</p>
                  <p className="mt-0.5 font-medium text-slate-800">{b.managerName || 'Sin asignar'}</p>
                </div>
                <div className="text-right">
                  <p className="text-slate-500">Ventas ({bSales.length})</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(revenue, company.currency)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={open} title="Nueva sucursal" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            onSaveBranch({ ...form, active: true });
            setOpen(false);
            setForm({ name: '', address: '', phone: '', managerName: '' });
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre de la sucursal" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input placeholder="Dirección" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input placeholder="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input placeholder="Responsable" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar sucursal</button>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== USUARIOS E INTEGRANTES ===================== */
interface UsersViewProps {
  users: UserMember[];
  branches: Branch[];
  activePermissions: PermissionSet;
  onSaveUser: (payload: {
    id?: string;
    name: string;
    email: string;
    role: RoleKey;
    branchId: string | 'all';
    active: boolean;
    permissions: PermissionSet;
  }) => void;
}

export function UsersView({ users, branches, activePermissions, onSaveUser }: UsersViewProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<UserMember | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleKey>(RoleKey.SELLER);
  const [branchId, setBranchId] = useState<string | 'all'>('all');
  const [perms, setPerms] = useState<PermissionSet>(getDefaultPermissionsForRole(RoleKey.SELLER));

  const openEdit = (u?: UserMember) => {
    if (u) {
      setEditing(u);
      setName(u.name);
      setEmail(u.email);
      setRole(u.role);
      setBranchId(u.branchId);
      setPerms({ ...u.permissions });
    } else {
      setEditing(null);
      setName('');
      setEmail('');
      setRole(RoleKey.SELLER);
      setBranchId('all');
      setPerms(getDefaultPermissionsForRole(RoleKey.SELLER));
    }
    setOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Usuarios, roles y permisos</p>
          <p className="text-xs text-slate-500">
            Cambia el usuario activo desde la barra superior para comprobar cómo se restringen costos, utilidades e informes.
          </p>
        </div>
        {activePermissions.manageUsers && (
          <button
            type="button"
            onClick={() => openEdit()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo integrante
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Integrante</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium">Sucursal</th>
              <th className="px-4 py-3 font-medium">Permisos activos</th>
              <th className="px-4 py-3 text-right font-medium">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const count = Object.values(u.permissions).filter(Boolean).length;
              return (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{u.name}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{ROLE_LABELS[u.role]}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {u.branchId === 'all' ? 'Todas' : branches.find((b) => b.id === u.branchId)?.name || 'Sucursal'}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-slate-600">{count} / 12</td>
                  <td className="px-4 py-3 text-right">
                    {activePermissions.manageUsers ? (
                      <button type="button" onClick={() => openEdit(u)} className="font-medium text-blue-700 hover:underline">
                        Configurar
                      </button>
                    ) : (
                      <span className="text-slate-400">Solo lectura</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={open} title={editing ? `Permisos de ${editing.name}` : 'Nuevo integrante'} onClose={() => setOpen(false)} size="lg">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveUser({ id: editing?.id, name: name.trim(), email: email.trim(), role, branchId, active: true, permissions: perms });
            setOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input required placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input required type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select
              value={role}
              onChange={(e) => {
                const nextRole = e.target.value as RoleKey;
                setRole(nextRole);
                setPerms(getDefaultPermissionsForRole(nextRole));
              }}
              className="rounded-lg border border-slate-200 px-3 py-2"
            >
              {Object.values(RoleKey).map((rk) => (
                <option key={rk} value={rk}>{ROLE_LABELS[rk]}</option>
              ))}
            </select>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="all">Todas las sucursales</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 font-semibold text-slate-800">Permisos granulares</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(Object.keys(PERMISSION_LABELS) as Array<keyof PermissionSet>).map((key) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={perms[key]}
                    onChange={(e) => setPerms((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                  {PERMISSION_LABELS[key]}
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="rounded-lg bg-[#1D4ED8] px-5 py-2 font-semibold text-white hover:bg-[#1E40AF]">
              Guardar usuario
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== EMPLEADOS Y GASTOS ASOCIADOS ===================== */
const EMP_CONCEPTS: EmployeeExpenseConcept[] = [
  'Salarios',
  'Transporte',
  'Bonificaciones',
  'Comisiones',
  'Horas extras',
  'Alimentación',
  'Uniformes',
  'Salud',
  'Seguridad social',
  'Otros gastos',
];

interface EmployeesViewProps {
  company: Company;
  branches: Branch[];
  accounts: Account[];
  employees: Employee[];
  employeeExpenses: EmployeeExpense[];
  permissions: PermissionSet;
  onSaveEmployee: (payload: Omit<Employee, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
  onRegisterExpense: (payload: {
    employeeId: string;
    concept: EmployeeExpenseConcept;
    amount: number;
    payNow: boolean;
    period: string;
    date: string;
    paymentMethod: PaymentMethodType;
    accountId: string;
    notes: string;
  }) => void;
  onPayExpense: (expenseId: string, amount: number, accountId: string, method: PaymentMethodType) => void;
}

export function EmployeesView({
  company,
  branches,
  accounts,
  employees,
  employeeExpenses,
  permissions,
  onSaveEmployee,
  onRegisterExpense,
  onPayExpense,
}: EmployeesViewProps) {
  const [empOpen, setEmpOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [empForm, setEmpForm] = useState({
    name: '',
    identification: '',
    roleTitle: '',
    branchId: branches[0]?.id || '',
    phone: '',
    email: '',
    hireDate: toIsoDateInput(),
    baseSalary: 0,
  });

  const [expForm, setExpForm] = useState({
    employeeId: employees[0]?.id || '',
    concept: 'Transporte' as EmployeeExpenseConcept,
    amount: '',
    period: 'Diciembre 2026',
    date: toIsoDateInput(),
    paymentMethod: 'Transferencia' as PaymentMethodType,
    accountId: accounts[0]?.id || '',
    payNow: true,
    notes: '',
  });

  if (!permissions.manageEmployees) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Tu rol actual no tiene permisos para consultar información sensible de empleados.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Empleados y gastos administrativos</p>
          <p className="text-xs text-slate-500">
            Control interno de salarios, transporte, bonificaciones y comisiones conectado con cuentas y gastos sin duplicaciones.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEmpOpen(true)}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Nuevo empleado
          </button>
          <button
            type="button"
            onClick={() => {
              setExpForm((prev) => ({ ...prev, employeeId: employees[0]?.id || '', accountId: accounts[0]?.id || '' }));
              setExpOpen(true);
            }}
            className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            Registrar gasto asociado
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">Equipo registrado</div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">Empleado</th>
              <th className="px-4 py-2.5 font-medium">Cargo</th>
              <th className="px-4 py-2.5 font-medium">Sucursal</th>
              <th className="px-4 py-2.5 font-medium">Ingreso</th>
              <th className="px-4 py-2.5 text-right font-medium">Salario ref.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2.5 font-medium text-slate-900">{e.name}</td>
                <td className="px-4 py-2.5 text-slate-600">{e.roleTitle}</td>
                <td className="px-4 py-2.5 text-slate-600">{branches.find((b) => b.id === e.branchId)?.name || '—'}</td>
                <td className="px-4 py-2.5 font-mono text-slate-500">{e.hireDate}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatCurrency(e.baseSalary, company.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold text-slate-700">Gastos de empleados</div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">Empleado</th>
              <th className="px-4 py-2.5 font-medium">Concepto</th>
              <th className="px-4 py-2.5 font-medium">Período / Fecha</th>
              <th className="px-4 py-2.5 font-medium">Estado</th>
              <th className="px-4 py-2.5 text-right font-medium">Pagado / Total</th>
              <th className="px-4 py-2.5 text-right font-medium">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employeeExpenses.map((ex) => {
              const rem = Math.max(0, ex.amount - ex.amountPaid);
              return (
                <tr key={ex.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{ex.employeeName}</td>
                  <td className="px-4 py-2.5 text-slate-700">{ex.concept}</td>
                  <td className="px-4 py-2.5 text-slate-500">{ex.period} · {ex.date}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-700">{ex.status}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatCurrency(ex.amountPaid, company.currency)} / {formatCurrency(ex.amount, company.currency)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {rem > 0 ? (
                      <button
                        type="button"
                        onClick={() => onPayExpense(ex.id, rem, ex.accountId || accounts[0]?.id || '', ex.paymentMethod)}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        Marcar pagado
                      </button>
                    ) : (
                      <span className="text-emerald-700">Pagado</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={empOpen} title="Nuevo empleado" onClose={() => setEmpOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveEmployee({ ...empForm, baseSalary: Number(empForm.baseSalary) || 0, active: true });
            setEmpOpen(false);
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre completo" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Cargo" required value={empForm.roleTitle} onChange={(e) => setEmpForm({ ...empForm, roleTitle: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <select value={empForm.branchId} onChange={(e) => setEmpForm({ ...empForm, branchId: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input type="number" min={0} placeholder="Salario referencia" value={empForm.baseSalary || ''} onChange={(e) => setEmpForm({ ...empForm, baseSalary: Number(e.target.value) })} className="rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
            <input type="date" value={empForm.hireDate} onChange={(e) => setEmpForm({ ...empForm, hireDate: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar empleado</button>
        </form>
      </Modal>

      <Modal open={expOpen} title="Registrar gasto de empleado" onClose={() => setExpOpen(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRegisterExpense({ ...expForm, amount: Number(expForm.amount) || 0 });
            setExpOpen(false);
            setExpForm((prev) => ({ ...prev, amount: '', notes: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <select value={expForm.employeeId} onChange={(e) => setExpForm({ ...expForm, employeeId: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <select value={expForm.concept} onChange={(e) => setExpForm({ ...expForm, concept: e.target.value as EmployeeExpenseConcept })} className="rounded-lg border border-slate-200 px-3 py-2">
              {EMP_CONCEPTS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="number" min={1} required placeholder="Valor" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Período (ej. Diciembre 2026)" value={expForm.period} onChange={(e) => setExpForm({ ...expForm, period: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input type="date" value={expForm.date} onChange={(e) => setExpForm({ ...expForm, date: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <label className="flex items-center gap-2 text-slate-700">
            <input type="checkbox" checked={expForm.payNow} onChange={(e) => setExpForm({ ...expForm, payNow: e.target.checked })} />
            Descontar de la cuenta ahora (Estado: Pagado)
          </label>
          <select value={expForm.accountId} onChange={(e) => setExpForm({ ...expForm, accountId: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2">
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Registrar gasto</button>
        </form>
      </Modal>
    </div>
  );
}
