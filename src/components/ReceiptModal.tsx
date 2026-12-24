import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Minus, Plus, Printer, X } from 'lucide-react';
import { Branch, Company, Sale } from '../types/erp';
import { formatCurrency, formatDateTime } from '../utils/format';
import { buildFeedbackUrl } from './ThankYouQrModal';

type PaperFormat = 'pos58' | 'pos80' | 'letter';
type FontPreset = 'small' | 'normal' | 'large';

interface ReceiptPrefs {
  format: PaperFormat;
  includeQr: boolean;
  includeLogo: boolean;
  compact: boolean;
  pos58WidthMm: number;
  pos58LeftMm: number;
  pos80WidthMm: number;
  pos80LeftMm: number;
  fontPreset: FontPreset;
}

const PREFS_KEY = 'fi_receipt_prefs_v3';

const DEFAULT_PREFS: ReceiptPrefs = {
  format: 'pos58',
  includeQr: true,
  includeLogo: false,
  compact: false,
  // Safe printable width for 58 mm thermal printers so left/right edges never clip
  pos58WidthMm: 42,
  pos58LeftMm: 3,
  pos80WidthMm: 70,
  pos80LeftMm: 2,
  fontPreset: 'normal',
};

const FONT_PX: Record<PaperFormat, Record<FontPreset, number>> = {
  pos58: { small: 7.5, normal: 8.5, large: 10 },
  pos80: { small: 9.5, normal: 10.5, large: 12 },
  letter: { small: 11, normal: 12, large: 13.5 },
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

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
      pos58WidthMm: typeof parsed.pos58WidthMm === 'number' ? clamp(parsed.pos58WidthMm, 30, 56) : DEFAULT_PREFS.pos58WidthMm,
      pos58LeftMm: typeof parsed.pos58LeftMm === 'number' ? clamp(parsed.pos58LeftMm, 0, 12) : DEFAULT_PREFS.pos58LeftMm,
      pos80WidthMm: typeof parsed.pos80WidthMm === 'number' ? clamp(parsed.pos80WidthMm, 52, 78) : DEFAULT_PREFS.pos80WidthMm,
      pos80LeftMm: typeof parsed.pos80LeftMm === 'number' ? clamp(parsed.pos80LeftMm, 0, 12) : DEFAULT_PREFS.pos80LeftMm,
      fontPreset:
        parsed.fontPreset === 'small' || parsed.fontPreset === 'large'
          ? parsed.fontPreset
          : 'normal',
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
    // Ultra-high resolution pure B/W PNG with quiet zone so 203 dpi thermal printers render crisp squares
    QRCode.toDataURL(target, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: 'M',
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
  }, [sale, company, branch, prefs.includeQr]);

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
  const activeWidthMm = is58 ? prefs.pos58WidthMm : prefs.pos80WidthMm;
  const activeLeftMm = is58 ? prefs.pos58LeftMm : prefs.pos80LeftMm;
  const fontPx = FONT_PX[prefs.format][prefs.fontPreset];
  const headerFontPx = is58 ? fontPx + 1.5 : is80 ? fontPx + 2 : 16;
  const totalFontPx = is58 ? fontPx + 2 : is80 ? fontPx + 2.5 : 16;
  const qrSizeMm = is58 ? Math.max(22, Math.min(30, activeWidthMm - 8)) : 32;

  const totalUnits = sale.items.reduce((sum, it) => sum + it.quantity, 0);
  const itemDiscountsTotal = sale.items.reduce((sum, it) => sum + (it.discount || 0), 0);
  const grossSubtotal = sale.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  const totalSavings = itemDiscountsTotal + (sale.discount || 0);
  const pendingBalance = Math.max(0, sale.total - sale.amountPaid);

  const previewStyleText = isThermal
    ? `
      .fi-thermal-preview {
        box-sizing: border-box;
        width: ${Math.round(activeWidthMm * 4.5)}px;
        max-width: 100%;
        font-size: ${Math.max(9.5, fontPx + 1)}px;
        line-height: 1.24;
      }
      .fi-thermal-preview .fi-r-title { font-size: ${Math.max(11, headerFontPx + 1)}px; }
      .fi-thermal-preview .fi-r-total { font-size: ${Math.max(11.5, totalFontPx + 1)}px; }
      .fi-thermal-preview .fi-qr-img {
        image-rendering: pixelated;
        image-rendering: crisp-edges;
      }
    `
    : `.fi-qr-img { image-rendering: pixelated; image-rendering: crisp-edges; }`;

  const handlePrint = () => {
    const existing = document.getElementById('fi-receipt-page-style');
    if (existing) existing.remove();

    const style = document.createElement('style');
    style.id = 'fi-receipt-page-style';
    if (is58) {
      style.textContent = `
        @media print {
          @page { size: 58mm auto; margin: 0mm; }
          #receipt-print-mount .fi-thermal-ticket {
            box-sizing: border-box !important;
            width: ${activeWidthMm}mm !important;
            max-width: ${activeWidthMm}mm !important;
            margin: 0 0 0 ${activeLeftMm}mm !important;
            padding: 1.5mm 1mm !important;
            font-size: ${fontPx}px !important;
            line-height: 1.2 !important;
            color: #000000 !important;
            font-weight: 600 !important;
            overflow: hidden !important;
          }
          #receipt-print-mount .fi-r-title { font-size: ${headerFontPx}px !important; font-weight: 800 !important; }
          #receipt-print-mount .fi-r-total { font-size: ${totalFontPx}px !important; font-weight: 800 !important; }
          #receipt-print-mount .fi-qr-img {
            width: ${qrSizeMm}mm !important;
            height: ${qrSizeMm}mm !important;
            image-rendering: pixelated !important;
            image-rendering: crisp-edges !important;
            background: #ffffff !important;
          }
        }
      `;
    } else if (is80) {
      style.textContent = `
        @media print {
          @page { size: 80mm auto; margin: 0mm; }
          #receipt-print-mount .fi-thermal-ticket {
            box-sizing: border-box !important;
            width: ${activeWidthMm}mm !important;
            max-width: ${activeWidthMm}mm !important;
            margin: 0 0 0 ${activeLeftMm}mm !important;
            padding: 2mm 1.5mm !important;
            font-size: ${fontPx}px !important;
            line-height: 1.25 !important;
            color: #000000 !important;
            overflow: hidden !important;
          }
          #receipt-print-mount .fi-r-title { font-size: ${headerFontPx}px !important; font-weight: 800 !important; }
          #receipt-print-mount .fi-r-total { font-size: ${totalFontPx}px !important; font-weight: 800 !important; }
          #receipt-print-mount .fi-qr-img {
            width: ${qrSizeMm}mm !important;
            height: ${qrSizeMm}mm !important;
            image-rendering: pixelated !important;
            image-rendering: crisp-edges !important;
            background: #ffffff !important;
          }
        }
      `;
    } else {
      style.textContent = `
        @media print {
          @page { size: letter portrait; margin: 12mm; }
          #receipt-print-mount .fi-qr-img {
            image-rendering: pixelated !important;
            image-rendering: crisp-edges !important;
          }
        }
      `;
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

  const adjustWidth = (delta: number) => {
    if (is58) {
      updatePrefs({ pos58WidthMm: clamp(prefs.pos58WidthMm + delta, 30, 56) });
    } else {
      updatePrefs({ pos80WidthMm: clamp(prefs.pos80WidthMm + delta, 52, 78) });
    }
  };

  const adjustLeft = (delta: number) => {
    if (is58) {
      updatePrefs({ pos58LeftMm: clamp(prefs.pos58LeftMm + delta, 0, 12) });
    } else {
      updatePrefs({ pos80LeftMm: clamp(prefs.pos80LeftMm + delta, 0, 12) });
    }
  };

  const receiptBody = (forPrint: boolean) => {
    const containerClass = forPrint
      ? isThermal
        ? 'fi-thermal-ticket text-black font-sans'
        : 'w-full max-w-[160mm] mx-auto px-4 py-3 text-xs leading-relaxed text-black font-sans'
      : isThermal
      ? 'fi-thermal-preview mx-auto px-2.5 py-2.5 text-slate-900 border border-dashed border-slate-300 bg-white rounded-md shadow-xs'
      : 'w-full px-5 py-4 text-xs leading-normal text-slate-800 bg-white';

    const tightPad = prefs.compact ? 'pb-1 mb-1' : 'pb-1.5 mb-1.5';
    const dashedLine = forPrint ? 'border-b border-dashed border-black' : 'border-b border-dashed border-slate-300';
    const subtleColor = forPrint ? 'text-black' : 'text-slate-600';

    return (
      <div className={containerClass}>
        {/* Header */}
        <div className={`${dashedLine} ${tightPad} text-center break-words`}>
          {prefs.includeLogo && company.logoUrl && (
            <img
              src={company.logoUrl}
              alt={`Logo ${company.name}`}
              className={`mx-auto mb-1 rounded object-cover ${is58 ? 'h-9 w-9' : is80 ? 'h-11 w-11' : 'h-14 w-14'}`}
            />
          )}
          <p className="fi-r-title font-bold uppercase tracking-tight leading-tight">
            {company.name}
          </p>
          {company.tradeId && <p className={subtleColor}>ID / NIT: {company.tradeId}</p>}
          <p className={subtleColor}>Sede: {branch?.name || 'Principal'}</p>
          {!prefs.compact && (branch?.address || company.address) && (
            <p className={subtleColor}>Dir: {branch?.address || company.address}</p>
          )}
          {(branch?.phone || company.phone) && (
            <p className={subtleColor}>Tel: {branch?.phone || company.phone}</p>
          )}
          {!prefs.compact && company.email && (
            <p className={subtleColor}>{company.email}</p>
          )}
          {!prefs.compact && (
            <p className="mt-1 font-bold uppercase">Comprobante de venta</p>
          )}
        </div>

        {/* Metadata */}
        <div className={`${dashedLine} ${tightPad} space-y-0.5 break-words`}>
          {is58 ? (
            <>
              <p className="font-bold">Ticket N.º {sale.number}</p>
              <p className={`font-mono tabular-nums ${subtleColor}`}>
                Fecha: {formatDateTime(sale.createdAt)}
              </p>
              <p>Cliente: {sale.customerName}</p>
              {!prefs.compact && (
                <>
                  <p>Atendido por: {sale.sellerName}</p>
                  <p>Canal: {sale.channel} · Estado: {sale.status}</p>
                </>
              )}
            </>
          ) : (
            <>
              <div className="flex justify-between gap-1">
                <span className="font-bold">Ticket N.º {sale.number}</span>
                <span className="font-mono tabular-nums">{formatDateTime(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="break-words">Cliente: {sale.customerName}</span>
                <span>{sale.channel}</span>
              </div>
              <div className="flex justify-between gap-1">
                <span>Atendido por: {sale.sellerName}</span>
                <span>Estado: {sale.status}</span>
              </div>
            </>
          )}
        </div>

        {/* Items detail */}
        <div className={`${dashedLine} ${tightPad}`}>
          <div className="mb-1 flex justify-between font-bold uppercase">
            <span>Descripción</span>
            <span>Valor</span>
          </div>
          <div className={prefs.compact ? 'space-y-1' : 'space-y-1.5'}>
            {sale.items.map((item, idx) => (
              <div key={`${item.productId}_${idx}`} className="flex items-start justify-between gap-1">
                <div className="min-w-0 flex-1 break-words">
                  <p className="font-semibold leading-tight">
                    {item.quantity} x {item.productName}
                  </p>
                  {!prefs.compact && item.sku && (
                    <p className={`font-mono ${subtleColor}`}>Ref: {item.sku}</p>
                  )}
                  <p className={`font-mono tabular-nums ${subtleColor}`}>
                    Unit: {formatCurrency(item.unitPrice, company.currency)}
                  </p>
                  {item.discount > 0 && (
                    <p className="font-mono tabular-nums font-semibold">
                      Descuento ítem: -{formatCurrency(item.discount, company.currency)}
                    </p>
                  )}
                </div>
                <span className="shrink-0 font-mono tabular-nums font-semibold">
                  {formatCurrency(item.total, company.currency)}
                </span>
              </div>
            ))}
          </div>
          {!prefs.compact && (
            <p className={`mt-1 text-right ${subtleColor}`}>
              Total de unidades: {totalUnits} ({sale.items.length} {sale.items.length === 1 ? 'producto' : 'productos'})
            </p>
          )}
        </div>

        {/* Totals & Discounts breakdown */}
        <div className={`${tightPad} space-y-0.5`}>
          {(!prefs.compact || totalSavings > 0) && (
            <div className="flex justify-between gap-1">
              <span>Subtotal bruto</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(grossSubtotal, company.currency)}
              </span>
            </div>
          )}
          {itemDiscountsTotal > 0 && (
            <div className="flex justify-between gap-1">
              <span>Desc. en productos</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(itemDiscountsTotal, company.currency)}
              </span>
            </div>
          )}
          {sale.discount > 0 && (
            <div className="flex justify-between gap-1">
              <span>Descuento general</span>
              <span className="font-mono tabular-nums">
                -{formatCurrency(sale.discount, company.currency)}
              </span>
            </div>
          )}
          {totalSavings > 0 && (
            <div className="flex justify-between gap-1 font-bold">
              <span>TOTAL AHORRADO</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(totalSavings, company.currency)}
              </span>
            </div>
          )}
          <div className="fi-r-total flex justify-between gap-1 pt-0.5 font-bold">
            <span>TOTAL A PAGAR</span>
            <span className="font-mono tabular-nums">
              {formatCurrency(sale.total, company.currency)}
            </span>
          </div>
        </div>

        {/* Payments */}
        <div className={`border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1 space-y-0.5 break-words`}>
          <p className="font-bold uppercase">Detalle de pago</p>
          {sale.payments.length === 0 ? (
            <p className={subtleColor}>Pendiente de pago ({sale.status})</p>
          ) : (
            sale.payments.map((p) => (
              <div key={p.id} className="flex justify-between gap-1">
                <span className="min-w-0 break-words">
                  {p.method}
                  {p.bankName ? ` (${p.bankName})` : ''}
                </span>
                <span className="shrink-0 font-mono tabular-nums">
                  {formatCurrency(p.amount, company.currency)}
                </span>
              </div>
            ))
          )}
          {!prefs.compact && (
            <div className="flex justify-between gap-1 font-semibold">
              <span>Total pagado</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(sale.amountPaid, company.currency)}
              </span>
            </div>
          )}
          {pendingBalance > 0 && (
            <div className="flex justify-between gap-1 font-bold">
              <span>Saldo pendiente</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(pendingBalance, company.currency)}
              </span>
            </div>
          )}
          {prefs.compact && is58 && (
            <p className={subtleColor}>
              {sale.status} · {sale.sellerName}
            </p>
          )}
        </div>

        {/* Notes */}
        {sale.notes && !prefs.compact && (
          <div className={`mt-1.5 border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1 break-words`}>
            <p className="font-bold">Observaciones:</p>
            <p className={subtleColor}>{sale.notes}</p>
          </div>
        )}

        {/* Full thank-you message */}
        <div className={`mt-1.5 border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1.5 text-center space-y-1 break-words`}>
          <p className="font-bold">
            ¡Gracias por comprar en {company.name}!
          </p>
          {!prefs.compact ? (
            <>
              <p className={subtleColor}>
                Agradecemos mucho tu confianza y preferencia. Cada compra nos motiva a seguir ofreciéndote los mejores productos y atención.
              </p>
              <p className={subtleColor}>
                Conserva este recibo como comprobante de tu compra para cambios, garantías o cualquier consulta futura.
              </p>
              {totalSavings > 0 && (
                <p className="font-semibold">
                  En esta compra ahorraste {formatCurrency(totalSavings, company.currency)}.
                </p>
              )}
              {company.receiptFooter && (
                <p className={subtleColor}>{company.receiptFooter}</p>
              )}
              <p className="font-semibold">¡Vuelve pronto, será un gusto atenderte!</p>
            </>
          ) : (
            company.receiptFooter && <p className={subtleColor}>{company.receiptFooter}</p>
          )}
        </div>

        {/* Razor-sharp high-resolution QR code */}
        {prefs.includeQr && qrUrl && (
          <div className={`mt-1.5 border-t border-dashed ${forPrint ? 'border-black' : 'border-slate-300'} pt-1.5 text-center break-words`}>
            <p className="font-bold">¡Tu opinión es muy importante!</p>
            {!prefs.compact && (
              <p className={`mt-0.5 ${subtleColor}`}>
                Escanea este código QR con la cámara de tu celular para calificar nuestro servicio y dejarnos tus comentarios.
              </p>
            )}
            <div className="mx-auto mt-1.5 inline-block rounded bg-white p-1">
              <img
                src={qrUrl}
                alt="QR de calificación del cliente"
                className={`fi-qr-img mx-auto block object-contain ${is58 ? 'h-28 w-28' : is80 ? 'h-32 w-32' : 'h-36 w-36'}`}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {previewStyleText && <style>{previewStyleText}</style>}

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
                {isThermal
                  ? `Térmica ${is58 ? '58 mm' : '80 mm'} · Ancho ${activeWidthMm} mm · Margen izq. ${activeLeftMm} mm`
                  : 'Formato hoja Carta / A4'}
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

          {/* Paper size & fine-tuning controls */}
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

            {isThermal && (
              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-800">Ancho del texto</p>
                    <p className="text-[10px] text-slate-500">Si se recorta, bájalo</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustWidth(-2)}
                      aria-label="Reducir ancho"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-11 text-center font-mono text-[11px] font-semibold tabular-nums">
                      {activeWidthMm} mm
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustWidth(2)}
                      aria-label="Aumentar ancho"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-800">Margen izquierdo</p>
                    <p className="text-[10px] text-slate-500">Si come la izquierda, súbelo</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustLeft(-1)}
                      aria-label="Reducir margen izquierdo"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-11 text-center font-mono text-[11px] font-semibold tabular-nums">
                      {activeLeftMm} mm
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustLeft(1)}
                      aria-label="Aumentar margen izquierdo"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 font-medium text-slate-500">Letra:</span>
                {(
                  [
                    ['small', 'Pequeña'],
                    ['normal', 'Mediana'],
                    ['large', 'Grande'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => updatePrefs({ fontPreset: key })}
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      prefs.fontPreset === key
                        ? 'bg-[#1D4ED8] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.compact}
                    onChange={(e) => updatePrefs({ compact: e.target.checked })}
                  />
                  Corto
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.includeQr}
                    onChange={(e) => updatePrefs({ includeQr: e.target.checked })}
                  />
                  QR
                </label>
                {company.logoUrl && (
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prefs.includeLogo}
                      onChange={(e) => updatePrefs({ includeLogo: e.target.checked })}
                    />
                    Logo
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="flex-1 overflow-y-auto bg-slate-100/70 px-4 py-4">
            {receiptBody(false)}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5">
            <p className="text-[10px] text-slate-500">
              En imprimir: desactiva «Encabezados y pies» y pon escala 100%.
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
