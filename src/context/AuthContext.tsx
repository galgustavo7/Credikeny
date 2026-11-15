import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import { auth, googleAuthProvider, syncUserToFirestore } from '../lib/firebase';
import type { Usuario } from '../types';

interface AuthContextValue {
  usuario: Usuario | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (payload: {
    nombre: string;
    email: string;
    password: string;
    telefono: string;
    granja: string;
    ubicacion: string;
  }) => Promise<{ verificationPreview?: { userId: string; token: string }; mensaje: string }>;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUsuario(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.me();
      setUsuario(res.usuario);
    } catch {
      setStoredToken(null);
      setUsuario(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.token);
    setUsuario(res.usuario);
  };

  const loginWithGoogle = async () => {
    const credential = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await credential.user.getIdToken();
    const res = await api.firebaseSession({
      idToken,
      nombre: credential.user.displayName || undefined,
    });
    setStoredToken(res.token);
    setUsuario(res.usuario);
    try {
      await syncUserToFirestore(credential.user.uid, res.usuario);
    } catch {
      // Diagnostic error already logged inside syncUserToFirestore
    }
  };

  const register = async (payload: {
    nombre: string;
    email: string;
    password: string;
    telefono: string;
    granja: string;
    ubicacion: string;
  }) => {
    const res = await api.register(payload);
    setStoredToken(res.token);
    setUsuario(res.usuario);
    return {
      mensaje: res.mensaje,
      verificationPreview: res.verificationPreview,
    };
  };

  const logout = () => {
    setStoredToken(null);
    setUsuario(null);
    void signOut(auth).catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ usuario, loading, login, loginWithGoogle, register, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
