import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CalendarPlus,
  Check,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  Gift,
  Key,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  X
} from 'lucide-react';

interface ClaudeModelMeta {
  id: string;
  name: string;
  badge?: string;
  description?: string;
}

interface ClaudeUserRow {
  id: number;
  username: string;
  display_name: string;
  phone: string | null;
  plan_name: string;
  monthly_price: number;
  status: 'active' | 'suspended' | 'expired';
  expires_at: string | null;
  daily_message_limit: number;
  monthly_token_budget: number;
  monthly_budget_usd?: number | null;
  window_5h_budget_usd?: number | null;
  window_7d_budget_usd?: number | null;
  monthly_budget_cop?: number;
  remaining_budget_usd?: number;
  remaining_budget_cop?: number;
  budget_used_pct?: number;
  allowed_models: string[];
  max_concurrent_sessions: number;
  cli_enabled?: number | boolean;
  cli_api_key_prefix?: string | null;
  pc_bridge_online?: boolean;
  pc_bridge_hostname?: string | null;
  notes: string | null;
  created_by: string | null;
  last_login_at: string | null;
  last_login_ip: string | null;
  messages_today: number;
  tokens_month: number;
  cost_month_usd: number;
  cost_month_cop: number;
  active_sessions: number;
}

interface SummaryStats {
  totalUsers: number;
  activeUsers: number;
  messagesToday: number;
  tokensMonth: number;
  costMonthUsd: number;
  costMonthCop: number;
  monthlyRevenueCop: number;
}

function getApiUrl(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3000';
  }
  return typeof window !== 'undefined' ? window.location.origin : 'https://sheerit.co';
}

function generateClientRandomPass(len = 12): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  const arr = new Uint8Array(len);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 255);
  }
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

