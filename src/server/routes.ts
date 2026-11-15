import { Router } from 'express';
import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { db } from './db.ts';
import { authMiddleware, requiereEmailVerificado, signToken, soloAdmin } from './auth.ts';
import { blindIndex, decryptPii, encryptPii } from './crypto.ts';
import { adminAuth } from './firebase-admin.ts';
import { generateInvoicePdfBuffer } from './pdf.ts';
import type { Credito, DatabaseSchema, MetodoPago, RolUsuario, TipoCredito, Usuario } from './types.ts';

const router = Router();
const BOOTSTRAP_ADMIN_EMAILS = new Set(['galgustavo7@gmail.com', 'admin@polloskeny.com']);

function recordAudit(
  store: DatabaseSchema,
  params: {
    usuarioId: string | null;
    email?: string;
    accion: string;
    resultado: 'EXITO' | 'DENEGADO' | 'ERROR';
    req: Request;
    detalle?: string;
  }
) {
  const clientIp = params.req.ip || params.req.socket?.remoteAddress || 'unknown';
  store.auditLogs.unshift({
    id: uuid(),
    usuarioId: params.usuarioId,
    emailHmac: params.email ? blindIndex(params.email) : undefined,
    accion: params.accion,
    resultado: params.resultado,
    ipHmac: blindIndex(clientIp),
    detalle: params.detalle,
    creadoEn: new Date().toISOString(),
  });
  if (store.auditLogs.length > 1000) {
    store.auditLogs.length = 1000;
  }
}

function sanitizeUser(u: Usuario) {
  const telefono = decryptPii(u.telefonoCifrado || u.telefono) || 'No especificado';
  return {
    id: u.id,
    nombre: u.nombre,
    email: u.email,
    telefono,
    granja: u.granja,
    ubicacion: u.ubicacion,
    rol: u.rol,
    emailVerificado: u.emailVerificado,
    creadoEn: u.creadoEn,
  };
}

function enrichCredito(c: Credito) {
  const store = db.read();
  const usuario = store.usuarios.find((u) => u.id === c.usuarioId);
  const pagos = store.pagos
    .filter((p) => p.creditoId === c.id)
    .sort((a, b) => new Date(b.fechaPago).getTime() - new Date(a.fechaPago).getTime());
  const factura = store.facturas.find((f) => f.creditoId === c.id);
  const saldoPendiente = Math.max(0, Number((c.totalPagar - c.montoPagado).toFixed(2)));

  return {
    ...c,
    saldoPendiente,
    emprendedor: usuario
      ? {
          id: usuario.id,
          nombre: usuario.nombre,
          email: usuario.email,
          telefono: decryptPii(usuario.telefonoCifrado || usuario.telefono) || 'No especificado',
          granja: usuario.granja,
          ubicacion: usuario.ubicacion,
        }
      : null,
    pagos,
    factura: factura || null,
  };
}

// ==========================================
// AUTH ROUTES
// ==========================================

