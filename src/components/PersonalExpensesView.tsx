import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Plus,
  Trash2,
  RefreshCcw,
  Mail,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  EyeOff,
  FileText,
  ScanSearch,
  Lock
} from 'lucide-react';
import { getAdminAuthHeaders } from '../utils/adminAuth';

interface PersonalExpense {
  id: number;
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  is_recurring: number | boolean;
  receipt_email_id?: string | null;
  receipt_account?: string | null;
  vendor?: string | null;
  has_electronic_invoice?: number | boolean;
  drive_folder?: string | null;
  currency?: string;
}

interface CollectorReceipt {
  id: number;
  email_id: string;
  gmail_account: string;
  scope: 'business' | 'personal' | 'review' | 'ignored';
  vendor: string | null;
  platform: string | null;
  subject: string | null;
  amount: number | null;
  currency: string;
  receipt_date: string;
  has_electronic_invoice: number | boolean;
  has_pdf_attachment: number | boolean;
  drive_folder: string | null;
  personal_expense_id: number | null;
  status: 'collected' | 'linked_personal' | 'ignored' | 'needs_review';
}

interface CollectorCount {
  scope: string;
  status: string;
  total: number;
  total_amount: number;
}

const getApiUrl = () =>
  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : window.location.origin;

const CATEGORIES = [
  'vivienda',
  'servicios',
  'alimentacion',
  'transporte',
  'salud',
  'educacion',
  'finanzas',
  'suscripciones',
  'general'
];

const formatCop = (val: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(val || 0);

const getCurrentMonth = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date()).slice(0, 7);

