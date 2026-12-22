import { useState } from 'react';
import {
  ArrowRight,
  FileText,
  Plus,
  Printer,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  Account,
  Branch,
  Company,
  CrmLead,
  CrmStage,
  Customer,
  PaymentMethodType,
  Product,
  Quotation,
  QuotationItem,
  QuotationStatus,
  Sale,
} from '../types/erp';
import { formatCurrency, formatDateTime, formatShortDate, toIsoDateInput } from '../utils/format';
import { Modal } from './Modal';

/* ===================== 16. CRM COMERCIAL ===================== */
const CRM_STAGES: CrmStage[] = ['Nuevo', 'Contactado', 'Propuesta', 'Negociación', 'Ganado', 'Perdido'];

interface CrmViewProps {
  company: Company;
  leads: CrmLead[];
  onSaveLead: (payload: Omit<CrmLead, 'id' | 'companyId' | 'createdAt' | 'activities'> & { id?: string }) => void;
  onMoveStage: (leadId: string, stage: CrmStage) => void;
  onAddActivity: (leadId: string, note: string) => void;
  onConvertLead: (leadId: string) => void;
  onDeleteLead: (leadId: string) => void;
}

export function CrmView({
  company,
  leads,
  onSaveLead,
  onMoveStage,
  onAddActivity,
  onConvertLead,
  onDeleteLead,
}: CrmViewProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<CrmLead | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [form, setForm] = useState({
    name: '',
    companyName: '',
    phone: '',
    email: '',
    source: 'Referido',
    interest: '',
    estimatedValue: '',
    ownerName: 'Comercial',
    nextFollowUp: toIsoDateInput(new Date(Date.now() + 2 * 86400000)),
  });

  const activePipelineValue = leads
    .filter((l) => l.stage !== 'Perdido' && l.stage !== 'Ganado')
    .reduce((s, l) => s + l.estimatedValue, 0);
  const wonValue = leads.filter((l) => l.stage === 'Ganado').reduce((s, l) => s + l.estimatedValue, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Prospectos totales</p>
          <p className="mt-1 font-mono text-xl font-semibold text-slate-900">{leads.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Embudo activo (estimado)</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#1D4ED8]">
            {formatCurrency(activePipelineValue, company.currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Oportunidades ganadas</p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700">
            {formatCurrency(wonValue, company.currency)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">Embudo comercial (CRM)</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo prospecto
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CRM_STAGES.map((stage) => {
          const items = leads.filter((l) => l.stage === stage);
          return (
            <div key={stage} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>{stage}</span>
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-slate-500">{items.length}</span>
              </div>
              <div className="space-y-2.5">
                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-[11px] text-slate-400">
                    Vacío
                  </p>
                ) : (
                  items.map((l) => (
                    <div key={l.id} className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">{l.name}</p>
                          {l.companyName && <p className="text-[11px] text-slate-500">{l.companyName}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteLead(l.id)}
                          className="text-slate-300 hover:text-red-600"
                          aria-label="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="font-mono font-semibold text-[#1D4ED8]">
                        {formatCurrency(l.estimatedValue, company.currency)}
                      </p>
                      {l.interest && <p className="text-[11px] text-slate-600">{l.interest}</p>}
                      {l.nextFollowUp && <p className="text-[10px] text-slate-400">Seguimiento: {l.nextFollowUp}</p>}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
                        <select
                          value={l.stage}
                          onChange={(e) => onMoveStage(l.id, e.target.value as CrmStage)}
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[10px]"
                        >
                          {CRM_STAGES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelected(l)}
                            className="text-[11px] font-medium text-blue-700 hover:underline"
                          >
                            Notas ({l.activities.length})
                          </button>
                          {!l.convertedCustomerId && (
                            <button
                              type="button"
                              onClick={() => onConvertLead(l.id)}
                              title="Convertir en cliente registrado"
                              className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <UserPlus className="h-3 w-3" /> Cliente
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={open} title="Nuevo prospecto CRM" onClose={() => setOpen(false)} size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            onSaveLead({
              ...form,
              estimatedValue: Math.max(0, Number(form.estimatedValue) || 0),
              stage: 'Nuevo',
            });
            setOpen(false);
            setForm((prev) => ({ ...prev, name: '', companyName: '', phone: '', email: '', interest: '', estimatedValue: '' }));
          }}
          className="space-y-3 text-xs"
        >
          <input required placeholder="Nombre del contacto" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <input placeholder="Empresa (opcional)" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Teléfono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
            <input placeholder="Correo" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <input placeholder="Producto o servicio de interés" value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={0} placeholder={`Valor estimado (${company.currency})`} value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2 font-mono" />
            <input type="date" value={form.nextFollowUp} onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>
          <button type="submit" className="w-full rounded-lg bg-[#1D4ED8] py-2 font-semibold text-white hover:bg-[#1E40AF]">Guardar prospecto</button>
        </form>
      </Modal>

      <Modal
        open={Boolean(selected)}
        title={`Seguimiento: ${selected?.name || ''}`}
        onClose={() => setSelected(null)}
        size="sm"
      >
        {selected && (
          <div className="space-y-3 text-xs">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteInput.trim()) return;
                onAddActivity(selected.id, noteInput);
                const updated = leads.find((x) => x.id === selected.id);
                if (updated) {
                  setSelected({
                    ...updated,
                    activities: [
                      { id: 'tmp', at: new Date().toISOString(), note: noteInput.trim(), userName: 'Tú' },
                      ...updated.activities,
                    ],
                  });
                }
                setNoteInput('');
              }}
              className="flex gap-2"
            >
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ej. Llamada realizada, envió propuesta..."
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2"
              />
              <button type="submit" className="rounded-lg bg-[#1D4ED8] px-3 py-2 font-semibold text-white">
                Agregar
              </button>
            </form>
            <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {selected.activities.map((a) => (
                <div key={a.id} className="p-2.5">
                  <p className="text-slate-800">{a.note}</p>
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {a.userName} · {formatDateTime(a.at)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ===================== 17. COTIZACIONES Y PROPUESTAS PDF ===================== */
interface QuotationsViewProps {
  company: Company;
  branches: Branch[];
  customers: Customer[];
  products: Product[];
  accounts: Account[];
  quotations: Quotation[];
  onSaveQuotation: (payload: Omit<Quotation, 'id' | 'number' | 'companyId' | 'createdAt' | 'createdBy'>) => void;
  onUpdateStatus: (id: string, status: QuotationStatus) => void;
  onConvertToSale: (id: string, accountId: string, method: PaymentMethodType) => Sale | null;
  onDeleteQuotation: (id: string) => void;
}

export function QuotationsView({
  company,
  branches,
  customers,
  products,
  accounts,
  quotations,
  onSaveQuotation,
  onUpdateStatus,
  onConvertToSale,
  onDeleteQuotation,
}: QuotationsViewProps) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Quotation | null>(null);
  const [convertTarget, setConvertTarget] = useState<Quotation | null>(null);
  const [payAccount, setPayAccount] = useState(accounts[0]?.id || '');
  const [payMethod, setPayMethod] = useState<PaymentMethodType>('Transferencia');

  const [customerId, setCustomerId] = useState(customers[0]?.id || '');
  const [branchId, setBranchId] = useState(branches[0]?.id || '');
  const [validUntil, setValidUntil] = useState(toIsoDateInput(new Date(Date.now() + 15 * 86400000)));
  const [terms, setTerms] = useState('Precios vigentes hasta la fecha de vencimiento. Sujeto a disponibilidad de inventario.');
  const [items, setItems] = useState<QuotationItem[]>([]);
  const [pickProdId, setPickProdId] = useState(products[0]?.id || '');
  const [pickQty, setPickQty] = useState(1);
  const [discount, setDiscount] = useState(0);

  const addLine = () => {
    const p = products.find((x) => x.id === pickProdId);
    if (!p) return;
    const qty = Math.max(1, Number(pickQty) || 1);
    setItems((prev) => [
      ...prev,
      {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: qty,
        unitPrice: p.salePrice,
        unitCost: p.purchasePrice,
        discount: 0,
        total: qty * p.salePrice,
      },
    ]);
  };

  const subtotal = items.reduce((s, it) => s + it.total, 0);
  const total = Math.max(0, subtotal - discount);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <p className="text-sm font-semibold text-slate-900">Cotizaciones y propuestas comerciales (PDF)</p>
        <button
          type="button"
          onClick={() => {
            setItems([]);
            setDiscount(0);
            setOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva cotización
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Número</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Vigencia</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {quotations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Sin cotizaciones todavía. Crea una propuesta PDF y conviértela a venta con un clic cuando el cliente acepte.
                  </td>
                </tr>
              ) : (
                quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{q.number}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{q.customerName}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{q.validUntil}</td>
                    <td className="px-4 py-3">
                      <select
                        value={q.status}
                        disabled={Boolean(q.convertedSaleId)}
                        onChange={(e) => onUpdateStatus(q.id, e.target.value as QuotationStatus)}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium"
                      >
                        <option value="Borrador">Borrador</option>
                        <option value="Enviada">Enviada</option>
                        <option value="Aceptada">Aceptada</option>
                        <option value="Rechazada">Rechazada</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatCurrency(q.total, company.currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreview(q)}
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" /> PDF
                      </button>
                      {!q.convertedSaleId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPayAccount(accounts[0]?.id || '');
                            setConvertTarget(q);
                          }}
                          className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 hover:underline"
                        >
                          A venta <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-700">Facturada</span>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteQuotation(q.id)}
                        className="text-slate-400 hover:text-red-600"
                        aria-label="Eliminar"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Quotation Modal */}
      <Modal open={open} title="Nueva cotización" onClose={() => setOpen(false)} size="lg">
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
              <option value="">Cliente prospecto / mostrador</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2" />
          </div>

          <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <select value={pickProdId} onChange={(e) => setPickProdId(e.target.value)} className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2">
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatCurrency(p.salePrice, company.currency)})
                </option>
              ))}
            </select>
            <input type="number" min={1} value={pickQty} onChange={(e) => setPickQty(Number(e.target.value))} className="w-20 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono" />
            <button type="button" onClick={addLine} className="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white">
              Agregar
            </button>
          </div>

          {items.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2">
                  <span>{it.quantity}× {it.productName}</span>
                  <div className="flex items-center gap-3 font-mono">
                    <span>{formatCurrency(it.total, company.currency)}</span>
                    <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-red-500">
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input type="number" min={0} value={discount || ''} onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))} placeholder={`Descuento global (${company.currency})`} className="rounded-lg border border-slate-200 px-3 py-2 font-mono" />
            <div className="flex items-center justify-end font-mono text-sm font-bold text-[#1D4ED8]">
              Total: {formatCurrency(total, company.currency)}
            </div>
          </div>
          <textarea rows={2} value={terms} onChange={(e) => setTerms(e.target.value)} placeholder="Condiciones comerciales" className="w-full rounded-lg border border-slate-200 px-3 py-2" />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={() => {
                const cust = customers.find((c) => c.id === customerId);
                onSaveQuotation({
                  branchId,
                  customerId: cust?.id || null,
                  customerName: cust?.name || 'Cliente Mostrador',
                  items,
                  subtotal,
                  discount,
                  total,
                  terms,
                  validUntil,
                  status: 'Borrador',
                });
                setOpen(false);
              }}
              className="rounded-lg bg-[#1D4ED8] px-5 py-2 font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
            >
              Guardar cotización
            </button>
          </div>
        </div>
      </Modal>

      {/* Preview PDF Modal */}
      <Modal open={Boolean(preview)} title={`Vista previa ${preview?.number || ''}`} onClose={() => setPreview(null)} size="lg">
        {preview && (
          <div className="space-y-4 text-xs">
            <div className="print-area space-y-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">{company.name}</h2>
                  <p className="text-slate-500">{company.address} · {company.phone}</p>
                  <p className="text-slate-500">{company.email}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Cotización</p>
                  <p className="font-mono text-lg font-bold text-[#1D4ED8]">{preview.number}</p>
                  <p className="text-[11px] text-slate-500">Válida hasta: {preview.validUntil}</p>
                </div>
              </div>
              <div className="text-slate-700">
                <p><strong>Cliente:</strong> {preview.customerName}</p>
                <p><strong>Emitida:</strong> {formatShortDate(preview.createdAt)}</p>
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <thead className="border-y border-slate-200 bg-slate-50">
                  <tr>
                    <th className="py-2 px-2">Producto</th>
                    <th className="py-2 px-2 text-right">Cant.</th>
                    <th className="py-2 px-2 text-right">Precio unit.</th>
                    <th className="py-2 px-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-2">{it.productName}</td>
                      <td className="py-2 px-2 text-right font-mono">{it.quantity}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCurrency(it.unitPrice, company.currency)}</td>
                      <td className="py-2 px-2 text-right font-mono font-semibold">{formatCurrency(it.total, company.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="ml-auto w-60 space-y-1 border-t border-slate-200 pt-3 font-mono">
                <div className="flex justify-between"><span>Subtotal:</span><span>{formatCurrency(preview.subtotal, company.currency)}</span></div>
                {preview.discount > 0 && <div className="flex justify-between text-amber-700"><span>Descuento:</span><span>-{formatCurrency(preview.discount, company.currency)}</span></div>}
                <div className="flex justify-between text-sm font-bold text-slate-900"><span>Total:</span><span>{formatCurrency(preview.total, company.currency)}</span></div>
              </div>
              {preview.terms && <p className="border-t border-slate-100 pt-3 text-[11px] text-slate-500">{preview.terms}</p>}
            </div>
            <div className="no-print flex justify-end gap-2">
              <button type="button" onClick={() => setPreview(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-slate-600">Cerrar</button>
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white">
                <Printer className="h-3.5 w-3.5" /> Imprimir / Guardar PDF
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Convert to Sale Modal */}
      <Modal open={Boolean(convertTarget)} title={`Convertir ${convertTarget?.number || ''} en venta`} subtitle="Descontará inventario y registrará el ingreso una sola vez (sin duplicar)." onClose={() => setConvertTarget(null)} size="sm">
        {convertTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onConvertToSale(convertTarget.id, payAccount, payMethod);
              setConvertTarget(null);
            }}
            className="space-y-3 text-xs"
          >
            <p className="font-mono text-sm font-bold text-slate-900">Total: {formatCurrency(convertTarget.total, company.currency)}</p>
            <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as PaymentMethodType)} className="w-full rounded-lg border border-slate-200 px-3 py-2">
              <option value="Transferencia">Transferencia</option>
              <option value="Efectivo">Efectivo</option>
              <option value="Tarjeta">Tarjeta</option>
              <option value="Nequi">Nequi</option>
            </select>
            <select value={payAccount} onChange={(e) => setPayAccount(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2">
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <button type="submit" className="w-full rounded-lg bg-emerald-700 py-2 font-semibold text-white hover:bg-emerald-800">Confirmar venta</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
