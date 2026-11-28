import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className = '' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold transition-colors whitespace-nowrap ${className}`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'Instalar' : 'Instalar en Android'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] hover:bg-slate-50 dark:hover:bg-[#182024] text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap ${className}`}
      >
        <Smartphone className="w-3.5 h-3.5 text-cyan-700 dark:text-[#14D4E4] shrink-0" />
        <span>{compact ? 'App Móvil' : 'Instalar en Android'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.1] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {isIOS ? 'Instalar en iPhone / iPad' : 'Instalar Pollos Keny en Android'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ejecuta la aplicación en pantalla completa desde tu teléfono
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>Abre esta dirección en <strong>Safari</strong>.</li>
                <li>Toca el botón <strong>Compartir</strong> en la barra inferior.</li>
                <li>Selecciona <strong>Agregar a pantalla de inicio</strong>.</li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  {isAndroid
                    ? 'Asegúrate de abrir esta app directamente en Google Chrome (fuera de vistas embebidas).'
                    : 'Abre la URL de la aplicación en Google Chrome desde tu teléfono Android.'}
                </li>
                <li>Toca el menú superior derecho (<strong>⋮</strong>) en Chrome.</li>
                <li>
                  Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
                </li>
              </ol>
            )}

            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#080C0E] border border-slate-200 dark:border-white/[0.08]">
              <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                {typeof window !== 'undefined' ? window.location.origin : ''}
              </span>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-700 dark:bg-[#16C4D3] text-white dark:text-[#041417] text-[11px] font-semibold shrink-0"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copiado' : 'Copiar URL'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-[#182126] hover:bg-slate-200 dark:hover:bg-[#222D33] text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
