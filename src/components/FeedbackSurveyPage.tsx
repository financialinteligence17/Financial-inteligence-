import { useMemo, useState } from 'react';
import { CheckCircle2, Mail, Printer, Send, Star } from 'lucide-react';

const FEEDBACK_EMAIL = 'smartsolutionsbusiness.web@gmail.com';
const ASPECT_TAGS = ['Excelente atención', 'Rapidez al cobrar', 'Buena calidad', 'Buenos precios', 'Local agradable', 'Algo por mejorar'];

export function FeedbackSurveyPage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const saleNumber = params.get('venta') || '';
  const companyName = params.get('empresa') || 'FINANCIAL INTELLIGENCE';
  const branchName = params.get('sucursal') || '';

  const [rating, setRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [qualityRating, setQualityRating] = useState(5);
  const [speedRating, setSpeedRating] = useState(5);
  const [priceRating, setPriceRating] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const mailtoHref = useMemo(() => {
    const subject = `Calificación de servicio${saleNumber ? ` — Venta ${saleNumber}` : ''} (${rating}/5★)`;
    const body = [
      `Empresa: ${companyName}`,
      branchName ? `Sucursal: ${branchName}` : null,
      saleNumber ? `Comprobante: ${saleNumber}` : null,
      `Experiencia general: ${rating} de 5 estrellas`,
      `Atención al cliente: ${serviceRating}/5`,
      `Calidad del producto: ${qualityRating}/5`,
      `Velocidad del servicio: ${speedRating}/5`,
      `Precios: ${priceRating}/5`,
      selectedTags.length > 0 ? `Aspectos: ${selectedTags.join(', ')}` : null,
      `Cliente: ${customerName.trim() || 'Anónimo'}`,
      customerEmail.trim() ? `Correo cliente: ${customerEmail.trim()}` : null,
      '',
      'Comentario:',
      comment.trim() || '(Sin comentario adicional)',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
    return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [companyName, branchName, saleNumber, rating, serviceRating, qualityRating, speedRating, priceRating, selectedTags, customerName, customerEmail, comment]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          saleNumber,
          companyName,
          branchName,
          rating,
          serviceRating,
          qualityRating,
          speedRating,
          priceRating,
          tags: selectedTags,
          customerName,
          customerEmail,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'No se pudo enviar tu opinión. Intenta de nuevo.');
      } else {
        setSubmitted(true);
      }
    } catch {
      setError('Sin conexión con el servidor. Puedes usar el botón de enviar por correo abajo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6F9] p-4">
      <div className="print-area w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F1D32] text-white">
            <Star className="h-6 w-6 fill-amber-400 text-amber-400" />
          </div>
          <h1 className="mt-3 font-display text-xl font-bold text-slate-900">
            ¡Gracias por comprar en {companyName}!
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {branchName ? `${branchName} · ` : ''}
            {saleNumber ? `Recibo ${saleNumber} · ` : ''}
            Cuéntanos en 20 segundos qué tal fue nuestro servicio.
          </p>
        </div>

        {submitted ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">¡Opinión registrada!</h2>
              <p className="mt-1 text-xs text-slate-600">
                Tu calificación de <strong>{rating}/5 estrellas</strong> quedó guardada. Para enviarla directamente a{' '}
                <strong>{FEEDBACK_EMAIL}</strong> desde tu correo, pulsa el botón de abajo.
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <a
                href={mailtoHref}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Mail className="h-4 w-4" />
                Enviar a {FEEDBACK_EMAIL}
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                Descargar / Imprimir copia en PDF
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5 text-xs">
            {/* Star rating */}
            <div className="text-center">
              <p className="font-semibold text-slate-700">¿Cómo calificas tu experiencia?</p>
              <div className="mt-2.5 flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    aria-label={`${value} estrellas`}
                    className="rounded-lg p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-9 w-9 ${
                        value <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <p className="mt-1 font-medium text-slate-500">{rating} de 5 estrellas</p>
            </div>

            {/* 4 detailed criteria */}
            <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 sm:grid-cols-2">
              {[
                { label: 'Atención al cliente', val: serviceRating, set: setServiceRating },
                { label: 'Calidad del producto', val: qualityRating, set: setQualityRating },
                { label: 'Velocidad del servicio', val: speedRating, set: setSpeedRating },
                { label: 'Precios', val: priceRating, set: setPriceRating },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2">
                  <span className="text-[11px] font-medium text-slate-700">{row.label}</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => row.set(s)}
                        aria-label={`${row.label}: ${s}`}
                        className="p-0.5"
                      >
                        <Star className={`h-4 w-4 ${s <= row.val ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Aspect tags */}
            <div>
              <p className="font-semibold text-slate-700">¿Qué destacas de tu visita?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {ASPECT_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                        active
                          ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-medium text-slate-700">Tu nombre (opcional)</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ej. Laura Gómez"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700">Tu correo (opcional)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="font-medium text-slate-700">Comentarios o sugerencias</label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Cuéntanos qué te gustó o en qué podemos mejorar..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</p>}

            <div className="no-print flex flex-col gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Enviando...' : 'Enviarme calificación'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={mailtoHref}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Enviar por correo
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Guardar PDF
                </button>
              </div>
            </div>

            <p className="text-center text-[11px] text-slate-400">
              Correo de recepción: {FEEDBACK_EMAIL}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
