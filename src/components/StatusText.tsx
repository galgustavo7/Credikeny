import { CheckCircle2, Clock, ShieldCheck, XCircle } from 'lucide-react';
import type { EstadoCredito } from '../types';
import { formatEstado } from '../lib/format';

export function StatusText({ estado }: { estado: EstadoCredito }) {
  switch (estado) {
    case 'EN_REVISION':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatEstado(estado)}</span>
        </span>
      );
    case 'APROBADO':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatEstado(estado)}</span>
        </span>
      );
    case 'PAGADO':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatEstado(estado)}</span>
        </span>
      );
    case 'RECHAZADO':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{formatEstado(estado)}</span>
        </span>
      );
  }
}
