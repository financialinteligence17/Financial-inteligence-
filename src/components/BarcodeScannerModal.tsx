import { useEffect, useRef, useState } from 'react';
import { Camera, Search } from 'lucide-react';
import { Modal } from './Modal';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

type BarcodeDetectorResult = { rawValue?: string };
type BarcodeDetectorLike = { detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]> };

export function BarcodeScannerModal({ open, onClose, onDetected }: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [status, setStatus] = useState<'starting' | 'active' | 'unsupported' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    const start = async () => {
      const DetectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      if (!navigator.mediaDevices?.getUserMedia || !DetectorCtor) {
        setStatus('unsupported');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const detector = new DetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
        });
        setStatus('active');

        const scanLoop = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes.find((c) => c.rawValue)?.rawValue?.trim();
            if (value) {
              onDetected(value);
              onClose();
              return;
            }
          } catch {
            // Skip frame errors
          }
          rafId = window.requestAnimationFrame(() => void scanLoop());
        };
        rafId = window.requestAnimationFrame(() => void scanLoop());
      } catch (err) {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'No se pudo acceder a la cámara.');
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onDetected]);

  return (
    <Modal
      open={open}
      title="Escáner de códigos de barras"
      subtitle="Usa la cámara, un lector USB/Bluetooth o escribe el código."
      onClose={onClose}
      size="sm"
    >
      <div className="space-y-3 text-xs">
        {status === 'active' || status === 'starting' ? (
          <div className="relative overflow-hidden rounded-xl bg-slate-900">
            <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" />
            <div className="pointer-events-none absolute inset-x-6 top-1/2 h-0.5 -translate-y-1/2 bg-emerald-400/90 shadow-[0_0_8px_#34d399]" />
            {status === 'starting' && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 text-white">
                <Camera className="mr-2 h-4 w-4 animate-pulse" /> Iniciando cámara...
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
            {status === 'unsupported'
              ? 'Este navegador no soporta lectura directa por cámara. Usa tu lector USB/Bluetooth (funciona como teclado) o escribe el código abajo.'
              : `No se pudo abrir la cámara (${errorMsg}). Usa tu lector USB/Bluetooth o escribe el código abajo.`}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualCode.trim()) return;
            onDetected(manualCode.trim());
            setManualCode('');
            onClose();
          }}
          className="flex gap-2"
        >
          <input
            autoFocus
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Escanea con lector USB o escribe SKU/código"
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-3 py-2 font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Search className="h-3.5 w-3.5" />
            Buscar
          </button>
        </form>
      </div>
    </Modal>
  );
}
