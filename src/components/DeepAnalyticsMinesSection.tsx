import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  Flame, Bot, ShoppingCart, Crown, RefreshCcw, Clock, Users,
  CheckCircle2, AlertTriangle, MessageSquare, Zap, ShieldCheck,
  TrendingUp, Send, MousePointer
} from 'lucide-react';

interface DeepMinesData {
  success: boolean;
  generatedAt: string;
  queryMs: number;
  daysWindow: number;
  supportHeatmap: {
    totalIncomingMessages: number;
    excludedGroupMessages?: number;
    totalResolvedTickets: number;
    totalCoveredMessages?: number;
    totalUncoveredMessages?: number;
    coveragePct?: number;
    coverageWeekStart?: string | null;
    uncoveredPeakSlots?: Array<{ day: string; hour: string; messages: number; tickets: number }>;
    peakDay: string;
    peakHour: string;
    maxCellValue: number;
    heatmapMatrix: Array<{
      day: string;
      hours: number[];
      coverage?: number[];
      tickets?: number[];
      avgDurationMin?: Array<number | null>;
      total: number;
    }>;
    hourlyComparison: Array<{ hour: string; messages: number; tickets: number; coveredDays?: number }>;
  };
  botAutomation: {
    twoFa: {
      auto: number;
      manualOrFailed: number;
      portalAccess: number;
      totalAttempts: number;
      autoRatePct: number;
      byPlatform: Array<{ platform: string; auto: number; manualOrFailed: number; total: number; autoRatePct: number }>;
    };
    payments: {
      auto: number;
      manual: number;
      total: number;
      autoRatePct: number;
      autoAmountCOP: number;
      manualAmountCOP: number;
      bySource: Array<{ source: string; isAuto: boolean; count: number; amountCOP: number }>;
    };
    soundbox: {
      totalEvents: number;
      activeDevices: number;
      avgBattery: number | null;
      avgSignal: number | null;
    };
    savings: {
      hoursSavedPeriod: number;
      hoursSavedPerMonth: number;
      estimatedCopSavedPerMonth: number;
    };
  };
  webFunnel: {
    summary: {
      totalVisits: number;
      totalClicks: number;
      totalPending: number;
      totalApproved: number;
      conversionRatePct: number;
      abandonmentRatePct: number;
      abandonedAmountCOP: number;
      approvedAmountCOP: number;
      bestConvHour: string;
    };
    byPlatform: Array<{
      platform: string;
      pending: number;
      approved: number;
      totalIntents: number;
      conversionPct: number;
      abandonmentPct: number;
      abandonedAmount: number;
      approvedAmount: number;
    }>;
    byHour: Array<{ hour: string; pending: number; approved: number; conversionPct: number }>;
    topClickedElements: Array<{ element: string; clicks: number }>;
  };
  ltvRetention: {
    summary: {
      totalRecords: number;
      uniqueHistoricalClients: number;
      avgGlobalLtv: number;
      avgGlobalMonths: number;
      activeRetentionPct: number;
    };
    platformRetention: Array<{
      platform: string;
      uniqueClients: number;
      avgMonthsDuration: number;
      maxMonths: number;
      totalRevenue: number;
      avgLtv: number;
      activeClientsNow: number;
      churnRatePct: number;
    }>;
    topVipClients: Array<{
      phone: string;
      name: string;
      totalMonthsPaid: number;
      platformsCount: number;
      platforms: string;
      totalLtv: number;
      firstMonth: string;
      lastMonth: string;
      isActiveNow: boolean;
    }>;
  };
  winbackFunnel: {
    summary: {
      totalQueue: number;
      pending: number;
      sent: number;
      skippedActive: number;
      visto: number;
      interesado: number;
      compro: number;
      noInteresado: number;
      tratoMal: number;
      bloqueado: number;
      readRatePct: number;
      interestRatePct: number;
      conversionPct: number;
    };
    byPlatform: Array<{
      platform: string;
      total: number;
      sent: number;
      engaged: number;
      interested: number;
      bought: number;
    }>;
  };
}

const formatCOP = (val: number) => `$${Math.round(val || 0).toLocaleString('es-CO')}`;

const getHeatCellClass = (val: number, max: number) => {
  if (!val || max <= 0) return 'bg-gray-100 dark:bg-gray-800/70 text-gray-400';
  const ratio = val / max;
  if (ratio >= 0.75) return 'bg-rose-600 text-white font-bold';
  if (ratio >= 0.5) return 'bg-orange-500 text-white font-semibold';
  if (ratio >= 0.25) return 'bg-amber-400 text-gray-900 font-medium';
  return 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300';
};

