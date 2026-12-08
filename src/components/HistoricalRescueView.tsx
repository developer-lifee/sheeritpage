import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  AlertTriangle,
  RefreshCcw,
  Users,
  Save,
  Copy,
  Calendar,
  DollarSign,
  FileText,
  Sparkles,
  Database,
  Send,
  Play,
  Pause,
  Clock,
  MessageSquare,
  ShieldCheck
} from 'lucide-react';

interface SampleRow {
  excelRow: number;
  streaming: string;
  rawStreaming: string;
  fullname: string;
  phone: string;
  rawPhone: string;
  correo: string;
  vencimiento: string;
  metodoPago: string;
  sheetIncome: number | null;
}

interface HistoricoBlock {
  blockIndex: number;
  columnRange: string;
  detectedMonth: string;
  totalRows: number;
  uniquePhones: number;
  newPhonesCount: number;
  rowsWithoutPhone: number;
  hasSheetIncomeCol: boolean;
  hasSheetExpenseCol: boolean;
  sumSheetIncome: number;
  sumSheetExpense: number;
  estimatedIncome: number;
  estimatedExpense: number;
  platformCounts: Record<string, number>;
  suggestedPrices: Record<string, number>;
  notes: string;
  committedAt: string | null;
  status: 'ready' | 'needs_review' | 'committed';
  sampleRows: SampleRow[];
}

interface RescueSummary {
  totalBlocks: number;
  totalHistoricalRows: number;
  totalUniquePhones: number;
  newPhonesToRescue: number;
  committedCount: number;
}

interface WinbackTemplateVariant {
  id: string;
  label: string;
  enabled: boolean;
  template: string;
}

interface WinbackVariantStat {
  id: string;
  label: string;
  enabled: boolean;
  sent: number;
  seen: number;
  replied: number;
  interested: number;
  bought: number;
  optedOut: number;
  seenRate: number;
  replyRate: number;
  interestRate: number;
  buyRate: number;
  isWinner: boolean;
}

interface WinbackConfig {
  is_active: boolean;
  interval_minutes: number;
  jitter_minutes: number;
  window_start_hour: number;
  window_end_hour: number;
  daily_cap: number;
  message_template: string;
  ab_testing_enabled?: boolean;
  template_variants?: WinbackTemplateVariant[];
  next_run_at: string | null;
  last_sent_at: string | null;
}

type WinbackOutcome =
  | 'sin_respuesta'
  | 'visto'
  | 'interesado'
  | 'compro'
  | 'no_interesado'
  | 'trato_mal'
  | 'bloqueado';

interface WinbackQueueItem {
  id: number;
  phone: string;
  fullname: string | null;
  last_platform: string | null;
  last_seen_month: string | null;
  status: 'pending' | 'sent' | 'skipped_active' | 'skipped_invalid_wa' | 'failed' | 'opted_out';
  outcome?: WinbackOutcome;
  reply_text?: string | null;
  replied_at?: string | null;
  read_at?: string | null;
  outcome_notes?: string | null;
  outcome_updated_by?: string | null;
  template_variant?: string | null;
  sent_message: string | null;
  error_message: string | null;
  processed_at: string | null;
  created_at: string;
}

interface WinbackStatusData {
  config: WinbackConfig;
  counts: {
    pending: number;
    sent: number;
    skipped_active: number;
    skipped_invalid_wa: number;
    failed: number;
    opted_out: number;
  };
  outcomeCounts?: Record<WinbackOutcome, number>;
  variantStats?: WinbackVariantStat[];
  sentToday: number;
  effectiveDailyRate: number;
  estimatedDaysRemaining: number;
  recent: WinbackQueueItem[];
}

