import { useState, useEffect, useRef, useMemo } from 'react';
import { Save, Plus, Trash2, LogOut, Database, Tv, LifeBuoy, TrendingUp, Calculator, MessageSquare, Key, Mail, Shield, AlertCircle, Clock, Send, CreditCard, Radio, FileText, Smartphone, Settings, Cpu, ShoppingBag, Globe, Bot, Moon, Sun, Power, Layers, Bell, Award, UserCheck, ShieldAlert, CheckCircle2, XCircle, Brain, Eye, Activity, Sparkles, Search, Command, X, ExternalLink, Archive, Wallet } from 'lucide-react';
import { ClientsView } from './ClientsView';
import { DataStudioView } from './DataStudioView';
import { HistoricalRescueView } from './HistoricalRescueView';
import { NetflixMatchView } from './NetflixMatchView';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { AddSaleForm } from './AddSaleForm';
import { TicketsView } from './TicketsView';
import { GptAccountsView } from './GptAccountsView';
import { ManagedEmailsView } from './ManagedEmailsView';
import { ProviderEmailsView } from './ProviderEmailsView';
import { InventoryAccountsView } from './InventoryAccountsView';
import { AvailabilityView } from './AvailabilityView';
import { AccountAlertsView } from './AccountAlertsView';
import { SupportScheduleView } from './SupportScheduleView';
import { AgentScheduleView } from './AgentScheduleView';
import { PaymentConfigView } from './PaymentConfigView';
import { StreamingView } from './StreamingView';
import { PoliciesView } from './PoliciesView';
import ConnectionView from './ConnectionView';
import PromptsConfigView from './PromptsConfigView';
import RpaAutomatorView from './RpaAutomatorView';
import { WebSalesView } from './WebSalesView';
import { AccountingView } from './AccountingView';
import { PersonalExpensesView } from './PersonalExpensesView';
import { SaasBotsAdminTab } from './SaasBotsAdminTab';
import { ClaudeUsersAdminTab } from './ClaudeUsersAdminTab';
import { RemindersView } from './RemindersView';
import { AIPanelAssistant } from './AIPanelAssistant';
import { ErrorBoundary } from './ErrorBoundary';
import { OtpLogsModal } from './OtpLogsModal';
import { isDemoMode, disableDemoMode } from '../utils/demoMode';

interface Step {
  text: string;
}

interface Issue {
  id: string;
  title: string;
  image: string;
  whatsappMessage: string;
  steps: Step[];
}

interface SupportPlatform {
  id: string;
  name: string;
  logo: string;
  issues: Issue[];
}

interface AdminSupportProps {
  agentEmail: string;
  agentName: string;
  adminPassword?: string;
  onLogout: () => void;
}