export const PersonalExpensesView: React.FC = () => {
  const [subTab, setSubTab] = useState<'expenses' | 'collector'>('expenses');
  const [month, setMonth] = useState<string>(getCurrentMonth());
  const [items, setItems] = useState<PersonalExpense[]>([]);
  const [totalMonth, setTotalMonth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form
  const [category, setCategory] = useState('general');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
  );
  const [isRecurring, setIsRecurring] = useState(false);
  const [saving, setSaving] = useState(false);

  // Collector
  const [collectorReceipts, setCollectorReceipts] = useState<CollectorReceipt[]>([]);
  const [collectorCounts, setCollectorCounts] = useState<CollectorCount[]>([]);
  const [personalAccounts, setPersonalAccounts] = useState<string[]>([]);
  const [availableTokenCount, setAvailableTokenCount] = useState(0);
  const [collectorLoading, setCollectorLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [daysBack, setDaysBack] = useState(21);
  const [scopeFilter, setScopeFilter] = useState<'all' | 'personal' | 'business' | 'review' | 'ignored'>('all');
  const [reclassifyingId, setReclassifyingId] = useState<number | null>(null);

  const loadExpenses = async (targetMonth = month) => {
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/personal-expenses?month=${encodeURIComponent(targetMonth)}`, {
        headers: getAdminAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.message || data.error || 'No se pudieron cargar tus gastos personales.' });
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotalMonth(Number(data.totalMonth || 0));
    } catch {
      setBanner({ type: 'err', text: 'Error de red cargando gastos personales.' });
    } finally {
      setLoading(false);
    }
  };

  const loadCollectorStatus = async () => {
    setCollectorLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/receipts/collector-status`, {
        headers: getAdminAuthHeaders()
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.message || data.error || 'No se pudo cargar el estado del collector.' });
        return;
      }
      setCollectorReceipts(Array.isArray(data.recent) ? data.recent : []);
      setCollectorCounts(Array.isArray(data.counts) ? data.counts : []);
      setPersonalAccounts(Array.isArray(data.personalAccounts) ? data.personalAccounts : []);
      setAvailableTokenCount(Number(data.availableTokenCount || 0));
    } catch {
      setBanner({ type: 'err', text: 'Error de red consultando el collector Gmail.' });
    } finally {
      setCollectorLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses(month);
  }, [month]);

  useEffect(() => {
    loadCollectorStatus();
  }, []);

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!description.trim() || !numAmount || numAmount <= 0) {
      setBanner({ type: 'err', text: 'Ingresa una descripción y un monto válido (> 0).' });
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/personal-expenses/save`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          category,
          description: description.trim(),
          amount: numAmount,
          expense_date: expenseDate,
          is_recurring: isRecurring ? 1 : 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.message || data.error || 'No se pudo guardar el gasto.' });
        return;
      }
      setDescription('');
      setAmount('');
      setIsRecurring(false);
      setBanner({ type: 'ok', text: 'Gasto personal registrado correctamente.' });
      await loadExpenses(month);
    } catch {
      setBanner({ type: 'err', text: 'Error guardando gasto personal.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm('¿Eliminar este gasto personal?')) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/personal-expenses/delete`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.message || data.error || 'No se pudo eliminar.' });
        return;
      }
      setBanner({ type: 'ok', text: `Gasto #${id} eliminado.` });
      await loadExpenses(month);
    } catch {
      setBanner({ type: 'err', text: 'Error eliminando gasto.' });
    }
  };

  const handleScanGmail = async (dryRun = false) => {
    setScanning(true);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/receipts/collect`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          daysBack,
          maxPerAccount: 15,
          dryRun
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.reason || data.error || 'Error ejecutando el escaneo.' });
        return;
      }
      const s = data.summary || {};
      setBanner({
        type: 'ok',
        text: `${dryRun ? '[Vista previa] ' : ''}Escaneadas ${s.accountsScanned || 0} cuentas · Negocio: ${s.businessFound || 0} · Personal: ${s.personalInserted || 0} · Por revisar: ${s.needsReview || 0} · Duplicados: ${s.duplicatesSkipped || 0}.`
      });
      await loadCollectorStatus();
      if (!dryRun) await loadExpenses(month);
    } catch {
      setBanner({ type: 'err', text: 'Error de red ejecutando el collector Gmail.' });
    } finally {
      setScanning(false);
    }
  };

  const handleReclassify = async (rec: CollectorReceipt, newScope: 'business' | 'personal' | 'ignored') => {
    setReclassifyingId(rec.id);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/receipts/reclassify`, {
        method: 'POST',
        headers: getAdminAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id: rec.id, scope: newScope })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({ type: 'err', text: data.error || 'No se pudo reclasificar.' });
        return;
      }
      setBanner({ type: 'ok', text: `Recibo #${rec.id} movido a ${newScope.toUpperCase()}.` });
      await loadCollectorStatus();
      if (newScope === 'personal') await loadExpenses(month);
    } catch {
      setBanner({ type: 'err', text: 'Error reclasificando recibo.' });
    } finally {
      setReclassifyingId(null);
    }
  };

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = item.category || 'general';
      map.set(key, (map.get(key) || 0) + Number(item.amount || 0));
    }
    return Array.from(map.entries())
      .map(([cat, total]) => ({ cat, total }))
      .sort((a, b) => b.total - a.total);
  }, [items]);

  const gmailLinkedCount = useMemo(() => items.filter((i) => Boolean(i.receipt_email_id)).length, [items]);
  const recurringCount = useMemo(() => items.filter((i) => Boolean(i.is_recurring)).length, [items]);

  const scopeCountSummary = useMemo(() => {
    const acc = { business: 0, personal: 0, review: 0, ignored: 0 };
    for (const c of collectorCounts) {
      if (c.scope in acc) acc[c.scope as keyof typeof acc] += Number(c.total || 0);
    }
    return acc;
  }, [collectorCounts]);

  const filteredReceipts = useMemo(() => {
    if (scopeFilter === 'all') return collectorReceipts;
    return collectorReceipts.filter((r) => r.scope === scopeFilter);
  }, [collectorReceipts, scopeFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-indigo-500/20 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 p-5 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight">Mis Gastos Personales</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <Lock className="w-3 h-3" /> SOLO ESTEBAN
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Aislado de la contabilidad de Sheerit · `personal_expenses` + collector de recibos Gmail
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSubTab('expenses')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                subTab === 'expenses'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              Gastos ({items.length})
            </button>
            <button
              onClick={() => setSubTab('collector')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                subTab === 'collector'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Collector Gmail ({collectorReceipts.length})
            </button>
          </div>
        </div>
      </div>

      {banner && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-xs font-medium ${
            banner.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{banner.text}</span>
        </div>
      )}

      {subTab === 'expenses' ? (
        <div className="space-y-5">
          {/* Filters + KPIs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Periodo:</label>
              <input
                type="month"
                value={month === 'all' ? getCurrentMonth() : month}
                onChange={(e) => setMonth(e.target.value)}
                disabled={month === 'all'}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono dark:text-white disabled:opacity-50"
              />
              <button
                onClick={() => setMonth(month === 'all' ? getCurrentMonth() : 'all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  month === 'all'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {month === 'all' ? 'Mostrando todos' : 'Ver historial completo'}
              </button>
            </div>
            <button
              onClick={() => loadExpenses(month)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCcw className="w-3.5 h-3.5" /> Actualizar
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total del periodo</div>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1">{formatCop(totalMonth)}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Registros</div>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1">{items.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Desde Gmail</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{gmailLinkedCount}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Recurrentes</div>
              <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{recurringCount}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Form */}
            <form
              onSubmit={handleSaveExpense}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4 space-y-3 h-fit"
            >
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-500" /> Agregar gasto manual
              </h3>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs dark:text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Descripción</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ej. Mercado, servicios, arriendo..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Monto (COP)</label>
                  <input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="400000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Gasto recurrente mensual
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold transition"
              >
                {saving ? 'Guardando...' : 'Guardar gasto personal'}
              </button>

              {categoryTotals.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Por categoría</div>
                  {categoryTotals.map(({ cat, total }) => {
                    const pct = totalMonth > 0 ? Math.round((total / totalMonth) * 100) : 0;
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold capitalize text-slate-700 dark:text-slate-200">{cat}</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">{formatCop(total)} ({pct}%)</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </form>

            {/* List */}
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Movimientos personales</h3>
                <span className="text-[11px] text-slate-500 font-mono">{items.length} filas</span>
              </div>
              {loading ? (
                <div className="p-8 text-center text-xs text-slate-500">Cargando gastos...</div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No hay gastos registrados para este periodo.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Fecha</th>
                        <th className="px-4 py-2.5 text-left">Categoría</th>
                        <th className="px-4 py-2.5 text-left">Descripción</th>
                        <th className="px-4 py-2.5 text-right">Monto</th>
                        <th className="px-4 py-2.5 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                      {items.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                          <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {String(item.expense_date || '').slice(0, 10)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 capitalize">
                              {item.category}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-800 dark:text-slate-100">
                            <div className="font-semibold">{item.description}</div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                              {Boolean(item.is_recurring) && <span className="text-indigo-500 font-bold">Recurrente</span>}
                              {item.receipt_account && <span className="text-emerald-600 dark:text-emerald-400">Gmail: {item.receipt_account}</span>}
                              {Boolean(item.has_electronic_invoice) && (
                                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                                  <FileText className="w-3 h-3" /> Factura Electrónica
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCop(Number(item.amount || 0))}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => handleDeleteExpense(item.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Collector controls */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <ScanSearch className="w-4 h-4 text-emerald-500" /> Collector automático Gmail
              </div>
              <div className="text-[11px] text-slate-500">
                {availableTokenCount} cuentas Gmail conectadas (solo lectura) · Personales: {personalAccounts.join(', ') || 'por defecto'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={daysBack}
                onChange={(e) => setDaysBack(Number(e.target.value))}
                className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs dark:text-white"
              >
                <option value={7}>Últimos 7 días</option>
                <option value={21}>Últimos 21 días</option>
                <option value={30}>Últimos 30 días</option>
              </select>
              <button
                onClick={() => handleScanGmail(false)}
                disabled={scanning}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold"
              >
                <ScanSearch className={`w-3.5 h-3.5 ${scanning ? 'animate-pulse' : ''}`} />
                {scanning ? 'Escaneando...' : 'Escanear Gmail ahora'}
              </button>
              <button
                onClick={loadCollectorStatus}
                disabled={collectorLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <RefreshCcw className="w-3.5 h-3.5" /> Recargar
              </button>
            </div>
          </div>

          {/* Scope KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Negocio (Sheerit)</div>
              <div className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1">{scopeCountSummary.business}</div>
            </div>
            <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-4">
              <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">Personal</div>
              <div className="text-xl font-black text-indigo-700 dark:text-indigo-300 mt-1">{scopeCountSummary.personal}</div>
            </div>
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Por revisar</div>
              <div className="text-xl font-black text-amber-700 dark:text-amber-300 mt-1">{scopeCountSummary.review}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-4">
              <div className="text-[11px] font-semibold text-slate-500">Ignorados</div>
              <div className="text-xl font-black text-slate-600 dark:text-slate-300 mt-1">{scopeCountSummary.ignored}</div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'business', 'personal', 'review', 'ignored'] as const).map((sc) => (
              <button
                key={sc}
                onClick={() => setScopeFilter(sc)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                  scopeFilter === sc
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {sc === 'all' ? 'Todos' : sc === 'business' ? 'Negocio' : sc === 'personal' ? 'Personal' : sc === 'review' ? 'Por revisar' : 'Ignorados'}
              </button>
            ))}
          </div>

          {/* Collector table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 overflow-hidden">
            {collectorLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Cargando recibos detectados...</div>
            ) : filteredReceipts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Aún no hay recibos en este filtro. Pulsa <b>Escanear Gmail ahora</b> para ejecutar la recolección.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 text-[10px] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Fecha</th>
                      <th className="px-4 py-2.5 text-left">Scope</th>
                      <th className="px-4 py-2.5 text-left">Proveedor / Asunto</th>
                      <th className="px-4 py-2.5 text-left">Cuenta Gmail</th>
                      <th className="px-4 py-2.5 text-right">Monto</th>
                      <th className="px-4 py-2.5 text-center">Reclasificar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {filteredReceipts.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                        <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {String(r.receipt_date || '').slice(0, 10)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.scope === 'business'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : r.scope === 'personal'
                                ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                : r.scope === 'review'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-slate-500/15 text-slate-500'
                            }`}
                          >
                            {r.scope}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800 dark:text-slate-100">{r.vendor || r.platform || 'Proveedor'}</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-xs">{r.subject}</div>
                        </td>
                        <td className="px-4 py-3 text-[11px] font-mono text-slate-500">{r.gmail_account}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold whitespace-nowrap text-slate-900 dark:text-white">
                          {r.amount ? (r.currency === 'USD' ? `USD ${r.amount}` : formatCop(Number(r.amount))) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              disabled={reclassifyingId === r.id || r.scope === 'business'}
                              onClick={() => handleReclassify(r, 'business')}
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-30"
                              title="Marcar como Negocio (Sheerit)"
                            >
                              <Building2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={reclassifyingId === r.id || r.scope === 'personal'}
                              onClick={() => handleReclassify(r, 'personal')}
                              className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-500/10 disabled:opacity-30"
                              title="Mover a Personal"
                            >
                              <User className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={reclassifyingId === r.id || r.scope === 'ignored'}
                              onClick={() => handleReclassify(r, 'ignored')}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-500/10 disabled:opacity-30"
                              title="Ignorar"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
