import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';

type AuthMode = 'login' | 'register' | 'recovery';

export function AuthView({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const { login, loginWithGoogle, register } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [submitting, setSubmitting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [regNombre, setRegNombre] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regTelefono, setRegTelefono] = useState('');
  const [regGranja, setRegGranja] = useState('');
  const [regUbicacion, setRegUbicacion] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Verification & Reset
  const [recoveryTab, setRecoveryTab] = useState<'verify' | 'reset'>('verify');
  const [recEmail, setRecEmail] = useState('');
  const [previewVerify, setPreviewVerify] = useState<{ userId: string; token: string } | null>(null);
  const [previewReset, setPreviewReset] = useState<{ userId: string; token: string } | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(loginEmail, loginPassword);
      onNotify('success', 'Sesión iniciada correctamente.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setSubmitting(true);
    try {
      await loginWithGoogle();
      onNotify('success', 'Sesión iniciada con Google.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };


  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await register({
        nombre: regNombre,
        email: regEmail,
        password: regPassword,
        telefono: regTelefono,
        granja: regGranja,
        ubicacion: regUbicacion,
      });
      onNotify('success', res.mensaje);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.reenviarVerificacion(recEmail);
      if (res.verificationPreview) {
        setPreviewVerify(res.verificationPreview);
      }
      onNotify('success', res.mensaje);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteVerification = async () => {
    if (!previewVerify) return;
    setSubmitting(true);
    try {
      const res = await api.verifyEmail(previewVerify.userId, previewVerify.token);
      setPreviewVerify(null);
      onNotify('success', res.mensaje);
      setMode('login');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(recEmail);
      if (res.resetPreview) {
        setPreviewReset(res.resetPreview);
      }
      onNotify('success', res.mensaje);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewReset) return;
    setSubmitting(true);
    try {
      const res = await api.resetPassword(previewReset.userId, previewReset.token, newPassword);
      setPreviewReset(null);
      setNewPassword('');
      onNotify('success', res.mensaje);
      setMode('login');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F4F8F9] dark:bg-[#06090B]">
      {/* Left Visual & Program Context */}
      <div className="lg:col-span-6 relative min-h-[320px] lg:min-h-screen bg-[#061114] overflow-hidden flex flex-col justify-between p-8 lg:p-12">
        {!imgError ? (
          <img
            src="/src/assets/images/agro_poultry_enterprise_1794714866106.jpg"
            alt="Emprendedora avícola alimentando aves en granja productiva"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#06181C] via-[#092C33] to-[#050809]" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#050809]/95 via-[#06191D]/70 to-[#083038]/55"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <span className="font-display text-xl font-extrabold tracking-tight text-[#14D4E4] whitespace-nowrap">
            Pollos Keny
          </span>
          <span className="text-xs text-slate-300 font-mono whitespace-nowrap">
            Ciclo Productivo 2026
          </span>
        </div>

        <div className="relative z-10 max-w-xl mt-12 lg:mt-0 space-y-6">
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Tu línea de crédito productiva para granjas avícolas y porcícolas
          </h1>
          <p className="text-slate-200 text-sm lg:text-base leading-relaxed max-w-lg">
            Financia tu próximo lote de aves o ganado porcino en minutos, consulta tu línea disponible al instante y descarga tu factura oficial en PDF.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <div className="font-mono tabular-nums text-xl font-semibold text-[#14D4E4]">8.5%</div>
              <div className="text-xs text-slate-300 mt-1">Tasa fija avícola</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-xl font-semibold text-[#14D4E4]">24 h</div>
              <div className="text-xs text-slate-300 mt-1">Revisión de mesa</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-xl font-semibold text-[#14D4E4]">PDF</div>
              <div className="text-xs text-slate-300 mt-1">Facturación inmediata</div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Workspace */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-white dark:bg-[#06090B] keny-top-aura relative">
        <div className="absolute top-5 right-5 sm:top-8 sm:right-8 flex items-center gap-2">
          <PWAInstallButton compact />
          <ThemeToggle
            showLabel
            className="border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182024]"
          />
        </div>

        <div className="w-full max-w-md space-y-7 pt-10 sm:pt-0">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === 'login' && 'Acceso a tu línea'}
              {mode === 'register' && 'Registro de emprendedor'}
              {mode === 'recovery' && 'Verificación y recuperación'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'login' && 'Ingresa con tu cuenta de administrador o emprendedor.'}
              {mode === 'register' && 'Crea tu perfil productivo para solicitar financiamiento por lote.'}
              {mode === 'recovery' && 'Confirma tu correo o restablece tu contraseña de acceso.'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-[#111619] rounded-xl border border-slate-200 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#182126] text-slate-900 dark:text-[#14D4E4] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#182126] text-slate-900 dark:text-[#14D4E4] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Crear cuenta
            </button>
            <button
              type="button"
              onClick={() => setMode('recovery')}
              className={`py-2 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                mode === 'recovery'
                  ? 'bg-white dark:bg-[#182126] text-slate-900 dark:text-[#14D4E4] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Verificar / Clave
            </button>
          </div>

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="login-email">
                  Correo electrónico
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nombre@polloskeny.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5" htmlFor="login-pass">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={showPass ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label="Mostrar u ocultar contraseña"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] disabled:opacity-60 text-white dark:text-[#041417] text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                <span>{submitting ? 'Verificando...' : 'Entrar a Pollos Keny'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200 dark:border-white/[0.08]" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white dark:bg-[#06090B] px-3 text-slate-400 dark:text-slate-500">
                    o continúa con tu cuenta
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white dark:bg-[#111619] hover:bg-slate-50 dark:hover:bg-[#182024] border border-slate-300 dark:border-white/[0.12] disabled:opacity-60 text-slate-800 dark:text-slate-100 text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.02c-.25-.73-.39-1.52-.39-2.32s.14-1.59.39-2.32V6.24H1.03A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.46l4-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.24l4 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
                  />
                </svg>
                <span>Continuar con Google</span>
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre completo</label>
                  <input
                    type="text"
                    required
                    value={regNombre}
                    onChange={(e) => setRegNombre(e.target.value)}
                    placeholder="Juan Pérez"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    required
                    value={regTelefono}
                    onChange={(e) => setRegTelefono(e.target.value)}
                    placeholder="+52 442 000 0000"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre de granja</label>
                  <input
                    type="text"
                    required
                    value={regGranja}
                    onChange={(e) => setRegGranja(e.target.value)}
                    placeholder="Granja San Isidro"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Estado / Ubicación</label>
                  <input
                    type="text"
                    required
                    value={regUbicacion}
                    onChange={(e) => setRegUbicacion(e.target.value)}
                    placeholder="Querétaro, MX"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="emprendedor@ejemplo.com"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Contraseña (mín. 6 caracteres)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] disabled:opacity-60 text-white dark:text-[#041417] text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                <span>{submitting ? 'Creando cuenta...' : 'Registrar granja'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <div className="w-full border-t border-slate-200 dark:border-white/[0.08]" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-white dark:bg-[#06090B] px-3 text-slate-400 dark:text-slate-500">
                    o regístrate rápido con
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white dark:bg-[#111619] hover:bg-slate-50 dark:hover:bg-[#182024] border border-slate-300 dark:border-white/[0.12] disabled:opacity-60 text-slate-800 dark:text-slate-100 text-sm font-medium rounded-xl transition-colors whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.05 21.18 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.03 14.02c-.25-.73-.39-1.52-.39-2.32s.14-1.59.39-2.32V6.24H1.03A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.46l4-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.03 6.24l4 3.14c.98-2.94 3.73-5.13 6.97-5.13Z"
                  />
                </svg>
                <span>Continuar con Google</span>
              </button>
            </form>
          )}

          {mode === 'recovery' && (
            <div className="space-y-4">
              <div className="flex items-center gap-4 border-b border-slate-200 dark:border-white/[0.08] pb-2 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setRecoveryTab('verify')}
                  className={`pb-1.5 border-b-2 transition-colors whitespace-nowrap ${
                    recoveryTab === 'verify'
                      ? 'border-cyan-600 dark:border-[#14D4E4] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Reenviar verificación
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryTab('reset')}
                  className={`pb-1.5 border-b-2 transition-colors whitespace-nowrap ${
                    recoveryTab === 'reset'
                      ? 'border-cyan-600 dark:border-[#14D4E4] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Restablecer contraseña
                </button>
              </div>

              {recoveryTab === 'verify' ? (
                <div className="space-y-4">
                  <form onSubmit={handleResendVerification} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Correo registrado sin verificar
                      </label>
                      <input
                        type="email"
                        required
                        value={recEmail}
                        onChange={(e) => setRecEmail(e.target.value)}
                        placeholder="roberto.campo@polloskeny.com"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-sm font-semibold rounded-xl whitespace-nowrap"
                    >
                      <MailCheck className="w-4 h-4" />
                      <span>Generar enlace de verificación</span>
                    </button>
                  </form>

                  {previewVerify && (
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2.5">
                      <p className="text-xs text-emerald-900 dark:text-emerald-200 font-medium">
                        Enlace de verificación generado para pruebas locales:
                      </p>
                      <button
                        type="button"
                        onClick={handleCompleteVerification}
                        className="w-full py-2 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        Confirmar verificación de correo ahora
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {!previewReset ? (
                    <form onSubmit={handleForgotPassword} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Correo de la cuenta
                        </label>
                        <input
                          type="email"
                          required
                          value={recEmail}
                          onChange={(e) => setRecEmail(e.target.value)}
                          placeholder="usuario@polloskeny.com"
                          className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111619] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-sm font-semibold rounded-xl whitespace-nowrap"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Solicitar recuperación de clave</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleResetPassword} className="space-y-3 p-4 bg-slate-50 dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-xl">
                      <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                        Token validado. Define tu nueva contraseña:
                      </p>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nueva contraseña (mín. 6 caracteres)"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#06090B] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-2.5 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                      >
                        Guardar nueva contraseña
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