router.post('/auth/register', async (req: Request, res: Response) => {
  try {
    const { nombre, email, password, telefono, granja, ubicacion } = req.body as {
      nombre?: string;
      email?: string;
      password?: string;
      telefono?: string;
      granja?: string;
      ubicacion?: string;
    };

    if (!nombre?.trim() || !email?.trim() || !password) {
      res.status(400).json({ error: 'Nombre, correo y contraseña requeridos.' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.read().usuarios.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'Ya existe una cuenta registrada con este correo.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 8);
    const userId = `usr-${uuid().slice(0, 8)}`;

    const newUser: Usuario = {
      id: userId,
      nombre: nombre.trim(),
      email: normalizedEmail,
      telefono: '',
      telefonoCifrado: encryptPii(telefono?.trim() || 'No especificado'),
      granja: granja?.trim() || 'Granja Independiente',
      ubicacion: ubicacion?.trim() || 'México',
      passwordHash,
      rol: 'EMPRENDEDOR',
      emailVerificado: false,
      creadoEn: new Date().toISOString(),
    };

    db.mutate((store) => {
      store.usuarios.push(newUser);
      store.verificaciones.push({
        id: uuid(),
        usuarioId: userId,
        tokenHash,
        tipo: 'REGISTRO',
        expiraEn: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        usado: false,
        creadoEn: new Date().toISOString(),
      });
      recordAudit(store, {
        usuarioId: userId,
        email: normalizedEmail,
        accion: 'REGISTRO_USUARIO',
        resultado: 'EXITO',
        req,
      });
    });

    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      rol: newUser.rol,
      nombre: newUser.nombre,
    });

    res.status(201).json({
      mensaje: 'Cuenta creada. Verifica tu correo para habilitar solicitudes de crédito.',
      token,
      usuario: sanitizeUser(newUser),
      verificationPreview: {
        userId: newUser.id,
        token: rawToken,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.read().usuarios.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      db.mutate((store) => {
        recordAudit(store, {
          usuarioId: null,
          email: normalizedEmail,
          accion: 'LOGIN_PASSWORD',
          resultado: 'DENEGADO',
          req,
          detalle: 'Usuario no registrado',
        });
      });
      res.status(401).json({ error: 'Credenciales incorrectas.' });
      return;
    }

    const valid = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!valid) {
      db.mutate((store) => {
        recordAudit(store, {
          usuarioId: user.id,
          email: normalizedEmail,
          accion: 'LOGIN_PASSWORD',
          resultado: 'DENEGADO',
          req,
          detalle: 'Contraseña inválida',
        });
      });
      res.status(401).json({ error: 'Credenciales incorrectas.' });
      return;
    }

    db.mutate((store) => {
      recordAudit(store, {
        usuarioId: user.id,
        email: normalizedEmail,
        accion: 'LOGIN_PASSWORD',
        resultado: 'EXITO',
        req,
      });
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      rol: user.rol,
      nombre: user.nombre,
    });

    res.json({
      token,
      usuario: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/auth/firebase', async (req: Request, res: Response) => {
  try {
    const { idToken, nombre, granja, ubicacion, telefono } = req.body as {
      idToken?: string;
      nombre?: string;
      granja?: string;
      ubicacion?: string;
      telefono?: string;
    };

    if (!idToken) {
      res.status(400).json({ error: 'Token de autenticación requerido.' });
      return;
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email) {
      res.status(400).json({ error: 'La cuenta de Google no proporcionó un correo electrónico.' });
      return;
    }

    const normalizedEmail = decoded.email.trim().toLowerCase();
    const isBootstrapAdmin = BOOTSTRAP_ADMIN_EMAILS.has(normalizedEmail) && decoded.email_verified === true;

    const syncedUser = db.mutate((store) => {
      let existing = store.usuarios.find(
        (u) => u.firebaseUid === decoded.uid || u.email.toLowerCase() === normalizedEmail
      );

      if (existing) {
        existing.firebaseUid = decoded.uid;
        if (decoded.email_verified) {
          existing.emailVerificado = true;
        }
        if (isBootstrapAdmin) {
          existing.rol = 'SUPER_ADMIN';
        }
      } else {
        const assignedRol: RolUsuario = isBootstrapAdmin ? 'SUPER_ADMIN' : 'EMPRENDEDOR';
        existing = {
          id: `usr-${uuid().slice(0, 8)}`,
          firebaseUid: decoded.uid,
          nombre: (nombre || decoded.name || normalizedEmail.split('@')[0]).trim(),
          email: normalizedEmail,
          telefono: '',
          telefonoCifrado: encryptPii(telefono?.trim() || 'Por definir'),
          granja: granja?.trim() || 'Granja Independiente',
          ubicacion: ubicacion?.trim() || 'México',
          passwordHash: '',
          rol: assignedRol,
          emailVerificado: Boolean(decoded.email_verified),
          creadoEn: new Date().toISOString(),
        };
        store.usuarios.push(existing);
      }

      recordAudit(store, {
        usuarioId: existing.id,
        email: normalizedEmail,
        accion: 'LOGIN_FIREBASE_GOOGLE',
        resultado: 'EXITO',
        req,
      });

      return existing;
    });

    const token = signToken({
      userId: syncedUser.id,
      email: syncedUser.email,
      rol: syncedUser.rol,
      nombre: syncedUser.nombre,
    });

    res.json({
      token,
      usuario: sanitizeUser(syncedUser),
    });
  } catch (err) {
    res.status(401).json({ error: 'No se pudo validar la sesión con Google: ' + (err as Error).message });
  }
});

router.get('/auth/me', authMiddleware, (req: Request, res: Response) => {
  const user = db.read().usuarios.find((u) => u.id === req.usuario?.userId);
  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado' });
    return;
  }
  res.json({ usuario: sanitizeUser(user) });
});

router.post('/auth/verify-email', async (req: Request, res: Response) => {
  try {
    const { userId, token } = req.body as { userId?: string; token?: string };
    if (!userId || !token) {
      res.status(400).json({ error: 'Faltan parámetros de verificación.' });
      return;
    }

    const store = db.read();
    const user = store.usuarios.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }

    if (user.emailVerificado) {
      res.json({ mensaje: 'Tu correo ya se encontraba verificado.', usuario: sanitizeUser(user) });
      return;
    }

    const records = store.verificaciones.filter(
      (v) => v.usuarioId === userId && v.tipo === 'REGISTRO' && !v.usado
    );

    let matchedId: string | null = null;
    for (const rec of records) {
      if (new Date(rec.expiraEn).getTime() < Date.now()) continue;
      const match = await bcrypt.compare(token, rec.tokenHash);
      if (match) {
        matchedId = rec.id;
        break;
      }
    }

    if (!matchedId) {
      res.status(400).json({ error: 'Token de verificación inválido o expirado.' });
      return;
    }

    const updatedUser = db.mutate((s) => {
      const targetUser = s.usuarios.find((u) => u.id === userId)!;
      targetUser.emailVerificado = true;
      const targetRec = s.verificaciones.find((v) => v.id === matchedId);
      if (targetRec) targetRec.usado = true;
      recordAudit(s, {
        usuarioId: userId,
        email: targetUser.email,
        accion: 'VERIFICAR_EMAIL',
        resultado: 'EXITO',
        req,
      });
      return targetUser;
    });

    res.json({
      mensaje: 'Correo verificado correctamente. Ya puedes solicitar créditos.',
      usuario: sanitizeUser(updatedUser),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/auth/reenviar-verificacion', async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email?.trim()) {
      res.status(400).json({ error: 'El correo electrónico es requerido.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.read().usuarios.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'No existe una cuenta con ese correo.' });
      return;
    }

    if (user.emailVerificado) {
      res.json({ mensaje: 'Este correo ya está verificado. Puedes iniciar sesión normalmente.' });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 8);

    db.mutate((store) => {
      store.verificaciones.push({
        id: uuid(),
        usuarioId: user.id,
        tokenHash,
        tipo: 'REGISTRO',
        expiraEn: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        usado: false,
        creadoEn: new Date().toISOString(),
      });
    });

    res.json({
      mensaje: `Enlace de verificación reenviado a ${user.email}.`,
      verificationPreview: {
        userId: user.id,
        token: rawToken,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/auth/forgot-password', async (req: Request, res: Response) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email?.trim()) {
      res.status(400).json({ error: 'Correo electrónico requerido.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = db.read().usuarios.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'No encontramos una cuenta registrada con ese correo.' });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 8);

    db.mutate((store) => {
      store.verificaciones.push({
        id: uuid(),
        usuarioId: user.id,
        tokenHash,
        tipo: 'RESET_PASSWORD',
        expiraEn: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        usado: false,
        creadoEn: new Date().toISOString(),
      });
    });

    res.json({
      mensaje: 'Código de recuperación generado para restablecer tu contraseña.',
      resetPreview: {
        userId: user.id,
        token: rawToken,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post('/auth/reset-password', async (req: Request, res: Response) => {
  try {
    const { userId, token, newPassword } = req.body as {
      userId?: string;
      token?: string;
      newPassword?: string;
    };

    if (!userId || !token || !newPassword) {
      res.status(400).json({ error: 'Todos los campos son obligatorios.' });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    const store = db.read();
    const records = store.verificaciones.filter(
      (v) => v.usuarioId === userId && v.tipo === 'RESET_PASSWORD' && !v.usado
    );

    let matchedId: string | null = null;
    for (const rec of records) {
      if (new Date(rec.expiraEn).getTime() < Date.now()) continue;
      const match = await bcrypt.compare(token, rec.tokenHash);
      if (match) {
        matchedId = rec.id;
        break;
      }
    }

    if (!matchedId) {
      res.status(400).json({ error: 'Token de recuperación inválido o expirado.' });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    db.mutate((s) => {
      const targetUser = s.usuarios.find((u) => u.id === userId);
      if (targetUser) targetUser.passwordHash = passwordHash;
      const targetRec = s.verificaciones.find((v) => v.id === matchedId);
      if (targetRec) targetRec.usado = true;
      recordAudit(s, {
        usuarioId: userId,
        email: targetUser?.email,
        accion: 'RESET_PASSWORD',
        resultado: 'EXITO',
        req,
      });
    });

    res.json({ mensaje: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.' });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// ==========================================
// CREDITOS & DASHBOARD ROUTES
// ==========================================

router.get('/creditos/mis-creditos', authMiddleware, (req: Request, res: Response) => {
  const userId = req.usuario!.userId;
  const list = db
    .read()
    .creditos.filter((c) => c.usuarioId === userId)
    .sort((a, b) => new Date(b.fechaSolicitud).getTime() - new Date(a.fechaSolicitud).getTime())
    .map(enrichCredito);

  res.json({ creditos: list });
});

router.post('/creditos', authMiddleware, requiereEmailVerificado, (req: Request, res: Response) => {
  const { tipo, cantidadAnimales, montoSolicitado, plazoMeses, descripcion } = req.body as {
    tipo?: TipoCredito;
    cantidadAnimales?: number;
    montoSolicitado?: number;
    plazoMeses?: number;
    descripcion?: string;
  };

  if (tipo !== 'POLLOS' && tipo !== 'CERDOS') {
    res.status(400).json({ error: 'Tipo de crédito inválido. Debe ser POLLOS o CERDOS.' });
    return;
  }

  const cantidad = Number(cantidadAnimales);
  const monto = Number(montoSolicitado);
  const plazo = Number(plazoMeses || 6);

  if (!Number.isFinite(cantidad) || cantidad <= 0 || !Number.isInteger(cantidad)) {
    res.status(400).json({ error: 'La cantidad de animales debe ser un número entero positivo.' });
    return;
  }

  if (!Number.isFinite(monto) || monto < 200 || monto > 50000) {
    res.status(400).json({ error: 'El monto debe estar entre $200 y $50,000 USD.' });
    return;
  }

  if (!Number.isFinite(plazo) || plazo < 1 || plazo > 24) {
    res.status(400).json({ error: 'El plazo debe estar entre 1 y 24 meses.' });
    return;
  }

  const tasaInteres = tipo === 'POLLOS' ? 8.5 : 9.0;
  const totalPagar = Number((monto * (1 + tasaInteres / 100)).toFixed(2));
  const id = `cred-${Math.floor(1000 + Math.random() * 9000)}-${uuid().slice(0, 4)}`;

  const nuevoCredito: Credito = {
    id,
    usuarioId: req.usuario!.userId,
    tipo,
    cantidadAnimales: cantidad,
    montoSolicitado: monto,
    tasaInteres,
    plazoMeses: plazo,
    totalPagar,
    montoPagado: 0,
    estado: 'EN_REVISION',
    descripcion: descripcion?.trim() || `Solicitud de capital para lote de ${cantidad} ${tipo.toLowerCase()}.`,
    fechaSolicitud: new Date().toISOString(),
  };

  db.mutate((store) => {
    store.creditos.unshift(nuevoCredito);
  });

  res.status(201).json({
    mensaje: 'Solicitud recibida y enviada a revisión.',
    credito: enrichCredito(nuevoCredito),
  });
});

router.get('/creditos/metrics', ...soloAdmin, (_req: Request, res: Response) => {
  const store = db.read();
  const activos = store.creditos.filter((c) => c.estado === 'APROBADO' || c.estado === 'PAGADO');

  const totalColocado = activos.reduce((sum, c) => sum + c.montoSolicitado, 0);
  const totalACobrar = activos.reduce((sum, c) => sum + c.totalPagar, 0);
  const totalRecuperado = activos.reduce((sum, c) => sum + c.montoPagado, 0);
  const saldoPendiente = Math.max(0, totalACobrar - totalRecuperado);
  const interesesGenerados = Math.max(0, totalACobrar - totalColocado);

  const porEstado = {
    EN_REVISION: store.creditos.filter((c) => c.estado === 'EN_REVISION').length,
    APROBADO: store.creditos.filter((c) => c.estado === 'APROBADO').length,
    PAGADO: store.creditos.filter((c) => c.estado === 'PAGADO').length,
    RECHAZADO: store.creditos.filter((c) => c.estado === 'RECHAZADO').length,
  };

  const pollosList = activos.filter((c) => c.tipo === 'POLLOS');
  const cerdosList = activos.filter((c) => c.tipo === 'CERDOS');

  const porTipo = {
    POLLOS: {
      cantidadCreditos: pollosList.length,
      animalesFinanciados: pollosList.reduce((s, c) => s + c.cantidadAnimales, 0),
      capitalColocado: pollosList.reduce((s, c) => s + c.montoSolicitado, 0),
    },
    CERDOS: {
      cantidadCreditos: cerdosList.length,
      animalesFinanciados: cerdosList.reduce((s, c) => s + c.cantidadAnimales, 0),
      capitalColocado: cerdosList.reduce((s, c) => s + c.montoSolicitado, 0),
    },
  };

  const tasaRecuperacion = totalACobrar > 0 ? Number(((totalRecuperado / totalACobrar) * 100).toFixed(1)) : 0;

  const serieMensual = [
    { mes: 'Jun', desembolsado: 2800, cobrado: 1200 },
    { mes: 'Jul', desembolsado: 0, cobrado: 1505 },
    { mes: 'Ago', desembolsado: 4200, cobrado: 1505 },
    { mes: 'Sep', desembolsado: 7500, cobrado: 1200 },
    { mes: 'Oct', desembolsado: 0, cobrado: 4375 },
    {
      mes: 'Nov',
      desembolsado: store.creditos
        .filter((c) => c.fechaAprobacion?.startsWith('2026-11'))
        .reduce((s, c) => s + c.montoSolicitado, 0),
      cobrado: store.pagos
        .filter((p) => p.fechaPago.startsWith('2026-11'))
        .reduce((s, p) => s + p.monto, 0),
    },
  ];

  res.json({
    metrics: {
      totalColocado,
      totalACobrar,
      totalRecuperado,
      saldoPendiente,
      interesesGenerados,
      tasaRecuperacion,
      totalEmprendedores: store.usuarios.filter((u) => u.rol === 'EMPRENDEDOR').length,
      totalFacturas: store.facturas.length,
      porEstado,
      porTipo,
      serieMensual,
    },
  });
});

router.get('/creditos/tesoreria', ...soloAdmin, (_req: Request, res: Response) => {
  const store = db.read();
  const movimientos = [...store.tesoreria].sort(
    (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
  );

  const balanceUsd = store.tesoreria
    .filter((m) => m.moneda === 'USD')
    .reduce((s, m) => s + m.monto, 0);
  const balanceUsdc = store.tesoreria
    .filter((m) => m.moneda === 'USDC')
    .reduce((s, m) => s + m.monto, 0);
  const balanceMxn = store.tesoreria
    .filter((m) => m.moneda === 'MXN')
    .reduce((s, m) => s + m.monto, 0);

  const tipoCambioMxnPorUsd = 19.85;
  const liquidezTotalUsd = Number(
    (balanceUsd + balanceUsdc + balanceMxn / tipoCambioMxnPorUsd).toFixed(2)
  );

  res.json({
    tesoreria: {
      balanceUsd,
      balanceUsdc,
      balanceMxn,
      liquidezTotalUsd,
      tipoCambioMxnPorUsd,
      movimientos,
    },
  });
});

router.post('/creditos/tesoreria', ...soloAdmin, (req: Request, res: Response) => {
  const { tipo, moneda, monto, concepto } = req.body as {
    tipo?: 'FONDEO' | 'CONVERSION';
    moneda?: 'USD' | 'MXN' | 'USDC';
    monto?: number;
    concepto?: string;
  };

  const valor = Number(monto);
  if (!Number.isFinite(valor) || valor <= 0) {
    res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    return;
  }

  const mon: 'USD' | 'MXN' | 'USDC' =
    moneda === 'MXN' || moneda === 'USDC' ? moneda : 'USD';
  const tasaMxn = 19.85;
  const usdEq = mon === 'MXN' ? Number((valor / tasaMxn).toFixed(2)) : valor;

  const mov = {
    id: uuid(),
    tipo: tipo === 'CONVERSION' ? ('CONVERSION' as const) : ('FONDEO' as const),
    moneda: mon,
    monto: valor,
    montoUsdEquivalente: usdEq,
    concepto: concepto?.trim() || `Aporte de liquidez en ${mon}`,
    referencia: `TES-${Math.floor(10000 + Math.random() * 90000)}`,
    fecha: new Date().toISOString(),
  };

  db.mutate((store) => {
    store.tesoreria.unshift(mov);
  });

  res.status(201).json({ movimiento: mov });
});

router.get('/creditos', ...soloAdmin, (req: Request, res: Response) => {
  const { estado, tipo, q } = req.query as { estado?: string; tipo?: string; q?: string };
  let items = db
    .read()
    .creditos.slice()
    .sort((a, b) => new Date(b.fechaSolicitud).getTime() - new Date(a.fechaSolicitud).getTime())
    .map(enrichCredito);

  if (estado && estado !== 'TODOS') {
    items = items.filter((c) => c.estado === estado);
  }
  if (tipo && tipo !== 'TODOS') {
    items = items.filter((c) => c.tipo === tipo);
  }
  if (q?.trim()) {
    const query = q.trim().toLowerCase();
    items = items.filter(
      (c) =>
        c.id.toLowerCase().includes(query) ||
        (c.facturaNumero || '').toLowerCase().includes(query) ||
        c.descripcion.toLowerCase().includes(query) ||
        (c.emprendedor?.nombre || '').toLowerCase().includes(query) ||
        (c.emprendedor?.granja || '').toLowerCase().includes(query)
    );
  }

  res.json({ creditos: items });
});

router.patch('/creditos/:id/aprobar', ...soloAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { tasaInteres, fechaVencimiento } = req.body as {
    tasaInteres?: number;
    fechaVencimiento?: string;
  };

  const store = db.read();
  const credito = store.creditos.find((c) => c.id === id);
  if (!credito) {
    res.status(404).json({ error: 'Crédito no encontrado.' });
    return;
  }

  if (credito.estado !== 'EN_REVISION') {
    res.status(400).json({ error: 'Solo se pueden aprobar solicitudes en estado EN_REVISION.' });
    return;
  }

  const tasa = tasaInteres !== undefined ? Number(tasaInteres) : credito.tasaInteres;
  if (!Number.isFinite(tasa) || tasa < 0 || tasa > 40) {
    res.status(400).json({ error: 'Tasa de interés inválida (0% - 40%).' });
    return;
  }

  const vencimientoDate = fechaVencimiento
    ? fechaVencimiento
    : new Date(Date.now() + credito.plazoMeses * 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

  const totalPagar = Number((credito.montoSolicitado * (1 + tasa / 100)).toFixed(2));
  const intereses = Number((totalPagar - credito.montoSolicitado).toFixed(2));
  const facturaNumero = `FAC-2026-${1000 + store.facturas.length + 1}`;
  const ahora = new Date().toISOString();

  db.mutate((s) => {
    const target = s.creditos.find((c) => c.id === id)!;
    target.estado = 'APROBADO';
    target.tasaInteres = tasa;
    target.totalPagar = totalPagar;
    target.fechaAprobacion = ahora;
    target.fechaVencimiento = vencimientoDate;
    target.facturaNumero = facturaNumero;

    s.facturas.push({
      id: `fac-${uuid().slice(0, 8)}`,
      creditoId: target.id,
      usuarioId: target.usuarioId,
      numero: facturaNumero,
      subtotal: target.montoSolicitado,
      intereses,
      total: totalPagar,
      emitidaEn: ahora,
      vencimiento: vencimientoDate,
    });

    const emp = s.usuarios.find((u) => u.id === target.usuarioId);
    s.tesoreria.unshift({
      id: uuid(),
      tipo: 'DESEMBOLSO',
      moneda: 'USD',
      monto: -target.montoSolicitado,
      montoUsdEquivalente: -target.montoSolicitado,
      concepto: `Desembolso ${facturaNumero} · ${emp?.granja || emp?.nombre || target.usuarioId}`,
      referencia: facturaNumero,
      fecha: ahora,
    });
  });

  const updated = db.read().creditos.find((c) => c.id === id)!;
  res.json({
    mensaje: `Crédito aprobado y factura ${facturaNumero} generada.`,
    credito: enrichCredito(updated),
  });
});

router.patch('/creditos/:id/rechazar', ...soloAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { motivoRechazo } = req.body as { motivoRechazo?: string };

  const credito = db.read().creditos.find((c) => c.id === id);
  if (!credito) {
    res.status(404).json({ error: 'Crédito no encontrado.' });
    return;
  }

  if (credito.estado !== 'EN_REVISION') {
    res.status(400).json({ error: 'Solo se pueden rechazar solicitudes en revisión.' });
    return;
  }

  db.mutate((s) => {
    const target = s.creditos.find((c) => c.id === id)!;
    target.estado = 'RECHAZADO';
    target.motivoRechazo = motivoRechazo?.trim() || 'No cumple con los requisitos mínimos de capacidad instalada.';
  });

  const updated = db.read().creditos.find((c) => c.id === id)!;
  res.json({
    mensaje: 'Solicitud rechazada.',
    credito: enrichCredito(updated),
  });
});

router.post('/creditos/:id/pagos', authMiddleware, (req: Request, res: Response) => {
  const { id } = req.params;
  const { monto, metodo, referencia, notas } = req.body as {
    monto?: number;
    metodo?: MetodoPago;
    referencia?: string;
    notas?: string;
  };

  const credito = db.read().creditos.find((c) => c.id === id);
  if (!credito) {
    res.status(404).json({ error: 'Crédito no encontrado.' });
    return;
  }

  const isAdmin = req.usuario!.rol === 'ADMIN' || req.usuario!.rol === 'SUPER_ADMIN';
  if (!isAdmin && credito.usuarioId !== req.usuario!.userId) {
    res.status(403).json({ error: 'No tienes permiso para registrar pagos en este crédito.' });
    return;
  }

  if (credito.estado !== 'APROBADO') {
    res.status(400).json({ error: 'Solo se pueden registrar abonos en créditos aprobados con saldo pendiente.' });
    return;
  }

  const montoPago = Number(monto);
  const saldoPendiente = Number((credito.totalPagar - credito.montoPagado).toFixed(2));
  if (!Number.isFinite(montoPago) || montoPago <= 0) {
    res.status(400).json({ error: 'El monto del pago debe ser mayor a $0.' });
    return;
  }

  if (montoPago > saldoPendiente + 0.01) {
    res.status(400).json({ error: `El pago excede el saldo pendiente ($${saldoPendiente.toFixed(2)}).` });
    return;
  }

  const metodosValidos: MetodoPago[] = ['TRANSFERENCIA', 'EFECTIVO', 'DEPOSITO', 'USDC'];
  const metodoFinal: MetodoPago = metodo && metodosValidos.includes(metodo) ? metodo : 'TRANSFERENCIA';
  const refFinal = referencia?.trim() || `REF-${Math.floor(100000 + Math.random() * 900000)}`;
  const ahora = new Date().toISOString();

  db.mutate((s) => {
    const target = s.creditos.find((c) => c.id === id)!;
    const nuevoPagado = Number(Math.min(target.totalPagar, target.montoPagado + montoPago).toFixed(2));
    target.montoPagado = nuevoPagado;
    if (nuevoPagado >= target.totalPagar - 0.01) {
      target.montoPagado = target.totalPagar;
      target.estado = 'PAGADO';
    }

    s.pagos.unshift({
      id: `pag-${uuid().slice(0, 8)}`,
      creditoId: target.id,
      usuarioId: target.usuarioId,
      monto: montoPago,
      metodo: metodoFinal,
      referencia: refFinal,
      notas: notas?.trim() || undefined,
      fechaPago: ahora,
    });

    const emp = s.usuarios.find((u) => u.id === target.usuarioId);
    s.tesoreria.unshift({
      id: uuid(),
      tipo: 'RECUPERACION',
      moneda: metodoFinal === 'USDC' ? 'USDC' : 'USD',
      monto: montoPago,
      montoUsdEquivalente: montoPago,
      concepto: `Abono ${target.facturaNumero || target.id} · ${emp?.granja || emp?.nombre || ''}`,
      referencia: refFinal,
      fecha: ahora,
    });
  });

  const updated = db.read().creditos.find((c) => c.id === id)!;
  res.status(201).json({
    mensaje: updated.estado === 'PAGADO' ? 'Crédito liquidado en su totalidad.' : 'Pago registrado correctamente.',
    credito: enrichCredito(updated),
  });
});

router.get('/creditos/:id/factura-pdf', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const store = db.read();
    const credito = store.creditos.find((c) => c.id === id);
    if (!credito) {
      res.status(404).json({ error: 'Crédito no encontrado.' });
      return;
    }

    const isAdmin = req.usuario!.rol === 'ADMIN' || req.usuario!.rol === 'SUPER_ADMIN';
    if (!isAdmin && credito.usuarioId !== req.usuario!.userId) {
      res.status(403).json({ error: 'No autorizado para descargar esta factura.' });
      return;
    }

    const usuario = store.usuarios.find((u) => u.id === credito.usuarioId);
    if (!usuario) {
      res.status(404).json({ error: 'Emprendedor no encontrado.' });
      return;
    }

    const factura = store.facturas.find((f) => f.creditoId === credito.id);
    const pagos = store.pagos.filter((p) => p.creditoId === credito.id);
    const pdfBuffer = await generateInvoicePdfBuffer(credito, usuario, factura, pagos);

    const filename = `${factura?.numero || credito.facturaNumero || credito.id}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
