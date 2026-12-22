import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Account,
  Branch,
  Company,
  FinancialTransaction,
  PaymentMethodType,
  Product,
  Purchase,
  PurchaseItem,
  Supplier,
} from '../types/erp';
import { formatCurrency, formatDateTime, toIsoDateInput } from '../utils/format';
import { Modal } from './Modal';

/* ===================== COMPRAS ===================== */
interface PurchasesViewProps {
  company: Company;
  branches: Branch[];
  suppliers: Supplier[];
  products: Product[];
  accounts: Account[];
  purchases: Purchase[];
  onCreatePurchase: (payload: {
    branchId: string;
    supplierId: string;
    items: PurchaseItem[];
    discount: number;
    paymentMethod: PaymentMethodType;
    notes: string;
    receiveNow: boolean;
    payNow: boolean;
    accountId?: string;
  }) => void;
  onReceivePurchase: (purchaseId: string) => void;
}

export function PurchasesView({
  company,
  branches,
  suppliers,
  products,
  accounts,
  purchases,
  onCreatePurchase,
  onReceivePurchase,
}: PurchasesViewProps) {
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [qty, setQty] = useState(5);
  const [unitCost, setUnitCost] = useState(products[0]?.purchasePrice || 0);
  const [receiveNow, setReceiveNow] = useState(true);
  const [payNow, setPayNow] = useState(true);
  const [method, setMethod] = useState<PaymentMethodType>('Transferencia');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === productId);
    if (!prod || !supplierId) return;
    onCreatePurchase({
      branchId,
      supplierId,
      items: [
        {
          productId: prod.id,
          productName: prod.name,
          quantity: Math.max(1, Number(qty) || 1),
          unitCost: Math.max(0, Number(unitCost) || 0),
          total: Math.max(1, Number(qty) || 1) * Math.max(0, Number(unitCost) || 0),
        },
      ],
      discount: 0,
      paymentMethod: method,
      notes,
      receiveNow,
      payNow,
      accountId,
    });
    setOpen(false);
    setNotes('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">Compras empresariales</p>
        <button
          type="button"
          onClick={() => {
            setSupplierId(suppliers[0]?.id || '');
            setProductId(products[0]?.id || '');
            setUnitCost(products[0]?.purchasePrice || 0);
            setOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva compra
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Número</th>
                <th className="px-4 py-3 font-medium">Fecha</th>
                <th className="px-4 py-3 font-medium">Proveedor</th>
                <th className="px-4 py-3 font-medium">Sucursal</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Pagado</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Sin compras registradas.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{p.number}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">{formatDateTime(p.createdAt)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.supplierName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {branches.find((b) => b.id === p.branchId)?.name || 'Principal'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {p.status} {!p.inventoryReceived ? '· Sin recibir' : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatCurrency(p.amountPaid, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(p.total, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!p.inventoryReceived ? (
                        <button
                          type="button"
                          onClick={() => onReceivePurchase(p.id)}
                          className="font-semibold text-blue-700 hover:underline"
                        >
                          Recibir stock
                        </button>
                      ) : (
                        <span className="text-emerald-700">Recibida</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} title="Registrar compra a proveedor" onClose={() => setOpen(false)}>
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="font-medium text-slate-700">Proveedor</label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-medium text-slate-700">Sucursal</label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="font-medium text-slate-700">Producto</label>
            <select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                const found = products.find((p) => p.id === e.target.value);
                if (found) setUnitCost(found.purchasePrice);
              }}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-medium text-slate-700">Cantidad</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="font-medium text-slate-700">Costo unitario ({company.currency})</label>
              <input
                type="number"
                min={0}
                value={unitCost}
                onChange={(e) => setUnitCost(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={receiveNow} onChange={(e) => setReceiveNow(e.target.checked)} />
              Actualizar inventario de inmediato
            </label>
            <label className="inline-flex items-center gap-2 text-slate-700">
              <input type="checkbox" checked={payNow} onChange={(e) => setPayNow(e.target.checked)} />
              Registrar como pagada ahora
            </label>
          </div>

          {payNow && (
            <div className="grid grid-cols-2 gap-3">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethodType)}
                className="rounded-lg border border-slate-200 px-3 py-2"
              >
                <option value="Transferencia">Transferencia</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Tarjeta">Tarjeta</option>
                <option value="Nequi">Nequi</option>
              </select>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observaciones..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
          />

          <div className="flex justify-between border-t border-slate-100 pt-3">
            <span className="font-mono text-sm font-bold text-slate-900">
              Total: {formatCurrency(qty * unitCost, company.currency)}
            </span>
            <button type="submit" className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]">
              Guardar compra
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== PROVEEDORES ===================== */
interface SuppliersViewProps {
  suppliers: Supplier[];
  purchases: Purchase[];
  company: Company;
  onSaveSupplier: (payload: Omit<Supplier, 'id' | 'companyId' | 'createdAt'> & { id?: string }) => void;
}

export function SuppliersView({ suppliers, purchases, company, onSaveSupplier }: SuppliersViewProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    identification: '',
    phone: '',
    email: '',
    address: '',
    contactName: '',
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSaveSupplier({ ...form, active: true });
    setOpen(false);
    setForm({ name: '', identification: '', phone: '', email: '', address: '', contactName: '' });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">Directorio de proveedores</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo proveedor
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Proveedor</th>
              <th className="px-4 py-3 font-medium">Contacto</th>
              <th className="px-4 py-3 font-medium">Teléfono / Correo</th>
              <th className="px-4 py-3 text-right font-medium">Total comprado</th>
              <th className="px-4 py-3 text-right font-medium">Saldo pendiente</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {suppliers.map((s) => {
              const sPurchases = purchases.filter((p) => p.supplierId === s.id);
              const total = sPurchases.reduce((sum, p) => sum + p.total, 0);
              const paid = sPurchases.reduce((sum, p) => sum + p.amountPaid, 0);
              return (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{s.name}</p>
                    <p className="text-[11px] text-slate-500">{s.identification || '—'}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{s.contactName || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {s.phone || '—'} · {s.email || '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {formatCurrency(total, company.currency)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-amber-700">
                    {formatCurrency(Math.max(0, total - paid), company.currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={open} title="Nuevo proveedor" onClose={() => setOpen(false)}>
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <input
            required
            placeholder="Nombre o razón comercial"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              placeholder="Identificación"
              value={form.identification}
              onChange={(e) => setForm({ ...form, identification: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2"
            />
            <input
              placeholder="Persona de contacto"
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2"
            />
            <input
              placeholder="Teléfono"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2"
            />
            <input
              placeholder="Correo electrónico"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2"
            />
          </div>
          <input
            placeholder="Dirección"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2"
          />
          <div className="flex justify-end pt-2">
            <button type="submit" className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]">
              Guardar proveedor
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ===================== GASTOS DE PROVEEDORES ===================== */
interface SupplierExpensesViewProps {
  company: Company;
  branches: Branch[];
  suppliers: Supplier[];
  accounts: Account[];
  transactions: FinancialTransaction[];
  onRecord: (payload: {
    branchId: string;
    accountId: string;
    kind: 'GASTO';
    category: string;
    concept: string;
    amount: number;
    paymentMethod: PaymentMethodType;
    supplierId?: string;
    referenceType: 'supplier_expense';
    description: string;
    date: string;
  }) => void;
}

export function SupplierExpensesView({
  company,
  branches,
  suppliers,
  accounts,
  transactions,
  onRecord,
}: SupplierExpensesViewProps) {
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id || '');
  const [method, setMethod] = useState<PaymentMethodType>('Efectivo');

  const supplierTxs = transactions.filter((t) => t.referenceType === 'supplier_expense');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!concept.trim() || !(Number(amount) > 0)) return;
    onRecord({
      branchId: branches[0]?.id || '',
      accountId,
      kind: 'GASTO',
      category: 'Gasto de proveedor',
      concept: concept.trim(),
      amount: Number(amount),
      paymentMethod: method,
      supplierId,
      referenceType: 'supplier_expense',
      description: suppliers.find((s) => s.id === supplierId)?.name || '',
      date: toIsoDateInput(),
    });
    setConcept('');
    setAmount('');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-12">
        <select
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
        >
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          placeholder="Concepto (ej. flete, empaque...)"
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
        />
        <input
          type="number"
          min={0}
          placeholder="Valor"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs tabular-nums sm:col-span-2"
        />
        <select
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] sm:col-span-2"
        >
          Registrar gasto
        </button>
        <div className="hidden" onClick={() => setMethod('Efectivo')} />
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Fecha</th>
              <th className="px-4 py-3 font-medium">Concepto</th>
              <th className="px-4 py-3 font-medium">Proveedor</th>
              <th className="px-4 py-3 font-medium">Cuenta</th>
              <th className="px-4 py-3 text-right font-medium">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {supplierTxs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Sin gastos de proveedores registrados.
                </td>
              </tr>
            ) : (
              supplierTxs.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3 font-mono text-slate-500">{tx.date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{tx.concept}</td>
                  <td className="px-4 py-3 text-slate-600">{tx.description || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{tx.accountName}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatCurrency(tx.amount, company.currency)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