export const ClaudeUsersAdminTab: React.FC<{ role?: 'admin' | 'agent' | 'supervisor' }> = ({ role = 'admin' }) => {
  const [users, setUsers] = useState<ClaudeUserRow[]>([]);
  const [models, setModels] = useState<ClaudeModelMeta[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalUsers: 0,
    activeUsers: 0,
    messagesToday: 0,
    tokensMonth: 0,
    costMonthUsd: 0,
    costMonthCop: 0,
    monthlyRevenueCop: 0
  });

  // Config / API Key
  const [apiConfigured, setApiConfigured] = useState(false);
  const [maskedKey, setMaskedKey] = useState<string | null>(null);
  const [keySource, setKeySource] = useState<string>('none');
  const [defaultModel, setDefaultModel] = useState('claude-sonnet-5-6');
  const [usdToCop, setUsdToCop] = useState(3475);
  const [newApiKeyInput, setNewApiKeyInput] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [savingKey, setSavingKey] = useState(false);

  // Filters & UI
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended' | 'expired'>('all');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<'paid' | 'trial'>('paid');
  const [cDisplayName, setCDisplayName] = useState('');
  const [cUsername, setCUsername] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cPassword, setCPassword] = useState(() => generateClientRandomPass(12));
  const [cPlanName, setCPlanName] = useState('Claude Pro 60K');
  const [cPrice, setCPrice] = useState(60000);
  const [cDays, setCDays] = useState(30);
  const [cDailyLimit, setCDailyLimit] = useState(2000);
  const [cMonthlyTokens, setCMonthlyTokens] = useState(2000000);
  const [cMonthlyBudgetUsd, setCMonthlyBudgetUsd] = useState(24);
  const [cMaxSessions, setCMaxSessions] = useState(2);
  const [cAllowedModels, setCAllowedModels] = useState<string[]>([
    'claude-sonnet-5-6',
    'claude-haiku-5-5'
  ]);
  const [cCliEnabled, setCCliEnabled] = useState(true);
  const [cNotes, setCNotes] = useState('');
  const [submittingCreate, setSubmittingCreate] = useState(false);

  const openCreatePaidModal = () => {
    setCreateMode('paid');
    setCDisplayName('');
    setCUsername('');
    setCPhone('');
    setCPassword(generateClientRandomPass(12));
    setCPlanName('Claude Pro 60K');
    setCPrice(60000);
    setCDays(30);
    setCDailyLimit(2000);
    setCMonthlyTokens(2000000);
    setCMonthlyBudgetUsd(24);
    setCMaxSessions(2);
    setCAllowedModels(['claude-sonnet-5-6', 'claude-haiku-5-5']);
    setCCliEnabled(true);
    setCNotes('');
    setCreateOpen(true);
  };

  const [showCreateAdvanced, setShowCreateAdvanced] = useState(false);

  const openCreateTrialModal = () => {
    setCreateMode('trial');
    setShowCreateAdvanced(false);
    setCDisplayName('');
    setCUsername('');
    setCPhone('');
    setCPassword(generateClientRandomPass(12));
    setCPlanName('Prueba 48h ($7.3k créditos)');
    setCPrice(4000);
    setCDays(2);
    setCDailyLimit(120);
    setCMonthlyTokens(600000);
    setCMonthlyBudgetUsd(2.10);
    setCMaxSessions(1);
    setCAllowedModels(
      models.length > 0
        ? models.map((m) => m.id)
        : ['claude-sonnet-5-6', 'claude-haiku-5-5', 'claude-opus-5-6', 'claude-fable-5-2']
    );
    setCCliEnabled(true);
    setCNotes('Prueba 48h (pagó $4.000 · ~$7.300 COP en créditos, todos los modelos + CLI ON)');
    setCreateOpen(true);
  };

  // Edit Limits Modal
  const [editUser, setEditUser] = useState<ClaudeUserRow | null>(null);
  const [eDailyLimit, setEDailyLimit] = useState(2000);
  const [eMonthlyTokens, setEMonthlyTokens] = useState(2000000);
  const [eMonthlyBudgetUsd, setEMonthlyBudgetUsd] = useState(24);
  const [eWindow5hUsd, setEWindow5hUsd] = useState(3);
  const [eWindow7dUsd, setEWindow7dUsd] = useState(7.5);
  const [eMaxSessions, setEMaxSessions] = useState(2);
  const [ePrice, setEPrice] = useState(60000);
  const [eAllowedModels, setEAllowedModels] = useState<string[]>([]);
  const [eCliEnabled, setECliEnabled] = useState(true);
  const [eNotes, setENotes] = useState('');

  // Revealed Credentials Modal (after create or password reset)
  const [revealedCreds, setRevealedCreds] = useState<{
    url: string;
    username: string;
    displayName: string;
    password: string;
    planName: string;
    expiresAt: string | null;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const getHeaders = () => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('ticket_agent_token') || '') : '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cfgRes, usersRes] = await Promise.all([
        fetch(`${getApiUrl()}/api/admin/claude-workspace/config`, { headers: getHeaders() }),
        fetch(`${getApiUrl()}/api/admin/claude-workspace/users`, { headers: getHeaders() })
      ]);
      const cfgData = await cfgRes.json();
      const usersData = await usersRes.json();

      if (cfgData?.success) {
        setApiConfigured(Boolean(cfgData.configured));
        setMaskedKey(cfgData.maskedKey || null);
        setKeySource(cfgData.source || 'none');
        setDefaultModel(cfgData.defaultModel || 'claude-sonnet-5-6');
        if (Number(cfgData.usdToCop) > 0) setUsdToCop(Math.round(Number(cfgData.usdToCop)));
        if (Array.isArray(cfgData.models)) setModels(cfgData.models);
      }

      if (usersData?.success) {
        setUsers(usersData.users || []);
        if (usersData.summary) setSummary(usersData.summary);
        if (Array.isArray(usersData.models)) setModels(usersData.models);
      } else if (usersData?.message) {
        setBanner({ type: 'err', text: usersData.message });
      }
    } catch {
      setBanner({ type: 'err', text: 'Error cargando módulo Claude Workspace.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKey(true);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/claude-workspace/config`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          apiKey: newApiKeyInput.trim() || undefined,
          defaultModel
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBanner({ type: 'err', text: data?.message || 'No se pudo guardar la configuración.' });
        return;
      }
      setApiConfigured(Boolean(data.configured));
      setMaskedKey(data.maskedKey || null);
      setKeySource(data.source || 'none');
      setNewApiKeyInput('');
      setBanner({ type: 'ok', text: 'Configuración y API Key cifrada guardadas en MariaDB correctamente.' });
    } catch {
      setBanner({ type: 'err', text: 'Error de conexión guardando la API Key.' });
    } finally {
      setSavingKey(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCreate(true);
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/claude-workspace/users`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          displayName: cDisplayName.trim(),
          username: cUsername.trim(),
          phone: cPhone.trim() || null,
          password: cPassword.trim(),
          planName: cPlanName,
          monthlyPrice: cPrice,
          days: cDays,
          dailyMessageLimit: cDailyLimit,
          monthlyTokenBudget: cMonthlyTokens,
          monthlyBudgetUsd: cMonthlyBudgetUsd,
          maxConcurrentSessions: cMaxSessions,
          allowedModels: cAllowedModels,
          cliEnabled: cCliEnabled,
          notes: cNotes.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBanner({ type: 'err', text: data?.message || 'No se pudo crear el usuario.' });
        return;
      }

      setCreateOpen(false);
      setRevealedCreds(data.credentials);
      setCDisplayName('');
      setCUsername('');
      setCPhone('');
      setCPassword(generateClientRandomPass(12));
      setCNotes('');
      setBanner({ type: 'ok', text: `Usuario ${data.credentials.username} creado en MariaDB.` });
      loadAll();
    } catch {
      setBanner({ type: 'err', text: 'Error de conexión creando usuario.' });
    } finally {
      setSubmittingCreate(false);
    }
  };

  const patchUser = async (id: number, payload: Record<string, any>, successMsg: string) => {
    setBanner(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/claude-workspace/users/${id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setBanner({ type: 'err', text: data?.message || 'No se pudo actualizar.' });
        return null;
      }
      setBanner({ type: 'ok', text: successMsg });
      await loadAll();
      return data;
    } catch {
      setBanner({ type: 'err', text: 'Error de conexión.' });
      return null;
    }
  };

  const handleResetPassword = async (u: ClaudeUserRow) => {
    const res = await patchUser(u.id, { resetPassword: true }, `Clave rotada para ${u.username} (sesiones previas revocadas).`);
    if (res?.rotatedPassword) {
      setRevealedCreds({
        url: 'https://sheerit.co/claude',
        username: u.username,
        displayName: u.display_name,
        password: res.rotatedPassword,
        planName: u.plan_name,
        expiresAt: u.expires_at
      });
    }
  };

  const handleRevokeSessions = async (u: ClaudeUserRow) => {
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/claude-workspace/users/${u.id}/revoke-sessions`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (data?.success) {
        setBanner({ type: 'ok', text: `Se cerraron ${data.revokedCount || 0} sesión(es) de ${u.username}.` });
        loadAll();
      }
    } catch {}
  };

  const handleDeleteUser = async (u: ClaudeUserRow) => {
    if (!window.confirm(`¿Eliminar permanentemente a "${u.display_name}" (${u.username}) y todos sus chats?`)) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/claude-workspace/users/${u.id}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      const data = await res.json();
      if (data?.success) {
        setBanner({ type: 'ok', text: `Usuario ${u.username} eliminado.` });
        loadAll();
      }
    } catch {}
  };

  const openEditModal = (u: ClaudeUserRow) => {
    setEditUser(u);
    setEDailyLimit(u.daily_message_limit);
    setEMonthlyTokens(u.monthly_token_budget);
    const resolvedMonth =
      u.monthly_budget_usd && u.monthly_budget_usd > 0
        ? u.monthly_budget_usd
        : (u.monthly_price <= 60000 ? 24 : Number((u.monthly_price / usdToCop).toFixed(2)));
    setEMonthlyBudgetUsd(resolvedMonth);
    setEWindow5hUsd(
      u.window_5h_budget_usd && u.window_5h_budget_usd > 0
        ? u.window_5h_budget_usd
        : Math.min(resolvedMonth, 3)
    );
    setEWindow7dUsd(
      u.window_7d_budget_usd && u.window_7d_budget_usd > 0
        ? u.window_7d_budget_usd
        : Math.min(resolvedMonth, 7.5)
    );
    setEMaxSessions(u.max_concurrent_sessions);
    setEPrice(u.monthly_price);
    setEAllowedModels(u.allowed_models || []);
    setECliEnabled(u.cli_enabled === undefined ? true : Boolean(Number(u.cli_enabled)));
    setENotes(u.notes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    await patchUser(
      editUser.id,
      {
        dailyMessageLimit: eDailyLimit,
        monthlyTokenBudget: eMonthlyTokens,
        monthlyBudgetUsd: eMonthlyBudgetUsd,
        window5hBudgetUsd: eWindow5hUsd,
        window7dBudgetUsd: eWindow7dUsd,
        maxConcurrentSessions: eMaxSessions,
        monthlyPrice: ePrice,
        allowedModels: eAllowedModels,
        cliEnabled: eCliEnabled,
        notes: eNotes
      },
      `Límites y plan de ${editUser.username} actualizados.`
    );
    setEditUser(null);
  };

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.display_name.toLowerCase().includes(q) ||
        (u.phone || '').includes(q)
      );
    });
  }, [users, searchTerm, statusFilter]);

  const copyWhatsAppWelcome = () => {
    if (!revealedCreds) return;
    const expStr = revealedCreds.expiresAt
      ? new Date(revealedCreds.expiresAt).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
      : '30 días';
    const isTrial = revealedCreds.planName.toLowerCase().includes('prueba');
    const msg = isTrial
      ? `🎁 *Prueba Gratis Activada — Claude Workspace (Sheerit)*\n\n` +
        `Hola ${revealedCreds.displayName}! 👋 Ya quedó listo tu acceso de prueba por *48 horas* con *$4.000 COP en créditos gratis* (Claude Sonnet 5.5 + Haiku 5.5):\n\n` +
        `🔗 *Ingresa aquí:* ${revealedCreds.url}\n` +
        `👤 *Usuario:* \`${revealedCreds.username}\`\n` +
        `🔑 *Contraseña:* \`${revealedCreds.password}\`\n` +
        `📅 *Vigencia hasta:* ${expStr}\n\n` +
        `💡 Si te gusta y quieres pasarlo al plan mensual ($60.000 COP con $120.000 COP en créditos reales + conexión a tu PC/CLI), nos avisas y activamos el mes completo en este mismo usuario sin perder tus chats.`
      : `✨ *Acceso Activado — ${revealedCreds.planName} (Sheerit)*\n\n` +
        `Hola ${revealedCreds.displayName}! 👋 Ya quedó listo tu acceso privado a *Claude Workspace*:\n\n` +
        `🔗 *Ingresa aquí:* ${revealedCreds.url}\n` +
        `👤 *Usuario:* \`${revealedCreds.username}\`\n` +
        `🔑 *Contraseña:* \`${revealedCreds.password}\`\n` +
        `📅 *Vigencia hasta:* ${expStr}\n\n` +
        `💡 Desde el panel izquierdo puedes cambiar tu clave cuando quieras. ¡Disfrútalo!`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  const modalInputClass =
    'w-full px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 outline-none focus:ring-2 focus:ring-[#d97757]/70 focus:border-[#d97757] [color-scheme:light] dark:[color-scheme:dark]';
  const modalLabelClass = 'block font-bold mb-1 text-gray-700 dark:text-gray-200';
  const modalCloseBtnClass =
    'p-1.5 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer';
  const modelPillClass = (checked: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
      checked
        ? 'bg-[#d97757]/15 border-[#d97757] text-[#b45334] dark:text-[#f3a68c]'
        : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-gray-300 dark:hover:border-gray-600'
    }`;

  return (
    <div className="space-y-6 text-gray-900 dark:text-gray-100">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#1f1e1b] via-[#2b2622] to-[#3a261e] rounded-2xl p-6 text-white shadow-lg border border-[#d97757]/30 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d97757]/20 border border-[#d97757]/40 text-[#f3a68c] text-xs font-extrabold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>CLAUDE WORKSPACE · $60.000 COP/MES · $120.000 EN CRÉDITOS</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Gestión de Usuarios y Seguridad · sheerit.co/claude
          </h2>
          <p className="text-xs text-gray-300 mt-1">
            Crea usuarios con contraseña bcrypt en MariaDB, controla dispositivos simultáneos, límites de consumo y llave API de Anthropic cifrada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/claude"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold border border-white/15 transition-all"
          >
            Abrir /claude ↗
          </a>
          <button
            type="button"
            onClick={openCreateTrialModal}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
            title="Crear cuenta demo de 48 horas con $4.000 COP en créditos ($0.95 USD)"
          >
            <Gift className="w-4 h-4" />
            Crear Prueba ($4k · 48h)
          </button>
          <button
            type="button"
            onClick={openCreatePaidModal}
            className="px-4 py-2.5 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Crear Usuario ($60k)
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            banner.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700 shadow-sm">
          <div className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#d97757]" /> Usuarios Activos
          </div>
          <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
            {summary.activeUsers} <span className="text-xs font-semibold text-gray-400">/ {summary.totalUsers}</span>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700 shadow-sm">
          <div className="text-[11px] font-bold text-gray-400 uppercase">Ingresos Recurrentes</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            ${summary.monthlyRevenueCop.toLocaleString('es-CO')}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700 shadow-sm">
          <div className="text-[11px] font-bold text-gray-400 uppercase">Mensajes Hoy / Tokens Mes</div>
          <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
            {summary.messagesToday} msgs · {Math.round(summary.tokensMonth / 1000)}k tok
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-700 shadow-sm">
          <div className="text-[11px] font-bold text-gray-400 uppercase">Costo API Real (Mes)</div>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            ${summary.costMonthUsd} USD <span className="text-xs text-gray-400">(${summary.costMonthCop.toLocaleString('es-CO')} COP)</span>
          </div>
        </div>
      </div>

      {/* Anthropic API Key Configuration (Admin principal únicamente) */}
      {role === 'admin' && (
        <form
          onSubmit={handleSaveApiKey}
          className="bg-white dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Shield className={`w-5 h-5 ${apiConfigured ? 'text-emerald-500' : 'text-amber-500'}`} />
              <div>
                <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                  Llave API de Anthropic (Cifrada AES-256-GCM en MariaDB)
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {apiConfigured
                    ? `✅ Configurada (${maskedKey || 'oculta'} · origen: ${keySource.toUpperCase()})`
                    : '⚠️ Pendiente de configurar: pega tu llave sk-ant-... cuando la tengas lista.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">
                {apiConfigured ? 'Reemplazar API Key de Anthropic (opcional)' : 'Pegar API Key de Anthropic'}
              </label>
              <div className="relative">
                <input
                  type={showApiKeyInput ? 'text' : 'password'}
                  value={newApiKeyInput}
                  onChange={(e) => setNewApiKeyInput(e.target.value)}
                  placeholder="sk-ant-api03-..."
                  className="w-full pl-3 pr-10 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 text-xs font-mono outline-none focus:ring-2 focus:ring-[#d97757]"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 cursor-pointer"
                >
                  {showApiKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">Modelo por Defecto</label>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#d97757] [color-scheme:light] dark:[color-scheme:dark]"
              >
                {(models.length > 0 ? models : [
                  { id: 'claude-sonnet-5-6', name: 'Claude Sonnet 5.6' },
                  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
                  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
                  { id: 'claude-fable-5-2', name: 'Claude Fable 5.2' }
                ]).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingKey}
                className="w-full py-2.5 px-4 rounded-xl bg-gray-900 dark:bg-[#d97757] hover:opacity-90 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {savingKey ? 'Guardando...' : 'Guardar Config'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Users Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="p-4 border-b dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por usuario, nombre o WhatsApp..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 text-xs outline-none focus:ring-2 focus:ring-[#d97757]"
            />
          </div>

          <div className="flex items-center gap-2">
            {(['all', 'active', 'suspended', 'expired'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#d97757] text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                }`}
              >
                {st === 'all' ? 'Todos' : st === 'active' ? 'Activos' : st === 'suspended' ? 'Suspendidos' : 'Vencidos'}
              </button>
            ))}
            <button
              type="button"
              onClick={loadAll}
              className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 cursor-pointer"
              title="Recargar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 text-[10px] uppercase text-gray-500 dark:text-gray-400">
                <th className="py-3 px-4 font-extrabold">Cliente / Usuario</th>
                <th className="py-3 px-3 font-extrabold">Estado y Vencimiento</th>
                <th className="py-3 px-3 font-extrabold">Consumo Hoy / Mes</th>
                <th className="py-3 px-3 font-extrabold">Costo API</th>
                <th className="py-3 px-3 font-extrabold">Sesiones</th>
                <th className="py-3 px-4 font-extrabold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-gray-400 italic">
                    {loading ? 'Cargando usuarios...' : 'No hay usuarios registrados todavía. Crea el primero con el botón superior.'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const expLabel = u.expires_at
                    ? new Date(u.expires_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })
                    : 'Sin fecha';
                  const statusBadge =
                    u.status === 'active'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : u.status === 'suspended'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300';

                  return (
                    <tr key={u.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-700/40">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-gray-900 dark:text-white">{u.display_name}</div>
                        <div className="font-mono text-[11px] text-[#d97757]">{u.username}</div>
                        <div className="text-[10px] text-gray-400">
                          {u.plan_name} (${Number(u.monthly_price).toLocaleString('es-CO')}) {u.phone ? `· ${u.phone}` : ''}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              Number(u.cli_enabled ?? 1) === 1
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                                : 'bg-gray-500/15 text-gray-500 dark:text-gray-400'
                            }`}
                          >
                            {Number(u.cli_enabled ?? 1) === 1 ? 'CLI / PC ON' : 'CLI / PC OFF'}
                          </span>
                          {u.pc_bridge_online && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[9px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              {u.pc_bridge_hostname || 'PC en línea'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${statusBadge}`}>
                          {u.status}
                        </span>
                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">Vence: {expLabel}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900 dark:text-gray-100">
                          Hoy: {u.messages_today} / {u.daily_message_limit}
                        </div>
                        <div className="text-[11px] text-gray-400">
                          {Math.round(u.tokens_month / 1000)}k tok · {u.allowed_models?.length || 4} modelos
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <div className="text-gray-900 dark:text-gray-100">
                          ${u.cost_month_usd.toFixed(2)} / ${(u.monthly_budget_usd ?? 24).toFixed(2)} USD
                        </div>
                        <div className="text-[10px] text-gray-400">
                          ${u.cost_month_cop.toLocaleString('es-CO')} COP ({u.budget_used_pct ?? 0}%)
                        </div>
                      </td>
                      <td className="py-3 px-3 text-gray-900 dark:text-gray-100">
                        <span className="font-bold">{u.active_sessions}</span> / {u.max_concurrent_sessions}
                        {u.last_login_ip && <div className="text-[10px] text-gray-400 font-mono">{u.last_login_ip}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              patchUser(
                                u.id,
                                { cliEnabled: Number(u.cli_enabled ?? 1) !== 1 },
                                `CLI / Puente PC ${Number(u.cli_enabled ?? 1) === 1 ? 'deshabilitado' : 'habilitado'} para ${u.username}.`
                              )
                            }
                            title="Habilitar o deshabilitar Claude Code CLI y Puente PC"
                            className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                              Number(u.cli_enabled ?? 1) === 1
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 hover:bg-sky-500/25'
                                : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:opacity-80'
                            }`}
                          >
                            {Number(u.cli_enabled ?? 1) === 1 ? 'CLI ON' : 'CLI OFF'}
                          </button>
                          {(Number(u.monthly_price) === 0 || (u.plan_name || '').toLowerCase().includes('prueba')) && (
                            <button
                              type="button"
                              onClick={() =>
                                patchUser(
                                  u.id,
                                  {
                                    planName: 'Claude Pro 60K',
                                    monthlyPrice: 60000,
                                    monthlyBudgetUsd: 24,
                                    window5hBudgetUsd: 3,
                                    window7dBudgetUsd: 7.5,
                                    dailyMessageLimit: 2000,
                                    monthlyTokenBudget: 2000000,
                                    maxConcurrentSessions: 2,
                                    cliEnabled: true,
                                    extendDays: 30,
                                    status: 'active'
                                  },
                                  `🎉 ${u.username} actualizado a Plan $60k ($100k créditos · +30 días · CLI ON).`
                                )
                              }
                              title="Convertir esta prueba gratis al Plan completo de $60.000 COP (+30 días, $120k en créditos reales, CLI ON)"
                              className="px-2 py-1 rounded-lg bg-[#d97757]/15 text-[#d97757] font-black hover:bg-[#d97757]/25 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" /> Activar $60k
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => patchUser(u.id, { extendDays: 30 }, `${u.username} renovado +30 días.`)}
                            title="Renovar +30 días"
                            className="px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 font-bold hover:bg-emerald-500/20 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" /> +30d
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchUser(
                                u.id,
                                { status: u.status === 'active' ? 'suspended' : 'active' },
                                `${u.username} marcado como ${u.status === 'active' ? 'suspended' : 'active'}.`
                              )
                            }
                            className="px-2 py-1 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-300 font-bold hover:bg-amber-500/20 cursor-pointer"
                          >
                            {u.status === 'active' ? 'Suspender' : 'Activar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPassword(u)}
                            title="Generar nueva clave y cerrar sesiones"
                            className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevokeSessions(u)}
                            title="Cerrar todas sus sesiones activas"
                            className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-300 hover:bg-purple-500/20 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            title="Editar límites y modelos"
                            className="p-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            title="Eliminar usuario"
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-lg bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-gray-900 dark:text-white">
                {createMode === 'trial'
                  ? '🎁 Crear Prueba 48h (~$7.300 COP en créditos)'
                  : 'Crear Usuario Claude Workspace'}
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className={modalCloseBtnClass}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className={modalLabelClass}>Nombre del cliente *</label>
                <input
                  type="text"
                  required
                  value={cDisplayName}
                  onChange={(e) => setCDisplayName(e.target.value)}
                  placeholder="Ej: Andrés Gómez"
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Usuario / Correo de acceso *</label>
                <input
                  type="text"
                  required
                  value={cUsername}
                  onChange={(e) => setCUsername(e.target.value)}
                  placeholder="ej. andres.gomez"
                  className={`${modalInputClass} font-mono`}
                />
              </div>
              <div>
                <label className={modalLabelClass}>WhatsApp (opcional)</label>
                <input
                  type="text"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  placeholder="573001234567"
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Contraseña (bcrypt en BD)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={cPassword}
                    onChange={(e) => setCPassword(e.target.value)}
                    className={`flex-1 ${modalInputClass} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setCPassword(generateClientRandomPass(12))}
                    className="px-2.5 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-100 font-bold transition-colors cursor-pointer"
                    title="Generar clave aleatoria"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 text-[11px] text-gray-600 dark:text-gray-300">
              <span>
                {createMode === 'trial'
                  ? `Preset: ${cDays} días · $${Math.round(cMonthlyBudgetUsd * usdToCop).toLocaleString('es-CO')} COP · ${cAllowedModels.length} modelos · CLI ${cCliEnabled ? 'ON' : 'OFF'}`
                  : `Preset: ${cDays} días · $${cPrice.toLocaleString('es-CO')} COP · ${cAllowedModels.length} modelos`}
              </span>
              <button
                type="button"
                onClick={() => setShowCreateAdvanced((v) => !v)}
                className="font-bold text-[#d97757] hover:underline whitespace-nowrap cursor-pointer"
              >
                {showCreateAdvanced ? 'Ocultar avanzadas ▲' : '⚙️ Opciones avanzadas ▼'}
              </button>
            </div>

            {showCreateAdvanced && (
            <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className={modalLabelClass}>Plan</label>
                <input
                  type="text"
                  value={cPlanName}
                  onChange={(e) => setCPlanName(e.target.value)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Precio mensual (COP)</label>
                <input
                  type="number"
                  min={0}
                  value={cPrice}
                  onChange={(e) => {
                    const nextPrice = Math.max(0, parseInt(e.target.value, 10) || 0);
                    setCPrice(nextPrice);
                    if (nextPrice > 0) {
                      setCMonthlyBudgetUsd(nextPrice <= 60000 ? 24 : Number((nextPrice / usdToCop).toFixed(2)));
                    }
                  }}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>
                  Saldo (USD · ~${Math.round(cMonthlyBudgetUsd * usdToCop).toLocaleString('es-CO')} COP)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  value={cMonthlyBudgetUsd}
                  onChange={(e) => setCMonthlyBudgetUsd(parseFloat(e.target.value) || 0.95)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Días de vigencia</label>
                <input
                  type="number"
                  value={cDays}
                  onChange={(e) => setCDays(parseInt(e.target.value, 10) || 30)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Sesiones simultáneas máx.</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={cMaxSessions}
                  onChange={(e) => setCMaxSessions(parseInt(e.target.value, 10) || 2)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Límite mensajes / día (anti-abuso)</label>
                <input
                  type="number"
                  value={cDailyLimit}
                  onChange={(e) => setCDailyLimit(parseInt(e.target.value, 10) || 300)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Referencia tokens / mes</label>
                <input
                  type="number"
                  step={100000}
                  value={cMonthlyTokens}
                  onChange={(e) => setCMonthlyTokens(parseInt(e.target.value, 10) || 2000000)}
                  className={modalInputClass}
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-bold mb-1.5 text-gray-700 dark:text-gray-200">
                Modelos permitidos <span className="font-normal text-gray-500 dark:text-gray-400">(por defecto: Sonnet 5.5 + Haiku 5.5)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {models.map((m) => {
                  const checked = cAllowedModels.includes(m.id);
                  return (
                    <label key={m.id} className={modelPillClass(checked)}>
                      <input
                        type="checkbox"
                        checked={checked}
                        className="accent-[#d97757]"
                        onChange={(e) =>
                          setCAllowedModels((prev) =>
                            e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id)
                          )
                        }
                      />
                      <span>{m.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="text-xs">
              <label className={modelPillClass(cCliEnabled)}>
                <input
                  type="checkbox"
                  checked={cCliEnabled}
                  className="accent-[#d97757]"
                  onChange={(e) => setCCliEnabled(e.target.checked)}
                />
                <span>Habilitar Claude Code CLI + Puente PC (recomendado OFF en pruebas)</span>
              </label>
            </div>

            <div className="text-xs">
              <label className={modalLabelClass}>Notas internas</label>
              <input
                type="text"
                value={cNotes}
                onChange={(e) => setCNotes(e.target.value)}
                placeholder="Ej. Pagó Nequi el 7 dic"
                className={modalInputClass}
              />
            </div>
            </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingCreate}
                className={`px-5 py-2 rounded-xl text-white text-xs font-black cursor-pointer disabled:opacity-50 ${
                  createMode === 'trial'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-[#d97757] hover:bg-[#c86646]'
                }`}
              >
                {submittingCreate
                  ? 'Creando...'
                  : createMode === 'trial'
                    ? 'Crear Prueba (48h · $7.3k)'
                    : 'Crear y Generar Acceso'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900 dark:text-white">Editar límites · {editUser.username}</h3>
              <button type="button" onClick={() => setEditUser(null)} className={modalCloseBtnClass}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={modalLabelClass}>Mensajes / día</label>
                <input
                  type="number"
                  value={eDailyLimit}
                  onChange={(e) => setEDailyLimit(parseInt(e.target.value, 10) || 300)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>
                  Saldo (USD · ~${Math.round(eMonthlyBudgetUsd * usdToCop).toLocaleString('es-CO')} COP)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.10"
                  value={eMonthlyBudgetUsd}
                  onChange={(e) => setEMonthlyBudgetUsd(parseFloat(e.target.value) || 0.95)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Sesiones simultáneas</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={eMaxSessions}
                  onChange={(e) => setEMaxSessions(parseInt(e.target.value, 10) || 2)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>Precio COP</label>
                <input
                  type="number"
                  min={0}
                  value={ePrice}
                  onChange={(e) => {
                    const nextPrice = Math.max(0, parseInt(e.target.value, 10) || 0);
                    setEPrice(nextPrice);
                    if (nextPrice > 0) {
                      setEMonthlyBudgetUsd(nextPrice <= 60000 ? 24 : Number((nextPrice / usdToCop).toFixed(2)));
                    }
                  }}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>
                  Ventana 5h (USD · ~${Math.round(eWindow5hUsd * usdToCop).toLocaleString('es-CO')})
                </label>
                <input
                  type="number"
                  step="0.10"
                  min="0.10"
                  value={eWindow5hUsd}
                  onChange={(e) => setEWindow5hUsd(parseFloat(e.target.value) || 3)}
                  className={modalInputClass}
                />
              </div>
              <div>
                <label className={modalLabelClass}>
                  Ventana 7d (USD · ~${Math.round(eWindow7dUsd * usdToCop).toLocaleString('es-CO')})
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0.10"
                  value={eWindow7dUsd}
                  onChange={(e) => setEWindow7dUsd(parseFloat(e.target.value) || 7.5)}
                  className={modalInputClass}
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1.5 text-gray-700 dark:text-gray-200">Modelos permitidos</label>
              <div className="flex flex-wrap gap-2">
                {models.map((m) => {
                  const checked = eAllowedModels.includes(m.id);
                  return (
                    <label key={m.id} className={modelPillClass(checked)}>
                      <input
                        type="checkbox"
                        checked={checked}
                        className="accent-[#d97757]"
                        onChange={(e) =>
                          setEAllowedModels((prev) =>
                            e.target.checked ? [...prev, m.id] : prev.filter((x) => x !== m.id)
                          )
                        }
                      />
                      <span>{m.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <label className={modelPillClass(eCliEnabled)}>
              <input
                type="checkbox"
                checked={eCliEnabled}
                className="accent-[#d97757]"
                onChange={(e) => setECliEnabled(e.target.checked)}
              />
              <span>Habilitar Claude Code CLI + Puente PC (llave sk-sheerit-...)</span>
            </label>
            <div>
              <label className={modalLabelClass}>Notas</label>
              <input
                type="text"
                value={eNotes}
                onChange={(e) => setENotes(e.target.value)}
                className={modalInputClass}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="px-4 py-2 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#d97757] hover:bg-[#c86646] text-white font-black transition-colors cursor-pointer">
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Revealed Credentials Modal */}
      {revealedCreds && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-800 rounded-2xl border border-emerald-400/50 text-gray-900 dark:text-gray-100 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                ✅ Credenciales Listas (se muestran una sola vez)
              </h3>
              <button type="button" onClick={() => setRevealedCreds(null)} className={modalCloseBtnClass}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 text-xs font-mono space-y-1.5">
              <div><span className="text-gray-500 dark:text-gray-400">URL:</span> {revealedCreds.url}</div>
              <div><span className="text-gray-500 dark:text-gray-400">Usuario:</span> {revealedCreds.username}</div>
              <div><span className="text-gray-500 dark:text-gray-400">Clave:</span> {revealedCreds.password}</div>
            </div>

            <button
              type="button"
              onClick={copyWhatsAppWelcome}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedCreds ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCreds ? '¡Mensaje copiado!' : 'Copiar mensaje de acceso para WhatsApp'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
