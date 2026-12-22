import React, { useEffect, useState, useMemo } from 'react';
import { MessageSquare, RefreshCcw, Search, ExternalLink, Save, Sparkles, CheckCircle2 } from 'lucide-react';

interface DemoLeadItem {
  phone: string;
  botName?: string;
  botType?: string;
  instructions?: string;
  lastMessage?: string;
  remaining: number;
  usedMessages: number;
  offerSent?: boolean;
  crmStatus?: 'new' | 'contacted' | 'negotiating' | 'closed' | 'discarded';
  crmNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

const getApiUrl = () =>
  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : window.location.origin;

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  new: { label: 'Sin contactar', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30' },
  contacted: { label: 'Contactado', cls: 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border-blue-500/30' },
  negotiating: { label: 'Negociando', cls: 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30' },
  closed: { label: 'Cerrado ✅', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30' },
  discarded: { label: 'Descartado', cls: 'bg-gray-500/15 text-gray-500 dark:text-gray-400 border-gray-500/30' }
};

export const DemoLeadsPanel: React.FC = () => {
  const [leads, setLeads] = useState<DemoLeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'negocio' | 'pareja' | 'new'>('all');
  const [drafts, setDrafts] = useState<Record<string, { crmStatus: NonNullable<DemoLeadItem['crmStatus']>; crmNotes: string }>>({});
  const [savingPhone, setSavingPhone] = useState<string | null>(null);
  const [savedPhone, setSavedPhone] = useState<string | null>(null);

  const loadLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/demo-leads`);
      const data = await res.json();
      if (data.success && Array.isArray(data.leads)) {
        setLeads(data.leads);
        const initDrafts: Record<string, { crmStatus: NonNullable<DemoLeadItem['crmStatus']>; crmNotes: string }> = {};
        data.leads.forEach((l: DemoLeadItem) => {
          initDrafts[l.phone] = {
            crmStatus: (l.crmStatus || (l.offerSent ? 'contacted' : 'new')) as NonNullable<DemoLeadItem['crmStatus']>,
            crmNotes: l.crmNotes || ''
          };
        });
        setDrafts(initDrafts);
      }
    } catch (e) {
      console.error('Error cargando demo leads:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, []);

  const handleSave = async (phone: string) => {
    const draft = drafts[phone];
    if (!draft) return;
    setSavingPhone(phone);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/demo-leads/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, crmStatus: draft.crmStatus, crmNotes: draft.crmNotes })
      });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) =>
          prev.map((l) => (l.phone === phone ? { ...l, crmStatus: draft.crmStatus, crmNotes: draft.crmNotes, offerSent: draft.crmStatus !== 'new' } : l))
        );
        setSavedPhone(phone);
        setTimeout(() => setSavedPhone((p) => (p === phone ? null : p)), 2000);
      }
    } catch (e) {
      console.error('Error guardando demo lead:', e);
    } finally {
      setSavingPhone(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (typeFilter === 'negocio' && String(l.botType || '').toLowerCase() !== 'negocio') return false;
      if (typeFilter === 'pareja' && String(l.botType || '').toLowerCase() !== 'pareja') return false;
      if (typeFilter === 'new' && (l.crmStatus || 'new') !== 'new') return false;
      if (!q) return true;
      return (
        l.phone.includes(q.replace(/\D/g, '') || q) ||
        String(l.botName || '').toLowerCase().includes(q) ||
        String(l.instructions || '').toLowerCase().includes(q) ||
        String(l.lastMessage || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, typeFilter]);

  const counts = useMemo(() => ({
    total: leads.length,
    negocio: leads.filter((l) => String(l.botType || '').toLowerCase() === 'negocio').length,
    uncontacted: leads.filter((l) => (l.crmStatus || 'new') === 'new').length
  }), [leads]);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b dark:border-gray-700 pb-3">
        <div>
          <h3 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-500" />
            Leads del Demo del Bot (CRM)
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-xs font-bold">
              {counts.total} total · {counts.negocio} negocio · {counts.uncontacted} sin contactar
            </span>
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Prospectos que probaron el simulador de WhatsApp IA en /software (`demo_leads.json`).
          </p>
        </div>
        <button
          type="button"
          onClick={loadLeads}
          className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizar
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar teléfono, negocio, giro..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-100"
          />
        </div>
        <div className="flex flex-wrap gap-1 bg-gray-100 dark:bg-gray-900 p-1 rounded-xl">
          {[
            { k: 'all', label: 'Todos' },
            { k: 'negocio', label: 'Negocio' },
            { k: 'pareja', label: 'Pareja / Personal' },
            { k: 'new', label: 'Sin contactar' }
          ].map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => setTypeFilter(f.k as typeof typeFilter)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                typeFilter === f.k ? 'bg-teal-600 text-white' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-gray-400">Cargando prospectos del demo...</div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-gray-400">No hay leads que coincidan con el filtro.</div>
      ) : (
        <div className="space-y-3">
          {filtered.map((lead) => {
            const draft = drafts[lead.phone] || { crmStatus: 'new', crmNotes: '' };
            const badge = STATUS_LABELS[lead.crmStatus || 'new'] || STATUS_LABELS.new;
            const dateStr = lead.updatedAt || lead.createdAt
              ? new Date(lead.updatedAt || lead.createdAt!).toLocaleString('es-CO', { timeZone: 'America/Bogota', dateStyle: 'short', timeStyle: 'short' })
              : '—';
            const waText = encodeURIComponent(
              `¡Hola! Vi que probaste el demo de nuestro bot de WhatsApp IA${lead.botName ? ` para *${lead.botName}*` : ''}. ¿Qué te pareció? Si quieres te muestro cómo conectarlo con tu número hoy con la tarifa Early User (-33%).`
            );
            return (
              <div key={lead.phone} className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/50 p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-sm text-gray-900 dark:text-white">
                        {lead.botName || 'Sin nombre'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                        String(lead.botType || '').toLowerCase() === 'negocio'
                          ? 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/30'
                          : 'bg-pink-500/15 text-pink-600 dark:text-pink-300 border-pink-500/30'
                      }`}>
                        {lead.botType || 'sin tipo'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center gap-2">
                      <span className="font-mono">+{lead.phone}</span>
                      <span>·</span>
                      <span>{dateStr}</span>
                      <span>·</span>
                      <span className={`font-bold ${lead.usedMessages >= 15 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {lead.usedMessages}/20 msjs usados
                      </span>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${lead.phone}?text=${waText}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> WhatsApp <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {lead.instructions && (
                  <p className="text-xs text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2">
                    <span className="font-bold text-gray-500 dark:text-gray-400">Instrucciones / Giro:</span> {lead.instructions}
                  </p>
                )}
                {lead.lastMessage && (
                  <p className="text-[11px] text-gray-600 dark:text-gray-400">
                    <span className="font-bold">Último msj:</span> “{lead.lastMessage}”
                  </p>
                )}

                <div className="flex flex-col md:flex-row gap-2 items-stretch md:items-center pt-1">
                  <select
                    value={draft.crmStatus}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [lead.phone]: { ...draft, crmStatus: e.target.value as NonNullable<DemoLeadItem['crmStatus']> }
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-800 dark:text-gray-200"
                  >
                    <option value="new">Sin contactar</option>
                    <option value="contacted">Contactado</option>
                    <option value="negotiating">Negociando</option>
                    <option value="closed">Cerrado</option>
                    <option value="discarded">Descartado</option>
                  </select>
                  <input
                    type="text"
                    value={draft.crmNotes}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [lead.phone]: { ...draft, crmNotes: e.target.value }
                      }))
                    }
                    placeholder="Nota de seguimiento (ej: interesado en plan Pro, volver a escribir lunes)..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-200"
                  />
                  <button
                    type="button"
                    disabled={savingPhone === lead.phone}
                    onClick={() => handleSave(lead.phone)}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    {savedPhone === lead.phone ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Guardado
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" /> Guardar
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
