import type {
  Credito,
  DashboardMetrics,
  MetodoPago,
  TesoreriaData,
  TipoCredito,
  Usuario,
} from '../types';

const TOKEN_KEY = 'keny_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Error ${response.status} al comunicarse con el servidor.`);
  }
  return data as T;
}

export const api = {
  login(email: string, password: string) {
    return request<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  firebaseSession(payload: {
    idToken: string;
    nombre?: string;
    granja?: string;
    ubicacion?: string;
    telefono?: string;
  }) {
    return request<{ token: string; usuario: Usuario }>('/auth/firebase', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  register(payload: {
    nombre: string;
    email: string;
    password: string;
    telefono: string;
    granja: string;
    ubicacion: string;
  }) {
    return request<{
      mensaje: string;
      token: string;
      usuario: Usuario;
      verificationPreview?: { userId: string; token: string };
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ usuario: Usuario }>('/auth/me');
  },

  verifyEmail(userId: string, token: string) {
    return request<{ mensaje: string; usuario: Usuario }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ userId, token }),
    });
  },

  reenviarVerificacion(email: string) {
    return request<{
      mensaje: string;
      verificationPreview?: { userId: string; token: string };
    }>('/auth/reenviar-verificacion', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  forgotPassword(email: string) {
    return request<{
      mensaje: string;
      resetPreview?: { userId: string; token: string };
    }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(userId: string, token: string, newPassword: string) {
    return request<{ mensaje: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ userId, token, newPassword }),
    });
  },

  getMisCreditos() {
    return request<{ creditos: Credito[] }>('/creditos/mis-creditos');
  },

  solicitarCredito(payload: {
    tipo: TipoCredito;
    cantidadAnimales: number;
    montoSolicitado: number;
    plazoMeses: number;
    descripcion: string;
  }) {
    return request<{ mensaje: string; credito: Credito }>('/creditos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminCreditos(params?: { estado?: string; tipo?: string; q?: string }) {
    const search = new URLSearchParams();
    if (params?.estado) search.set('estado', params.estado);
    if (params?.tipo) search.set('tipo', params.tipo);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString();
    return request<{ creditos: Credito[] }>(`/creditos${qs ? `?${qs}` : ''}`);
  },

  aprobarCredito(id: string, tasaInteres: number, fechaVencimiento: string) {
    return request<{ mensaje: string; credito: Credito }>(`/creditos/${id}/aprobar`, {
      method: 'PATCH',
      body: JSON.stringify({ tasaInteres, fechaVencimiento }),
    });
  },

  rechazarCredito(id: string, motivoRechazo: string) {
    return request<{ mensaje: string; credito: Credito }>(`/creditos/${id}/rechazar`, {
      method: 'PATCH',
      body: JSON.stringify({ motivoRechazo }),
    });
  },

  registrarPago(
    creditoId: string,
    payload: { monto: number; metodo: MetodoPago; referencia: string; notas?: string }
  ) {
    return request<{ mensaje: string; credito: Credito }>(`/creditos/${creditoId}/pagos`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMetrics() {
    return request<{ metrics: DashboardMetrics }>('/creditos/metrics');
  },

  getTesoreria() {
    return request<{ tesoreria: TesoreriaData }>('/creditos/tesoreria');
  },

  registrarMovimientoTesoreria(payload: {
    tipo: 'FONDEO' | 'CONVERSION';
    moneda: 'USD' | 'MXN' | 'USDC';
    monto: number;
    concepto: string;
  }) {
    return request('/creditos/tesoreria', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadFacturaPdf(creditoId: string, filenameFallback = 'factura-keny.pdf') {
    const token = getStoredToken();
    const res = await fetch(`/api/creditos/${creditoId}/factura-pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No se pudo generar la factura PDF.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filenameFallback;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
