import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BatteryCharging,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CreditCard,
  Download,
  FileText,
  Home,
  LogOut,
  MailCheck,
  Menu,
  Plus,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, formatTipo } from '../lib/format';
import { StatusText } from './StatusText';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';
import type { Credito, MetodoPago, TipoCredito } from '../types';

type PortalView = 'inicio' | 'compras' | 'solicitar' | 'niveles';
type ComprasTab = 'activa' | 'historial';
type ComprasTipoFilter = 'TODOS' | 'POLLOS' | 'CERDOS';

export function EntrepreneurPortal({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const { usuario, refreshUser, logout } = useAuth();
  const [creditos, setCreditos] = useState<Credito[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<PortalView>('inicio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Compras view filters & expanded details
  const [comprasTab, setComprasTab] = useState<ComprasTab>('activa');
  const [comprasTipo, setComprasTipo] = useState<ComprasTipoFilter>('TODOS');
  const [expandedCreditId, setExpandedCreditId] = useState<string | null>(null);
  const [showPromoBanner, setShowPromoBanner] = useState(true);

  // New credit form
  const [tipo, setTipo] = useState<TipoCredito>('POLLOS');
  const [cantidadAnimales, setCantidadAnimales] = useState('500');
  const [montoSolicitado, setMontoSolicitado] = useState('3500');
  const [plazoMeses, setPlazoMeses] = useState('6');
  const [descripcion, setDescripcion] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Payment modal
  const [payCredito, setPayCredito] = useState<Credito | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<MetodoPago>('TRANSFERENCIA');
  const [payRef, setPayRef] = useState('');

  // Inline verification helper
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  const loadCreditos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getMisCreditos();
      setCreditos(res.creditos);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadCreditos();
  }, [loadCreditos]);

  const handleVerifyNow = async () => {
    if (!usuario) return;
    setVerifyingEmail(true);
    try {
      const resend = await api.reenviarVerificacion(usuario.email);
      if (resend.verificationPreview) {
        const verified = await api.verifyEmail(
          resend.verificationPreview.userId,
          resend.verificationPreview.token
        );
        onNotify('success', verified.mensaje);
        await refreshUser();
      } else {
        onNotify('success', resend.mensaje);
      }
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleSolicitar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.solicitarCredito({
        tipo,
        cantidadAnimales: Number(cantidadAnimales),
        montoSolicitado: Number(montoSolicitado),
        plazoMeses: Number(plazoMeses),
        descripcion,
      });
      onNotify('success', res.mensaje);
      setDescripcion('');
      setActiveView('compras');
      setComprasTab('activa');
      await loadCreditos();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePagar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payCredito) return;
    setSubmitting(true);
    try {
      const res = await api.registrarPago(payCredito.id, {
        monto: Number(payAmount),
        metodo: payMethod,
        referencia: payRef,
      });
      onNotify('success', res.mensaje);
      setPayCredito(null);
      setPayRef('');
      await loadCreditos();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadPdf = async (c: Credito) => {
    try {
      await api.downloadFacturaPdf(c.id, `${c.facturaNumero || c.id}.pdf`);
      onNotify('success', `Factura ${c.facturaNumero || c.id} descargada.`);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const openSolicitarWithSector = (sector: TipoCredito) => {
    setTipo(sector);
    setActiveView('solicitar');
    setMobileMenuOpen(false);
  };

  const activos = useMemo(() => creditos.filter((c) => c.estado === 'APROBADO'), [creditos]);
  const enRevision = useMemo(() => creditos.filter((c) => c.estado === 'EN_REVISION'), [creditos]);
  const historial = useMemo(
    () => creditos.filter((c) => c.estado === 'PAGADO' || c.estado === 'RECHAZADO'),
    [creditos]
  );

  const saldoPendienteTotal = activos.reduce((s, c) => s + c.saldoPendiente, 0);
  const totalAbonado = creditos.reduce((s, c) => s + c.montoPagado, 0);
  const pagadosCount = creditos.filter((c) => c.estado === 'PAGADO').length;

  // Dynamic producer tier & credit line computed from real credit history
  const nivelInfo = useMemo(() => {
    const puntos = Math.min(999, 250 + Math.round(totalAbonado / 40) + pagadosCount * 120 + activos.length * 45);
    if (puntos >= 500 || totalAbonado >= 4000) {
      return {
        nombre: 'Keny Platino',
        puntos,
        limiteLinea: 25000,
        tasaAvicola: '8.5%',
        plazoMax: '12 meses',
        cuotasMax: 'Hasta 12',
      };
    }
    if (puntos >= 350 || totalAbonado >= 1500) {
      return {
        nombre: 'Keny Oro',
        puntos,
        limiteLinea: 15000,
        tasaAvicola: '8.5%',
        plazoMax: '9 meses',
        cuotasMax: 'Hasta 9',
      };
    }
    return {
      nombre: 'Keny Inicial',
      puntos,
      limiteLinea: 10000,
      tasaAvicola: '8.5%',
      plazoMax: '6 meses',
      cuotasMax: 'Hasta 6',
    };
  }, [totalAbonado, pagadosCount, activos.length]);

  const lineaDisponible = Math.max(0, nivelInfo.limiteLinea - saldoPendienteTotal);
  const pctUsado = Math.min(100, Math.round((saldoPendienteTotal / nivelInfo.limiteLinea) * 100));

  const filteredCompras = useMemo(() => {
    const base = comprasTab === 'activa' ? [...activos, ...enRevision] : historial;
    if (comprasTipo === 'TODOS') return base;
    return base.filter((c) => c.tipo === comprasTipo);
  }, [comprasTab, comprasTipo, activos, enRevision, historial]);

  const tasaEstimada = tipo === 'POLLOS' ? 8.5 : 9.0;
  const montoNum = Number(montoSolicitado) || 0;
  const totalEstimado = montoNum * (1 + tasaEstimada / 100);

  const goTo = (view: PortalView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F8F9] dark:bg-[#06090B] keny-top-aura text-slate-900 dark:text-slate-100 flex flex-col pb-20 md:pb-0">
      {/* Desktop Top Bar Contract (3 zones) */}
      <header className="hidden md:flex h-16 bg-white/80 dark:bg-[#080C0E]/80 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08] px-8 items-center justify-between gap-8 sticky top-0 z-30">
        <button
          type="button"
          onClick={() => goTo('inicio')}
          className="font-display text-xl font-extrabold tracking-tight text-cyan-700 dark:text-[#14D4E4] whitespace-nowrap shrink-0"
        >
          Pollos Keny
        </button>

        <nav className="flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
          {(
            [
              { id: 'inicio', label: 'Inicio' },
              { id: 'compras', label: 'Compras' },
              { id: 'solicitar', label: 'Simulador y Solicitud' },
              { id: 'niveles', label: 'Niveles' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTo(item.id)}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeView === item.id
                  ? 'border-cyan-600 dark:border-[#14D4E4] text-slate-900 dark:text-white'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => goTo('solicitar')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Usar mi línea</span>
          </button>
          <ThemeToggle className="border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#182024]" />
          <button
            type="button"
            onClick={logout}
            className="w-10 h-10 inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] hover:bg-slate-100 dark:hover:bg-[#182024]"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Compact Header */}
      <header className="md:hidden px-5 pt-5 pb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {usuario?.granja} · {usuario?.ubicacion}
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
            Hola, {usuario?.nombre?.split(' ')[0]}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => goTo('niveles')}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.12] text-xs font-semibold text-slate-900 dark:text-white shrink-0 min-h-[40px]"
          >
            <span className="w-4 h-4 rounded-full border-2 border-cyan-600 dark:border-[#14D4E4] inline-block" aria-hidden="true" />
            <span className="font-mono tabular-nums">{nivelInfo.puntos} pts</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1180px] w-full mx-auto px-4 sm:px-8 py-4 sm:py-8 space-y-7">
        {/* Email Verification Alert */}
        {!usuario?.emailVerificado && (
          <div className="p-4 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-700/50 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Verifica tu correo electrónico para usar tu línea de crédito
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 mt-0.5">
                  Tu cuenta ({usuario?.email}) aún no está confirmada.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={verifyingEmail}
              onClick={handleVerifyNow}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-medium rounded-xl whitespace-nowrap shrink-0"
            >
              <MailCheck className="w-4 h-4" />
              <span>{verifyingEmail ? 'Verificando...' : 'Verificar Correo Ahora'}</span>
            </button>
          </div>
        )}

        {/* VIEW 1: INICIO (Krece-inspired Hero Line + Quick Actions + Active Loans) */}
        {activeView === 'inicio' && (
          <div className="space-y-8">
            {/* Top Desktop Greeting + Tier Badge */}
            <div className="hidden md:flex items-end justify-between gap-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {usuario?.granja} · {usuario?.ubicacion}
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                  Hola, {usuario?.nombre}
                </h1>
              </div>

              <button
                type="button"
                onClick={() => goTo('niveles')}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.1] hover:border-cyan-500 dark:hover:border-[#14D4E4]/60 text-xs font-semibold text-slate-900 dark:text-white transition-colors"
              >
                <span className="w-4 h-4 rounded-full border-2 border-cyan-600 dark:border-[#14D4E4]" aria-hidden="true" />
                <span>{nivelInfo.nombre}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="font-mono tabular-nums text-cyan-700 dark:text-[#14D4E4]">{nivelInfo.puntos} pts</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Hero Línea Disponible + Quick Actions + Promo */}
              <div className="lg:col-span-5 space-y-6">
                {/* Hero Línea Disponible */}
                <section className="bg-white dark:bg-[#111619]/90 border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 sm:p-7 space-y-5">
                  <div className="text-center space-y-1.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-300">
                      Línea disponible
                    </div>
                    <div className="font-mono tabular-nums text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {formatCurrency(lineaDisponible)}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="w-full h-2 bg-slate-100 dark:bg-[#1E272B] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-600 dark:bg-[#14D4E4] rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(4, pctUsado)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>Usado {formatCurrency(saldoPendienteTotal)}</span>
                      <span>Límite {formatCurrency(nivelInfo.limiteLinea)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => goTo('solicitar')}
                    className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 bg-slate-900 hover:bg-slate-800 dark:bg-[#192125] dark:hover:bg-[#212B30] border border-transparent dark:border-white/[0.1] text-white text-sm font-semibold rounded-2xl transition-colors"
                  >
                    <Wallet className="w-4 h-4 text-cyan-400 dark:text-[#14D4E4]" />
                    <span>Usar mi línea</span>
                  </button>
                </section>

                {/* Todo lo que puedes hacer */}
                <section className="space-y-3">
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Todo lo que puedes hacer
                  </h2>
                  <div className="grid grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={() => openSolicitarWithSector('POLLOS')}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500 dark:hover:border-[#14D4E4]/50 transition-colors text-center min-h-[84px]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4]">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-tight">
                        Lote Pollos
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openSolicitarWithSector('CERDOS')}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500 dark:hover:border-[#14D4E4]/50 transition-colors text-center min-h-[84px]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4]">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-tight">
                        Lote Cerdos
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (activos.length > 0) {
                          setPayCredito(activos[0]);
                          setPayAmount(String(activos[0].saldoPendiente));
                        } else {
                          goTo('compras');
                        }
                      }}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500 dark:hover:border-[#14D4E4]/50 transition-colors text-center min-h-[84px]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4]">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-tight">
                        Abonar cuota
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => goTo('solicitar')}
                      className="flex flex-col items-center gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500 dark:hover:border-[#14D4E4]/50 transition-colors text-center min-h-[84px]"
                    >
                      <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4]">
                        <Calculator className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 leading-tight">
                        Simulador
                      </span>
                    </button>
                  </div>
                </section>

                {/* Promo Banner Card */}
                {showPromoBanner && (
                  <div className="keny-promo-card relative border border-cyan-200/80 dark:border-cyan-500/20 rounded-3xl p-5 flex items-center justify-between gap-4 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowPromoBanner(false)}
                      aria-label="Ocultar aviso"
                      className="absolute top-3 right-3 w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:opacity-80"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goTo('solicitar')}
                      className="text-left space-y-1.5 flex-1 pr-6"
                    >
                      <div className="text-xs font-semibold text-cyan-800 dark:text-[#14D4E4]">
                        Capital productivo
                      </div>
                      <div className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                        Financia tu lote hoy. Liquida al ciclo.
                      </div>
                      <div className="inline-flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-[#14D4E4] pt-1">
                        <span>Simular financiamiento</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                    <div className="w-16 h-16 rounded-2xl border border-cyan-500/30 bg-white/70 dark:bg-[#092126] flex flex-col items-center justify-center shrink-0">
                      <BatteryCharging className="w-7 h-7 text-cyan-700 dark:text-[#14D4E4]" />
                      <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 mt-1">8.5%</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Próximos pagos & Lo que tienes activo */}
              <div className="lg:col-span-7 space-y-7">
                {/* Próximos pagos */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Próximos pagos
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setComprasTab('activa');
                        goTo('compras');
                      }}
                      className="text-xs font-semibold text-cyan-700 dark:text-[#14D4E4] hover:underline"
                    >
                      Ver más
                    </button>
                  </div>

                  {loading ? (
                    <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-6 text-sm text-slate-500 dark:text-slate-400">
                      Cargando próximos vencimientos...
                    </div>
                  ) : activos.length === 0 ? (
                    <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-6 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          No tienes saldos pendientes por pagar
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Solicita un nuevo lote productivo cuando lo necesites.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => goTo('solicitar')}
                        className="px-3.5 py-2 rounded-xl bg-cyan-700 dark:bg-[#16C4D3] text-white dark:text-[#041417] text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        Solicitar
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activos.slice(0, 3).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setPayCredito(c);
                            setPayAmount(String(c.saldoPendiente));
                          }}
                          className="w-full text-left bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] hover:border-cyan-500 dark:hover:border-[#14D4E4]/50 rounded-2xl p-4 flex items-center justify-between gap-4 transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4] shrink-0">
                              <CreditCard className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {formatTipo(c.tipo)} · {c.cantidadAnimales} u.
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                                Vence {c.fechaVencimiento || 'por definir'} · {c.facturaNumero || c.id}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                              {formatCurrency(c.saldoPendiente)}
                            </span>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Lo que tienes activo */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Lo que tienes activo
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      Abonado total: {formatCurrency(totalAbonado)}
                    </span>
                  </div>

                  {creditos.length === 0 && !loading ? (
                    <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-8 text-center space-y-3">
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Aún no tienes créditos registrados en tu cuenta.
                      </p>
                      <button
                        type="button"
                        onClick={() => goTo('solicitar')}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-700 dark:bg-[#16C4D3] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Solicitar primer crédito</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {creditos.slice(0, 4).map((c) => {
                        const pct =
                          c.totalPagar > 0
                            ? Math.min(100, Math.round((c.montoPagado / c.totalPagar) * 100))
                            : 0;
                        return (
                          <div
                            key={c.id}
                            className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {formatTipo(c.tipo)} · {c.cantidadAnimales} unidades
                                </div>
                                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                  <StatusText estado={c.estado} />
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{c.facturaNumero || c.id}</span>
                                </div>
                              </div>
                              <div className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white shrink-0">
                                {formatCurrency(c.totalPagar)}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="w-full h-1.5 bg-slate-100 dark:bg-[#1E272B] rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    c.estado === 'PAGADO'
                                      ? 'bg-emerald-600 dark:bg-emerald-400'
                                      : 'bg-cyan-600 dark:bg-[#14D4E4]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                <span>{pct}% liquidado</span>
                                <span>Restante: {formatCurrency(c.saldoPendiente)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 2: COMPRAS / MIS CRÉDITOS (Matches video 00:18 - 00:34 & 02:06) */}
        {activeView === 'compras' && (
          <section className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Mis Créditos y Compras
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Revisa contratos en PDF, progreso de cuotas y registra abonos
                </p>
              </div>

              {/* Activa | Historial Underline Tabs */}
              <div className="flex items-center border-b border-slate-200 dark:border-white/[0.08] gap-6">
                <button
                  type="button"
                  onClick={() => setComprasTab('activa')}
                  className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
                    comprasTab === 'activa'
                      ? 'border-cyan-600 dark:border-[#14D4E4] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Activa ({activos.length + enRevision.length})
                </button>
                <button
                  type="button"
                  onClick={() => setComprasTab('historial')}
                  className={`pb-2.5 text-sm font-semibold border-b-2 transition-colors ${
                    comprasTab === 'historial'
                      ? 'border-cyan-600 dark:border-[#14D4E4] text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Historial ({historial.length})
                </button>
              </div>
            </div>

            {/* Interactive Filter Chips (Todos | Avícola | Porcícola) */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'POLLOS', label: 'Avícola (Pollos)' },
                  { id: 'CERDOS', label: 'Porcícola (Cerdos)' },
                ] as const
              ).map((chip) => {
                const active = comprasTipo === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setComprasTipo(chip.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-cyan-700 dark:bg-[#16C4D3] border-cyan-700 dark:border-[#16C4D3] text-white dark:text-[#041417]'
                        : 'bg-white dark:bg-[#111619] border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:border-cyan-500'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {loading ? (
              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Cargando tus créditos...
              </div>
            ) : filteredCompras.length === 0 ? (
              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-10 text-center space-y-3">
                <CreditCard className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No hay créditos en esta vista.
                </p>
                <button
                  type="button"
                  onClick={() => goTo('solicitar')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-700 dark:bg-[#16C4D3] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Solicitar crédito</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredCompras.map((c) => {
                  const pct =
                    c.totalPagar > 0
                      ? Math.min(100, Math.round((c.montoPagado / c.totalPagar) * 100))
                      : 0;
                  const expanded = expandedCreditId === c.id;
                  return (
                    <div
                      key={c.id}
                      className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-4">
                        {/* Header row */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#0D2B30] flex items-center justify-center text-cyan-700 dark:text-[#14D4E4] shrink-0">
                              <CreditCard className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                                {formatTipo(c.tipo)} · {c.cantidadAnimales} u.
                              </h3>
                              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <StatusText estado={c.estado} />
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                              {c.fechaVencimiento ? `Vence ${c.fechaVencimiento}` : formatDate(c.fechaSolicitud)}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                              {c.facturaNumero || c.id}
                            </div>
                          </div>
                        </div>

                        {/* Inline Document Row (Contrato / Factura PDF) */}
                        {(c.estado === 'APROBADO' || c.estado === 'PAGADO') && (
                          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-[#171E22] border border-slate-200/80 dark:border-white/[0.06]">
                            <div className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                              <FileText className="w-4 h-4 text-slate-400" />
                              <span>Contrato y Factura PDF</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(c)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-[#14D4E4] hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Ver PDF</span>
                            </button>
                          </div>
                        )}

                        {c.estado === 'RECHAZADO' && c.motivoRechazo && (
                          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 rounded-xl text-xs text-red-800 dark:text-red-200">
                            <strong>Observación:</strong> {c.motivoRechazo}
                          </div>
                        )}

                        {/* Pagado vs Restante + Progress Bar */}
                        <div className="space-y-2 pt-1">
                          <div className="flex items-end justify-between">
                            <div>
                              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                Pagado
                              </div>
                              <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                                {formatCurrency(c.montoPagado)}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                Restante
                              </div>
                              <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                                {formatCurrency(c.saldoPendiente)}
                              </div>
                            </div>
                          </div>

                          <div className="w-full h-2 bg-slate-100 dark:bg-[#1E272B] rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                c.estado === 'PAGADO'
                                  ? 'bg-emerald-600 dark:bg-emerald-400'
                                  : 'bg-cyan-600 dark:bg-[#14D4E4]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {pct}% liquidado · Total {formatCurrency(c.totalPagar)} ({c.tasaInteres}% tasa)
                          </div>
                        </div>

                        {expanded && (
                          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2 text-xs text-slate-600 dark:text-slate-300">
                            <p>{c.descripcion}</p>
                            <div className="flex justify-between font-mono text-slate-500 dark:text-slate-400">
                              <span>Capital: {formatCurrency(c.montoSolicitado)}</span>
                              <span>Plazo: {c.plazoMeses} meses</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Bottom action bar */}
                      <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setExpandedCreditId(expanded ? null : c.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                        >
                          <span>{expanded ? 'Ocultar detalles' : 'Ver detalles'}</span>
                          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>

                        {c.estado === 'APROBADO' && c.saldoPendiente > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPayCredito(c);
                              setPayAmount(String(c.saldoPendiente));
                            }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-cyan-700 dark:text-[#14D4E4] hover:underline"
                          >
                            <span>Pagar</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400 font-mono">
                            {c.pagos.length} abonos
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW 3: SOLICITAR CRÉDITO + SIMULADOR */}
        {activeView === 'solicitar' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSolicitar}
              className="lg:col-span-7 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 space-y-5"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Usar mi línea · Nueva Solicitud Productiva
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Disponible actual: <span className="font-mono text-cyan-700 dark:text-[#14D4E4]">{formatCurrency(lineaDisponible)}</span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Línea de financiamiento
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTipo('POLLOS')}
                    className={`p-3.5 text-left rounded-2xl border transition-colors ${
                      tipo === 'POLLOS'
                        ? 'border-cyan-600 dark:border-[#14D4E4] bg-cyan-50/60 dark:bg-[#0D2B30]/60 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-sm font-semibold">Avícola (Pollos)</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">Tasa 8.5% fija</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipo('CERDOS')}
                    className={`p-3.5 text-left rounded-2xl border transition-colors ${
                      tipo === 'CERDOS'
                        ? 'border-cyan-600 dark:border-[#14D4E4] bg-cyan-50/60 dark:bg-[#0D2B30]/60 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-sm font-semibold">Porcícola (Cerdos)</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">Tasa 9.0% fija</div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cantidad de animales
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={cantidadAnimales}
                    onChange={(e) => setCantidadAnimales(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Capital solicitado (USD)
                  </label>
                  <input
                    type="number"
                    min="200"
                    max="50000"
                    step="50"
                    required
                    value={montoSolicitado}
                    onChange={(e) => setMontoSolicitado(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Plazo (meses)
                  </label>
                  <select
                    value={plazoMeses}
                    onChange={(e) => setPlazoMeses(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono border border-slate-300 dark:border-white/[0.1] rounded-xl bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    <option value="3">3 meses</option>
                    <option value="6">6 meses</option>
                    <option value="9">9 meses</option>
                    <option value="12">12 meses</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Descripción de inversión (alimento, pie de cría, infraestructura)
                </label>
                <textarea
                  rows={3}
                  required
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Lote de 500 pollos de engorde + alimento balanceado de inicio y finalización..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !usuario?.emailVerificado}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] disabled:opacity-50 text-white dark:text-[#041417] text-sm font-semibold rounded-2xl transition-colors"
              >
                <span>{submitting ? 'Enviando solicitud...' : 'Enviar Solicitud a Revisión'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Real-time Repayment Estimator */}
            <div className="lg:col-span-5 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Simulador de Financiamiento
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Cálculo transparente previo al dictamen administrativo
                </p>
              </div>

              <div className="space-y-3 text-sm border-t border-b border-slate-100 dark:border-white/[0.08] py-4">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Línea seleccionada</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{formatTipo(tipo)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Capital solicitado</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {formatCurrency(montoNum)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Tasa de interés fija</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {tasaEstimada.toFixed(1)}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Interés estimado</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {formatCurrency(totalEstimado - montoNum)}
                  </span>
                </div>
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Total estimado a liquidar</span>
                <span className="font-mono tabular-nums text-2xl font-bold text-cyan-700 dark:text-[#14D4E4]">
                  {formatCurrency(totalEstimado)}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Cuota referencial mensual ({plazoMeses} meses):{' '}
                {formatCurrency(totalEstimado / (Number(plazoMeses) || 1))}
              </div>
            </div>
          </section>
        )}

        {/* VIEW 4: NIVELES (Matches video 01:14 - 01:21) */}
        {activeView === 'niveles' && (
          <section className="max-w-3xl mx-auto space-y-6">
            <div className="keny-tier-card border border-slate-300 dark:border-white/[0.14] rounded-3xl p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-slate-600 dark:text-slate-300">Nivel</div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {nivelInfo.nombre}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    Calculado con base en tu historial de abonos y ciclos cumplidos
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-slate-900/10 dark:bg-white/10 flex items-center justify-center font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  K
                </div>
              </div>

              <div className="pt-4 border-t border-slate-300/60 dark:border-white/[0.12] flex items-center justify-between text-xs">
                <div className="inline-flex items-center gap-2 font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  <Award className="w-4 h-4 text-cyan-700 dark:text-[#14D4E4]" />
                  <span>{nivelInfo.puntos} puntos acumulados</span>
                </div>
                <span className="font-semibold text-cyan-800 dark:text-[#14D4E4]">
                  Este es tu nivel actual
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Beneficios de este nivel
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Línea máxima</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {formatCurrency(nivelInfo.limiteLinea)}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Tasa avícola preferencial</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {nivelInfo.tasaAvicola}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Plazo máximo</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {nivelInfo.plazoMax}
                  </div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Cuotas disponibles</div>
                  <div className="font-mono tabular-nums text-xl font-bold text-slate-900 dark:text-white mt-1">
                    {nivelInfo.cuotasMax}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5 space-y-3">
                {[
                  'Aprobación prioritaria en menos de 24 horas hábiles',
                  'Facturación oficial inmediata en formato PDFKit',
                  'Abonos flexibles vía Transferencia, Depósito, Efectivo o USDC',
                  'Incremento automático de línea al liquidar ciclos puntualmente',
                ].map((beneficio) => (
                  <div key={beneficio} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                    <span className="w-5 h-5 rounded-full bg-cyan-50 dark:bg-[#0D2B30] text-cyan-700 dark:text-[#14D4E4] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" />
                    </span>
                    <span>{beneficio}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (matches video bottom navigation) */}
      <nav
        aria-label="Navegación principal"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#090D0F]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/[0.08] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => goTo('inicio')}
          className={`flex flex-col items-center justify-center h-full gap-1 ${
            activeView === 'inicio'
              ? 'text-cyan-700 dark:text-[#14D4E4]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Inicio</span>
        </button>

        <button
          type="button"
          onClick={() => goTo('compras')}
          className={`flex flex-col items-center justify-center h-full gap-1 ${
            activeView === 'compras'
              ? 'text-cyan-700 dark:text-[#14D4E4]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ShoppingBag className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Compras</span>
        </button>

        <button
          type="button"
          onClick={() => goTo('solicitar')}
          className={`flex flex-col items-center justify-center h-full gap-1 ${
            activeView === 'solicitar'
              ? 'text-cyan-700 dark:text-[#14D4E4]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Calculator className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Solicitar</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center h-full gap-1 ${
            mobileMenuOpen || activeView === 'niveles'
              ? 'text-cyan-700 dark:text-[#14D4E4]'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-semibold">Menú</span>
        </button>
      </nav>

      {/* Mobile Slide-Out Menu Drawer (matches video 00:43 & 01:00) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-white dark:bg-[#080B0D] border-l border-slate-200 dark:border-white/[0.08] h-full flex flex-col justify-between p-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display text-2xl font-extrabold tracking-tight text-cyan-700 dark:text-[#14D4E4]">
                  Pollos Keny
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400"
                  aria-label="Cerrar menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1">
                {(
                  [
                    { id: 'inicio', label: 'Inicio', icon: <Home className="w-4 h-4" /> },
                    { id: 'compras', label: 'Compras y Créditos', icon: <ShoppingBag className="w-4 h-4" /> },
                    { id: 'niveles', label: 'Niveles', icon: <Award className="w-4 h-4" /> },
                    { id: 'solicitar', label: 'Simulador y Solicitud', icon: <Calculator className="w-4 h-4" /> },
                  ] as const
                ).map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goTo(item.id)}
                      className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-sm font-medium transition-colors ${
                        active
                          ? 'text-cyan-700 dark:text-[#14D4E4] bg-cyan-50 dark:bg-[#0D2B30]/50'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111619]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => goTo('niveles')}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-cyan-700 dark:bg-[#16C4D3] text-white dark:text-[#041417] flex items-center justify-center text-xs font-bold shrink-0">
                    {(usuario?.nombre || 'PK').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {usuario?.nombre}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      K · {nivelInfo.nombre}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <div className="flex items-center justify-between gap-2">
                <ThemeToggle
                  showLabel
                  className="border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-h-[40px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Salir</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Register Payment Modal */}
      {payCredito && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setPayCredito(null)} />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.1] rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-700 dark:text-[#14D4E4]">
                  {payCredito.facturaNumero}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Registrar Abono
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayCredito(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePagar} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Monto a abonar (Máx. {formatCurrency(payCredito.saldoPendiente)})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  max={payCredito.saldoPendiente}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Método de pago
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as MetodoPago)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 dark:border-white/[0.1] rounded-xl bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                >
                  <option value="TRANSFERENCIA">Transferencia bancaria</option>
                  <option value="DEPOSITO">Depósito en ventanilla</option>
                  <option value="EFECTIVO">Efectivo en sucursal</option>
                  <option value="USDC">USDC Digital</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Número de referencia o comprobante
                </label>
                <input
                  type="text"
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="Ej. SPEI-491028"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayCredito(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                >
                  {submitting ? 'Procesando...' : 'Confirmar Pago'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
