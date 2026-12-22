import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { Branch, Company, Sale } from '../types/erp';
import { formatCurrency, formatDateTime } from '../utils/format';
import { buildFeedbackUrl } from './ThankYouQrModal';

interface ReceiptModalProps {
  sale: Sale | null;
  company: Company;
  branch?: Branch;
  onClose: () => void;
}

export function ReceiptModal({ sale, company, branch, onClose }: ReceiptModalProps) {
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    if (!sale) {
      setQrUrl('');
      return;
    }
    const target = buildFeedbackUrl(sale, company, branch);
    let active = true;
    QRCode.toDataURL(target, { width: 140, margin: 1, color: { dark: '#0F1D32', light: '#FFFFFF' } })
      .then((u) => {
        if (active) setQrUrl(u);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [sale, company, branch]);

  if (!sale) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Recibo de venta {sale.number}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="print-area px-6 py-5 text-sm text-slate-800">
          <div className="border-b border-dashed border-slate-300 pb-4 text-center">
            {company.logoUrl && (
              <img
                src={company.logoUrl}
                alt={`Logo ${company.name}`}
                className="mx-auto mb-2 h-14 w-14 rounded-xl border border-slate-200 object-cover"
              />
            )}
            <p className="font-display text-base font-bold text-slate-900">{company.name}</p>
            {company.tradeId && (
              <p className="text-xs text-slate-500">ID comercial: {company.tradeId}</p>
            )}
            <p className="text-xs text-slate-500">
              {branch?.name || 'Sucursal principal'}
              {branch?.address ? ` · ${branch.address}` : company.address ? ` · ${company.address}` : ''}
            </p>
            {(branch?.phone || company.phone) && (
              <p className="text-xs text-slate-500">{branch?.phone || company.phone}</p>
            )}
          </div>

          <div className="mt-3 space-y-1 border-b border-dashed border-slate-300 pb-3 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Comprobante</span>
              <span className="font-mono font-semibold text-slate-900">{sale.number}</span>
            </div>
            <div className="flex justify-between">
              <span>Fecha</span>
              <span className="font-mono tabular-nums">{formatDateTime(sale.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span>Cliente</span>
              <span className="font-medium text-slate-900">{sale.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span>Vendedor</span>
              <span>{sale.sellerName}</span>
            </div>
            <div className="flex justify-between">
              <span>Canal</span>
              <span>{sale.channel}</span>
            </div>
          </div>

          <div className="mt-3 border-b border-dashed border-slate-300 pb-3">
            <div className="mb-2 flex justify-between text-[11px] font-semibold text-slate-500">
              <span>Producto / Cant.</span>
              <span>Importe</span>
            </div>
            <div className="space-y-2">
              {sale.items.map((item, idx) => (
                <div key={`${item.productId}_${idx}`} className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{item.productName}</p>
                    <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {item.quantity} × {formatCurrency(item.unitPrice, company.currency)}
                      {item.discount > 0 ? ` (−${formatCurrency(item.discount, company.currency)})` : ''}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono tabular-nums text-slate-900">
                    {formatCurrency(item.total, company.currency)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal, company.currency)}</span>
            </div>
            {sale.discount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Descuento</span>
                <span className="font-mono tabular-nums">−{formatCurrency(sale.discount, company.currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatCurrency(sale.total, company.currency)}</span>
            </div>
          </div>

          <div className="mt-3 border-t border-dashed border-slate-300 pt-3 text-xs">
            <p className="mb-1 font-semibold text-slate-700">Pagos registrados</p>
            {sale.payments.length === 0 ? (
              <p className="text-slate-500">Sin pagos confirmados todavía.</p>
            ) : (
              sale.payments.map((p) => (
                <div key={p.id} className="flex justify-between text-slate-600">
                  <span>
                    {p.method}
                    {p.bankName ? ` (${p.bankName})` : ''}
                  </span>
                  <span className="font-mono tabular-nums">{formatCurrency(p.amount, company.currency)}</span>
                </div>
              ))
            )}
            <div className="mt-1.5 flex justify-between font-medium text-slate-900">
              <span>Estado</span>
              <span>{sale.status}</span>
            </div>
          </div>

          {company.receiptFooter && (
            <p className="mt-4 text-center text-[11px] text-slate-500">{company.receiptFooter}</p>
          )}

          {qrUrl && (
            <div className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center">
              <p className="text-[11px] font-semibold text-slate-800">¡Gracias por comprar!</p>
              <p className="text-[10px] text-slate-500">Escanea para calificar nuestro servicio:</p>
              <img src={qrUrl} alt="QR calificación de servicio" className="mx-auto mt-1.5 h-24 w-24 object-contain" />
              <p className="text-[9px] text-slate-400">smartsolutionsbusiness.web@gmail.com</p>
            </div>
          )}
        </div>

        <div className="no-print flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
