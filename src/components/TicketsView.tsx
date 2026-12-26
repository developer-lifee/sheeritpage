import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, User, CheckCircle, RefreshCw, AlertTriangle, ExternalLink, Users, Columns, LogOut, Lock, Search, Send, Smile, Key, Home, ArrowLeft, ShieldAlert, Bot, Unlock, ChevronDown, ChevronUp, Maximize2, Minimize2, Archive, TrendingUp, Keyboard, Mic, Square, Trash2, Plus, History, Clock, Calendar, Activity, Sparkles, Loader2 } from 'lucide-react';
import { isDemoMode, DEMO_TICKETS } from '../utils/demoMode';
import { OtpLogsModal } from './OtpLogsModal';

interface AccountInfo {
  streaming: string;
  correo: string;
  nombrePerfil: string;
}

// Helper: limpiar LIDs y sufijos de WhatsApp del teléfono
const cleanPhone = (phone: string): string => {
  if (!phone) return '';
  return phone.replace(/@(lid|c\.us)/g, '').replace(/^\+/, '');
};

// Caché en memoria de fotos de perfil de WhatsApp
const waAvatarClientCache = new Map<string, string | null>();

const WhatsAppAvatar: React.FC<{ phone?: string; name?: string; apiUrl: string; size?: 'sm' | 'md' }> = ({
  phone,
  name,
  apiUrl,
  size = 'md'
}) => {
  const key = String(phone || '').trim();
  const [url, setUrl] = useState<string | null>(() => (key && waAvatarClientCache.has(key) ? (waAvatarClientCache.get(key) || null) : null));
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
    if (!key) {
      setUrl(null);
      return;
    }
    if (waAvatarClientCache.has(key)) {
      setUrl(waAvatarClientCache.get(key) || null);
      return;
    }
    let cancelled = false;
    fetch(`${apiUrl}/api/admin/chat-avatar?phone=${encodeURIComponent(key)}`)
      .then(r => r.json())
      .then(data => {
        const fetched = data && data.success && data.url ? String(data.url) : null;
        waAvatarClientCache.set(key, fetched);
        if (!cancelled) setUrl(fetched);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => { cancelled = true; };
  }, [key, apiUrl]);

  const dims = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm';
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';

  if (url && !broken) {
    return (
      <img
        src={url}
        alt={name || 'Avatar'}
        onError={() => setBroken(true)}
        className={`${dims} rounded-full object-cover border border-emerald-500/30 shrink-0 bg-gray-200 dark:bg-gray-800`}
      />
    );
  }
  return (
    <div className={`${dims} rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center justify-center font-bold shrink-0`}>
      {initial}
    </div>
  );
};

// Helper: Identificar si es un LID de privacidad de WhatsApp
const isLidNumber = (phoneStr: string): boolean => {
  if (!phoneStr) return false;
  const raw = phoneStr.toLowerCase();
  if (raw.includes('@lid')) return true;
  const clean = raw.replace(/[^0-9]/g, '');
  if (clean.length >= 14) return true;
  if (clean.length === 13 && !clean.startsWith('573') && !clean.startsWith('52')) return true;
  return false;
};

// Helper: Formatear teléfono o identificador LID para la interfaz
const formatPhoneDisplay = (phone: string): string => {
  if (!phone) return '';
  const cleaned = phone.replace(/@(lid|c\.us)/g, '').replace(/^\+/, '').trim();
  if (!cleaned) return '';
  if (isLidNumber(phone) || isLidNumber(cleaned)) {
    return `ID Privado (LID): ${cleaned.length > 10 ? cleaned.slice(0, 4) + '...' + cleaned.slice(-4) : cleaned}`;
  }
  return `+${cleaned}`;
};

interface Ticket {
  userId: string;
  phone: string;
  nombre: string;
  state: string;
  lastHumanInteraction: number | null;
  agent: string | null;
  lastMessage: string;
  lastMessageTime: number | null;
  lastMessageFromMe?: boolean;
  isProbablyFinished?: boolean;
  waitingHumanMode?: 'bot' | 'advisor';
  sourceLine?: '311' | '310';
  accounts?: AccountInfo[];
  summary?: string;
  queuePosition?: number | null;
}

interface TicketsViewProps {
  agentEmail: string;
  agentName: string;
  onLogout: () => void;
}

interface ChatReaction {
  emoji: string;
  count: number;
  fromMe?: boolean;
}

