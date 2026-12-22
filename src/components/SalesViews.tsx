import { useMemo, useState } from 'react';
import { CheckCircle2, Globe, Printer, Search, XCircle } from 'lucide-react';
import {
  Account,
  Branch,
  Company,
  PaymentMethodType,
  PendingSale,
  PendingSaleStatus,
  PermissionSet,
  Sale,
  WebOrder,
} from '../types/erp';
import { formatCurrency, formatDateTime } from '../utils/format';
import { Modal } from './Modal';

/* ===================== VENTAS ===================== */
interface SalesHistoryViewProps {
  company: Company;
  branches: Branch[];
  sales: Sale[];
  permissions: PermissionSet;
  onShowReceipt: (sale: Sale) => void;
  onCancelSale: (saleId: string, reason: string) => void;
  onGoPos: () => void;
}

export function SalesHistoryView({
  company,
  branches,
  sales,
  permissions,
  onShowReceipt,
  onCancelSale,
  onGoPos,
}: SalesHistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.number.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.sellerName.toLowerCase().includes(q)
      );
    });
  }, [sales, search, statusFilter]);

  if (!permissions.viewSales) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
        Tu rol actual no tiene permiso para visualizar el historial de ventas.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar comprobante, cliente..."
              className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">Todos los estados</option>
            <option value="Pagada">Pagada</option>
            <option value="Parcial">Parcial</option>
            <option value="Pendiente">Pendiente</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onGoPos}
          className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
        >
          Nueva venta en POS
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Número</th>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Sucursal / Vendedor</th>
                <th className="px-4 py-3 font-medium">Canal</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Pagado</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                    No hay ventas registradas que coincidan con el filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{s.number}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{formatDateTime(s.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{s.customerName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {branches.find((b) => b.id === s.branchId)?.name || 'Principal'} · {s.sellerName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.channel}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          s.status === 'Pagada'
                            ? 'text-emerald-700'
                            : s.status === 'Cancelada'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(s.amountPaid, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(s.total, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onShowReceipt(s)}
                        className="mr-2 inline-flex items-center gap-1 text-blue-700 hover:underline"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Recibo
                      </button>
                      {s.status !== 'Cancelada' && permissions.cancelSales && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(s);
                            setCancelReason('');
                          }}
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(cancelTarget)}
        title={`Cancelar venta ${cancelTarget?.number || ''}`}
        subtitle="El inventario se reintegrará y los pagos asociados se revertirán."
        onClose={() => setCancelTarget(null)}
        size="sm"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Indica el motivo de la cancelación..."
            className="w-full rounded-lg border border-slate-200 p-3 text-xs focus:border-blue-600 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-lg px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={() => {
                if (cancelTarget) {
                  onCancelSale(cancelTarget.id, cancelReason || 'Cancelación autorizada');
                  setCancelTarget(null);
                }
              }}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Confirmar cancelación
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ===================== VENTAS PENDIENTES (F3) ===================== */
interface PendingSalesViewProps {
  company: Company;
  branches: Branch[];
  accounts: Account[];
  pendingSales: PendingSale[];
  permissions: PermissionSet;
  onUpdateStatus: (id: string, status: PendingSaleStatus, note: string) => void;
  onComplete: (id: string, accountId: string, method: PaymentMethodType, bankName?: string) => void;
}