const SOURCE_LABELS: Record<string, string> = {
  auto_ocr: 'OCR Automático (Bot)',
  gmail_match: 'Cruce Gmail Bancario',
  bold: 'Pasarela Bold',
  web_admin: 'Panel Admin Web',
  manual: 'Validación Manual'
};

export const DeepAnalyticsMinesSection: React.FC = () => {
  const [days, setDays] = useState<number>(90);
  const [data, setData] = useState<DeepMinesData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const getApiUrl = () => {
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      return 'http://localhost:3000';
    }
    return window.location.origin;
  };

  const fetchDeepMines = useCallback(async (daysWindow: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/analytics/deep-mines?days=${daysWindow}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Error cargando analítica profunda');
      }
      setData(json);
    } catch (e: any) {
      setError(e?.message || 'Error consultando MariaDB');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDeepMines(days);
  }, [days, fetchDeepMines]);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700 shadow-sm">
        <div>
          <h3 className="text-base font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            Minas de Datos (BI Operativo, Bot, Tienda Web y LTV)
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Cruza mensajes, tickets resueltos, 2FA/pagos automáticos, embudo Bold, histórico 2022+ y cola Win-Back.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-3 py-1.5 border rounded-xl dark:bg-gray-700 dark:border-gray-600 dark:text-white text-xs font-semibold"
          >
            <option value={30}>Ventana: 30 días</option>
            <option value={90}>Ventana: 90 días</option>
            <option value={365}>Ventana: 365 días</option>
          </select>
          <button
            onClick={() => fetchDeepMines(days)}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50"
          >
            <RefreshCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{data ? `${data.queryMs}ms` : 'Refrescar'}</span>
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700">
          <RefreshCcw className="w-8 h-8 animate-spin text-indigo-500 mb-3" />
          <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
            Minando tablas de MariaDB...
          </p>
        </div>
      ) : error && !data ? (
        <div className="p-6 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      ) : data ? (
        <>
          {/* ==============================================================
              MINA 1: MAPA DE CALOR DE MENSAJES Y SOPORTE
          ============================================================== */}
          <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b dark:border-gray-700 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-rose-500" />
                  1. Mapa de Calor de Mensajes y Turnos de Soporte ({data.daysWindow} días)
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Chats 1:1 reales (excluye grupos) vs turnos agendados{data.supportHeatmap.coverageWeekStart ? ` (agenda ${data.supportHeatmap.coverageWeekStart})` : ''} y hora de toma del ticket.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                {typeof data.supportHeatmap.coveragePct === 'number' && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-bold">
                    Cobertura agenda: {data.supportHeatmap.coveragePct}%
                  </span>
                )}
                {Boolean(data.supportHeatmap.excludedGroupMessages) && (
                  <span className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-bold">
                    {data.supportHeatmap.excludedGroupMessages} msjs de grupos excluidos
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 font-bold">
                  Día pico: {data.supportHeatmap.peakDay}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-bold">
                  Hora pico: {data.supportHeatmap.peakHour}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-indigo-500" /> Mensajes Entrantes
                </span>
                <div className="text-xl font-black dark:text-white mt-1">
                  {data.supportHeatmap.totalIncomingMessages.toLocaleString()}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Tickets Resueltos
                </span>
                <div className="text-xl font-black dark:text-white mt-1">
                  {data.supportHeatmap.totalResolvedTickets.toLocaleString()}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-500" /> Hora Pico Demanda
                </span>
                <div className="text-xl font-black dark:text-white mt-1">{data.supportHeatmap.peakHour}</div>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-rose-500" /> Día Más Activo
                </span>
                <div className="text-xl font-black dark:text-white mt-1">{data.supportHeatmap.peakDay}</div>
              </div>
            </div>

            {/* 7x24 Heatmap Matrix */}
            <div className="overflow-x-auto">
              <div className="min-w-[720px] space-y-1">
                <div className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))_58px] gap-1 text-[10px] text-gray-400 font-bold text-center">
                  <div />
                  {Array.from({ length: 24 }, (_, hr) => (
                    <div key={hr}>{String(hr).padStart(2, '0')}</div>
                  ))}
                  <div>Total</div>
                </div>
                {data.supportHeatmap.heatmapMatrix.map((row) => (
                  <div key={row.day} className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))_58px] gap-1 items-center">
                    <div className="text-xs font-bold text-gray-600 dark:text-gray-300">{row.day}</div>
                    {row.hours.map((cnt, hr) => {
                      const cov = row.coverage ? row.coverage[hr] : undefined;
                      const tkt = row.tickets ? row.tickets[hr] : undefined;
                      const avgMin = row.avgDurationMin ? row.avgDurationMin[hr] : null;
                      const isUncoveredDemand = typeof cov === 'number' && cov === 0 && cnt > 0;
                      const tooltipParts = [`${row.day} ${String(hr).padStart(2, '0')}:00 → ${cnt} msjs 1:1`];
                      if (typeof tkt === 'number') tooltipParts.push(`${tkt} tickets`);
                      if (typeof cov === 'number') tooltipParts.push(cov > 0 ? `${cov} asesor(es) en turno` : 'SIN COBERTURA');
                      if (avgMin !== null && avgMin !== undefined) tooltipParts.push(`duración prom. ${avgMin} min`);
                      return (
                        <div
                          key={hr}
                          title={tooltipParts.join(' | ')}
                          className={`h-7 rounded flex items-center justify-center text-[10px] transition-transform hover:scale-105 cursor-default ${getHeatCellClass(
                            cnt,
                            data.supportHeatmap.maxCellValue
                          )} ${isUncoveredDemand ? 'ring-1 ring-dashed ring-rose-500/80' : ''}`}
                        >
                          {cnt > 0 ? cnt : ''}
                        </div>
                      );
                    })}
                    <div className="text-xs font-extrabold text-right text-gray-700 dark:text-gray-200 pr-1">
                      {row.total.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {data.supportHeatmap.uncoveredPeakSlots && data.supportHeatmap.uncoveredPeakSlots.length > 0 && (
              <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Franjas con mayor demanda SIN cobertura en agenda (borde punteado rojo)
                  </span>
                  <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {(data.supportHeatmap.totalUncoveredMessages || 0).toLocaleString()} msjs fuera de turno
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.supportHeatmap.uncoveredPeakSlots.map((slot) => (
                    <span
                      key={`${slot.day}-${slot.hour}`}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-gray-900 border border-rose-200 dark:border-rose-800 text-[11px] font-bold text-gray-700 dark:text-gray-200"
                    >
                      {slot.day} {slot.hour} · <span className="text-rose-600 dark:text-rose-400">{slot.messages} msjs</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Hourly Demand vs Tickets BarChart */}
            <div className="h-60 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.supportHeatmap.hourlyComparison}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="messages" name="Mensajes Entrantes" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="tickets" name="Tickets Resueltos" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* ==============================================================
              MINA 2: TASA DE AUTOMATIZACIÓN REAL DEL BOT Y AHORRO
          ============================================================== */}
          <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 space-y-5">
            <div className="border-b dark:border-gray-700 pb-3">
              <h4 className="text-sm font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-indigo-500" />
                2. Tasa de Automatización Real del Bot y Horas Ahorradas ({data.daysWindow} días)
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Porcentaje de códigos 2FA y pagos resueltos sin asesor (estimado 3.5 min/2FA y 5 min/pago a $7.000 COP/h).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800">
                <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-300 uppercase">2FA Automático</span>
                <div className="text-2xl font-black text-indigo-700 dark:text-indigo-200 mt-1">
                  {data.botAutomation.twoFa.autoRatePct}%
                </div>
                <p className="text-[11px] text-indigo-600/80 dark:text-indigo-300/80">
                  {data.botAutomation.twoFa.auto} auto / {data.botAutomation.twoFa.totalAttempts} intentos
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300 uppercase">Pagos Automáticos</span>
                <div className="text-2xl font-black text-emerald-700 dark:text-emerald-200 mt-1">
                  {data.botAutomation.payments.autoRatePct}%
                </div>
                <p className="text-[11px] text-emerald-600/80 dark:text-emerald-300/80">
                  {data.botAutomation.payments.auto} auto / {data.botAutomation.payments.total} pagos
                </p>
              </div>

              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-300 uppercase">Horas Ahorradas / Mes</span>
                <div className="text-2xl font-black text-amber-700 dark:text-amber-200 mt-1">
                  {data.botAutomation.savings.hoursSavedPerMonth} h
                </div>
                <p className="text-[11px] text-amber-600/80 dark:text-amber-300/80">
                  {data.botAutomation.savings.hoursSavedPeriod} h en últimos {data.daysWindow}d
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Ahorro Nómina / Mes</span>
                <div className="text-2xl font-black text-gray-800 dark:text-white mt-1">
                  {formatCOP(data.botAutomation.savings.estimatedCopSavedPerMonth)}
                </div>
                <p className="text-[11px] text-gray-400">
                  Auto recaudado: {formatCOP(data.botAutomation.payments.autoAmountCOP)}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-cyan-500" /> Soundbox IoT
                </span>
                <div className="text-2xl font-black text-gray-800 dark:text-white mt-1">
                  {data.botAutomation.soundbox.totalEvents} eventos
                </div>
                <p className="text-[11px] text-gray-400">
                  {data.botAutomation.soundbox.activeDevices} disp. · Bat {data.botAutomation.soundbox.avgBattery ?? '-'}% · CSQ {data.botAutomation.soundbox.avgSignal ?? '-'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Payments by source */}
              <div className="overflow-x-auto border dark:border-gray-700 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Fuente de Validación</th>
                      <th className="p-3">Tipo</th>
                      <th className="p-3 text-right">Pagos</th>
                      <th className="p-3 text-right">Monto Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-gray-700">
                    {data.botAutomation.payments.bySource.map((s) => (
                      <tr key={s.source}>
                        <td className="p-3 font-bold dark:text-gray-200">
                          {SOURCE_LABELS[s.source] || s.source}
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.isAuto
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                          }`}>
                            {s.isAuto ? 'Automático' : 'Asesor'}
                          </span>
                        </td>
                        <td className="p-3 text-right font-semibold dark:text-gray-200">{s.count}</td>
                        <td className="p-3 text-right font-bold dark:text-gray-200">{formatCOP(s.amountCOP)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 2FA by platform */}
              <div className="overflow-x-auto border dark:border-gray-700 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Plataforma (2FA)</th>
                      <th className="p-3 text-right">Auto</th>
                      <th className="p-3 text-right">Fallo/Manual</th>
                      <th className="p-3 text-right">% Auto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-gray-700">
                    {data.botAutomation.twoFa.byPlatform.map((p) => (
                      <tr key={p.platform}>
                        <td className="p-3 font-bold dark:text-gray-200">{p.platform}</td>
                        <td className="p-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">{p.auto}</td>
                        <td className="p-3 text-right text-amber-600 dark:text-amber-400 font-bold">{p.manualOrFailed}</td>
                        <td className="p-3 text-right font-black dark:text-white">{p.autoRatePct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ==============================================================
              MINA 3: ABANDONO REAL EN LA TIENDA WEB
          ============================================================== */}
          <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b dark:border-gray-700 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-amber-500" />
                  3. Abandono Real en la Tienda Web y Horarios de Conversión ({data.daysWindow} días)
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Compara intentos en pasarela (pending) contra pagos aprobados por plataforma y hora.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                Mejor hora web: {data.webFunnel.summary.bestConvHour}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Conversión Pago Web</span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  {data.webFunnel.summary.conversionRatePct}%
                </div>
                <p className="text-[11px] text-gray-400">
                  {data.webFunnel.summary.totalApproved} aprobadas / {data.webFunnel.summary.totalPending + data.webFunnel.summary.totalApproved} intentos
                </p>
              </div>

              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                <span className="text-[11px] font-bold text-rose-600 dark:text-rose-300 uppercase">Abandono Checkout</span>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-300 mt-1">
                  {data.webFunnel.summary.abandonmentRatePct}%
                </div>
                <p className="text-[11px] text-rose-500">
                  {data.webFunnel.summary.totalPending} carritos sin pagar
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Dinero Abandonado</span>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                  {formatCOP(data.webFunnel.summary.abandonedAmountCOP)}
                </div>
                <p className="text-[11px] text-gray-400">
                  Aprobado: {formatCOP(data.webFunnel.summary.approvedAmountCOP)}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Tráfico / Clics Válidos</span>
                <div className="text-2xl font-black dark:text-white mt-1">
                  {data.webFunnel.summary.totalVisits.toLocaleString()}
                </div>
                <p className="text-[11px] text-gray-400">
                  {data.webFunnel.summary.totalClicks.toLocaleString()} clics registrados
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 overflow-x-auto border dark:border-gray-700 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Plataforma / Combo</th>
                      <th className="p-3 text-right">Pending</th>
                      <th className="p-3 text-right">Aprobadas</th>
                      <th className="p-3 text-right">Conv. %</th>
                      <th className="p-3 text-right">Abandonado COP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-gray-700">
                    {data.webFunnel.byPlatform.map((p) => (
                      <tr key={p.platform}>
                        <td className="p-3 font-bold dark:text-gray-200">{p.platform}</td>
                        <td className="p-3 text-right text-amber-600 dark:text-amber-400 font-bold">{p.pending}</td>
                        <td className="p-3 text-right text-emerald-600 dark:text-emerald-400 font-bold">{p.approved}</td>
                        <td className="p-3 text-right font-black dark:text-white">{p.conversionPct}%</td>
                        <td className="p-3 text-right font-semibold text-rose-600 dark:text-rose-400">
                          {formatCOP(p.abandonedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border dark:border-gray-700 rounded-xl p-4 space-y-3">
                <h5 className="text-xs font-extrabold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                  <MousePointer className="w-3.5 h-3.5 text-indigo-500" /> Elementos Más Cliqueados
                </h5>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {data.webFunnel.topClickedElements.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">Sin selectores registrados en el período.</p>
                  ) : (
                    data.webFunnel.topClickedElements.map((el, i) => (
                      <div key={`${el.element}-${i}`} className="flex justify-between items-center text-xs bg-gray-50 dark:bg-gray-900/50 px-2.5 py-2 rounded-lg">
                        <span className="truncate max-w-[180px] text-gray-700 dark:text-gray-300 font-medium" title={el.element}>
                          {el.element}
                        </span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">{el.clicks}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.webFunnel.byHour}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="approved" name="Pagos Aprobados" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending" name="Iniciados / Abandonados" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* ==============================================================
              MINA 4: LTV Y RETENCIÓN REAL POR CLIENTE / PLATAFORMA
          ============================================================== */}
          <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 space-y-5">
            <div className="border-b dark:border-gray-700 pb-3">
              <h4 className="text-sm font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                4. LTV y Retención Real Histórica (Excel Histórico + Clientes Activos)
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Permanencia promedio por plataforma, tasa de deserción y ranking de clientes más rentables desde 2022.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-indigo-500" /> Clientes Históricos
                </span>
                <div className="text-2xl font-black dark:text-white mt-1">
                  {data.ltvRetention.summary.uniqueHistoricalClients.toLocaleString()}
                </div>
                <p className="text-[11px] text-gray-400">
                  {data.ltvRetention.summary.totalRecords.toLocaleString()} registros analizados
                </p>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">LTV Promedio Global</span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                  {formatCOP(data.ltvRetention.summary.avgGlobalLtv)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Duración Promedio</span>
                <div className="text-2xl font-black dark:text-white mt-1">
                  {data.ltvRetention.summary.avgGlobalMonths} meses
                </div>
              </div>
              <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[11px] font-bold text-gray-500 uppercase">Retención Activa Hoy</span>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                  {data.ltvRetention.summary.activeRetentionPct}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Retención por plataforma */}
              <div className="overflow-x-auto border dark:border-gray-700 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
                    <tr>
                      <th className="p-3">Plataforma</th>
                      <th className="p-3 text-right">Clientes</th>
                      <th className="p-3 text-right">Meses Prom.</th>
                      <th className="p-3 text-right">LTV Prom.</th>
                      <th className="p-3 text-right">Deserción</th>
                      <th className="p-3 text-right">Ingreso Hist.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-gray-700">
                    {data.ltvRetention.platformRetention.map((p) => (
                      <tr key={p.platform}>
                        <td className="p-3 font-bold dark:text-gray-200">{p.platform}</td>
                        <td className="p-3 text-right dark:text-gray-300">
                          {p.uniqueClients} <span className="text-[10px] text-emerald-500">({p.activeClientsNow} act.)</span>
                        </td>
                        <td className="p-3 text-right font-bold dark:text-gray-200">
                          {p.avgMonthsDuration}m <span className="text-[10px] text-gray-400">(máx {p.maxMonths})</span>
                        </td>
                        <td className="p-3 text-right font-bold text-indigo-600 dark:text-indigo-400">{formatCOP(p.avgLtv)}</td>
                        <td className="p-3 text-right font-bold text-rose-600 dark:text-rose-400">{p.churnRatePct}%</td>
                        <td className="p-3 text-right font-black dark:text-white">{formatCOP(p.totalRevenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Top VIP Clients */}
              <div className="overflow-x-auto border dark:border-gray-700 rounded-xl max-h-[420px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Cliente VIP</th>
                      <th className="p-3 text-right">Meses</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3 text-right">LTV Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-gray-700">
                    {data.ltvRetention.topVipClients.slice(0, 20).map((c, idx) => (
                      <tr key={c.phone}>
                        <td className="p-3 font-bold text-gray-400">{idx + 1}</td>
                        <td className="p-3">
                          <div className="font-bold dark:text-gray-200">{c.name}</div>
                          <div className="text-[10px] text-gray-400">{c.phone} · {c.platforms}</div>
                        </td>
                        <td className="p-3 text-right font-bold dark:text-gray-300">{c.totalMonthsPaid}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.isActiveNow
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                              : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                          }`}>
                            {c.isActiveNow ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="p-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                          {formatCOP(c.totalLtv)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ==============================================================
              MINA 5: CONVERSIÓN DE REACTIVACIÓN (WIN-BACK QUEUE)
          ============================================================== */}
          <section className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 space-y-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b dark:border-gray-700 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-gray-800 dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-emerald-500" />
                  5. Embudo de Reactivación de Ex-Clientes (Win-Back Queue)
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Seguimiento en tiempo real de envíos, lecturas, interesados y recompras desde las 8:00 a. m.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                Cola total: {data.winbackFunnel.summary.totalQueue.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[10px] font-bold text-gray-500 uppercase">Pendientes</span>
                <div className="text-xl font-black dark:text-white mt-1">{data.winbackFunnel.summary.pending}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[10px] font-bold text-gray-500 uppercase">Enviados</span>
                <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{data.winbackFunnel.summary.sent}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[10px] font-bold text-gray-500 uppercase">Vistos</span>
                <div className="text-xl font-black dark:text-white mt-1">
                  {data.winbackFunnel.summary.visto}
                  <span className="text-xs text-gray-400 ml-1">({data.winbackFunnel.summary.readRatePct}%)</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-600 dark:text-amber-300 uppercase">Interesados</span>
                <div className="text-xl font-black text-amber-700 dark:text-amber-200 mt-1">
                  {data.winbackFunnel.summary.interesado}
                  <span className="text-xs ml-1">({data.winbackFunnel.summary.interestRatePct}%)</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-300 uppercase">Compraron</span>
                <div className="text-xl font-black text-emerald-700 dark:text-emerald-200 mt-1">
                  {data.winbackFunnel.summary.compro}
                  <span className="text-xs ml-1">({data.winbackFunnel.summary.conversionPct}%)</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/50 border dark:border-gray-700">
                <span className="text-[10px] font-bold text-gray-500 uppercase flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-gray-400" /> Bajas / Activos
                </span>
                <div className="text-sm font-bold text-gray-600 dark:text-gray-300 mt-1">
                  {data.winbackFunnel.summary.noInteresado + data.winbackFunnel.summary.tratoMal + data.winbackFunnel.summary.bloqueado} neg. · {data.winbackFunnel.summary.skippedActive} act.
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border dark:border-gray-700 rounded-xl">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
                  <tr>
                    <th className="p-3">Última Plataforma</th>
                    <th className="p-3 text-right">En Cola</th>
                    <th className="p-3 text-right">Enviados</th>
                    <th className="p-3 text-right">Vistos/Resp.</th>
                    <th className="p-3 text-right">Interesados</th>
                    <th className="p-3 text-right">Compraron</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-gray-700">
                  {data.winbackFunnel.byPlatform.map((w) => (
                    <tr key={w.platform}>
                      <td className="p-3 font-bold dark:text-gray-200">{w.platform}</td>
                      <td className="p-3 text-right dark:text-gray-300">{w.total}</td>
                      <td className="p-3 text-right font-semibold text-indigo-600 dark:text-indigo-400">{w.sent}</td>
                      <td className="p-3 text-right dark:text-gray-300">{w.engaged}</td>
                      <td className="p-3 text-right font-bold text-amber-600 dark:text-amber-400">{w.interested}</td>
                      <td className="p-3 text-right font-black text-emerald-600 dark:text-emerald-400">{w.bought}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
};
