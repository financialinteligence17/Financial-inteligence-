import { useState } from 'react';
import { Cloud, CheckCircle2, Lock, LogIn } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setError('Cerraste la ventana de inicio de sesión. Pulsa el botón nuevamente para entrar.');
      } else {
        setError('No pudimos iniciar sesión con Google en este momento. Intenta de nuevo.');
      }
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
            <p className="text-sm text-slate-500">Tus datos siempre guardados y seguros</p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-700">
          Inicia sesión con tu cuenta de Google para que todos tus <strong>productos, ventas, clientes e inventario</strong> queden guardados automáticamente en la nube, aunque cierres la aplicación o cambies de celular.
        </p>

        <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>Paso 1: Pulsa el botón azul de abajo.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>Paso 2: Elige tu correo de Google.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
            <span>Solo tú puedes ver y editar la información de tu negocio.</span>
          </li>
        </ul>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          disabled={loading}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
        >
          <LogIn className="h-5 w-5" />
          {loading ? 'Abriendo Google...' : 'Entrar con Google'}
        </button>
      </div>
    </div>
  );
}
