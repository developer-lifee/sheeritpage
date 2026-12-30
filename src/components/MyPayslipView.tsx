import React, { useEffect, useState } from 'react';
import { DollarSign, Clock, Gift, TrendingDown, History, RefreshCw, AlertCircle } from 'lucide-react';

interface BonusItem {
  id: number;
  bonus_month: string;
  amount: number | string;
  reason: string;
  created_at: string;
}

interface PayrollHistoryItem {
  id: number;
  payroll_month: string;
  period_label?: string | null;
  total_hours: number | string;
  hourly_rate: number | string;
  total_bonuses: number | string;
  total_payment: number | string;
  status: string;
  updated_at?: string;
}

interface MyPayrollData {
  agent: { id: number; fullname: string; email: string; role: string };
  month: string;
  start_date: string;
  end_date: string;
  hourly_rate: number;
  total_hours: number;
  base_pay: number;
  bonuses: BonusItem[];
  total_bonuses: number;
  total_payment: number;
  history: PayrollHistoryItem[];
}

const getApiUrl = () =>
  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : window.location.origin;

const formatCOP = (val: number | string) =>
  `$${Math.round(Number(val) || 0).toLocaleString('es-CO')}`;

export const MyPayslipView: React.FC = () => {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [month, setMonth] = useState(defaultMonth);
  const [data, setData] = useState<MyPayrollData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPayslip = async (targetMonth: string) => {
    setLoading(true);
    setError(null);
    try {
      const token = typeof window !== 'undefined' ? (localStorage.getItem('ticket_agent_token') || '') : '';
      const res = await fetch(`${getApiUrl()}/api/agent/my-payroll?month=${encodeURIComponent(targetMonth)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'No se pudo cargar tu desprendible.');
      }
      setData(json);
    } catch (e: any) {
      setError(e.message || 'Error consultando tu desprendible.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPayslip(month);
  }, [month]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center dark:text-white">
            <DollarSign className="mr-2 text-brand-primary" /> Mi Desprendible de Pago
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Vista personal de solo lectura: horas registradas, bonos, ajustes e historial de pagos cerrados.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-900 text-xs font-bold text-gray-800 dark:text-gray-200"
          />
          <button
            type="button"
            onClick={() => loadPayslip(month)}
            disabled={loading}
            className="p-2 rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="py-12 text-center text-sm text-gray-400">Cargando tu desprendible...</div>
      ) : data && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700">
              <div className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-brand-primary" /> Horas netas ({data.month})
              </div>
              <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">
                {Number(data.total_hours).toFixed(2)} hrs
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                Tarifa: {formatCOP(data.hourly_rate)}/h · Base {formatCOP(data.base_pay)}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700">
              <div className="text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5 text-emerald-500" /> Bonos y ajustes
              </div>
              <div className={`text-2xl font-extrabold mt-1 ${data.total_bonuses >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {data.total_bonuses >= 0 ? '+' : ''}{formatCOP(data.total_bonuses)}
              </div>
              <div className="text-[11px] text-gray-500 dark:text-gray-400">
                {data.bonuses.length} movimiento(s) en el mes
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
              <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                Total neto estimado
              </div>
              <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
                {formatCOP(data.total_payment)}
              </div>
              <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">
                {data.start_date} al {data.end_date}
              </div>
            </div>
          </div>

          {/* Desprendible detallado */}
          <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900/50">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 text-[11px] font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <th className="py-3 px-4">Concepto</th>
                  <th className="py-3 px-3 text-center">Horas</th>
                  <th className="py-3 px-3 text-right">Tarifa</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                <tr>
                  <td className="py-3 px-4 font-bold text-gray-900 dark:text-white">
                    Horas Asesor ({data.agent.role})
                  </td>
                  <td className="py-3 px-3 text-center text-gray-700 dark:text-gray-300 font-semibold">
                    {Number(data.total_hours).toFixed(2)} hrs
                  </td>
                  <td className="py-3 px-3 text-right text-gray-600 dark:text-gray-400">
                    {formatCOP(data.hourly_rate)}
                  </td>
                  <td className="py-3 px-4 text-right font-extrabold text-gray-900 dark:text-white">
                    {formatCOP(data.base_pay)}
                  </td>
                </tr>

                {data.bonuses.map((b) => {
                  const amt = Number(b.amount) || 0;
                  const isPos = amt >= 0;
                  return (
                    <tr
                      key={b.id}
                      className={isPos ? 'bg-emerald-50/40 dark:bg-emerald-950/20' : 'bg-rose-50/40 dark:bg-rose-950/20'}
                    >
                      <td colSpan={3} className="py-3 px-4">
                        <div className={`font-bold flex items-start gap-1.5 ${isPos ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                          {isPos ? <Gift className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <TrendingDown className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
                          <span className="whitespace-pre-wrap leading-relaxed">{b.reason}</span>
                        </div>
                      </td>
                      <td className={`py-3 px-4 text-right font-extrabold align-top whitespace-nowrap ${isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isPos ? '+' : ''}{formatCOP(amt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
                  <td colSpan={3} className="py-3.5 px-4 text-right text-xs font-extrabold uppercase text-gray-700 dark:text-gray-300">
                    Total neto a pagar:
                  </td>
                  <td className="py-3.5 px-4 text-right text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatCOP(data.total_payment)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Historial de desprendibles cerrados */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-brand-primary" /> Historial de Desprendibles Pagados
            </h3>
            {data.history.length === 0 ? (
              <div className="p-6 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-xs text-gray-400 text-center">
                Aún no tienes cierres de nómina registrados en el historial.
              </div>
            ) : (
              <div className="space-y-2">
                {data.history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-gray-900 dark:text-white">
                        {h.period_label || `Período ${h.payroll_month}`}
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400">
                        {Number(h.total_hours).toFixed(2)} hrs · {formatCOP(h.hourly_rate)}/h · Bonos/Ajustes: {formatCOP(h.total_bonuses)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-emerald-600 dark:text-emerald-400 text-sm">
                        {formatCOP(h.total_payment)}
                      </div>
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        {h.status === 'paid' ? 'Pagado' : h.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
