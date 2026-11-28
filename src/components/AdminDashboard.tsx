import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Check,
  Coins,
  CreditCard,
  Download,
  FileText,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency, formatDate, formatTipo } from '../lib/format';
import { StatusText } from './StatusText';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';
import type {
  Credito,
  DashboardMetrics,
  EstadoCredito,
  MetodoPago,
  TesoreriaData,
} from '../types';

type AdminTab = 'metrics' | 'creditos' | 'facturas' | 'tesoreria';

export function AdminDashboard({
  onNotify,
}: {
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const { usuario, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('metrics');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [creditos, setCreditos] = useState<Credito[]>([]);
  const [tesoreria, setTesoreria] = useState<TesoreriaData | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'TODOS' | EstadoCredito>('TODOS');
  const [tipoFilter, setTipoFilter] = useState<'TODOS' | 'POLLOS' | 'CERDOS'>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail & Action Drawer
  const [selectedCredito, setSelectedCredito] = useState<Credito | null>(null);
  const [approveRate, setApproveRate] = useState('8.5');
  const [approveDueDate, setApproveDueDate] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<MetodoPago>('TRANSFERENCIA');
  const [payRef, setPayRef] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Tesoreria modal & FX calculator
  const [showTesoreriaModal, setShowTesoreriaModal] = useState(false);
  const [tesTipo, setTesTipo] = useState<'FONDEO' | 'CONVERSION'>('FONDEO');
  const [tesMoneda, setTesMoneda] = useState<'USD' | 'USDC' | 'MXN'>('USD');
  const [tesMonto, setTesMonto] = useState('2500');
  const [tesConcepto, setTesConcepto] = useState('');
  const [fxAmountUsd, setFxAmountUsd] = useState('1000');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, cRes, tRes] = await Promise.all([
        api.getMetrics(),
        api.getAdminCreditos(),
        api.getTesoreria(),
      ]);
      setMetrics(mRes.metrics);
      setCreditos(cRes.creditos);
      setTesoreria(tRes.tesoreria);
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredCreditos = useMemo(() => {
    return creditos.filter((c) => {
      if (statusFilter !== 'TODOS' && c.estado !== statusFilter) return false;
      if (tipoFilter !== 'TODOS' && c.tipo !== tipoFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          c.id.toLowerCase().includes(q) ||
          (c.facturaNumero || '').toLowerCase().includes(q) ||
          c.descripcion.toLowerCase().includes(q) ||
          (c.emprendedor?.nombre || '').toLowerCase().includes(q) ||
          (c.emprendedor?.granja || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [creditos, statusFilter, tipoFilter, searchQuery]);

  const openDrawer = (c: Credito) => {
    setSelectedCredito(c);
    setApproveRate(String(c.tasaInteres));
    const defaultDue = new Date(Date.now() + c.plazoMeses * 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    setApproveDueDate(c.fechaVencimiento || defaultDue);
    setRejectReason('');
    setPayAmount(c.saldoPendiente > 0 ? String(c.saldoPendiente) : '');
    setPayMethod('TRANSFERENCIA');
    setPayRef('');
  };

  const handleAprobar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCredito) return;
    setActionBusy(true);
    try {
      const res = await api.aprobarCredito(
        selectedCredito.id,
        Number(approveRate),
        approveDueDate
      );
      onNotify('success', res.mensaje);
      setSelectedCredito(res.credito);
      await loadAll();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRechazar = async () => {
    if (!selectedCredito) return;
    setActionBusy(true);
    try {
      const res = await api.rechazarCredito(
        selectedCredito.id,
        rejectReason || 'Capacidad de corral pendiente de validación.'
      );
      onNotify('success', res.mensaje);
      setSelectedCredito(res.credito);
      await loadAll();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRegistrarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCredito) return;
    setActionBusy(true);
    try {
      const res = await api.registrarPago(selectedCredito.id, {
        monto: Number(payAmount),
        metodo: payMethod,
        referencia: payRef,
      });
      onNotify('success', res.mensaje);
      setSelectedCredito(res.credito);
      setPayAmount(res.credito.saldoPendiente > 0 ? String(res.credito.saldoPendiente) : '');
      setPayRef('');
      await loadAll();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setActionBusy(false);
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

  const handleAddTesoreria = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await api.registrarMovimientoTesoreria({
        tipo: tesTipo,
        moneda: tesMoneda,
        monto: Number(tesMonto),
        concepto: tesConcepto,
      });
      onNotify('success', 'Movimiento de tesorería registrado.');
      setShowTesoreriaModal(false);
      setTesConcepto('');
      await loadAll();
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'metrics', label: 'Resumen y Métricas', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'creditos', label: 'Créditos y Solicitudes', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'facturas', label: 'Facturas y Pagos', icon: <FileText className="w-4 h-4" /> },
    { id: 'tesoreria', label: 'Tesorería y Reservas', icon: <Coins className="w-4 h-4" /> },
  ];

  const tabTitles: Record<AdminTab, string> = {
    metrics: 'Resumen y Métricas',
    creditos: 'Créditos y Solicitudes',
    facturas: 'Facturas y Pagos',
    tesoreria: 'Tesorería y Reservas',
  };

  const pendingReviews = creditos.filter((c) => c.estado === 'EN_REVISION');
  const maxChartVal = Math.max(
    1,
    ...(metrics?.serieMensual.flatMap((m) => [m.desembolsado, m.cobrado]) || [1])
  );

  const fxUsdNum = Number(fxAmountUsd) || 0;
  const fxRate = tesoreria?.tipoCambioMxnPorUsd || 19.85;

  return (
    <div className="min-h-screen flex bg-[#F4F8F9] dark:bg-[#06090B] keny-top-aura text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white dark:bg-[#080B0D] shrink-0 border-r border-slate-200 dark:border-white/[0.08]">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-white/[0.08]">
          <span className="font-display text-xl font-extrabold tracking-tight text-cyan-700 dark:text-[#14D4E4] whitespace-nowrap">
            Pollos Keny
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-cyan-50 dark:bg-[#0D2B30]/60 text-cyan-800 dark:text-[#14D4E4]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111619] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-white/[0.08] space-y-3">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08]">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{usuario?.nombre}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {usuario?.rol === 'SUPER_ADMIN' ? 'Super Administrador' : 'Administrador'}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <ThemeToggle
              showLabel
              className="border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182024]"
            />
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-72 bg-white dark:bg-[#080B0D] border-r border-slate-200 dark:border-white/[0.08] flex flex-col h-full z-10 p-5 justify-between">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="font-display font-extrabold text-xl text-cyan-700 dark:text-[#14D4E4]">
                  Pollos Keny
                </span>
                <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1.5 text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1.5">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium ${
                      tab === item.id
                        ? 'bg-cyan-50 dark:bg-[#0D2B30]/60 text-cyan-800 dark:text-[#14D4E4]'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111619]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <ThemeToggle
                showLabel
                className="border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                <LogOut className="w-4 h-4" />
                <span>Salir</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white/80 dark:bg-[#080C0E]/80 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden sm:inline">Administración</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">{tabTitles[tab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <ThemeToggle className="lg:hidden border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#111619] text-slate-700 dark:text-slate-300" />
            {tab === 'tesoreria' ? (
              <button
                type="button"
                onClick={() => setShowTesoreriaModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Fondeo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={loadAll}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Actualizar Datos</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-7">
          {/* TAB 1: METRICS */}
          {tab === 'metrics' && (
            <>
              {/* 4-column KPI strip */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Capital Colocado</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {metrics ? formatCurrency(metrics.totalColocado) : '$0.00'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {metrics ? `${metrics.porEstado.APROBADO + metrics.porEstado.PAGADO} créditos aprobados` : '—'}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Saldo por Cobrar</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-cyan-700 dark:text-[#14D4E4]">
                    {metrics ? formatCurrency(metrics.saldoPendiente) : '$0.00'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {metrics ? `${metrics.porEstado.APROBADO} créditos activos` : '—'}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Recuperado</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                    {metrics ? formatCurrency(metrics.totalRecuperado) : '$0.00'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Tasa de cobro: {metrics ? `${metrics.tasaRecuperacion}%` : '0%'}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">En Revisión de Mesa</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400">
                    {metrics ? metrics.porEstado.EN_REVISION : 0}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {metrics ? `${metrics.totalEmprendedores} granjas registradas` : '—'}
                  </div>
                </div>
              </section>

              {/* Charts & Portfolio Breakdown */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6">
                  <div className="flex items-center justify-between gap-4 mb-6">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Flujo Mensual de Cartera
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Comparativa entre capital desembolsado y cobranza recibida (USD)
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300 shrink-0">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 bg-slate-800 dark:bg-slate-300 inline-block rounded-xs" />
                        Desembolsado
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 bg-cyan-600 dark:bg-[#14D4E4] inline-block rounded-xs" />
                        Cobrado
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-3 h-52 items-end pt-4 border-b border-slate-200 dark:border-white/[0.08] pb-2">
                    {(metrics?.serieMensual || []).map((item) => {
                      const hDes = Math.max(4, Math.round((item.desembolsado / maxChartVal) * 100));
                      const hCob = Math.max(4, Math.round((item.cobrado / maxChartVal) * 100));
                      return (
                        <div key={item.mes} className="flex flex-col items-center h-full justify-end gap-2">
                          <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                            <div
                              title={`Desembolsado: ${formatCurrency(item.desembolsado)}`}
                              style={{ height: `${item.desembolsado > 0 ? hDes : 2}%` }}
                              className="w-4 sm:w-5 bg-slate-800 dark:bg-slate-300 rounded-t-md transition-all"
                            />
                            <div
                              title={`Cobrado: ${formatCurrency(item.cobrado)}`}
                              style={{ height: `${item.cobrado > 0 ? hCob : 2}%` }}
                              className="w-4 sm:w-5 bg-cyan-600 dark:bg-[#14D4E4] rounded-t-md transition-all"
                            />
                          </div>
                          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{item.mes}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 flex flex-col justify-between">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Distribución por Sector
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Financiamiento colocado por línea productiva
                    </p>
                  </div>

                  <div className="space-y-6 my-6">
                    <div>
                      <div className="flex items-baseline justify-between text-sm mb-1.5">
                        <span className="font-medium text-slate-900 dark:text-slate-100">Sector Avícola (Pollos)</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {metrics ? formatCurrency(metrics.porTipo.POLLOS.capitalColocado) : '$0.00'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-[#1E272B] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-cyan-600 dark:bg-[#14D4E4] rounded-full"
                          style={{
                            width: `${
                              metrics && metrics.totalColocado > 0
                                ? Math.round((metrics.porTipo.POLLOS.capitalColocado / metrics.totalColocado) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {metrics?.porTipo.POLLOS.cantidadCreditos || 0} créditos ·{' '}
                        {metrics?.porTipo.POLLOS.animalesFinanciados.toLocaleString('en-US') || 0} aves financiadas
                      </div>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between text-sm mb-1.5">
                        <span className="font-medium text-slate-900 dark:text-slate-100">Sector Porcícola (Cerdos)</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                          {metrics ? formatCurrency(metrics.porTipo.CERDOS.capitalColocado) : '$0.00'}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-[#1E272B] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-800 dark:bg-slate-300 rounded-full"
                          style={{
                            width: `${
                              metrics && metrics.totalColocado > 0
                                ? Math.round((metrics.porTipo.CERDOS.capitalColocado / metrics.totalColocado) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {metrics?.porTipo.CERDOS.cantidadCreditos || 0} créditos ·{' '}
                        {metrics?.porTipo.CERDOS.animalesFinanciados.toLocaleString('en-US') || 0} cabezas financiadas
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-white/[0.08] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Intereses proyectados en cartera</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {metrics ? formatCurrency(metrics.interesesGenerados) : '$0.00'}
                    </span>
                  </div>
                </div>
              </section>

              {/* Pending Review Queue */}
              <section className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Solicitudes Pendientes de Aprobación
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Revisa solicitudes nuevas y genera la factura de crédito correspondiente
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('EN_REVISION');
                      setTab('creditos');
                    }}
                    className="text-xs font-semibold text-cyan-700 dark:text-[#14D4E4] hover:underline whitespace-nowrap"
                  >
                    Ver todas en cartera
                  </button>
                </div>

                {pendingReviews.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No hay solicitudes pendientes en revisión.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                          <th className="py-2.5 px-6">Emprendedor / Granja</th>
                          <th className="py-2.5 px-4">Sector</th>
                          <th className="py-2.5 px-4 text-right">Unidades</th>
                          <th className="py-2.5 px-4 text-right">Capital</th>
                          <th className="py-2.5 px-4">Fecha</th>
                          <th className="py-2.5 px-6 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                        {pendingReviews.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                            <td className="py-3 px-6">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{c.emprendedor?.nombre}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{c.emprendedor?.granja}</div>
                            </td>
                            <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{formatTipo(c.tipo)}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                              {c.cantidadAnimales}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                              {formatCurrency(c.montoSolicitado)}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                              {formatDate(c.fechaSolicitud)}
                            </td>
                            <td className="py-3 px-6 text-right">
                              <button
                                type="button"
                                onClick={() => openDrawer(c)}
                                className="px-3.5 py-1.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl whitespace-nowrap"
                              >
                                Revisar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: CREDITOS */}
          {tab === 'creditos' && (
            <section className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#080C0E] border border-slate-200 dark:border-white/[0.08] rounded-xl">
                  {(['TODOS', 'EN_REVISION', 'APROBADO', 'PAGADO', 'RECHAZADO'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-white dark:bg-[#182126] text-slate-900 dark:text-[#14D4E4] shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {st === 'TODOS'
                        ? 'Todos'
                        : st === 'EN_REVISION'
                        ? 'En revisión'
                        : st === 'APROBADO'
                        ? 'Aprobados'
                        : st === 'PAGADO'
                        ? 'Pagados'
                        : 'Rechazados'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <select
                    value={tipoFilter}
                    onChange={(e) => setTipoFilter(e.target.value as 'TODOS' | 'POLLOS' | 'CERDOS')}
                    className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    aria-label="Filtrar por sector"
                  >
                    <option value="TODOS">Todos los sectores</option>
                    <option value="POLLOS">Avícola (Pollos)</option>
                    <option value="CERDOS">Porcícola (Cerdos)</option>
                  </select>

                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar granja, factura o ID..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl overflow-hidden">
                {filteredCreditos.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No hay créditos que coincidan con los filtros seleccionados.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('TODOS');
                        setTipoFilter('TODOS');
                        setSearchQuery('');
                      }}
                      className="text-xs font-semibold text-cyan-700 dark:text-[#14D4E4] hover:underline"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                          <th className="py-3 px-5">Folio / Factura</th>
                          <th className="py-3 px-4">Emprendedor</th>
                          <th className="py-3 px-4">Sector</th>
                          <th className="py-3 px-4">Estado</th>
                          <th className="py-3 px-4 text-right">Total Crédito</th>
                          <th className="py-3 px-4 text-right">Saldo Pendiente</th>
                          <th className="py-3 px-5 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                        {filteredCreditos.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                            <td className="py-3 px-5">
                              <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {c.facturaNumero || c.id}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {formatDate(c.fechaSolicitud)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{c.emprendedor?.nombre}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {c.emprendedor?.granja} · {c.emprendedor?.ubicacion}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="text-xs font-medium text-slate-800 dark:text-slate-200">{formatTipo(c.tipo)}</div>
                              <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {c.cantidadAnimales} unidades · {c.plazoMeses} m
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <StatusText estado={c.estado} />
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {formatCurrency(c.totalPagar)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-cyan-700 dark:text-[#14D4E4]">
                              {formatCurrency(c.saldoPendiente)}
                            </td>
                            <td className="py-3 px-5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openDrawer(c)}
                                className="px-3 py-1.5 border border-slate-300 dark:border-white/[0.12] hover:border-cyan-600 dark:hover:border-[#14D4E4] text-slate-700 dark:text-slate-200 text-xs font-medium rounded-xl transition-colors"
                              >
                                Gestionar
                              </button>
                              {(c.estado === 'APROBADO' || c.estado === 'PAGADO') && (
                                <button
                                  type="button"
                                  onClick={() => handleDownloadPdf(c)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#182126] dark:hover:bg-[#212E34] text-white dark:text-[#14D4E4] text-xs font-semibold rounded-xl transition-colors"
                                  title="Descargar Factura PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>PDF</span>
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB 3: FACTURAS Y PAGOS */}
          {tab === 'facturas' && (
            <section className="space-y-6">
              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Facturas Emitidas y Estados de Cuenta
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Descarga comprobantes oficiales generados en PDFKit con el historial de abonos actualizado
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-6">Factura</th>
                        <th className="py-3 px-4">Emprendedor</th>
                        <th className="py-3 px-4">Vencimiento</th>
                        <th className="py-3 px-4">Estado</th>
                        <th className="py-3 px-4 text-right">Total Facturado</th>
                        <th className="py-3 px-4 text-right">Abonado</th>
                        <th className="py-3 px-6 text-right">Documento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                      {creditos
                        .filter((c) => Boolean(c.facturaNumero))
                        .map((c) => (
                          <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                            <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {c.facturaNumero}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{c.emprendedor?.nombre}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{c.emprendedor?.granja}</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                              {c.fechaVencimiento || '—'}
                            </td>
                            <td className="py-3 px-4">
                              <StatusText estado={c.estado} />
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                              {formatCurrency(c.totalPagar)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                              {formatCurrency(c.montoPagado)}
                            </td>
                            <td className="py-3 px-6 text-right">
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(c)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#182126] dark:hover:bg-[#212E34] text-white dark:text-[#14D4E4] text-xs font-semibold rounded-xl whitespace-nowrap"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Descargar PDF</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Bitácora Global de Pagos Recibidos
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-6">Fecha</th>
                        <th className="py-3 px-4">Referencia</th>
                        <th className="py-3 px-4">Emprendedor / Factura</th>
                        <th className="py-3 px-4">Método</th>
                        <th className="py-3 px-6 text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                      {creditos
                        .flatMap((c) =>
                          c.pagos.map((p) => ({
                            ...p,
                            factura: c.facturaNumero || c.id,
                            emprendedorNombre: c.emprendedor?.nombre || '—',
                          }))
                        )
                        .sort((a, b) => new Date(b.fechaPago).getTime() - new Date(a.fechaPago).getTime())
                        .map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                            <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                              {formatDate(p.fechaPago)}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-900 dark:text-slate-100">{p.referencia}</td>
                            <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                              {p.emprendedorNombre} · <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{p.factura}</span>
                            </td>
                            <td className="py-3 px-4 text-xs font-medium text-slate-600 dark:text-slate-300">{p.metodo}</td>
                            <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                              +{formatCurrency(p.monto)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: TESORERIA Y RESERVAS */}
          {tab === 'tesoreria' && tesoreria && (
            <section className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Liquidez Consolidada (USD)</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {formatCurrency(tesoreria.liquidezTotalUsd)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Disponible para colocación</div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Reserva Bancaria USD</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {formatCurrency(tesoreria.balanceUsd)}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Cuenta operativa principal</div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tesorería Digital USDC</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-cyan-700 dark:text-[#14D4E4]">
                    {formatCurrency(tesoreria.balanceUsdc, 'USDC')}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Liquidación instantánea 1:1 USD</div>
                </div>
                <div className="bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Fondo Local MXN</div>
                  <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                    {formatCurrency(tesoreria.balanceMxn, 'MXN')}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    TC Ref: ${tesoreria.tipoCambioMxnPorUsd.toFixed(2)} MXN/USD
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* FX Converter */}
                <div className="lg:col-span-4 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Calculadora de Liquidación
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Conversión referencial para desembolsos avícolas y porcícolas
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Monto base en USD / USDC
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={fxAmountUsd}
                      onChange={(e) => setFxAmountUsd(e.target.value)}
                      className="w-full px-3.5 py-2.5 font-mono text-sm bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-white/[0.08] space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Equivalente USDC (1:1)</span>
                      <span className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-[#14D4E4]">
                        {formatCurrency(fxUsdNum, 'USDC')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Equivalente MXN</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(fxUsdNum * fxRate, 'MXN')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Treasury Ledger */}
                <div className="lg:col-span-8 bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.08] rounded-3xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08]">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Movimientos de Tesorería y Reservas
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-5">Fecha</th>
                          <th className="py-2.5 px-4">Concepto</th>
                          <th className="py-2.5 px-4">Moneda</th>
                          <th className="py-2.5 px-5 text-right">Monto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06] text-sm">
                        {tesoreria.movimientos.map((m) => {
                          const isPositive = m.monto >= 0;
                          return (
                            <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                              <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                                {formatDate(m.fecha)}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-900 dark:text-slate-100">{m.concepto}</div>
                                <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                  {m.tipo} · {m.referencia}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{m.moneda}</td>
                              <td
                                className={`py-3 px-5 text-right font-mono tabular-nums font-semibold ${
                                  isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1 justify-end">
                                  {isPositive ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  )}
                                  {formatCurrency(m.monto, m.moneda)}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {/* CREDIT DETAIL & ACTION DRAWER */}
      {selectedCredito && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setSelectedCredito(null)}
          />
          <div className="relative z-10 w-full max-w-lg bg-white dark:bg-[#0C1114] h-full overflow-y-auto border-l border-slate-200 dark:border-white/[0.08] shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between sticky top-0 bg-white dark:bg-[#0C1114] z-10">
              <div>
                <div className="font-mono text-xs font-semibold text-cyan-700 dark:text-[#14D4E4]">
                  {selectedCredito.facturaNumero || selectedCredito.id}
                </div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {selectedCredito.emprendedor?.nombre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCredito(null)}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl"
                aria-label="Cerrar panel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.08] pb-4">
                <StatusText estado={selectedCredito.estado} />
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {selectedCredito.emprendedor?.granja} · {selectedCredito.emprendedor?.ubicacion}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Sector y Lote</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatTipo(selectedCredito.tipo)} · {selectedCredito.cantidadAnimales} u.
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Plazo / Tasa</div>
                  <div className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedCredito.plazoMeses} meses · {selectedCredito.tasaInteres}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Capital Solicitado</div>
                  <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatCurrency(selectedCredito.montoSolicitado)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Saldo Pendiente</div>
                  <div className="font-mono tabular-nums font-semibold text-cyan-700 dark:text-[#14D4E4] mt-0.5">
                    {formatCurrency(selectedCredito.saldoPendiente)}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Destino productivo</div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-[#111619] p-3.5 rounded-2xl border border-slate-200 dark:border-white/[0.08]">
                  {selectedCredito.descripcion}
                </p>
              </div>

              {selectedCredito.estado === 'RECHAZADO' && selectedCredito.motivoRechazo && (
                <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 rounded-2xl text-xs text-red-800 dark:text-red-200">
                  <strong>Motivo de rechazo:</strong> {selectedCredito.motivoRechazo}
                </div>
              )}

              {/* Approval Controls */}
              {selectedCredito.estado === 'EN_REVISION' && (
                <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Dictamen de Mesa de Crédito
                  </h4>
                  <form onSubmit={handleAprobar} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Tasa de interés (%)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="40"
                          required
                          value={approveRate}
                          onChange={(e) => setApproveRate(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Fecha de vencimiento
                        </label>
                        <input
                          type="date"
                          required
                          value={approveDueDate}
                          onChange={(e) => setApproveDueDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-xl transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      <span>Aprobar Crédito y Generar Factura</span>
                    </button>
                  </form>

                  <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-2">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Motivo de rechazo (opcional)"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleRechazar}
                      className="w-full py-2 px-4 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium rounded-xl transition-colors"
                    >
                      Rechazar Solicitud
                    </button>
                  </div>
                </div>
              )}

              {/* Payment Registration */}
              {selectedCredito.estado === 'APROBADO' && (
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Registrar Abono Recibido
                  </h4>
                  <form onSubmit={handleRegistrarPago} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Monto (USD)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          max={selectedCredito.saldoPendiente}
                          required
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Método</label>
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as MetodoPago)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-white/[0.1] rounded-xl bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100"
                        >
                          <option value="TRANSFERENCIA">Transferencia</option>
                          <option value="DEPOSITO">Depósito</option>
                          <option value="EFECTIVO">Efectivo</option>
                          <option value="USDC">USDC Digital</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Referencia bancaria o TX
                      </label>
                      <input
                        type="text"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder="SPEI-009214 (opcional)"
                        className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="w-full py-2.5 px-4 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                    >
                      Confirmar Abono
                    </button>
                  </form>
                </div>
              )}

              {/* Payment History & PDF */}
              {(selectedCredito.estado === 'APROBADO' || selectedCredito.estado === 'PAGADO') && (
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/[0.08]">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Historial de Abonos ({selectedCredito.pagos.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(selectedCredito)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Factura PDF</span>
                    </button>
                  </div>

                  {selectedCredito.pagos.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">Aún no se han registrado pagos en este crédito.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-white/[0.06] border border-slate-200 dark:border-white/[0.08] rounded-2xl overflow-hidden">
                      {selectedCredito.pagos.map((p) => (
                        <div key={p.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs bg-white dark:bg-[#111619]">
                          <div>
                            <div className="font-mono font-medium text-slate-900 dark:text-slate-100">{p.referencia}</div>
                            <div className="text-slate-500 dark:text-slate-400">
                              {formatDate(p.fechaPago)} · {p.metodo}
                            </div>
                          </div>
                          <div className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            +{formatCurrency(p.monto)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TESORERIA MODAL */}
      {showTesoreriaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setShowTesoreriaModal(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#111619] border border-slate-200 dark:border-white/[0.1] rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Registrar Movimiento de Tesorería
              </h3>
              <button
                type="button"
                onClick={() => setShowTesoreriaModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddTesoreria} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tipo</label>
                  <select
                    value={tesTipo}
                    onChange={(e) => setTesTipo(e.target.value as 'FONDEO' | 'CONVERSION')}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 dark:border-white/[0.1] rounded-xl bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100"
                  >
                    <option value="FONDEO">Fondeo de Capital</option>
                    <option value="CONVERSION">Conversión Divisa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Moneda</label>
                  <select
                    value={tesMoneda}
                    onChange={(e) => setTesMoneda(e.target.value as 'USD' | 'USDC' | 'MXN')}
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 dark:border-white/[0.1] rounded-xl bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100"
                  >
                    <option value="USD">USD</option>
                    <option value="USDC">USDC</option>
                    <option value="MXN">MXN</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Monto</label>
                <input
                  type="number"
                  min="1"
                  step="10"
                  required
                  value={tesMonto}
                  onChange={(e) => setTesMonto(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Concepto</label>
                <input
                  type="text"
                  required
                  value={tesConcepto}
                  onChange={(e) => setTesConcepto(e.target.value)}
                  placeholder="Ej. Aporte reserva ciclo avícola diciembre"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#080C0E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-white/[0.1] rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTesoreriaModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-5 py-2.5 bg-cyan-700 hover:bg-cyan-800 dark:bg-[#16C4D3] dark:hover:bg-[#22D3EE] text-white dark:text-[#041417] text-xs font-semibold rounded-xl"
                >
                  Guardar Movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