export function PendingSalesView({
  company,
  branches,
  accounts,
  pendingSales,
  permissions,
  onUpdateStatus,
  onComplete,
}: PendingSalesViewProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | PendingSaleStatus>('all');
  const [selected, setSelected] = useState<PendingSale | null>(null);
  const [payAccountId, setPayAccountId] = useState(accounts[0]?.id || '');
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('Transferencia');
  const [payBank, setPayBank] = useState(company.banks[0] || '');

  const filtered = pendingSales.filter((p) => filterStatus === 'all' || p.status === filterStatus);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Cola de ventas pendientes (F3)</p>
          <p className="text-xs text-slate-500">
            Operaciones en espera que no suman a ingresos hasta confirmar el pago. Prevención automática de duplicados.
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'all' | PendingSaleStatus)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="all">Todos los estados</option>
          <option value="Pendiente">Pendiente</option>
          <option value="En proceso">En proceso</option>
          <option value="Pagada">Pagada</option>
          <option value="Cancelada">Cancelada</option>
          <option value="Con error">Con error</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Referencia</th>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Sucursal / Vendedor</th>
                <th className="px-4 py-3 font-medium">Pago esperado</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No hay ventas pendientes con este filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{p.number}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{formatDateTime(p.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.customerName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {branches.find((b) => b.id === p.branchId)?.name || 'Principal'} · {p.sellerName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.expectedPaymentMethod}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-medium ${
                          p.status === 'Pagada'
                            ? 'text-emerald-700'
                            : p.status === 'Cancelada' || p.status === 'Con error'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(p.total, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(p);
                          setPayMethod(p.expectedPaymentMethod);
                          setPayAccountId(accounts[0]?.id || '');
                        }}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        Gestionar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        title={`Detalle venta pendiente ${selected?.number || ''}`}
        subtitle={`${selected?.customerName || ''} · ${selected?.status || ''}`}
        onClose={() => setSelected(null)}
        size="lg"
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-800">Productos incluidos</p>
              <div className="mt-2 divide-y divide-slate-200">
                {selected.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between py-1.5">
                    <span>
                      {it.productName} × {it.quantity}
                    </span>
                    <span className="font-mono tabular-nums">{formatCurrency(it.total, company.currency)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between border-t border-slate-300 pt-2 text-sm font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(selected.total, company.currency)}</span>
              </div>
            </div>

            {selected.notes && (
              <p className="text-slate-600">
                <strong>Observaciones:</strong> {selected.notes}
              </p>
            )}

            {selected.status !== 'Pagada' && selected.status !== 'Cancelada' && (
              <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/40 p-4">
                <p className="font-semibold text-slate-900">Completar pago y convertir en venta real</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethodType)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                  >
                    <option value="Efectivo">Efectivo</option>
                    <option value="Tarjeta">Tarjeta</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Nequi">Nequi</option>
                    <option value="Otro">Otro</option>
                  </select>
                  <select
                    value={payAccountId}
                    onChange={(e) => setPayAccountId(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  {payMethod === 'Transferencia' && (
                    <select
                      value={payBank}
                      onChange={(e) => setPayBank(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2"
                    >
                      {company.banks.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!permissions.createSales}
                    onClick={() => {
                      onComplete(selected.id, payAccountId, payMethod, payMethod === 'Transferencia' ? payBank : undefined);
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirmar pago
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateStatus(selected.id, 'En proceso', 'Marcada manualmente en proceso.');
                      setSelected(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Marcar en proceso
                  </button>
                  {permissions.cancelSales && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateStatus(selected.id, 'Cancelada', 'Cancelada desde módulo F3.');
                        setSelected(null);
                      }}
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 font-medium text-red-700 hover:bg-red-50"
                    >
                      Cancelar operación
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 font-semibold text-slate-700">Historial de cambios</p>
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                {selected.history.map((h, i) => (
                  <div key={i} className="flex justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      <strong className="text-slate-800">{h.status}</strong> — {h.note} ({h.userName})
                    </span>
                    <span className="shrink-0 font-mono text-slate-400">{formatDateTime(h.at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ===================== PEDIDOS WEB ===================== */
interface WebOrdersViewProps {
  company: Company;
  branches: Branch[];
  accounts: Account[];
  webOrders: WebOrder[];
  onConvertOrder: (orderId: string, accountId: string) => void;
  onGoIntegrations: () => void;
}

export function WebOrdersView({
  company,
  branches,
  accounts,
  webOrders,
  onConvertOrder,
  onGoIntegrations,
}: WebOrdersViewProps) {
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Pedidos web centralizados</p>
          <p className="text-xs text-slate-500">
            Al aceptar un pedido se registra una única venta confirmada y se actualiza el inventario sin duplicaciones.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Cuenta para acreditar pedidos"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                Cuenta: {a.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onGoIntegrations}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Globe className="h-3.5 w-3.5" />
            Integraciones web
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Pedido externo</th>
                <th className="px-4 py-3 font-medium">Origen</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Productos</th>
                <th className="px-4 py-3 font-medium">Sucursal</th>
                <th className="px-4 py-3 font-medium">Estado / Sinc.</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {webOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No se han recibido pedidos web todavía.
                  </td>
                </tr>
              ) : (
                webOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{o.externalOrderId}</td>
                    <td className="px-4 py-3 text-slate-600">{o.sourceName}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{o.customerName}</p>
                      <p className="text-[11px] text-slate-500">{o.customerEmail || o.customerPhone || 'Sin contacto'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {o.items.map((it) => `${it.name} (×${it.quantity})`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {branches.find((b) => b.id === o.branchId)?.name || 'Principal'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={o.status === 'Completado' ? 'font-medium text-emerald-700' : 'font-medium text-blue-700'}>
                        {o.status}
                      </span>
                      <span className="text-slate-400"> · {o.syncState}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(o.total, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {o.status === 'Completado' ? (
                        <span className="text-emerald-700 font-medium">Registrado</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onConvertOrder(o.id, accountId)}
                          className="rounded-lg bg-[#1D4ED8] px-3 py-1.5 font-medium text-white hover:bg-[#1E40AF]"
                        >
                          Registrar venta
                        </button>
                      )}
                    </td>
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
