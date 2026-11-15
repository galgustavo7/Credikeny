export function formatCurrency(value: number, currency: 'USD' | 'MXN' | 'USDC' = 'USD'): string {
  const formatted = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sign = value < 0 ? '-' : '';
  if (currency === 'MXN') return `${sign}$${formatted} MXN`;
  if (currency === 'USDC') return `${sign}${formatted} USDC`;
  return `${sign}$${formatted}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTipo(tipo: 'POLLOS' | 'CERDOS'): string {
  return tipo === 'POLLOS' ? 'Avícola (Pollos)' : 'Porcícola (Cerdos)';
}

export function formatEstado(estado: 'EN_REVISION' | 'APROBADO' | 'PAGADO' | 'RECHAZADO'): string {
  switch (estado) {
    case 'EN_REVISION':
      return 'En revisión';
    case 'APROBADO':
      return 'Aprobado';
    case 'PAGADO':
      return 'Pagado';
    case 'RECHAZADO':
      return 'Rechazado';
  }
}