interface ChatMessage {
  id: string | null;
  body: string;
  fromMe: boolean;
  timestamp: number;
  type: string;
  hasMedia: boolean;
  mediaPath?: string | null;
  mediaMime?: string | null;
  reactions?: ChatReaction[];
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

const COMMON_EMOJIS = ['🦈', '🟦', '🍃'];

const detectClaudeLink = (text: string | null) => {
  if (!text) return null;
  const match = text.match(/https:\/\/claude\.ai\/login\S+/);
  return match ? match[0] : null;
};

function formatExcelDate(excelDate: any): string {
  if (!excelDate) return '-';
  const str = excelDate.toString().trim();
  if (isNaN(str)) {
    return str;
  }
  try {
    const serial = parseFloat(str);
    const date = new Date((serial - 25569) * 86400 * 1000);
    if (!isNaN(date.getTime())) {
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const day = String(date.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  } catch (e) {}
  return str;
}

const formatMessageDate = (timestamp: number) => {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) {
    return 'Hoy';
  } else if (date.toDateString() === yesterday.toDateString()) {
    return 'Ayer';
  } else {
    return date.toLocaleDateString('es-ES', { weekday: 'long', month: 'long', day: 'numeric' });
  }
};

const getApiUrl = () => {
  return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
    ? 'http://localhost:3000'
    : window.location.origin;
};

const logAuditAction = async (action: string, details: any) => {
  try {
    const email = localStorage.getItem('ticket_agent_email') || 'unknown';
    const name = localStorage.getItem('ticket_agent_name') || 'unknown';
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

export const TicketsView: React.FC<TicketsViewProps> = ({ agentEmail, agentName, onLogout }) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [allChats, setAllChats] = useState<Ticket[]>([]);
  const [loadingAllChats, setLoadingAllChats] = useState(false);
  const [chatFilter, setChatFilter] = useState<'my' | 'all_tickets' | 'all_chats' | 'heavy'>('all_tickets');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOtpLogsModal, setShowOtpLogsModal] = useState(false);

  // States for Heavy Tickets (Internal Tasks)
  const [heavyTickets, setHeavyTickets] = useState<any[]>([]);
  const [heavySubTab, setHeavySubTab] = useState<'active' | 'archived'>('active');
  const [activeHeavyTicket, setActiveHeavyTicket] = useState<any | null>(null);
  const [heavyComments, setHeavyComments] = useState<any[]>([]);
  const [loadingHeavyComments, setLoadingHeavyComments] = useState(false);
  const [newHeavyCommentText, setNewHeavyCommentText] = useState('');
  const [submittingHeavyComment, setSubmittingHeavyComment] = useState(false);

  // Modal creation states for Heavy Tickets
  const [showCreateHeavyModal, setShowCreateHeavyModal] = useState(false);
  const [newHeavyTitle, setNewHeavyTitle] = useState('');
  const [newHeavyDescription, setNewHeavyDescription] = useState('');
  const [newHeavyPriority, setNewHeavyPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [newHeavyAgent, setNewHeavyAgent] = useState(agentName || '');
  const [newHeavyInitialComment, setNewHeavyInitialComment] = useState('');
  const [creatingHeavyTicket, setCreatingHeavyTicket] = useState(false);
  const [activeAgents, setActiveAgents] = useState<string[]>([]);
  
  // Metrics state
  const [showMetricsModal, setShowMetricsModal] = useState(false);
   const [metricsData, setMetricsData] = useState<{
     summary: { agent: string; count: number }[];
     summaryToday?: { agent: string; count: number }[];
     recent: { id?: number; phone: string; customerName: string; agent: string; category?: string; durationSeconds?: number; claimedAt?: string; resolvedAt: string }[];
     weeklyFlow?: { day_label: string; agent: string; count: number }[];
     realActivityToday?: {
       agent: string;
       isSystem?: boolean;
       ticketsResolved: number;
       dbActions: number;
       cuts: number;
       renewals: number;
       edits: number;
       commits?: number;
       contentCount?: number;
       totalRealActions: number;
       firstActionAt?: string | null;
       lastActionAt?: string | null;
     }[];
     dbActivity7d?: {
       agent: string;
       isSystem?: boolean;
       dbActions: number;
       cuts: number;
       renewals: number;
       edits: number;
     }[];
     engineeringActivity?: {
       owner: string;
       commitsToday: number;
       commits7d: number;
       commits30d?: number;
       commitsMonth: number;
       errorsBotToday?: number;
       errorsBot7d?: number;
       errorsBot30d?: number;
       errorsBotMonth?: number;
       byRepo?: {
         whatbotToday?: number;
         sheeritpageToday?: number;
         whatbot7d: number;
         sheeritpage7d: number;
         whatbot30d?: number;
         sheeritpage30d?: number;
         whatbotMonth: number;
         sheeritpageMonth: number;
       };
       recentCommits?: { repo: string; hash: string; subject: string; dateIso: string }[];
     };
     coachingActivity?: {
       owner: string;
       messagesToday: number;
       messages7d: number;
       messages30d: number;
       messagesMonth: number;
       byGroup?: { chatId: string; label: string; today: number; last30d: number }[];
     };
     contentActivity?: {
       owner: string;
       contentToday: number;
       content7d: number;
       contentMonth: number;
       recentItems?: {
         id: number;
         agent_name: string;
         network: string;
         content_type: string;
         description: string;
         url?: string | null;
         has_media?: number;
         created_at: string;
       }[];
     };
   } | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(false);
  const [hiddenChartAgents, setHiddenChartAgents] = useState<Set<string>>(new Set());
  const [metricsSearch, setMetricsSearch] = useState('');
  const [metricsAgentFilter, setMetricsAgentFilter] = useState('todos');

  // Helper para formatear fecha y hora de resolución de tickets
  const formatResolutionTime = (raw: any) => {
    if (!raw) return { dateStr: '-', timeStr: '-' };
    try {
      let d: Date;
      if (raw instanceof Date) {
        d = raw;
      } else if (typeof raw === 'number' || (/^\d+$/.test(String(raw).trim()))) {
        const num = Number(raw);
        d = new Date(num < 10000000000 ? num * 1000 : num);
      } else {
        const s = String(raw).trim();
        d = new Date(s.includes('T') ? s : s.replace(' ', 'T'));
      }
      if (isNaN(d.getTime())) return { dateStr: String(raw), timeStr: '' };

      const dateStr = d.toLocaleDateString('es-CO', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
      const timeStr = d.toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
      return { dateStr, timeStr };
    } catch {
      return { dateStr: String(raw), timeStr: '' };
    }
  };

  // Account History state
  const [showAccountHistoryModal, setShowAccountHistoryModal] = useState(false);
  const [accountHistoryEmail, setAccountHistoryEmail] = useState('');
  const [accountHistoryData, setAccountHistoryData] = useState<any[]>([]);
  const [loadingAccountHistory, setLoadingAccountHistory] = useState(false);

  const handleViewAccountHistory = async (email: string) => {
    setAccountHistoryEmail(email);
    setLoadingAccountHistory(true);
    setShowAccountHistoryModal(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/account-history?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        const data = await res.json();
        setAccountHistoryData(data);
      } else {
        setAccountHistoryData([]);
      }
    } catch (e) {
      console.error("Error fetching account history:", e);
      setAccountHistoryData([]);
    } finally {
      setLoadingAccountHistory(false);
    }
  };

  const openChatFromResolved = (rec: { phone: string; customerName: string; agent: string; category?: string; resolvedAt: string }) => {
    const rawDigits = String(rec.phone || '').replace(/\D/g, '');
    if (!rawDigits) return;
    const tempChat: Ticket = {
      userId: `${rawDigits}@c.us`,
      phone: rawDigits,
      nombre: rec.customerName || `Cliente +${rawDigits}`,
      state: 'resolved',
      agent: rec.agent,
      lastHumanInteraction: new Date(rec.resolvedAt).getTime(),
      lastMessage: `Ticket resuelto (${rec.category || 'Atención General'})`,
      lastMessageTime: new Date(rec.resolvedAt).getTime(),
      summary: `Resuelto por ${rec.agent} (${rec.category || 'Atención General'})`,
      accounts: []
    };
    setTickets(prev => [tempChat, ...prev.filter(t => t.userId !== tempChat.userId)]);
    setChatFilter('all_chats');
    setActiveChatTicket(tempChat);
    setShowMetricsModal(false);
    setTimeout(() => fetchChatMessages(true), 150);
  };

  const fetchMetrics = async () => {
    setLoadingMetrics(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/metrics`);
      if (res.ok) {
        const data = await res.json();
        setMetricsData(data);
      }
    } catch (e) {
      console.error("Error fetching metrics:", e);
    } finally {
      setLoadingMetrics(false);
    }
  };

  // Drag and drop state
  const [draggedPhone, setDraggedPhone] = useState<string | null>(null);
  const [draggedOverColumn, setDraggedOverColumn] = useState<'unassigned' | 'me' | 'other' | null>(null);

  // Custom resolve dialog state
  const [resolveDialog, setResolveDialog] = useState<{
    phone: string;
    nombre: string;
    sharedTickets: { ticket: Ticket; matchingAccounts: AccountInfo[] }[];
    showResetDevicesOption?: boolean;
  } | null>(null);
  const [resolveResetDevices, setResolveResetDevices] = useState(false);
  const [isResolving, setIsResolving] = useState(false);

  // Manual device/token counter reset modal state
  const [manualResetModal, setManualResetModal] = useState<{
    phone: string;
    nombre: string;
  } | null>(null);
  const [manualResetConfirmed, setManualResetConfirmed] = useState(false);
  const [isManualResetting, setIsManualResetting] = useState(false);

  // Custom assign dialog state
  const [assignDialog, setAssignDialog] = useState<{
    phone: string;
  } | null>(null);

  // LIVE CHAT STATE
  const [activeChatTicket, setActiveChatTicket] = useState<Ticket | null>(null);
  const [selectedSendLine, setSelectedSendLine] = useState<'311' | '310'>('311');
  useEffect(() => {
    setSelectedSendLine(activeChatTicket?.sourceLine === '310' ? '310' : '311');
  }, [activeChatTicket?.userId, activeChatTicket?.sourceLine]);
  const [rpaRecipesMap, setRpaRecipesMap] = useState<Record<string, { recipeId: number; name: string } | null>>({});
  const [rpaRunningMap, setRpaRunningMap] = useState<Record<string, { loading: boolean; progress: string }>>({});
  const [selectedAccountAlert, setSelectedAccountAlert] = useState<{ correo: string; streaming: string; nombrePerfil: string } | null>(null);
  const [availabilityOverrides, setAvailabilityOverrides] = useState<Record<string, { immediate: boolean; incident?: string; reason?: string }>>({});
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [newMsgText, setNewMsgText] = useState('');
  const [advisorEmoji, setAdvisorEmoji] = useState(() => {
    const stored = localStorage.getItem('advisor_emoji');
    if (stored && ['🦈', '🟦', '🍃'].includes(stored)) return stored;
    
    const lower = (agentEmail || '').toLowerCase();
    if (lower.includes('camilo')) return '🦈';
    if (lower.includes('estebanavila182')) return '🟦';
    if (lower.includes('esclepiades') || lower.includes('esclapiades') || lower.includes('escle') || lower.includes('escla')) return '🍃';
    return '🦈'; // default fallback
  });
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showVinculosPanel, setShowVinculosPanel] = useState(false);
  const [showShortcutsBar, setShowShortcutsBar] = useState(false);
  const [bulkSharedMessage, setBulkSharedMessage] = useState('');
  const [showBulkSharedInput, setShowBulkSharedInput] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);
  const [syncingChat, setSyncingChat] = useState(false);
  const [showShortcutsMenu, setShowShortcutsMenu] = useState(false);
  const [shortcutsFilter, setShortcutsFilter] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [improvingMsg, setImprovingMsg] = useState(false);

  const handleImproveDraft = async () => {
    const draft = newMsgText.trim();
    if (!draft || improvingMsg || sendingMsg) return;
    setImprovingMsg(true);
    try {
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/admin/chat-messages/improve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: draft })
      });
      const data = await res.json();
      if (data.success && data.improved) {
        setNewMsgText(data.improved);
      } else {
        alert(data.message || 'No se pudo mejorar la redacción.');
      }
    } catch {
      alert('Error de conexión al mejorar la redacción.');
    } finally {
      setImprovingMsg(false);
    }
  };
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, messageId: string, messageBody: string, isFromMe: boolean } | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ id: string, body: string } | null>(null);

  // Create ticket states
  const [showCreateTicketModal, setShowCreateTicketModal] = useState(false);
  const [newTicketPhone, setNewTicketPhone] = useState('');
  const [newTicketName, setNewTicketName] = useState('');
  const [newTicketReason, setNewTicketReason] = useState('');

  // Client Profile states
  const [showClientProfileModal, setShowClientProfileModal] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState<any>(null);
  const [profileEditing, setProfileEditing] = useState<{
    phone: string;
    fullname: string;
    email: string;
    notes: string;
  } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [ticketTotal, setTicketTotal] = useState<number | null>(null);
  const [ticketSaldo, setTicketSaldo] = useState<number | null>(null);
  const [updatingTicketState, setUpdatingTicketState] = useState(false);

  useEffect(() => {
    const handleCloseMenu = () => setContextMenu(null);
    window.addEventListener('click', handleCloseMenu);
    return () => window.removeEventListener('click', handleCloseMenu);
  }, []);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [failedMessages, setFailedMessages] = useState<Array<{
    id: string;
    body: string;
    type: 'text' | 'audio';
    mediaPath?: string;
    mediaMime?: string;
    base64Audio?: string;
    timestamp: number;
    phone: string;
  }>>([]);
  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    me: true,
    unassigned: true,
    other: false,
    probablyFinished: false,
    archived: false,
    accounts: false,
    subjects: false
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const fetchSingleSend = async (phone: string, messageText: string) => {
    const apiUrl = getApiUrl();
    const res = await fetch(`${apiUrl}/api/admin/chat-messages/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: phone,
        message: messageText,
        emoji: advisorEmoji,
        agentName: agentName,
        fromLine: selectedSendLine
      })
    });
    return res.json();
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const lastActivePhoneRef = useRef<string>('');
  const recentlyResolvedPhonesRef = useRef<Map<string, number>>(new Map());

  const isRecentlyResolvedLocally = (rawPhone: string) => {
    if (!rawPhone) return false;
    const clean = String(rawPhone).replace(/\D/g, '');
    const last10 = clean.slice(-10);
    const now = Date.now();
    for (const [p, timestamp] of recentlyResolvedPhonesRef.current.entries()) {
      if (now - timestamp > 60000) {
        recentlyResolvedPhonesRef.current.delete(p);
        continue;
      }
      if (p === clean || p === last10 || (clean.length >= 10 && clean.endsWith(p)) || (p.length >= 10 && p.endsWith(clean))) {
        return true;
      }
    }
    return false;
  };

  const isSamePhone = (p1?: string | null, p2?: string | null): boolean => {
    if (!p1 || !p2) return false;
    if (p1 === p2) return true;
    const c1 = String(p1).replace(/\D/g, '');
    const c2 = String(p2).replace(/\D/g, '');
    if (!c1 || !c2) return false;
    if (c1 === c2) return true;
    const l1 = c1.slice(-10);
    const l2 = c2.slice(-10);
    return Boolean(l1 && l2 && l1.length >= 7 && l2.length >= 7 && (l1 === l2 || c1.endsWith(l2) || c2.endsWith(l1)));
  };

  const fetchTickets = (isSilent = false, currentFilter = chatFilter) => {
    if (!agentEmail) return;

    if (isDemoMode()) {
      setTickets(DEMO_TICKETS as any);
      setAllChats(DEMO_TICKETS as any);
      setLoading(false);
      setLoadingAllChats(false);
      return;
    }

    const apiUrl = getApiUrl();
    const isAllChats = currentFilter === 'all_chats';

    if (isAllChats) {
      if (!isSilent && allChats.length === 0) setLoadingAllChats(true);
      fetch(`${apiUrl}/api/admin/tickets?allChats=true`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) setAllChats(data);
          setLoadingAllChats(false);
        })
        .catch((err) => {
          console.error('Error fetching all chats:', err);
          setLoadingAllChats(false);
        });
    } else {
      const shouldShowLoading = !isSilent && tickets.length === 0;
      if (shouldShowLoading) setLoading(true);
      setError('');

      fetch(`${apiUrl}/api/admin/tickets`)
        .then((res) => {
          if (!res.ok) throw new Error('Error al obtener los tickets');
          return res.json();
        })
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setTickets(list.filter(t => !isRecentlyResolvedLocally(t.phone)));
          setLoading(false);
        })
        .catch((err) => {
          console.error('Error fetching tickets:', err);
          setError('No se pudo conectar con el bot. Asegúrate de que el backend esté encendido.');
          setLoading(false);
        });
    }
  };

  const fetchAvailabilityOverrides = async () => {
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/availability`);
      if (res.ok) {
        const data = await res.json();
        setAvailabilityOverrides(data || {});
      }
    } catch (e) {
      console.error('[Availability] Error al cargar overrides:', e);
    }
  };

  // Reset ticket-specific UI states when changing active ticket
  useEffect(() => {
    setSelectedAccountAlert(null);
    setShowBulkSharedInput(false);
    setBulkSharedMessage('');
    setShowVinculosPanel(false);
    setNewMsgText('');
    setChatMessages([]); // Limpiar mensajes del chat anterior de inmediato sin afectar la renderizacion
  }, [activeChatTicket?.userId, activeChatTicket?.phone]);

  const fetchActiveAgents = async () => {
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/agents`);
      if (res.ok) {
        const data = await res.json();
        const names: string[] = Array.isArray(data?.agents)
          ? data.agents
              .filter((a: any) => String(a.status || '').toLowerCase() === 'active')
              .map((a: any) => String(a.fullname || a.username || '').trim())
              .filter(Boolean)
          : [];
        setActiveAgents(names);
      }
    } catch (e) {
      console.error('[Agents] Error cargando asesores activos:', e);
    }
  };

  // Poll for tickets and load overrides
  useEffect(() => {
    if (agentEmail) {
      fetchAvailabilityOverrides();
      fetchActiveAgents();
    }
  }, [agentEmail, activeChatTicket?.phone]);

  const fetchHeavyTickets = async (isSilent = false) => {
    if (!agentEmail) return;
    const shouldShowLoading = !isSilent && heavyTickets.length === 0;
    if (shouldShowLoading) setLoading(true);
    setError('');
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets`);
      if (!res.ok) throw new Error('Error al obtener tickets pesados');
      const data = await res.json();
      if (data.success) {
        setHeavyTickets(data.tickets || []);
      }
    } catch (err: any) {
      console.error('Error fetching heavy tickets:', err);
      setError(err.message || 'No se pudieron cargar las labores internas.');
    } finally {
      setLoading(false);
    }
  };

  const fetchHeavyComments = async (ticketId: number) => {
    setLoadingHeavyComments(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets/${ticketId}/comments`);
      const data = await res.json();
      if (data.success) {
        setHeavyComments(data.comments || []);
      }
    } catch (e) {
      console.error("Error fetching comments:", e);
    } finally {
      setLoadingHeavyComments(false);
    }
  };

  useEffect(() => {
    if (activeHeavyTicket) {
      fetchHeavyComments(activeHeavyTicket.id);
    } else {
      setHeavyComments([]);
    }
  }, [activeHeavyTicket?.id]);

  const handleCreateHeavyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHeavyTitle.trim()) return;
    setCreatingHeavyTicket(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newHeavyTitle,
          description: newHeavyDescription,
          priority: newHeavyPriority,
          assigned_agent: newHeavyAgent,
          initial_comment: newHeavyInitialComment,
          created_by_email: agentEmail || '',
          created_by_name: agentName || ''
        })
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateHeavyModal(false);
        setNewHeavyTitle('');
        setNewHeavyDescription('');
        setNewHeavyPriority('medium');
        setNewHeavyAgent(agentName || '');
        setNewHeavyInitialComment('');
        await fetchHeavyTickets(false);
        logAuditAction('create_heavy_ticket', { title: newHeavyTitle, agent: newHeavyAgent });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCreatingHeavyTicket(false);
    }
  };

  const handleUpdateHeavyTicket = async (updatedFields: any) => {
    if (!activeHeavyTicket) return;
    const apiUrl = getApiUrl();
    const payload = {
      title: activeHeavyTicket.title,
      description: activeHeavyTicket.description,
      priority: activeHeavyTicket.priority,
      status: activeHeavyTicket.status,
      assigned_agent: activeHeavyTicket.assigned_agent,
      actor_email: agentEmail || '',
      actor_name: agentName || '',
      ...updatedFields
    };
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets/${activeHeavyTicket.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        setActiveHeavyTicket((prev: any) => ({ ...prev, ...updatedFields }));
        await fetchHeavyTickets(true);
        logAuditAction('update_heavy_ticket', { id: activeHeavyTicket.id, fields: updatedFields });
      }
    } catch (e) {
      console.error("Error updating heavy ticket:", e);
    }
  };

  const handleDeleteHeavyTicket = async (ticketId: number) => {
    if (!window.confirm("¿Estás seguro de que deseas eliminar esta labor/ticket pesado?")) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets/${ticketId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setActiveHeavyTicket(null);
        await fetchHeavyTickets(false);
        logAuditAction('delete_heavy_ticket', { id: ticketId });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddHeavyComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHeavyTicket || !newHeavyCommentText.trim()) return;
    setSubmittingHeavyComment(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/heavy-tickets/${activeHeavyTicket.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_name: agentName || 'Asesor',
          agent_email: agentEmail || '',
          comment: newHeavyCommentText
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewHeavyCommentText('');
        await fetchHeavyComments(activeHeavyTicket.id);
        await fetchHeavyTickets(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingHeavyComment(false);
    }
  };

  // Poll for tickets (paused when tab is in background to save server load)
  useEffect(() => {
    if (!agentEmail) return;
    const isHeavy = chatFilter === 'heavy';
    if (isHeavy) {
      fetchHeavyTickets(false);
    } else {
      fetchTickets(false, chatFilter);
    }

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (isHeavy) {
        fetchHeavyTickets(true);
      } else {
        fetchTickets(true, chatFilter);
      }
    }, 15000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (isHeavy) fetchHeavyTickets(true);
        else fetchTickets(true, chatFilter);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [agentEmail, chatFilter]);

  // Poll chat messages if a chat is active (paused when tab is in background)
  useEffect(() => {
    if (!activeChatTicket) return;

    fetchChatMessages(false); // Carga inicial no silenciosa para mostrar el spinner de carga
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetchChatMessages(true);
    }, 6000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchChatMessages(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeChatTicket?.phone]);

  // Check which accounts of the active ticket have RPA recipes configured
  useEffect(() => {
    if (!activeChatTicket || !activeChatTicket.accounts || activeChatTicket.accounts.length === 0) {
      setRpaRecipesMap({});
      return;
    }

    const checkRpaRecipes = async () => {
      const newMap: Record<string, { recipeId: number; name: string } | null> = {};
      const promises = activeChatTicket.accounts!.map(async (acc) => {
        if (!acc.correo) return;
        try {
          const res = await fetch(`${getApiUrl()}/api/admin/rpa/check-recipe?email=${encodeURIComponent(acc.correo)}`);
          const data = await res.json();
          if (data.success && data.hasRecipe) {
            newMap[acc.correo] = { recipeId: data.recipeId, name: data.recipeName };
          } else {
            newMap[acc.correo] = null;
          }
        } catch (e) {
          console.error('[RPA Check] Error buscando receta:', e);
          newMap[acc.correo] = null;
        }
      });

      await Promise.all(promises);
      setRpaRecipesMap(newMap);
    };

    checkRpaRecipes();
  }, [activeChatTicket?.phone]);

  // Scroll to bottom on new messages
  useEffect(() => {
    const container = chatContainerRef.current;
    if (!container) return;
    
    const currentPhone = activeChatTicket?.phone || '';
    const isNewChat = currentPhone !== lastActivePhoneRef.current;
    const isCloseToBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
    
    if (isNewChat || isCloseToBottom) {
      container.scrollTo({ top: container.scrollHeight, behavior: isNewChat ? 'auto' : 'smooth' });
      lastActivePhoneRef.current = currentPhone;
    }
  }, [chatMessages, activeChatTicket?.phone]);

  const fetchChatMessages = async (isSilent = false) => {
    if (!activeChatTicket) return;
    const requestedUserId = activeChatTicket.userId;
    if (!isSilent) setLoadingChat(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/chat-messages?phone=${requestedUserId}`);
      if (res.ok) {
        const data = await res.json();
        // Evitar sobreescribir el estado si el usuario selecciono otro chat mientras viajaba la peticion
        setChatMessages(prev => {
          return data;
        });
      }
    } catch (e) {
      console.error("Error fetching chat messages:", e);
    } finally {
      if (!isSilent) setLoadingChat(false);
    }
  };

  const handleSyncChatMessages = async () => {
    if (!activeChatTicket) return;
    setSyncingChat(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/chat-messages/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: activeChatTicket.userId })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.messages) {
          setChatMessages(data.messages);
        }
      }
    } catch (e) {
      console.error("Error syncing chat messages:", e);
    } finally {
      setSyncingChat(false);
    }
  };

  const fetchClientProfile = async (phone: string, force = false) => {
    setProfileLoading(true);
    setShowClientProfileModal(true);
    setProfileData(null);
    setProfileEditing(null);
    if (activeChatTicket) {
      setTicketTotal(activeChatTicket.total !== undefined && activeChatTicket.total !== null ? activeChatTicket.total : null);
      setTicketSaldo(activeChatTicket.saldo !== undefined && activeChatTicket.saldo !== null ? activeChatTicket.saldo : null);
    } else {
      setTicketTotal(null);
      setTicketSaldo(null);
    }
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/client-history?phone=${phone}${force ? '&force=true' : ''}`);
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
        setProfileEditing({
          phone: data.phone || phone,
          fullname: data.fullname || '',
          email: data.email || '',
          notes: data.notes || ''
        });
      }
    } catch (e) {
      console.error("Error fetching client profile:", e);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveProfileNotes = async () => {
    if (!profileEditing) return;
    setProfileSaving(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/client-history/save-notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileEditing)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setProfileData((prev: any) => prev ? { ...prev, fullname: profileEditing.fullname, email: profileEditing.email, notes: profileEditing.notes } : null);
          
          // Update activeChatTicket
          if (activeChatTicket && (activeChatTicket.phone === profileEditing.phone || activeChatTicket.userId === profileEditing.phone)) {
            setActiveChatTicket((prev: any) => prev ? { ...prev, name: profileEditing.fullname, fullname: profileEditing.fullname } : null);
          }
          
          // Update tickets list
          setTickets((prev: any[]) => prev.map(t => {
            const cleanT = t.phone ? t.phone.replace(/\D/g, '') : '';
            const cleanP = profileEditing.phone.replace(/\D/g, '');
            if (cleanT.endsWith(cleanP.slice(-10))) {
              return { ...t, name: profileEditing.fullname, fullname: profileEditing.fullname };
            }
            return t;
          }));
        }
      }
    } catch (e) {
      console.error("Error saving profile notes:", e);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveTicketState = async () => {
    if (!activeChatTicket) return;
    setUpdatingTicketState(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/update-state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: activeChatTicket.phone,
          total: ticketTotal,
          saldo: ticketSaldo
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          // Actualizar en el estado local de activeChatTicket
          setActiveChatTicket((prev: any) => prev ? { ...prev, total: ticketTotal, saldo: ticketSaldo } : null);
          
          // Actualizar en la lista de tickets
          setTickets((prev: any[]) => prev.map(t => {
            if (t.phone === activeChatTicket.phone || t.userId === activeChatTicket.userId) {
              return { ...t, total: ticketTotal, saldo: ticketSaldo };
            }
            return t;
          }));
          alert('Cobro del ticket actualizado correctamente en la memoria del bot.');
        }
      }
    } catch (e) {
      console.error("Error updating ticket state:", e);
      alert('Error al actualizar el cobro.');
    } finally {
      setUpdatingTicketState(false);
    }
  };

  const handleSendChatMessage = async (textToSend = newMsgText) => {
    if (!activeChatTicket || !textToSend.trim() || sendingMsg) return;
    setSendingMsg(true);
    const apiUrl = getApiUrl();
    
    // Add optimistic message immediately to the UI
    const tempId = `optimistic_${Date.now()}`;
    const tempMsg = {
      id: tempId,
      body: textToSend,
      fromMe: true,
      timestamp: Date.now(),
      type: 'text' as const,
      hasMedia: false,
      mediaPath: '',
      mediaMime: '',
      failed: false,
      sending: true
    };
    
    setChatMessages(prev => [...prev, tempMsg]);
    setNewMsgText(''); // Clear input immediately
    
    try {
      const res = await fetch(`${apiUrl}/api/admin/chat-messages/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: activeChatTicket.userId,
          message: textToSend,
          emoji: advisorEmoji,
          agentName: agentName,
          fromLine: selectedSendLine
        })
      });
      const data = await res.json();
      if (data.success) {
        // Fetch fresh chat messages list
        fetchChatMessages(true);
        logAuditAction('SEND_MESSAGE', { ticketPhone: activeChatTicket.phone, textLength: textToSend.length });
        if (!activeChatTicket.agent) {
          setActiveChatTicket(prev => prev ? { ...prev, agent: agentName } : null);
        }
        setTickets(prev => prev.map(t => t.userId === activeChatTicket.userId ? { ...t, lastMessage: textToSend, lastMessageTime: Date.now(), agent: t.agent || agentName } : t));
      } else {
        throw new Error(data.message || "Error al enviar");
      }
    } catch (err) {
      // Remove optimistic message on failure
      setChatMessages(prev => prev.filter(m => m.id !== tempId));
      
      const failedMsg = {
        id: `failed_${Date.now()}`,
        body: textToSend,
        type: 'text' as const,
        timestamp: Date.now(),
        phone: activeChatTicket.userId
      };
      setFailedMessages(prev => [...prev, failedMsg]);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!newTicketPhone.trim()) {
      alert("Por favor ingresa un número de teléfono.");
      return;
    }
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: newTicketPhone,
          name: newTicketName || undefined,
          reason: newTicketReason || undefined,
          agentName: agentName
        })
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        setTickets(prev => {
          const filtered = prev.filter(t => t.userId !== data.ticket.userId);
          return [data.ticket, ...filtered];
        });
        setActiveChatTicket(data.ticket);
        setShowCreateTicketModal(false);
        setNewTicketPhone('');
        setNewTicketName('');
        setNewTicketReason('');
        setTimeout(() => fetchChatMessages(true), 300);
      } else {
        alert(data.message || "Error al crear el ticket");
      }
    } catch (e: any) {
      console.error(e);
      alert("Error de conexión al servidor: " + e.message);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Error al iniciar grabación de audio:", err);
      alert("No se pudo acceder al micrófono. Por favor verifica los permisos del navegador.");
    }
  };

  const stopRecording = async (shouldSend: boolean) => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;
    if (!recorder) {
      setIsRecording(false);
      return;
    }

    setIsRecording(false);

    const processRecording = new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        const stream = recorder.stream;
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }

        if (shouldSend && audioChunksRef.current.length > 0 && activeChatTicket) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/ogg; codecs=opus' });
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64Audio = reader.result as string;
            const apiUrl = getApiUrl();
            try {
              const res = await fetch(`${apiUrl}/api/admin/chat-messages/send-audio`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  phone: activeChatTicket.userId,
                  audio: base64Audio,
                  mimetype: 'audio/ogg',
                  agentName: agentName
                })
              });
              const data = await res.json();
              if (data.success) {
                fetchChatMessages(true);
                logAuditAction('SEND_VOICE_NOTE', { ticketPhone: activeChatTicket.phone });
                if (!activeChatTicket.agent) {
                  setActiveChatTicket(prev => prev ? { ...prev, agent: agentName } : null);
                }
                fetchTickets(true);
              } else {
                throw new Error(data.message || "Error al enviar audio");
              }
            } catch (err) {
              console.error("Error connection sending audio", err);
              const failedAudio = {
                id: `failed_${Date.now()}`,
                body: '',
                type: 'audio' as const,
                mediaPath: '',
                mediaMime: 'audio/ogg',
                base64Audio: base64Audio,
                timestamp: Date.now(),
                phone: activeChatTicket.userId
              };
              setFailedMessages(prev => [...prev, failedAudio]);
            }
          };
        }
        resolve();
      };
    });

    recorder.stop();
    await processRecording;
  };

  const formatDuration = (sec: number) => {
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const handleRetryMessage = async (failedMsg: typeof failedMessages[0]) => {
    if (!activeChatTicket) return;
    const apiUrl = getApiUrl();

    try {
      if (failedMsg.type === 'text') {
        const res = await fetch(`${apiUrl}/api/admin/chat-messages/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: failedMsg.phone,
            message: failedMsg.body,
            emoji: advisorEmoji,
            agentName: agentName,
            fromLine: selectedSendLine
          })
        });
        const data = await res.json();
        if (data.success) {
          setFailedMessages(prev => prev.filter(m => m.id !== failedMsg.id));
          fetchChatMessages(true);
          logAuditAction('SEND_MESSAGE', { ticketPhone: activeChatTicket.phone, textLength: failedMsg.body.length });
          if (!activeChatTicket.agent) {
            setActiveChatTicket(prev => prev ? { ...prev, agent: agentName } : null);
          }
          fetchTickets(true);
        } else {
          alert(`Error al reintentar: ${data.message}`);
        }
      } else if (failedMsg.type === 'audio' && failedMsg.base64Audio) {
        const res = await fetch(`${apiUrl}/api/admin/chat-messages/send-audio`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: failedMsg.phone,
            audio: failedMsg.base64Audio,
            mimetype: 'audio/ogg',
            agentName: agentName
          })
        });
        const data = await res.json();
        if (data.success) {
          setFailedMessages(prev => prev.filter(m => m.id !== failedMsg.id));
          fetchChatMessages(true);
          logAuditAction('SEND_VOICE_NOTE', { ticketPhone: activeChatTicket.phone });
          if (!activeChatTicket.agent) {
            setActiveChatTicket(prev => prev ? { ...prev, agent: agentName } : null);
          }
          fetchTickets(true);
        } else {
          alert(`Error al reintentar envío de audio: ${data.message}`);
        }
      }
    } catch (err) {
      alert("Error de conexión al reintentar envío.");
    }
  };

  const handleDismissFailedMessage = (id: string) => {
    setFailedMessages(prev => prev.filter(m => m.id !== id));
  };

  const handleExecuteRpaFromChat = async (email: string, recipeId: number) => {
    // Prevent running multiple times for the same account concurrently
    if (rpaRunningMap[email]?.loading) return;

    setRpaRunningMap(prev => ({
      ...prev,
      [email]: { loading: true, progress: 'Iniciando navegador en el servidor...' }
    }));

    try {
      const res = await fetch(`${getApiUrl()}/api/admin/rpa/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipeId,
          variables: { CUSTOMER_EMAIL: email }
        })
      });
      const data = await res.json();

      if (data.success && data.jobId) {
        const jobId = data.jobId;
        
        // Start polling the job status
        const interval = setInterval(async () => {
          try {
            const statusRes = await fetch(`${getApiUrl()}/api/admin/rpa/job-status/${jobId}`);
            const statusData = await statusRes.json();

            if (statusData.success && statusData.job) {
              const job = statusData.job;
              const isFinished = job.status !== 'running';

              setRpaRunningMap(prev => ({
                ...prev,
                [email]: {
                  loading: !isFinished,
                  progress: job.progress || 'Procesando en segundo plano...'
                }
              }));

              if (isFinished) {
                clearInterval(interval);
                
                if (job.status === 'success') {
                  const code = Object.values(job.result || {}).find((v: any) => v && v.toString().trim().length >= 4);
                  if (code) {
                    setNewMsgText(prev => prev + (prev ? ' ' : '') + code);
                  } else {
                    setNewMsgText(prev => prev + (prev ? '\n' : '') + 'Automatización completada. No se pudo leer el código en pantalla.');
                  }
                } else {
                  // If it failed or has a warning (like the 20 minutes expiration warning)
                  const errorMsg = job.error || 'La receta falló en su ejecución.';
                  setNewMsgText(prev => prev + (prev ? '\n' : '') + errorMsg);
                }
              }
            }
          } catch (pollErr) {
            console.error('[RPA Poll Chat Error]', pollErr);
          }
        }, 3000);

      } else {
        setRpaRunningMap(prev => ({
          ...prev,
          [email]: { loading: false, progress: '' }
        }));
        alert(data.error || 'No se pudo iniciar la tarea RPA.');
      }
    } catch (err: any) {
      setRpaRunningMap(prev => ({
        ...prev,
        [email]: { loading: false, progress: '' }
      }));
      alert('Error de red al intentar ejecutar la receta RPA: ' + err.message);
    }
  };

  const sendHogarNetflixTemplate = () => {
    if (!activeChatTicket) return;
    const text = `🤖 Para actualizar tu hogar de Netflix, abre este enlace desde tu celular o TV:\n👉 https://sheerit.co/verificar?tel=${activeChatTicket.phone}`;
    setNewMsgText(prev => (prev ? prev + "\n" + text : text));
  };

  const insertCredentials = (acc: AccountInfo | null) => {
    if (!activeChatTicket) return;
    let text = `🤖 *Tus credenciales de ingreso de Sheerit Store* 🔑:\n\n`;
    if (acc) {
      text += `📺 Plataforma: *${acc.streaming}*\n📧 Correo: \`${acc.correo}\`\n👤 Perfil: *${acc.nombrePerfil}*\n\n`;
    } else if (activeChatTicket.accounts) {
      activeChatTicket.accounts.forEach(a => {
        text += `📺 Plataforma: *${a.streaming}*\n📧 Correo: \`${a.correo}\`\n👤 Perfil: *${a.nombrePerfil}*\n\n`;
      });
    }
    text += `_Por favor, ingresa con estos datos. Si te pide un código de verificación, escríbeme aquí la palabra *codigo*._`;
    setNewMsgText(prev => (prev ? prev + "\n" + text : text));
  };

  const insertCobroTemplate = () => {
    if (!activeChatTicket) return;
    const text = `🤖 *Recordatorio de Pago / Renovación Sheerit Store* 💰\n\nPor favor realiza tu transferencia usando nuestra *Llave Bre-V:* \`0087387259\` (RECOMENDADO: entrega inmediata ⚡)\n\nValor: $`;
    setNewMsgText(prev => (prev ? prev + "\n" + text : text));
  };

  const handleDragStart = (e: React.DragEvent, phone: string) => {
    e.dataTransfer.setData('text/plain', phone);
    setDraggedPhone(phone);
  };

  const handleDragOver = (e: React.DragEvent, column: 'unassigned' | 'me' | 'other') => {
    e.preventDefault();
    setDraggedOverColumn(column);
  };

  const handleDrop = async (e: React.DragEvent, targetColumn: 'unassigned' | 'me' | 'other') => {
    e.preventDefault();
    setDraggedOverColumn(null);
    const phone = e.dataTransfer.getData('text/plain') || draggedPhone;
    setDraggedPhone(null);
    if (!phone) return;

    if (targetColumn === 'unassigned') {
      setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, agent: null } : t));
      if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
        setActiveChatTicket(prev => prev ? { ...prev, agent: null } : null);
      }
      await executeClaim(phone, '');
    } else if (targetColumn === 'me') {
      setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, agent: agentName } : t));
      if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
        setActiveChatTicket(prev => prev ? { ...prev, agent: agentName } : null);
      }
      await executeClaim(phone, agentName);
    } else if (targetColumn === 'other') {
      setAssignDialog({ phone });
    }
  };

  const executeClaim = async (phone: string, targetAgent: string) => {
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, agent: targetAgent })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message || result.error || 'Error desconocido al procesar la solicitud'}`);
      } else {
        logAuditAction('CLAIM_TICKET', { ticketPhone: phone, claimedBy: targetAgent || 'UNASSIGNED' });
      }
      fetchTickets(true);
    } catch (err) {
      alert('❌ Error al conectar con el backend.');
      fetchTickets(true);
    }
  };

  const handleToggleMode = async (phone: string, currentMode: 'bot' | 'advisor') => {
    const nextMode = currentMode === 'bot' ? 'advisor' : 'bot';
    setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, waitingHumanMode: nextMode } : t));
    if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
      setActiveChatTicket(prev => prev ? { ...prev, waitingHumanMode: nextMode } : null);
    }
    
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/update-mode`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, mode: nextMode })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message}`);
      } else {
        logAuditAction('TOGGLE_BOT_MODE', { ticketPhone: phone, nextMode });
      }
      fetchTickets(true);
    } catch (err) {
      alert('❌ Error al cambiar el modo.');
      fetchTickets(true);
    }
  };

  const handleForceBotReply = async (phone: string, userId?: string) => {
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/force-bot-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, userId })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message}`);
      } else {
        // Cambiar el modo visual a bot ya que fue liberado
        setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, waitingHumanMode: 'bot' } : t));
        if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
          setActiveChatTicket(prev => prev ? { ...prev, waitingHumanMode: 'bot' } : null);
        }
      }
      fetchTickets(true);
    } catch (err) {
      alert('❌ Error al forzar respuesta del bot.');
      fetchTickets(true);
    }
  };

  const handleReleaseBot = async (phone: string) => {
    if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
      setActiveChatTicket(null);
    }
    setTickets(prev => prev.filter(t => !isSamePhone(t.phone, phone)));
    
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message}`);
      }
      fetchTickets(true);
    } catch (err) {
      alert('❌ Error al liberar el bot.');
      fetchTickets(true);
    }
  };

  const handleClaim = (phone: string, targetAgent: string) => {
    setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, agent: targetAgent || null } : t));
    if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
      setActiveChatTicket(prev => prev ? { ...prev, agent: targetAgent || null } : null);
    }
    executeClaim(phone, targetAgent);
  };

  const isAiLimitedTicket = (t: Ticket | null): boolean => {
    if (!t) return false;
    if (t.accounts && t.accounts.some(acc => {
      const s = String(acc.streaming || '').toLowerCase();
      return s.includes('claude') || s.includes('gpt') || s.includes('chatgpt');
    })) {
      return true;
    }
    const text = `${t.category || ''} ${t.summary || ''} ${t.lastMessage || ''}`.toLowerCase();
    return text.includes('claude') || text.includes('gpt') || text.includes('chatgpt');
  };

  const isCutOrChurnTicket = (t: Ticket | null): boolean => {
    if (!t) return false;
    const accountsObs = Array.isArray(t.accounts)
      ? t.accounts.map((a: any) => String(a?.observaciones || a?.Observaciones || '')).join(' ')
      : '';
    const text = `${t.category || ''} ${t.summary || ''} ${(t as any).advisorReason || ''} ${(t as any).reason || ''} ${accountsObs}`.toLowerCase();
    return text.includes('corte') || text.includes('cortar') || text.includes('churn') || text.includes('cancel') || text.includes('no renueva') || text.includes('no renovación');
  };

  const handleResolveClick = (t: Ticket) => {
    setIsResolving(false);
    const sharedWithDetails = findSharedTicketsWithDetails(t);
    const isAi = isAiLimitedTicket(t) || sharedWithDetails.some(s => s.matchingAccounts.some(a => {
      const sName = (a.streaming || '').toLowerCase();
      return sName.includes('claude') || sName.includes('gpt');
    }));
    const isCut = isCutOrChurnTicket(t);

    // Solo tiene sentido la opción si el ticket es explícitamente de CORTAR y pertenece a una cuenta con límite de códigos (GPT / Claude)
    const canResetDevices = Boolean(isCut && isAi);

    // Si no hay tickets de clientes compartidos abiertos y no aplica reseteo forzoso de dispositivos, resolver directamente con 1 solo clic
    if (sharedWithDetails.length === 0 && !canResetDevices) {
      executeResolve(t.phone, false);
      return;
    }

    setResolveResetDevices(canResetDevices);
    setResolveDialog({
      phone: t.phone,
      nombre: t.nombre || 'Cliente WhatsApp',
      sharedTickets: sharedWithDetails,
      showResetDevicesOption: canResetDevices
    });
  };

  const executeResolve = async (phone: string, resolveAll: boolean) => {
    if (isResolving) return;
    setIsResolving(true);
    const shouldResetDevs = resolveDialog?.showResetDevicesOption ? resolveResetDevices : false;
    setResolveDialog(null);
    
    const targetTicket = tickets.find(t => t.phone === phone);
    const cleanP = String(phone).replace(/\D/g, '');
    const last10 = cleanP.slice(-10);
    const now = Date.now();

    recentlyResolvedPhonesRef.current.set(cleanP, now);
    if (last10) recentlyResolvedPhonesRef.current.set(last10, now);

    if (resolveAll) {
      if (targetTicket) {
        const sharedWithDetails = findSharedTicketsWithDetails(targetTicket);
        const phonesToRemove = new Set([cleanP, last10, ...sharedWithDetails.map(s => String(s.ticket.phone).replace(/\D/g, ''))]);
        phonesToRemove.forEach(p => {
          recentlyResolvedPhonesRef.current.set(p, now);
          if (p.length >= 10) recentlyResolvedPhonesRef.current.set(p.slice(-10), now);
        });
        setTickets(prev => prev.filter(t => {
          const tClean = String(t.phone).replace(/\D/g, '');
          return !phonesToRemove.has(tClean) && !phonesToRemove.has(tClean.slice(-10));
        }));
      }
    } else {
      setTickets(prev => prev.filter(t => !isSamePhone(t.phone, phone)));
    }

    if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
      setActiveChatTicket(null);
    }

    const apiUrl = getApiUrl();
    const resolveTimeout = setTimeout(() => {
      setIsResolving(false);
    }, 8000);

    try {
      if (shouldResetDevs) {
        // El límite de códigos no aplica a cuando sacamos todas las sesiones
        fetch(`${apiUrl}/api/admin/reset-devices`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone })
        }).catch(e => console.warn('Error reiniciando dispositivos:', e));
      }

      const res = await fetch(`${apiUrl}/api/admin/tickets/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, resolveAll, agentName })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message}`);
      } else {
        logAuditAction('RESOLVE_TICKET', { ticketPhone: phone, resolveAllShared: resolveAll, devicesReset: shouldResetDevs });
      }
      fetchTickets(true);
    } catch (err) {
      alert('❌ Error al conectar con el backend.');
      fetchTickets(true);
    } finally {
      clearTimeout(resolveTimeout);
      setIsResolving(false);
    }
  };

  const executeManualDeviceReset = async () => {
    if (!manualResetModal || !manualResetConfirmed || isManualResetting) return;
    setIsManualResetting(true);
    const targetPhone = manualResetModal.phone;
    const targetName = manualResetModal.nombre;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/reset-devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: targetPhone,
          scope: 'client',
          agentName
        })
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        alert(`❌ Error al reiniciar contador: ${result.message || result.error || 'Error desconocido'}`);
        return;
      }
      logAuditAction('MANUAL_RESET_DEVICES', { ticketPhone: targetPhone, scope: 'client' });
      setManualResetModal(null);
      setManualResetConfirmed(false);
      alert(`✅ Contador de tokens/dispositivos reiniciado manualmente para ${targetName} (+${cleanPhone(targetPhone)}).`);
    } catch (err) {
      alert('❌ Error de red al reiniciar contador de dispositivos.');
    } finally {
      setIsManualResetting(false);
    }
  };

  const handleReactMessage = async (messageId: string, emoji: string) => {
    if (!messageId || String(messageId).startsWith('optimistic_') || String(messageId).startsWith('msg_')) return;
    const apiUrl = getApiUrl();
    // Si ya reaccionamos con el mismo emoji, lo quitamos (toggle)
    const targetMsg = chatMessages.find(m => m.id === messageId);
    const existingMy = (targetMsg?.reactions || []).find(r => r.fromMe);
    const nextEmoji = existingMy?.emoji === emoji ? '' : emoji;

    // Actualización optimista
    setChatMessages(prev => prev.map(m => {
      if (m.id !== messageId) return m;
      const base = (m.reactions || []).map(r => r.fromMe ? { ...r, count: Math.max(0, r.count - 1), fromMe: false } : r).filter(r => r.count > 0);
      if (nextEmoji) {
        const idx = base.findIndex(r => r.emoji === nextEmoji);
        if (idx >= 0) {
          base[idx] = { ...base[idx], count: base[idx].count + 1, fromMe: true };
        } else {
          base.push({ emoji: nextEmoji, count: 1, fromMe: true });
        }
      }
      return { ...m, reactions: base };
    }));

    try {
      const res = await fetch(`${apiUrl}/api/admin/chat-messages/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId, emoji: nextEmoji })
      });
      const result = await res.json().catch(() => null);
      if (!result || !result.success) {
        fetchChatMessages(true);
      }
    } catch {
      fetchChatMessages(true);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este mensaje de WhatsApp (para todos) y de la base de datos?')) return;
    const apiUrl = getApiUrl();
    try {
      // Optimistic delete
      setChatMessages(prev => prev.filter(m => m.id !== messageId));

      const res = await fetch(`${apiUrl}/api/admin/chat-messages/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId })
      });
      const result = await res.json();
      if (result.success) {
        logAuditAction('DELETE_MESSAGE', { ticketPhone: activeChatTicket?.phone, messageId });
        fetchChatMessages(true);
      } else {
        alert(`❌ Error: ${result.message}`);
        fetchChatMessages(true);
      }
    } catch (e) {
      alert('❌ Error al conectar con el backend.');
      fetchChatMessages(true);
    }
  };

  const handleSaveEditMessage = async () => {
    if (!editingMessage) return;
    const { id, body } = editingMessage;
    const apiUrl = getApiUrl();
    try {
      // Optimistic edit
      setChatMessages(prev => prev.map(m => m.id === id ? { ...m, body } : m));
      setEditingMessage(null);

      const res = await fetch(`${apiUrl}/api/admin/chat-messages/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: id, newBody: body })
      });
      const result = await res.json();
      if (result.success) {
        logAuditAction('EDIT_MESSAGE', { ticketPhone: activeChatTicket?.phone, messageId: id });
        fetchChatMessages(true);
      } else {
        alert(`❌ Error: ${result.message}`);
        fetchChatMessages(true);
      }
    } catch (e) {
      alert('❌ Error al conectar con el backend.');
      fetchChatMessages(true);
    }
  };

  const handleArchiveTicket = async (phone: string) => {
    if (!window.confirm("¿Deseas archivar y quitar este ticket de la lista de resueltos?")) return;
    
    // Optimistic UI update
    setTickets(prev => prev.filter(t => t.phone !== phone));
    
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/tickets/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      });
      const result = await res.json();
      if (!result.success) {
        alert(`❌ Error: ${result.message}`);
      }
      fetchTickets(true);
    } catch (e) {
      console.error("Error archiving ticket:", e);
      fetchTickets(true);
    }
  };

  const findSharedTicketsWithDetails = (ticket: Ticket) => {
    if (!ticket.accounts || ticket.accounts.length === 0) return [];
    
    // Create strict keys combining platform and email to identify shared accounts correctly
    const ticketAccountKeys = ticket.accounts
      .map(a => `${String(a.streaming || '').toLowerCase().trim()}|${String(a.correo || '').toLowerCase().trim()}`)
      .filter(Boolean);

    if (ticketAccountKeys.length === 0) return [];

    return tickets
      .filter(t => t.userId !== ticket.userId)
      .map(t => {
        if (!t.accounts) return null;
        const matchingAccounts = t.accounts.filter(a => {
          const key = `${String(a.streaming || '').toLowerCase().trim()}|${String(a.correo || '').toLowerCase().trim()}`;
          return key && ticketAccountKeys.includes(key);
        });
        if (matchingAccounts.length === 0) return null;
        return {
          ticket: t,
          matchingAccounts
        };
      })
      .filter(Boolean) as { ticket: Ticket; matchingAccounts: AccountInfo[] }[];
  };

  const changeEmoji = (em: string) => {
    setAdvisorEmoji(em);
    localStorage.setItem('advisor_emoji', em);
    setShowEmojiPicker(false);
  };

  const getShortcuts = (t: Ticket) => {
    const list = [
      { key: 'nombre', label: '👤 Nombre del Cliente', description: 'Inserta el primer nombre del cliente', text: t.nombre ? t.nombre.split(' ')[0] : 'Cliente' },
      { key: 'hogar', label: '📺 Link Hogar Netflix', description: 'Inserta la plantilla de Hogar Netflix', text: `🤖 Para actualizar tu hogar de Netflix, abre este enlace desde tu celular o TV:\n👉 https://sheerit.co/verificar?tel=${t.phone}` },
      { key: 'cobro', label: '💰 Cobro / Renovación', description: 'Inserta la plantilla de cobro/renovación', text: `🤖 *Recordatorio de Pago / Renovación Sheerit Store* 💰\n\nPor favor realiza tu transferencia usando nuestra *Llave Bre-V:* \`0087387259\` (RECOMENDADO: entrega inmediata ⚡)\n\nValor: $` },
      { key: 'credenciales', label: '🔑 Credenciales de Cuenta (Todas)', description: 'Inserta credenciales de todas las cuentas', text: (() => {
          let text = `🤖 *Tus credenciales de ingreso de Sheerit Store* 🔑:\n\n`;
          if (t.accounts && t.accounts.length > 0) {
            t.accounts.forEach(a => {
              text += `📺 Plataforma: *${a.streaming}*\n📧 Correo: \`${a.correo}\`\n👤 Perfil: *${a.nombrePerfil}*\n\n`;
            });
          } else {
            text += `(No hay cuentas vinculadas en este ticket)\n\n`;
          }
          text += `_Por favor, ingresa con estos datos. Si te pide un código de verificación, escríbeme aquí la palabra *codigo*._`;
          return text;
        })()
      }
    ];

    if (t.accounts && t.accounts.length > 0) {
      t.accounts.forEach(acc => {
        list.push({
          key: `credenciales-${acc.streaming.toLowerCase()}`,
          label: `🔑 Credenciales ${acc.streaming}`,
          description: `Inserta credenciales de ${acc.streaming}`,
          text: `🤖 *Tus credenciales de ingreso de Sheerit Store* 🔑:\n\n📺 Plataforma: *${acc.streaming}*\n📧 Correo: \`${acc.correo}\`\n👤 Perfil: *${acc.nombrePerfil}*\n\n_Por favor, ingresa con estos datos. Si te pide un código de verificación, escríbeme aquí la palabra *codigo*._`
        });
      });
    }

    return list;
  };

  const handleInputChange = (val: string) => {
    setNewMsgText(val);
    const match = val.match(/\/(\w*)$/);
    if (match) {
      setShowShortcutsMenu(true);
      setShortcutsFilter(match[1].toLowerCase());
    } else {
      setShowShortcutsMenu(false);
    }
  };

  const selectShortcut = (shortcutText: string) => {
    const match = newMsgText.match(/\/(\w*)$/);
    if (match) {
      const prefix = newMsgText.slice(0, match.index);
      setNewMsgText(prefix + shortcutText);
    } else {
      setNewMsgText(prev => prev + shortcutText);
    }
    setShowShortcutsMenu(false);
  };

  const safeAgentName = (agentName || '').toLowerCase().trim();

  // Search filter
  const filteredTickets = tickets.filter(t => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    const nameMatches = String(t.nombre || '').toLowerCase().includes(term);
    const phoneMatches = String(t.phone || '').includes(term);
    const summaryMatches = String(t.summary || '').toLowerCase().includes(term);
    const accountMatches = t.accounts?.some(acc =>
      String(acc.correo || '').toLowerCase().includes(term) ||
      String(acc.streaming || '').toLowerCase().includes(term)
    );
    return nameMatches || phoneMatches || summaryMatches || accountMatches;
  });

  const filteredAllChats = allChats.filter(t => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    const nameMatches = String(t.nombre || '').toLowerCase().includes(term);
    const phoneMatches = String(t.phone || '').includes(term);
    const summaryMatches = String(t.summary || '').toLowerCase().includes(term);
    const accountMatches = t.accounts?.some(acc =>
      String(acc.correo || '').toLowerCase().includes(term) ||
      String(acc.streaming || '').toLowerCase().includes(term)
    );
    return nameMatches || phoneMatches || summaryMatches || accountMatches;
  });

  // Filter columns (Mantener todos los tickets activos visibles hasta que un asesor los resuelva manualmente)
  const activeTickets = filteredTickets.filter(t => t.state !== 'resolved');
  const probablyFinishedTickets = filteredTickets.filter(t => t.isProbablyFinished && t.state !== 'resolved');
  const archivedTickets = filteredTickets.filter(t => t.state === 'resolved');

  const unassignedTickets = activeTickets.filter(t => !t.agent).sort((a, b) => {
    if (a.queuePosition != null && b.queuePosition != null) {
      return a.queuePosition - b.queuePosition;
    }
    if (a.queuePosition != null) return -1;
    if (b.queuePosition != null) return 1;
    const timeA = a.lastMessageTime || 0;
    const timeB = b.lastMessageTime || 0;
    return timeB - timeA;
  });
  const myTickets = activeTickets.filter(t => t.agent && String(t.agent).toLowerCase().trim() === safeAgentName);
  const otherTickets = activeTickets.filter(t => t.agent && String(t.agent).toLowerCase().trim() !== safeAgentName);

  const getSidebarTickets = () => {
    switch (sidebarFilter) {
      case 'me':
        return myTickets;
      case 'unassigned':
        return unassignedTickets;
      case 'other':
        return otherTickets;
      case 'all':
      default:
        return filteredTickets;
    }
  };

  // Grouping by accounts (Streaming - Correo)
  const getGroupedByAccounts = () => {
    const groups: { [key: string]: Ticket[] } = {};
    
    filteredTickets.forEach(t => {
      if (t.accounts && t.accounts.length > 0) {
        t.accounts.forEach(acc => {
          const key = `${acc.streaming} - ${acc.correo}`;
          if (!groups[key]) groups[key] = [];
          if (!groups[key].some(existing => existing.userId === t.userId)) {
            groups[key].push(t);
          }
        });
      } else {
        const key = 'Sin Cuenta Vinculada';
        if (!groups[key]) groups[key] = [];
        groups[key].push(t);
      }
    });
    
    return groups;
  };

  // Grouping by subjects
  const getGroupedBySubjects = () => {
    const groups: { [key: string]: Ticket[] } = {
      'Validar Renovaciones / Pagos': [],
      'Solicitud de Código (2FA / Hogar)': [],
      'Soporte Técnico / Fallas': [],
      'Interés en Compra / Ventas': [],
      'Otros': []
    };

    filteredTickets.forEach(t => {
      const summaryText = (t.summary || '').toLowerCase();
      const lastMsgText = (t.lastMessage || '').toLowerCase();
      const stateStr = t.state;

      const isRenewalPayment = stateStr === 'awaiting_payment_confirmation' || 
                               summaryText.includes('pago') || 
                               summaryText.includes('renov') || 
                               lastMsgText.includes('pago') || 
                               lastMsgText.includes('comprobante') || 
                               lastMsgText.includes('transf');

      const isCodeRequest = summaryText.includes('codigo') || 
                            summaryText.includes('código') || 
                            summaryText.includes('hogar') || 
                            summaryText.includes('token') || 
                            summaryText.includes('2fa') ||
                            lastMsgText.includes('codigo') || 
                            lastMsgText.includes('código') || 
                            lastMsgText.includes('hogar') || 
                            lastMsgText.includes('token');

      const isSupport = summaryText.includes('soporte') || 
                        summaryText.includes('falla') || 
                        summaryText.includes('error') || 
                        summaryText.includes('caido') || 
                        summaryText.includes('caída') || 
                        summaryText.includes('problema') ||
                        lastMsgText.includes('falla') || 
                        lastMsgText.includes('error') || 
                        lastMsgText.includes('no funciona') || 
                        lastMsgText.includes('pantalla');

      const isPurchase = summaryText.includes('interés') || 
                         summaryText.includes('compra') || 
                         summaryText.includes('ventas') || 
                         summaryText.includes('adquirir') ||
                         lastMsgText.includes('precio') || 
                         lastMsgText.includes('comprar') || 
                         lastMsgText.includes('vender');

      if (isRenewalPayment) {
        groups['Validar Renovaciones / Pagos'].push(t);
      } else if (isCodeRequest) {
        groups['Solicitud de Código (2FA / Hogar)'].push(t);
      } else if (isSupport) {
        groups['Soporte Técnico / Fallas'].push(t);
      } else if (isPurchase) {
        groups['Interés en Compra / Ventas'].push(t);
      } else {
        groups['Otros'].push(t);
      }
    });

    const activeGroups: { [key: string]: Ticket[] } = {};
    for (const [key, val] of Object.entries(groups)) {
      if (val.length > 0) {
        activeGroups[key] = val;
      }
    }
    return activeGroups;
  };

  const formatTimeDiff = (timestamp: number | null) => {
    if (!timestamp) return null;
    const diffMs = Date.now() - timestamp;
    const diffMins = Math.round(diffMs / 60000);
    if (diffMins < 1) return 'Hace un momento';
    if (diffMins < 60) return `Hace ${diffMins} min${diffMins > 1 ? 's' : ''}`;
    
    const diffHours = Math.floor(diffMins / 60);
    const remainingMins = diffMins % 60;
    if (diffHours < 24) {
      return `Hace ${diffHours} hr${diffHours > 1 ? 's' : ''}${remainingMins > 0 ? ` y ${remainingMins} min${remainingMins > 1 ? 's' : ''}` : ''}`;
    }
    
    const diffDays = Math.floor(diffHours / 24);
    const remainingHours = diffHours % 24;
    return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}${remainingHours > 0 ? ` y ${remainingHours} hr${remainingHours > 1 ? 's' : ''}` : ''}`;
  };

  const renderHeavyTicketItem = (ht: any) => {
    const isActive = activeHeavyTicket?.id === ht.id;
    const priorityColors: Record<string, string> = {
      low: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800',
      medium: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800',
      high: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-850',
      critical: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-850 animate-pulse'
    };

    const statusColors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800 border-yellow-250 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-900',
      in_progress: 'bg-purple-100 text-purple-800 border-purple-250 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-900',
      completed: 'bg-green-100 text-green-850 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-900',
      cancelled: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600'
    };

    const statusLabels: Record<string, string> = {
      pending: 'Pendiente',
      in_progress: 'En Progreso',
      completed: 'Completado',
      cancelled: 'Cancelado'
    };

    const priorityLabels: Record<string, string> = {
      low: 'Baja',
      medium: 'Media',
      high: 'Alta',
      critical: 'Crítica'
    };

    return (
      <div
        key={`heavy_${ht.id}`}
        onClick={() => {
          setActiveChatTicket(null);
          setActiveHeavyTicket(ht);
        }}
        className={`p-3 rounded-xl flex flex-col gap-1.5 cursor-pointer transition-all border ${
          isActive
            ? 'bg-brand-primary/10 border-brand-primary shadow-sm'
            : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-750 hover:bg-gray-50 dark:hover:bg-gray-750'
        }`}
      >
        <div className="flex justify-between items-start gap-1">
          <div className="min-w-0 flex-1">
            <span className="font-bold text-xs text-gray-800 dark:text-white block truncate" title={ht.title}>
              {ht.title}
            </span>
            <span className="text-[10px] text-gray-450 block truncate mt-0.5">
              {ht.description || 'Sin descripción'}
            </span>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0 text-[9px] text-gray-400">
            <span>{new Date(ht.created_at).toLocaleDateString('es-ES', { month: 'short', day: 'numeric' })}</span>
            {ht.comments_count > 0 && (
              <span className="bg-gray-100 dark:bg-gray-700 px-1 py-0.2 rounded text-[8px] font-bold text-gray-500 dark:text-gray-305 mt-1 block">
                💬 {ht.comments_count}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 mt-1">
          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${statusColors[ht.status] || ''}`}>
            {statusLabels[ht.status] || ht.status}
          </span>
          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${priorityColors[ht.priority] || ''}`}>
            {priorityLabels[ht.priority] || ht.priority}
          </span>
          {ht.assigned_agent && (
            <span className="bg-gray-105 dark:bg-gray-850 text-gray-600 dark:text-gray-300 text-[9px] px-1.5 py-0.2 rounded border border-gray-200 dark:border-gray-700">
              👤 {ht.assigned_agent}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderCompactTicketItem = (t: Ticket, prefix = 'ticket') => {
    const isActive = activeChatTicket?.userId === t.userId;
    const isBotMode = t.waitingHumanMode === 'bot';
    const timeFormatted = formatTimeDiff(t.lastMessageTime);
    const sharedWithDetails = findSharedTicketsWithDetails(t);
    const hasShared = sharedWithDetails.length > 0;
    const cleanTicketAgent = (t.agent || '').toLowerCase().trim();

    return (
      <div
        key={`${prefix}_${t.userId}`}
        onClick={() => setActiveChatTicket(t)}
        className={`p-3 rounded-xl flex flex-col gap-1.5 cursor-pointer transition-all border ${
          isActive
            ? 'bg-brand-primary/10 border-brand-primary shadow-sm'
            : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-750 hover:bg-gray-50 dark:hover:bg-gray-750'
        }`}
      >
        <div className="flex justify-between items-start gap-1">
          <div className="min-w-0 flex-1">
            <span className="font-bold text-xs text-gray-800 dark:text-white block truncate" title={t.nombre}>
              {t.nombre || 'Cliente WhatsApp'}
            </span>
            <span className="text-[10px] text-gray-450 font-mono">{formatPhoneDisplay(t.phone)}</span>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className="text-[9px] text-gray-400 font-mono">
              {timeFormatted ? timeFormatted.replace('Hace ', '') : ''}
            </span>
            {t.state === 'resolved' && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleArchiveTicket(t.phone);
                }}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-450 hover:text-red-500 rounded transition-colors"
                title="Archivar / Ocultar"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {t.state === 'resolved' && (
            <span className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[8px] font-bold px-1.5 py-0.2 rounded">
              ✅ Resuelto {t.agent ? `por ${t.agent}` : ''}
            </span>
          )}
          {t.isProbablyFinished && t.state !== 'resolved' && (
            <span className="bg-blue-50 dark:bg-blue-950/40 text-blue-755 dark:text-blue-305 text-[8px] font-bold px-1.5 py-0.2 rounded" title="La Inteligencia Artificial determinó que este chat no requiere atención inmediata o ya finalizó">
              ✓ Terminado (IA)
            </span>
          )}
          {t.queuePosition !== undefined && t.queuePosition !== null && (
            <span className="bg-amber-100 dark:bg-amber-950 text-amber-850 dark:text-amber-300 text-[8px] font-extrabold px-1 py-0.2 rounded border border-amber-200/50">
              #{t.queuePosition}
            </span>
          )}
          {t.sourceLine === '310' && (
            <span className="bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-[8px] font-extrabold px-1.5 py-0.2 rounded border border-purple-300/60">
              📱 310 Baileys
            </span>
          )}
          {isBotMode ? (
            <span className="bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[8px] font-semibold px-1 py-0.2 rounded">
              🤖 Bot
            </span>
          ) : (
            <span className="bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-305 text-[8px] font-semibold px-1 py-0.2 rounded">
              👤 Asesor
            </span>
          )}
          {t.agent ? (
            <span className={`text-[8px] font-bold px-1.5 py-0.2 rounded-full ${
              cleanTicketAgent === safeAgentName
                ? 'bg-emerald-55 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                : 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
            }`}>
              👤 {t.agent}
            </span>
          ) : (
            <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[8px] font-bold px-1.5 py-0.2 rounded-full">
              ⏳ Libre
            </span>
          )}
          {hasShared && (
            <span className="bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 text-[8px] font-bold px-1 py-0.2 rounded border border-red-100 dark:border-red-900/30 flex items-center gap-0.5">
              ⚠️ Compartido ({sharedWithDetails.length})
            </span>
          )}
        </div>

        {t.lastMessage && (
          <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate italic">
            "{t.lastMessage}"
          </p>
        )}
      </div>
    );
  };

  const renderAccordionSection = (
    key: string,
    title: string,
    icon: React.ReactNode,
    count: number,
    content: React.ReactNode
  ) => {
    const isExpanded = !!expandedSections[key];
    return (
      <div className="border dark:border-gray-800 rounded-xl overflow-hidden shadow-sm bg-gray-50/30 dark:bg-gray-900/20">
        <button
          onClick={() => toggleSection(key)}
          className="w-full flex items-center justify-between p-3 text-xs font-bold text-gray-700 dark:text-gray-250 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        >
          <div className="flex items-center gap-2">
            {icon}
            <span>{title}</span>
            <span className="bg-gray-200 dark:bg-gray-800 text-gray-650 dark:text-gray-400 px-2 py-0.5 rounded-full text-[10px] font-extrabold">
              {count}
            </span>
          </div>
          {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>
        {isExpanded && (
          <div className="p-3 border-t dark:border-gray-800 bg-white dark:bg-gray-900/40 space-y-2 max-h-[350px] overflow-y-auto">
            {content}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={isFullscreen ? "fixed inset-0 z-[9999] w-screen h-screen max-w-none m-0 p-6 bg-white dark:bg-gray-900 flex flex-col overflow-hidden" : "bg-white dark:bg-gray-900 rounded-2xl shadow-md border dark:border-gray-800 p-6 relative"}>
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b dark:border-gray-800 pb-5">
        <div>
          <h2 className="text-xl font-bold flex items-center dark:text-white gap-2">
            <MessageSquare className="text-brand-primary" /> Centro de Soporte y Mensajería
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Conectado como: <span className="font-bold text-gray-700 dark:text-gray-200">{agentName} ({agentEmail})</span>
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => setShowOtpLogsModal(true)}
            className="p-2 text-gray-660 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border dark:border-gray-700 flex items-center gap-1.5 text-xs font-bold"
            title="Ver Actividad de Clientes en Vivo (Portal, Recepción de Cuentas y Códigos 2FA)"
          >
            <Activity className="w-4 h-4 text-emerald-500" />
            <span>Actividad Clientes</span>
          </button>
          <button
            onClick={() => {
              setShowMetricsModal(true);
              fetchMetrics();
            }}
            className="p-2 text-gray-660 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border dark:border-gray-700 flex items-center gap-1.5 text-xs font-bold"
            title="Ver Métricas de Desempeño"
          >
            <TrendingUp className="w-4 h-4 text-brand-primary" /> Métricas
          </button>
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-2 text-gray-660 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border dark:border-gray-700 flex items-center gap-1 text-xs font-bold"
            title={isFullscreen ? "Restaurar Pantalla" : "Pantalla Completa"}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-4 h-4 text-brand-primary" /> Restaurar
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4 text-brand-primary" /> Pantalla Completa
              </>
            )}
          </button>
          <button
            onClick={() => fetchTickets()}
            className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border dark:border-gray-700"
            title="Refrescar"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={onLogout}
            className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors border border-red-100 dark:border-red-900/30 flex items-center gap-1 text-xs font-bold"
            title="Cerrar Sesión"
          >
            <LogOut className="w-4 h-4" /> Salir
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center bg-yellow-50 dark:bg-yellow-900/25 text-yellow-800 dark:text-yellow-200 p-4 rounded-xl mb-6 border border-yellow-100 dark:border-yellow-900/30">
          <AlertTriangle className="w-5 h-5 mr-3 flex-shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Unified Split-Screen Layout */}
      {loading ? (
        <div className="text-center py-20 text-gray-500 dark:text-gray-400 font-medium">Cargando tickets de soporte...</div>
      ) : (
        <div className={isFullscreen ? "grid grid-cols-1 lg:grid-cols-12 gap-6 flex-grow min-h-0 border dark:border-gray-850 rounded-2xl overflow-hidden bg-gray-50/20 dark:bg-gray-900/10" : "grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[600px] h-[calc(100vh-250px)] border dark:border-gray-850 rounded-2xl overflow-hidden bg-gray-50/20 dark:bg-gray-900/10"}>
          
          {/* LEFT COLUMN: Collapsible Categories (col-span-5) */}
          <div className={`lg:col-span-5 border-r dark:border-gray-850 flex flex-col h-full bg-white dark:bg-gray-900 overflow-hidden ${
            activeChatTicket || activeHeavyTicket ? 'hidden lg:flex' : 'flex w-full'
          }`}>
            {/* Search Box */}
            <div className="p-4 border-b dark:border-gray-850 bg-gray-50/50 dark:bg-gray-900/50 flex gap-2">
              <div className="relative shadow-sm rounded-xl flex-grow">
                <Search className="h-4 w-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar por nombre, teléfono, cuenta o servicio..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const cleanTerm = searchTerm.replace(/\D/g, '');
                      if (cleanTerm.length >= 8) {
                        const tempChat: Ticket = {
                          userId: `${cleanTerm}@c.us`,
                          phone: cleanTerm,
                          nombre: `Cliente +${cleanTerm}`,
                          state: 'unassigned',
                          agent: null,
                          lastMessage: 'Chat visualizado por asesor',
                          lastMessageTime: Date.now(),
                          summary: 'Visualización directa',
                          accounts: []
                        };
                        // Cargar en el estado e iniciar sincronización de chat de inmediato
                        setTickets(prev => {
                          const filtered = prev.filter(t => t.userId !== tempChat.userId);
                          return [tempChat, ...filtered];
                        });
                        setChatFilter('all_chats');
                        setActiveChatTicket(tempChat);
                        setTimeout(() => fetchChatMessages(true), 150);
                      }
                    }
                  }}
                  className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-750 text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand-primary focus:border-brand-primary transition-all duration-200"
                />
              </div>
              <button
                onClick={() => {
                  if (chatFilter === 'heavy') {
                    setShowCreateHeavyModal(true);
                    return;
                  }
                  const cleanTerm = searchTerm.replace(/\D/g, '');
                  if (cleanTerm.length >= 8) {
                    const tempChat: Ticket = {
                      userId: `${cleanTerm}@c.us`,
                      phone: cleanTerm,
                      nombre: `Cliente +${cleanTerm}`,
                      state: 'unassigned',
                      agent: null,
                      lastMessage: 'Chat visualizado por asesor',
                      lastMessageTime: Date.now(),
                      summary: 'Visualización directa',
                      accounts: []
                    };
                    setTickets(prev => {
                      const filtered = prev.filter(t => t.userId !== tempChat.userId);
                      return [tempChat, ...filtered];
                    });
                    setChatFilter('all_chats');
                    setActiveChatTicket(tempChat);
                    setTimeout(() => fetchChatMessages(true), 150);
                  } else {
                    setShowCreateTicketModal(true);
                  }
                }}
                className="p-2.5 bg-brand-primary hover:bg-brand-dark text-white rounded-xl flex items-center justify-center shadow-sm transition-all duration-200 active:scale-95"
                title={chatFilter === 'heavy' ? "Crear Labor / Tkt Pesado" : "Abrir chat directamente o crear ticket"}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="px-4 py-2 border-b dark:border-gray-850 bg-gray-50/30 dark:bg-gray-900/30 flex gap-1 text-xs">
              <button
                onClick={() => setChatFilter('my')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all ${
                  chatFilter === 'my'
                    ? 'bg-brand-primary/10 text-brand-primary'
                    : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                Mis Tickets
              </button>
              <button
                onClick={() => setChatFilter('all_tickets')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all ${
                  chatFilter === 'all_tickets'
                    ? 'bg-brand-primary/10 text-brand-primary'
                    : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                Tickets Activos
              </button>
              <button
                onClick={() => setChatFilter('all_chats')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all ${
                  chatFilter === 'all_chats'
                    ? 'bg-brand-primary/10 text-brand-primary'
                    : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                Todos los Chats
              </button>
              <button
                onClick={() => setChatFilter('heavy')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-bold text-center transition-all ${
                  chatFilter === 'heavy'
                    ? 'bg-brand-primary/10 text-brand-primary'
                    : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                Labores
              </button>
            </div>

            {/* Accordion / Flat List */}
            <div className="flex-grow overflow-y-auto p-4 space-y-4">
              {chatFilter === 'heavy' && (() => {
                const activeHeavy = heavyTickets.filter(ht => ht.status !== 'completed');
                const archivedHeavy = heavyTickets.filter(ht => ht.status === 'completed');
                const visibleHeavy = heavySubTab === 'active' ? activeHeavy : archivedHeavy;
                return (
                  <div className="space-y-3">
                    <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800/80 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setHeavySubTab('active')}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all ${
                          heavySubTab === 'active'
                            ? 'bg-white dark:bg-gray-700 text-brand-primary shadow-xs'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                        }`}
                      >
                        Pendientes ({activeHeavy.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeavySubTab('archived')}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all ${
                          heavySubTab === 'archived'
                            ? 'bg-white dark:bg-gray-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                        }`}
                      >
                        Archivadas ({archivedHeavy.length})
                      </button>
                    </div>
                    {visibleHeavy.length === 0 ? (
                      <p className="text-center py-8 text-xs text-gray-450 italic">
                        {heavySubTab === 'active' ? 'No hay labores pendientes en este momento.' : 'No hay labores completadas/archivadas.'}
                      </p>
                    ) : (
                      visibleHeavy.map(ht => renderHeavyTicketItem(ht))
                    )}
                  </div>
                );
              })()}

              {chatFilter === 'my' && (
                <div className="space-y-2">
                  {myTickets.length === 0 ? (
                    <p className="text-center py-8 text-xs text-gray-450 italic">No tienes tickets asignados en este momento.</p>
                  ) : (
                    myTickets.map(t => renderCompactTicketItem(t, 'my'))
                  )}
                </div>
              )}

              {chatFilter === 'all_chats' && (
                <div className="space-y-2">
                  {loadingAllChats && allChats.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 space-y-3">
                      <div className="w-6 h-6 border-2 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
                      <p className="text-xs text-gray-400">Cargando todos los chats...</p>
                    </div>
                  ) : filteredAllChats.length === 0 ? (
                    <div className="text-center py-6 px-4">
                      <p className="text-xs text-gray-450 italic mb-3">No se encontraron chats.</p>
                      {(() => {
                        const cleanTerm = searchTerm.replace(/\D/g, '');
                        if (cleanTerm.length >= 8) {
                          return (
                            <div className="bg-brand-primary/5 dark:bg-brand-primary/10 border border-brand-primary/20 rounded-xl p-4 max-w-xs mx-auto animate-fadeIn">
                              <p className="text-[11px] text-gray-600 dark:text-gray-300 mb-2.5">
                                ¿Quieres ver e iniciar chat con el número <strong className="font-mono text-gray-800 dark:text-white">+{cleanTerm}</strong> directamente?
                              </p>
                              <button
                               onClick={() => {
                                 const tempChat: Ticket = {
                                   userId: `${cleanTerm}@c.us`,
                                   phone: cleanTerm,
                                   nombre: `Cliente +${cleanTerm}`,
                                   state: 'unassigned',
                                   agent: null,
                                   lastMessage: 'Chat visualizado por asesor',
                                   lastMessageTime: Date.now(),
                                   summary: 'Visualización directa',
                                   accounts: []
                                 };
                                 setAllChats(prev => [tempChat, ...prev.filter(t => t.userId !== tempChat.userId)]);
                                 setActiveChatTicket(tempChat);
                                 setTimeout(() => fetchChatMessages(true), 150);
                               }}
                                className="w-full py-1.5 px-3 bg-brand-primary hover:bg-brand-dark text-white rounded-lg text-xs font-bold transition-all shadow-sm active:scale-95 flex items-center justify-center gap-1.5"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                Abrir Chat Directo
                              </button>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  ) : (
                    filteredAllChats.map(t => renderCompactTicketItem(t, 'chat'))
                  )}
                </div>
              )}

              {chatFilter === 'all_tickets' && (
                <>
                  {renderAccordionSection(
                    'me',
                    'Mis Tickets',
                    <User className="w-4 h-4 text-emerald-500" />,
                    myTickets.length,
                    myTickets.length === 0 ? (
                      <p className="text-center py-4 text-xs text-gray-450 italic">No tienes tickets asignados.</p>
                    ) : (
                      myTickets.map(t => renderCompactTicketItem(t, 'my'))
                    )
                  )}

                  {renderAccordionSection(
                    'unassigned',
                    'Tickets Libres',
                    <RefreshCw className="w-4 h-4 text-amber-500" />,
                    unassignedTickets.length,
                    unassignedTickets.length === 0 ? (
                      <p className="text-center py-4 text-xs text-gray-450 italic">No hay tickets libres.</p>
                    ) : (
                      unassignedTickets.map(t => renderCompactTicketItem(t, 'free'))
                    )
                  )}

                  {renderAccordionSection(
                    'other',
                    'Otros Asesores',
                    <Users className="w-4 h-4 text-blue-500" />,
                    otherTickets.length,
                    otherTickets.length === 0 ? (
                      <p className="text-center py-4 text-xs text-gray-455 italic">No hay tickets de otros asesores.</p>
                    ) : (
                      otherTickets.map(t => renderCompactTicketItem(t, 'other'))
                    )
                  )}

                  {renderAccordionSection(
                    'probablyFinished',
                    'Por Salir / Probablemente Terminados (IA)',
                    <CheckCircle className="w-4 h-4 text-blue-500" />,
                    probablyFinishedTickets.length,
                    probablyFinishedTickets.length === 0 ? (
                      <p className="text-center py-4 text-xs text-gray-450 italic">No hay chats probablemente terminados.</p>
                    ) : (
                      probablyFinishedTickets.map(t => renderCompactTicketItem(t, 'probablyFinished'))
                    )
                  )}

                  {renderAccordionSection(
                    'archived',
                    'Archivados / Resueltos',
                    <Archive className="w-4 h-4 text-emerald-600" />,
                    archivedTickets.length,
                    archivedTickets.length === 0 ? (
                      <p className="text-center py-4 text-xs text-gray-450 italic">No hay tickets archivados.</p>
                    ) : (
                      archivedTickets.map(t => renderCompactTicketItem(t, 'archived'))
                    )
                  )}

                  {(() => {
                    const groupedAccounts = getGroupedByAccounts();
                    const totalAccountTickets = Object.values(groupedAccounts).reduce((sum, list) => sum + list.length, 0);
                    return renderAccordionSection(
                      'accounts',
                      'Agrupados por Cuenta',
                      <Columns className="w-4 h-4 text-brand-primary" />,
                      totalAccountTickets,
                      Object.keys(groupedAccounts).length === 0 ? (
                        <p className="text-center py-4 text-xs text-gray-450 italic">No hay tickets vinculados a cuentas.</p>
                      ) : (
                        Object.entries(groupedAccounts).map(([groupName, groupTickets]) => (
                          <div key={groupName} className="space-y-1.5 border-b last:border-b-0 pb-3 last:pb-0 border-gray-150 dark:border-gray-800">
                            <div className="text-[10px] font-bold text-brand-primary bg-brand-primary/5 px-2.5 py-1 rounded-lg flex justify-between items-center mb-1">
                              <span className="truncate max-w-[200px]" title={groupName}>📺 {groupName}</span>
                              <span className="shrink-0 text-[9px] bg-brand-primary/10 px-1.5 rounded">{groupTickets.length}</span>
                            </div>
                            <div className="space-y-2 pl-1.5 border-l-2 border-brand-primary/20">
                              {groupTickets.map(t => renderCompactTicketItem(t, `account_${groupName}`))}
                            </div>
                          </div>
                        ))
                      )
                    );
                  })()}

                  {(() => {
                    const groupedSubjects = getGroupedBySubjects();
                    const totalSubjectTickets = Object.values(groupedSubjects).reduce((sum, list) => sum + list.length, 0);
                    return renderAccordionSection(
                      'subjects',
                      'Agrupados por Asunto',
                      <MessageSquare className="w-4 h-4 text-purple-500" />,
                      totalSubjectTickets,
                      Object.keys(groupedSubjects).length === 0 ? (
                        <p className="text-center py-4 text-xs text-gray-450 italic">No hay tickets por asunto.</p>
                      ) : (
                        Object.entries(groupedSubjects).map(([groupName, groupTickets]) => (
                          <div key={groupName} className="space-y-1.5 border-b last:border-b-0 pb-3 last:pb-0 border-gray-150 dark:border-gray-800">
                            <div className="text-[10px] font-bold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 px-2.5 py-1 rounded-lg flex justify-between items-center mb-1">
                              <span>🏷️ {groupName}</span>
                              <span className="text-[9px] bg-gray-200 dark:bg-gray-700 px-1.5 rounded">{groupTickets.length}</span>
                            </div>
                            <div className="space-y-2 pl-1.5 border-l-2 border-gray-200 dark:border-gray-700">
                              {groupTickets.map(t => renderCompactTicketItem(t, `subject_${groupName}`))}
                            </div>
                          </div>
                        ))
                      )
                    );
                  })()}
                </>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Chat Conversation & Details (col-span-7) */}
          <div className={`lg:col-span-7 flex flex-col h-full bg-white dark:bg-gray-900 overflow-hidden ${
            activeChatTicket || activeHeavyTicket ? 'flex w-full' : 'hidden lg:flex'
          }`}>
            {activeChatTicket ? (
              <div className="flex flex-col h-full relative overflow-hidden">
                {/* Chat Panel top bar */}
                <div className="p-4 bg-gray-50 dark:bg-gray-950 border-b dark:border-gray-850 flex flex-wrap justify-between items-center gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChatTicket(null);
                        setActiveHeavyTicket(null);
                      }}
                      className="lg:hidden p-1.5 text-brand-primary font-bold text-xs flex items-center gap-1 bg-brand-primary/10 hover:bg-brand-primary/20 rounded-xl border border-brand-primary/20 transition-all shrink-0 active:scale-95"
                      title="Volver a la lista de tickets"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Volver</span>
                    </button>
                    <WhatsAppAvatar
                      phone={activeChatTicket.userId || activeChatTicket.phone}
                      name={activeChatTicket.nombre}
                      apiUrl={getApiUrl()}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-1.5 truncate">
                        {activeChatTicket.nombre} 
                        {activeChatTicket.queuePosition !== undefined && activeChatTicket.queuePosition !== null && (
                          <span className="bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-305 text-[9px] font-extrabold px-1.5 py-0.2 rounded border">
                            Turno #{activeChatTicket.queuePosition}
                          </span>
                        )}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-gray-450 font-mono">{formatPhoneDisplay(activeChatTicket.phone)}</span>
                      <button
                        type="button"
                        onClick={() => fetchClientProfile(activeChatTicket.phone)}
                        className="text-[9px] font-bold px-2 py-0.5 rounded-full border bg-brand-primary/10 text-brand-primary border-brand-primary/20 hover:bg-brand-primary/20 transition-all flex items-center gap-1 active:scale-95"
                        title="Ver Perfil y Detalles del Cliente"
                      >
                        <User className="w-2.5 h-2.5" />
                        <span>Ver Perfil</span>
                      </button>
                      {activeChatTicket.accounts && activeChatTicket.accounts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowVinculosPanel(!showVinculosPanel)}
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full border transition-all active:scale-95 flex items-center gap-1 ${
                            showVinculosPanel
                              ? 'bg-brand-primary text-white border-brand-primary'
                              : 'bg-brand-primary/10 text-brand-primary border-brand-primary/20 hover:bg-brand-primary/20'
                          }`}
                          title="Mostrar/Ocultar Vínculos y Mensaje Masivo"
                        >
                          <span>🔗 Vínculos ({activeChatTicket.accounts.length})</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                  {/* Top Bar actions */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 sm:mt-0">
                    <button
                      onClick={() => handleSyncChatMessages()}
                      disabled={syncingChat}
                      className="bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-650 dark:text-gray-300 font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 shrink-0"
                      title="Sincronizar mensajes desde el celular"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingChat ? 'animate-spin text-brand-primary' : ''}`} />
                      <span>{syncingChat ? 'Sincronizando...' : 'Sincronizar Celular'}</span>
                    </button>
                    {!activeChatTicket.agent ? (
                      <button
                        onClick={() => handleClaim(activeChatTicket.phone, agentName)}
                        className="bg-brand-primary hover:bg-brand-dark text-white font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all"
                      >
                        Reclamar Ticket
                      </button>
                    ) : String(activeChatTicket.agent || '').toLowerCase().trim() === safeAgentName ? (
                      <button
                        onClick={() => handleClaim(activeChatTicket.phone, '')}
                        className="bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all"
                      >
                        Liberar Ticket
                      </button>
                    ) : (
                      <button
                        onClick={() => handleClaim(activeChatTicket.phone, agentName)}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all"
                      >
                        Asignarme a mí
                      </button>
                    )}

                    <button
                      onClick={() => handleResolveClick(activeChatTicket)}
                      className="bg-green-600 hover:bg-green-700 text-white font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1"
                    >
                      <CheckCircle className="w-3 h-3" /> Resolver
                    </button>

                    <button
                      onClick={() => {
                        setManualResetConfirmed(false);
                        setManualResetModal({
                          phone: activeChatTicket.phone,
                          nombre: activeChatTicket.nombre || 'Cliente WhatsApp'
                        });
                      }}
                      className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1"
                      title="Reiniciar manualmente el contador de tokens/dispositivos de este cliente"
                    >
                      <RefreshCw className="w-3 h-3" /> Reiniciar Tokens
                    </button>

                    <button
                      onClick={() => handleToggleMode(activeChatTicket.phone, activeChatTicket.waitingHumanMode || 'bot')}
                      className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg transition-all active:scale-95 flex items-center gap-1 text-white ${
                        (activeChatTicket.waitingHumanMode || 'bot') === 'bot'
                          ? 'bg-purple-600 hover:bg-purple-705'
                          : 'bg-indigo-600 hover:bg-indigo-705'
                      }`}
                      title={(activeChatTicket.waitingHumanMode || 'bot') === 'bot' ? 'El bot responderá automáticamente. Haz clic para pasar a modo manual.' : 'Modo manual activo. El bot está silenciado. Haz clic para reactivar el bot.'}
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>
                        {(activeChatTicket.waitingHumanMode || 'bot') === 'bot' ? 'Modo: Bot' : 'Modo: Asesor'}
                      </span>
                    </button>
                    
                    <button
                      onClick={() => handleForceBotReply(activeChatTicket.phone, activeChatTicket.userId)}
                      className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-[10px] px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 active:scale-95 animate-fadeIn"
                      title="Fuerza al bot a responder de inmediato al último mensaje del cliente"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>Forzar Bot</span>
                    </button>
                  </div>
                </div>

                {/* Sub-Header: Accounts list & Shared alert (Collapsible) */}
                {showVinculosPanel && (
                  <div className="bg-gray-50/50 dark:bg-gray-950 border-b dark:border-gray-850 p-3 flex flex-col gap-2 animate-fadeIn">
                  {/* Cuentas vinculadas */}
                  {activeChatTicket.accounts && activeChatTicket.accounts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-gray-400 font-bold uppercase tracking-wider text-[9px] mr-1">Vínculos:</span>
                      {activeChatTicket.accounts.map((acc, idx) => {
                        const emailKey = String(acc.correo || '').toLowerCase().trim();
                        const override = availabilityOverrides[emailKey];
                        const isDown = override && override.immediate === false;

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedAccountAlert(acc)}
                            title={`${acc.correo} - Perfil: ${acc.nombrePerfil} (Haz clic para ver alertas y detalles)`}
                            className={`flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all active:scale-95 ${
                              isDown
                                ? 'bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800 animate-pulse'
                                : 'bg-brand-primary/10 hover:bg-brand-primary/20 dark:bg-brand-primary/20 text-brand-primary border-brand-primary/20'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isDown ? 'bg-red-500' : 'bg-emerald-500'}`} />
                            <span>📺 {acc.streaming} ({acc.correo.split('@')[0]})</span>
                            {isDown && <span className="text-[8px] bg-red-600 text-white px-1.5 rounded uppercase font-extrabold tracking-wider">Caída</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* INTEGRACIÓN DE ENVÍO MASIVO / BOTÓN DE CUENTA COMPARTIDA */}
                  {(() => {
                    const sharedWith = findSharedTicketsWithDetails(activeChatTicket);
                    const hasShared = sharedWith.length > 0;
                    if (!hasShared) return null;

                    return (
                      <div className="flex flex-col gap-2 bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl p-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-extrabold uppercase text-red-700 dark:text-red-300 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-red-500" /> Misma cuenta en otros tickets ({sharedWith.length})
                          </span>
                          <button
                            onClick={() => {
                              setShowBulkSharedInput(!showBulkSharedInput);
                              setBulkSharedMessage('');
                            }}
                            className="bg-red-600 hover:bg-red-705 text-white font-bold text-[9px] px-2.5 py-1 rounded-md transition-all active:scale-95"
                          >
                            📢 Mensaje Masivo a Todos
                          </button>
                        </div>

                        {showBulkSharedInput && (
                          <div className="mt-2 flex flex-col gap-2 bg-white dark:bg-gray-850 p-2.5 rounded-lg border dark:border-gray-700 animate-fadeIn">
                            <label className="text-[10px] font-bold text-gray-500 dark:text-gray-450 uppercase">
                              Mensaje Masivo a Cuenta Compartida:
                            </label>
                            <textarea
                              rows={3}
                              value={bulkSharedMessage}
                              onChange={(e) => setBulkSharedMessage(e.target.value)}
                              placeholder="Escribe el mensaje que se enviará a todos los clientes vinculados a esta cuenta..."
                              className="w-full p-2 border dark:border-gray-700 dark:bg-gray-800 rounded-lg text-xs outline-none focus:ring-1 focus:ring-brand-primary dark:text-white"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setShowBulkSharedInput(false)}
                                className="px-2.5 py-1 text-[10px] text-gray-500 hover:underline"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={async () => {
                                  if (!bulkSharedMessage.trim()) return;
                                  setBulkSending(true);
                                  const targetPhones = [activeChatTicket.phone, ...sharedWith.map(s => s.ticket.phone)];
                                  let success = 0;
                                  
                                  for (const phone of targetPhones) {
                                    try {
                                      const res = await fetchSingleSend(phone, bulkSharedMessage);
                                      if (res.success) success++;
                                    } catch (e) {
                                      console.error("Error sending bulk shared:", e);
                                    }
                                  }
                                  
                                  alert(`✅ Difusión enviada con éxito a ${success} de ${targetPhones.length} clientes vinculados.`);
                                  setBulkSharedMessage('');
                                  setShowBulkSharedInput(false);
                                  setBulkSending(false);
                                  fetchChatMessages(true);
                                }}
                                disabled={bulkSending || !bulkSharedMessage.trim()}
                                className="bg-red-600 hover:bg-red-750 text-white font-bold text-[10px] px-3 py-1 rounded-md transition-all active:scale-95 disabled:opacity-50"
                              >
                                {bulkSending ? 'Enviando...' : 'Enviar Masivo 🚀'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  </div>
                )}



                {/* Conversation message list */}
                <div ref={chatContainerRef} className="flex-grow overflow-y-auto p-4 bg-[#efeae2] dark:bg-[#0b0f19] space-y-3 flex flex-col min-h-0">
                  {loadingChat ? (
                    <div className="flex flex-col items-center justify-center my-auto text-gray-400">
                      <RefreshCw className="w-6 h-6 animate-spin text-brand-primary mb-2" />
                      <span className="text-xs">Cargando conversación...</span>
                    </div>
                  ) : (chatMessages.length === 0 && failedMessages.filter(fm => fm.phone === activeChatTicket.userId).length === 0) ? (
                    <div className="text-center my-auto text-xs text-gray-450 italic">
                      No hay mensajes recientes. Escribe uno abajo para iniciar.
                    </div>
                  ) : (
                    (() => {
                      const allMsgs = [
                        ...chatMessages.map(m => ({ ...m, failed: false, base64Audio: '' })),
                        ...failedMessages
                          .filter(fm => fm.phone === activeChatTicket.userId)
                          .map(m => ({
                            id: m.id,
                            body: m.body,
                            fromMe: true,
                            timestamp: m.timestamp,
                            type: m.type,
                            hasMedia: m.type === 'audio',
                            mediaPath: m.mediaPath || '',
                            mediaMime: m.mediaMime || '',
                            base64Audio: m.base64Audio || '',
                            failed: true,
                            phone: m.phone
                          }))
                      ].sort((a, b) => a.timestamp - b.timestamp);

                      return allMsgs.map((msg, idx) => {
                        const isMe = msg.fromMe;
                        const claudeLink = detectClaudeLink(msg.body);
                      
                      const prevMsg = chatMessages[idx - 1];
                      const showDateSeparator = !prevMsg || 
                        new Date(msg.timestamp).toDateString() !== new Date(prevMsg.timestamp).toDateString();

                      return (
                        <React.Fragment key={msg.id || idx}>
                          {showDateSeparator && (
                            <div className="flex justify-center my-3 w-full">
                              <span className="bg-white/90 dark:bg-gray-850 text-gray-600 dark:text-gray-400 text-[10px] font-bold px-3 py-1 rounded-full shadow-sm border dark:border-gray-750">
                                {formatMessageDate(msg.timestamp)}
                              </span>
                            </div>
                          )}
                          <div
                            onContextMenu={(e) => {
                              if (msg.failed || msg.id?.startsWith('optimistic_') || msg.sending) return;
                              e.preventDefault();
                              setContextMenu({
                                x: e.clientX,
                                y: e.clientY,
                                messageId: msg.id,
                                messageBody: msg.body || '',
                                isFromMe: isMe
                              });
                            }}
                            className={`max-w-[75%] p-3 rounded-2xl text-xs flex flex-col gap-1 shadow-sm leading-relaxed select-none cursor-context-menu group ${
                              isMe
                                ? 'bg-brand-primary/10 border border-brand-primary/20 dark:border-brand-primary/30 text-gray-850 dark:text-brand-light ml-auto rounded-tr-none'
                                : 'bg-white dark:bg-gray-850 dark:text-gray-150 rounded-tl-none border border-gray-200/80 dark:border-gray-750'
                            }`}
                          >
                            <p className="whitespace-pre-wrap font-medium">
                              {msg.body || (msg.hasMedia ? '📷 Foto' : '')}
                            </p>

                            {msg.hasMedia && (msg.mediaPath || msg.base64Audio) && (
                              <div className="mt-1.5 rounded-lg overflow-hidden border border-gray-100 dark:border-gray-750 bg-gray-50 dark:bg-gray-900 w-fit max-w-full">
                                {msg.mediaMime?.startsWith('image/') ? (
                                  <img
                                    src={`${getApiUrl()}/${msg.mediaPath}`}
                                    alt="Imagen de chat"
                                    className="max-w-full h-auto object-cover max-h-60 rounded cursor-pointer hover:opacity-95 transition-opacity"
                                    onClick={() => window.open(`${getApiUrl()}/${msg.mediaPath}`, '_blank')}
                                  />
                                ) : msg.mediaMime?.startsWith('audio/') ? (
                                  <div className="p-2.5 flex flex-col gap-1 min-w-[240px]">
                                    <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">🎙️ Nota de Voz</span>
                                    <audio
                                      src={msg.failed ? msg.base64Audio : `${getApiUrl()}/${msg.mediaPath}`}
                                      controls
                                      className="max-w-full h-8 outline-none"
                                    />
                                  </div>
                                ) : (
                                  <a
                                    href={`${getApiUrl()}/${msg.mediaPath}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 p-2.5 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                                  >
                                    📁 Descargar archivo ({msg.mediaMime || 'documento'})
                                  </a>
                                )}
                              </div>
                            )}

                            {claudeLink && (
                              <a
                                href={claudeLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-[10px] font-black transition-all w-fit uppercase"
                              >
                                Iniciar Sesión Claude <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {msg.failed && (
                              <div className="mt-1 flex items-center justify-end gap-1.5 text-[9px] text-red-500 font-bold border-t dark:border-gray-800/40 pt-1.5">
                                <span>⚠️ No enviado</span>
                                <button
                                  type="button"
                                  onClick={() => handleRetryMessage(msg)}
                                  className="underline hover:text-red-700 active:scale-95"
                                >
                                  Reintentar
                                </button>
                                <span>•</span>
                                <button
                                  type="button"
                                  onClick={() => handleDismissFailedMessage(msg.id)}
                                  className="underline hover:text-red-700 active:scale-95"
                                >
                                  Descartar
                                </button>
                              </div>
                            )}
                            {Array.isArray(msg.reactions) && msg.reactions.length > 0 && (
                              <div className={`mt-1 flex flex-wrap gap-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                                {msg.reactions.map((r: ChatReaction) => (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() => msg.id && handleReactMessage(msg.id, r.emoji)}
                                    title={r.fromMe ? 'Quitar tu reacción' : 'Reaccionar igual'}
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] leading-none border transition-colors ${
                                      r.fromMe
                                        ? 'bg-emerald-50 dark:bg-emerald-900/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold'
                                        : 'bg-white/80 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200'
                                    }`}
                                  >
                                    <span>{r.emoji}</span>
                                    {r.count > 1 && <span className="text-[10px]">{r.count}</span>}
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center justify-end gap-2 mt-0.5 ml-auto">
                              {!msg.failed && !msg.sending && msg.id && !String(msg.id).startsWith('optimistic_') && !String(msg.id).startsWith('msg_') && (
                                <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                  {QUICK_REACTIONS.slice(0, 4).map(em => (
                                    <button
                                      key={em}
                                      type="button"
                                      onClick={() => handleReactMessage(msg.id!, em)}
                                      title={`Reaccionar con ${em}`}
                                      className="text-[11px] leading-none px-0.5 hover:scale-125 transition-transform cursor-pointer"
                                    >
                                      {em}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {isMe && !msg.failed && !msg.sending && !String(msg.id || '').startsWith('optimistic_') && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setEditingMessage({ id: msg.id, body: msg.body || '' })}
                                    title="Editar mensaje (disponible en WhatsApp hasta 15 min después de enviado)"
                                    className="text-[10px] font-bold text-gray-500 hover:text-brand-primary dark:text-gray-400 dark:hover:text-brand-light cursor-pointer opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                  >
                                    ✏️ Editar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMessage(msg.id)}
                                    title="Eliminar para todos"
                                    className="text-[10px] text-gray-400 hover:text-red-500 cursor-pointer opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                                  >
                                    🗑️
                                  </button>
                                </>
                              )}
                              <span className={`text-[9px] text-right block ${isMe ? 'text-gray-500 dark:text-brand-dark/70' : 'text-gray-400 dark:text-gray-500'}`}>
                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    });
                  })()
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input area */}
                <div className="p-4 bg-white dark:bg-gray-900 border-t dark:border-gray-850 flex flex-col gap-3">


                  {/* Atajos Clickables (Collapsible) */}
                  {showShortcutsBar && (
                    <div className="flex flex-wrap gap-1.5 pb-1 border-b dark:border-gray-800 items-center">
                    <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Atajos:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const firstName = activeChatTicket.nombre ? activeChatTicket.nombre.split(' ')[0] : 'Cliente';
                        setNewMsgText(prev => prev + (prev ? ' ' : '') + firstName);
                      }}
                      className="text-[10px] bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 px-2 py-1 rounded-lg font-bold text-gray-700 dark:text-gray-300 transition-all active:scale-95"
                      title="Insertar nombre del cliente"
                    >
                      👤 {activeChatTicket.nombre ? activeChatTicket.nombre.split(' ')[0] : 'Cliente'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewMsgText(prev => prev + (prev ? ' ' : '') + `https://sheerit.co/verificar?tel=${activeChatTicket.phone}`)}
                      className="text-[10px] bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 px-2 py-1 rounded-lg font-bold text-gray-700 dark:text-gray-300 transition-all active:scale-95"
                      title="Insertar link de verificación de hogar"
                    >
                      📺 Link Hogar
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewMsgText(prev => prev + (prev ? ' ' : '') + `0087387259`)}
                      className="text-[10px] bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 px-2 py-1 rounded-lg font-bold text-gray-700 dark:text-gray-300 transition-all active:scale-95"
                      title="Insertar número de Llave Bre-V"
                    >
                      🔑 Llave Bre-V
                    </button>
                    {activeChatTicket.accounts && activeChatTicket.accounts.map((acc, idx) => (
                      <React.Fragment key={idx}>
                        <button
                          type="button"
                          onClick={() => setNewMsgText(prev => prev + (prev ? ' ' : '') + acc.correo)}
                          className="text-[10px] bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/40 px-2 py-1 rounded-lg font-bold text-blue-700 dark:text-blue-300 transition-all active:scale-95"
                          title={`Insertar correo de ${acc.streaming}`}
                        >
                          📧 {acc.correo.split('@')[0]}
                        </button>
                        {rpaRecipesMap[acc.correo] && (
                          <button
                            type="button"
                            disabled={rpaRunningMap[acc.correo]?.loading}
                            onClick={() => handleExecuteRpaFromChat(acc.correo, rpaRecipesMap[acc.correo]!.recipeId)}
                            className={`text-[10px] px-2 py-1 rounded-lg font-bold flex items-center gap-1 transition-all active:scale-95 ${
                              rpaRunningMap[acc.correo]?.loading
                                ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 animate-pulse cursor-wait'
                                : 'bg-emerald-100 hover:bg-emerald-250 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/30'
                            }`}
                            title={rpaRunningMap[acc.correo]?.loading ? rpaRunningMap[acc.correo].progress : `Ejecutar Receta RPA: ${rpaRecipesMap[acc.correo]!.name}`}
                          >
                            {rpaRunningMap[acc.correo]?.loading ? (
                              <>
                                <div className="w-2.5 h-2.5 border border-current border-t-transparent rounded-full animate-spin" />
                                <span>{rpaRunningMap[acc.correo].progress.split(':')[0]}</span>
                              </>
                            ) : (
                              <>
                                <span>⚡ RPA</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNewMsgText(prev => prev + (prev ? ' ' : '') + acc.streaming)}
                          className="text-[10px] bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/40 px-2 py-1 rounded-lg font-bold text-purple-700 dark:text-purple-300 transition-all active:scale-95"
                          title={`Insertar plataforma: ${acc.streaming}`}
                        >
                          🎬 {acc.streaming}
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-2.5 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800/70 border border-gray-200/70 dark:border-gray-700/70 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-gray-500 dark:text-gray-400">📤 Desde:</span>
                      <select
                        value={selectedSendLine}
                        onChange={(e) => setSelectedSendLine(e.target.value === '310' ? '310' : '311')}
                        className={`px-2 py-0.5 rounded-lg font-extrabold text-[11px] border outline-none cursor-pointer ${
                          selectedSendLine === '310'
                            ? 'bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        }`}
                      >
                        <option value="311">🟢 311 858 7974 (Principal)</option>
                        <option value="310">🟣 310 794 6794 (Baileys)</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-gray-500 dark:text-gray-400">→ 📱 Para:</span>
                      <span className="font-mono font-bold text-gray-800 dark:text-gray-200 truncate">
                        {formatPhoneDisplay(activeChatTicket.phone || activeChatTicket.userId)}
                      </span>
                    </div>
                  </div>

                  {isRecording ? (
                    <div className="flex gap-2 items-center bg-red-50/50 dark:bg-red-950/20 border border-red-200/50 dark:border-red-900/30 p-2 rounded-xl w-full animate-fadeIn">
                      <div className="flex items-center gap-2 flex-grow pl-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping shrink-0" />
                        <span className="text-xs font-bold text-red-600 dark:text-red-400 font-mono">
                          Grabando nota de voz: {formatDuration(recordingDuration)}
                        </span>
                      </div>
                      
                      <button
                        type="button"
                        onClick={() => stopRecording(false)}
                        className="p-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 text-red-650 rounded-xl transition-all active:scale-95 flex items-center justify-center shrink-0"
                        title="Cancelar grabación"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => stopRecording(true)}
                        className="p-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl transition-all active:scale-95 flex items-center justify-center shrink-0"
                        title="Enviar nota de voz"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendChatMessage();
                      }}
                      className="flex gap-2 items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setShowShortcutsBar(!showShortcutsBar)}
                        className={`p-2.5 rounded-xl border transition-all active:scale-95 flex items-center justify-center shrink-0 ${
                          showShortcutsBar
                            ? 'bg-brand-primary text-white border-brand-primary'
                            : 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750 text-gray-500 border-gray-250 dark:border-gray-700'
                        }`}
                        title="Mostrar/Ocultar barra de atajos rápidos"
                      >
                        <Keyboard className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={startRecording}
                        className="p-2.5 bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-750 text-gray-550 border border-gray-250 dark:border-gray-700 rounded-xl transition-all active:scale-95 flex items-center justify-center shrink-0"
                        title="Grabar nota de voz"
                      >
                        <Mic className="w-4 h-4 text-brand-primary" />
                      </button>

                      <div className="relative flex-grow">
                        {showShortcutsMenu && (
                          <div className="absolute bottom-full left-0 mb-2 w-full bg-white dark:bg-gray-850 rounded-xl border dark:border-gray-750 shadow-2xl z-50 overflow-hidden max-h-60 overflow-y-auto">
                            <div className="bg-gray-50 dark:bg-gray-800 px-3 py-1.5 border-b dark:border-gray-700 text-[10px] font-bold text-gray-500 uppercase">
                              Atajos disponibles (Filtrado: /{shortcutsFilter})
                            </div>
                            <div className="divide-y dark:divide-gray-800 animate-fadeIn">
                              {getShortcuts(activeChatTicket)
                                .filter(s => s.key.includes(shortcutsFilter) || s.label.toLowerCase().includes(shortcutsFilter))
                                .map(s => (
                                  <button
                                    key={s.key}
                                    type="button"
                                    onClick={() => selectShortcut(s.text)}
                                    className="w-full text-left px-3 py-2 hover:bg-brand-primary/10 dark:hover:bg-brand-primary/20 flex flex-col gap-0.5 transition-colors"
                                  >
                                    <span className="text-xs font-bold text-gray-800 dark:text-white flex justify-between">
                                      <span>{s.label}</span>
                                      <span className="text-[10px] text-brand-primary font-mono font-black">/{s.key}</span>
                                    </span>
                                    <span className="text-[10px] text-gray-400 dark:text-gray-500">{s.description}</span>
                                  </button>
                                ))}
                              {getShortcuts(activeChatTicket).filter(s => s.key.includes(shortcutsFilter) || s.label.toLowerCase().includes(shortcutsFilter)).length === 0 && (
                                <div className="p-3 text-xs text-gray-400 italic text-center">
                                  No se encontraron atajos para "/{shortcutsFilter}"
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                        <input
                          type="text"
                          value={newMsgText}
                          onChange={(e) => handleInputChange(e.target.value)}
                          placeholder={sendingMsg ? "Enviando mensaje..." : "Escribe un mensaje de respuesta (Usa / para atajos)..."}
                          disabled={sendingMsg}
                          className="w-full px-4 py-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-1 focus:ring-brand-primary disabled:opacity-60"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleImproveDraft}
                        disabled={!newMsgText.trim() || sendingMsg || improvingMsg}
                        title="Mejorar ortografía y redacción con IA"
                        className="p-2.5 bg-purple-600/10 hover:bg-purple-600/20 text-purple-600 dark:text-purple-400 border border-purple-500/30 rounded-xl transition-all disabled:opacity-40 flex items-center justify-center shrink-0"
                      >
                        {improvingMsg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      </button>
                      <button
                        type="submit"
                        disabled={!newMsgText.trim() || sendingMsg}
                        className="p-2.5 bg-brand-primary hover:bg-brand-dark text-white rounded-xl transition-all disabled:opacity-50 flex items-center justify-center shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </div>
              </div>
            ) : activeHeavyTicket ? (
              <div className="flex flex-col h-full relative overflow-hidden bg-gray-50/20 dark:bg-gray-900/10">
                {/* Heavy Ticket Header */}
                <div className="p-5 bg-white dark:bg-gray-950 border-b dark:border-gray-850 flex flex-wrap justify-between items-center gap-4 shadow-sm">
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChatTicket(null);
                        setActiveHeavyTicket(null);
                      }}
                      className="lg:hidden p-1.5 text-brand-primary font-bold text-xs flex items-center gap-1 bg-brand-primary/10 hover:bg-brand-primary/20 rounded-xl border border-brand-primary/20 transition-all shrink-0 mt-0.5 active:scale-95"
                      title="Volver a la lista de labores"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Volver</span>
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-brand-primary/10 text-brand-primary rounded-full border border-brand-primary/20">
                          LABOR / TKT PESADO #{activeHeavyTicket.id}
                        </span>
                        <span className="text-[10px] font-medium text-gray-400">
                          Creado el: {new Date(activeHeavyTicket.created_at).toLocaleString('es-ES')}
                        </span>
                      </div>
                    <h3 className="font-extrabold text-lg text-gray-900 dark:text-white truncate">
                      {activeHeavyTicket.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1 whitespace-pre-wrap max-h-24 overflow-y-auto leading-relaxed">
                      {activeHeavyTicket.description || 'Sin descripción detallada.'}
                    </p>
                  </div>
                </div>

                  {/* Settings dropdowns */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Status Select */}
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[9px] font-bold text-gray-400 uppercase">Estado</label>
                      <select
                        value={activeHeavyTicket.status}
                        onChange={(e) => handleUpdateHeavyTicket({ status: e.target.value })}
                        className="text-xs font-bold rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1.5 focus:outline-none focus:ring-1 focus:ring-brand-primary text-gray-800 dark:text-white"
                      >
                        <option value="pending">⏳ Pendiente</option>
                        <option value="in_progress">⚙️ En Progreso</option>
                        <option value="completed">✅ Completado</option>
                        <option value="cancelled">❌ Cancelado</option>
                      </select>
                    </div>

                    {/* Priority Select */}
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[9px] font-bold text-gray-400 uppercase">Prioridad</label>
                      <select
                        value={activeHeavyTicket.priority}
                        onChange={(e) => handleUpdateHeavyTicket({ priority: e.target.value })}
                        className="text-xs font-bold rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1.5 focus:outline-none focus:ring-1 focus:ring-brand-primary text-gray-800 dark:text-white"
                      >
                        <option value="low">🟢 Baja</option>
                        <option value="medium">🔵 Media</option>
                        <option value="high">🟡 Alta</option>
                        <option value="critical">🔴 Crítica</option>
                      </select>
                    </div>

                    {/* Agent Select */}
                    <div className="flex flex-col gap-0.5">
                      <label className="text-[9px] font-bold text-gray-400 uppercase">Asignado a</label>
                      <select
                        value={activeHeavyTicket.assigned_agent || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          handleUpdateHeavyTicket({ assigned_agent: val || null });
                        }}
                        className="text-xs font-semibold rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1.5 focus:outline-none focus:ring-1 focus:ring-brand-primary text-gray-800 dark:text-white cursor-pointer"
                      >
                        <option value="">👤 Sin asignar (Equipo)</option>
                        {activeAgents.map(name => (
                          <option key={name} value={name}>👤 {name}</option>
                        ))}
                        {activeHeavyTicket.assigned_agent && !activeAgents.includes(activeHeavyTicket.assigned_agent) && (
                          <option value={activeHeavyTicket.assigned_agent}>👤 {activeHeavyTicket.assigned_agent} (Inactivo)</option>
                        )}
                      </select>
                    </div>

                    {/* Delete Action */}
                    <button
                      onClick={() => handleDeleteHeavyTicket(activeHeavyTicket.id)}
                      className="p-2 mt-3.5 bg-red-50 hover:bg-red-100 text-red-650 dark:bg-red-950/20 dark:hover:bg-red-950/50 rounded-xl transition-all font-bold"
                      title="Eliminar esta labor"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Comments / Registry log Feed */}
                <div className="flex-grow overflow-y-auto p-5 space-y-4">
                  <h4 className="text-xs font-bold text-gray-450 uppercase tracking-wider mb-2">
                    Historial de Comentarios ({heavyComments.length})
                  </h4>

                  {loadingHeavyComments ? (
                    <div className="text-center py-12 text-xs text-gray-500 font-medium">Cargando comentarios...</div>
                  ) : heavyComments.length === 0 ? (
                    <div className="text-center py-12 text-xs text-gray-400 italic">No hay comentarios en la bitácora todavía.</div>
                  ) : (
                    <div className="space-y-3">
                      {heavyComments.map((comment: any) => (
                        <div
                          key={comment.id}
                          className="p-4 bg-white dark:bg-gray-800/80 rounded-2xl border dark:border-gray-750/80 flex flex-col gap-1.5 shadow-sm hover:shadow-md transition-all duration-200"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-xs text-brand-primary flex items-center gap-1.5 bg-brand-primary/5 dark:bg-brand-primary/10 px-2 py-0.5 rounded-lg">
                              👤 {comment.agent_name}
                            </span>
                            <span className="text-[10px] text-gray-405 font-mono">
                              {new Date(comment.created_at).toLocaleString('es-ES')}
                            </span>
                          </div>
                          <p className="text-xs text-gray-705 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                            {comment.comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Comment Form Footer */}
                <div className="p-4 bg-white dark:bg-gray-950 border-t dark:border-gray-850 shadow-lg">
                  <form onSubmit={handleAddHeavyComment} className="flex gap-3 items-end">
                    <div className="flex-grow">
                      <textarea
                        value={newHeavyCommentText}
                        onChange={(e) => setNewHeavyCommentText(e.target.value)}
                        placeholder="Escribe una actualización o comentario sobre esta labor..."
                        rows={2}
                        className="w-full px-4 py-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-750 text-gray-900 dark:text-white placeholder-gray-400 outline-none focus:ring-1 focus:ring-brand-primary resize-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!newHeavyCommentText.trim() || submittingHeavyComment}
                      className="p-3 bg-brand-primary hover:bg-brand-dark text-white rounded-xl transition-all disabled:opacity-50 flex items-center justify-center shrink-0 h-[42px] active:scale-95"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-8 text-gray-400 dark:text-gray-500 bg-gray-50/30 dark:bg-gray-900/10">
                <MessageSquare className="w-16 h-16 text-gray-300 dark:text-gray-700 mb-4 animate-bounce" />
                <h3 className="font-bold text-lg dark:text-gray-300 font-sans">Bandeja de Conversaciones</h3>
                <p className="text-xs max-w-sm mt-2 text-gray-500 leading-relaxed">
                  Selecciona una conversación de las categorías de la izquierda para responder, o ve al tab "Labores" para tareas de gestión interna.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Resolve Dialog Modal */}
      {resolveDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fadeIn backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl border dark:border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${resolveDialog.sharedTickets.length > 0 ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' : 'bg-green-100 dark:bg-green-950/60 text-green-600 dark:text-green-400'}`}>
                <CheckCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {resolveDialog.sharedTickets.length > 0 ? '⚠️ Resolver Ticket en Lote' : '¿Resolver Ticket de Soporte?'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {resolveDialog.sharedTickets.length > 0
                    ? 'Se detectaron otros clientes abiertos con las mismas cuentas.'
                    : 'El bot se reactivará para atender al cliente automáticamente.'}
                </p>
              </div>
            </div>

            {resolveDialog.sharedTickets.length > 0 ? (
              <>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                  El cliente <strong>{resolveDialog.nombre}</strong> comparte cuenta con los siguientes clientes que también tienen tickets de soporte abiertos:
                </p>
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 mb-4 max-h-60 overflow-y-auto border dark:border-gray-750 flex flex-col gap-3">
                  {resolveDialog.sharedTickets.map(({ ticket: s, matchingAccounts }) => (
                    <div key={s.userId} className="text-xs pb-3 border-b last:border-0 last:pb-0 border-gray-150 dark:border-gray-800 flex flex-col gap-1 dark:text-gray-300">
                      <div className="flex justify-between items-center font-bold">
                        <span>👤 {s.nombre || 'Cliente WhatsApp'}</span>
                        <span className="font-mono text-gray-400">+{s.phone}</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className="text-[10px] text-gray-400 uppercase font-bold mr-1">Cuentas compartidas:</span>
                        {matchingAccounts.map((acc, idx) => (
                          <span key={idx} className="bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 text-[10px] px-1.5 py-0.5 rounded border border-red-100 dark:border-red-900/30">
                            📺 {acc.streaming} ({acc.correo})
                          </span>
                        ))}
                      </div>
                      {s.summary && (
                        <div className="mt-1 bg-gray-100 dark:bg-gray-800 p-2 rounded text-[11px] text-gray-600 dark:text-gray-400 italic">
                          <strong>Motivo:</strong> {s.summary}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                
                <p className="text-xs text-amber-600 dark:text-amber-400 mb-6 font-medium bg-amber-50 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-100 dark:border-amber-900/20">
                  💡 <strong>Nota:</strong> A veces la falla es individual. Compara los resúmenes antes de decidir resolver en lote.
                </p>
                
                {resolveDialog.showResetDevicesOption && (
                  <div className="mb-4 p-3 bg-amber-50/80 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={resolveResetDevices}
                        onChange={e => setResolveResetDevices(e.target.checked)}
                        className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                      />
                      <div>
                        <span className="font-bold text-amber-900 dark:text-amber-200">
                          ¿Sacaste todas las sesiones? Reiniciar contador de dispositivos/códigos (3/3)
                        </span>
                        <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                          El límite de 3 dispositivos no aplica cuando se sacan todas las sesiones de la cuenta.
                        </p>
                      </div>
                    </label>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={isResolving}
                    onClick={() => executeResolve(resolveDialog.phone, false)}
                    className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm transition-all"
                  >
                    {isResolving ? 'Resolviendo...' : `Resolver SOLO el de ${resolveDialog.nombre}`}
                  </button>
                  <button
                    type="button"
                    disabled={isResolving}
                    onClick={() => executeResolve(resolveDialog.phone, true)}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm transition-all"
                  >
                    {isResolving ? 'Resolviendo en lote...' : 'Resolver TODOS en Lote'}
                  </button>
                  <button
                    type="button"
                    disabled={isResolving}
                    onClick={() => setResolveDialog(null)}
                    className="w-full bg-gray-100 dark:bg-gray-700 dark:hover:bg-gray-650 hover:bg-gray-200 text-gray-750 dark:text-gray-200 font-bold py-2.5 rounded-xl text-sm transition-all"
                  >
                    Cancelar
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="bg-gray-50 dark:bg-gray-900/50 rounded-xl p-4 mb-4 border dark:border-gray-750">
                  <p className="text-sm text-gray-700 dark:text-gray-200 font-medium">
                    ¿Confirmas que deseas cerrar y dar por resuelto el ticket de <strong>{resolveDialog.nombre}</strong> (+{resolveDialog.phone})?
                  </p>
                </div>

                {resolveDialog.showResetDevicesOption && (
                  <div className="mb-6 p-3.5 bg-amber-50/80 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900/40 text-xs">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input 
                        type="checkbox"
                        checked={resolveResetDevices}
                        onChange={e => setResolveResetDevices(e.target.checked)}
                        className="mt-0.5 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                      />
                      <div>
                        <span className="font-bold text-amber-900 dark:text-amber-200">
                          ¿Sacaste todas las sesiones? Reiniciar contador de dispositivos/códigos (3/3)
                        </span>
                        <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                          El límite de 3 dispositivos no aplica cuando se sacan todas las sesiones de la cuenta.
                        </p>
                      </div>
                    </label>
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isResolving}
                    onClick={() => setResolveDialog(null)}
                    className="flex-1 bg-gray-100 dark:bg-gray-700 dark:hover:bg-gray-650 hover:bg-gray-200 text-gray-750 dark:text-gray-200 font-bold py-2.5 rounded-xl text-sm transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isResolving}
                    onClick={() => executeResolve(resolveDialog.phone, false)}
                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-1.5 shadow-md shadow-green-600/20"
                  >
                    <CheckCircle className="w-4 h-4" /> {isResolving ? 'Resolviendo...' : 'Resolver Ticket'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal de Reinicio Manual de Contador de Tokens / Dispositivos */}
      {manualResetModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border dark:border-gray-700">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white text-base">
                  Reiniciar Contador de Tokens / Dispositivos
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {manualResetModal.nombre} (+{cleanPhone(manualResetModal.phone)})
                </p>
              </div>
            </div>

            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-900 dark:text-rose-200 leading-relaxed">
              ⚠️ <strong>Aviso importante:</strong> Antes de reiniciar el contador, asegúrate de que los dispositivos del cliente en verdad fueron sacados (sesiones cerradas) para evitar que supere el límite permitido.
            </div>

            <label className="flex items-start gap-2.5 p-3 mb-5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={manualResetConfirmed}
                onChange={(e) => setManualResetConfirmed(e.target.checked)}
                className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
              />
              <span className="font-semibold text-amber-900 dark:text-amber-200 leading-snug">
                Confirmo que verifiqué y los dispositivos del cliente en verdad fueron sacados.
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={isManualResetting}
                onClick={() => {
                  setManualResetModal(null);
                  setManualResetConfirmed(false);
                }}
                className="flex-1 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-650 text-gray-750 dark:text-gray-200 font-bold py-2.5 rounded-xl text-sm transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!manualResetConfirmed || isManualResetting}
                onClick={executeManualDeviceReset}
                className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center gap-1.5 shadow-md shadow-amber-600/20"
              >
                <RefreshCw className={`w-4 h-4 ${isManualResetting ? 'animate-spin' : ''}`} />
                {isManualResetting ? 'Reiniciando...' : 'Reiniciar Contador'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account Details & Availability Alerts Modal (Unified Menu) */}
      {selectedAccountAlert && (() => {
        const emailKey = String(selectedAccountAlert.correo || '').toLowerCase().trim();
        const override = availabilityOverrides[emailKey];
        const isDown = override && override.immediate === false;
        
        // Find other active tickets sharing this account strictly (matching platform + email)
        const sharedTickets = tickets.filter(t => {
          if (t.userId === activeChatTicket?.userId || !t.accounts) return false;
          // Filter to tickets in waiting_human / awaiting states
          const pendingStates = ['waiting_human', 'awaiting_payment_confirmation', 'waiting_admin_confirmation'];
          if (!pendingStates.includes(t.state)) return false;

          return t.accounts.some(a => 
            String(a.correo || '').toLowerCase().trim() === emailKey &&
            String(a.streaming || '').toLowerCase().trim() === String(selectedAccountAlert.streaming || '').toLowerCase().trim()
          );
        });

        // Calculate days elapsed if reported
        let daysElapsedText = "N/A";
        if (isDown && override.reason) {
          const reportDate = new Date(override.reason);
          if (!isNaN(reportDate.getTime())) {
            const diffTime = Math.abs(Date.now() - reportDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) - 1;
            daysElapsedText = diffDays <= 0 ? "Hoy mismo" : `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`;
          }
        }

        const handleSaveAvailability = async (immediate: boolean, incidentMsg: string) => {
          const updatedOverrides = { ...availabilityOverrides };
          if (immediate) {
            delete updatedOverrides[emailKey];
          } else {
            // Store the current date as ISO string in the reason field to track days elapsed
            updatedOverrides[emailKey] = {
              immediate: false,
              incident: incidentMsg || 'Falla técnica general',
              reason: new Date().toISOString()
            };
          }

          try {
            const res = await fetch(`${getApiUrl()}/api/admin/availability/save`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ config: updatedOverrides })
            });
            const data = await res.json();
            if (data.success) {
              setAvailabilityOverrides(updatedOverrides);
              setSelectedAccountAlert(null);
            } else {
              alert("Error al guardar estado: " + data.message);
            }
          } catch (err) {
            alert("Error al comunicar con el servidor.");
          }
        };

        return (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
            <div className="bg-white dark:bg-gray-900 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border dark:border-gray-800 flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="p-5 border-b dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50 flex justify-between items-center">
                <div>
                  <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    📺 Detalle de Cuenta Vinculada
                  </h3>
                  <p className="text-[10px] text-gray-400 font-mono mt-0.5">{selectedAccountAlert.correo}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAccountAlert(null)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-white text-sm p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Content */}
              <div className="p-6 overflow-y-auto space-y-5 flex-grow">
                {/* Info Card */}
                <div className="grid grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-950 p-4 rounded-2xl border dark:border-gray-850">
                  <div>
                    <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase block">Plataforma</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-white capitalize">{selectedAccountAlert.streaming}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase block">Perfil del Cliente</span>
                    <span className="text-xs font-bold text-gray-850 dark:text-white">{selectedAccountAlert.nombrePerfil || 'N/A'}</span>
                  </div>
                </div>

                {/* Availability State Banner */}
                <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${
                  isDown 
                    ? 'bg-red-50/70 border-red-200 dark:bg-red-950/20 dark:border-red-900/30' 
                    : 'bg-emerald-50/70 border-emerald-250 dark:bg-emerald-950/20 dark:border-emerald-900/30'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${isDown ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`} />
                      <span className={`text-xs font-extrabold uppercase ${isDown ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                        {isDown ? '⚠️ Cuenta Caída / Inhabilitada' : '🟢 Cuenta Activa (OK)'}
                      </span>
                    </div>
                  </div>

                  {isDown && (
                    <div className="text-xs text-red-650 dark:text-red-350/90 font-medium space-y-1 bg-white dark:bg-gray-900/60 p-3 rounded-xl border dark:border-gray-800">
                      <p><strong>Motivo:</strong> "{override.incident || 'Falla técnica general'}"</p>
                      <p><strong>Tiempo de espera:</strong> {daysElapsedText} ({override.reason ? new Date(override.reason).toLocaleDateString() : 'N/A'})</p>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 mt-1">
                    {isDown ? (
                      <button
                        type="button"
                        onClick={() => handleSaveAvailability(true, '')}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-emerald-500/20 hover:scale-[1.02] active:scale-95"
                      >
                        ✅ Resolver / Activar Cuenta
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const reason = prompt("Ingresa el motivo/incidencia de la caída de la cuenta (ej. Caída de hogar, error contraseña):");
                          if (reason !== null) {
                            handleSaveAvailability(false, reason);
                          }
                        }}
                        className="px-3.5 py-2 bg-red-600 hover:bg-red-505 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-red-500/20 hover:scale-[1.02] active:scale-95"
                      >
                        ⚠️ Reportar Falla (Inhabilitar)
                      </button>
                    )}
                  </div>
                </div>

                {/* Shared Clients / Batch support list */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-brand-primary" /> Clientes con Tickets Abiertos en esta Cuenta ({sharedTickets.length})
                  </h4>

                  {sharedTickets.length === 0 ? (
                    <p className="text-xs text-gray-400 italic bg-gray-50 dark:bg-gray-950 p-4 rounded-xl text-center">
                      Ningún otro cliente de soporte comparte esta cuenta en este momento.
                    </p>
                  ) : (
                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {sharedTickets.map((t, sIdx) => {
                        const matchedAcc = t.accounts?.find(a => String(a.correo || '').toLowerCase().trim() === emailKey);
                        return (
                          <div 
                            key={sIdx}
                            className="p-3 bg-white dark:bg-gray-850 rounded-xl border dark:border-gray-800 flex justify-between items-center text-xs"
                          >
                            <div>
                              <span className="font-bold text-gray-800 dark:text-white block">{t.nombre}</span>
                              <span className="text-[10px] text-gray-400 font-mono">{formatPhoneDisplay(t.phone)}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-semibold bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded capitalize">
                                Perfil: {matchedAcc?.nombrePerfil || 'N/A'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 border-t dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedAccountAlert(null)}
                  className="px-4 py-2 bg-gray-250 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold rounded-xl text-xs transition-all active:scale-95"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Metrics Modal */}
      {assignDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl border dark:border-gray-750">
            <h3 className="text-lg font-bold text-gray-950 dark:text-white mb-4 flex items-center gap-1.5">
              👤 Asignar Ticket a Asesor
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-5">
              Selecciona el asesor al que deseas asignar este ticket:
            </p>
            
            <div className="space-y-2 mb-6">
              {['Camilo', 'Esclepiades', 'Esteban'].map(advisor => {
                const isCurrent = advisor.toLowerCase() === agentName.toLowerCase();
                return (
                  <button
                    type="button"
                    key={advisor}
                    onClick={async () => {
                      const phone = assignDialog.phone;
                      setAssignDialog(null);
                      setTickets(prev => prev.map(t => isSamePhone(t.phone, phone) ? { ...t, agent: advisor } : t));
                      if (activeChatTicket && isSamePhone(activeChatTicket.phone, phone)) {
                        setActiveChatTicket(prev => prev ? { ...prev, agent: advisor } : null);
                      }
                      await executeClaim(phone, advisor);
                    }}
                    className="w-full text-left bg-gray-50 dark:bg-gray-900/40 hover:bg-brand-primary/10 dark:hover:bg-brand-primary/20 hover:text-brand-primary p-3 rounded-xl border dark:border-gray-750 flex justify-between items-center text-sm font-semibold transition-all dark:text-white"
                  >
                    <span>{advisor} {isCurrent && '(Tú)'}</span>
                    <span className="text-[10px] bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-350 px-2 py-0.5 rounded-full font-bold">Asesor</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAssignDialog(null)}
              className="w-full bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-650 text-gray-755 dark:text-gray-200 font-bold py-2.5 rounded-xl text-sm transition-all"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Metrics Modal */}
      {showMetricsModal && (
        <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border dark:border-gray-800 shadow-2xl w-full max-w-7xl max-h-[94vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b dark:border-gray-800 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
              <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-brand-primary" /> Métricas de Desempeño y Resoluciones
              </h3>
              <button
                onClick={() => setShowMetricsModal(false)}
                className="text-gray-450 hover:text-gray-600 dark:hover:text-gray-200 text-sm font-semibold p-1.5 hover:bg-gray-150 dark:hover:bg-gray-800 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-grow">
              {loadingMetrics ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                  <RefreshCw className="w-8 h-8 animate-spin text-brand-primary mb-2" />
                  <span className="text-xs">Cargando métricas de resolución...</span>
                </div>
              ) : !metricsData ? (
                <p className="text-center text-sm text-gray-500 italic py-10">No se pudieron cargar los datos.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {(() => {
                    const formatFeatureDesc = (subject: string) => {
                      const cleaned = String(subject || '')
                        .replace(/^(feat|fix|ui|chore|refactor|style|perf|docs)(\([^)]+\))?:\s*/i, '')
                        .trim();
                      return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : subject;
                    };

                    const formatFeatDate = (iso?: string) => {
                      if (!iso) return '';
                      const d = new Date(iso);
                      if (isNaN(d.getTime())) return '';
                      return d.toLocaleString('es-CO', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      });
                    };

                    const humanTodayRows = (metricsData.realActivityToday || []).filter(r => !r.isSystem);
                    const systemTodayRow = (metricsData.realActivityToday || []).find(r => r.isSystem);

                    const ticketsTodayTotal = humanTodayRows.reduce((s, r) => s + Number(r.ticketsResolved || 0), 0);
                    const humanActivityTodayTotal = humanTodayRows.reduce((s, r) => s + Number(r.totalRealActions || 0), 0);
                    const featuresMonthTotal = Number(metricsData.engineeringActivity?.commitsMonth || 0);
                    const featuresTodayTotal = Number(metricsData.engineeringActivity?.commitsToday || 0);
                    const features7dTotal = Number(metricsData.engineeringActivity?.commits7d || 0);
                    const features30dTotal = Number(metricsData.engineeringActivity?.commits30d || 0);
                    const errorsBotTodayTotal = Number(metricsData.engineeringActivity?.errorsBotToday || 0);
                    const errorsBot7dTotal = Number(metricsData.engineeringActivity?.errorsBot7d || 0);
                    const errorsBot30dTotal = Number(metricsData.engineeringActivity?.errorsBot30d || 0);
                    const historicalTicketsTotal = (metricsData.summary || []).reduce((s, r) => s + Number(r.count || 0), 0);

                    // Weekly flow data prep
                    const AGENT_COLORS: Record<string, string> = {};
                    const palette = ['#2dd4bf', '#6366f1', '#f59e0b', '#ec4899', '#3b82f6', '#10b981', '#f43f5e', '#8b5cf6'];
                    const uniqueAgents: string[] = [];
                    (metricsData.weeklyFlow || []).forEach((r: any) => {
                      if (r.agent && !uniqueAgents.includes(r.agent)) uniqueAgents.push(r.agent);
                    });
                    uniqueAgents.forEach((a, i) => { AGENT_COLORS[a] = palette[i % palette.length]; });
                    const visibleAgents = uniqueAgents.filter(a => !hiddenChartAgents.has(a));
                    const toggleAgent = (agent: string) => {
                      setHiddenChartAgents(prev => {
                        const next = new Set(prev);
                        if (next.has(agent)) next.delete(agent); else next.add(agent);
                        return next;
                      });
                    };
                    const dayMap: Record<string, Record<string, number>> = {};
                    (metricsData.weeklyFlow || []).forEach((r: any) => {
                      if (hiddenChartAgents.has(r.agent)) return;
                      if (!dayMap[r.day_label]) dayMap[r.day_label] = {};
                      dayMap[r.day_label][r.agent || 'Desconocido'] = (dayMap[r.day_label][r.agent || 'Desconocido'] || 0) + r.count;
                    });
                    const allDayLabels: string[] = [];
                    (metricsData.weeklyFlow || []).forEach((r: any) => {
                      if (!allDayLabels.includes(r.day_label)) allDayLabels.push(r.day_label);
                    });
                    const maxDayTotal = Math.max(...allDayLabels.map(d => {
                      if (!dayMap[d]) return 0;
                      return Object.values(dayMap[d]).reduce((s, v) => s + v, 0);
                    }), 1);

                    return (
                      <>
                        {/* Fila superior de 4 KPIs */}
                        <div className="col-span-12 grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="rounded-2xl p-3.5 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40">
                            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                              Tickets hoy
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-white mt-0.5">
                              {ticketsTodayTotal}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              Resueltos por el equipo
                            </div>
                          </div>

                          <div className="rounded-2xl p-3.5 bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900/40">
                            <div className="text-[11px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                              Actividad humana hoy
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-white mt-0.5">
                              {humanActivityTodayTotal}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              Tickets + BD + features
                            </div>
                          </div>

                          <div className="rounded-2xl p-3.5 bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/40">
                            <div className="text-[11px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">
                              Features a proyectos (mes)
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-white mt-0.5">
                              {featuresMonthTotal}
                            </div>
                            <div className="text-[11px] text-purple-700 dark:text-purple-300 mt-0.5 font-semibold">
                              +{featuresTodayTotal} hoy · {features7dTotal} en 7d
                            </div>
                          </div>

                          <div className="rounded-2xl p-3.5 bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/40">
                            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
                              Tickets históricos
                            </div>
                            <div className="text-2xl font-black text-gray-900 dark:text-white mt-0.5">
                              {historicalTicketsTotal.toLocaleString('es-CO')}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                              Acumulado del equipo
                            </div>
                          </div>
                        </div>

                        {/* Columna Izquierda: Flujo Semanal + Features a Proyectos */}
                        <div className="col-span-12 lg:col-span-7 space-y-5">
                          <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-3">
                            <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              📈 Flujo de Resoluciones Semanal (Últimos 7 Días) — por Asesor
                            </h4>
                            {metricsData.weeklyFlow && metricsData.weeklyFlow.length > 0 ? (
                              <>
                                <div className="flex flex-wrap gap-2">
                                  {uniqueAgents.map(a => {
                                    const isHidden = hiddenChartAgents.has(a);
                                    return (
                                      <button
                                        key={a}
                                        onClick={() => toggleAgent(a)}
                                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                                          isHidden
                                            ? 'border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-600 bg-transparent opacity-50'
                                            : 'border-transparent text-white'
                                        }`}
                                        style={!isHidden ? { backgroundColor: AGENT_COLORS[a] } : undefined}
                                      >
                                        <div
                                          className={`w-2.5 h-2.5 rounded-sm border ${isHidden ? 'border-gray-300 dark:border-gray-600' : 'border-white/30'}`}
                                          style={!isHidden ? { backgroundColor: 'rgba(255,255,255,0.3)' } : undefined}
                                        />
                                        {a}
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="flex items-end justify-between gap-2 h-44 bg-white/80 dark:bg-gray-900/60 p-4 rounded-xl border border-gray-200/70 dark:border-gray-800">
                                  {allDayLabels.map((dayLabel, idx) => {
                                    const agents = dayMap[dayLabel] || {};
                                    const dayTotal = Object.values(agents).reduce((s, v) => s + v, 0);
                                    const pct = maxDayTotal > 0 ? (dayTotal / maxDayTotal) * 100 : 0;
                                    return (
                                      <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                                        <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300 font-mono">{dayTotal}</span>
                                        <div
                                          style={{ height: `${Math.max(pct, dayTotal > 0 ? 5 : 2)}%` }}
                                          className="w-full max-w-[34px] rounded-t-lg overflow-hidden flex flex-col-reverse relative group"
                                          title={Object.entries(agents).map(([a, c]) => `${a}: ${c}`).join(' | ')}
                                        >
                                          {visibleAgents.map(agent => {
                                            const agentCount = agents[agent] || 0;
                                            if (agentCount === 0) return null;
                                            const agentPct = dayTotal > 0 ? (agentCount / dayTotal) * 100 : 0;
                                            return (
                                              <div
                                                key={agent}
                                                style={{ height: `${agentPct}%`, backgroundColor: AGENT_COLORS[agent] }}
                                                className="w-full transition-all duration-300 hover:brightness-110"
                                              />
                                            );
                                          })}
                                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 bg-gray-850 text-white text-[9px] px-2 py-1 rounded shadow opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                                            {Object.entries(agents).map(([a, c]) => `${a}: ${c}`).join(' · ')}
                                          </div>
                                        </div>
                                        <span className="text-[9px] text-gray-400 dark:text-gray-500 font-semibold">{dayLabel}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            ) : (
                              <p className="text-xs text-gray-450 italic py-6 text-center">Sin datos semanales todavía.</p>
                            )}
                          </div>

                          {/* Tarjeta Features a Proyectos — Esteban */}
                          {metricsData.engineeringActivity && (featuresMonthTotal > 0 || features7dTotal > 0 || featuresTodayTotal > 0) && (
                            <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wider">
                                  🚀 Features a Proyectos — {metricsData.engineeringActivity.owner || 'Esteban'}
                                </h4>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {(errorsBotTodayTotal > 0 || errorsBot7dTotal > 0 || errorsBot30dTotal > 0) && (
                                    <span
                                      className="text-[10px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-2.5 py-0.5 rounded-full"
                                      title={`Commits automáticos de Errors bot (aparte): ${errorsBotTodayTotal} hoy · ${errorsBot7dTotal} en 7d · ${errorsBot30dTotal} en 30d`}
                                    >
                                      🤖 Errors bot: {errorsBotTodayTotal} hoy · {errorsBot7dTotal} (7d)
                                    </span>
                                  )}
                                  <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-2.5 py-0.5 rounded-full">
                                    {featuresMonthTotal} este mes
                                  </span>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-purple-200/60 dark:border-purple-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Hoy</div>
                                  <div className="font-black text-purple-700 dark:text-purple-300 text-sm">{featuresTodayTotal}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-purple-200/60 dark:border-purple-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Últimos 7 días</div>
                                  <div className="font-black text-purple-700 dark:text-purple-300 text-sm">{features7dTotal}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-purple-200/60 dark:border-purple-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Últimos 30 días</div>
                                  <div className="font-black text-purple-700 dark:text-purple-300 text-sm">{features30dTotal}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-purple-200/60 dark:border-purple-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Este mes</div>
                                  <div className="font-black text-purple-700 dark:text-purple-300 text-sm">{featuresMonthTotal}</div>
                                </div>
                              </div>

                              {metricsData.engineeringActivity.recentCommits && metricsData.engineeringActivity.recentCommits.length > 0 && (
                                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                                  {metricsData.engineeringActivity.recentCommits.slice(0, 20).map((cm, idx) => {
                                    const projectBadge = cm.repo === 'whatbot' ? 'Backend Bot' : cm.repo === 'sheeritpage' ? 'Portal Web' : cm.repo;
                                    const badgeCls = cm.repo === 'whatbot'
                                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300';
                                    return (
                                      <div
                                        key={`${cm.repo}-${cm.hash}-${idx}`}
                                        className="flex items-start justify-between gap-2.5 text-[11px] bg-white/85 dark:bg-gray-900/70 border border-gray-200/70 dark:border-gray-800 rounded-xl px-3 py-2"
                                      >
                                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 mt-0.5 ${badgeCls}`}>
                                          {projectBadge}
                                        </span>
                                        <span className="text-gray-700 dark:text-gray-200 flex-1 leading-snug line-clamp-2">
                                          {formatFeatureDesc(cm.subject)}
                                        </span>
                                        <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono shrink-0 mt-0.5">
                                          {formatFeatDate(cm.dateIso)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Tarjeta Coaching & Dirección en Grupos Internos — Esteban */}
                          {metricsData.coachingActivity && (
                            <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-xs font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider">
                                  🧭 Coaching & Dirección (Grupos Internos) — {metricsData.coachingActivity.owner || 'Esteban'}
                                </h4>
                                <span className="text-[10px] font-bold bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 px-2.5 py-0.5 rounded-full">
                                  {metricsData.coachingActivity.messagesMonth} este mes
                                </span>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-teal-200/60 dark:border-teal-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Hoy</div>
                                  <div className="font-black text-teal-700 dark:text-teal-300 text-sm">{metricsData.coachingActivity.messagesToday}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-teal-200/60 dark:border-teal-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Últimos 7 días</div>
                                  <div className="font-black text-teal-700 dark:text-teal-300 text-sm">{metricsData.coachingActivity.messages7d}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-teal-200/60 dark:border-teal-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Últimos 30 días</div>
                                  <div className="font-black text-teal-700 dark:text-teal-300 text-sm">{metricsData.coachingActivity.messages30d}</div>
                                </div>
                                <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-teal-200/60 dark:border-teal-900/40 text-center">
                                  <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Este mes</div>
                                  <div className="font-black text-teal-700 dark:text-teal-300 text-sm">{metricsData.coachingActivity.messagesMonth}</div>
                                </div>
                              </div>
                              {metricsData.coachingActivity.byGroup && metricsData.coachingActivity.byGroup.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {metricsData.coachingActivity.byGroup.map(g => (
                                    <span
                                      key={g.chatId}
                                      className="text-[10px] font-semibold bg-white/90 dark:bg-gray-900/70 border border-gray-200/70 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-2 py-0.5 rounded-lg"
                                    >
                                      {g.label}: <span className="font-black text-teal-700 dark:text-teal-300">{g.today}</span> hoy · {g.last30d} (30d)
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Columna Derecha: Actividad Real de Hoy (Equipo) + BD 7d + Historial */}
                        <div className="col-span-12 lg:col-span-5 space-y-5">
                          <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-3">
                            <h4 className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                              ⚡ Actividad Real de Hoy (Equipo)
                            </h4>
                            <div className="grid grid-cols-1 gap-2.5">
                              {humanTodayRows.length > 0 ? (
                                humanTodayRows.map((row) => {
                                  const fmtHour = (iso?: string | null) => {
                                    if (!iso) return '';
                                    const d = new Date(iso);
                                    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true });
                                  };
                                  const firstStr = fmtHour(row.firstActionAt);
                                  const lastStr = fmtHour(row.lastActionAt);
                                  return (
                                    <div key={row.agent} className="p-3 rounded-xl bg-white/90 dark:bg-gray-900/70 border border-emerald-200/70 dark:border-emerald-900/40 text-xs space-y-2 shadow-sm">
                                      <div className="flex justify-between items-center gap-2">
                                        <span className="font-bold text-gray-800 dark:text-gray-100 truncate">👤 {row.agent}</span>
                                        <span className="bg-emerald-600 text-white font-black px-2.5 py-0.5 rounded-full text-[11px] shrink-0">
                                          {row.totalRealActions} acciones hoy
                                        </span>
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                                          ✅ {row.ticketsResolved} tickets
                                        </span>
                                        {row.cuts > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300">
                                            ✂️ {row.cuts} cortes
                                          </span>
                                        )}
                                        {row.edits > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-700 dark:text-amber-300">
                                            ✏️ {row.edits} ediciones
                                          </span>
                                        )}
                                        {row.renewals > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                                            🔄 {row.renewals} renov.
                                          </span>
                                        )}
                                        {(row.commits || 0) > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/40 text-purple-700 dark:text-purple-300">
                                            🚀 {row.commits} features a proyectos
                                          </span>
                                        )}
                                        {(row.contentCount || 0) > 0 && (
                                          <span className="px-2 py-0.5 rounded-md bg-pink-50 dark:bg-pink-950/30 border border-pink-200 dark:border-pink-900/40 text-pink-700 dark:text-pink-300">
                                            🎬 {row.contentCount} contenidos
                                          </span>
                                        )}
                                        {firstStr && lastStr && (
                                          <span className="text-gray-400 dark:text-gray-500 font-mono ml-auto">
                                            {firstStr} – {lastStr}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })
                              ) : !metricsData.summaryToday || metricsData.summaryToday.length === 0 ? (
                                <p className="text-xs text-gray-450 italic">Ningún asesor ha registrado actividad hoy.</p>
                              ) : (
                                metricsData.summaryToday.map((row) => (
                                  <div key={row.agent} className="flex justify-between items-center p-2.5 rounded-xl bg-white/90 dark:bg-gray-900/70 border border-emerald-200/70 dark:border-emerald-900/40 text-xs">
                                    <span className="font-bold text-gray-700 dark:text-gray-200 truncate">👤 {row.agent}</span>
                                    <span className="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-black px-2 py-0.5 rounded-full shrink-0">{row.count} hoy</span>
                                  </div>
                                ))
                              )}
                            </div>

                            {systemTodayRow && (
                              <div className="pt-2 border-t border-gray-200/70 dark:border-gray-800 text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center justify-between gap-1">
                                <span>🤖 {systemTodayRow.agent} hoy:</span>
                                <span className="font-semibold text-gray-600 dark:text-gray-300">
                                  {systemTodayRow.totalRealActions} acciones ({systemTodayRow.edits} edic. · {systemTodayRow.renewals} renov.)
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Tarjeta Contenido & Redes — Carol Cubillos */}
                          <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-xs font-bold text-pink-600 dark:text-pink-400 uppercase tracking-wider">
                                🎬 Contenido & Redes — {metricsData.contentActivity?.owner || 'Carol Cubillos'}
                              </h4>
                              <span className="text-[10px] font-bold bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300 px-2.5 py-0.5 rounded-full">
                                {Number(metricsData.contentActivity?.contentMonth || 0)} este mes
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-pink-200/60 dark:border-pink-900/40 text-center">
                                <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Hoy</div>
                                <div className="font-black text-pink-700 dark:text-pink-300 text-sm">
                                  {Number(metricsData.contentActivity?.contentToday || 0)}
                                </div>
                              </div>
                              <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-pink-200/60 dark:border-pink-900/40 text-center">
                                <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Últimos 7 días</div>
                                <div className="font-black text-pink-700 dark:text-pink-300 text-sm">
                                  {Number(metricsData.contentActivity?.content7d || 0)}
                                </div>
                              </div>
                              <div className="p-2 rounded-xl bg-white/80 dark:bg-gray-900/60 border border-pink-200/60 dark:border-pink-900/40 text-center">
                                <div className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">Este mes</div>
                                <div className="font-black text-pink-700 dark:text-pink-300 text-sm">
                                  {Number(metricsData.contentActivity?.contentMonth || 0)}
                                </div>
                              </div>
                            </div>

                            {metricsData.contentActivity?.recentItems && metricsData.contentActivity.recentItems.length > 0 ? (
                              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                {metricsData.contentActivity.recentItems.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-start justify-between gap-2 text-[11px] bg-white/85 dark:bg-gray-900/70 border border-gray-200/70 dark:border-gray-800 rounded-xl px-3 py-2"
                                  >
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 mt-0.5 bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300">
                                      {item.network}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-gray-700 dark:text-gray-200 leading-snug line-clamp-2">
                                        {item.description}
                                      </p>
                                      {item.url && (
                                        <a
                                          href={item.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] text-pink-600 dark:text-pink-400 underline break-all"
                                        >
                                          Ver publicación
                                        </a>
                                      )}
                                    </div>
                                    <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono shrink-0 mt-0.5">
                                      {formatFeatDate(item.created_at)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                                Comparte tus publicaciones en Sheerit General con <code className="px-1 py-0.5 rounded bg-pink-100 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300 font-mono">@contenido</code> para registrarlas aquí automáticamente.
                              </p>
                            )}
                          </div>

                          {metricsData.dbActivity7d && metricsData.dbActivity7d.length > 0 && (
                            <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-2.5">
                              <h4 className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider">
                                🛠️ Operaciones en Base de Datos (Últimos 7 Días)
                              </h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {metricsData.dbActivity7d.map((row) => (
                                  <div key={row.agent} className="p-2.5 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-indigo-200/60 dark:border-indigo-900/35 text-xs">
                                    <div className="flex justify-between items-center gap-1">
                                      <span className="font-bold text-gray-700 dark:text-gray-200 truncate text-[11px]">
                                        {row.isSystem ? '🤖' : '👤'} {row.agent}
                                      </span>
                                      <span className="font-black text-indigo-600 dark:text-indigo-300 text-[11px] shrink-0">{row.dbActions} ops</span>
                                    </div>
                                    <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 flex flex-wrap gap-2">
                                      <span>✂️ {row.cuts} cortes</span>
                                      <span>🔄 {row.renewals} renov.</span>
                                      <span>✏️ {row.edits} edic.</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="rounded-2xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200/80 dark:border-gray-800 p-4 space-y-2.5">
                            <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                              🏆 Historial Acumulado (Tickets)
                            </h4>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {metricsData.summary.length === 0 ? (
                                <p className="text-xs text-gray-450 italic col-span-3">Sin registros de resoluciones aún.</p>
                              ) : (
                                metricsData.summary.map((row) => (
                                  <div key={row.agent} className="flex flex-col p-2.5 rounded-xl bg-white/85 dark:bg-gray-900/60 border border-gray-200/70 dark:border-gray-800 text-xs">
                                    <span className="font-bold text-gray-700 dark:text-gray-200 truncate text-[11px]">👤 {row.agent}</span>
                                    <span className="text-brand-primary font-black text-xs mt-0.5">{row.count} resueltos</span>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    );
                  })()}

                  {/* Recent Resolutions Table (Full Width) */}
                  {(() => {
                    const uniqueRecentAgents = Array.from(new Set((metricsData.recent || []).map(r => r.agent).filter(Boolean)));
                    const filteredRecent = (metricsData.recent || []).filter(rec => {
                      const matchesAgent = metricsAgentFilter === 'todos' || (rec.agent || '').toLowerCase() === metricsAgentFilter.toLowerCase();
                      if (!matchesAgent) return false;
                      if (!metricsSearch.trim()) return true;
                      const q = metricsSearch.toLowerCase().trim();
                      return (
                        (rec.customerName || '').toLowerCase().includes(q) ||
                        (rec.phone || '').includes(q) ||
                        (rec.agent || '').toLowerCase().includes(q) ||
                        (rec.category || '').toLowerCase().includes(q)
                      );
                    });

                    return (
                      <div className="col-span-12 space-y-3 pt-3 border-t dark:border-gray-800">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                              📋 Historial de Últimos Tickets Resueltos
                            </h4>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-brand-primary/10 text-brand-primary">
                              {filteredRecent.length} de {metricsData.recent?.length || 0}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {/* Selector de Asesor */}
                            <select
                              value={metricsAgentFilter}
                              onChange={(e) => setMetricsAgentFilter(e.target.value)}
                              className="px-2.5 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-brand-primary cursor-pointer font-medium"
                            >
                              <option value="todos">Todos los asesores</option>
                              {uniqueRecentAgents.map(a => (
                                <option key={a} value={a}>👤 {a}</option>
                              ))}
                            </select>

                            {/* Buscador */}
                            <div className="relative">
                              <input
                                type="text"
                                placeholder="Buscar cliente, número..."
                                value={metricsSearch}
                                onChange={(e) => setMetricsSearch(e.target.value)}
                                className="pl-7 pr-6 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand-primary w-40 sm:w-48"
                              />
                              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                              {metricsSearch && (
                                <button 
                                  onClick={() => setMetricsSearch('')}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 text-xs"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Contenedor de la Tabla con Scroll Horizontal y Altura Cómoda */}
                        <div className="border dark:border-gray-800 rounded-xl overflow-x-auto text-xs max-h-[480px] overflow-y-auto shadow-sm">
                          <table className="w-full text-left border-collapse min-w-[820px]">
                            <thead className="sticky top-0 z-10">
                              <tr className="bg-gray-100 dark:bg-gray-850 border-b dark:border-gray-800 text-[10px] text-gray-500 dark:text-gray-400 uppercase font-extrabold tracking-wider">
                                <th className="p-3 w-56 min-w-[200px]">Cliente</th>
                                <th className="p-3 w-40 min-w-[140px]">Categoría</th>
                                <th className="p-3 w-40 min-w-[140px]">Asesor</th>
                                <th className="p-3 w-64 min-w-[220px]">Hora & Fecha Resolución</th>
                                <th className="p-3 text-right w-28 min-w-[100px]">Acción</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                              {filteredRecent.length === 0 ? (
                                <tr>
                                  <td colSpan={5} className="p-6 text-center text-gray-450 italic">
                                    No se encontraron tickets resueltos con los filtros aplicados.
                                  </td>
                                </tr>
                              ) : (
                                filteredRecent.map((rec, i) => {
                                  const cat = (rec.category || 'Atención General').toLowerCase();
                                  const isChurn = cat.includes('corte') || cat.includes('churn');
                                  const isRenewal = cat.includes('renov') || cat.includes('cobro');
                                  const { dateStr, timeStr } = formatResolutionTime(rec.resolvedAt);

                                  return (
                                    <tr 
                                      key={i} 
                                      onClick={() => openChatFromResolved(rec)}
                                      className="hover:bg-brand-primary/5 dark:hover:bg-brand-primary/10 transition-colors cursor-pointer group"
                                      title="Haz clic para abrir la conversación completa de este cliente"
                                    >
                                      <td className="p-3 font-semibold text-gray-800 dark:text-gray-200">
                                        <div className="truncate max-w-[150px] group-hover:text-brand-primary transition-colors font-bold text-xs">{rec.customerName}</div>
                                        <div className="text-[10px] text-gray-450 font-mono">+{rec.phone}</div>
                                      </td>
                                      <td className="p-3 whitespace-nowrap">
                                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold ${
                                          isChurn 
                                            ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40' 
                                            : isRenewal 
                                            ? 'bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/40' 
                                            : 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40'
                                        }`}>
                                          {rec.category || 'Atención General'}
                                        </span>
                                      </td>
                                      <td className="p-3 text-gray-700 dark:text-gray-300 font-semibold whitespace-nowrap text-xs">
                                        👤 {rec.agent}
                                      </td>
                                      <td className="p-3 whitespace-nowrap">
                                        <div className="flex flex-col gap-0.5">
                                          <div className="flex items-center gap-1.5 font-mono text-xs font-black text-gray-900 dark:text-gray-100">
                                            <Clock className="w-3.5 h-3.5 text-brand-primary shrink-0" />
                                            <span className="bg-brand-primary/10 text-brand-primary px-1.5 py-0.5 rounded text-[11px] font-extrabold">{timeStr}</span>
                                          </div>
                                          <div className="text-[10px] text-gray-450 dark:text-gray-400 font-medium flex items-center gap-1 pl-5">
                                            <span>📅 {dateStr}</span>
                                          </div>
                                          {rec.durationSeconds && rec.durationSeconds > 0 ? (
                                            <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold pl-5">
                                              ⏱️ {Math.floor(rec.durationSeconds / 60)}m {rec.durationSeconds % 60}s atención
                                            </div>
                                          ) : null}
                                        </div>
                                      </td>
                                      <td className="p-3 text-right whitespace-nowrap">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openChatFromResolved(rec);
                                          }}
                                          className="px-3 py-1.5 text-xs font-bold bg-brand-primary/10 hover:bg-brand-primary text-brand-primary hover:text-white rounded-lg transition-all shadow-sm inline-flex items-center gap-1"
                                          title="Abrir conversación completa"
                                        >
                                          👁️ Ver Chat
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t dark:border-gray-800 flex justify-end bg-gray-50/30 dark:bg-gray-900/10">
              <button
                onClick={() => setShowMetricsModal(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Context Menu Overlay */}
      {contextMenu && (
        <div
          className="fixed bg-white dark:bg-gray-800 border dark:border-gray-750 shadow-xl rounded-xl py-1 z-50 text-xs w-48"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-2 py-1.5 border-b dark:border-gray-750">
            {QUICK_REACTIONS.map(em => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  handleReactMessage(contextMenu.messageId, em);
                  setContextMenu(null);
                }}
                className="text-base leading-none p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 hover:scale-125 transition-transform"
                title={`Reaccionar con ${em}`}
              >
                {em}
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              handleDeleteMessage(contextMenu.messageId);
              setContextMenu(null);
            }}
            className="w-full text-left px-4 py-2 hover:bg-red-50 dark:hover:bg-red-950/20 text-red-600 font-semibold"
          >
            🗑️ Eliminar para todos
          </button>
          {contextMenu.isFromMe && (
            <button
              onClick={() => {
                setEditingMessage({ id: contextMenu.messageId, body: contextMenu.messageBody });
                setContextMenu(null);
              }}
              className="w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium border-t dark:border-gray-750"
            >
              ✏️ Editar mensaje
            </button>
          )}
        </div>
      )}

      {/* Editing Message Modal */}
      {editingMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-5 shadow-2xl border dark:border-gray-750">
            <h3 className="text-sm font-bold text-gray-950 dark:text-white mb-3">✏️ Editar Mensaje</h3>
            <textarea
              value={editingMessage.body}
              onChange={(e) => setEditingMessage(prev => prev ? { ...prev, body: e.target.value } : null)}
              className="w-full p-3 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary h-28 resize-none"
            />
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setEditingMessage(null)}
                className="px-3.5 py-1.5 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-bold"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveEditMessage}
                className="px-4 py-1.5 text-xs bg-brand-primary hover:bg-brand-dark text-white rounded-xl font-bold transition-all"
              >
                Guardar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Ticket / Start Chat Modal */}
      {showCreateTicketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-5 shadow-2xl border dark:border-gray-750">
            <h3 className="text-sm font-bold text-gray-950 dark:text-white mb-4">💬 Iniciar nuevo chat / ticket</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Número de Teléfono (con código de país, ej: 57311...)
                </label>
                <input
                  type="text"
                  placeholder="57311..."
                  value={newTicketPhone}
                  onChange={(e) => setNewTicketPhone(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Nombre del Cliente (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Luis Ovalles"
                  value={newTicketName}
                  onChange={(e) => setNewTicketName(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Motivo de contacto / Asunto (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Dudas renovación"
                  value={newTicketReason}
                  onChange={(e) => setNewTicketReason(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => {
                  setShowCreateTicketModal(false);
                  setNewTicketPhone('');
                  setNewTicketName('');
                  setNewTicketReason('');
                }}
                className="px-3.5 py-1.5 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-bold"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateTicket}
                className="px-4 py-1.5 text-xs bg-brand-primary hover:bg-brand-dark text-white rounded-xl font-bold transition-all shadow-sm active:scale-95"
              >
                Iniciar Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Heavy Ticket Modal */}
      {showCreateHeavyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <form onSubmit={handleCreateHeavyTicket} className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-5 shadow-2xl border dark:border-gray-750 flex flex-col gap-4">
            <h3 className="text-sm font-bold text-gray-950 dark:text-white flex items-center gap-1.5 border-b dark:border-gray-750 pb-2">
              🛠️ Crear Labor / Ticket Pesado
            </h3>
            
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Título de la Labor *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Conciliar transferencias Bancolombia"
                  value={newHeavyTitle}
                  onChange={(e) => setNewHeavyTitle(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Descripción / Instrucciones
                </label>
                <textarea
                  placeholder="Instrucciones detalladas de la tarea..."
                  value={newHeavyDescription}
                  onChange={(e) => setNewHeavyDescription(e.target.value)}
                  rows={3}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                    Prioridad
                  </label>
                  <select
                    value={newHeavyPriority}
                    onChange={(e: any) => setNewHeavyPriority(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-950 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary font-bold"
                  >
                    <option value="low">🟢 Baja</option>
                    <option value="medium">🔵 Media</option>
                    <option value="high">🟡 Alta</option>
                    <option value="critical">🔴 Crítica</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                    Asignar a Asesor / Equipo
                  </label>
                  <select
                    value={newHeavyAgent}
                    onChange={(e) => setNewHeavyAgent(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-950 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary font-semibold cursor-pointer"
                  >
                    <option value="">👤 Sin asignar (General del Equipo)</option>
                    {activeAgents.map(name => (
                      <option key={name} value={name}>👤 {name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                  Comentario Inicial (Bitácora)
                </label>
                <textarea
                  placeholder="Primer comentario o nota inicial para el historial..."
                  value={newHeavyInitialComment}
                  onChange={(e) => setNewHeavyInitialComment(e.target.value)}
                  rows={2}
                  className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border dark:border-gray-750 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-2 pt-2 border-t dark:border-gray-750">
              <button
                type="button"
                onClick={() => {
                  setShowCreateHeavyModal(false);
                  setNewHeavyTitle('');
                  setNewHeavyDescription('');
                  setNewHeavyPriority('medium');
                  setNewHeavyAgent(agentName || '');
                  setNewHeavyInitialComment('');
                }}
                className="px-3.5 py-2 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-bold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingHeavyTicket}
                className="px-5 py-2 text-xs bg-brand-primary hover:bg-brand-dark text-white rounded-xl font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50"
              >
                {creatingHeavyTicket ? 'Creando...' : 'Crear Labor'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Client Profile Modal */}
      {showClientProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl border dark:border-gray-850 overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 bg-gray-50 dark:bg-gray-950 border-b dark:border-gray-850 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-brand-primary/10 dark:bg-brand-primary/20 rounded-xl text-brand-primary">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-950 dark:text-white leading-tight">
                    Perfil del Cliente: {profileEditing?.fullname || 'Cliente'}
                  </h3>
                  <span className="text-[10px] text-gray-400 font-mono">+{profileEditing?.phone}</span>
                </div>
              </div>
              <button
                onClick={() => setShowClientProfileModal(false)}
                className="p-1.5 hover:bg-gray-150 dark:hover:bg-gray-805 rounded-xl text-gray-400 hover:text-gray-600 dark:hover:text-gray-250 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto flex-1 bg-gray-50/50 dark:bg-gray-900/50">
              {profileLoading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-3">
                  <RefreshCw className="w-8 h-8 animate-spin text-brand-primary" />
                  <span className="text-xs text-gray-450 font-bold">Cargando perfil del cliente...</span>
                </div>
              ) : !profileData ? (
                <div className="text-center py-20 text-xs text-gray-400">
                  No se pudo cargar la información del perfil.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  {/* Left Column: Editable Profile info (col-span-4) */}
                  <div className="md:col-span-4 flex flex-col gap-4">
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-750 shadow-sm flex flex-col gap-3.5">
                      <h4 className="text-xs font-bold text-gray-500 dark:text-gray-455 uppercase tracking-wider">
                        📝 Datos Personales
                      </h4>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                          Nombre Completo
                        </label>
                        <input
                          type="text"
                          value={profileEditing?.fullname || ''}
                          onChange={(e) => setProfileEditing(prev => prev ? { ...prev, fullname: e.target.value } : null)}
                          className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                          Correo Electrónico
                        </label>
                        <input
                          type="text"
                          value={profileEditing?.email || ''}
                          onChange={(e) => setProfileEditing(prev => prev ? { ...prev, email: e.target.value } : null)}
                          className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-855 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                          Notas Internas del Asesor
                        </label>
                        <textarea
                          rows={6}
                          value={profileEditing?.notes || ''}
                          onChange={(e) => setProfileEditing(prev => prev ? { ...prev, notes: e.target.value } : null)}
                          placeholder="Agrega notas sobre este cliente (ej. preferencias, acuerdos, incidentes pasados)..."
                          className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary resize-none h-36"
                        />
                      </div>
                      <button
                        onClick={handleSaveProfileNotes}
                        disabled={profileSaving}
                        className="bg-brand-primary hover:bg-brand-dark text-white w-full py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-50 mt-1 flex justify-center items-center gap-1 shadow-sm active:scale-95"
                      >
                        {profileSaving ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Guardando...</span>
                          </>
                        ) : (
                          <span>💾 Guardar Cambios</span>
                        )}
                      </button>
                    </div>

                    {activeChatTicket && (
                      <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-750 shadow-sm flex flex-col gap-3 mt-4">
                        <h4 className="text-xs font-bold text-gray-500 dark:text-gray-455 uppercase tracking-wider">
                          🤖 Cobro y Saldo del Bot
                        </h4>
                        <div>
                          <label className="block text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                            Monto Total del Pedido ($)
                          </label>
                          <input
                            type="number"
                            value={ticketTotal !== null ? ticketTotal : ''}
                            onChange={(e) => setTicketTotal(e.target.value === '' ? null : parseInt(e.target.value))}
                            placeholder="Ej. 8000"
                            className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">
                            Saldo a Favor Aplicado ($)
                          </label>
                          <input
                            type="number"
                            value={ticketSaldo !== null ? ticketSaldo : ''}
                            onChange={(e) => setTicketSaldo(e.target.value === '' ? null : parseInt(e.target.value))}
                            placeholder="Ej. 2000"
                            className="w-full p-2.5 text-xs rounded-xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                          />
                        </div>
                        {ticketTotal !== null && (
                          <div className="text-[10px] text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-850 p-2.5 rounded-xl border dark:border-gray-750 font-semibold">
                            <span>Total Restante a Transferir: </span>
                            <span className="font-extrabold text-brand-primary">
                              ${(Math.max(0, (ticketTotal || 0) - (ticketSaldo || 0))).toLocaleString('es-CO')} COP
                            </span>
                          </div>
                        )}
                        <button
                          onClick={handleSaveTicketState}
                          disabled={updatingTicketState}
                          className="bg-purple-600 hover:bg-purple-700 text-white w-full py-2.5 rounded-xl text-xs font-bold transition-all disabled:opacity-50 flex justify-center items-center gap-1 shadow-sm active:scale-95"
                        >
                          {updatingTicketState ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>Actualizando...</span>
                            </>
                          ) : (
                            <span>⚙️ Actualizar Cobro</span>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Subscriptions, Payments & Excel History (col-span-8) */}
                  <div className="md:col-span-8 flex flex-col gap-6">
                    {/* Active/Expired Accounts */}
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-750 shadow-sm">
                      <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                        🍿 Cuentas y Suscripciones Activas
                      </h4>
                      {!profileData.subscriptions || profileData.subscriptions.length === 0 ? (
                        <span className="text-xxs text-gray-400 italic font-light block py-2">No tiene cuentas activas asignadas en la base de datos.</span>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[220px] overflow-y-auto pr-1">
                          {profileData.subscriptions.map((sub: any, idx: number) => (
                            <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750 flex flex-col gap-1.5 shadow-xxs">
                              <div className="flex justify-between items-center">
                                <span className="font-extrabold text-brand-primary text-xs uppercase">{sub.streaming_platform}</span>
                                <span className={`px-2 py-0.5 rounded-lg text-[9px] font-extrabold uppercase ${
                                  sub.status === 'active' 
                                    ? 'bg-green-500/10 text-green-600' 
                                    : 'bg-red-500/10 text-red-500'
                                }`}>
                                  {sub.status === 'active' ? 'Activo' : 'Vencido'}
                                </span>
                              </div>
                              <div className="text-[10px] text-gray-600 dark:text-gray-400 flex flex-col gap-0.5 font-mono">
                                <span className="truncate flex items-center justify-between gap-1">
                                  <span className="truncate"><b>Correo:</b> {sub.account_email}</span>
                                  <button
                                    onClick={() => handleViewAccountHistory(sub.account_email)}
                                    className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 text-brand-primary rounded-lg transition-colors shrink-0"
                                    title="Ver Historial de la Cuenta (Quién la ha tenido)"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                  </button>
                                </span>
                                <span><b>Clave:</b> {sub.account_password || 'N/A'}</span>
                                {sub.profile_pin && <span><b>PIN:</b> {sub.profile_pin}</span>}
                                <span className="text-[9px] text-gray-400 dark:text-gray-500 mt-1 font-sans">
                                  Vence: {sub.expiration_date ? sub.expiration_date.substring(0, 10) : 'N/A'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Historical Excel cuts */}
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-750 shadow-sm">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider flex items-center gap-1.5">
                          📊 Histórico de Excel (Cortes Mensuales)
                        </h4>
                        <button
                          onClick={() => fetchClientProfile(profileEditing?.phone || '', true)}
                          disabled={profileLoading}
                          className="px-2 py-1 bg-gray-50 dark:bg-gray-850 hover:bg-gray-100 dark:hover:bg-gray-750 border dark:border-gray-700 text-gray-650 dark:text-gray-350 font-bold text-[9px] rounded-lg transition-all flex items-center gap-1 active:scale-95 disabled:opacity-50"
                          title="Sincronizar en vivo desde la base de datos de Excel"
                        >
                          <RefreshCw className={`w-2.5 h-2.5 ${profileLoading ? 'animate-spin' : ''}`} />
                          <span>Forzar Sincronización</span>
                        </button>
                      </div>
                      {!profileData.excelHistory || profileData.excelHistory.length === 0 ? (
                        <span className="text-xxs text-gray-400 italic font-light block py-2">No tiene registros históricos en el Excel.</span>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                          {profileData.excelHistory.map((hist: any, idx: number) => {
                            const formattedVenc = hist.vencimiento ? (hist.vencimiento.toString().includes('-') ? hist.vencimiento.substring(0, 10) : formatExcelDate(hist.vencimiento)) : 'N/A';
                            const rowDetails = hist.rowDetails && typeof hist.rowDetails === 'object' ? hist.rowDetails : null;
                            const detailEntries = rowDetails
                              ? Object.entries(rowDetails).filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
                              : ([
                                  ['ID Registro', hist.id],
                                  ['Plataforma', hist.streaming],
                                  ['Correo', hist.correo],
                                  ['Perfil / Nombre', hist.profile_name],
                                  ['PIN Perfil', hist.profile_pin],
                                  ['Método Pago', hist.metodo_pago || hist.payment_method],
                                  ['Fecha Corte', hist.fecha_corte],
                                  ['Vencimiento', formattedVenc !== 'N/A' ? formattedVenc : null],
                                  ['Valor', hist.deben ? `$${Number(hist.deben).toLocaleString('es-CO')}` : null]
                                ] as [string, any][]).filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '');
                            const custMail = rowDetails?.customer_mail ? String(rowDetails.customer_mail).trim() : '';
                            const matrizMail = rowDetails?.correo_matriz ? String(rowDetails.correo_matriz).trim() : '';
                            const showBothEmails = Boolean(custMail && matrizMail && custMail.toLowerCase() !== matrizMail.toLowerCase());
                            return (
                              <div key={idx} className="p-3 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750 flex flex-col gap-1 shadow-xxs">
                                <div className="flex justify-between items-center font-bold">
                                  <span className="text-brand-primary text-xs uppercase">{hist.streaming}</span>
                                  <span className="text-[10px] text-gray-550 dark:text-gray-400">Corte: {hist.fecha_corte || 'N/A'}</span>
                                </div>
                                <div className="text-[10px] text-gray-650 dark:text-gray-400 flex flex-col gap-0.5 font-mono">
                                  {showBothEmails ? (
                                    <>
                                      <span className="truncate"><b>Correo cliente:</b> {custMail}</span>
                                      <span className="truncate"><b>Matriz:</b> {matrizMail}</span>
                                    </>
                                  ) : (
                                    <span className="truncate"><b>Correo:</b> {hist.correo || 'N/A'}</span>
                                  )}
                                  <span><b>Metodo:</b> {hist.metodo_pago || hist.payment_method || 'N/A'}</span>
                                </div>
                                <div className="flex justify-between items-center text-[9px] font-sans mt-1.5 pt-1.5 border-t border-gray-100 dark:border-gray-800">
                                  <span className="text-gray-400">Vence: {formattedVenc}</span>
                                  <span className="font-extrabold text-emerald-600 dark:text-emerald-450">
                                    ${Number(hist.deben || 0).toLocaleString('es-CO')}
                                  </span>
                                </div>
                                {detailEntries.length > 0 && (
                                  <details className="mt-1 pt-1 border-t border-dashed border-gray-200 dark:border-gray-750 font-sans">
                                    <summary className="cursor-pointer text-[9px] font-semibold text-brand-primary hover:underline select-none">
                                      Ver fila completa ({detailEntries.length} campos)
                                    </summary>
                                    <div className="mt-1.5 grid grid-cols-1 gap-1 bg-white dark:bg-gray-900/60 p-2 rounded-lg border border-gray-100 dark:border-gray-800 text-[9px]">
                                      {detailEntries.map(([k, v], eIdx) => (
                                        <div key={eIdx} className="flex justify-between gap-2 min-w-0">
                                          <span className="uppercase text-gray-400 font-semibold shrink-0">{k}:</span>
                                          <span className="font-mono text-gray-700 dark:text-gray-200 break-all text-right">{String(v)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </details>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Approved purchases */}
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border dark:border-gray-750 shadow-sm">
                      <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-3">
                        💳 Historial de Compras de la Web
                      </h4>
                      {!profileData.purchases || profileData.purchases.length === 0 ? (
                        <span className="text-xxs text-gray-400 italic font-light block py-2">No tiene compras aprobadas registradas.</span>
                      ) : (
                        <div className="max-h-[160px] overflow-y-auto space-y-2 pr-1 font-mono text-[10px]">
                          {profileData.purchases.map((pur: any, idx: number) => (
                            <div key={idx} className="flex justify-between items-center p-2.5 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750">
                              <div className="flex flex-col gap-0.5">
                                <span className="font-bold text-gray-800 dark:text-gray-200">{pur.platformName}</span>
                                <span className="text-[9px] text-gray-400 font-sans">
                                  Fecha: {pur.approvedAt ? pur.approvedAt.substring(0, 10) : 'N/A'}
                                </span>
                              </div>
                              <div className="text-right flex flex-col gap-0.5">
                                <span className="font-extrabold text-emerald-600 dark:text-emerald-450 text-xs">
                                  ${Number(pur.amount).toLocaleString('es-CO')}
                                </span>
                                <span className="text-[9px] text-gray-400">ID: {pur.order_id}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 dark:bg-gray-950 border-t dark:border-gray-850 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setShowClientProfileModal(false)}
                className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-250 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Account History Modal */}
      {showAccountHistoryModal && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-gray-900 rounded-3xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden border dark:border-gray-805 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b dark:border-gray-850 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
              <div>
                <h3 className="font-extrabold text-gray-800 dark:text-white text-sm flex items-center gap-2 uppercase tracking-wide">
                  <History className="w-5 h-5 text-brand-primary" /> Historial de la Cuenta
                </h3>
                <p className="text-[10px] text-gray-400 font-mono mt-0.5">{accountHistoryEmail}</p>
              </div>
              <button
                onClick={() => setShowAccountHistoryModal(false)}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
              >
                <LogOut className="w-4 h-4 text-gray-400 hover:text-gray-600" />
              </button>
            </div>
            {/* Modal Body */}
            <div className="flex-grow overflow-y-auto p-5 space-y-4">
              {loadingAccountHistory ? (
                <div className="text-center py-12 text-xs text-gray-500 font-medium">Cargando historial de la cuenta...</div>
              ) : accountHistoryData.length === 0 ? (
                <p className="text-center py-12 text-xs text-gray-450 italic">No hay registros históricos para esta cuenta en Excel.</p>
              ) : (
                <div className="space-y-3">
                  {accountHistoryData.map((hist: any, idx: number) => (
                    <div key={idx} className="p-3.5 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750 flex flex-col gap-1.5 shadow-xxs">
                      <div className="flex justify-between items-center font-bold">
                        <span className="text-brand-primary text-[10px] bg-brand-primary/10 px-2 py-0.5 rounded-lg uppercase">
                          Corte: {hist.fecha_corte || 'N/A'}
                        </span>
                        <span className="text-[10px] text-gray-700 dark:text-gray-300 font-sans">
                          👤 {hist.customer_name || 'Cliente'} (+{hist.customer_phone})
                        </span>
                      </div>
                      <div className="text-[10px] text-gray-650 dark:text-gray-400 flex flex-col gap-0.5 font-mono">
                        {hist.profile_name && <span><b>Perfil:</b> {hist.profile_name}</span>}
                        {hist.profile_pin && <span><b>PIN:</b> {hist.profile_pin}</span>}
                        <span><b>Método:</b> {hist.payment_method || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-sans mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                        <span className="text-gray-450">Vence: {hist.vencimiento ? hist.vencimiento.substring(0, 10) : 'N/A'}</span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-450">
                          Valor: ${Number(hist.deben || 0).toLocaleString('es-CO')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Modal Footer */}
            <div className="p-4 bg-gray-50 dark:bg-gray-950 border-t dark:border-gray-850 flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setShowAccountHistoryModal(false)}
                className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-250 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL MONITOR DE SOLICITUDES 2FA / CÓDIGOS EN VIVO */}
      <OtpLogsModal
        isOpen={showOtpLogsModal}
        onClose={() => setShowOtpLogsModal(false)}
      />
    </div>
  );
};
