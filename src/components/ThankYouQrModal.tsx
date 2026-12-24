import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, ExternalLink, Printer, X } from 'lucide-react';
import { Branch, Company, Sale } from '../types/erp';
import { formatCurrency } from '../utils/format';

interface ThankYouQrModalProps {
  sale: Sale | null;
  company: Company;
  branch?: Branch;
  onClose: () => void;
  onOpenReceipt: (sale: Sale) => void;
}

export function buildFeedbackUrl(sale: Sale, company: Company, branch?: Branch): string {
  const params = new URLSearchParams({
    encuesta: '1',
    venta: sale.number,
    empresa: company.name,
    sucursal: branch?.name || '',
  });
  return `${window.location.origin}/?${params.toString()}`;
}

export function ThankYouQrModal({ sale, company, branch, onClose, onOpenReceipt }: ThankYouQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const surveyUrl = sale ? buildFeedbackUrl(sale, company, branch) : '';

  useEffect(() => {
    if (!surveyUrl) return;
    let active = true;
    QRCode.toDataURL(surveyUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0F1D32', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [surveyUrl]);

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
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-lg sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>

        <h2 className="mt-3 font-display text-xl font-semibold tracking-tight text-slate-900">
          ¡Gracias por tu compra!
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Venta <strong className="font-mono text-slate-700">{sale.number}</strong> · Total{' '}
          <strong className="font-mono text-slate-900">{formatCurrency(sale.total, company.currency)}</strong>
        </p>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <p className="text-xs font-semibold text-slate-800">
            Escanea este código para calificar nuestra atención
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Tu opinión nos ayuda a seguir mejorando cada día.
          </p>

          <div className="mx-auto mt-3.5 flex h-48 w-48 items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Código QR de calificación del servicio" className="h-full w-full object-contain" />
            ) : (
              <span className="text-xs text-slate-400">Generando QR...</span>
            )}
          </div>

          <a
            href={surveyUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Abrir encuesta <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReceipt(sale);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir recibo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Seguir vendiendo
          </button>
        </div>
      </div>
    </div>
  );
}
