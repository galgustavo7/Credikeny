import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { db } from './db.ts';
import type { JwtPayload, RolUsuario } from './types.ts';

const JWT_SECRET = process.env.JWT_SECRET || 'keny_dev_secret_change_in_production';

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: JwtPayload;
  }
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token no proporcionado' });
    return;
  }

  try {
    const token = header.slice(7).trim();
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.usuario = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

export function requireRole(...roles: RolUsuario[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.usuario) {
      res.status(401).json({ error: 'No autenticado' });
      return;
    }
    if (!roles.includes(req.usuario.rol)) {
      res.status(403).json({ error: 'No tienes permisos para realizar esta acción' });
      return;
    }
    next();
  };
}

export function requiereEmailVerificado(req: Request, res: Response, next: NextFunction) {
  if (!req.usuario) {
    res.status(401).json({ error: 'No autenticado' });
    return;
  }
  const user = db.read().usuarios.find((u) => u.id === req.usuario?.userId);
  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado' });
    return;
  }
  if (!user.emailVerificado) {
    res.status(403).json({
      error: 'Debes verificar tu correo electrónico antes de solicitar un crédito.',
      codigo: 'EMAIL_NO_VERIFICADO',
    });
    return;
  }
  next();
}

export const soloAdmin = [authMiddleware, requireRole('SUPER_ADMIN', 'ADMIN')];
