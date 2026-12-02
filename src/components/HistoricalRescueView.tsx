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
  Database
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

export function HistoricalRescueView() {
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

  useEffect(() => {
    fetchBlocks(false);
  }, []);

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
    </div>
  );
}
export default HistoricalRescueView;
