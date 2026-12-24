import { useState } from 'react';
import { CheckCircle2, Cloud, Eye, EyeOff, Lock, LogIn, User, UserPlus } from 'lucide-react';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  registerOwnerAccount,
  signInOwnerAccount,
} from '../lib/firebase';

const LAST_OWNER_KEY = 'fi_last_owner_name_v1';

function loadLastOwner(): string {
  try {
    return window.localStorage.getItem(LAST_OWNER_KEY) || '';
  } catch {
    return '';
  }
}

function saveLastOwner(name: string) {
  try {
    window.localStorage.setItem(LAST_OWNER_KEY, name.trim());
  } catch {
    // ignore storage errors
  }
}

function getFriendlyAuthError(err: unknown): { message: string; showProviderHint?: boolean } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : err instanceof Error
      ? err.message
      : '';

  if (code.includes('auth/operation-not-allowed')) {
    return {
      message:
        'Falta activar el acceso con usuario y contraseña en Firebase (solo se hace una vez). Abre el enlace de abajo, activa "Correo electrónico/contraseña" y vuelve a intentarlo.',
      showProviderHint: true,
    };
  }
  if (
    code.includes('auth/invalid-credential') ||
    code.includes('auth/wrong-password') ||
    code.includes('auth/user-not-found')
  ) {
    return {
      message:
        'El nombre del propietario o la contraseña no coinciden. Revisa cómo los escribiste e intenta de nuevo.',
    };
  }
  if (code.includes('auth/email-already-in-use')) {
    return {
      message:
        'Ese nombre de propietario ya está registrado. Si es tu cuenta, pulsa "Ya tengo cuenta" y escribe tu contraseña. Si eres otra persona, agrega tu apellido.',
    };
  }
  if (code.includes('auth/weak-password')) {
    return {
      message: 'La contraseña debe tener al menos 6 letras o números.',
    };
  }
  if (code.includes('auth/network-request-failed')) {
    return {
      message: 'No hay conexión a internet en este momento. Revisa tu Wi-Fi o datos móviles.',
    };
  }
  if (code.includes('auth/too-many-requests')) {
    return {
      message: 'Hubo muchos intentos seguidos. Espera un minuto y vuelve a intentar.',
    };
  }
  return {
    message: 'No pudimos iniciar sesión en este momento. Revisa tus datos e intenta nuevamente.',
  };
}

export function AuthGate() {
  const initialOwner = loadLastOwner();
  const [mode, setMode] = useState<'login' | 'register'>(initialOwner ? 'login' : 'register');
  const [ownerName, setOwnerName] = useState(initialOwner);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showProviderHint, setShowProviderHint] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setShowProviderHint(false);

    const cleanName = ownerName.trim();
    if (cleanName.length < 3) {
      setError('Escribe el nombre del propietario (mínimo 3 letras).');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 letras o números.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Las dos contraseñas no coinciden. Escríbelas igual en ambos cuadros.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'register') {
        await registerOwnerAccount(cleanName, password);
      } else {
        await signInOwnerAccount(cleanName, password);
      }
      saveLastOwner(cleanName);
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setError(friendly.message);
      setShowProviderHint(Boolean(friendly.showProviderHint));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
            <Cloud className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              FINANCIAL INTELLIGENCE
            </h1>
            <p className="text-sm text-slate-500">Acceso del propietario en la nube</p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          {mode === 'register'
            ? 'Crea tu acceso por primera vez con tu nombre y una contraseña fácil de recordar. Así todos tus productos, ventas y clientes quedarán guardados siempre.'
            : 'Escribe el nombre del propietario y tu contraseña para entrar a tu negocio con todos tus datos guardados.'}
        </p>

        {/* Selector claro de pestañas */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
              setShowProviderHint(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="h-4 w-4" />
            Ya tengo cuenta
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
              setShowProviderHint(false);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Primera vez
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="owner-name" className="block text-sm font-semibold text-slate-800">
              Nombre del propietario
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="owner-name"
                type="text"
                autoComplete="username"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Ej. Carlos Pérez"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3 text-base text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="owner-password" className="block text-sm font-semibold text-slate-800">
              {mode === 'register' ? 'Crea una contraseña' : 'Contraseña'}
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="owner-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 letras o números"
                className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-11 text-base text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="owner-password-confirm" className="block text-sm font-semibold text-slate-800">
                Repite la contraseña
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="owner-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Escríbela igual que arriba"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3 text-base text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <p>{error}</p>
              {showProviderHint && (
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block font-semibold underline hover:text-red-900"
                >
                  Abrir configuración en Firebase →
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
          >
            {mode === 'register' ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
            {loading
              ? 'Ingresando...'
              : mode === 'register'
              ? 'Crear mi acceso y entrar'
              : 'Entrar a mi negocio'}
          </button>
        </form>

        <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Anota tu nombre exacto y contraseña para volver a entrar desde cualquier celular o computador.</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>Cada propietario tiene su propia base de datos privada en la nube.</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
