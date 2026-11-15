import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Usuario } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

function clampText(value: string | undefined, fallback: string, minLen: number, maxLen: number): string {
  const clean = (value || '').trim();
  if (clean.length < minLen) return fallback;
  return clean.slice(0, maxLen);
}

export async function syncUserToFirestore(uid: string, usuario: Usuario): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }

  const publicPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  const nombre = clampText(usuario.nombre, 'Emprendedor Keny', 2, 120);
  const granja = clampText(usuario.granja, 'Granja Independiente', 2, 120);
  const ubicacion = clampText(usuario.ubicacion, 'México', 2, 120);
  const creadoEn = clampText(usuario.creadoEn, new Date().toISOString(), 10, 40);

  try {
    const publicSnap = await getDoc(userRef);
    if (!publicSnap.exists()) {
      await setDoc(userRef, {
        uid,
        nombre,
        granja,
        ubicacion,
        rol: usuario.rol,
        creadoEn,
      });
    } else {
      await updateDoc(userRef, {
        nombre,
        granja,
        ubicacion,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const email = clampText(usuario.email, auth.currentUser.email || 'usuario@polloskeny.com', 3, 180);
  const telefono = (usuario.telefono || 'Por definir').trim().slice(0, 40);
  const updatedAt = new Date().toISOString();

  try {
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email,
        telefono,
        emailVerificado: Boolean(usuario.emailVerificado),
        updatedAt,
      });
    } else {
      await updateDoc(privateRef, {
        email,
        telefono,
        emailVerificado: Boolean(usuario.emailVerificado),
        updatedAt,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  try {
    const logId = `log_${Date.now().toString(36)}_${uid.slice(0, 8)}`;
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      usuarioId: uid,
      accion: 'GOOGLE_SIGN_IN',
      creadoEn: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'audit_logs');
  }
}