export function HistoricalRescueView() {
  const [rescueSubTab, setRescueSubTab] = useState<'blocks' | 'winback'>('blocks');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [rescuingPhones, setRescuingPhones] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [summary, setSummary] = useState<RescueSummary | null>(null);
  const [blocks, setBlocks] = useState<HistoricoBlock[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'needs_review' | 'no_phones' | 'committed'>('all');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  // Editable state for selected block
  const [editMonth, setEditMonth] = useState('');
  const [editExpense, setEditExpense] = useState<string>('');
  const [editNotes, setEditNotes] = useState('');
  const [editPrices, setEditPrices] = useState<Record<string, number>>({});
  const [includeNoPhone, setIncludeNoPhone] = useState(true);
  const [cascadedPrices, setCascadedPrices] = useState<Record<string, number> | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Winback Campaign State
  const [winbackData, setWinbackData] = useState<WinbackStatusData | null>(null);
  const [loadingWinback, setLoadingWinback] = useState(false);
  const [populatingWinback, setPopulatingWinback] = useState(false);
  const [savingWinback, setSavingWinback] = useState(false);
  const [testingWinback, setTestingWinback] = useState(false);
  const [wbInterval, setWbInterval] = useState(20);
  const [wbJitter, setWbJitter] = useState(4);
  const [wbStartHour, setWbStartHour] = useState(9);
  const [wbEndHour, setWbEndHour] = useState(20);
  const [wbDailyCap, setWbDailyCap] = useState(35);
  const [wbTemplate, setWbTemplate] = useState('');
  const [wbAbEnabled, setWbAbEnabled] = useState(true);
  const [wbVariants, setWbVariants] = useState<WinbackTemplateVariant[]>([]);
  const [wbTestPhone, setWbTestPhone] = useState('');
  const [winbackResults, setWinbackResults] = useState<WinbackQueueItem[]>([]);
  const [loadingWbResults, setLoadingWbResults] = useState(false);
  const [wbOutcomeFilter, setWbOutcomeFilter] = useState<'all' | WinbackOutcome>('all');
  const [wbStatusFilter, setWbStatusFilter] = useState<'sent_or_opted' | 'all' | 'pending'>('sent_or_opted');
  const [wbSearch, setWbSearch] = useState('');
  const [updatingOutcomeId, setUpdatingOutcomeId] = useState<number | null>(null);

  const getApiUrl = () =>
    typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? 'http://localhost:3000'
      : window.location.origin;

  const fetchBlocks = async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/historical-rescue/blocks${forceRefresh ? '?refresh=1' : ''}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'No se pudo cargar el escaneo de historico');
      }
      setSummary(json.summary || null);
      const list: HistoricoBlock[] = Array.isArray(json.blocks) ? json.blocks : [];
      setBlocks(list);
      if (list.length > 0) {
        const current = selectedIdx ? list.find(b => b.blockIndex === selectedIdx) : null;
        selectBlock(current || list[0], cascadedPrices);
      }
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error consultando historico' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const selectBlock = (b: HistoricoBlock, pricesOverride?: Record<string, number> | null) => {
    setSelectedIdx(b.blockIndex);
    setEditMonth(b.detectedMonth || '');
    setEditExpense(b.estimatedExpense ? String(Math.round(b.estimatedExpense)) : (b.sumSheetExpense ? String(Math.round(b.sumSheetExpense)) : ''));
    setEditNotes(b.notes || '');
    const mergedPrices: Record<string, number> = { ...b.suggestedPrices };
    if (pricesOverride && b.status !== 'committed') {
      Object.keys(mergedPrices).forEach(plat => {
        if (pricesOverride[plat] !== undefined) {
          mergedPrices[plat] = pricesOverride[plat];
        }
      });
    }
    setEditPrices(mergedPrices);
  };

  const fetchWinbackStatus = async (syncFields = true) => {
    setLoadingWinback(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/winback/status`);
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'No se pudo cargar campaña');
      setWinbackData(json);
      if (syncFields && json.config) {
        setWbInterval(json.config.interval_minutes);
        setWbJitter(json.config.jitter_minutes);
        setWbStartHour(json.config.window_start_hour);
        setWbEndHour(json.config.window_end_hour);
        setWbDailyCap(json.config.daily_cap);
        setWbTemplate(json.config.message_template);
        setWbAbEnabled(json.config.ab_testing_enabled !== false);
        if (Array.isArray(json.config.template_variants)) {
          setWbVariants(json.config.template_variants);
        }
      }
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error consultando campaña de reactivación' });
    } finally {
      setLoadingWinback(false);
    }
  };

  const fetchWinbackResults = async (
    outcome = wbOutcomeFilter,
    status = wbStatusFilter,
    search = wbSearch
  ) => {
    setLoadingWbResults(true);
    try {
      const params = new URLSearchParams({ outcome, status, search, limit: '200' });
      const res = await fetch(`${getApiUrl()}/api/admin/winback/results?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.results)) {
        setWinbackResults(json.results);
      }
    } catch (e) {
      console.error('Error fetching winback results:', e);
    } finally {
      setLoadingWbResults(false);
    }
  };

  useEffect(() => {
    fetchBlocks(false);
    fetchWinbackStatus(true);
  }, []);

  useEffect(() => {
    if (rescueSubTab !== 'winback') return;
    fetchWinbackResults(wbOutcomeFilter, wbStatusFilter, wbSearch);
    const id = setInterval(() => {
      fetchWinbackStatus(false);
      fetchWinbackResults(wbOutcomeFilter, wbStatusFilter, wbSearch);
    }, 20000);
    return () => clearInterval(id);
  }, [rescueSubTab, wbOutcomeFilter, wbStatusFilter]);

  const handleUpdateWinbackOutcome = async (id: number, outcome: WinbackOutcome, outcomeNotes?: string) => {
    setUpdatingOutcomeId(id);
    try {
      const agentName = localStorage.getItem('ticket_agent_name') || 'Admin';
      const res = await fetch(`${getApiUrl()}/api/admin/winback/outcome`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, outcome, outcome_notes: outcomeNotes, agentName })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Error guardando resultado');
      setWinbackResults(prev =>
        prev.map(row => (row.id === id ? { ...row, outcome, outcome_notes: outcomeNotes ?? row.outcome_notes, outcome_updated_by: agentName } : row))
      );
      fetchWinbackStatus(false);
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error actualizando resultado' });
    } finally {
      setUpdatingOutcomeId(null);
    }
  };

  const handlePopulateWinback = async () => {
    setPopulatingWinback(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/winback/populate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Error poblando cola');
      setFeedback({
        type: 'ok',
        text: `✅ Cola actualizada: ${json.newlyQueued} ex-clientes agregados (${json.activeExcluded} clientes activos excluidos, ${json.rescuedCustomers} nuevos en BD). Pendientes totales: ${json.totalPending}.`
      });
      await fetchWinbackStatus(false);
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error poblando cola de ex-clientes' });
    } finally {
      setPopulatingWinback(false);
    }
  };

  const handleToggleWinback = async (nextActive: boolean) => {
    setSavingWinback(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/winback/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          is_active: nextActive,
          interval_minutes: wbInterval,
          jitter_minutes: wbJitter,
          window_start_hour: wbStartHour,
          window_end_hour: wbEndHour,
          daily_cap: wbDailyCap,
          message_template: wbTemplate,
          ab_testing_enabled: wbAbEnabled,
          template_variants: wbVariants
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Error actualizando campaña');
      setWinbackData(json);
      setFeedback({
        type: 'ok',
        text: nextActive
          ? '▶️ Campaña de reactivación paulatina INICIADA. Se enviará 1 ex-cliente cada ~' + wbInterval + ' min en horario permitido.'
          : '⏸️ Campaña de reactivación PAUSADA.'
      });
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error cambiando estado de campaña' });
    } finally {
      setSavingWinback(false);
    }
  };

  const handleSaveWinbackConfig = async () => {
    setSavingWinback(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/winback/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interval_minutes: wbInterval,
          jitter_minutes: wbJitter,
          window_start_hour: wbStartHour,
          window_end_hour: wbEndHour,
          daily_cap: wbDailyCap,
          message_template: wbTemplate,
          ab_testing_enabled: wbAbEnabled,
          template_variants: wbVariants
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Error guardando configuración');
      setWinbackData(json);
      setFeedback({ type: 'ok', text: '💾 Configuración de campaña paulatina guardada.' });
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error guardando configuración' });
    } finally {
      setSavingWinback(false);
    }
  };

  const handleSendWinbackTest = async (overrideTemplate?: string) => {
    if (!wbTestPhone.trim()) {
      setFeedback({ type: 'err', text: 'Ingresa un número de WhatsApp para enviar el mensaje de prueba.' });
      return;
    }
    setTestingWinback(true);
    setFeedback(null);
    try {
      const tplToSend = overrideTemplate && overrideTemplate.trim() ? overrideTemplate : wbTemplate;
      const res = await fetch(`${getApiUrl()}/api/admin/winback/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: wbTestPhone.trim(), message_template: tplToSend })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'No se pudo enviar la prueba');
      setFeedback({ type: 'ok', text: `📩 Mensaje de prueba enviado a ${json.sentTo}.` });
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error enviando mensaje de prueba' });
    } finally {
      setTestingWinback(false);
    }
  };

  const filteredBlocks = useMemo(() => {
    return blocks.filter(b => {
      if (filterMode === 'needs_review') return b.status === 'needs_review';
      if (filterMode === 'no_phones') return b.uniquePhones === 0;
      if (filterMode === 'committed') return b.status === 'committed';
      return true;
    });
  }, [blocks, filterMode]);

  const selectedBlock = useMemo(
    () => blocks.find(b => b.blockIndex === selectedIdx) || null,
    [blocks, selectedIdx]
  );

  const liveIncome = useMemo(() => {
    if (!selectedBlock) return 0;
    return Object.entries(selectedBlock.platformCounts).reduce((acc, [plat, count]) => {
      const p = Number(editPrices[plat] ?? selectedBlock.suggestedPrices[plat] ?? 0);
      return acc + p * count;
    }, 0);
  }, [selectedBlock, editPrices]);

  const liveExpenseNum = useMemo(() => {
    const n = Number(String(editExpense || '').replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [editExpense]);

  const liveProfit = liveIncome - liveExpenseNum;

  const handleRescueAllPhones = async () => {
    setRescuingPhones(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/historical-rescue/rescue-customers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Error rescatando teléfonos');
      setFeedback({
        type: 'ok',
        text: `✅ Rescate masivo completado: ${json.newlyInsertedCustomers} clientes históricos nuevos guardados en MariaDB (sobre ${json.totalUniquePhonesFound} números únicos detectados).`
      });
      await fetchBlocks(false);
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error rescatando teléfonos' });
    } finally {
      setRescuingPhones(false);
    }
  };

  const handleCommitBlock = async () => {
    if (!selectedBlock) return;
    if (!/^\d{4}-\d{2}$/.test(editMonth.trim())) {
      setFeedback({ type: 'err', text: 'Indica el mes exacto en formato YYYY-MM (ej. 2023-08) antes de consolidar.' });
      return;
    }
    setCommitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/historical-rescue/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockIndex: selectedBlock.blockIndex,
          periodMonth: editMonth.trim(),
          platformPrices: editPrices,
          estimatedExpense: liveExpenseNum,
          notes: editNotes,
          includeRowsWithoutPhone: includeNoPhone
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'No se pudo consolidar el bloque');
      setFeedback({
        type: 'ok',
        text: `✅ Bloque #${selectedBlock.blockIndex} (${json.periodMonth}) consolidado en MariaDB: ${json.insertedHistoryRows} registros guardados, ${json.rescuedCustomers} clientes nuevos rescatados, ingreso $${Number(json.estimatedIncome).toLocaleString('es-CO')}.`
      });
      await fetchBlocks(false);
    } catch (e: any) {
      setFeedback({ type: 'err', text: e?.message || 'Error consolidando bloque' });
    } finally {
      setCommitting(false);
    }
  };

  const handleCopyPricesCascade = () => {
    setCascadedPrices({ ...editPrices });
    setFeedback({
      type: 'ok',
      text: '📋 Precios copiados como plantilla. Al seleccionar otros bloques sin consolidar, se precargarán automáticamente estos precios.'
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 space-y-3">
        <RefreshCcw className="w-8 h-8 text-indigo-500 animate-spin" />
        <p className="text-sm text-gray-500 dark:text-gray-400">Analizando los 45 bloques de la pestaña historico...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold dark:text-white flex items-center gap-2">
            <Archive className="w-5 h-5 text-indigo-500" />
            Rescate Histórico Visual (Excel `historico` → MariaDB)
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Inspecciona cada bloque horizontal (2022–2026), corrige el mes o los precios históricos por plataforma, rescata todos los números a `customers` y congela la foto contable mensual.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={rescuingPhones}
            onClick={handleRescueAllPhones}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Users className="w-4 h-4" />
            {rescuingPhones ? 'Rescatando teléfonos...' : 'Rescatar todos los teléfonos a Clientes'}
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => fetchBlocks(true)}
            className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold dark:text-gray-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCcw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Releer desde OneDrive
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="text-[11px] underline opacity-75 hover:opacity-100">Cerrar</button>
        </div>
      )}

      {/* Sub-tabs selector */}
      <div className="flex flex-wrap items-center gap-2 border-b dark:border-gray-700 pb-3">
        <button
          type="button"
          onClick={() => setRescueSubTab('blocks')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
            rescueSubTab === 'blocks'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          <Archive className="w-3.5 h-3.5" />
          Rescate Contable (45 Bloques)
        </button>
        <button
          type="button"
          onClick={() => { setRescueSubTab('winback'); fetchWinbackStatus(false); }}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
            rescueSubTab === 'winback'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Reactivación Paulatina (WhatsApp)
          {winbackData && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${
              winbackData.config.is_active
                ? 'bg-white/20 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
            }`}>
              {winbackData.config.is_active ? 'ACTIVA' : `${winbackData.counts.pending} pend.`}
            </span>
          )}
        </button>
      </div>

      {rescueSubTab === 'blocks' && (
        <>
          {/* KPIs */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
            <span className="text-[11px] font-bold uppercase text-gray-400">Bloques Detectados</span>
            <div className="text-2xl font-black dark:text-white mt-1">{summary.totalBlocks}</div>
            <div className="text-xs text-gray-500 mt-0.5">{summary.totalHistoricalRows.toLocaleString('es-CO')} filas totales</div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
            <span className="text-[11px] font-bold uppercase text-gray-400">Teléfonos Únicos</span>
            <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{summary.totalUniquePhones.toLocaleString('es-CO')}</div>
            <div className="text-xs text-gray-500 mt-0.5">En toda la hoja histórica</div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-amber-300 dark:border-amber-800/60">
            <span className="text-[11px] font-bold uppercase text-amber-600 dark:text-amber-400">Por Rescatar a Clientes</span>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{summary.newPhonesToRescue.toLocaleString('es-CO')}</div>
            <div className="text-xs text-gray-500 mt-0.5">Aún no están en tabla `customers`</div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-emerald-300 dark:border-emerald-800/60">
            <span className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Meses Consolidados</span>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {summary.committedCount} / {summary.totalBlocks}
            </div>
            <div className="text-xs text-gray-500 mt-0.5">Con foto contable en MariaDB</div>
          </div>
        </div>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Block list */}
        <div className="lg:col-span-5 bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 flex flex-col overflow-hidden">
          <div className="p-3 border-b dark:border-gray-700 flex flex-wrap gap-1.5 bg-gray-50 dark:bg-gray-900/40">
            {[
              { id: 'all', label: `Todos (${blocks.length})` },
              { id: 'needs_review', label: `Por revisar (${blocks.filter(b => b.status === 'needs_review').length})` },
              { id: 'no_phones', label: `Sin tel. (${blocks.filter(b => b.uniquePhones === 0).length})` },
              { id: 'committed', label: `Listos (${blocks.filter(b => b.status === 'committed').length})` }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setFilterMode(f.id as any)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  filterMode === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border dark:border-gray-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="divide-y dark:divide-gray-700 max-h-[680px] overflow-y-auto">
            {filteredBlocks.map(b => {
              const isSelected = b.blockIndex === selectedIdx;
              return (
                <button
                  key={b.blockIndex}
                  onClick={() => selectBlock(b, cascadedPrices)}
                  className={`w-full text-left p-3.5 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 border-l-4 border-l-indigo-500'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-750/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-gray-900 dark:text-white">Bloque #{b.blockIndex}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300">
                        {b.columnRange}
                      </span>
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {b.detectedMonth || '⚠️ Sin mes'}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>{b.totalRows} filas</span>
                      <span>{b.uniquePhones} tel.</span>
                      {b.newPhonesCount > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">+{b.newPhonesCount} nuevos</span>
                      )}
                      <span>Ing: ${b.estimatedIncome.toLocaleString('es-CO')}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 flex items-center gap-1 ${
                      b.status === 'committed'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : b.status === 'needs_review'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {b.status === 'committed' ? (
                      <><CheckCircle2 className="w-3 h-3" /> Guardado</>
                    ) : b.status === 'needs_review' ? (
                      <><AlertTriangle className="w-3 h-3" /> Revisar</>
                    ) : (
                      'Listo'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Visual Inspector & Commit Editor */}
        <div className="lg:col-span-7 space-y-5">
          {selectedBlock ? (
            <>
              {/* Metadata & Snapshot Form */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b dark:border-gray-700">
                  <div>
                    <h3 className="text-base font-bold dark:text-white flex items-center gap-2">
                      <Database className="w-4 h-4 text-indigo-500" />
                      Bloque #{selectedBlock.blockIndex} ({selectedBlock.columnRange})
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {selectedBlock.totalRows} filas detectadas • {selectedBlock.uniquePhones} teléfonos únicos • {selectedBlock.rowsWithoutPhone} filas sin teléfono
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCommitBlock}
                    disabled={committing}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {committing ? 'Consolidando...' : 'Consolidar bloque en MariaDB'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                      <Calendar className="w-3 h-3 inline mr-1" /> Mes del corte (YYYY-MM)
                    </label>
                    <input
                      type="text"
                      value={editMonth}
                      onChange={e => setEditMonth(e.target.value)}
                      placeholder="Ej. 2023-08"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                      <DollarSign className="w-3 h-3 inline mr-1" /> Egreso / Costo mes (COP)
                    </label>
                    <input
                      type="number"
                      value={editExpense}
                      onChange={e => setEditExpense(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                  <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-2.5 flex flex-col justify-center">
                    <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">Resumen Foto Mensual</span>
                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                      Ing: ${Math.round(liveIncome).toLocaleString('es-CO')}
                    </div>
                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                      Utilidad est.: ${Math.round(liveProfit).toLocaleString('es-CO')}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">
                      <FileText className="w-3 h-3 inline mr-1" /> Notas / Aclaraciones del período (lo que me quieras dejar anotado)
                    </label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={e => setEditNotes(e.target.value)}
                      placeholder="Ej. En este mes Netflix estaba a $10.000, muchos clientes venían de Messenger sin teléfono..."
                      className="w-full px-3 py-2 text-xs rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeNoPhone}
                      onChange={e => setIncludeNoPhone(e.target.checked)}
                      className="rounded"
                    />
                    Guardar también filas sin teléfono (bloques 2022–2023 de Messenger) para conservar el conteo de ingresos/cupos
                  </label>
                </div>
              </div>

              {/* Historical Platform Prices Editor */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Precios Históricos por Plataforma en este Bloque
                    </h4>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Ajusta el precio al que vendías cada servicio en esa fecha para reconstruir el ingreso real.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyPricesCascade}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copiar precios para otros bloques
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {Object.entries(selectedBlock.platformCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([plat, count]) => {
                      const val = editPrices[plat] ?? selectedBlock.suggestedPrices[plat] ?? 0;
                      return (
                        <div key={plat} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border dark:border-gray-700">
                          <div className="min-w-0">
                            <div className="text-xs font-bold dark:text-white truncate">{plat}</div>
                            <div className="text-[10px] text-gray-500">{count} cupos → ${(val * count).toLocaleString('es-CO')}</div>
                          </div>
                          <input
                            type="number"
                            value={val}
                            onChange={e => setEditPrices(prev => ({ ...prev, [plat]: Number(e.target.value) || 0 }))}
                            className="w-24 px-2 py-1 text-xs font-mono text-right rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-800 dark:text-white"
                          />
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Sample Rows Visual Preview */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-3">
                <h4 className="text-sm font-bold dark:text-white">
                  Muestra Visual de Filas Leídas (primeras {selectedBlock.sampleRows.length} de {selectedBlock.totalRows})
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b dark:border-gray-700 text-[10px] uppercase text-gray-400">
                        <th className="py-2 pr-3">Fila</th>
                        <th className="py-2 pr-3">Plataforma</th>
                        <th className="py-2 pr-3">Cliente</th>
                        <th className="py-2 pr-3">Teléfono</th>
                        <th className="py-2 pr-3">Correo</th>
                        <th className="py-2 pr-3">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-gray-700">
                      {selectedBlock.sampleRows.map((row, idx) => (
                        <tr key={idx} className="text-[11px]">
                          <td className="py-2 pr-3 font-mono text-gray-400">#{row.excelRow}</td>
                          <td className="py-2 pr-3 font-bold text-indigo-600 dark:text-indigo-400">
                            {row.streaming}
                            {row.rawStreaming && row.rawStreaming.toUpperCase() !== row.streaming && (
                              <span className="block text-[9px] text-gray-400 font-normal">({row.rawStreaming})</span>
                            )}
                          </td>
                          <td className="py-2 pr-3 dark:text-gray-200">{row.fullname || '-'}</td>
                          <td className="py-2 pr-3 font-mono dark:text-gray-300">{row.phone || row.rawPhone || '—'}</td>
                          <td className="py-2 pr-3 font-mono text-gray-500 truncate max-w-[160px]">{row.correo || '-'}</td>
                          <td className="py-2 pr-3 font-mono text-gray-500">{row.vencimiento || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-10 text-center text-sm text-gray-500">
              Selecciona un bloque de la izquierda para inspeccionarlo.
            </div>
          )}
        </div>
      </div>
        </>
      )}

      {rescueSubTab === 'winback' && (
        <div className="space-y-6">
          {/* Control Banner */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-black uppercase ${
                  winbackData?.config.is_active
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                }`}>
                  {winbackData?.config.is_active ? '● Campaña Activa' : '⏸ Pausada'}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                  Modo anti-ban: 1 ex-cliente cada ~{wbInterval}±{wbJitter} min ({wbStartHour}:00–{wbEndHour}:00 Bogotá)
                </span>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 flex flex-wrap gap-4 pt-1">
                <span>
                  Próximo envío:{' '}
                  <strong className="dark:text-gray-200">
                    {winbackData?.config.is_active && winbackData?.config.next_run_at
                      ? new Date(winbackData.config.next_run_at).toLocaleString('es-CO')
                      : 'En pausa'}
                  </strong>
                </span>
                {winbackData?.config.last_sent_at && (
                  <span>
                    Último enviado:{' '}
                    <strong className="dark:text-gray-200">
                      {new Date(winbackData.config.last_sent_at).toLocaleString('es-CO')}
                    </strong>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={populatingWinback}
                onClick={handlePopulateWinback}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                {populatingWinback ? 'Analizando ex-clientes...' : 'Cargar / Actualizar Cola de Ex-Clientes'}
              </button>
              <button
                type="button"
                disabled={savingWinback}
                onClick={() => handleToggleWinback(!(winbackData?.config.is_active))}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  winbackData?.config.is_active
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {winbackData?.config.is_active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {winbackData?.config.is_active ? 'Pausar Campaña' : 'Iniciar Campaña'}
              </button>
              <button
                type="button"
                disabled={loadingWinback}
                onClick={() => fetchWinbackStatus(false)}
                className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-xs font-bold dark:text-gray-200 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${loadingWinback ? 'animate-spin' : ''}`} />
                Actualizar
              </button>
            </div>
          </div>

          {/* KPIs */}
          {winbackData && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
                <span className="text-[11px] font-bold uppercase text-gray-400">Pendientes en Cola</span>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{winbackData.counts.pending}</div>
                <div className="text-xs text-gray-500 mt-0.5">Ex-clientes por contactar</div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-emerald-300 dark:border-emerald-800/60">
                <span className="text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Enviados</span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{winbackData.counts.sent}</div>
                <div className="text-xs text-gray-500 mt-0.5">Mensajes entregados</div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
                <span className="text-[11px] font-bold uppercase text-gray-400">Hoy / Tope Diario</span>
                <div className="text-2xl font-black dark:text-white mt-1">
                  {winbackData.sentToday} / {winbackData.config.daily_cap}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">Tasa ~{winbackData.effectiveDailyRate}/día</div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
                <span className="text-[11px] font-bold uppercase text-gray-400">Omitidos Autom.</span>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
                  {winbackData.counts.skipped_active + winbackData.counts.skipped_invalid_wa}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {winbackData.counts.skipped_active} activos · {winbackData.counts.skipped_invalid_wa} sin WA
                </div>
              </div>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700">
                <span className="text-[11px] font-bold uppercase text-gray-400">Duración Estimada</span>
                <div className="text-2xl font-black dark:text-white mt-1 flex items-center gap-1.5">
                  <Clock className="w-5 h-5 text-indigo-500" />
                  {winbackData.estimatedDaysRemaining} d
                </div>
                <div className="text-xs text-gray-500 mt-0.5">Al ritmo configurado</div>
              </div>
            </div>
          )}

          {/* Experimento A/B/C/D — Conversión por Plantilla */}
          {winbackData && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Experimento A/B/C/D de Plantillas (Rotación Equitativa)
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    Alterna automáticamente entre las variantes activas para medir cuál logra mayor respuesta y ventas reales (las compras se detectan solas).
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold dark:text-gray-200 cursor-pointer select-none px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-900 border dark:border-gray-700">
                  <input
                    type="checkbox"
                    checked={wbAbEnabled}
                    onChange={e => setWbAbEnabled(e.target.checked)}
                    className="rounded text-indigo-600"
                  />
                  Rotación A/B/C/D {wbAbEnabled ? 'Activa' : 'Desactivada'}
                </label>
              </div>

              {winbackData.variantStats && winbackData.variantStats.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b dark:border-gray-700 text-[10px] uppercase text-gray-400">
                        <th className="py-2 pr-3">Variante</th>
                        <th className="py-2 pr-3 text-right">Enviados</th>
                        <th className="py-2 pr-3 text-right">Vistos</th>
                        <th className="py-2 pr-3 text-right">Respuestas</th>
                        <th className="py-2 pr-3 text-right">Interesados</th>
                        <th className="py-2 pr-3 text-right">Compraron</th>
                        <th className="py-2 pr-3 text-right">Bajas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-gray-700/70">
                      {winbackData.variantStats.map(vs => (
                        <tr key={vs.id} className={vs.isWinner ? 'bg-emerald-500/10' : ''}>
                          <td className="py-2 pr-3 font-bold dark:text-white">
                            <span className="inline-flex items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                vs.id === 'legacy'
                                  ? 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                                  : vs.enabled
                                    ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
                                    : 'bg-gray-200 dark:bg-gray-700 text-gray-400 line-through'
                              }`}>
                                {vs.id}
                              </span>
                              <span>{vs.label}</span>
                              {vs.isWinner && (
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-white text-[9px] uppercase">
                                  🏆 Ganadora
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono dark:text-gray-200">{vs.sent}</td>
                          <td className="py-2 pr-3 text-right font-mono text-sky-600 dark:text-sky-400">
                            {vs.seen} <span className="text-[10px] text-gray-400">({vs.seenRate}%)</span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-indigo-600 dark:text-indigo-400">
                            {vs.replied} <span className="text-[10px] text-gray-400">({vs.replyRate}%)</span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">
                            {vs.interested} <span className="text-[10px] text-gray-400">({vs.interestRate}%)</span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-emerald-600 dark:text-emerald-400 font-black">
                            {vs.bought} <span className="text-[10px] text-gray-400">({vs.buyRate}%)</span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-rose-500">{vs.optedOut}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {wbAbEnabled && wbVariants.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {wbVariants.map((variant, idx) => (
                    <div
                      key={variant.id}
                      className={`p-3 rounded-xl border space-y-2 ${
                        variant.enabled
                          ? 'bg-gray-50/70 dark:bg-gray-900/50 border-indigo-200 dark:border-indigo-900/60'
                          : 'bg-gray-100/60 dark:bg-gray-900/20 border-gray-200 dark:border-gray-700 opacity-65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs font-bold dark:text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={variant.enabled}
                            onChange={e => {
                              const checked = e.target.checked;
                              setWbVariants(prev => prev.map((v, i) => (i === idx ? { ...v, enabled: checked } : v)));
                            }}
                            className="rounded text-indigo-600"
                          />
                          <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 font-mono text-[10px]">
                            {variant.id}
                          </span>
                          <input
                            type="text"
                            value={variant.label}
                            onChange={e => {
                              const val = e.target.value;
                              setWbVariants(prev => prev.map((v, i) => (i === idx ? { ...v, label: val } : v)));
                            }}
                            className="bg-transparent border-b border-transparent focus:border-indigo-400 outline-none text-xs font-bold dark:text-white w-44"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={testingWinback || !wbTestPhone.trim()}
                          title={wbTestPhone.trim() ? `Probar variante ${variant.id} en ${wbTestPhone}` : 'Escribe tu teléfono en "Probar Mensaje" abajo'}
                          onClick={() => handleSendWinbackTest(variant.template)}
                          className="px-2 py-1 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 disabled:opacity-40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold cursor-pointer"
                        >
                          Probar {variant.id}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={variant.template}
                        onChange={e => {
                          const val = e.target.value;
                          setWbVariants(prev => prev.map((v, i) => (i === idx ? { ...v, template: val } : v)));
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 text-[11px] leading-relaxed"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingWinback}
                  onClick={handleSaveWinbackConfig}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Guardar Variantes y Configuración
                </button>
              </div>
            </div>
          )}

          {/* Settings + Test */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-4">
              <h4 className="text-sm font-bold dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-500" />
                Plantilla y Ritmo Anti-Ban
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Cada (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={wbInterval}
                    onChange={e => setWbInterval(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Jitter (±min)</label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={wbJitter}
                    onChange={e => setWbJitter(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Inicio (h)</label>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={wbStartHour}
                    onChange={e => setWbStartHour(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Fin (h)</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={wbEndHour}
                    onChange={e => setWbEndHour(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Tope Diario</label>
                  <input
                    type="number"
                    min={1}
                    max={150}
                    value={wbDailyCap}
                    onChange={e => setWbDailyCap(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
                  Mensaje personalizado (variables: <code className="text-indigo-500">{'{nombre}'}</code> y <code className="text-indigo-500">{'{plataforma}'}</code>)
                </label>
                <textarea
                  rows={6}
                  value={wbTemplate}
                  onChange={e => setWbTemplate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs leading-relaxed"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingWinback}
                  onClick={handleSaveWinbackConfig}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Guardar Configuración
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-4">
              <h4 className="text-sm font-bold dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-indigo-500" />
                Probar Mensaje Antes de Iniciar
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Envía un mensaje de prueba a tu propio WhatsApp con datos simulados (<code className="text-indigo-500">Cliente Prueba / Netflix</code>) para revisar cómo llega el texto.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ej. 3001234567"
                  value={wbTestPhone}
                  onChange={e => setWbTestPhone(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={testingWinback}
                  onClick={() => handleSendWinbackTest()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {testingWinback ? 'Enviando...' : 'Enviar Prueba'}
                </button>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-900/60 border dark:border-gray-700 text-[11px] whitespace-pre-wrap dark:text-gray-300">
                {(wbTemplate || '')
                  .replace(/\{nombre\}/gi, 'Carlos')
                  .replace(/\{plataforma\}/gi, 'Netflix')}
              </div>
            </div>
          </div>

          {/* Resultados de Reactivación (Tabla Interactiva) */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold dark:text-white flex items-center gap-2">
                  Tabla de Resultados de Ex-Clientes
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  Registra automáticamente quién te deja en <strong>Visto</strong> (chulito azul), quién <strong>Se interesó</strong>, quién pidió no escribirle o quién <strong>Trató mal</strong>. También puedes reclasificarlo manualmente.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={wbStatusFilter}
                  onChange={e => setWbStatusFilter(e.target.value as 'sent_or_opted' | 'all' | 'pending')}
                  className="px-2.5 py-1.5 rounded-xl border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs font-semibold"
                >
                  <option value="sent_or_opted">Contactados (Enviados / Bajas)</option>
                  <option value="pending">Pendientes en Cola</option>
                  <option value="all">Todos los estados</option>
                </select>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Buscar tel, nombre o respuesta..."
                    value={wbSearch}
                    onChange={e => setWbSearch(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') fetchWinbackResults(wbOutcomeFilter, wbStatusFilter, wbSearch);
                    }}
                    className="px-3 py-1.5 rounded-xl border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-xs w-56"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fetchWinbackResults(wbOutcomeFilter, wbStatusFilter, wbSearch)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                >
                  {loadingWbResults ? 'Buscando...' : 'Filtrar'}
                </button>
              </div>
            </div>

            {/* Filter Chips with Counts */}
            <div className="flex flex-wrap gap-2">
              {([
                { key: 'all', label: 'Todos', count: Object.values(winbackData?.outcomeCounts || {}).reduce((a, b) => a + b, 0) },
                { key: 'visto', label: '👀 Visto', count: winbackData?.outcomeCounts?.visto || 0 },
                { key: 'interesado', label: '🔥 Se interesó', count: winbackData?.outcomeCounts?.interesado || 0 },
                { key: 'compro', label: '💰 Compró', count: winbackData?.outcomeCounts?.compro || 0 },
                { key: 'no_interesado', label: '🙅 No interesado', count: winbackData?.outcomeCounts?.no_interesado || 0 },
                { key: 'trato_mal', label: '😡 Trató mal', count: winbackData?.outcomeCounts?.trato_mal || 0 },
                { key: 'bloqueado', label: '🚫 Bloqueado', count: winbackData?.outcomeCounts?.bloqueado || 0 },
                { key: 'sin_respuesta', label: '⏳ Sin respuesta', count: winbackData?.outcomeCounts?.sin_respuesta || 0 }
              ] as const).map(chip => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setWbOutcomeFilter(chip.key)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors border ${
                    wbOutcomeFilter === chip.key
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-gray-50 dark:bg-gray-900/60 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  {chip.label} <span className="opacity-75 font-mono">({chip.count})</span>
                </button>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b dark:border-gray-700 text-[10px] uppercase text-gray-400">
                    <th className="py-2 pr-3">Teléfono</th>
                    <th className="py-2 pr-3">Nombre</th>
                    <th className="py-2 pr-3">Última Plataforma</th>
                    <th className="py-2 pr-3">Envío</th>
                    <th className="py-2 pr-3">Resultado</th>
                    <th className="py-2 pr-3">Respuesta / Visto</th>
                    <th className="py-2 pr-3">Nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-gray-700">
                  {winbackResults.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-gray-400">
                        No hay registros en este filtro todavía. Si la cola está vacía, haz clic en <strong>Cargar / Actualizar Cola de Ex-Clientes</strong> arriba.
                      </td>
                    </tr>
                  ) : (
                    winbackResults.map(item => (
                      <tr key={item.id} className="text-[11px] align-top">
                        <td className="py-2.5 pr-3 font-mono dark:text-gray-200 whitespace-nowrap">{item.phone}</td>
                        <td className="py-2.5 pr-3 dark:text-gray-300">
                          <div>{item.fullname || '-'}</div>
                          {item.last_seen_month && (
                            <span className="text-[10px] text-gray-400 font-mono">Últ. mes: {item.last_seen_month}</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-bold text-indigo-600 dark:text-indigo-400">{item.last_platform || '-'}</td>
                        <td className="py-2.5 pr-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.status === 'sent' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' :
                            item.status === 'pending' ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400' :
                            item.status === 'skipped_active' ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' :
                            item.status === 'skipped_invalid_wa' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' :
                            'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                          }`}>
                            {item.status}
                          </span>
                          {item.template_variant && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-mono text-[9px] font-bold">
                              {item.template_variant}
                            </span>
                          )}
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            {item.processed_at ? new Date(item.processed_at).toLocaleString('es-CO') : 'En cola'}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <select
                            disabled={updatingOutcomeId === item.id}
                            value={item.outcome || 'sin_respuesta'}
                            onChange={e => handleUpdateWinbackOutcome(item.id, e.target.value as WinbackOutcome, item.outcome_notes || undefined)}
                            className="px-2 py-1 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-[11px] font-semibold"
                          >
                            <option value="sin_respuesta">⏳ Sin respuesta</option>
                            <option value="visto">👀 Nos dejó en visto</option>
                            <option value="interesado">🔥 Se interesó</option>
                            <option value="compro">💰 Compró</option>
                            <option value="no_interesado">🙅 No interesado</option>
                            <option value="trato_mal">😡 Nos trató mal</option>
                            <option value="bloqueado">🚫 Bloqueado</option>
                          </select>
                          {item.outcome_updated_by && (
                            <span className="block text-[9px] text-gray-400 mt-0.5">Por: {item.outcome_updated_by}</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 max-w-[260px]">
                          {item.reply_text ? (
                            <div className="p-2 rounded-lg bg-gray-50 dark:bg-gray-900/70 border dark:border-gray-700 text-gray-700 dark:text-gray-200 whitespace-pre-wrap break-words">
                              “{item.reply_text}”
                              {item.replied_at && (
                                <span className="block text-[9px] text-gray-400 mt-1">
                                  Resp: {new Date(item.replied_at).toLocaleString('es-CO')}
                                </span>
                              )}
                            </div>
                          ) : item.read_at ? (
                            <span className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold">
                              👀 Leído {new Date(item.read_at).toLocaleString('es-CO')}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <input
                            type="text"
                            defaultValue={item.outcome_notes || ''}
                            placeholder="Nota..."
                            onBlur={e => {
                              const nextVal = e.target.value.trim();
                              if (nextVal !== (item.outcome_notes || '').trim()) {
                                handleUpdateWinbackOutcome(item.id, item.outcome || 'sin_respuesta', nextVal);
                              }
                            }}
                            className="w-36 px-2 py-1 rounded-lg border dark:border-gray-600 dark:bg-gray-900 dark:text-white text-[11px]"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default HistoricalRescueView;
