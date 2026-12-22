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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900">
          ¡Gracias por comprar!
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Venta <strong className="font-mono">{sale.number}</strong> · Total{' '}
          <strong className="font-mono text-[#1D4ED8]">{formatCurrency(sale.total, company.currency)}</strong>
        </p>

        {/* Giant scannable QR card */}
        <div className="mt-5 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-5">
          <p className="font-display text-sm font-bold text-slate-900">
            Escanea este código QR y cuéntanos qué tal fue el servicio
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Abre el formulario en formato imprimible / PDF para enviarnos tu opinión a{' '}
            <strong className="text-slate-700">smartsolutionsbusiness.web@gmail.com</strong>.
          </p>

          <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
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
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            Abrir formulario / PDF aquí <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenReceipt(sale);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Ver / Imprimir recibo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
          >
            Seguir vendiendo
          </button>
        </div>
      </div>
    </div>
  );
}
