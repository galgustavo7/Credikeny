export type RolUsuario = 'SUPER_ADMIN' | 'ADMIN' | 'EMPRENDEDOR';
export type TipoCredito = 'POLLOS' | 'CERDOS';
export type EstadoCredito = 'EN_REVISION' | 'APROBADO' | 'PAGADO' | 'RECHAZADO';
export type MetodoPago = 'TRANSFERENCIA' | 'EFECTIVO' | 'DEPOSITO' | 'USDC';

export interface Usuario {
  id: string;
  firebaseUid?: string;
  nombre: string;
  email: string;
  telefono: string;
  telefonoCifrado?: string;
  granja: string;
  ubicacion: string;
  passwordHash: string;
  rol: RolUsuario;
  emailVerificado: boolean;
  creadoEn: string;
}

export interface EmailVerificationToken {
  id: string;
  usuarioId: string;
  tokenHash: string;
  tipo: 'REGISTRO' | 'RESET_PASSWORD';
  expiraEn: string;
  usado: boolean;
  creadoEn: string;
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
  estado: EstadoCredito;
  descripcion: string;
  motivoRechazo?: string;
  facturaNumero?: string;
  fechaSolicitud: string;
  fechaAprobacion?: string;
  fechaVencimiento?: string;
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

export interface SecurityAuditLog {
  id: string;
  usuarioId: string | null;
  emailHmac?: string;
  accion: string;
  resultado: 'EXITO' | 'DENEGADO' | 'ERROR';
  ipHmac?: string;
  detalle?: string;
  creadoEn: string;
}

export interface DatabaseSchema {
  usuarios: Usuario[];
  verificaciones: EmailVerificationToken[];
  creditos: Credito[];
  pagos: Pago[];
  facturas: Factura[];
  tesoreria: MovimientoTesoreria[];
  auditLogs: SecurityAuditLog[];
}

export interface JwtPayload {
  userId: string;
  email: string;
  rol: RolUsuario;
  nombre: string;
}
