/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthView } from './components/AuthView';
import { AdminDashboard } from './components/AdminDashboard';
import { EntrepreneurPortal } from './components/EntrepreneurPortal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';

function AppShell() {
  const { usuario, loading } = useAuth();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<number | null>(null);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setToast({ id: String(Date.now()), type, text });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F8F9] dark:bg-[#06090B] keny-top-aura">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Cargando Créditos Pollos Keny...
        </div>
      </div>
    );
  }

  const isAdmin = usuario?.rol === 'SUPER_ADMIN' || usuario?.rol === 'ADMIN';

  return (
    <>
      {!usuario ? (
        <AuthView onNotify={notify} />
      ) : isAdmin ? (
        <AdminDashboard onNotify={notify} />
      ) : (
        <EntrepreneurPortal onNotify={notify} />
      )}
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
