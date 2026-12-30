import React, { useEffect, useState } from 'react';
import { Bot, RefreshCcw, Send, CalendarPlus, CheckCircle2, AlertCircle, Database, Bug, Save } from 'lucide-react';
import { DemoLeadsPanel } from './DemoLeadsPanel';

interface SaasBugTicketComment {
  id: number;
  ticket_id: number;
  tenant_id: number;
  author_role: 'tenant' | 'admin';
  author_name: string;
  comment: string;
  created_at: string;
}

interface SaasBugTicketAdminItem {
  id: number;
  tenant_id: number;
  business_name?: string;
  owner_name?: string;
  wa_phone?: string | null;
  title: string;
  category: string;
  description: string;
  steps_to_reproduce?: string | null;
  status: 'reported' | 'in_review' | 'in_progress' | 'resolved' | 'closed';
  admin_notes?: string | null;
  whatsapp_notified: number | boolean;
  created_at: string;
  comments?: SaasBugTicketComment[];
}

interface SaasTenantAdminItem {
  id: number;
  slug: string;
  owner_name: string;
  business_name: string;
  email: string;
  plan_name: string;
  amount_paid?: number;
  expires_at?: string | null;
  messages_used_month: number;
  aiUsage?: {
    total_calls: number;
    whatsapp_calls: number;
    simulator_calls: number;
    total_tokens: number;
    cost_usd: number;
    cost_cop: number;
  };
  monthly_message_limit: number;
  improvement_credits_cop?: number;
  is_bot_active: number | boolean;
  wa_status: string;
  wa_phone?: string | null;
  enabled_modules?: string[];
  billingBreakdown?: {
    planName: string;
    basePrice: number;
    includedSlots: number;
    modules: Array<{ key: string; label: string; unitPrice: number; included: boolean; charge: number }>;
    addonCost: number;
    totalMonthly: number;
  };
  store_slug?: string | null;
  liveSession?: {
    status: string;
    phone: string | null;
  };
}

interface SaasBotsAdminTabProps {
  adminPassword: string;
  onBalanceChanged?: () => void;
}

const getApiUrl = () =>
  typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : window.location.origin;

