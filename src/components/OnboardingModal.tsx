import { FormEvent, useRef, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { compressImageFile } from '../utils/image';

export interface OnboardingCompanyPayload {
  name: string;
  tradeId?: string;
  currency?: string;
  country?: string;
  ownerName: string;
  ownerEmail: string;
  phone?: string;
  email?: string;
  address?: string;
  logoUrl?: string;
  branchName?: string;
  initialCashBalance?: number;
}

interface OnboardingModalProps {
  open: boolean;
  onCreateCompany: (payload: OnboardingCompanyPayload) => void;
  onSkipDemo: () => void;
}

const CURRENCIES = [
  { code: 'COP', label: 'COP — Peso colombiano' },
  { code: 'USD', label: 'USD — Dólar estadounidense' },
  { code: 'MXN', label: 'MXN — Peso mexicano' },
  { code: 'EUR', label: 'EUR — Euro' },
];

export function OnboardingModal({ open, onCreateCompany, onSkipDemo }: OnboardingModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [tradeId, setTradeId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [currency, setCurrency] = useState('COP');
  const [country, setCountry] = useState('Colombia');
  const [branchName, setBranchName] = useState('Sucursal Principal');
  const [initialCashBalance, setInitialCashBalance] = useState('0');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [logoError, setLogoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  if (!open) return null;

  const handleLogoSelected = async (file?: File) => {
    if (!file) return;
    setLogoError(null);
    setUploadingLogo(true);
    try {
      const compressed = await compressImageFile(file, 360, 0.84);
      setLogoUrl(compressed);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'No se pudo cargar el logo.');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Escribe el nombre comercial de tu empresa.');
      return;
    }
    if (!ownerName.trim()) {
      setFormError('Escribe el nombre del propietario o administrador.');
      return;
    }
    if (!ownerEmail.trim()) {
      setFormError('Escribe el correo del propietario.');
      return;
    }

    onCreateCompany({
      name: name.trim(),
      tradeId: tradeId.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || ownerEmail.trim(),
      address: address.trim() || undefined,
      currency,
      country: country.trim() || 'Colombia',
      branchName: branchName.trim() || 'Sucursal Principal',
      initialCashBalance: Math.max(0, Number(initialCashBalance) || 0),
      ownerName: ownerName.trim(),
      ownerEmail: ownerEmail.trim(),
      logoUrl: logoUrl || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0F1D32]/90 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="my-4 w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="grid lg:grid-cols-12">
          {/* Panel de bienvenida */}
          <div className="flex flex-col justify-between bg-[#0F1D32] p-6 text-white sm:p-8 lg:col-span-4">
            <div>
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1D4ED8] text-white shadow-lg">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-300">
                    Bienvenido a
                  </p>
                  <p className="text-sm font-bold tracking-wide text-white">
                    FINANCIAL INTELLIGENCE
                  </p>
                </div>
              </div>

              <h1 id="onboarding-title" className="text-2xl font-bold leading-tight text-white">
                Crea tu empresa y empieza en un minuto
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Configura los datos principales de tu negocio, tu sucursal y tu caja inicial para
                empezar a vender, controlar inventario y recibir análisis desde el primer momento.
              </p>

              <ul className="mt-6 space-y-3 text-xs text-slate-200">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Espacio aislado y listo para tu marca, logo y recibos.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Punto de venta con carrito instantáneo y código QR de encuesta.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Inteligencia empresarial, predicción de ventas y simulador.</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-slate-300">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" />
                <p>
                  Tus datos se guardan de forma privada en este equipo y navegador. Puedes exportar
                  o restaurar copias de seguridad JSON cuando quieras desde{' '}
                  <span className="font-semibold text-white">Configuración</span>.
                </p>
              </div>
            </div>
          </div>

          {/* Formulario de configuración */}
          <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-8 lg:col-span-8">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Datos de tu empresa</h2>
                <p className="text-xs text-slate-500">
                  Podrás editar cualquier campo más adelante en Configuración.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt="Logo de la empresa"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLogoSelected(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    {uploadingLogo ? 'Cargando...' : logoUrl ? 'Cambiar logo' : 'Subir logo'}
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" /> Quitar logo
                    </button>
                  )}
                </div>
              </div>
            </div>

            {logoError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {logoError}
              </div>
            )}

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

            {/* Información comercial */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nombre comercial de tu empresa <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Tienda & Café La Estación"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Identificación comercial (opcional)
                </label>
                <input
                  type="text"
                  value={tradeId}
                  onChange={(e) => setTradeId(e.target.value)}
                  placeholder="Ej: ID-COM-001"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Teléfono del negocio
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej: +57 300 000 0000"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Correo del negocio (opcional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@tunegocio.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Dirección</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ej: Calle 10 # 25-40"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Moneda</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">País</label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Colombia"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* Sucursal y caja inicial */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Store className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Sucursal y caja inicial
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nombre de la sucursal principal
                  </label>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="Sucursal Principal"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Wallet className="h-3.5 w-3.5 text-emerald-600" />
                    Saldo inicial de caja ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={initialCashBalance}
                    onChange={(e) => setInitialCashBalance(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </div>

            {/* Propietario */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Cuenta del propietario
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tu nombre <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Ej: Laura Gómez"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tu correo <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="laura@tunegocio.com"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-[#1D4ED8] focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </div>

            {/* Acciones */}
            <div className="flex flex-col-reverse items-stretch gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={onSkipDemo}
                className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                Explorar primero con datos de demostración
              </button>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-300"
              >
                <Sparkles className="h-4 w-4" />
                Crear mi empresa y empezar
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