export function AdminSupport({ agentEmail, agentName, adminPassword = 'admin123', onLogout }: AdminSupportProps) {
  const [data, setData] = useState<SupportPlatform[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const getApiUrl = () => {
    return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'http://localhost:3000'
      : window.location.origin;
  };

  const logAuditAction = async (action: string, details: any) => {
    try {
      const email = localStorage.getItem('ticket_agent_email') || agentEmail || 'unknown';
      const name = localStorage.getItem('ticket_agent_name') || agentName || 'unknown';
      const apiUrl = getApiUrl();
      await fetch(`${apiUrl}/api/admin/audit-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentEmail: email, agentName: name, action, details })
      });
    } catch (e) {
      console.error("Failed to write frontend audit log:", e);
    }
  };
  type AdminTabId = 'support' | 'db' | 'studio' | 'historical_rescue' | 'netflix' | 'stats' | 'sales' | 'tickets' | 'gpt' | 'emails' | 'inventory' | 'availability' | 'alerts' | 'schedule' | 'payments' | 'streaming' | 'policies' | 'whatsapp' | 'prompts' | 'rpa' | 'web_sales' | 'accounting' | 'reminders' | 'saas_bots' | 'claude_users' | 'personal_expenses';
  type AccountingSubView = 'excel' | 'projections' | 'real' | 'payments' | 'refunds' | 'saas';
  type NavGroupId = 'operacion' | 'stock' | 'finanzas' | 'bots' | 'equipo' | 'datos';

  interface NavItem {
    id: string;
    label: string;
    groupId: NavGroupId;
    keywords: string[];
    icon: any;
    adminOnly?: boolean;
    ownerOnly?: boolean;
    kind: 'tab' | 'modal_otp' | 'modal_evals' | 'external' | 'accounting_subview';
    tabId?: AdminTabId;
    accountingView?: AccountingSubView;
    href?: string;
    accentClass?: string;
  }

  interface NavGroup {
    id: NavGroupId;
    label: string;
    icon: any;
    items: NavItem[];
  }

  const [activeTab, setActiveTab] = useState<AdminTabId>('tickets');
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(new Set(['tickets']));
  const [accountingTargetView, setAccountingTargetView] = useState<AccountingSubView | undefined>(undefined);
  const [accountingViewTrigger, setAccountingViewTrigger] = useState(0);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [quickSearchIndex, setQuickSearchIndex] = useState(0);
  const quickSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [recentNavIds, setRecentNavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('admin_recent_nav_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setVisitedTabs(prev => {
      if (prev.has(activeTab)) return prev;
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }, [activeTab]);

  useEffect(() => {
    const handleNavigateAdminTab = (e: Event) => {
      const customEvent = e as CustomEvent<AdminTabId>;
      if (customEvent.detail) {
        setActiveTab(customEvent.detail);
      }
    };
    window.addEventListener('sheerit:navigate-admin-tab', handleNavigateAdminTab);
    return () => {
      window.removeEventListener('sheerit:navigate-admin-tab', handleNavigateAdminTab);
    };
  }, []);
  const [activePaymentsSubTab, setActivePaymentsSubTab] = useState<'calendar' | 'payroll'>('calendar');
  const [searchQuery, setSearchQuery] = useState('');
  const [externalQueryDate, setExternalQueryDate] = useState<string | undefined>(undefined);
  const [isOtpLogsModalOpen, setIsOtpLogsModalOpen] = useState(false);

  // Evaluaciones de asesores y filtro de contratación
  const [evaluationsList, setEvaluationsList] = useState<any[]>([]);
  const [isEvaluationsModalOpen, setIsEvaluationsModalOpen] = useState(false);
  const [selectedEvaluationForDetail, setSelectedEvaluationForDetail] = useState<any | null>(null);
  const [loadingEvaluations, setLoadingEvaluations] = useState(false);

  const fetchEvaluations = async () => {
    setLoadingEvaluations(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/advisor-evaluations`);
      const data = await res.json();
      if (data && data.success) {
        setEvaluationsList(data.evaluations || []);
      }
    } catch (e) {
      console.error("Error al obtener evaluaciones:", e);
    } finally {
      setLoadingEvaluations(false);
    }
  };


  // Platforms to recycle logos from
  const availableLogos = [
    { name: 'Netflix', url: '/img/Netflix_Logo.png' },
    { name: 'Disney+', url: '/img/Disney_Logo.png' },
    { name: 'Max (HBO)', url: '/img/HBO_Max_Logo.png' },
    { name: 'Prime Video', url: '/img/prime_video.png' },
    { name: 'Spotify', url: '/img/Spotify_Logo.png' },
    { name: 'YouTube', url: '/img/youtube.webp.png' },
    { name: 'Paramount+', url: '/img/Paramount_Logo.png' },
    { name: 'Crunchyroll', url: '/img/Crunchyroll_Logo.png' },
    { name: 'Gamepass', url: '/img/Gamepass_logo.png' },
    { name: 'Gemini', url: '/img/Gemini_Advanced_logo.png' },
    { name: 'ViX', url: '/img/ViX_Logo.png' },
    { name: 'GPT', url: '/img/GPT_logo.png' }
  ];

  const [role, setRole] = useState<'admin' | 'agent' | 'supervisor'>(() => {
    return agentEmail.trim().toLowerCase() === 'estebanavila182@outlook.com' ? 'admin' : 'agent';
  });
  const isAdminOrSupervisor = role === 'admin' || role === 'supervisor';
  const isStrictOwner = agentEmail.trim().toLowerCase() === 'estebanavila182@outlook.com';

  useEffect(() => {
    const fetchRole = async () => {
      try {
        const apiUrl = getApiUrl();
        const res = await fetch(`${apiUrl}/api/admin/agent-role?email=${encodeURIComponent(agentEmail)}`);
        const json = await res.json();
        if (json.success) {
          setRole(json.role);
        }
      } catch (err) {
        console.error('Error fetching agent role:', err);
      }
    };
    fetchRole();
  }, [agentEmail]);

  const [botSleeping, setBotSleeping] = useState<boolean | null>(null);
  const [botToggling, setBotToggling] = useState(false);

  // Aviso de cambio de clave cuando el usuario aún usa la contraseña heredada (needsPasswordSetup)
  const [showPwdBanner, setShowPwdBanner] = useState<boolean>(() => {
    try { return localStorage.getItem('ticket_needs_password_change') === '1'; } catch { return false; }
  });
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdStatus, setPwdStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdStatus(null);
    if (!curPwd.trim() || newPwd.trim().length < 6) {
      setPwdStatus({ type: 'err', text: 'La nueva clave debe tener al menos 6 caracteres.' });
      return;
    }
    if (newPwd.trim() !== confirmPwd.trim()) {
      setPwdStatus({ type: 'err', text: 'Las nuevas contraseñas no coinciden.' });
      return;
    }
    setPwdSaving(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/change-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: agentEmail, currentPassword: curPwd.trim(), newPassword: newPwd.trim() })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPwdStatus({ type: 'err', text: json.message || 'No se pudo actualizar la contraseña.' });
        return;
      }
      localStorage.removeItem('ticket_needs_password_change');
      setShowPwdBanner(false);
      setPwdStatus({ type: 'ok', text: '¡Contraseña actualizada exitosamente!' });
      setCurPwd(''); setNewPwd(''); setConfirmPwd('');
      setTimeout(() => { setShowPwdModal(false); setPwdStatus(null); }, 1200);
    } catch {
      setPwdStatus({ type: 'err', text: 'Error de red al actualizar la contraseña.' });
    } finally {
      setPwdSaving(false);
    }
  };

  // Regla 1 & 2 de horarios: bloqueo si falta semana actual/próxima (dom >= 18:00 COT) + solicitudes < 24h
  const [scheduleGate, setScheduleGate] = useState<{ requiresBlock: boolean; targetWeekStart: string | null; reason: string | null }>({
    requiresBlock: false,
    targetWeekStart: null,
    reason: null
  });
  const [pendingScheduleRequests, setPendingScheduleRequests] = useState<any[]>([]);

  const checkScheduleGateAndRequests = async () => {
    try {
      const apiUrl = getApiUrl();
      if (role !== 'admin' && agentEmail) {
        const res = await fetch(`${apiUrl}/api/admin/schedules/gate-status?email=${encodeURIComponent(agentEmail)}`);
        const json = await res.json();
        if (json?.success) {
          setScheduleGate({
            requiresBlock: Boolean(json.requiresBlock),
            targetWeekStart: json.targetWeekStart || null,
            reason: json.reason || null
          });
        }
      } else if (role === 'admin') {
        setScheduleGate({ requiresBlock: false, targetWeekStart: null, reason: null });
        const reqRes = await fetch(`${apiUrl}/api/admin/schedules/change-requests?status=pending`);
        const reqJson = await reqRes.json();
        if (reqJson?.success && Array.isArray(reqJson.requests)) {
          setPendingScheduleRequests(reqJson.requests);
        }
      }
    } catch { }
  };

  useEffect(() => {
    checkScheduleGateAndRequests();
    const timer = setInterval(checkScheduleGateAndRequests, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [agentEmail, role]);

  const handleDecideScheduleRequest = async (id: number, action: 'approve' | 'reject') => {
    try {
      const apiUrl = getApiUrl();
      const token = localStorage.getItem('ticket_agent_token') || '';
      const res = await fetch(`${apiUrl}/api/admin/schedules/change-requests/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ id, action })
      });
      const json = await res.json();
      if (json?.success) {
        setPendingScheduleRequests(prev => prev.filter(r => r.id !== id));
      } else {
        alert(json?.message || 'Error procesando solicitud');
      }
    } catch {
      alert('Error de red procesando solicitud');
    }
  };

  useEffect(() => {
    const fetchBotStatus = async () => {
      try {
        const apiUrl = getApiUrl();
        const res = await fetch(`${apiUrl}/api/admin/bot/status`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setBotSleeping(data.isSleeping);
          }
        }
      } catch (e) { }
    };
    fetchBotStatus();
    const interval = setInterval(fetchBotStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleBotSleep = async () => {
    setBotToggling(true);
    try {
      const apiUrl = getApiUrl();
      const nextSleep = !botSleeping;
      const res = await fetch(`${apiUrl}/api/admin/bot/toggle-sleep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sleep: nextSleep })
      });
      if (res.ok) {
        const data = await res.json();
        setBotSleeping(data.isSleeping);
        setMessage(data.isSleeping ? '😴 Bot pausado: La atención automática de WhatsApp está apagada (panel web sigue activo).' : '🟢 Bot activado: Atención automática reanudada.');
        logAuditAction('TOGGLE_BOT_SLEEP', { isSleeping: data.isSleeping });
        setTimeout(() => setMessage(''), 6000);
      }
    } catch (e) {
      setMessage('Error de conexión al cambiar estado del bot');
      setTimeout(() => setMessage(''), 4000);
    } finally {
      setBotToggling(false);
    }
  };

  useEffect(() => {
    const apiUrl = getApiUrl();
    fetch(`${apiUrl}/api/support`)
      .then(res => res.json())
      .then(json => setData(Array.isArray(json) ? json : []))
      .catch(err => console.error('Error loading data:', err));
  }, []);

  const handleSave = async () => {
    setLoading(true);
    const formData = new FormData();
    formData.append('password', adminPassword);
    formData.append('action', 'save');
    formData.append('data', JSON.stringify(data, null, 2));

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/support/save`, {
        method: 'POST',
        body: formData
      });
      const result = await response.json();
      if (result.success) {
        setMessage('Guardado con éxito');
        logAuditAction('SAVE_SUPPORT_GUIDES', { platformsCount: data.length });
      } else {
        setMessage('Error: ' + result.message);
      }
    } catch (err) {
      setMessage('Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (pIndex: number, iIndex: number, file: File) => {
    setLoading(true);
    const formData = new FormData();
    formData.append('password', adminPassword);
    formData.append('action', 'upload');
    formData.append('image', file);

    try {
      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/api/support/upload`, {
        method: 'POST',
        body: formData
      });
      const result = await response.json();
      if (result.success) {
        updateIssue(pIndex, iIndex, 'image', result.url);
        setMessage('Imagen subida con éxito');
      } else {
        setMessage('Error al subir: ' + result.message);
      }
    } catch (err) {
      setMessage('Error de conexión al subir');
    } finally {
      setLoading(false);
    }
  };

  const addPlatform = () => {
    const newPlatform: SupportPlatform = {
      id: 'nueva-' + Date.now(),
      name: 'Nueva Plataforma',
      logo: '/img/Netflix_Logo.png',
      issues: []
    };
    setData([newPlatform, ...data]);
    logAuditAction('ADD_PLATFORM', { id: newPlatform.id });
  };

  const removePlatform = (index: number) => {
    const platformName = data[index]?.name || 'Unknown';
    const newData = [...data];
    newData.splice(index, 1);
    setData(newData);
    logAuditAction('REMOVE_PLATFORM', { platformName });
  };

  const updatePlatform = (index: number, field: keyof SupportPlatform, value: any) => {
    const newData = [...data];
    newData[index] = { ...newData[index], [field]: value };
    setData(newData);
  };

  const addIssue = (pIndex: number) => {
    const newIssue: Issue = {
      id: 'issue-' + Date.now(),
      title: 'Nuevo Problema',
      image: '',
      whatsappMessage: 'Hola, tengo un problema con...',
      steps: [{ text: 'Paso 1...' }]
    };
    const newData = [...data];
    newData[pIndex].issues.unshift(newIssue);
    setData(newData);
    logAuditAction('ADD_ISSUE', { platformName: data[pIndex]?.name || 'Unknown' });
  };

  const removeIssue = (pIndex: number, iIndex: number) => {
    const platformName = data[pIndex]?.name || 'Unknown';
    const issueTitle = data[pIndex]?.issues[iIndex]?.title || 'Unknown';
    const newData = [...data];
    newData[pIndex].issues.splice(iIndex, 1);
    setData(newData);
    logAuditAction('REMOVE_ISSUE', { platformName, issueTitle });
  };

  const updateIssue = (pIndex: number, iIndex: number, field: keyof Issue, value: any) => {
    const newData = [...data];
    // @ts-ignore
    newData[pIndex].issues[iIndex][field] = value;
    setData(newData);
  };

  const addStep = (pIndex: number, iIndex: number) => {
    const newData = [...data];
    newData[pIndex].issues[iIndex].steps.push({ text: '' });
    setData(newData);
  };

  const removeStep = (pIndex: number, iIndex: number, sIndex: number) => {
    const newData = [...data];
    newData[pIndex].issues[iIndex].steps.splice(sIndex, 1);
    setData(newData);
  };

  const updateStep = (pIndex: number, iIndex: number, sIndex: number, text: string) => {
    const newData = [...data];
    newData[pIndex].issues[iIndex].steps[sIndex].text = text;
    setData(newData);
  };

  const isDemoActive = isDemoMode();

  const NAV_GROUPS: NavGroup[] = useMemo(() => [
    {
      id: 'operacion',
      label: 'Operación',
      icon: MessageSquare,
      items: [
        { id: 'tickets', label: 'Tickets', groupId: 'operacion', kind: 'tab', tabId: 'tickets', icon: MessageSquare, keywords: ['chat', 'soporte', 'cola', 'asesores', 'mensajes'] },
        { id: 'db', label: 'Base de Datos', groupId: 'operacion', kind: 'tab', tabId: 'db', icon: Database, keywords: ['clientes', 'excel', 'cuentas', 'buscar', 'cortar'] },
        { id: 'web_sales', label: 'Ventas Web', groupId: 'operacion', kind: 'tab', tabId: 'web_sales', icon: ShoppingBag, keywords: ['ordenes', 'pedidos', 'tienda', 'pagos', 'checkout'] },
        { id: 'activity_modal', label: 'Actividad Clientes', groupId: 'operacion', kind: 'modal_otp', icon: Activity, accentClass: 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30', keywords: ['otp', '2fa', 'logs', 'portal', 'en vivo', 'entregas'] }
      ]
    },
    {
      id: 'stock',
      label: 'Stock & Cuentas',
      icon: Shield,
      items: [
        { id: 'availability', label: 'Disponibilidad Stock', groupId: 'stock', kind: 'tab', tabId: 'availability', icon: Shield, keywords: ['cupos', 'libres', 'inventario', 'plataformas'] },
        { id: 'inventory', label: 'Agregar Stock', groupId: 'stock', kind: 'tab', tabId: 'inventory', icon: Plus, keywords: ['nueva cuenta', 'cargar', 'inventario', 'perfiles'] },
        { id: 'alerts', label: 'Alertas Cuentas', groupId: 'stock', kind: 'tab', tabId: 'alerts', icon: AlertCircle, keywords: ['vencidas', 'caidas', 'reportes', 'incidentes'] },
        { id: 'gpt', label: '2FA y Correos', groupId: 'stock', kind: 'tab', tabId: 'gpt', icon: Key, keywords: ['totp', 'codigos', 'proveedores', 'gmail', 'chatgpt', 'claude'] },
        { id: 'netflix', label: 'Predictor Netflix', groupId: 'stock', kind: 'tab', tabId: 'netflix', icon: Tv, accentClass: 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30', keywords: ['hogar', 'emparejador', 'match', 'cuentas'] }
      ]
    },
    {
      id: 'finanzas',
      label: 'Finanzas & Analítica',
      icon: Calculator,
      items: [
        { id: 'accounting', label: 'Contabilidad', groupId: 'finanzas', kind: 'tab', tabId: 'accounting', icon: Calculator, keywords: ['caja', 'egresos', 'ingresos', 'costos', 'balance', 'renovaciones'] },
        { id: 'stats', label: 'Analítica', groupId: 'finanzas', kind: 'tab', tabId: 'stats', icon: TrendingUp, keywords: ['metricas', 'graficas', 'perfiles libres', 'dinamica', 'stock'] },
        { id: 'payments', label: 'Pagos y Agenda', groupId: 'finanzas', kind: 'tab', tabId: 'payments', icon: CreditCard, keywords: ['nomina', 'calendario', 'disponibilidad', 'agenda', 'cobertura', 'nequi', 'bancolombia', 'qr'] },
        { id: 'personal_expenses', label: 'Mis Gastos (Privado)', groupId: 'finanzas', kind: 'tab', tabId: 'personal_expenses', icon: Wallet, ownerOnly: true, accentClass: 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30', keywords: ['gastos personales', 'arriendo', 'gmail', 'recibos', 'privado', 'esteban'] }
      ]
    },
    {
      id: 'bots',
      label: 'Bots & Automatización',
      icon: Bot,
      items: [
        { id: 'saas_bots', label: 'Bots SaaS (/mi-bot)', groupId: 'bots', kind: 'tab', tabId: 'saas_bots', icon: Bot, accentClass: 'text-teal-700 dark:text-teal-300 bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30', keywords: ['saas', 'kromex', 'mi-bot', 'tickets saas', 'bugs', 'clientes saas', 'bot studio'] },
        { id: 'claude_users', label: 'Claude Workspace ($60k)', groupId: 'bots', kind: 'tab', tabId: 'claude_users', icon: Sparkles, adminOnly: true, accentClass: 'text-[#d97757] bg-[#d97757]/10 hover:bg-[#d97757]/20 border border-[#d97757]/30', keywords: ['claude', 'workspace', '60k', 'usuarios', 'anthropic', 'api key'] },
        { id: 'whatsapp', label: 'Conexión WhatsApp', groupId: 'bots', kind: 'tab', tabId: 'whatsapp', icon: Smartphone, adminOnly: true, keywords: ['qr', 'sesion', 'wwebjs', 'reconectar'] },
        { id: 'prompts', label: 'Prompts IA', groupId: 'bots', kind: 'tab', tabId: 'prompts', icon: Settings, adminOnly: true, keywords: ['ia', 'system prompt', 'gemini', 'deepseek', 'reglas'] },
        { id: 'rpa', label: 'RPA Automator', groupId: 'bots', kind: 'tab', tabId: 'rpa', icon: Cpu, keywords: ['scribe', 'puppeteer', 'recetas', 'automatizacion'] },
        { id: 'reminders', label: 'Recordatorios', groupId: 'bots', kind: 'tab', tabId: 'reminders', icon: Bell, keywords: ['cobros', 'mensajes programados', 'alertas'] }
      ]
    },
    {
      id: 'equipo',
      label: 'Equipo & Contenido',
      icon: LifeBuoy,
      items: [
        { id: 'support', label: 'Guías', groupId: 'equipo', kind: 'tab', tabId: 'support', icon: LifeBuoy, keywords: ['soporte', 'tutoriales', 'problemas', 'ayuda'] },
        { id: 'policies', label: 'Políticas y PDFs', groupId: 'equipo', kind: 'tab', tabId: 'policies', icon: FileText, keywords: ['terminos', 'garantia', 'documentos', 'wiki'] },
        { id: 'advisor_test', label: 'Test Asesores', groupId: 'equipo', kind: 'external', href: '/evaluacion', icon: Award, accentClass: 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-sm', keywords: ['simulador', 'evaluacion', 'examen', 'contratacion'] },
        { id: 'evaluations_modal', label: 'Resultados & Filtro', groupId: 'equipo', kind: 'modal_evals', icon: UserCheck, accentClass: 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 shadow-sm', keywords: ['candidatos', 'puntaje', 'entrevista', 'evaluaciones'] }
      ]
    },
    {
      id: 'datos',
      label: 'Datos & Extras',
      icon: Layers,
      items: [
        { id: 'studio', label: 'Data Studio (ER & SQL)', groupId: 'datos', kind: 'tab', tabId: 'studio', icon: Layers, accentClass: 'text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30', keywords: ['sql', 'tablas', 'mariadb', 'base de datos', 'diagrama'] },
        { id: 'historical_rescue', label: 'Rescate Histórico (2022–2026)', groupId: 'datos', kind: 'tab', tabId: 'historical_rescue', icon: Archive, adminOnly: true, accentClass: 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30', keywords: ['historico', 'rescate', 'excel', '2023', 'clientes antiguos', 'precios'] },
        { id: 'streaming', label: 'Transmisión TV', groupId: 'datos', kind: 'tab', tabId: 'streaming', icon: Radio, keywords: ['tv', 'en vivo', 'mediamtx', 'canales'] }
      ]
    }
  ], []);

  const QUICK_SHORTCUTS: NavItem[] = useMemo(() => [
    { id: 'acc_payments', label: 'Contabilidad → Pagos Validados', groupId: 'finanzas', kind: 'accounting_subview', accountingView: 'payments', icon: CheckCircle2, keywords: ['comprobantes', 'ocr', 'pagos validados'] },
    { id: 'acc_refunds', label: 'Contabilidad → Reembolsos', groupId: 'finanzas', kind: 'accounting_subview', accountingView: 'refunds', icon: XCircle, keywords: ['devoluciones', 'reembolsos', 'garantia'] },
    { id: 'acc_real', label: 'Contabilidad → Flujo de Caja Real', groupId: 'finanzas', kind: 'accounting_subview', accountingView: 'real', icon: TrendingUp, keywords: ['flujo real', 'caja', 'gastos', 'salidas'] }
  ], []);

  const visibleGroups = useMemo(
    () => NAV_GROUPS.map(g => ({
      ...g,
      items: g.items.filter(item => (!item.adminOnly || isAdminOrSupervisor) && (!item.ownerOnly || isStrictOwner))
    })).filter(g => g.items.length > 0),
    [NAV_GROUPS, isAdminOrSupervisor, isStrictOwner]
  );

  const allQuickItems = useMemo(
    () => [...visibleGroups.flatMap(g => g.items), ...QUICK_SHORTCUTS],
    [visibleGroups, QUICK_SHORTCUTS]
  );

  const activeGroupId: NavGroupId = useMemo(() => {
    const found = visibleGroups.find(g => g.items.some(i => i.kind === 'tab' && i.tabId === activeTab));
    return found ? found.id : 'operacion';
  }, [visibleGroups, activeTab]);

  const activeGroup = useMemo(
    () => visibleGroups.find(g => g.id === activeGroupId) || visibleGroups[0],
    [visibleGroups, activeGroupId]
  );

  const handleSelectNavItem = (item: NavItem) => {
    setRecentNavIds(prev => {
      const next = [item.id, ...prev.filter(id => id !== item.id)].slice(0, 4);
      try {
        localStorage.setItem('admin_recent_nav_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
    setIsQuickSearchOpen(false);
    setQuickSearchQuery('');
    setQuickSearchIndex(0);

    if (item.kind === 'tab' && item.tabId) {
      if (item.tabId === 'accounting') {
        setAccountingTargetView(undefined);
      }
      setActiveTab(item.tabId);
    } else if (item.kind === 'accounting_subview' && item.accountingView) {
      setAccountingTargetView(item.accountingView);
      setAccountingViewTrigger(prev => prev + 1);
      setActiveTab('accounting');
    } else if (item.kind === 'modal_otp') {
      setIsOtpLogsModalOpen(true);
    } else if (item.kind === 'modal_evals') {
      fetchEvaluations();
      setIsEvaluationsModalOpen(true);
    } else if (item.kind === 'external' && item.href) {
      window.open(item.href, '_blank', 'noopener,noreferrer');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen(prev => !prev);
        setQuickSearchQuery('');
        setQuickSearchIndex(0);
      } else if (e.key === 'Escape') {
        setIsQuickSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (isQuickSearchOpen) {
      setTimeout(() => quickSearchInputRef.current?.focus(), 20);
    }
  }, [isQuickSearchOpen]);

  const filteredQuickItems = useMemo(() => {
    const q = quickSearchQuery.trim().toLowerCase();
    if (!q) {
      const recentItems = recentNavIds
        .map(id => allQuickItems.find(it => it.id === id))
        .filter((it): it is NavItem => Boolean(it));
      const recentSet = new Set(recentItems.map(i => i.id));
      const rest = allQuickItems.filter(it => !recentSet.has(it.id));
      return { recentItems, matches: [...recentItems, ...rest] };
    }
    const matches = allQuickItems.filter(it => {
      const groupLabel = NAV_GROUPS.find(g => g.id === it.groupId)?.label.toLowerCase() || '';
      return (
        it.label.toLowerCase().includes(q) ||
        groupLabel.includes(q) ||
        it.keywords.some(k => k.toLowerCase().includes(q))
      );
    });
    return { recentItems: [] as NavItem[], matches };
  }, [quickSearchQuery, recentNavIds, allQuickItems, NAV_GROUPS]);

  return (
    <div className="max-w-[96%] mx-auto px-4 py-8 animate-fadeIn">

      {/* Banner de Estado Modo Demo Comercial */}
      {isDemoActive && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white px-5 py-3.5 rounded-2xl mb-6 shadow-xl border border-purple-500/40 flex flex-wrap items-center justify-between gap-3 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-500/20 rounded-xl text-purple-300 border border-purple-500/30">
              <Globe className="w-5 h-5 animate-pulse text-purple-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm text-white tracking-wide">⚡ MODO DEMO COMERCIAL ACTIVO</span>
                <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border border-emerald-500/30">
                  Datos Sanitizados
                </span>
              </div>
              <p className="text-xs text-purple-200 mt-0.5">
                Estás en el entorno de presentación con datos simulados y sanitizados para clientes sin exponer información confidencial.
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              disableDemoMode();
              onLogout();
            }}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-xl border border-white/20 transition-all flex items-center gap-1.5 active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir de Modo Demo</span>
          </button>
        </div>
      )}

      {message && (
        <div className={`p-4 rounded-xl mb-6 ${message.includes('éxito') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {message}
        </div>
      )}

      {/* Panel de Control de Botón de Encendido / Suspensión de Bot */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm transition-all">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl ${botSleeping ? 'bg-amber-500/10 text-amber-500' : 'bg-emerald-500/10 text-emerald-500'}`}>
            {botSleeping ? <Moon className="w-5 h-5" /> : <Bot className="w-5 h-5 animate-pulse" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-gray-900 dark:text-white">
                Atención Automática (WhatsApp Bot):
              </span>
              <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                botSleeping === null 
                  ? 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                  : botSleeping 
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 border border-amber-300 dark:border-amber-700' 
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
              }`}>
                {botSleeping === null ? 'Consultando...' : botSleeping ? '😴 EN PAUSA (DORMIDO)' : '🟢 ACTIVO Y ATENDIENDO'}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {botSleeping 
                ? 'El bot NO responderá a clientes por WhatsApp. Toda la web de administración, bases de datos y herramientas siguen 100% activas.' 
                : 'El bot está atendiendo consultas, cotizaciones y ventas automáticamente por WhatsApp.'}
            </p>
          </div>
        </div>

        <button
          onClick={handleToggleBotSleep}
          disabled={botToggling || botSleeping === null}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 ${
            botSleeping
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
              : 'bg-amber-500 hover:bg-amber-600 text-white active:scale-95'
          } disabled:opacity-50`}
        >
          {botToggling ? (
            <span>Actualizando...</span>
          ) : botSleeping ? (
            <>
              <Sun className="w-4 h-4" />
              <span>Despertar Bot (Reanudar)</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4" />
              <span>Pausar / Apagar Bot</span>
            </>
          )}
        </button>
      </div>

      {/* Navegación por Categorías + Sub-secciones + Buscador Rápido */}
      <div className="mb-8 bg-white dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-2xl p-3 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleGroups.map((group) => {
              const GroupIcon = group.icon;
              const isGroupActive = group.id === activeGroupId;
              return (
                <button
                  key={group.id}
                  onClick={() => {
                    if (!isGroupActive) {
                      const firstTab = group.items.find(i => i.kind === 'tab') || group.items[0];
                      if (firstTab) handleSelectNavItem(firstTab);
                    }
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    isGroupActive
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/70'
                  }`}
                >
                  <GroupIcon className="w-4 h-4" />
                  <span>{group.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    isGroupActive
                      ? 'bg-white/20 text-white'
                      : 'bg-gray-200/80 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                  }`}>
                    {group.items.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsQuickSearchOpen(true);
                setQuickSearchQuery('');
                setQuickSearchIndex(0);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-900 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-600 transition-all"
              title="Buscar cualquier sección o sub-vista rápidamente (⌘K / Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-brand-primary" />
              <span>Buscar sección...</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded text-gray-500 dark:text-gray-400">
                <Command className="w-2.5 h-2.5" />K
              </kbd>
            </button>
          </div>
        </div>

        {/* Sub-secciones de la categoría activa */}
        {activeGroup && (
          <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-gray-100 dark:border-gray-700/80">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 mr-1">
              {activeGroup.label}:
            </span>
            {activeGroup.items.map((item) => {
              const ItemIcon = item.icon;
              const isItemActive = item.kind === 'tab' && item.tabId === activeTab;
              const activeClass = item.tabId === 'netflix'
                ? 'bg-red-600 text-white shadow-sm'
                : item.tabId === 'studio'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : item.tabId === 'saas_bots'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-sm';
              const idleClass = item.accentClass
                ? item.accentClass
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700/60';

              return (
                <button
                  key={item.id}
                  onClick={() => handleSelectNavItem(item)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isItemActive ? activeClass : idleClass
                  }`}
                >
                  <ItemIcon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.kind === 'external' && <ExternalLink className="w-3 h-3 opacity-75" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showPwdBanner && (
        <div className="mb-4 p-3.5 rounded-2xl border border-amber-400/70 bg-amber-50/90 dark:bg-amber-950/35 text-amber-900 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <span className="text-base leading-none">🔒</span>
            <div>
              <div className="font-extrabold">Tu clave lleva muchos días sin cambiar — por favor cámbiala.</div>
              <div className="text-[11px] opacity-85 mt-0.5">Es por seguridad de tu cuenta. Puedes seguir trabajando normalmente mientras la actualizas.</div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => { setShowPwdModal(true); setPwdStatus(null); }}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              Cambiar clave ahora
            </button>
            <button
              onClick={() => setShowPwdBanner(false)}
              className="px-2.5 py-1.5 rounded-lg border border-amber-400/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 font-semibold cursor-pointer"
            >
              Más tarde
            </button>
          </div>
        </div>
      )}

      {showPwdModal && (
        <div className="fixed inset-0 z-[10000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleChangeOwnPassword} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">🔒 Actualizar contraseña</h3>
              <button type="button" onClick={() => setShowPwdModal(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer text-lg leading-none">×</button>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">Cuenta: <strong>{agentEmail}</strong></p>
            {pwdStatus && (
              <div className={`px-3 py-2 rounded-lg text-[11px] font-semibold ${pwdStatus.type === 'ok' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'}`}>
                {pwdStatus.text}
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">Contraseña actual</label>
              <input type="password" value={curPwd} onChange={e => setCurPwd(e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs dark:text-white" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">Nueva contraseña (mín. 6 caracteres)</label>
              <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} required minLength={6} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs dark:text-white" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">Confirmar nueva contraseña</label>
              <input type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} required minLength={6} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs dark:text-white" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowPwdModal(false)} className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-600 dark:text-gray-300 cursor-pointer">Cancelar</button>
              <button type="submit" disabled={pwdSaving} className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer">
                {pwdSaving ? 'Guardando...' : 'Guardar nueva clave'}
              </button>
            </div>
          </form>
        </div>
      )}

      {role === 'admin' && pendingScheduleRequests.length > 0 && (
        <div className="mb-4 p-4 rounded-2xl border border-amber-400/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100 space-y-2.5">
          <div className="font-extrabold text-sm flex items-center gap-2">
            <span>📅 Reprogramaciones de disponibilidad de cobertura (&lt; 24h): {pendingScheduleRequests.length}</span>
          </div>
          {pendingScheduleRequests.map((reqItem: any) => (
            <div key={reqItem.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80 dark:bg-gray-900/50 rounded-xl p-3 border border-amber-200 dark:border-amber-800/50 text-xs">
              <div>
                <div className="font-bold">{reqItem.agent_name} · Semana {reqItem.week_start} (#{reqItem.id})</div>
                <div className="text-gray-600 dark:text-gray-300 whitespace-pre-line mt-0.5">{reqItem.summary_text}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDecideScheduleRequest(reqItem.id, 'approve')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Confirmar cobertura
                </button>
                <button
                  onClick={() => handleDecideScheduleRequest(reqItem.id, 'reject')}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  Mantener agenda
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={activeTab === 'tickets' ? '' : 'hidden'}>
        <ErrorBoundary fallbackTitle="Centro de Tickets">
          <TicketsView agentEmail={agentEmail} agentName={agentName} onLogout={onLogout} />
        </ErrorBoundary>
      </div>

      {visitedTabs.has('db') && (
        <div className={activeTab === 'db' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Base de Datos de Clientes">
            <ClientsView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('studio') && (
        <div className={activeTab === 'studio' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Data Studio (ER & SQL)">
            <DataStudioView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('historical_rescue') && (
        <div className={activeTab === 'historical_rescue' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Rescate Histórico (2022–2026)">
            <HistoricalRescueView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('netflix') && (
        <div className={activeTab === 'netflix' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Emparejador Netflix">
            <NetflixMatchView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('stats') && (
        <div className={activeTab === 'stats' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Analítica y Métricas">
            <AnalyticsDashboard />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('sales') && (
        <div className={activeTab === 'sales' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Nueva Venta">
            <AddSaleForm />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('web_sales') && (
        <div className={activeTab === 'web_sales' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Ventas Web">
            <WebSalesView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('accounting') && (
        <div className={activeTab === 'accounting' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Contabilidad y Flujo de Caja">
            <AccountingView initialViewMode={accountingTargetView} viewModeTrigger={accountingViewTrigger} />
          </ErrorBoundary>
        </div>
      )}

      {isStrictOwner && visitedTabs.has('personal_expenses') && (
        <div className={activeTab === 'personal_expenses' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Mis Gastos Personales">
            <PersonalExpensesView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('saas_bots') && (
        <div className={activeTab === 'saas_bots' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Clientes SaaS (/mi-bot)">
            <SaasBotsAdminTab adminPassword={adminPassword} />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('claude_users') && (
        <div className={activeTab === 'claude_users' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Claude Workspace ($60k)">
            <ClaudeUsersAdminTab role={role} />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('gpt') && (
        <div className={activeTab === 'gpt' ? 'space-y-8' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Gestión de Cuentas GPT y Proveedores">
            <GptAccountsView />
            <ManagedEmailsView />
            <ProviderEmailsView />
          </ErrorBoundary>
        </div>
      )}

      {scheduleGate.requiresBlock && activeTab !== 'payments' && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 border-2 border-amber-500 rounded-2xl max-w-md w-full p-6 shadow-2xl text-center space-y-4">
            <div className="text-4xl">📅</div>
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
              Registra tu disponibilidad semanal
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Aún no has propuesto tus franjas de cobertura para la semana <strong>{scheduleGate.targetWeekStart}</strong>.
              Conforme al acuerdo de prestación de servicios (agenda con 7 días de anticipación), registra tu disponibilidad para coordinar la atención antes de continuar.
            </p>
            <button
              onClick={() => {
                setActiveTab('payments');
                setActivePaymentsSubTab('calendar');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm cursor-pointer transition-colors"
            >
              Ir a registrar mi disponibilidad
            </button>
          </div>
        </div>
      )}

      {visitedTabs.has('inventory') && (
        <div className={activeTab === 'inventory' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Inventario de Cuentas">
            <InventoryAccountsView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('availability') && (
        <div className={activeTab === 'availability' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Disponibilidad y Cupos">
            <AvailabilityView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('alerts') && (
        <div className={activeTab === 'alerts' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Alertas de Cuentas">
            <AccountAlertsView />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('payments') && (
        <div className={activeTab === 'payments' ? 'space-y-8' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Turnos y Liquidación">
            <AgentScheduleView 
              agentEmail={agentEmail} 
              role={role} 
              activeMainTab={activePaymentsSubTab} 
              setActiveMainTab={setActivePaymentsSubTab} 
              externalQueryDate={externalQueryDate}
              onClearExternalQueryDate={() => setExternalQueryDate(undefined)}
            />
            {activePaymentsSubTab === 'payroll' && (
              <>
                <SupportScheduleView />
                <PaymentConfigView />
              </>
            )}
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('streaming') && (
        <div className={activeTab === 'streaming' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Streaming">
            <StreamingView adminPassword={adminPassword} />
          </ErrorBoundary>
        </div>
      )}

      {visitedTabs.has('policies') && (
        <div className={activeTab === 'policies' ? '' : 'hidden'}>
          <ErrorBoundary fallbackTitle="Políticas">
            <PoliciesView />
          </ErrorBoundary>
        </div>
      )}

      {isAdminOrSupervisor && (
        <>
          {visitedTabs.has('whatsapp') && (
            <div className={activeTab === 'whatsapp' ? '' : 'hidden'}>
              <ErrorBoundary fallbackTitle="Conexión WhatsApp">
                <ConnectionView />
              </ErrorBoundary>
            </div>
          )}
          {visitedTabs.has('prompts') && (
            <div className={activeTab === 'prompts' ? '' : 'hidden'}>
              <ErrorBoundary fallbackTitle="Prompts IA">
                <PromptsConfigView />
              </ErrorBoundary>
            </div>
          )}
          {visitedTabs.has('rpa') && (
            <div className={activeTab === 'rpa' ? '' : 'hidden'}>
              <ErrorBoundary fallbackTitle="Automatización RPA">
                <RpaAutomatorView />
              </ErrorBoundary>
            </div>
          )}
        </>
      )}

      <div className={activeTab === 'reminders' ? '' : 'hidden'}>
        <RemindersView />
      </div>

      <div className={activeTab === 'support' ? '' : 'hidden'}>

        {/* BANNER WIKI EMPRESARIAL */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-800/40 rounded-3xl p-6 sm:p-8 text-white shadow-xl mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold">
              <FileText className="w-3.5 h-3.5" />
              <span>Base de Conocimientos Oficial (57 Páginas / 113 Capturas)</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black">
              Wiki & Manual de Operaciones Sheerit
            </h3>
            <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Guía maestra de capacitación para asesores: cortes, cobros, tarjetas temporales, manejo de columnas de Excel, códigos 2FA y procedimientos detallados para las 22 plataformas. Totalmente integrada con el <b>Asistente IA</b> flotante.
            </p>
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-3 flex-shrink-0">
            <a 
              href={`${getApiUrl()}/api/admin/docs/wiki-pdf?pass=${encodeURIComponent(adminPassword)}`} 
              target="_blank" 
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>Abrir PDF Protegido (Admin)</span>
            </a>
            <a 
              href={`${getApiUrl()}/api/admin/docs/wiki-pdf?pass=${encodeURIComponent(adminPassword)}`} 
              download="wiki_sheerit_operaciones.pdf"
              className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-xs transition-all flex items-center gap-2"
            >
              <span>Descargar (5.5 MB)</span>
            </a>
          </div>
        </div>

        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold dark:text-white">Editar Guías de Soporte</h2>
          <button 
            onClick={handleSave} 
            disabled={loading}
            className="flex items-center bg-green-600 text-white px-5 py-2 rounded-xl font-bold hover:bg-green-700 disabled:opacity-50 text-sm"
          >
            <Save className="w-4 h-4 mr-2" />
            {loading ? 'Guardando...' : 'Guardar Guías'}
          </button>
        </div>
        <div className="mb-6">
          <input
            type="text"
            placeholder="Filtrar por nombre de plataforma..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full md:max-w-md px-4 py-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-1 focus:ring-brand-primary"
          />
        </div>
        <div className="space-y-8">
          {data
            .filter(platform => platform.name.toLowerCase().includes(searchQuery.toLowerCase()))
            .map((platform) => {
              const pIndex = data.findIndex(p => p.id === platform.id);
              return (
                <div key={platform.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border dark:border-gray-700 p-6">
              <div className="flex justify-between items-start mb-6">
                <div className="flex-grow grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">Nombre Plataforma</label>
                    <input 
                      value={platform.name}
                      onChange={(e) => updatePlatform(pIndex, 'name', e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-500 mb-1">Logo URL (o selecciona uno)</label>
                    <div className="flex gap-2">
                      <input 
                        value={platform.logo}
                        onChange={(e) => updatePlatform(pIndex, 'logo', e.target.value)}
                        className="flex-grow px-3 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
                      />
                      <select 
                        onChange={(e) => updatePlatform(pIndex, 'logo', e.target.value)}
                        className="px-2 py-2 border rounded-lg dark:bg-gray-700 dark:text-white"
                      >
                        <option value="">Reciclar logo...</option>
                        {availableLogos.map(l => <option key={l.url} value={l.url}>{l.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => removePlatform(pIndex)}
                  className="ml-4 p-2 text-red-500 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="ml-6 space-y-4">
                <h4 className="font-bold dark:text-white flex items-center">
                  Problemas Registrados
                  <button 
                    onClick={() => addIssue(pIndex)}
                    className="ml-4 text-xs bg-brand-primary text-white px-2 py-1 rounded"
                  >
                    + Agregar Problema
                  </button>
                </h4>
                
                {platform.issues.map((issue, iIndex) => (
                  <div key={issue.id} className="border-l-4 border-brand-primary pl-4 py-2 bg-gray-50 dark:bg-gray-900/50 rounded-r-xl">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                      <div className="col-span-1 md:col-span-2">
                        <label className="block text-xs text-gray-500">Título del Inconveniente</label>
                        <input 
                          value={issue.title}
                          onChange={(e) => updateIssue(pIndex, iIndex, 'title', e.target.value)}
                          className="w-full px-2 py-1 border rounded dark:bg-gray-800 dark:text-white"
                        />
                      </div>
                      <div>
                        <button 
                          onClick={() => removeIssue(pIndex, iIndex)}
                          className="text-red-500 text-xs mt-6 flex items-center"
                        >
                          <Trash2 className="w-4 h-4 mr-1" /> Eliminar Problema
                        </button>
                      </div>
                    </div>

                    <div className="mb-4">
                      <label className="block text-xs text-gray-500">Imagen de Referencia (Guía visual)</label>
                      <div className="flex gap-2 items-center">
                        <input 
                          value={issue.image}
                          onChange={(e) => updateIssue(pIndex, iIndex, 'image', e.target.value)}
                          placeholder="/errores_img/archivo.png"
                          className="flex-grow px-2 py-1 border rounded dark:bg-gray-800 dark:text-white"
                        />
                        <label className="bg-brand-primary text-white px-3 py-1 rounded cursor-pointer text-xs font-bold">
                          Subir Imagen
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUpload(pIndex, iIndex, file);
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="ml-4">
                      <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2">Pasos de Solución</label>
                      <div className="space-y-2">
                        {issue.steps.map((step, sIndex) => (
                          <div key={sIndex} className="flex gap-2">
                            <span className="text-gray-400 mt-2 font-mono">{sIndex + 1}.</span>
                            <input 
                              value={step.text}
                              onChange={(e) => updateStep(pIndex, iIndex, sIndex, e.target.value)}
                              className="flex-grow px-2 py-1 border rounded dark:bg-gray-800 dark:text-white"
                            />
                            <button onClick={() => removeStep(pIndex, iIndex, sIndex)} className="text-red-400">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                        <button 
                          onClick={() => addStep(pIndex, iIndex)}
                          className="text-xs text-brand-primary flex items-center"
                        >
                          <Plus className="w-3 h-3 mr-1" /> Agregar Paso
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
          })}
        </div>

        <button 
          onClick={addPlatform}
          className="w-full mt-8 py-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl text-gray-500 hover:border-brand-primary hover:text-brand-primary transition-colors flex items-center justify-center font-bold"
        >
          <Plus className="w-6 h-6 mr-2" />
          Agregar Nueva Plataforma
        </button>
      </div>

      {/* MODAL DE RESULTADOS DE EVALUACIÓN Y FILTRO DE CONTRATACIÓN */}
      {isEvaluationsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700">
            {/* Header del Modal */}
            <div className="p-6 border-b border-gray-150 dark:border-gray-700 flex items-center justify-between bg-slate-900 text-white">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Filtro de Contratación & Evaluaciones de Asesores</h3>
                  <p className="text-xs text-slate-400">
                    Historial de pruebas en tiempo real, detección de dislexia/condiciones y diagnóstico operativo para chat.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEvaluationsModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Contenido / Tabla */}
            <div className="p-6 overflow-y-auto flex-1">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Total de Postulantes Evaluados: {evaluationsList.length}
                </span>
                <button
                  onClick={fetchEvaluations}
                  disabled={loadingEvaluations}
                  className="px-3 py-1.5 text-xs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 rounded-xl transition-all"
                >
                  {loadingEvaluations ? 'Actualizando...' : '🔄 Recargar Datos'}
                </button>
              </div>

              {evaluationsList.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <p className="text-sm">No hay evaluaciones registradas aún.</p>
                  <p className="text-xs mt-1">Comparte el enlace <b>sheerit.co/evaluacion</b> con los postulantes.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-gray-200 dark:border-gray-700">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 dark:bg-gray-800 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th className="p-3.5">Candidato / Contacto</th>
                        <th className="p-3.5 text-center">Puntaje</th>
                        <th className="p-3.5 text-center">Precisión</th>
                        <th className="p-3.5 text-center">Tiempo Prom.</th>
                        <th className="p-3.5 text-center">Condiciones</th>
                        <th className="p-3.5 text-center">Anti-Trampa (IA)</th>
                        <th className="p-3.5">Veredicto Contratación</th>
                        <th className="p-3.5">Fecha</th>
                        <th className="p-3.5 text-center">Informe & Respuestas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-150 dark:divide-gray-750">
                      {evaluationsList.map((item: any) => {
                        const rec = item.hiring_recommendation || item.hiringRecommendation || 'OBSERVACION';
                        const isApto = rec === 'APTO_CONTRATAR';
                        const isNoChat = rec === 'NO_RECOMENDADO_CHAT';
                        const isDescartado = rec === 'DESCARTADO_BAJA_PRECISION';
                        const isTrampa = rec === 'DESCARTADO_TRAMPA_DETECTADA';
                        const tabSwitches = item.tab_switches_count ?? item.tabSwitchesCount ?? 0;

                        return (
                          <tr key={item.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/40 transition-colors">
                            <td className="p-3.5">
                              <p className="font-bold text-gray-900 dark:text-white text-sm">{item.candidate_name || item.candidateName}</p>
                              <div className="flex items-center gap-2 mt-0.5 text-gray-500 dark:text-gray-400">
                                <span>{item.candidate_phone || item.candidatePhone || 'Sin tel'}</span>
                                {item.candidate_phone && (
                                  <a
                                    href={`https://wa.me/57${(item.candidate_phone || '').replace(/\D/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-emerald-500 hover:underline font-bold"
                                  >
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </td>
                            <td className="p-3.5 text-center font-bold text-sm">
                              {item.total_score ?? item.totalScore}%
                            </td>
                            <td className="p-3.5 text-center font-bold text-sm">
                              {item.accuracy_rate ?? item.accuracyRate}%
                            </td>
                            <td className="p-3.5 text-center font-mono">
                              {item.average_time_per_case ?? item.averageTimePerCase}s
                            </td>
                            <td className="p-3.5 text-center">
                              {Number(item.transposition_errors_count || item.transpositionErrorsCount || 0) >= 2 ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                  🚨 Dislexia Detectada ({item.transposition_errors_count || item.transpositionErrorsCount} fallas)
                                </span>
                              ) : (item.has_dyslexia || item.hasDyslexia) ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                                  Dislexia Declarada
                                </span>
                              ) : (
                                <span className="text-gray-400 text-[11px]">Ninguna</span>
                              )}
                            </td>
                            <td className="p-3.5 text-center">
                              {tabSwitches > 0 ? (
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  tabSwitches >= 3 
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' 
                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                }`}>
                                  ⚠️ {tabSwitches} {tabSwitches === 1 ? 'salida' : 'salidas'}
                                </span>
                              ) : (
                                <span className="text-emerald-500 font-bold text-[11px]">🛡️ Limpio</span>
                              )}
                            </td>
                            <td className="p-3.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                                isApto
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : (isTrampa || isNoChat || isDescartado
                                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300')
                              }`}>
                                {isApto && '🟢 Apto para Chat'}
                                {isTrampa && '🚨 Descartado (Trampa / IA)'}
                                {isNoChat && !isTrampa && '🔴 No Contratar para Chat'}
                                {isDescartado && !isTrampa && '🔴 Descartado'}
                                {!isApto && !isNoChat && !isDescartado && !isTrampa && '🟡 En Observación'}
                              </span>
                              {(item.rejection_reasons || item.rejectionReasons) && (
                                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 line-clamp-2 max-w-xs" title={item.rejection_reasons || item.rejectionReasons}>
                                  {item.rejection_reasons || item.rejectionReasons}
                                </p>
                              )}
                            </td>
                            <td className="p-3.5 text-gray-400 font-mono text-[11px] whitespace-nowrap">
                              {new Date(item.created_at || item.createdAt).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}
                            </td>
                            <td className="p-3.5 text-center">
                              <button
                                onClick={() => setSelectedEvaluationForDetail(item)}
                                className="px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-sm transition-all flex items-center gap-1.5 mx-auto"
                              >
                                <Brain className="w-3.5 h-3.5" />
                                <span>Ver Análisis</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE DE EVALUACIÓN & ANÁLISIS PSICOLABORAL */}
      {selectedEvaluationForDetail && (() => {
        const item = selectedEvaluationForDetail;
        let details: any = {};
        try {
          details = typeof item.detailed_answers === 'string'
            ? JSON.parse(item.detailed_answers)
            : (item.detailed_answers || {});
        } catch (_) {}

        const psych = details.psychologicalProfile || null;
        const breakdown: any[] = details.detailedBreakdown || [];
        const rec = item.hiring_recommendation || item.hiringRecommendation || 'OBSERVACION';
        const isApto = rec === 'APTO_CONTRATAR';
        const isNoChat = rec === 'NO_RECOMENDADO_CHAT';
        const isTrampa = rec === 'DESCARTADO_TRAMPA_DETECTADA';
        const isDescartado = rec === 'DESCARTADO_BAJA_PRECISION';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
            <div className="bg-white dark:bg-gray-850 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
              {/* Header */}
              <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[11px] font-bold mb-1">
                    <Brain className="w-3.5 h-3.5" />
                    <span>Informe Psicolaboral & Auditoría de Respuestas</span>
                  </div>
                  <h2 className="text-xl font-black">{item.candidate_name || item.candidateName}</h2>
                  <div className="flex items-center gap-3 text-xs text-slate-300 mt-1">
                    <span>📱 {item.candidate_phone || item.candidatePhone || 'Sin teléfono'}</span>
                    <span>✉️ {item.candidate_email || item.candidateEmail || 'Sin correo'}</span>
                    {item.candidate_phone && (
                      <a
                        href={`https://wa.me/57${(item.candidate_phone || '').replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 font-bold hover:underline"
                      >
                        Abrir WhatsApp
                      </a>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedEvaluationForDetail(null)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors font-bold text-lg"
                >
                  ✕
                </button>
              </div>

              {/* Contenido con Scroll */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
                {/* Métricas Clave y Veredicto */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-center">
                    <span className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400">Precisión Técnica</span>
                    <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-0.5">{item.accuracy_rate ?? item.accuracyRate}%</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-center">
                    <span className="text-[10px] font-bold uppercase text-blue-600 dark:text-blue-400">Tiempo Promedio</span>
                    <p className="text-2xl font-black text-blue-700 dark:text-blue-300 mt-0.5">{item.average_time_per_case ?? item.averageTimePerCase}s</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 text-center">
                    <span className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-400">Condición Cognitiva / Dislexia</span>
                    <p className="text-sm font-bold text-purple-700 dark:text-purple-300 mt-2">
                      {Number(item.transposition_errors_count || item.transpositionErrorsCount || 0) >= 2
                        ? `🚨 Dislexia Detectada (${item.transposition_errors_count || item.transpositionErrorsCount} fallas)`
                        : (item.has_dyslexia || item.hasDyslexia) ? 'Dislexia Declarada' : 'Sin alteraciones'}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 text-center">
                    <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Veredicto Operativo</span>
                    <p className="text-sm font-black mt-2">
                      {isApto && '🟢 Apto para Chat'}
                      {isTrampa && '🚨 Descartado (Trampa)'}
                      {isNoChat && !isTrampa && '🔴 No Apto Chat'}
                      {isDescartado && !isTrampa && '🔴 Descartado'}
                      {!isApto && !isNoChat && !isDescartado && !isTrampa && '🟡 En Observación'}
                    </p>
                  </div>
                </div>

                {/* INFORME CONDUCTUAL & PSICOLABORAL */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/20 dark:to-purple-950/20 border border-indigo-200 dark:border-indigo-800/50 space-y-4">
                  <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="font-black text-sm text-gray-900 dark:text-white uppercase tracking-wider">
                      Perfil Psicolaboral & Competencias Conductuales
                    </h3>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                        {psych?.profileTitle || 'Perfil Analítico y Resolutivo de Soporte'}
                      </p>
                      <p className="text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
                        {psych?.recommendations || 'Candidata apta para atención al cliente y gestión multicanal bajo supervisión operativa regular.'}
                      </p>
                    </div>

                    {/* Barras de Competencias */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between font-bold mb-1">
                          <span className="text-gray-700 dark:text-gray-300">Tolerancia a la Presión Temporal</span>
                          <span className="text-indigo-600">{psych?.metrics?.pressureTolerance ?? (item.average_time_per_case < 25 ? 90 : 70)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div className="bg-indigo-600 h-full rounded-full" style={{ width: `${psych?.metrics?.pressureTolerance ?? (item.average_time_per_case < 25 ? 90 : 70)}%` }} />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1.5">{psych?.descriptors?.pressureDesc || 'Control del ritmo de trabajo bajo límites de tiempo de respuesta.'}</p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between font-bold mb-1">
                          <span className="text-gray-700 dark:text-gray-300">Escucha Activa & Procesamiento de Voz</span>
                          <span className="text-indigo-600">{psych?.metrics?.activeListening ?? (item.audio_cases_score || 85)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div className="bg-purple-600 h-full rounded-full" style={{ width: `${psych?.metrics?.activeListening ?? (item.audio_cases_score || 85)}%` }} />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1.5">{psych?.descriptors?.listeningDesc || 'Comprensión y retención de solicitudes orales recibidas por nota de voz.'}</p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between font-bold mb-1">
                          <span className="text-gray-700 dark:text-gray-300">Integridad Operativa & Apego a Normas</span>
                          <span className="text-indigo-600">{psych?.metrics?.operationalIntegrity ?? (item.tab_switches_count > 0 ? 60 : 95)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${psych?.metrics?.operationalIntegrity ?? (item.tab_switches_count > 0 ? 60 : 95)}%` }} />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1.5">{psych?.descriptors?.integrityDesc || 'Respeto a políticas de seguridad bancaria y confidencialidad.'}</p>
                      </div>

                      <div className="p-3 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                        <div className="flex justify-between font-bold mb-1">
                          <span className="text-gray-700 dark:text-gray-300">Empatía & Desescalamiento</span>
                          <span className="text-indigo-600">{psych?.metrics?.customerEmpathy ?? 88}%</span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                          <div className="bg-blue-600 h-full rounded-full" style={{ width: `${psych?.metrics?.customerEmpathy ?? 88}%` }} />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1.5">{psych?.descriptors?.empathyDesc || 'Capacidad de resolución pacífica y contención amable ante reclamos.'}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* AUDITORÍA DETALLADA DE RESPUESTAS CASO POR CASO */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black text-sm text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <FileText className="w-4 h-4 text-indigo-500" />
                      <span>Auditoría de Respuestas Caso por Caso</span>
                    </h3>
                    <span className="text-[11px] text-gray-500 font-mono">
                      {breakdown.length > 0 ? `${breakdown.length} Casos Registrados` : 'Historial sin desglose'}
                    </span>
                  </div>

                  {breakdown.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 text-center text-gray-400">
                      <p>Esta evaluación fue realizada antes de habilitar el registro detallado caso por caso.</p>
                      <p className="text-[11px] mt-1">Las evaluaciones nuevas guardarán cada respuesta, opción elegida y tiempo exacto.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {breakdown.map((b: any, idx: number) => (
                        <div
                          key={idx}
                          className={`p-4 rounded-2xl border transition-all ${
                            b.isCorrect
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                              : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-black text-[11px] uppercase tracking-wider text-gray-500 dark:text-gray-400">
                              Caso #{idx + 1}: {b.category} ({b.clientName})
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-gray-400">⏱️ {b.timeSpentSeconds}s</span>
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                b.isCorrect
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-300'
                              }`}>
                                {b.isCorrect ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                                {b.isCorrect ? 'Correcto' : 'Error'}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-gray-700 dark:text-gray-300 font-medium mb-3 italic">
                            "{b.prompt}"
                          </p>

                          <div className="space-y-1.5 text-xs">
                            <div className="p-2.5 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                              <span className="font-bold text-gray-500 block text-[10px] uppercase">Respuesta de la Empleada:</span>
                              <p className={`font-semibold mt-0.5 ${b.isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                                {b.chosenAnswer}
                              </p>
                            </div>

                            {!b.isCorrect && (
                              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50">
                                <span className="font-bold text-emerald-700 dark:text-emerald-400 block text-[10px] uppercase">Respuesta Correcta Esperada por Sheerit:</span>
                                <p className="font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5">
                                  {b.correctAnswer}
                                </p>
                                {b.explanation && (
                                  <p className="text-[11px] text-emerald-900/80 dark:text-emerald-300/80 mt-1">
                                    💡 <b>Justificación técnica:</b> {b.explanation}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Asistente IA omnipresente (DeepSeek & Gemini) */}
      <AIPanelAssistant
        activeTab={activeTab}
        agentEmail={agentEmail}
        agentName={agentName}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenDateQuery={(dateStr) => {
          setActiveTab('payments');
          setExternalQueryDate(dateStr || '2026-07-15');
        }}
      />

      {/* MODAL MONITOR 2FA EN VIVO */}
      <OtpLogsModal
        isOpen={isOtpLogsModalOpen}
        onClose={() => setIsOtpLogsModalOpen(false)}
      />

      {/* MODAL BUSCADOR RÁPIDO (⌘K / Ctrl+K) */}
      {isQuickSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-20 px-4 animate-fadeIn"
          onClick={() => setIsQuickSearchOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-200 dark:border-gray-700">
              <Search className="w-4 h-4 text-brand-primary flex-shrink-0" />
              <input
                ref={quickSearchInputRef}
                type="text"
                value={quickSearchQuery}
                onChange={(e) => {
                  setQuickSearchQuery(e.target.value);
                  setQuickSearchIndex(0);
                }}
                onKeyDown={(e) => {
                  const total = filteredQuickItems.matches.length;
                  if (total === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setQuickSearchIndex((prev) => (prev + 1) % total);
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setQuickSearchIndex((prev) => (prev - 1 + total) % total);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    const picked = filteredQuickItems.matches[quickSearchIndex] || filteredQuickItems.matches[0];
                    if (picked) handleSelectNavItem(picked);
                  }
                }}
                placeholder="Buscar sección (ej. saas, 2fa, netflix, reembolsos, stock, prompts)..."
                className="w-full bg-transparent text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
              />
              <button
                onClick={() => setIsQuickSearchOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {!quickSearchQuery.trim() && filteredQuickItems.recentItems.length > 0 && (
                <div className="px-2.5 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                  Recientes
                </div>
              )}

              {filteredQuickItems.matches.length === 0 ? (
                <div className="py-10 text-center text-xs text-gray-500 dark:text-gray-400">
                  No se encontraron secciones para "{quickSearchQuery}".
                </div>
              ) : (
                filteredQuickItems.matches.map((item, idx) => {
                  const ItemIcon = item.icon;
                  const groupLabel = NAV_GROUPS.find(g => g.id === item.groupId)?.label || '';
                  const isHighlighted = idx === quickSearchIndex;
                  const isRecentBoundary =
                    !quickSearchQuery.trim() &&
                    filteredQuickItems.recentItems.length > 0 &&
                    idx === filteredQuickItems.recentItems.length;

                  return (
                    <div key={item.id}>
                      {isRecentBoundary && (
                        <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-400 border-t border-gray-100 dark:border-gray-800 mt-1">
                          Todas las secciones
                        </div>
                      )}
                      <button
                        onClick={() => handleSelectNavItem(item)}
                        onMouseEnter={() => setQuickSearchIndex(idx)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-colors ${
                          isHighlighted
                            ? 'bg-brand-primary text-white'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ItemIcon className={`w-4 h-4 flex-shrink-0 ${isHighlighted ? 'text-white' : 'text-brand-primary'}`} />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex-shrink-0 ${
                          isHighlighted
                            ? 'bg-white/20 text-white'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                        }`}>
                          {groupLabel}
                        </span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 bg-gray-50 dark:bg-gray-800/60 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
              <span>↑↓ navegar · Enter abrir</span>
              <span>Esc cerrar</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
