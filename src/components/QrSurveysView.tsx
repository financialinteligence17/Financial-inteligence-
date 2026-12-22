import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, QrCode, RefreshCw, Star } from 'lucide-react';
import { Branch, Company, CustomerSurveyEntry } from '../types/erp';
import { formatDateTime } from '../utils/format';

interface QrSurveysViewProps {
  company: Company;
  branches: Branch[];
  activeBranchId: string | 'all';
}

export function QrSurveysView({ company, branches, activeBranchId }: QrSurveysViewProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    activeBranchId === 'all' ? 'all' : activeBranchId
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [entries, setEntries] = useState<CustomerSurveyEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const selectedBranch = branches.find((b) => b.id === selectedBranchId);

  const surveyUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const params = new URLSearchParams({
      encuesta: '1',
      empresa: company.name,
    });
    if (selectedBranch) params.set('sucursal', selectedBranch.name);
    return `${origin}/?${params.toString()}`;
  }, [company.name, selectedBranch]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(surveyUrl, { width: 320, margin: 2, color: { dark: '#0F1D32', light: '#FFFFFF' } })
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

  const fetchFeedback = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ company: company.name });
      if (selectedBranch) qs.set('branch', selectedBranch.name);
      const res = await fetch(`/api/feedback?${qs.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as { items?: CustomerSurveyEntry[]; storageNotice?: string };
      setEntries(Array.isArray(data.items) ? data.items : []);
      if (data.storageNotice) setStorageNotice(data.storageNotice);
    } catch {
      // Keep last known entries on network failure
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchFeedback();
  }, [company.name, selectedBranch?.name]);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      const d = e.createdAt.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [entries, dateFrom, dateTo]);

  const avg = (picker: (e: CustomerSurveyEntry) => number) =>
    filtered.length === 0 ? 0 : filtered.reduce((s, e) => s + picker(e), 0) / filtered.length;

  const stats = [
    { label: 'General', value: avg((e) => e.rating) },
    { label: 'Atención', value: avg((e) => e.serviceRating ?? e.rating) },
    { label: 'Calidad', value: avg((e) => e.qualityRating ?? e.rating) },
    { label: 'Velocidad', value: avg((e) => e.speedRating ?? e.rating) },
    { label: 'Precios', value: avg((e) => e.priceRating ?? e.rating) },
  ];

  const downloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `qr-encuesta-${company.name.toLowerCase().replace(/\s+/g, '-')}${selectedBranch ? `-${selectedBranch.name.toLowerCase().replace(/\s+/g, '-')}` : ''}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* QR generator */}
        <div className="print-area rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="font-display text-sm font-semibold text-slate-900">Código QR de encuesta</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Personalizado para <strong>{company.name}</strong>
            {selectedBranch ? ` · ${selectedBranch.name}` : ' (todas las sedes)'}.
          </p>

          <select
            value={selectedBranchId}
            onChange={(e) => setSelectedBranchId(e.target.value)}
            className="no-print mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
          >
            <option value="all">Todas las sucursales</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="mt-4 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR de encuesta de satisfacción" className="h-48 w-48 rounded-lg bg-white p-2 shadow-xs" />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-400">Generando QR...</div>
            )}
            <p className="mt-2 text-xs font-semibold text-slate-900">Escanea y califica tu experiencia</p>
            <p className="mt-0.5 break-all text-[10px] text-slate-500">{surveyUrl}</p>
          </div>

          <div className="no-print mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={downloadQr}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / PDF
            </button>
          </div>
        </div>

        {/* Analytics & comments */}
        <div className="print-area space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">Estadísticas de satisfacción</h2>
                <p className="text-xs text-slate-500">{filtered.length} respuesta(s) registrada(s)</p>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => void fetchFeedback()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
                  <p className="text-[11px] font-medium text-slate-500">{s.label}</p>
                  <p className="mt-1 inline-flex items-center gap-1 font-mono text-lg font-bold text-slate-900">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {filtered.length > 0 ? s.value.toFixed(1) : '—'}
                  </p>
                </div>
              ))}
            </div>

            {storageNotice && (
              <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">{storageNotice}</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">Comentarios recibidos</h3>
            {filtered.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                Aún no hay respuestas para los filtros seleccionados. Comparte o imprime el código QR para empezar a recibir opiniones reales.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {filtered.map((item) => (
                  <div key={item.id} className="py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-2 py-0.5 font-mono font-semibold text-amber-800">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {item.rating}/5
                        </span>
                        <span className="font-semibold text-slate-900">{item.customerName || 'Anónimo'}</span>
                        {item.branchName && <span className="text-slate-500">· {item.branchName}</span>}
                        {item.saleNumber && <span className="font-mono text-[11px] text-slate-400">#{item.saleNumber}</span>}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">{formatDateTime(item.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-slate-700">{item.comment || '(Sin comentario adicional)'}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Atención {item.serviceRating ?? item.rating}/5 · Calidad {item.qualityRating ?? item.rating}/5 · Velocidad {item.speedRating ?? item.rating}/5 · Precios {item.priceRating ?? item.rating}/5
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