export const SaasBotsAdminTab: React.FC<SaasBotsAdminTabProps> = ({ adminPassword, onBalanceChanged }) => {
  const [tenants, setTenants] = useState<SaasTenantAdminItem[]>([]);
  const [bugTickets, setBugTickets] = useState<SaasBugTicketAdminItem[]>([]);
  const [ticketDrafts, setTicketDrafts] = useState<Record<number, { status: SaasBugTicketAdminItem['status']; admin_notes: string }>>({});
  const [adminCommentDrafts, setAdminCommentDrafts] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getAdminHeaders = () => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('ticket_agent_token') || '') : '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (adminPassword) headers['x-admin-password'] = adminPassword;
    return headers;
  };

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const headers = getAdminHeaders();
      const [res, bugsRes] = await Promise.all([
        fetch(`${getApiUrl()}/api/admin/saas-bots?password=${encodeURIComponent(adminPassword || '')}`, { headers }),
        fetch(`${getApiUrl()}/api/admin/saas-bots/bug-tickets?password=${encodeURIComponent(adminPassword || '')}`, { headers })
      ]);
      const [data, bugsData] = await Promise.all([res.json(), bugsRes.json()]);
      if (data.success && Array.isArray(data.tenants)) {
        setTenants(data.tenants);
      }
      if (bugsData.success && Array.isArray(bugsData.tickets)) {
        setBugTickets(bugsData.tickets);
        const drafts: Record<number, { status: SaasBugTicketAdminItem['status']; admin_notes: string }> = {};
        bugsData.tickets.forEach((tk: SaasBugTicketAdminItem) => {
          drafts[tk.id] = { status: tk.status, admin_notes: tk.admin_notes || '' };
        });
        setTicketDrafts(drafts);
      }
    } catch {
      setBanner({ type: 'err', text: 'No se pudo cargar la lista de Bots SaaS.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBugTicket = async (ticketId: number) => {
    const draft = ticketDrafts[ticketId];
    if (!draft) return;
    setBusyKey(`bug_${ticketId}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/bug-tickets/${ticketId}/status`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({
          password: adminPassword,
          status: draft.status,
          admin_notes: draft.admin_notes
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'No se pudo actualizar el ticket');
      setBugTickets(prev => prev.map(t => (t.id === ticketId ? data.ticket : t)));
      setBanner({ type: 'ok', text: `Ticket #${ticketId} actualizado a "${draft.status}".` });
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddAdminComment = async (ticketId: number) => {
    const text = String(adminCommentDrafts[ticketId] || '').trim();
    if (text.length < 2) return;
    setBusyKey(`bug_comment_${ticketId}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/bug-tickets/${ticketId}/comments`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ password: adminPassword, comment: text })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'No se pudo enviar el comentario');
      setAdminCommentDrafts(prev => ({ ...prev, [ticketId]: '' }));
      setBugTickets(prev =>
        prev.map(t => (t.id === ticketId ? { ...t, comments: [...(t.comments || []), data.comment] } : t))
      );
      setBanner({ type: 'ok', text: `Respuesta enviada al hilo del ticket #${ticketId}.` });
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleToggleModule = async (tenant: SaasTenantAdminItem, modKey: string) => {
    const current = Array.isArray(tenant.enabled_modules) ? tenant.enabled_modules : [];
    const next = current.includes(modKey) ? current.filter(m => m !== modKey) : [...current, modKey];
    setBusyKey(`mod_${tenant.id}_${modKey}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/${tenant.id}/modules`, {
        method: 'PUT',
        headers: getAdminHeaders(),
        body: JSON.stringify({ password: adminPassword, modules: next })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Error actualizando módulo');
      setTenants(prev =>
        prev.map(t =>
          t.id === tenant.id
            ? {
                ...t,
                enabled_modules: data.enabled_modules,
                ...(data.billingBreakdown ? { billingBreakdown: data.billingBreakdown } : {})
              }
            : t
        )
      );
      setBanner({
        type: 'ok',
        text: `Módulo "${modKey}" ${next.includes(modKey) ? 'activado' : 'bloqueado'} para ${tenant.business_name}.`
      });
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleRenewTenant = async (tenant: SaasTenantAdminItem) => {
    const defaultAmt = Number(tenant.amount_paid) > 0 ? Number(tenant.amount_paid) : 30000;
    const rawAmt = prompt(`¿Cuánto pagó ${tenant.business_name} por los +30 días (COP)?`, String(defaultAmt));
    if (rawAmt === null) return;
    const amountPaid = Number(String(rawAmt).replace(/[^\d]/g, '')) || 0;

    setBusyKey(`renew_${tenant.id}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/${tenant.id}/renew`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ password: adminPassword, durationDays: 30, amountPaid, syncToCashFlow: true })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'No se pudo renovar');
      setBanner({
        type: 'ok',
        text: `${tenant.business_name} renovado +30 días${data.cashFlowLogged ? ` (+$${amountPaid.toLocaleString('es-CO')} COP en Flujo de Caja)` : ''}.`
      });
      fetchTenants();
      onBalanceChanged?.();
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendBilling = async (tenant: SaasTenantAdminItem) => {
    const fallbackPhone = tenant.liveSession?.phone || tenant.wa_phone || '';
    const phone = fallbackPhone || prompt(`Ingresa el WhatsApp de ${tenant.owner_name} (${tenant.business_name}) para enviar el cobro:`) || '';
    if (!phone.trim()) return;

    setBusyKey(`bill_${tenant.id}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/${tenant.id}/send-billing`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ password: adminPassword, phone: phone.trim() })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'No se pudo enviar cobro por WhatsApp');
      setBanner({
        type: 'ok',
        text: `Aviso de cobro enviado por WhatsApp a ${data.sentTo} ($${Number(data.suggestedAmount || 0).toLocaleString('es-CO')} COP).`
      });
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpenClientStudio = async (tenant: SaasTenantAdminItem) => {
    setBusyKey(`imp_${tenant.id}`);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/${tenant.id}/impersonate`, {
        method: 'POST',
        headers: getAdminHeaders(),
        body: JSON.stringify({ password: adminPassword })
      });
      const data = await res.json();
      if (!data.success || !data.loginUrl) {
        throw new Error(data.message || 'No se pudo generar acceso al estudio del cliente.');
      }
      window.open(data.loginUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setBanner({ type: 'err', text: err.message || 'Error abriendo el panel del cliente.' });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {banner && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            banner.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{banner.text}</span>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Bot className="w-4 h-4 text-teal-500" /> Clientes SaaS (/mi-bot) y Cobros Automáticos
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              El cron diario (10:00 AM) recuerda vencimientos 2 días antes y el día de corte; aquí puedes renovar +30 días, enviar cobro manual o prender módulos pagos.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchTenants}
            className="px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-700 text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Actualizar
          </button>
        </div>

        {tenants.length === 0 ? (
          <div className="text-xs text-gray-400 py-8 text-center">No hay clientes de Bot Studio registrados aún.</div>
        ) : (
          <div className="space-y-3">
            {tenants.map(t => {
              const mods = Array.isArray(t.enabled_modules) ? t.enabled_modules : [];
              const expDate = t.expires_at ? new Date(t.expires_at) : null;
              const isExpired = expDate ? expDate.getTime() < Date.now() : false;
              const liveStatus = t.liveSession?.status || t.wa_status;
              const phoneShown = t.liveSession?.phone || t.wa_phone;
              const nextTotal = t.billingBreakdown?.totalMonthly ?? (Number(t.amount_paid) > 0 ? Number(t.amount_paid) : 30000);
              const addonCatalogList = [
                { key: 'crm_sheets', label: 'Datos & Sheets', priceLabel: '1 incluido en 30K' },
                { key: 'voice_stt', label: 'Transcripción STT', priceLabel: '+$15k' },
                { key: 'lead_crm', label: 'Leads CRM IA', priceLabel: '+$20k' },
                { key: 'scheduled_followups', label: 'Seguimientos', priceLabel: '+$20k' },
                { key: 'custom_debounce', label: 'Debounce 30s', priceLabel: '+$10k' }
              ];

              return (
                <div
                  key={t.id}
                  className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700 flex flex-col gap-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-gray-900 dark:text-white">
                          #{t.id} · {t.business_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-600 dark:text-teal-300 border border-teal-500/30">
                          {t.plan_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                          Próxima factura: ${nextTotal.toLocaleString('es-CO')} COP
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                          💳 Saldo mejoras: ${Math.round(Number(t.improvement_credits_cop || 0)).toLocaleString('es-CO')} COP
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            liveStatus === 'CONNECTED'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                              : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                          }`}
                        >
                          {liveStatus} {phoneShown ? `(+${phoneShown})` : ''}
                        </span>
                        {t.store_slug && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/15 text-indigo-500">
                            /tienda/{t.store_slug}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        {t.owner_name} · {t.email} · Mensajes mes: <strong>{t.messages_used_month}/{t.monthly_message_limit}</strong>
                      </div>
                      {t.aiUsage && (
                        <div className="text-[11px] text-indigo-600 dark:text-indigo-300 font-medium">
                          🤖 Gasto IA (DeepSeek): <strong>${t.aiUsage.cost_usd.toFixed(4)} USD</strong> (~${t.aiUsage.cost_cop.toLocaleString('es-CO')} COP) · {t.aiUsage.total_calls} llamadas (WA: {t.aiUsage.whatsapp_calls} · Simulador: {t.aiUsage.simulator_calls}) · {(t.aiUsage.total_tokens / 1000).toFixed(1)}k tokens
                        </div>
                      )}
                      {expDate && (
                        <div className={`text-[11px] font-semibold ${isExpired ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {isExpired ? '⚠️ Vencido el ' : 'Vigente hasta '}
                          {expDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
                          {t.billingBreakdown && t.billingBreakdown.modules.length > 0 && (
                            <span className="ml-2 text-gray-500 dark:text-gray-400 font-normal">
                              ({t.billingBreakdown.modules.map(m => (m.included ? `${m.label}: $0` : `${m.label}: +$${m.charge.toLocaleString('es-CO')}`)).join(' · ')})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyKey === `imp_${t.id}`}
                        onClick={() => handleOpenClientStudio(t)}
                        className="px-3 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        title="Abrir el panel /mi-bot de este cliente en modo soporte (sin cambiar su clave)"
                      >
                        <span>👁️ {busyKey === `imp_${t.id}` ? 'Abriendo...' : 'Ver su /mi-bot'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyKey === `recharge_${t.id}`}
                        onClick={async () => {
                          const rawAmt = prompt(`¿Cuánto deseas cargar al saldo opcional de mejoras de ${t.business_name} (en COP)?`, '50000');
                          if (rawAmt === null) return;
                          const amountCop = Number(String(rawAmt).replace(/[^\d]/g, '')) || 0;
                          if (amountCop <= 0) {
                            setBanner({ type: 'err', text: 'Ingresa un monto válido mayor a $0 COP.' });
                            return;
                          }
                          const desc = prompt('Nota / referencia del pago (opcional):', `Saldo opcional mejoras (+$${amountCop.toLocaleString('es-CO')} COP)`) || '';
                          setBusyKey(`recharge_${t.id}`);
                          setBanner(null);
                          try {
                            const res = await fetch(`${getApiUrl()}/api/admin/saas-bots/tenants/${t.id}/recharge-credits`, {
                              method: 'POST',
                              headers: getAdminHeaders(),
                              body: JSON.stringify({ password: adminPassword, amountCop, allowBelowMin: true, description: desc, syncToCashFlow: true })
                            });
                            const data = await res.json();
                            if (!res.ok || !data.success) throw new Error(data.message || 'No se pudo cargar el saldo');
                            setBanner({ type: 'ok', text: `Saldo opcional de ${t.business_name} cargado (+$${amountCop.toLocaleString('es-CO')} COP). Nuevo saldo: $${Number(data.balance || 0).toLocaleString('es-CO')} COP.` });
                            fetchTenants();
                            onBalanceChanged?.();
                          } catch (err: any) {
                            setBanner({ type: 'err', text: err.message });
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        title="Cargar saldo opcional para mejoras (monto libre)"
                      >
                        <span>{busyKey === `recharge_${t.id}` ? 'Cargando...' : '💳 + Saldo Opcional'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyKey === `bill_${t.id}`}
                        onClick={() => handleSendBilling(t)}
                        className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Enviar Cobro WA
                      </button>

                      <button
                        type="button"
                        disabled={busyKey === `renew_${t.id}`}
                        onClick={() => handleRenewTenant(t)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Renovar +30 días
                      </button>
                    </div>
                  </div>

                  {/* Módulos cobrables / incluidos para la factura del siguiente mes */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-200 dark:border-gray-800">
                    <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 mr-1 flex items-center gap-1">
                      <Database className="w-3 h-3 text-sky-500" /> Módulos:
                    </span>
                    {addonCatalogList.map(mod => {
                      const active = mods.includes(mod.key);
                      const billedMod = t.billingBreakdown?.modules.find(m => m.key === mod.key);
                      const badge = billedMod ? (billedMod.included ? 'Incluido $0' : `+$${billedMod.charge.toLocaleString('es-CO')}`) : mod.priceLabel;
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          disabled={busyKey === `mod_${t.id}_${mod.key}`}
                          onClick={() => handleToggleModule(t, mod.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition flex items-center gap-1.5 ${
                            active
                              ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                              : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                          }`}
                        >
                          <span>{active ? '✓' : '+'} {mod.label}</span>
                          <span className="text-[10px] opacity-80">({badge})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ticketera de Bugs Reportados por Clientes SaaS */}
      <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Bug className="w-4 h-4 text-rose-500" /> Ticketera de Bugs Reportados ({bugTickets.length})
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Cada ticket creado en /mi-bot → Soporte & Bugs se envía automáticamente al grupo Errors bot; aquí puedes cambiar estado y responderle al cliente.
            </p>
          </div>
        </div>

        {bugTickets.length === 0 ? (
          <div className="text-xs text-gray-400 py-6 text-center">
            No hay tickets de bugs reportados todavía.
          </div>
        ) : (
          <div className="space-y-3">
            {bugTickets.map(tk => {
              const draft = ticketDrafts[tk.id] || { status: tk.status, admin_notes: tk.admin_notes || '' };
              return (
                <div
                  key={tk.id}
                  className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900/70 border border-gray-200 dark:border-gray-700 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-gray-900 dark:text-white">
                      #{tk.id} · {tk.title}
                      <span className="ml-2 text-[11px] font-normal text-gray-500 dark:text-gray-400">
                        ({tk.business_name || `Tenant #${tk.tenant_id}`} · {tk.category})
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-400">
                      {new Date(tk.created_at).toLocaleString('es-CO')}
                    </span>
                  </div>

                  <p className="text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{tk.description}</p>
                  {tk.steps_to_reproduce && (
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 p-2 rounded-lg border dark:border-gray-700 whitespace-pre-wrap">
                      <strong>Pasos:</strong> {tk.steps_to_reproduce}
                    </div>
                  )}

                  <div className="flex flex-col md:flex-row gap-2 items-stretch md:items-center pt-1">
                    <select
                      value={draft.status}
                      onChange={e =>
                        setTicketDrafts(prev => ({
                          ...prev,
                          [tk.id]: { ...draft, status: e.target.value as SaasBugTicketAdminItem['status'] }
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-800 dark:text-gray-200"
                    >
                      <option value="reported">Reportado</option>
                      <option value="in_review">En revisión</option>
                      <option value="in_progress">En progreso</option>
                      <option value="resolved">Resuelto</option>
                      <option value="closed">Cerrado</option>
                    </select>
                    <input
                      type="text"
                      value={draft.admin_notes}
                      onChange={e =>
                        setTicketDrafts(prev => ({
                          ...prev,
                          [tk.id]: { ...draft, admin_notes: e.target.value }
                        }))
                      }
                      placeholder="Nota técnica / respuesta que verá el cliente en /mi-bot..."
                      className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-200"
                    />
                    <button
                      type="button"
                      disabled={busyKey === `bug_${tk.id}`}
                      onClick={() => handleSaveBugTicket(tk.id)}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" /> Guardar estado
                    </button>
                  </div>

                  {/* Hilo de comentarios */}
                  <div className="pt-2 border-t border-gray-200 dark:border-gray-700 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Hilo de comentarios ({tk.comments?.length || 0})
                    </div>
                    {Array.isArray(tk.comments) && tk.comments.length > 0 && (
                      <div className="space-y-1.5">
                        {tk.comments.map(c => (
                          <div
                            key={c.id}
                            className={`p-2 rounded-lg text-[11px] border ${
                              c.author_role === 'admin'
                                ? 'bg-teal-50 dark:bg-teal-950/30 border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-100'
                                : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200'
                            }`}
                          >
                            <div className="flex justify-between text-[10px] opacity-75 mb-0.5">
                              <span className="font-bold">{c.author_role === 'admin' ? `🛠️ ${c.author_name}` : `👤 ${c.author_name}`}</span>
                              <span>{new Date(c.created_at).toLocaleString('es-CO')}</span>
                            </div>
                            <p className="whitespace-pre-wrap">{c.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={adminCommentDrafts[tk.id] || ''}
                        onChange={e => setAdminCommentDrafts(prev => ({ ...prev, [tk.id]: e.target.value }))}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleAddAdminComment(tk.id);
                          }
                        }}
                        placeholder="Responder al cliente en el hilo..."
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs text-gray-800 dark:text-gray-200"
                      />
                      <button
                        type="button"
                        disabled={busyKey === `bug_comment_${tk.id}`}
                        onClick={() => handleAddAdminComment(tk.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" /> Responder
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CRM: Leads del Demo del Bot */}
      <DemoLeadsPanel />
    </div>
  );
};
