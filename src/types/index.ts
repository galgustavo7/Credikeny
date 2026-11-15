export type RolUsuario = 'SUPER_ADMIN' | 'ADMIN' | 'EMPRENDEDOR';
export type TipoCredito = 'POLLOS' | 'CERDOS';
export type EstadoCredito = 'EN_REVISION' | 'APROBADO' | 'PAGADO' | 'RECHAZADO';
export type MetodoPago = 'TRANSFERENCIA' | 'EFECTIVO' | 'DEPOSITO' | 'USDC';

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  telefono: string;
  granja: string;
  ubicacion: string;
  rol: RolUsuario;
  emailVerificado: boolean;
  creadoEn: string;
}

export interface Pago {
  id: string;
  creditoId: string;
  usuarioId: string;
  monto: number;
  metodo: MetodoPago;
  referencia: string;
  notas?: string;
  fechaPago: string;
}

export interface Factura {
  id: string;
  creditoId: string;
  usuarioId: string;
  numero: string;
  subtotal: number;
  intereses: number;
  total: number;
  emitidaEn: string;
  vencimiento: string;
}

export interface Credito {
  id: string;
  usuarioId: string;
  tipo: TipoCredito;
  cantidadAnimales: number;
  montoSolicitado: number;
  tasaInteres: number;
  plazoMeses: number;
  totalPagar: number;
  montoPagado: number;
  saldoPendiente: number;
  estado: EstadoCredito;
  descripcion: string;
  motivoRechazo?: string;
  facturaNumero?: string;
  fechaSolicitud: string;
  fechaAprobacion?: string;
  fechaVencimiento?: string;
  emprendedor?: {
    id: string;
    nombre: string;
    email: string;
    telefono: string;
    granja: string;
    ubicacion: string;
  } | null;
  pagos: Pago[];
  factura: Factura | null;
}

export interface DashboardMetrics {
  totalColocado: number;
  totalACobrar: number;
  totalRecuperado: number;
  saldoPendiente: number;
  interesesGenerados: number;
  tasaRecuperacion: number;
  totalEmprendedores: number;
  totalFacturas: number;
  porEstado: {
    EN_REVISION: number;
    APROBADO: number;
    PAGADO: number;
    RECHAZADO: number;
  };
  porTipo: {
    POLLOS: {
      cantidadCreditos: number;
      animalesFinanciados: number;
      capitalColocado: number;
    };
    CERDOS: {
      cantidadCreditos: number;
      animalesFinanciados: number;
      capitalColocado: number;
    };
  };
  serieMensual: Array<{
    mes: string;
    desembolsado: number;
    cobrado: number;
  }>;
}

export interface MovimientoTesoreria {
  id: string;
  tipo: 'FONDEO' | 'DESEMBOLSO' | 'RECUPERACION' | 'CONVERSION';
  moneda: 'USD' | 'MXN' | 'USDC';
  monto: number;
  montoUsdEquivalente: number;
  concepto: string;
  referencia: string;
  fecha: string;
}

export interface TesoreriaData {
  balanceUsd: number;
  balanceUsdc: number;
  balanceMxn: number;
  liquidezTotalUsd: number;
  tipoCambioMxnPorUsd: number;
  movimientos: MovimientoTesoreria[];
}
