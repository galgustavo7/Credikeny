import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import { encryptPii } from './crypto.ts';
import type { DatabaseSchema, Usuario, Credito, Pago, Factura, MovimientoTesoreria } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'keny-store.json');

function buildSeedData(): DatabaseSchema {
  const adminPass = bcrypt.hashSync('AdminKeny2026!', 12);
  const demoPass = bcrypt.hashSync('Keny2026!', 12);

  const adminId = 'usr-admin-001';
  const analistaId = 'usr-admin-002';
  const mariaId = 'usr-emp-001';
  const carlosId = 'usr-emp-002';
  const luciaId = 'usr-emp-003';
  const robertoId = 'usr-emp-004';

  const usuarios: Usuario[] = [
    {
      id: adminId,
      nombre: 'Keny Rodríguez',
      email: 'admin@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 55 4120 8800'),
      granja: 'Corporativo Pollos Keny',
      ubicacion: 'Jalisco, MX',
      passwordHash: adminPass,
      rol: 'SUPER_ADMIN',
      emailVerificado: true,
      creadoEn: '2026-01-10T09:00:00.000Z',
    },
    {
      id: analistaId,
      nombre: 'Sofía Herrera',
      email: 'analista@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 33 8821 4410'),
      granja: 'Mesa de Riesgo Agropecuario',
      ubicacion: 'Guadalajara, MX',
      passwordHash: demoPass,
      rol: 'ADMIN',
      emailVerificado: true,
      creadoEn: '2026-01-15T10:30:00.000Z',
    },
    {
      id: mariaId,
      nombre: 'María Elena Vásquez',
      email: 'maria.granja@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 442 518 2201'),
      granja: 'Granja El Amanecer',
      ubicacion: 'Querétaro, MX',
      passwordHash: demoPass,
      rol: 'EMPRENDEDOR',
      emailVerificado: true,
      creadoEn: '2026-02-04T14:20:00.000Z',
    },
    {
      id: carlosId,
      nombre: 'Carlos Mendoza',
      email: 'carlos.porcinos@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 477 601 9340'),
      granja: 'Porcícola San Marcos',
      ubicacion: 'Guanajuato, MX',
      passwordHash: demoPass,
      rol: 'EMPRENDEDOR',
      emailVerificado: true,
      creadoEn: '2026-03-11T11:15:00.000Z',
    },
    {
      id: luciaId,
      nombre: 'Lucía Ramírez',
      email: 'lucia.avicola@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 222 490 7731'),
      granja: 'Avícola La Esperanza',
      ubicacion: 'Puebla, MX',
      passwordHash: demoPass,
      rol: 'EMPRENDEDOR',
      emailVerificado: true,
      creadoEn: '2026-04-22T16:40:00.000Z',
    },
    {
      id: robertoId,
      nombre: 'Roberto Torres',
      email: 'roberto.campo@polloskeny.com',
      telefono: '',
      telefonoCifrado: encryptPii('+52 961 312 4099'),
      granja: 'Finca Los Robles',
      ubicacion: 'Chiapas, MX',
      passwordHash: demoPass,
      rol: 'EMPRENDEDOR',
      emailVerificado: false,
      creadoEn: '2026-11-02T08:45:00.000Z',
    },
  ];

  const creditos: Credito[] = [
    {
      id: 'cred-1001',
      usuarioId: mariaId,
      tipo: 'POLLOS',
      cantidadAnimales: 600,
      montoSolicitado: 4200,
      tasaInteres: 8.5,
      plazoMeses: 6,
      totalPagar: 4557,
      montoPagado: 2400,
      estado: 'APROBADO',
      descripcion: 'Lote de 600 pollos de engorde Ross 308 + alimento balanceado fase inicial y finalización.',
      facturaNumero: 'FAC-2026-1001',
      fechaSolicitud: '2026-08-05T10:15:00.000Z',
      fechaAprobacion: '2026-08-07T15:30:00.000Z',
      fechaVencimiento: '2027-02-07',
    },
    {
      id: 'cred-1002',
      usuarioId: carlosId,
      tipo: 'CERDOS',
      cantidadAnimales: 28,
      montoSolicitado: 7500,
      tasaInteres: 9.0,
      plazoMeses: 9,
      totalPagar: 8175,
      montoPagado: 3175,
      estado: 'APROBADO',
      descripcion: 'Adquisición de 28 lechones destetados y adecuación de comederos automáticos.',
      facturaNumero: 'FAC-2026-1002',
      fechaSolicitud: '2026-09-12T09:00:00.000Z',
      fechaAprobacion: '2026-09-14T11:20:00.000Z',
      fechaVencimiento: '2027-06-14',
    },
    {
      id: 'cred-1003',
      usuarioId: luciaId,
      tipo: 'POLLOS',
      cantidadAnimales: 400,
      montoSolicitado: 2800,
      tasaInteres: 7.5,
      plazoMeses: 4,
      totalPagar: 3010,
      montoPagado: 3010,
      estado: 'PAGADO',
      descripcion: 'Ciclo completo avícola primavera-verano 400 aves con vacunas y suplementos.',
      facturaNumero: 'FAC-2026-1003',
      fechaSolicitud: '2026-05-03T13:10:00.000Z',
      fechaAprobacion: '2026-05-04T17:00:00.000Z',
      fechaVencimiento: '2026-09-04',
    },
    {
      id: 'cred-1004',
      usuarioId: mariaId,
      tipo: 'POLLOS',
      cantidadAnimales: 850,
      montoSolicitado: 5800,
      tasaInteres: 8.5,
      plazoMeses: 6,
      totalPagar: 6293,
      montoPagado: 0,
      estado: 'EN_REVISION',
      descripcion: 'Expansión nave B para 850 pollos de engorde y sistema de bebederos niple.',
      fechaSolicitud: '2026-11-11T14:50:00.000Z',
    },
    {
      id: 'cred-1005',
      usuarioId: carlosId,
      tipo: 'CERDOS',
      cantidadAnimales: 40,
      montoSolicitado: 10500,
      tasaInteres: 9.0,
      plazoMeses: 12,
      totalPagar: 11445,
      montoPagado: 0,
      estado: 'EN_REVISION',
      descripcion: 'Segundo módulo de engorda porcícola (40 cabezas) con biodigestor básico.',
      fechaSolicitud: '2026-11-13T16:10:00.000Z',
    },
    {
      id: 'cred-1006',
      usuarioId: luciaId,
      tipo: 'CERDOS',
      cantidadAnimales: 12,
      montoSolicitado: 3200,
      tasaInteres: 9.0,
      plazoMeses: 6,
      totalPagar: 3488,
      montoPagado: 0,
      estado: 'RECHAZADO',
      descripcion: 'Prueba piloto de cría porcina sin infraestructura previa de corral.',
      motivoRechazo: 'Se requiere constancia de adecuación sanitaria de corrales antes de liberar capital porcícola.',
      fechaSolicitud: '2026-10-08T10:00:00.000Z',
    },
  ];

  const facturas: Factura[] = [
    {
      id: 'fac-1001',
      creditoId: 'cred-1001',
      usuarioId: mariaId,
      numero: 'FAC-2026-1001',
      subtotal: 4200,
      intereses: 357,
      total: 4557,
      emitidaEn: '2026-08-07T15:30:00.000Z',
      vencimiento: '2027-02-07',
    },
    {
      id: 'fac-1002',
      creditoId: 'cred-1002',
      usuarioId: carlosId,
      numero: 'FAC-2026-1002',
      subtotal: 7500,
      intereses: 675,
      total: 8175,
      emitidaEn: '2026-09-14T11:20:00.000Z',
      vencimiento: '2027-06-14',
    },
    {
      id: 'fac-1003',
      creditoId: 'cred-1003',
      usuarioId: luciaId,
      numero: 'FAC-2026-1003',
      subtotal: 2800,
      intereses: 210,
      total: 3010,
      emitidaEn: '2026-05-04T17:00:00.000Z',
      vencimiento: '2026-09-04',
    },
  ];

  const pagos: Pago[] = [
    {
      id: 'pag-2001',
      creditoId: 'cred-1003',
      usuarioId: luciaId,
      monto: 1505,
      metodo: 'TRANSFERENCIA',
      referencia: 'SPEI-8839201',
      notas: 'Primer abono de ciclo avícola',
      fechaPago: '2026-07-04T11:00:00.000Z',
    },
    {
      id: 'pag-2002',
      creditoId: 'cred-1003',
      usuarioId: luciaId,
      monto: 1505,
      metodo: 'TRANSFERENCIA',
      referencia: 'SPEI-9012440',
      notas: 'Liquidación total anticipada',
      fechaPago: '2026-08-29T15:40:00.000Z',
    },
    {
      id: 'pag-2003',
      creditoId: 'cred-1001',
      usuarioId: mariaId,
      monto: 1200,
      metodo: 'DEPOSITO',
      referencia: 'DEP-440219',
      notas: 'Cuota mes 1 y 2',
      fechaPago: '2026-09-20T09:15:00.000Z',
    },
    {
      id: 'pag-2004',
      creditoId: 'cred-1001',
      usuarioId: mariaId,
      monto: 1200,
      metodo: 'TRANSFERENCIA',
      referencia: 'SPEI-551902',
      notas: 'Cuota mes 3',
      fechaPago: '2026-10-22T14:05:00.000Z',
    },
    {
      id: 'pag-2005',
      creditoId: 'cred-1002',
      usuarioId: carlosId,
      monto: 3175,
      metodo: 'USDC',
      referencia: 'TX-0x89A1...44C2',
      notas: 'Abono inicial vía liquidación digital',
      fechaPago: '2026-10-28T17:30:00.000Z',
    },
  ];

  const tesoreria: MovimientoTesoreria[] = [
    {
      id: uuid(),
      tipo: 'FONDEO',
      moneda: 'USD',
      monto: 45000,
      montoUsdEquivalente: 45000,
      concepto: 'Capital inicial Fondo Avícola y Porcícola 2026',
      referencia: 'CAP-2026-001',
      fecha: '2026-01-12T10:00:00.000Z',
    },
    {
      id: uuid(),
      tipo: 'FONDEO',
      moneda: 'USDC',
      monto: 18500,
      montoUsdEquivalente: 18500,
      concepto: 'Reserva de liquidez digital para desembolsos rápidos',
      referencia: 'USDC-RES-09',
      fecha: '2026-04-18T12:00:00.000Z',
    },
    {
      id: uuid(),
      tipo: 'DESEMBOLSO',
      moneda: 'USD',
      monto: -4200,
      montoUsdEquivalente: -4200,
      concepto: 'Desembolso FAC-2026-1001 · Granja El Amanecer',
      referencia: 'FAC-2026-1001',
      fecha: '2026-08-07T15:30:00.000Z',
    },
    {
      id: uuid(),
      tipo: 'DESEMBOLSO',
      moneda: 'USD',
      monto: -7500,
      montoUsdEquivalente: -7500,
      concepto: 'Desembolso FAC-2026-1002 · Porcícola San Marcos',
      referencia: 'FAC-2026-1002',
      fecha: '2026-09-14T11:20:00.000Z',
    },
    {
      id: uuid(),
      tipo: 'RECUPERACION',
      moneda: 'USDC',
      monto: 3175,
      montoUsdEquivalente: 3175,
      concepto: 'Cobro abono Porcícola San Marcos (USDC)',
      referencia: 'TX-0x89A1...44C2',
      fecha: '2026-10-28T17:30:00.000Z',
    },
  ];

  return {
    usuarios,
    verificaciones: [],
    creditos,
    pagos,
    facturas,
    tesoreria,
    auditLogs: [],
  };
}

class Store {
  private data: DatabaseSchema;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.data = JSON.parse(raw) as DatabaseSchema;
        let migrated = false;
        if (!Array.isArray(this.data.auditLogs)) {
          this.data.auditLogs = [];
          migrated = true;
        }
        for (const u of this.data.usuarios) {
          if (u.telefono && !u.telefonoCifrado) {
            u.telefonoCifrado = encryptPii(u.telefono);
            u.telefono = '';
            migrated = true;
          }
        }
        if (migrated) {
          this.save();
        }
      } catch {
        this.data = buildSeedData();
        this.save();
      }
    } else {
      this.data = buildSeedData();
      this.save();
    }
  }

  public read(): DatabaseSchema {
    return this.data;
  }

  public save(): void {
    const tmpPath = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_FILE);
  }

  public mutate<T>(fn: (db: DatabaseSchema) => T): T {
    const result = fn(this.data);
    this.save();
    return result;
  }
}

export const db = new Store();
