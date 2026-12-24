import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { Branch, Company, Sale } from '../types/erp';
import { formatCurrency, formatDateTime } from '../utils/format';
import { buildFeedbackUrl } from './ThankYouQrModal';

type PaperFormat = 'pos58' | 'pos80' | 'letter';

interface ReceiptPrefs {
  format: PaperFormat;
  includeQr: boolean;
  includeLogo: boolean;
  compact: boolean;
}

const PREFS_KEY = 'fi_receipt_prefs_v1';

const DEFAULT_PREFS: ReceiptPrefs = {
  format: 'pos58',
  includeQr: false,
  includeLogo: false,
  compact: true,
};

function loadPrefs(): ReceiptPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReceiptPrefs>;
    return {
      format: parsed.format === 'pos80' || parsed.format === 'letter' ? parsed.format : 'pos58',
      includeQr: typeof parsed.includeQr === 'boolean' ? parsed.includeQr : DEFAULT_PREFS.includeQr,
      includeLogo: typeof parsed.includeLogo === 'boolean' ? parsed.includeLogo : DEFAULT_PREFS.includeLogo,
      compact: typeof parsed.compact === 'boolean' ? parsed.compact : DEFAULT_PREFS.compact,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface ReceiptModalProps {
  sale: Sale | null;
  company: Company;
  branch?: Branch;
  onClose: () => void;
}

export function ReceiptModal({ sale, company, branch, onClose }: ReceiptModalProps) {
  const [qrUrl, setQrUrl] = useState('');
  const [prefs, setPrefs] = useState<ReceiptPrefs>(loadPrefs);

  const updatePrefs = (patch: Partial<ReceiptPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!sale || !prefs.includeQr) {
      setQrUrl('');
      return;
    }
    const target = buildFeedbackUrl(sale, company, branch);
    let active = true;
    QRCode.toDataURL(target, {
      width: prefs.format === 'pos58' ? 110 : 140,
      margin: 0,
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((u) => {
        if (active) setQrUrl(u);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [sale, company, branch, prefs.includeQr, prefs.format]);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('printing-receipt');
      document.body.classList.remove('printing-receipt');
      const existing = document.getElementById('fi-receipt-page-style');
      if (existing) existing.remove();
    };
  }, []);

  if (!sale) return null;

  const is58 = prefs.format === 'pos58';
  const is80 = prefs.format === 'pos80';
  const isThermal = is58 || is80;

  const handlePrint = () => {
    const existing = document.getElementById('fi-receipt-page-style');
    if (existing) existing.remove();

    const style = document.createElement('style');
    style.id = 'fi-receipt-page-style';
    if (is58) {
      style.textContent = `@media print { @page { size: 58mm auto; margin: 0; } }`;
    } else if (is80) {
      style.textContent = `@media print { @page { size: 80mm auto; margin: 0; } }`;
    } else {
      style.textContent = `@media print { @page { size: letter portrait; margin: 12mm; } }`;
    }
    document.head.appendChild(style);
    document.documentElement.classList.add('printing-receipt');
    document.body.classList.add('printing-receipt');

    const cleanup = () => {
      document.documentElement.classList.remove('printing-receipt');
      document.body.classList.remove('printing-receipt');
      style.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);

    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1500);
    }, 80);
  };

  const receiptBody = (forPrint: boolean) => {
    const widthStyle = forPrint
      ? is58
        ? 'w-[50mm] max-w-[50mm] px-[2mm] py-[1.5mm] text-[9.5px] leading-[1.2] text-black font-sans'
        : is80
        ? 'w-[72mm] max-w-[72mm] px-[3mm] py-[2mm] text-[11px] leading-[1.25] text-black font-sans'
        : 'w-full max-w-[160mm] mx-auto px-4 py-3 text-xs leading-relaxed text-black font-sans'
      : is58
      ? 'w-[220px] mx-auto px-2.5 py-2.5 text-[10px] leading-[1.22] text-slate-900 border border-dashed border-slate-300 bg-white rounded-md shadow-xs'
      : is80
      ? 'w-[300px] mx-auto px-3.5 py-3 text-[11px] leading-[1.28] text-slate-900 border border-dashed border-slate-300 bg-white rounded-md shadow-xs'
      : 'w-full px-5 py-4 text-xs leading-normal text-slate-800 bg-white';

    const tightPad = is58 || prefs.compact ? 'pb-1.5 mb-1.5' : 'pb-2.5 mb-2.5';
    const dashedLine = forPrint ? 'border-b border-dashed border-black' : 'border-b border-dashed border-slate-300';
    const subtleColor = forPrint ? 'text-black' : 'text-slate-600';

    return (
      <div className={widthStyle}>
        {/* Header */}
        <div className={`${dashedLine} ${tightPad} text-center`}>
          {prefs.includeLogo && company.logoUrl && (
            <img
              src={company.logoUrl}
              alt={`Logo ${company.name}`}
              className={`mx-auto mb-1 rounded object-cover ${is58 ? 'h-9 w-9' : is80 ? 'h-11 w-11' : 'h-14 w-14'}`}
            />
          )}
          <p className={`font-bold uppercase tracking-tight ${is58 ? 'text-[11px]' : is80 ? 'text-xs' : 'text-base'}`}>
            {company.name}
          </p>
          {company.tradeId && <p className={subtleColor}>ID: {company.tradeId}</p>}
          {!is58 || !prefs.compact ? (
            <p className={subtleColor}>
              {branch?.name || 'Principal'}
              {branch?.address || company.address ? ` · ${branch?.address || company.address}` : ''}
            </p>
          ) : (
            <p className={subtleColor}>{branch?.name || 'Principal'}</p>
          )}
          {(branch?.phone || company.phone) && (
            <p className={subtleColor}>Tel: {branch?.phone || company.phone}</p>
          )}
        </div>

        {/* Metadata */}
        <div className={`${dashedLine} ${tightPad} space-y-0.5`}>
          <div className="flex justify-between gap-1">
            <span className="font-bold">Ticket {sale.number}</span>
            <span className="font-mono tabular-nums">{formatDateTime(sale.createdAt)}</span>
          </div>
          <div className="flex justify-between gap-1">
            <span className="truncate">Cli: {sale.customerName}</span>
            {!is58 && <span>{sale.channel}</span>}
          </div>
          {(!prefs.compact || !is58) && (
            <div className="flex justify-between gap-1">
              <span>Vend: {sale.sellerName}</span>
              <span>{sale.status}</span>
            </div>
          )}
        </div>

        {/* Items */}
        <div className={`${dashedLine} ${tightPad}`}>
          <div className="mb-1 flex justify-between font-bold uppercase text-[9px]">
            <span>Cant / Producto</span>
            <span>Total</span>
          </div>
          <div className={is58 || prefs.compact ? 'space-y-1' : 'space-y-1.5'}>
            {sale.items.map((item, idx) => (
              <div key={`${item.productId}_${idx}`} className="flex items-start justify-between gap-1">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">
                    {item.quantity}x {item.productName}
                  </p>
                  <p className={`font-mono tabular-nums text-[9px] ${subtleColor}`}>
                    @{formatCurrency(item.unitPrice, company.currency)}
                    {item.discount > 0 ? ` (-${formatCurrency(item.discount, company.currency)})` : ''}
                  </p>
                </div>
                <span className="shrink-0 font-mono tabular-nums font-medium">
                  {formatCurrency(item.total, company.currency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Totals */}
        <div className={`${tightPad} space-y-0.5`}>
          {sale.discount > 0 && (
            <>
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(sale.subtotal, company.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Descuento</span>
                <span className="font-mono tabular-nums">-{formatCurrency(sale.discount, company.currency)}</span>
              </div>
            </>
          )}
          <div className={`flex justify-between font-bold ${is58 ? 'text-[12px]' : is80 ? 'text-sm' : 'text-base'}`}>
            <span>TOTAL</span>
            <span className="font-mono tabular-nums">{formatCurrency(sale.total, company.currency)}</span>
          </div>
        </div>

        {/* Payments */}
        <div className={`border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1.5 space-y-0.5`}>
          {sale.payments.length === 0 ? (
            <p className={subtleColor}>Sin pago confirmado ({sale.status})</p>
          ) : (
            sale.payments.map((p) => (
              <div key={p.id} className="flex justify-between gap-1">
                <span className="truncate">
                  {p.method}
                  {p.bankName ? ` (${p.bankName})` : ''}
                </span>
                <span className="shrink-0 font-mono tabular-nums">{formatCurrency(p.amount, company.currency)}</span>
              </div>
            ))
          )}
          {prefs.compact && is58 && (
            <div className="flex justify-between">
              <span>Estado: {sale.status}</span>
              <span>{sale.sellerName}</span>
            </div>
          )}
        </div>

        {company.receiptFooter && (
          <p className={`mt-1.5 text-center text-[9px] ${subtleColor}`}>{company.receiptFooter}</p>
        )}

        {prefs.includeQr && qrUrl && (
          <div className={`mt-1.5 border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1.5 text-center`}>
            <p className="font-bold text-[9px]">Escanea y califícanos</p>
            <img
              src={qrUrl}
              alt="QR calificación"
              className={`mx-auto mt-1 object-contain ${is58 ? 'h-[20mm] w-[20mm]' : 'h-[26mm] w-[26mm]'}`}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Recibo {sale.number}
              </h2>
              <p className="text-[11px] text-slate-500">
                {isThermal ? `Formato térmico ${is58 ? '58 mm' : '80 mm'} — solo imprime el ticket` : 'Formato hoja Carta / A4'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Paper size & savings options */}
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['pos58', 'POS 58 mm'],
                  ['pos80', 'POS 80 mm'],
                  ['letter', 'Carta / A4'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => updatePrefs({ format: value })}
                  className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                    prefs.format === value
                      ? 'bg-[#0F1D32] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.compact}
                  onChange={(e) => updatePrefs({ compact: e.target.checked })}
                />
                Ahorrar papel (compacto)
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.includeQr}
                  onChange={(e) => updatePrefs({ includeQr: e.target.checked })}
                />
                Incluir QR
              </label>
              {company.logoUrl && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.includeLogo}
                    onChange={(e) => updatePrefs({ includeLogo: e.target.checked })}
                  />
                  Incluir logo
                </label>
              )}
            </div>
          </div>

          {/* Preview */}
          <div className="flex-1 overflow-y-auto bg-slate-100/70 px-4 py-4">
            {receiptBody(false)}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5">
            <p className="text-[10px] text-slate-500">
              Tip: en el diálogo de impresión desactiva «Encabezados y pies».
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir {is58 ? '58 mm' : is80 ? '80 mm' : 'PDF'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated print-only root mounted straight under body */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div id="receipt-print-mount" aria-hidden="true">
            {receiptBody(true)}
          </div>,
          document.body
        )}
    </>
  );
}
