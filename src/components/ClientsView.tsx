import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Users, Search, Clock, ShieldAlert, Filter, Check, X, Send, Play, CheckCircle2, AlertTriangle, RefreshCw, HelpCircle, Calendar, Plus, CreditCard, ShoppingBag, ChevronDown, Scissors, Sparkles, Receipt, ArrowRight, Pencil, Save, Key, Mail, Copy, ExternalLink, Database } from 'lucide-react';
import { isDemoMode } from '../utils/demoMode';
import { getAdminAuthHeaders } from '../utils/adminAuth';
import { AddSaleForm } from './AddSaleForm';
import { CustomBillingCard } from './CustomBillingCard';

const ACCOUNT_COLOR_PALETTES = [
    {
        bg: 'bg-blue-50/50 dark:bg-blue-950/25',
        borderLeft: 'border-l-4 border-l-blue-500',
        dot: 'bg-blue-500',
        text: 'text-blue-700 dark:text-blue-400'
    },
    {
        bg: 'bg-purple-50/50 dark:bg-purple-950/25',
        borderLeft: 'border-l-4 border-l-purple-500',
        dot: 'bg-purple-500',
        text: 'text-purple-700 dark:text-purple-400'
    },
    {
        bg: 'bg-emerald-50/50 dark:bg-emerald-950/25',
        borderLeft: 'border-l-4 border-l-emerald-500',
        dot: 'bg-emerald-500',
        text: 'text-emerald-700 dark:text-emerald-400'
    },
    {
        bg: 'bg-amber-50/50 dark:bg-amber-950/25',
        borderLeft: 'border-l-4 border-l-amber-500',
        dot: 'bg-amber-500',
        text: 'text-amber-700 dark:text-amber-400'
    },
    {
        bg: 'bg-rose-50/50 dark:bg-rose-950/25',
        borderLeft: 'border-l-4 border-l-rose-500',
        dot: 'bg-rose-500',
        text: 'text-rose-700 dark:text-rose-400'
    },
    {
        bg: 'bg-cyan-50/50 dark:bg-cyan-950/25',
        borderLeft: 'border-l-4 border-l-cyan-500',
        dot: 'bg-cyan-500',
        text: 'text-cyan-700 dark:text-cyan-400'
    },
    {
        bg: 'bg-indigo-50/50 dark:bg-indigo-950/25',
        borderLeft: 'border-l-4 border-l-indigo-500',
        dot: 'bg-indigo-500',
        text: 'text-indigo-700 dark:text-indigo-400'
    },
    {
        bg: 'bg-teal-50/50 dark:bg-teal-950/25',
        borderLeft: 'border-l-4 border-l-teal-500',
        dot: 'bg-teal-500',
        text: 'text-teal-700 dark:text-teal-400'
    }
];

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
    } catch (e) { }
    return str;
}

function formatServiceDetails(client: any): string {
    if (!client) return '';
    const streaming = (client.Streaming || client.Plataforma || 'Servicio').toString().trim();
    const streamingUpper = streaming.toUpperCase();
    const streamingLower = streaming.toLowerCase();

    const accountEmail = (client.correo || client.Correo || client.account_email || '').toString().trim();
    const password = (client.contraseña || client.Contraseña || client.password || client.clave || client.Clave || '').toString().trim();
    const pin = (client["pin perfil"] || client.pin || client.pin_perfil || '').toString().trim();
    const customerMail = (client["customer mail"] || client.customerMail || client["Customer Mail"] || '').toString().trim();

    const isSpotifyPersonal = streamingLower.includes('spotify') && (Boolean(customerMail) || !password || streamingLower.includes('personal') || streamingLower.includes('individual') || streamingLower.includes('familiar'));
    const isFamilyOrInvitation = streamingLower.includes('youtube') ||
        streamingLower.includes('apple') ||
        streamingLower.includes('extra') ||
        isSpotifyPersonal;

    let lines = [streamingUpper];

    if (isFamilyOrInvitation && (customerMail || !password || isSpotifyPersonal)) {
        const safePersonalEmail = customerMail || (!password ? accountEmail : 'Cuenta personal del cliente');
        lines.push(`📧 Correo registrado: ${safePersonalEmail}`);
        lines.push(`📌 Estado: Acceso por invitación / perfil propio`);
    } else {
        if (accountEmail) {
            lines.push(`📧 Correo: ${accountEmail}`);
        }
        if (password && password !== 'N/A') {
            lines.push(`🔑 Contraseña: ${password}`);
        }
        if (pin) {
            lines.push(`📍 Pin Perfil: ${pin}`);
        }
    }

    return lines.join('\n');
}

const getDaysRemaining = (excelDate: any) => {
    if (!excelDate) return 999;
    const str = excelDate.toString().trim();
    let date: Date | null = null;
    if (!isNaN(str as any)) {
        const serial = parseFloat(str);
        const utcDate = new Date((serial - 25569) * 86400 * 1000);
        if (!isNaN(utcDate.getTime())) {
            // Construir fecha usando año, mes y día de UTC para evitar desfases horarios locales (GMT-5)
            date = new Date(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
        }
    } else {
        if (str.includes('-')) {
            const parts = str.split('T')[0].split('-');
            if (parts.length === 3) {
                date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
            }
        } else if (str.includes('/')) {
            const parts = str.split('/');
            if (parts.length === 3) {
                date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
            }
        }
    }
    if (date && !isNaN(date.getTime())) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        date.setHours(0, 0, 0, 0);
        const diff = date.getTime() - today.getTime();
        return Math.round(diff / (1000 * 60 * 60 * 24));
    }
    return 999;
};

const getIsoDateString = (excelDate: any): string => {
    if (!excelDate) return '';
    const str = excelDate.toString().trim();
    if (!str) return '';
    let date: Date | null = null;
    if (!isNaN(str as any)) {
        const serial = parseFloat(str);
        const utcDate = new Date((serial - 25569) * 86400 * 1000);
        if (!isNaN(utcDate.getTime())) {
            date = new Date(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
        }
    } else if (str.includes('-')) {
        const parts = str.split('T')[0].split('-');
        if (parts.length === 3) {
            date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        }
    } else if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length === 3) {
            date = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        }
    }
    if (!date || isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

// Helper to normalize streaming service names (trims, collapses multiple spaces, fixes common typos)
const normalizeServiceName = (raw?: any): string => {
    if (!raw) return '';
    let s = String(raw)
        .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
        .toUpperCase();
    s = s.replace(/\b(WONER|ONWER)\b/g, 'OWNER');
    return s;
};

interface QuickInboxEmail {
    id: string;
    subject: string;
    from: string;
    date: string;
    internalDate?: string;
    snippet: string;
    body?: string;
    code?: string;
    link?: string;
}

interface QuickTotpAccount {
    email: string;
    code: string;
    timeRemaining: number;
    service?: string;
}

const extractQuickCodeAndLink = (msg: QuickInboxEmail): { code?: string; link?: string } => {
    const rawText = `${msg.subject || ''} ${msg.snippet || ''} ${msg.body || ''}`;
    let code = (msg.code || '').trim();
    if (!code) {
        const textWithoutUrls = rawText.replace(/https?:\/\/[^\s<>"'`]+/gi, ' ');
        const sixDigit = textWithoutUrls.match(/\b([0-9]{6})\b/);
        const fiveDigit = textWithoutUrls.match(/\b([0-9]{5})\b/);
        const eightDigit = textWithoutUrls.match(/\b([0-9]{8})\b/);
        let fourDigit: string | undefined;
        for (const m of textWithoutUrls.matchAll(/\b([0-9]{4})\b/g)) {
            if (!['2024', '2025', '2026', '2027'].includes(m[1])) {
                fourDigit = m[1];
                break;
            }
        }
        code = (sixDigit?.[1] || fourDigit || fiveDigit?.[1] || eightDigit?.[1] || '').trim();
    }

    let link = (msg.link || '').trim();
    if (!link) {
        const linkSource = `${msg.body || ''} ${msg.snippet || ''}`;
        const linkMatch = linkSource.match(
            /https?:\/\/(?:www\.)?(?:netflix\.com|disneyplus\.com|starplus\.com|max\.com|hbomax\.com|primevideo\.com|amazon\.com|auth\.max\.com|claude\.ai|anthropic\.com|mail\.anthropic\.com|openai\.com|auth\.openai\.com|spotify\.com)[^\s<>"']+/i
        );
        link = linkMatch ? linkMatch[0] : '';
    }

    return {
        code: code || undefined,
        link: link || undefined
    };
};

export const ClientsView: React.FC = () => {
    const [clients, setClients] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // General search State
    const [generalSearch, setGeneralSearch] = useState('');

    // Column Popover States
    const [activePopover, setActivePopover] = useState<'nombre' | 'numero' | 'correo' | null>(null);

    // Column Filters States (Supports dual-conditions: Term 1 + OR/AND + Term 2)
    interface DualColumnFilter {
        term1: string;
        operator: 'OR' | 'AND';
        term2: string;
    }

    const [filterName, setFilterName] = useState<DualColumnFilter>({ term1: '', operator: 'OR', term2: '' });
    const [filterPhone, setFilterPhone] = useState<DualColumnFilter>({ term1: '', operator: 'OR', term2: '' });
    const [filterServices, setFilterServices] = useState<string[]>([]);
    const [filterEmail, setFilterEmail] = useState<DualColumnFilter>({ term1: '', operator: 'OR', term2: '' });

    // Draft State for whichever filter popover is currently open
    const [draftFilter, setDraftFilter] = useState<DualColumnFilter>({ term1: '', operator: 'OR', term2: '' });

    const openFilterPopover = (column: 'nombre' | 'numero' | 'correo') => {
        if (activePopover === column) {
            setActivePopover(null);
            return;
        }
        if (column === 'nombre') setDraftFilter({ ...filterName });
        if (column === 'numero') setDraftFilter({ ...filterPhone });
        if (column === 'correo') setDraftFilter({ ...filterEmail });
        setActivePopover(column);
    };

    const handleApplyFilter = (column: 'nombre' | 'numero' | 'correo') => {
        if (column === 'nombre') setFilterName({ ...draftFilter });
        if (column === 'numero') setFilterPhone({ ...draftFilter });
        if (column === 'correo') setFilterEmail({ ...draftFilter });
        setActivePopover(null);
    };

    const handleClearFilter = (column: 'nombre' | 'numero' | 'correo') => {
        const empty: DualColumnFilter = { term1: '', operator: 'OR', term2: '' };
        setDraftFilter(empty);
        if (column === 'nombre') setFilterName(empty);
        if (column === 'numero') setFilterPhone(empty);
        if (column === 'correo') setFilterEmail(empty);
        setActivePopover(null);
    };

    const isFilterActive = (f: DualColumnFilter) => Boolean(f.term1.trim() || f.term2.trim());

    const renderColumnFilterPopover = (
        columnKey: 'nombre' | 'numero' | 'correo',
        title: string,
        alignRight = false,
        placeholder1 = 'Primer valor a buscar...',
        placeholder2 = 'Segundo valor (opcional)...'
    ) => (
        <div
            ref={columnPopoverRef}
            className={`absolute ${alignRight ? 'right-0' : 'left-0'} mt-2 w-72 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl p-3.5 z-50 animate-fadeIn text-left font-normal`}
        >
            <div className="flex justify-between items-center mb-2.5">
                <span className="text-xs font-bold text-gray-700 dark:text-gray-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-brand-primary" /> Filtro: {title}
                </span>
                <button
                    type="button"
                    onClick={() => setActivePopover(null)}
                    className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>

            <div className="space-y-1 mb-2">
                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Condición 1:
                </label>
                <div className="relative">
                    <input
                        type="text"
                        value={draftFilter.term1}
                        onChange={(e) => setDraftFilter(prev => ({ ...prev, term1: e.target.value }))}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleApplyFilter(columnKey);
                            if (e.key === 'Escape') setActivePopover(null);
                        }}
                        placeholder={placeholder1}
                        className="px-3 py-1.5 text-xs w-full border rounded-lg dark:bg-gray-750 dark:border-gray-600 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary font-medium pr-7"
                        autoFocus
                    />
                    {draftFilter.term1 && (
                        <button
                            type="button"
                            onClick={() => setDraftFilter(prev => ({ ...prev, term1: '' }))}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 cursor-pointer"
                            title="Borrar texto"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            <div className="flex items-center justify-center gap-1.5 py-1 mb-2 bg-gray-50 dark:bg-gray-900/60 rounded-lg p-1 border border-gray-100 dark:border-gray-700/60">
                <button
                    type="button"
                    onClick={() => setDraftFilter(prev => ({ ...prev, operator: 'OR' }))}
                    className={`flex-1 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${draftFilter.operator === 'OR' ? 'bg-brand-primary text-white shadow-xs' : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white'}`}
                >
                    O (Cualquiera)
                </button>
                <button
                    type="button"
                    onClick={() => setDraftFilter(prev => ({ ...prev, operator: 'AND' }))}
                    className={`flex-1 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${draftFilter.operator === 'AND' ? 'bg-brand-primary text-white shadow-xs' : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white'}`}
                >
                    Y (Ambos)
                </button>
            </div>

            <div className="space-y-1 mb-3">
                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Condición 2 (Opcional):
                </label>
                <div className="relative">
                    <input
                        type="text"
                        value={draftFilter.term2}
                        onChange={(e) => setDraftFilter(prev => ({ ...prev, term2: e.target.value }))}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleApplyFilter(columnKey);
                            if (e.key === 'Escape') setActivePopover(null);
                        }}
                        placeholder={placeholder2}
                        className="px-3 py-1.5 text-xs w-full border rounded-lg dark:bg-gray-750 dark:border-gray-600 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary font-medium pr-7"
                    />
                    {draftFilter.term2 && (
                        <button
                            type="button"
                            onClick={() => setDraftFilter(prev => ({ ...prev, term2: '' }))}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500 cursor-pointer"
                            title="Borrar texto"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            <div className="pt-2.5 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between gap-2">
                <button
                    type="button"
                    onClick={() => handleClearFilter(columnKey)}
                    className="text-xs text-red-500 hover:text-red-600 hover:underline font-semibold cursor-pointer px-1"
                >
                    Limpiar
                </button>
                <button
                    type="button"
                    onClick={() => handleApplyFilter(columnKey)}
                    className="px-3.5 py-1.5 bg-brand-primary hover:bg-brand-primary/90 text-white rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                    <Check className="w-3.5 h-3.5" /> Aplicar Filtro
                </button>
            </div>
        </div>
    );

    // Expiration Status Filter (Excel selector style)
    const [filterPaymentStatus, setFilterPaymentStatus] = useState('todos');
    const [filterDateFrom, setFilterDateFrom] = useState('');
    const [filterDateTo, setFilterDateTo] = useState('');

    // Saldos a Favor (Customer Credits Wallet) States
    const [creditsByPhone10, setCreditsByPhone10] = useState<Record<string, { total: number; credits: any[] }>>({});
    const [creditModalClient, setCreditModalClient] = useState<{ name: string; phone: string; platform: string } | null>(null);
    const [creditAmount, setCreditAmount] = useState('');
    const [creditReason, setCreditReason] = useState('');
    const [creditSaving, setCreditSaving] = useState(false);

    const fetchCustomerCredits = useCallback(async () => {
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/customer-credits?status=active`);
            const data = await res.json();
            if (data && data.success && data.byPhone10) {
                setCreditsByPhone10(data.byPhone10);
            }
        } catch (err) {
            console.error('Error cargando saldos a favor:', err);
        }
    }, []);

    useEffect(() => {
        fetchCustomerCredits();
    }, [fetchCustomerCredits]);

    const handleSaveCustomerCredit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!creditModalClient) return;
        const amt = Number(String(creditAmount).replace(/[^\d]/g, ''));
        if (!amt || amt <= 0) {
            alert('Ingresa un monto válido mayor a 0');
            return;
        }
        setCreditSaving(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/customer-credits/save`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    phone: creditModalClient.phone,
                    clientName: creditModalClient.name,
                    platformHint: creditModalClient.platform,
                    amount: amt,
                    reason: creditReason.trim() || 'Saldo a favor registrado desde Base de Datos'
                })
            });
            const data = await res.json();
            if (!data.success) {
                alert(data.error || 'No se pudo guardar el saldo a favor.');
                return;
            }
            setCreditAmount('');
            setCreditReason('');
            await fetchCustomerCredits();
        } catch (err) {
            console.error('Error guardando saldo a favor:', err);
            alert('Error de conexión guardando saldo a favor.');
        } finally {
            setCreditSaving(false);
        }
    };

    const handleCancelCustomerCredit = async (creditId: number) => {
        if (!window.confirm('¿Anular este saldo a favor?')) return;
        setCreditSaving(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/customer-credits/consume`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({ id: creditId, cancel: true })
            });
            const data = await res.json();
            if (data.success) {
                await fetchCustomerCredits();
            }
        } catch (err) {
            console.error('Error anulando saldo:', err);
        } finally {
            setCreditSaving(false);
        }
    };

    // Searchable Service Combobox States
    const [serviceSearchQuery, setServiceSearchQuery] = useState('');
    const [isServiceDropdownOpen, setIsServiceDropdownOpen] = useState(false);
    const serviceDropdownRef = useRef<HTMLDivElement>(null);
    const columnPopoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (serviceDropdownRef.current && !serviceDropdownRef.current.contains(event.target as Node)) {
                setIsServiceDropdownOpen(false);
            }
            if (columnPopoverRef.current && !columnPopoverRef.current.contains(event.target as Node)) {
                const target = event.target as HTMLElement;
                if (!target.closest('.column-filter-btn')) {
                    setActivePopover(null);
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Customer History States
    const [expandedClient, setExpandedClient] = useState<number | null>(null);
    const [clientHistory, setClientHistory] = useState<any>(null);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [editingProfile, setEditingProfile] = useState<{
        phone: string;
        fullname: string;
        email: string;
        notes: string;
    } | null>(null);
    const [savingNotes, setSavingNotes] = useState(false);

    // Expiration date editing state
    const [editingDateClient, setEditingDateClient] = useState<{ rowKey: string; rowNumber?: number; phone: string; streaming: string; date: string } | null>(null);
    const [isSavingDate, setIsSavingDate] = useState(false);

    // Auditoría de cambios ("Historial de Cambios")
    const [showAuditModal, setShowAuditModal] = useState(false);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [auditSearch, setAuditSearch] = useState('');
    const [loadingAudit, setLoadingAudit] = useState(false);

    const getCurrentActor = () => ({
        agentName: localStorage.getItem('ticket_agent_name') || localStorage.getItem('ticket_agent_email') || 'Admin',
        agentEmail: localStorage.getItem('ticket_agent_email') || 'admin@sheerit.co'
    });

    const fetchAuditLogs = async (searchTerm = auditSearch) => {
        setLoadingAudit(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const qs = new URLSearchParams({ limit: '100' });
            if (searchTerm.trim()) qs.set('search', searchTerm.trim());
            const res = await fetch(`${apiUrl}/api/admin/audit-logs?${qs.toString()}`);
            const data = await res.json();
            if (data.success && Array.isArray(data.logs)) {
                setAuditLogs(data.logs);
            }
        } catch (err) {
            console.error('Error cargando auditoría:', err);
        } finally {
            setLoadingAudit(false);
        }
    };

    const saveNewExpirationDate = async (clientRow: any) => {
        if (!editingDateClient || !editingDateClient.date) return;
        setIsSavingDate(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/client/update-expiration`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    rowNumber: editingDateClient.rowNumber || clientRow._rowNumber,
                    phone: editingDateClient.phone,
                    streaming: editingDateClient.streaming,
                    newDate: editingDateClient.date,
                    ...getCurrentActor()
                })
            });

            const data = await res.json();
            if (data.success) {
                const targetRowNum = Number(data.rowNumber || editingDateClient.rowNumber || clientRow?._rowNumber || clientRow?.rowNumber || 0);
                const cleanEditingPhone = String(editingDateClient.phone || '').replace(/\D/g, '');
                const cleanEditingStreaming = String(editingDateClient.streaming || '').trim().toLowerCase();
                setClients(prev => prev.map(c => {
                    const cRowNum = Number(c._rowNumber || c.rowNumber || 0);
                    const matchesRow = targetRowNum > 0 && cRowNum === targetRowNum;
                    const cPhone = (c.numero || c.Numero || '').toString().replace(/\D/g, '');
                    const cStreaming = String(c.Streaming || c.Plataforma || '').trim().toLowerCase();
                    const matchesFallback = cleanEditingPhone !== '' && cPhone === cleanEditingPhone && cStreaming === cleanEditingStreaming;
                    if (matchesRow || (!targetRowNum && matchesFallback)) {
                        return { ...c, deben: editingDateClient.date, Columna4: editingDateClient.date };
                    }
                    return c;
                }));
                setEditingDateClient(null);
                alert("✅ Fecha de vencimiento actualizada correctamente.");
            } else {
                alert(`❌ Error actualizando vencimiento: ${data.message || data.error}`);
            }
        } catch (err: any) {
            alert(`❌ Error de red: ${err.message}`);
        } finally {
            setIsSavingDate(false);
        }
    };

    // Ref for closing popovers on click outside
    const popoverRef = useRef<HTMLDivElement>(null);

    // Bulk Sender States
    const [selectedClientPhones, setSelectedClientPhones] = useState<string[]>([]);
    const [messageType, setMessageType] = useState<'custom' | 'credentials' | 'payment'>('custom');
    const [customMessage, setCustomMessage] = useState<string>('');
    const [isSending, setIsSending] = useState(false);
    const [sendProgress, setSendProgress] = useState({ current: 0, total: 0, success: 0, fail: 0 });
    const [sendingLogs, setSendingLogs] = useState<string[]>([]);
    const [showBulkSender, setShowBulkSender] = useState(false);
    const messageTextareaRef = useRef<HTMLTextAreaElement>(null);

    // Insert variable at cursor position in the custom message textarea
    const insertVariable = useCallback((variable: string) => {
        const ta = messageTextareaRef.current;
        if (!ta) {
            setCustomMessage(prev => prev + variable);
            return;
        }
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const newValue = customMessage.substring(0, start) + variable + customMessage.substring(end);
        setCustomMessage(newValue);
        // Restore focus and cursor position after state update
        requestAnimationFrame(() => {
            ta.focus();
            ta.setSelectionRange(start + variable.length, start + variable.length);
        });
    }, [customMessage]);

    // Status states for inline feedback
    const [actionStates, setActionStates] = useState<{ [key: string]: 'idle' | 'loading' | 'success' | 'error' }>({});
    const [actionErrorMessage, setActionErrorMessage] = useState<{ [key: string]: string }>({});

    // Modal de Venta Directa / Renovación
    const [saleModalOpen, setSaleModalOpen] = useState(false);
    const [saleModalClient, setSaleModalClient] = useState<{ phone: string; name: string } | null>(null);

    // Modal de Corte de Servicio
    const [cutModalClient, setCutModalClient] = useState<{
        clientRow: any;
        phone: string;
        name: string;
        streaming: string;
        accountEmail: string;
        rowNumber?: number;
    } | null>(null);
    const [cutReason, setCutReason] = useState<string>('Mora > 3 días / No renovó');
    const [customCutReason, setCustomCutReason] = useState<string>('');
    const [resetDevices, setResetDevices] = useState<boolean>(true);
    const [isCuttingService, setIsCuttingService] = useState<boolean>(false);
    const [selectedCutRowNumbers, setSelectedCutRowNumbers] = useState<number[]>([]);
    const [batchCutModalOpen, setBatchCutModalOpen] = useState<boolean>(false);
    const [manualResetClient, setManualResetClient] = useState<{
        phone: string;
        name: string;
        streaming: string;
        email: string;
    } | null>(null);
    const [manualResetConfirmed, setManualResetConfirmed] = useState<boolean>(false);
    const [isManualResetting, setIsManualResetting] = useState<boolean>(false);
    const [quickMasterModalOpen, setQuickMasterModalOpen] = useState<boolean>(false);
    const [quickMasterSaving, setQuickMasterSaving] = useState<boolean>(false);
    const [quickMasterForm, setQuickMasterForm] = useState({
        streaming: 'NETFLIX',
        correo: '',
        contraseña: '',
        perfiles: 5,
        extraPerfiles: 2,
        isAutoSlots: true,
        vencimiento: '',
        proveedor: '',
        costPrice: '',
        recordExpense: false
    });
    const [visibleRowsCount, setVisibleRowsCount] = useState<number>(100);
    const [accountingPlatformConfigs, setAccountingPlatformConfigs] = useState<Record<string, {
        profileSlots: number;
        defaultCost: number | null;
        defaultSalePrice: number | null;
        durationDays: number;
        isVariableShared: boolean;
        extraPlatform?: string;
        defaultExtraSlots?: number;
        extraSlotCost?: number;
        extraSlotSalePrice?: number;
    }>>({});

    const fallbackDefaultSlots: Record<string, number> = {
        NETFLIX: 5, 'NETFLIX EXTRA': 1, DISNEY: 7, 'DISNEY+': 7, HBO: 5, 'HBO PLATINO': 5,
        MAX: 5, 'MAX (HBO)': 5, AMAZON: 6, 'PRIME VIDEO': 6, SPOTIFY: 6, YOUTUBE: 5,
        'APPLE ONE': 6, 'APPLE TV': 5, 'CRUNCHY ROLL': 5, CRUNCHYROLL: 5, PARAMOUNT: 6,
        'PARAMOUNT+': 6, VIX: 4, GPT: 5, CHATGPT: 5, CLAUDE: 5, CANVA: 5, MICROSOFT: 6
    };

    const loadAccountingPlatformDefaults = useCallback(async () => {
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/master-accounts/platform-defaults`);
            const data = await res.json();
            if (data.success && data.platformConfigs) {
                setAccountingPlatformConfigs(data.platformConfigs);
                return data.platformConfigs;
            }
        } catch (_) {}
        return null;
    }, []);

    useEffect(() => {
        loadAccountingPlatformDefaults();
    }, [loadAccountingPlatformDefaults]);

    const getQuickMasterConfig = (plat: string, configsMap = accountingPlatformConfigs) => {
        const upper = String(plat || '').trim().toUpperCase();
        if (configsMap[upper]) return configsMap[upper];
        const found = Object.keys(configsMap).find(k => upper.includes(k) || k.includes(upper));
        if (found) return configsMap[found];
        const fbKey = Object.keys(fallbackDefaultSlots).find(k => upper.includes(k) || k.includes(upper));
        return {
            profileSlots: fbKey ? fallbackDefaultSlots[fbKey] : 5,
            defaultCost: upper === 'NETFLIX' ? 50900 : null,
            defaultSalePrice: null,
            durationDays: 30,
            isVariableShared: /gpt|chatgpt|claude|compartid|canva|platzi/i.test(upper),
            ...(upper === 'NETFLIX' ? {
                extraPlatform: 'NETFLIX EXTRA',
                defaultExtraSlots: 2,
                extraSlotCost: 11900,
                extraSlotSalePrice: 18000
            } : {})
        };
    };

    const quickMasterPlatforms = useMemo(() => {
        const s = new Set<string>([...Object.keys(fallbackDefaultSlots), ...Object.keys(accountingPlatformConfigs)]);
        return Array.from(s).sort();
    }, [accountingPlatformConfigs]);

    const openQuickMasterModal = async () => {
        const defaultPlat = 'NETFLIX';
        const latestMap = (Object.keys(accountingPlatformConfigs).length === 0)
            ? ((await loadAccountingPlatformDefaults()) || accountingPlatformConfigs)
            : accountingPlatformConfigs;
        const cfg = getQuickMasterConfig(defaultPlat, latestMap);
        const defaultExp = new Date(Date.now() + (cfg.durationDays || 30) * 86400000).toISOString().split('T')[0];
        setQuickMasterForm({
            streaming: defaultPlat,
            correo: '',
            contraseña: '',
            perfiles: cfg.profileSlots,
            extraPerfiles: cfg.defaultExtraSlots || 0,
            isAutoSlots: true,
            vencimiento: defaultExp,
            proveedor: '',
            costPrice: cfg.defaultCost != null ? String(cfg.defaultCost) : '',
            recordExpense: false
        });
        setQuickMasterModalOpen(true);
    };

    const handleSaveQuickMaster = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickMasterForm.streaming.trim() || !quickMasterForm.correo.trim() || !quickMasterForm.contraseña.trim()) {
            alert('Plataforma, correo y contraseña son obligatorios.');
            return;
        }
        setQuickMasterSaving(true);
        try {
            const cfg = getQuickMasterConfig(quickMasterForm.streaming);
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/accounts/add`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    streaming: quickMasterForm.streaming.trim(),
                    correo: quickMasterForm.correo.trim(),
                    contraseña: quickMasterForm.contraseña.trim(),
                    perfiles: quickMasterForm.perfiles,
                    extraPerfiles: cfg.extraPlatform ? (quickMasterForm.extraPerfiles || 0) : 0,
                    extraStreaming: cfg.extraPlatform || '',
                    extraUnitCost: cfg.extraSlotCost ?? null,
                    vencimiento: quickMasterForm.vencimiento || null,
                    proveedor: quickMasterForm.proveedor.trim() || null,
                    costPrice: quickMasterForm.costPrice !== '' ? Number(quickMasterForm.costPrice) : null,
                    recordExpense: quickMasterForm.recordExpense
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                alert(`❌ ${data.message || data.error || 'Error creando cuenta matriz'}`);
                return;
            }
            setQuickMasterModalOpen(false);
            setRenewalSuccessToast(`✅ ${data.message}`);
            setTimeout(() => setRenewalSuccessToast(null), 5000);
            fetchClientsData();
        } catch (err: any) {
            alert(`❌ Error de conexión: ${err.message}`);
        } finally {
            setQuickMasterSaving(false);
        }
    };

    // Modal de Edición de Datos del Cliente / Contraseña / Customer Mail
    const [editClientModal, setEditClientModal] = useState<any | null>(null);
    const [editClientForm, setEditClientForm] = useState({
        Streaming: '',
        Nombre: '',
        apellido: '',
        numero: '',
        correo: '',
        contraseña: '',
        customerMail: '',
        pinPerfil: '',
        operador: '',
        observaciones: '',
        applyPasswordToAccount: false,
    });
    const [isSavingClientEdit, setIsSavingClientEdit] = useState<boolean>(false);
    const [editGuestPhone, setEditGuestPhone] = useState<string>('');
    const [initialGuestPhone, setInitialGuestPhone] = useState<string>('');
    const [loadingGuestPhone, setLoadingGuestPhone] = useState<boolean>(false);

    // Modal de Cupo Adicional desde Base de Datos
    const [extraSlotModal, setExtraSlotModal] = useState<{ platform: string; email: string } | null>(null);
    const [extraSlotDelta, setExtraSlotDelta] = useState<number>(1);
    const [extraSlotReason, setExtraSlotReason] = useState<string>('');
    const [savingExtraSlot, setSavingExtraSlot] = useState<boolean>(false);

    const handleAddExtraSlot = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!extraSlotModal) return;
        const cleanReason = extraSlotReason.trim();
        if (cleanReason.length < 5) {
            alert('Debes indicar para qué se agrega este cupo adicional (mínimo 5 caracteres).');
            return;
        }
        setSavingExtraSlot(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const agentName = localStorage.getItem('ticket_agent_name') || localStorage.getItem('ticket_agent_email') || 'Admin';
            const agentEmail = localStorage.getItem('ticket_agent_email') || '';
            const res = await fetch(`${apiUrl}/api/admin/master-accounts/adjust-slots`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    platform: extraSlotModal.platform,
                    email: extraSlotModal.email,
                    delta: extraSlotDelta,
                    reason: cleanReason,
                    agentName,
                    agentEmail
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.message || data.error || 'No se pudo agregar el cupo adicional');
            }
            setExtraSlotModal(null);
            setExtraSlotReason('');
            setExtraSlotDelta(1);
            setRenewalSuccessToast(`✅ ${data.message || 'Cupo adicional creado correctamente.'}`);
            setTimeout(() => setRenewalSuccessToast(null), 6000);
            fetchClientsData();
        } catch (err: any) {
            alert(`❌ ${err.message}`);
        } finally {
            setSavingExtraSlot(false);
        }
    };

    const openEditClientModal = (c: any) => {
        setEditClientModal(c);
        setEditClientForm({
            Streaming: (c.Streaming || c.Plataforma || '').toString(),
            Nombre: (c.Nombre || '').toString(),
            apellido: (c.apellido || c.Apellido || '').toString(),
            numero: (c.numero || c.Numero || c.whatsapp || '').toString(),
            correo: (c.correo || c.Correo || '').toString(),
            contraseña: (c.contraseña || c.Clave || c.clave || c.password || '').toString(),
            customerMail: (c['customer mail'] || c['Customer Mail'] || c.customerMail || c.customer_mail || '').toString(),
            pinPerfil: (c['pin perfil'] || c.pin || '').toString(),
            operador: (c.operador || '').toString(),
            observaciones: (c.observaciones || '').toString(),
            applyPasswordToAccount: false,
        });
        setEditGuestPhone('');
        setInitialGuestPhone('');
        const rawPhone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
        if (rawPhone) {
            setLoadingGuestPhone(true);
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const qs = new URLSearchParams({
                ownerPhone: rawPhone,
                rowNumber: String(c._rowNumber || ''),
                platform: String(c.Streaming || ''),
                email: String(c.correo || c.Correo || ''),
                profile: String(c.Nombre || c.nombre || '')
            });
            fetch(`${apiUrl}/api/admin/client/guest-phone?${qs.toString()}`)
                .then(r => r.json())
                .then(d => {
                    if (d.success && d.guestPhone) {
                        setEditGuestPhone(d.guestPhone);
                        setInitialGuestPhone(d.guestPhone);
                    }
                })
                .catch(() => {})
                .finally(() => setLoadingGuestPhone(false));
        }
    };

    const saveClientEdit = async () => {
        if (!editClientModal) return;
        setIsSavingClientEdit(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const rawPhone = (editClientModal.numero || editClientModal.Numero || editClientModal.whatsapp || '').toString().replace(/\D/g, '');
            const originalCorreo = (editClientModal.correo || editClientModal.Correo || '').toString().trim();
            const originalPassword = (editClientModal.contraseña || editClientModal.Clave || editClientModal.clave || editClientModal.password || '').toString();
            const emailChanged = editClientForm.correo.trim().toLowerCase() !== originalCorreo.toLowerCase();
            const passwordChanged = editClientForm.contraseña !== originalPassword;

            const fields: Record<string, string> = {
                Streaming: editClientForm.Streaming.trim(),
                Nombre: editClientForm.Nombre.trim(),
                apellido: editClientForm.apellido.trim(),
                numero: editClientForm.numero.trim(),
                correo: editClientForm.correo.trim(),
                'contraseña': editClientForm.contraseña.trim(),
                'customer mail': editClientForm.customerMail.trim(),
                'pin perfil': editClientForm.pinPerfil.trim(),
                operador: editClientForm.operador.trim(),
                observaciones: editClientForm.observaciones.trim(),
            };

            const res = await fetch(`${apiUrl}/api/admin/client/update-fields`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    rowNumber: editClientModal._rowNumber,
                    phone: rawPhone,
                    streaming: editClientModal.Streaming || '',
                    originalCorreo,
                    applyPasswordToAccount: passwordChanged && editClientForm.applyPasswordToAccount,
                    applyEmailToAccount: emailChanged && editClientForm.applyPasswordToAccount,
                    fields,
                    ...getCurrentActor(),
                }),
            });

            const data = await res.json();
            if (!data.success) {
                alert(data.message || data.error || 'Error guardando cambios del cliente');
                return;
            }

            // Guardar o eliminar número invitado si cambió
            const cleanNewGuest = editGuestPhone.replace(/\D/g, '');
            const cleanOldGuest = initialGuestPhone.replace(/\D/g, '');
            const effectiveOwnerPhone = (editClientForm.numero || rawPhone).replace(/\D/g, '');
            if (cleanNewGuest !== cleanOldGuest && effectiveOwnerPhone) {
                const guestRes = await fetch(`${apiUrl}/api/admin/client/guest-phone`, {
                    method: cleanNewGuest ? 'POST' : 'DELETE',
                    headers: getAdminAuthHeaders(),
                    body: JSON.stringify({
                        ownerPhone: effectiveOwnerPhone,
                        guestPhone: cleanNewGuest,
                        rowNumber: editClientModal._rowNumber,
                        platform: editClientModal.Streaming || '',
                        email: editClientForm.correo.trim() || originalCorreo,
                        profile: editClientForm.Nombre.trim()
                    })
                });
                const guestData = await guestRes.json();
                if (!guestRes.ok || !guestData.success) {
                    alert(guestData.message || 'Los datos del cliente se guardaron, pero hubo un error con el número invitado.');
                }
            }

            // Actualizar estado local inmediatamente
            const targetRowNum = data.rowNumber || editClientModal._rowNumber;
            const origCorreoLower = originalCorreo.toLowerCase();
            const targetStreamLower = (editClientModal.Streaming || '').toString().toLowerCase().trim();

            setClients(prev =>
                prev.map(row => {
                    const rNum = row._rowNumber;
                    if (rNum === targetRowNum || row === editClientModal) {
                        return {
                            ...row,
                            Streaming: fields.Streaming || row.Streaming,
                            Nombre: fields.Nombre,
                            apellido: fields.apellido,
                            numero: fields.numero,
                            whatsapp: fields.numero,
                            correo: fields.correo,
                            contraseña: fields['contraseña'],
                            'customer mail': fields['customer mail'],
                            customerMail: fields['customer mail'],
                            'pin perfil': fields['pin perfil'],
                            operador: fields.operador,
                            observaciones: fields.observaciones,
                        };
                    }
                    const rStreamLower = (row.Streaming || '').toString().toLowerCase().trim();
                    const sameStreamFamily = !targetStreamLower || rStreamLower === targetStreamLower ||
                        [/apple|icloud/, /netflix/, /disney/, /spotify/, /youtube/, /\bhbo\b|\bmax\b/, /prime|amazon/, /paramount/, /crunchy/, /canva/, /chatgpt|\bgpt\b/, /claude/, /microsoft|office/, /\bvix\b/]
                            .some(rx => rx.test(targetStreamLower) && rx.test(rStreamLower));
                    if (
                        (passwordChanged || emailChanged) &&
                        editClientForm.applyPasswordToAccount &&
                        origCorreoLower &&
                        (row.correo || row.Correo || '').toString().toLowerCase().trim() === origCorreoLower &&
                        sameStreamFamily
                    ) {
                        return {
                            ...row,
                            ...(passwordChanged ? { contraseña: fields['contraseña'] } : {}),
                            ...(emailChanged ? { correo: fields.correo } : {}),
                        };
                    }
                    return row;
                })
            );

            setRenewalSuccessToast(`✅ ${data.message || 'Datos actualizados correctamente.'}`);
            setTimeout(() => setRenewalSuccessToast(null), 5000);
            setEditClientModal(null);
        } catch (err: any) {
            alert(`Error de red al guardar cambios: ${err.message}`);
        } finally {
            setIsSavingClientEdit(false);
        }
    };

    // Modal de Renovación de Cuenta Matriz (Proveedor / Tarjeta Temporal)
    interface AccountRenewalForm {
        platform: string;
        account_email: string;
        provider: string;
        payment_method: string;
        gift_card_code?: string;
        amount_paid: string | number;
        renewal_date: string;
        expiration_date: string;
        duration_days: number;
        notes?: string;
        sync_to_cash_flow: boolean;
        sync_to_excel: boolean;
    }

    const [renewalModalOpen, setRenewalModalOpen] = useState(false);
    const [submittingRenewal, setSubmittingRenewal] = useState(false);
    const [renewalSuccessToast, setRenewalSuccessToast] = useState<string | null>(null);

    const [renewalForm, setRenewalForm] = useState<AccountRenewalForm>({
        platform: '',
        account_email: '',
        provider: 'Directo',
        payment_method: '',
        gift_card_code: '',
        amount_paid: '',
        renewal_date: new Date().toISOString().slice(0, 10),
        expiration_date: '',
        duration_days: 30,
        notes: '',
        sync_to_cash_flow: true,
        sync_to_excel: true
    });

    // Modal rápido de 2FA (TOTP) y Correos (Gmail) desde la tabla de Base de Datos
    const [quick2faModal, setQuick2faModal] = useState<{ email: string; platform: string; clientName: string } | null>(null);
    const [quick2faLoading, setQuick2faLoading] = useState<boolean>(false);
    const [quick2faTotp, setQuick2faTotp] = useState<QuickTotpAccount | null>(null);
    const [quick2faTotpSeconds, setQuick2faTotpSeconds] = useState<number>(30);
    const [quick2faEmails, setQuick2faEmails] = useState<QuickInboxEmail[]>([]);
    const [quick2faEmailsError, setQuick2faEmailsError] = useState<string>('');
    const [quick2faExpandedId, setQuick2faExpandedId] = useState<string | null>(null);
    const [quick2faCopiedKey, setQuick2faCopiedKey] = useState<string | null>(null);

    const fetchQuick2faData = useCallback(async (targetEmail: string) => {
        const normalizedTarget = targetEmail.trim().toLowerCase();
        if (!normalizedTarget) return;

        setQuick2faLoading(true);
        setQuick2faEmailsError('');
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;

        const [totpRes, emailsRes] = await Promise.allSettled([
            fetch(`${apiUrl}/api/admin/gpt-accounts`),
            fetch(`${apiUrl}/api/admin/gmail-inboxes/emails?email=${encodeURIComponent(targetEmail.trim())}`, { headers: getAdminAuthHeaders(false) })
        ]);

        if (totpRes.status === 'fulfilled' && totpRes.value.ok) {
            try {
                const totpData = await totpRes.value.json();
                const list: QuickTotpAccount[] = Array.isArray(totpData) ? totpData : [];
                const matched = list.find((acc) => (acc.email || '').trim().toLowerCase() === normalizedTarget) || null;
                setQuick2faTotp(matched);
                if (matched) {
                    setQuick2faTotpSeconds(typeof matched.timeRemaining === 'number' ? matched.timeRemaining : 30);
                }
            } catch {
                setQuick2faTotp(null);
            }
        } else {
            setQuick2faTotp(null);
        }

        if (emailsRes.status === 'fulfilled' && emailsRes.value.ok) {
            try {
                const emailsData = await emailsRes.value.json();
                setQuick2faEmails(Array.isArray(emailsData) ? emailsData.slice(0, 8) : []);
            } catch {
                setQuick2faEmails([]);
                setQuick2faEmailsError('No se pudo leer la respuesta de correos.');
            }
        } else {
            setQuick2faEmails([]);
            setQuick2faEmailsError('Esta cuenta no tiene buzón Gmail vinculado o el token no está activo.');
        }

        setQuick2faLoading(false);
    }, []);

    const openQuick2faModal = (email: string, platform: string, clientName: string) => {
        const cleanEmail = (email || '').trim();
        if (!cleanEmail) return;
        setQuick2faTotp(null);
        setQuick2faTotpSeconds(30);
        setQuick2faEmails([]);
        setQuick2faEmailsError('');
        setQuick2faExpandedId(null);
        setQuick2faCopiedKey(null);
        setQuick2faModal({
            email: cleanEmail,
            platform: platform || 'Cuenta',
            clientName: (clientName || '').trim()
        });
        fetchQuick2faData(cleanEmail);
    };

    useEffect(() => {
        if (!quick2faModal || !quick2faTotp) return;
        const targetEmail = quick2faModal.email.trim().toLowerCase();
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;

        const timer = setInterval(() => {
            setQuick2faTotpSeconds((prev) => {
                if (prev <= 1) {
                    fetch(`${apiUrl}/api/admin/gpt-accounts`)
                        .then((r) => (r.ok ? r.json() : []))
                        .then((list) => {
                            if (!Array.isArray(list)) return;
                            const matched = list.find((acc: QuickTotpAccount) => (acc.email || '').trim().toLowerCase() === targetEmail);
                            if (matched) {
                                setQuick2faTotp(matched);
                                setQuick2faTotpSeconds(typeof matched.timeRemaining === 'number' ? matched.timeRemaining : 30);
                            }
                        })
                        .catch(() => {});
                    return 30;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [quick2faModal, quick2faTotp]);

    const copyQuick2faText = (value: string, key: string) => {
        if (!value) return;
        navigator.clipboard.writeText(value);
        setQuick2faCopiedKey(key);
        setTimeout(() => {
            setQuick2faCopiedKey((current) => (current === key ? null : current));
        }, 1800);
    };

    const openAccountRenewalModal = (platform = '', email = '') => {
        const today = new Date().toISOString().slice(0, 10);
        const exp = new Date();
        exp.setDate(exp.getDate() + 30);
        const defaultExp = exp.toISOString().slice(0, 10);

        setRenewalForm({
            platform: platform ? normalizeServiceName(platform) : '',
            account_email: email || '',
            provider: 'Directo',
            payment_method: '',
            gift_card_code: '',
            amount_paid: '',
            renewal_date: today,
            expiration_date: defaultExp,
            duration_days: 30,
            notes: '',
            sync_to_cash_flow: true,
            sync_to_excel: true
        });
        setRenewalModalOpen(true);
    };

    const handleSetDuration = (days: number) => {
        const baseDate = new Date(renewalForm.renewal_date || new Date().toISOString().slice(0, 10));
        baseDate.setDate(baseDate.getDate() + days);
        setRenewalForm(prev => ({
            ...prev,
            duration_days: days,
            expiration_date: baseDate.toISOString().slice(0, 10)
        }));
    };

    const uniqueAccountOptions = useMemo(() => {
        const map = new Map<string, { email: string; platform: string; count: number }>();
        clients.forEach(c => {
            const email = (c.correo || c.Correo || c.account_email || '').toString().trim().toLowerCase();
            const platform = normalizeServiceName(c.Streaming || c.Plataforma || '');
            if (email && email !== '-' && email.includes('@')) {
                const key = `${platform}:::${email}`;
                if (!map.has(key)) {
                    map.set(key, { email, platform, count: 1 });
                } else {
                    map.get(key)!.count++;
                }
            }
        });
        return Array.from(map.values()).sort((a, b) => a.platform.localeCompare(b.platform) || a.email.localeCompare(b.email));
    }, [clients]);

    const matchingAccountRows = useMemo(() => {
        if (!renewalForm.account_email) return [];
        const normEmail = renewalForm.account_email.trim().toLowerCase();
        return clients.filter(c => (c.correo || '').toString().trim().toLowerCase() === normEmail);
    }, [clients, renewalForm.account_email]);

    const handleSaveAccountRenewal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!renewalForm.account_email || !renewalForm.platform) {
            alert('Por favor especifica la plataforma y el correo de la cuenta');
            return;
        }
        setSubmittingRenewal(true);
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        const currentAgent = localStorage.getItem('ticket_agent_name') || localStorage.getItem('ticket_agent_email') || 'Esteban';
        try {
            const res = await fetch(`${apiUrl}/api/admin/accounting/renewals/save`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    renewalData: {
                        ...renewalForm,
                        registered_by: currentAgent,
                        payment_method: renewalForm.payment_method.trim() || (renewalForm.provider.toLowerCase().includes('net') ? 'Transferencia Bancaria' : 'Directo / Tarjeta'),
                        amount_paid: parseFloat(renewalForm.amount_paid as any) || 0
                    }
                })
            });
            const result = await res.json();
            if (result.success) {
                setRenewalModalOpen(false);
                setRenewalSuccessToast(`✅ ¡Renovación de cuenta registrada con éxito! ${result.excel_updated_rows ? `(${result.excel_updated_rows} perfiles actualizados en Excel Online)` : ''}`);
                setTimeout(() => setRenewalSuccessToast(null), 7000);
                fetchClientsData();
            } else {
                alert('Error al registrar: ' + (result.message || result.error));
            }
        } catch (err) {
            alert('Error de red al registrar la renovación');
        } finally {
            setSubmittingRenewal(false);
        }
    };

    const [saveOverdueDebt, setSaveOverdueDebt] = useState(true);

    const toggleCutRowSelection = (rowNumber?: number) => {
        if (!rowNumber) return;
        setSelectedCutRowNumbers(prev =>
            prev.includes(rowNumber) ? prev.filter(n => n !== rowNumber) : [...prev, rowNumber]
        );
    };

    const executeBatchCutServices = async () => {
        const selectedRows = clients.filter(c => c._rowNumber && selectedCutRowNumbers.includes(c._rowNumber));
        if (selectedRows.length === 0) return;
        setIsCuttingService(true);
        const finalReason = cutReason === 'OTRO' ? (customCutReason || 'Corte manual') : cutReason;
        const hasAnyAi = selectedRows.some(r => /gpt|chatgpt|claude/i.test(r.Streaming || ''));
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/client/cut-services-batch`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    items: selectedRows.map(r => ({
                        rowNumber: r._rowNumber,
                        phone: (r.numero || r.Numero || r.whatsapp || '').toString().replace(/\D/g, ''),
                        streaming: r.Streaming || '',
                        email: r.correo || ''
                    })),
                    reason: finalReason,
                    resetDevices: hasAnyAi ? resetDevices : false,
                    leaveSlotVirgin: true,
                    saveOverdueDebt,
                    ...getCurrentActor()
                })
            });
            const data = await res.json();
            if (data.success) {
                const cutSet = new Set<number>(data.cutRowNumbers || []);
                setClients(prev => prev.map(c => {
                    if (c._rowNumber && cutSet.has(c._rowNumber)) {
                        return {
                            ...c,
                            Nombre: '',
                            Apellido: '',
                            apellido: '',
                            numero: '',
                            Numero: '',
                            whatsapp: '',
                            deben: '',
                            Columna4: '',
                            vencimiento: '',
                            observaciones: ''
                        };
                    }
                    return c;
                }));
                setSelectedCutRowNumbers([]);
                setBatchCutModalOpen(false);
                setRenewalSuccessToast(data.message || `✂️ ${cutSet.size} cuenta(s) cortadas correctamente.`);
                setTimeout(() => setRenewalSuccessToast(null), 5000);
            } else {
                alert(data.message || data.error || 'Error al aplicar corte masivo.');
            }
        } catch (err: any) {
            alert(`Error de red al cortar en lote: ${err.message}`);
        } finally {
            setIsCuttingService(false);
        }
    };

    const executeCutService = async () => {
        if (!cutModalClient) return;
        setIsCuttingService(true);
        const finalReason = cutReason === 'OTRO' ? (customCutReason || 'Corte manual') : cutReason;
        const isAiLimited = /gpt|chatgpt|claude/i.test(cutModalClient.streaming || '');
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/client/cut-service`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    rowNumber: cutModalClient.rowNumber || cutModalClient.clientRow?._rowNumber,
                    phone: cutModalClient.phone,
                    streaming: cutModalClient.streaming,
                    email: cutModalClient.accountEmail,
                    reason: finalReason,
                    resetDevices: isAiLimited ? resetDevices : false,
                    leaveSlotVirgin: true,
                    saveOverdueDebt,
                    ...getCurrentActor()
                })
            });
            const data = await res.json();
            if (data.success) {
                setClients(prev => prev.map(c => {
                    const cPhone = (c.numero || c.Numero || '').toString().replace(/\D/g, '');
                    const rowMatch = cutModalClient.rowNumber ? c._rowNumber === cutModalClient.rowNumber : false;
                    const phoneMatch = !cutModalClient.rowNumber && cPhone && cutModalClient.phone && cPhone === cutModalClient.phone && c.Streaming === cutModalClient.streaming;
                    if (rowMatch || phoneMatch) {
                        if (data.leaveSlotVirgin) {
                            return {
                                ...c,
                                Nombre: '',
                                nombre: '',
                                Apellido: '',
                                apellido: '',
                                numero: '',
                                Numero: '',
                                whatsapp: '',
                                deben: '',
                                vencimiento: '',
                                observaciones: ''
                            };
                        }
                        return { ...c, observaciones: data.observaciones || 'cortar' };
                    }
                    return c;
                }));
                alert(`✅ ${data.message}`);
                setCutModalClient(null);
            } else if (res.status === 409) {
                alert(`⚠️ ${data.message || 'La casilla ya fue liberada o reasignada a otro cliente. Se actualizará la tabla.'}`);
                setCutModalClient(null);
                try {
                    const refreshRes = await fetch(`${apiUrl}/api/admin/clients`);
                    if (refreshRes.ok) {
                        const refreshData = await refreshRes.json();
                        if (Array.isArray(refreshData)) {
                            setClients(refreshData);
                        } else if (Array.isArray(refreshData?.clients)) {
                            setClients(refreshData.clients);
                        }
                    }
                } catch (_) {}
            } else {
                alert(`❌ Error al cortar servicio: ${data.message || data.error}`);
            }
        } catch (e: any) {
            alert(`❌ Error de conexión: ${e.message}`);
        } finally {
            setIsCuttingService(false);
        }
    };

    const executeManualClientDeviceReset = async () => {
        if (!manualResetClient || !manualResetConfirmed || isManualResetting) return;
        setIsManualResetting(true);
        try {
            const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
            const res = await fetch(`${apiUrl}/api/admin/reset-devices`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({
                    phone: manualResetClient.phone,
                    email: manualResetClient.email,
                    scope: 'client'
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                alert(`❌ Error al reiniciar contador: ${data.message || data.error || 'Error desconocido'}`);
                return;
            }
            setRenewalSuccessToast(`✅ Contador de dispositivos/tokens reiniciado para ${manualResetClient.name} (+${manualResetClient.phone}).`);
            setTimeout(() => setRenewalSuccessToast(null), 5000);
            setManualResetClient(null);
            setManualResetConfirmed(false);
        } catch (e: any) {
            alert(`❌ Error de conexión: ${e.message}`);
        } finally {
            setIsManualResetting(false);
        }
    };

    const fetchClientsData = useCallback(() => {
        if (isDemoMode()) {
            setClients([
                { rowNumber: 1, Nombre: 'Carlos', Apellido: 'Mendoza (Demo)', numero: '573001234567', Streaming: 'Netflix Ultra HD', correo: 'demo.cliente1@sheerit.com', deben: '2026-08-25', status: 'Activo' },
                { rowNumber: 2, Nombre: 'Mariana', Apellido: 'Gómez (Demo)', numero: '573109876543', Streaming: 'Disney+ Premium', correo: 'disney.demo@sheerit.com', deben: '2026-08-28', status: 'Activo' },
                { rowNumber: 3, Nombre: 'Javier', Apellido: 'Ríos (Empresarial Demo)', numero: '573201122334', Streaming: 'Spotify Family', correo: 'music.demo@sheerit.com', deben: '2026-09-01', status: 'Activo' },
                { rowNumber: 4, Nombre: 'Diana', Apellido: 'Marcela (Demo)', numero: '573155544332', Streaming: 'Max (HBO)', correo: 'hbo.demo@sheerit.com', deben: '2026-08-22', status: 'Por Vencer' }
            ]);
            setLoading(false);
            return;
        }
        setLoading(true);
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        fetch(`${apiUrl}/api/admin/clients`)
            .then(res => res.json())
            .then(data => {
                setClients(Array.isArray(data) ? data : []);
                setLoading(false);
            })
            .catch(err => {
                console.error("Error fetching clients:", err);
                setLoading(false);
            });
    }, []);

    useEffect(() => {
        fetchClientsData();
    }, [fetchClientsData]);

    // Click outside handler
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
                setActivePopover(null);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Extract unique services dynamically for the Excel filter options
    const uniqueServices = Array.from(
        new Set(clients.map(c => normalizeServiceName(c.Streaming)).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b)) as string[];

    const isEmptySlotRow = (c: any) => {
        const rawName = `${c?.Nombre || ''} ${c?.apellido || c?.Apellido || ''}`.trim().toLowerCase();
        const cleanName = rawName.replace(/^(n\/a|libre|disponible|-|\.)+$/i, '').trim();
        const cleanPhone = String(c?.numero || c?.Numero || c?.whatsapp || '').replace(/\D/g, '');
        return !cleanName && cleanPhone.length < 7;
    };

    const filtered = clients.filter(c => {
        const emptySlot = isEmptySlotRow(c);
        const clientExpRaw = emptySlot ? '' : (c.deben || c.Columna4 || '');
        const daysLeft = emptySlot ? 999 : getDaysRemaining(clientExpRaw);

        // Expiration payment filter matches (nunca incluir cupos vacíos sin cliente en Vencidos ni Próximos)
        let statusMatches = true;
        if (filterPaymentStatus === 'hoy') {
            statusMatches = !emptySlot && daysLeft === 0;
        } else if (filterPaymentStatus === 'manana') {
            statusMatches = !emptySlot && daysLeft === 1;
        } else if (filterPaymentStatus === 'hoy_manana') {
            statusMatches = !emptySlot && (daysLeft === 0 || daysLeft === 1);
        } else if (filterPaymentStatus === 'proximos') {
            statusMatches = !emptySlot && daysLeft <= 7 && daysLeft >= 0;
        } else if (filterPaymentStatus === 'vencidos_hoy') {
            statusMatches = !emptySlot && daysLeft <= 0;
        } else if (filterPaymentStatus === 'vencidos') {
            statusMatches = !emptySlot && daysLeft < 0;
        } else if (filterPaymentStatus === 'rango') {
            const expIso = emptySlot ? '' : getIsoDateString(clientExpRaw);
            statusMatches = !emptySlot && Boolean(expIso)
                && (!filterDateFrom || expIso >= filterDateFrom)
                && (!filterDateTo || expIso <= filterDateTo);
        }

        // General search matches
        const phoneVal = (c.numero || c.Numero || '').toString();
        const cleanPhoneVal = phoneVal.replace(/\D/g, '');
        const cleanGeneral = generalSearch.replace(/\D/g, '');
        const fullName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim();
        const normStreaming = normalizeServiceName(c.Streaming).toLowerCase();

        const phoneMatchesSearch = phoneVal.toLowerCase().includes(generalSearch.toLowerCase()) ||
            (cleanGeneral.length >= 4 && cleanPhoneVal.includes(cleanGeneral));

        const generalMatches = !generalSearch ||
            fullName.toLowerCase().includes(generalSearch.toLowerCase()) ||
            phoneMatchesSearch ||
            normStreaming.includes(generalSearch.toLowerCase()) ||
            String(c.Streaming || '').toLowerCase().includes(generalSearch.toLowerCase()) ||
            String(c.correo || '').toLowerCase().includes(generalSearch.toLowerCase()) ||
            String(c.rowNumber || '').includes(generalSearch);

        // Helper to check text against DualColumnFilter
        const checkDualText = (value: any, filter: DualColumnFilter) => {
            const t1 = filter.term1.trim().toLowerCase();
            const t2 = filter.term2.trim().toLowerCase();
            if (!t1 && !t2) return true;
            const text = String(value || '').toLowerCase();

            const matchSingle = (term: string) => {
                if (!term) return false;
                const subs = term.split(',').map(s => s.trim()).filter(Boolean);
                if (subs.length > 1) return subs.some(s => text.includes(s));
                return text.includes(term);
            };

            if (t1 && !t2) return matchSingle(t1);
            if (!t1 && t2) return matchSingle(t2);

            const m1 = matchSingle(t1);
            const m2 = matchSingle(t2);
            return filter.operator === 'AND' ? (m1 && m2) : (m1 || m2);
        };

        // Helper to check phone against DualColumnFilter
        const checkDualPhone = (phone: any, filter: DualColumnFilter) => {
            const t1 = filter.term1.trim().toLowerCase();
            const t2 = filter.term2.trim().toLowerCase();
            if (!t1 && !t2) return true;
            const rawPhone = String(phone || '').toLowerCase();
            const cleanDigits = rawPhone.replace(/\D/g, '');

            const matchSingle = (term: string) => {
                if (!term) return false;
                const subs = term.split(',').map(s => s.trim()).filter(Boolean);
                if (subs.length > 1) {
                    return subs.some(s => {
                        const cleanS = s.replace(/\D/g, '');
                        return rawPhone.includes(s) || (cleanS.length >= 4 && cleanDigits.includes(cleanS));
                    });
                }
                const cleanT = term.replace(/\D/g, '');
                return rawPhone.includes(term) || (cleanT.length >= 4 && cleanDigits.includes(cleanT));
            };

            if (t1 && !t2) return matchSingle(t1);
            if (!t1 && t2) return matchSingle(t2);

            const m1 = matchSingle(t1);
            const m2 = matchSingle(t2);
            return filter.operator === 'AND' ? (m1 && m2) : (m1 || m2);
        };

        // Column level filters matches
        const nameMatches = checkDualText(fullName, filterName);
        const phoneMatches = checkDualPhone(phoneVal, filterPhone);

        // Service matches: exact match on normalized service name (supports multi-selection, e.g. APPLE TV and APPLE ONE)
        const normClientService = normalizeServiceName(c.Streaming);
        const serviceMatches = filterServices.length === 0 ||
            filterServices.some(s => normalizeServiceName(s) === normClientService);

        const emailMatches = checkDualText(c.correo, filterEmail);

        return statusMatches && generalMatches && nameMatches && phoneMatches && serviceMatches && emailMatches;
    });

    // Auto-select filtered clients on filter change
    useEffect(() => {
        const rowKeys = filtered
            .map((c, idx) => ((c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '') ? getBulkRowKey(c, idx) : ''))
            .filter(Boolean);
        const uniqueRowKeys = Array.from(new Set(rowKeys));
        setSelectedClientPhones(uniqueRowKeys);
    }, [generalSearch, filterName, filterPhone, filterServices, filterEmail, filterPaymentStatus, clients]);

    const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

    const sendSingle = async (phone: string, type: 'custom' | 'credentials' | 'payment', messageText?: string, platformFilter?: string, rowNumber?: number) => {
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        const body: any = { phone, type };
        if (type === 'custom') {
            body.message = messageText;
        }
        if (platformFilter) {
            body.platform = platformFilter;
        }
        if (rowNumber !== undefined && rowNumber !== null) {
            body.rowNumber = rowNumber;
        }
        const res = await fetch(`${apiUrl}/api/admin/actions/send-info`, {
            method: 'POST',
            headers: getAdminAuthHeaders(),
            body: JSON.stringify(body)
        });
        return res.json();
    };

    const getBulkRowKey = (c: any, idx?: number) => {
        if (c?._rowNumber) return `row_${c._rowNumber}`;
        const p = (c?.numero || c?.Numero || c?.whatsapp || '').toString().replace(/\D/g, '');
        return `fallback_${p}_${c?.Streaming || ''}_${c?.correo || ''}_${idx ?? ''}`;
    };

    const startBulkClients = async () => {
        const clientsToSend: any[] = [];
        filtered.forEach((c, idx) => {
            const phone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
            const rowKey = getBulkRowKey(c, idx);
            if (phone && selectedClientPhones.includes(rowKey)) {
                clientsToSend.push(c);
            }
        });

        if (clientsToSend.length === 0) {
            alert("Por favor, selecciona al menos un cliente para el envío.");
            return;
        }

        if (messageType === 'custom' && !customMessage.trim()) {
            alert("Por favor, ingresa el mensaje personalizado a enviar.");
            return;
        }

        const confirmSend = window.confirm(`¿Estás seguro de enviar esta difusión a ${clientsToSend.length} clientes seleccionados? Se enviará con un delay de seguridad de 2 segundos para evitar bans.`);
        if (!confirmSend) return;

        setIsSending(true);
        setSendingLogs([]);
        setSendProgress({ current: 0, total: clientsToSend.length, success: 0, fail: 0 });

        let successCount = 0;
        let failCount = 0;

        for (let i = 0; i < clientsToSend.length; i++) {
            const client = clientsToSend[i];
            const phone = (client.numero || client.Numero || '').toString().replace(/\D/g, '');
            const clientName = client.Nombre || 'Cliente';

            if (!phone) {
                failCount++;
                setSendProgress(prev => ({ ...prev, current: i + 1, fail: failCount }));
                setSendingLogs(prev => [...prev, `❌ Saltado: ${clientName} (Sin número válido)`]);
                continue;
            }

            try {
                let finalMessage = customMessage;
                if (messageType === 'custom') {
                    finalMessage = finalMessage
                        .replace(/{Nombre}/g, clientName)
                        .replace(/{Servicio}/g, formatServiceDetails(client))
                        .replace(/{Correo}/g, client.correo || client.Correo || client.account_email || client["customer mail"] || client.customerMail || '')
                        .replace(/{Contraseña}/g, client.contraseña || client.Contraseña || client.password || client.clave || '(Acceso por invitación/perfil propio)')
                        .replace(/{Pin}/g, client["pin perfil"] || client.pin || client.pin_perfil || '')
                        .replace(/{Vencimiento}/g, formatExcelDate(client.deben || client.vencimiento));
                }

                const rowPlatform = (client.Streaming || client.Plataforma || '').toString().trim() || undefined;
                const platformParam = rowPlatform || (filterServices.length === 1 ? filterServices[0] : (filterServices.length > 1 ? filterServices.join(', ') : undefined));
                const res = await sendSingle(phone, messageType, finalMessage, platformParam, client._rowNumber);

                if (res.success) {
                    successCount++;
                    setSendingLogs(prev => [...prev, `✅ Enviado a: ${clientName} (${phone})`]);
                } else {
                    failCount++;
                    setSendingLogs(prev => [...prev, `❌ Error enviando a: ${clientName} (${phone}) - ${res.message}`]);
                }
            } catch (err: any) {
                failCount++;
                setSendingLogs(prev => [...prev, `❌ Falla de red enviando a: ${clientName} (${phone}) - ${err.message}`]);
            }

            setSendProgress(prev => ({ ...prev, current: i + 1, success: successCount, fail: failCount }));

            if (i < clientsToSend.length - 1) {
                await sleep(2000);
            }
        }

        setIsSending(false);
    };

    const handleToggleSelectClient = (rowKey: string) => {
        if (!rowKey) return;
        if (selectedClientPhones.includes(rowKey)) {
            setSelectedClientPhones(selectedClientPhones.filter(k => k !== rowKey));
        } else {
            setSelectedClientPhones([...selectedClientPhones, rowKey]);
        }
    };

    const handleToggleSelectAllClients = () => {
        const allFilteredKeys = filtered
            .map((c, idx) => ((c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '') ? getBulkRowKey(c, idx) : ''))
            .filter(Boolean);
        const uniqueFilteredKeys = Array.from(new Set(allFilteredKeys));

        if (selectedClientPhones.length === uniqueFilteredKeys.length && uniqueFilteredKeys.length > 0) {
            setSelectedClientPhones([]);
        } else {
            setSelectedClientPhones(uniqueFilteredKeys);
        }
    };

    const toggleExpandHistory = async (phone: string, idx: number, c: any, force = false) => {
        if (expandedClient === idx && !force) {
            setExpandedClient(null);
            setClientHistory(null);
            setEditingProfile(null);
            return;
        }
        setExpandedClient(idx);
        setHistoryLoading(true);
        if (!force) {
            setClientHistory(null);
            setEditingProfile(null);
        }

        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        try {
            const res = await fetch(`${apiUrl}/api/admin/client-history?phone=${phone}${force ? '&force=true' : ''}`);
            const data = await res.json();
            setClientHistory(data);

            const excelFullName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim();
            const excelCustomerMail = c["customer mail"] || c.customer_mail || "";

            setEditingProfile({
                phone: data.phone || phone,
                fullname: data.fullname || excelFullName,
                email: data.email || excelCustomerMail,
                notes: data.notes || ''
            });
        } catch (e) {
            console.error("Error fetching history:", e);
        } finally {
            setHistoryLoading(false);
        }
    };

    const handleSaveProfileNotes = async () => {
        if (!editingProfile) return;
        setSavingNotes(true);
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        try {
            const res = await fetch(`${apiUrl}/api/admin/client-history/save-notes`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify(editingProfile)
            });
            const data = await res.json();
            if (data.success) {
                setClients(prev => prev.map(c => {
                    const cleanC = c.whatsapp ? c.whatsapp.toString().replace(/\D/g, '') : '';
                    const cleanP = editingProfile.phone.replace(/\D/g, '');
                    if (cleanC.endsWith(cleanP.slice(-10))) {
                        return { ...c, Nombre: editingProfile.fullname.split(' ')[0] || '', Apellido: editingProfile.fullname.split(' ').slice(1).join(' ') || '', email: editingProfile.email, Notas: editingProfile.notes };
                    }
                    return c;
                }));
                setClientHistory(prev => prev ? { ...prev, fullname: editingProfile.fullname, email: editingProfile.email, notes: editingProfile.notes } : null);
                alert('Información y notas del cliente guardadas con éxito.');
            } else {
                alert(data.message || 'Error al guardar.');
            }
        } catch (e) {
            console.error(e);
            alert('Error de conexión al guardar.');
        } finally {
            setSavingNotes(false);
        }
    };

    const handleSendAction = async (phone: string, type: 'credentials' | 'payment') => {
        const cleanPhone = phone ? phone.toString().replace(/\D/g, '') : '';
        const key = `${cleanPhone}_${type}`;
        if (!cleanPhone) {
            setActionStates(prev => ({ ...prev, [key]: 'error' }));
            setActionErrorMessage(prev => ({ ...prev, [key]: 'Número inválido' }));
            setTimeout(() => {
                setActionStates(prev => ({ ...prev, [key]: 'idle' }));
            }, 3000);
            return;
        }

        setActionStates(prev => ({ ...prev, [key]: 'loading' }));
        const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
        try {
            const res = await fetch(`${apiUrl}/api/admin/actions/send-info`, {
                method: 'POST',
                headers: getAdminAuthHeaders(),
                body: JSON.stringify({ phone: cleanPhone, type })
            });
            const result = await res.json();
            if (result.success) {
                setActionStates(prev => ({ ...prev, [key]: 'success' }));
                setTimeout(() => {
                    setActionStates(prev => ({ ...prev, [key]: 'idle' }));
                }, 3000);
            } else {
                setActionStates(prev => ({ ...prev, [key]: 'error' }));
                setActionErrorMessage(prev => ({ ...prev, [key]: result.message || result.error || 'Error' }));
                setTimeout(() => {
                    setActionStates(prev => ({ ...prev, [key]: 'idle' }));
                }, 3500);
            }
        } catch (err: any) {
            setActionStates(prev => ({ ...prev, [key]: 'error' }));
            setActionErrorMessage(prev => ({ ...prev, [key]: err.message || err }));
            setTimeout(() => {
                setActionStates(prev => ({ ...prev, [key]: 'idle' }));
            }, 3500);
        }
    };

    return (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border dark:border-gray-700 p-6 animate-fadeIn">
            {/* Custom styles for mobile responsiveness matching PHP project */}
            <style dangerouslySetInnerHTML={{
                __html: `
                @media only screen and (max-width: 768px) {
                    .responsive-table table, 
                    .responsive-table thead, 
                    .responsive-table tbody, 
                    .responsive-table th, 
                    .responsive-table td, 
                    .responsive-table tr {
                        display: block !important;
                    }

                    .responsive-table thead tr {
                        display: none !important;
                    }

                    .responsive-table tr {
                        margin-bottom: 16px;
                        border: 1px solid #e5e7eb;
                        border-radius: 16px;
                        padding: 12px;
                        background: #ffffff;
                    }

                    .dark .responsive-table tr {
                        border-color: #374151;
                        background: #1f2937;
                    }

                    .responsive-table td {
                        padding: 8px 10px !important;
                        padding-left: 45% !important;
                        position: relative;
                        text-align: left !important;
                        border-bottom: 1px solid #f3f4f6;
                    }

                    .dark .responsive-table td {
                        border-bottom-color: #374151;
                    }

                    .responsive-table td::before {
                        content: attr(data-label);
                        position: absolute;
                        left: 12px;
                        top: 8px;
                        width: 40%;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                        font-weight: bold;
                        color: #9ca3af;
                    }

                    .responsive-table td:last-child {
                        border-bottom: none;
                    }
                }
            `}} />

            {/* Notification Toast for Account Renewal */}
            {renewalSuccessToast && (
                <div className="mb-4 p-3.5 bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-emerald-500/10 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 rounded-2xl flex items-center justify-between gap-3 shadow-lg animate-fadeIn">
                    <div className="flex items-center gap-2.5 text-xs font-bold">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                        <span>{renewalSuccessToast}</span>
                    </div>
                    <button
                        onClick={() => setRenewalSuccessToast(null)}
                        className="p-1 hover:bg-emerald-500/20 rounded-lg text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h2 className="text-xl font-bold flex items-center dark:text-white">
                        <Users className="mr-2 text-brand-primary" /> Base de Datos (Clientes)
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">Filtra clientes de forma general, por vencimiento o usando las columnas tipo Excel.</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    {/* General search */}
                    <div className="relative flex-grow md:flex-grow-0 md:w-64">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Buscar cliente..."
                            className="pl-9 pr-4 py-2 w-full border rounded-xl dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                            value={generalSearch}
                            onChange={(e) => setGeneralSearch(e.target.value)}
                        />
                    </div>

                    {/* Expiration Filter */}
                    <select
                        value={filterPaymentStatus}
                        onChange={(e) => setFilterPaymentStatus(e.target.value)}
                        className="px-3 py-2 border rounded-xl dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer font-medium"
                    >
                        <option value="todos">Todos los Vencimientos</option>
                        <option value="hoy">📅 Vencen Hoy</option>
                        <option value="manana">⏰ Vencen Mañana (1 día)</option>
                        <option value="hoy_manana">🔥 Vencen Hoy y Mañana</option>
                        <option value="proximos">⚠️ Próximos a Vencer (7 días o menos)</option>
                        <option value="vencidos_hoy">🚨 Vencidos + Hoy</option>
                        <option value="vencidos">🔴 Solo Vencidos (ayer o antes)</option>
                        <option value="rango">📆 Rango Personalizado (Fechas)</option>
                    </select>

                    {filterPaymentStatus === 'rango' && (
                        <div className="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-xl dark:bg-gray-700/80 dark:border-gray-600 text-xs">
                            <span className="text-gray-500 dark:text-gray-300 font-medium">Desde:</span>
                            <input
                                type="date"
                                value={filterDateFrom}
                                onChange={(e) => setFilterDateFrom(e.target.value)}
                                className="bg-transparent dark:text-white text-xs focus:outline-none cursor-pointer"
                            />
                            <span className="text-gray-400">–</span>
                            <span className="text-gray-500 dark:text-gray-300 font-medium">Hasta:</span>
                            <input
                                type="date"
                                value={filterDateTo}
                                onChange={(e) => setFilterDateTo(e.target.value)}
                                className="bg-transparent dark:text-white text-xs focus:outline-none cursor-pointer"
                            />
                            {(filterDateFrom || filterDateTo) && (
                                <button
                                    type="button"
                                    onClick={() => { setFilterDateFrom(''); setFilterDateTo(''); }}
                                    title="Limpiar rango de fechas"
                                    className="ml-1 text-red-400 hover:text-red-300 font-bold cursor-pointer px-1"
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                    )}

                    {/* Searchable Multi-Select Streaming/Service Combobox */}
                    <div className="relative min-w-[220px] max-w-[320px]" ref={serviceDropdownRef}>
                        <div className="relative flex items-center">
                            <input
                                type="text"
                                value={isServiceDropdownOpen ? serviceSearchQuery : (filterServices.length > 0 ? (filterServices.length <= 2 ? filterServices.join(', ') : `${filterServices.length} servicios (${filterServices.slice(0, 2).join(', ')}...)`) : '')}
                                placeholder={filterServices.length > 0 ? (filterServices.length <= 2 ? filterServices.join(', ') : `${filterServices.length} servicios seleccionados`) : "Todos los Servicios"}
                                title={filterServices.length > 0 ? `Filtrando: ${filterServices.join(', ')}` : "Todos los Servicios"}
                                onFocus={() => {
                                    setIsServiceDropdownOpen(true);
                                    setServiceSearchQuery('');
                                }}
                                onChange={(e) => {
                                    setServiceSearchQuery(e.target.value);
                                    if (!isServiceDropdownOpen) setIsServiceDropdownOpen(true);
                                }}
                                className={`w-full px-3 py-2 pr-8 border rounded-xl dark:bg-gray-700 dark:border-gray-600 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary font-medium cursor-pointer transition-all ${filterServices.length > 0 ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10 text-brand-primary font-bold' : ''
                                    }`}
                            />
                            {filterServices.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setFilterServices([]);
                                        setServiceSearchQuery('');
                                    }}
                                    className="absolute right-2.5 text-gray-400 hover:text-red-500 p-0.5 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                                    title="Quitar filtros de servicio"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            ) : (
                                <ChevronDown
                                    onClick={() => setIsServiceDropdownOpen(!isServiceDropdownOpen)}
                                    className="w-4 h-4 absolute right-2.5 text-gray-400 cursor-pointer hover:text-gray-600 dark:hover:text-gray-200"
                                />
                            )}
                        </div>

                        {isServiceDropdownOpen && (
                            <div className="absolute z-50 mt-1 w-full min-w-[260px] max-h-72 overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-2xl py-1 text-sm animate-fadeIn">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setFilterServices([]);
                                        setServiceSearchQuery('');
                                    }}
                                    className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-brand-primary/10 hover:text-brand-primary transition-colors cursor-pointer ${filterServices.length === 0 ? 'font-bold text-brand-primary bg-brand-primary/10' : 'text-gray-700 dark:text-gray-200'
                                        }`}
                                >
                                    <span>🌐 Todos los Servicios</span>
                                    {filterServices.length === 0 && <Check className="w-4 h-4 text-brand-primary" />}
                                </button>

                                {filterServices.length > 0 && (
                                    <div className="flex items-center justify-between px-3 py-1 bg-brand-primary/10 text-xs font-semibold text-brand-primary border-y border-brand-primary/20">
                                        <span>{filterServices.length} {filterServices.length === 1 ? 'servicio seleccionado' : 'servicios seleccionados'}</span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setFilterServices([]);
                                            }}
                                            className="text-red-500 hover:underline cursor-pointer"
                                        >
                                            Limpiar
                                        </button>
                                    </div>
                                )}

                                <div className="border-t border-gray-100 dark:border-gray-700 my-1" />
                                {(() => {
                                    const filteredSrvs = uniqueServices.filter(s =>
                                        s.toLowerCase().includes(serviceSearchQuery.toLowerCase().trim())
                                    );
                                    if (filteredSrvs.length === 0) {
                                        return (
                                            <div className="px-3 py-3 text-xs text-gray-400 text-center">
                                                No se encontró "{serviceSearchQuery}"
                                            </div>
                                        );
                                    }
                                    return filteredSrvs.map(srv => {
                                        const isSelected = filterServices.includes(srv);
                                        return (
                                            <button
                                                key={srv}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setFilterServices(prev =>
                                                        prev.includes(srv) ? prev.filter(s => s !== srv) : [...prev, srv]
                                                    );
                                                }}
                                                className={`w-full text-left px-3 py-1.5 flex items-center justify-between hover:bg-brand-primary/10 hover:text-brand-primary transition-colors cursor-pointer ${isSelected ? 'font-bold text-brand-primary bg-brand-primary/10' : 'text-gray-700 dark:text-gray-200'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-2 truncate">
                                                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors flex-shrink-0 ${isSelected
                                                            ? 'bg-brand-primary border-brand-primary text-white'
                                                            : 'border-gray-400 dark:border-gray-500'
                                                        }`}>
                                                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                                    </div>
                                                    <span className="truncate">{srv}</span>
                                                </div>
                                                {isSelected && <span className="text-xs bg-brand-primary/20 text-brand-primary font-bold px-1.5 py-0.5 rounded">Activo</span>}
                                            </button>
                                        );
                                    });
                                })()}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={() => {
                            setSaleModalClient(null);
                            setSaleModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white shadow-md hover:shadow-lg transition-all cursor-pointer"
                        title="Registrar venta o renovar cupo para un cliente particular"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Nueva Venta</span>
                    </button>

                    <button
                        onClick={() => openAccountRenewalModal()}
                        className="px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md hover:shadow-lg transition-all cursor-pointer"
                        title="Registrar pago de renovación de cuenta matriz a proveedor (tarjeta temporal, monto y vencimiento)"
                    >
                        <CreditCard className="w-4 h-4" />
                        <span>Renovar Cuenta Matriz</span>
                    </button>

                    <button
                        onClick={openQuickMasterModal}
                        className="px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-md hover:shadow-lg transition-all cursor-pointer"
                        title="Crear rápidamente una cuenta matriz nueva en Excel y Base de Datos con cupos automáticos"
                    >
                        <Database className="w-4 h-4" />
                        <span>+ Cuenta Matriz</span>
                    </button>

                    <button
                        onClick={() => {
                            setShowAuditModal(true);
                            fetchAuditLogs('');
                        }}
                        className="px-3.5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all cursor-pointer"
                        title="Ver historial de auditoría: quién editó, cortó o modificó cada registro y a qué hora"
                    >
                        <Clock className="w-4 h-4" />
                        <span>Historial Cambios</span>
                    </button>

                    <button
                        onClick={() => setShowBulkSender(!showBulkSender)}
                        className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${showBulkSender
                                ? 'bg-brand-primary text-white shadow-md'
                                : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-750 dark:text-gray-200'
                            }`}
                    >
                        <Send className="w-4 h-4" />
                        <span>Difusión Masiva</span>
                        {selectedClientPhones.length > 0 && (
                            <span className="bg-red-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center animate-pulse">
                                {selectedClientPhones.length}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {/* BULK SENDER SECTION */}
            {showBulkSender && (
                <div className="bg-gray-50 dark:bg-gray-900/50 p-5 rounded-2xl border dark:border-gray-700 mb-6 space-y-4 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h3 className="font-bold text-sm text-gray-800 dark:text-white flex items-center gap-1.5">
                                📢 Herramienta de Envío Masivo a Clientes Filtrados
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Enviarás un mensaje de WhatsApp a los clientes seleccionados en la tabla de abajo.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleToggleSelectAllClients}
                                className="px-3 py-1.5 bg-white dark:bg-gray-800 border dark:border-gray-700 text-xs font-bold rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50"
                            >
                                {selectedClientPhones.length === filtered.length ? 'Deseleccionar Todos' : 'Seleccionar Todos'}
                            </button>
                            <span className="text-xs font-semibold px-3 py-1.5 bg-brand-primary/10 text-brand-primary rounded-lg">
                                {selectedClientPhones.length} de {filtered.length} seleccionados
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">
                                Tipo de Mensaje
                            </label>
                            <select
                                value={messageType}
                                onChange={(e) => setMessageType(e.target.value as any)}
                                className="w-full px-3 py-2 border rounded-xl dark:bg-gray-800 dark:border-gray-700 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer"
                                disabled={isSending}
                            >
                                <option value="custom">💬 Mensaje Personalizado</option>
                                <option value="credentials">🔑 Enviar Datos de Cuenta (Credenciales)</option>
                                <option value="payment">💰 Recordatorio de Cobro (Método de Pago)</option>
                            </select>
                        </div>

                        {messageType === 'custom' && (
                            <div className="md:col-span-2 space-y-3">
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">
                                    Constructor de Mensaje
                                </label>

                                {/* Variable chip buttons */}
                                <div className="flex flex-wrap gap-2 p-3 bg-white dark:bg-gray-800 border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-xl">
                                    <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wide self-center mr-1">Insertar:</span>
                                    {[
                                        { label: '👤 Nombre', value: '{Nombre}', color: 'from-violet-500 to-purple-600' },
                                        { label: '📺 Servicio Completo', value: '{Servicio}', color: 'from-blue-500 to-cyan-600' },
                                        { label: '📧 Correo', value: '{Correo}', color: 'from-emerald-500 to-teal-600' },
                                        { label: '🔑 Contraseña', value: '{Contraseña}', color: 'from-pink-500 to-rose-600' },
                                        { label: '📅 Vencimiento', value: '{Vencimiento}', color: 'from-orange-500 to-amber-600' },
                                    ].map(chip => (
                                        <button
                                            key={chip.value}
                                            type="button"
                                            disabled={isSending}
                                            onClick={() => insertVariable(chip.value)}
                                            draggable
                                            onDragStart={(e) => e.dataTransfer.setData('text/plain', chip.value)}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-gradient-to-r ${chip.color} shadow-sm hover:scale-105 hover:shadow-md active:scale-95 transition-all duration-150 cursor-pointer select-none disabled:opacity-40`}
                                        >
                                            {chip.label}
                                        </button>
                                    ))}
                                    <span className="text-[10px] text-gray-400 ml-auto self-center">click o arrastra al mensaje</span>
                                </div>

                                {/* Message textarea with drop zone */}
                                <div className="relative">
                                    <textarea
                                        ref={messageTextareaRef}
                                        value={customMessage}
                                        onChange={(e) => setCustomMessage(e.target.value)}
                                        onDragOver={(e) => e.preventDefault()}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            const variable = e.dataTransfer.getData('text/plain');
                                            if (variable) insertVariable(variable);
                                        }}
                                        placeholder="Escribe tu mensaje aquí o arrastra las variables de arriba...&#10;&#10;Ej: Hola {Nombre}, tu servicio de {Servicio} vence el {Vencimiento}. ¡Renueva ya! 🚀"
                                        rows={4}
                                        className="w-full px-4 py-3 border-2 rounded-xl dark:bg-gray-800 dark:border-gray-600 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary resize-none transition-all font-mono"
                                        disabled={isSending}
                                    />
                                </div>

                                {/* Live preview */}
                                {customMessage.trim() && (
                                    <div className="animate-fadeIn">
                                        <p className="text-[10px] font-bold uppercase text-gray-400 mb-1.5">Vista previa del mensaje:</p>
                                        <div className="bg-[#DCF8C6] dark:bg-green-900/30 rounded-2xl rounded-tl-none px-4 py-3 text-sm text-gray-800 dark:text-green-100 max-w-sm shadow-sm font-sans whitespace-pre-wrap leading-relaxed">
                                            {customMessage
                                                .split(/({Nombre}|{Servicio}|{Vencimiento})/g)
                                                .map((part, idx) => {
                                                    const chipStyles: Record<string, string> = {
                                                        '{Nombre}': 'bg-violet-500 text-white',
                                                        '{Servicio}': 'bg-blue-500 text-white',
                                                        '{Vencimiento}': 'bg-orange-500 text-white',
                                                    };
                                                    return chipStyles[part]
                                                        ? <span key={idx} className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold mx-0.5 ${chipStyles[part]}`}>{part}</span>
                                                        : <span key={idx}>{part}</span>;
                                                })
                                            }
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* SENDING ACTION */}
                    <div className="flex justify-between items-center pt-2 border-t dark:border-gray-800">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>Intervalo de seguridad de 2 segundos automático entre envíos.</span>
                        </div>

                        <button
                            onClick={startBulkClients}
                            disabled={isSending || selectedClientPhones.length === 0}
                            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all disabled:opacity-50"
                        >
                            {isSending ? (
                                <>
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                    <span>Enviando... ({sendProgress.current}/{sendProgress.total})</span>
                                </>
                            ) : (
                                <>
                                    <Play className="w-4 h-4 fill-white" />
                                    <span>Iniciar Envío Masivo</span>
                                </>
                            )}
                        </button>
                    </div>

                    {/* PROGRESS & LOGS */}
                    {isSending && (
                        <div className="space-y-2 border-t dark:border-gray-800 pt-3">
                            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
                                <span>Progreso de transmisión</span>
                                <span>{sendProgress.current} / {sendProgress.total} (Éxitos: {sendProgress.success} | Fallidos: {sendProgress.fail})</span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                                <div
                                    className="bg-brand-primary h-full transition-all duration-300"
                                    style={{ width: `${(sendProgress.current / sendProgress.total) * 100}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {sendingLogs.length > 0 && (
                        <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-xl max-h-40 overflow-y-auto font-mono text-[10px] text-gray-600 dark:text-gray-400 space-y-1">
                            {sendingLogs.map((log, lIdx) => (
                                <div key={lIdx}>{log}</div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {loading ? (
                <p className="text-center py-10 dark:text-gray-400">Cargando base de datos de clientes...</p>
            ) : (
                <div className="overflow-x-auto responsive-table" ref={popoverRef}>
                    {!showBulkSender && selectedCutRowNumbers.length > 0 && (
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-bold text-rose-800 dark:text-rose-200">
                                <Scissors className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                                <span>{selectedCutRowNumbers.length} cuenta(s) seleccionada(s) para corte rápido</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCutRowNumbers([])}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-white/70 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                                >
                                    Limpiar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCutReason('Mora > 3 días / No renovó');
                                        setCustomCutReason('');
                                        setBatchCutModalOpen(true);
                                    }}
                                    className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                                >
                                    <Scissors className="w-3.5 h-3.5" />
                                    Cortar {selectedCutRowNumbers.length} a la vez
                                </button>
                            </div>
                        </div>
                    )}
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/25">
                                {showBulkSender ? (
                                    <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 text-center w-12">
                                        <input
                                            type="checkbox"
                                            checked={selectedClientPhones.length === filtered.length && filtered.length > 0}
                                            onChange={handleToggleSelectAllClients}
                                            className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary cursor-pointer w-4 h-4"
                                        />
                                    </th>
                                ) : (
                                    <th className="py-3 px-3 text-sm font-semibold text-gray-600 dark:text-gray-300 text-center w-10" title="Seleccionar cuentas para cortar varias a la vez">
                                        <input
                                            type="checkbox"
                                            checked={
                                                filtered.length > 0 &&
                                                filtered.filter(r => r._rowNumber && (r.Nombre || r.numero)).length > 0 &&
                                                filtered.filter(r => r._rowNumber && (r.Nombre || r.numero)).every(r => selectedCutRowNumbers.includes(r._rowNumber))
                                            }
                                            onChange={(e) => {
                                                const selectable = filtered
                                                    .filter(r => r._rowNumber && (r.Nombre || r.numero))
                                                    .map(r => r._rowNumber as number);
                                                if (e.target.checked) {
                                                    setSelectedCutRowNumbers(prev => Array.from(new Set([...prev, ...selectable])));
                                                } else {
                                                    const selSet = new Set(selectable);
                                                    setSelectedCutRowNumbers(prev => prev.filter(n => !selSet.has(n)));
                                                }
                                            }}
                                            className="rounded border-gray-300 text-rose-600 focus:ring-rose-500 cursor-pointer w-4 h-4"
                                        />
                                    </th>
                                )}
                                {/* NOMBRE COLUMN HEADER */}
                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 relative">
                                    <div className="flex items-center justify-between gap-1.5">
                                        <span>Nombre</span>
                                        <div className="flex items-center gap-1">
                                            {isFilterActive(filterName) && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" title="Filtro activo" />
                                            )}
                                            <Filter
                                                className={`w-3.5 h-3.5 cursor-pointer transition-colors column-filter-btn ${isFilterActive(filterName) ? 'text-brand-primary fill-brand-primary/20' : 'text-gray-450 hover:text-brand-primary'}`}
                                                onClick={() => openFilterPopover('nombre')}
                                                title="Filtrar por nombre"
                                            />
                                        </div>
                                    </div>
                                    {activePopover === 'nombre' && renderColumnFilterPopover('nombre', 'Nombre', false, 'Buscar por nombre ej: Juan...', 'Segundo nombre o apellido...')}
                                </th>

                                {/* NUMERO COLUMN HEADER */}
                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 relative">
                                    <div className="flex items-center justify-between gap-1.5">
                                        <span>Número</span>
                                        <div className="flex items-center gap-1">
                                            {isFilterActive(filterPhone) && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" title="Filtro activo" />
                                            )}
                                            <Filter
                                                className={`w-3.5 h-3.5 cursor-pointer transition-colors column-filter-btn ${isFilterActive(filterPhone) ? 'text-brand-primary fill-brand-primary/20' : 'text-gray-450 hover:text-brand-primary'}`}
                                                onClick={() => openFilterPopover('numero')}
                                                title="Filtrar por teléfono"
                                            />
                                        </div>
                                    </div>
                                    {activePopover === 'numero' && renderColumnFilterPopover('numero', 'Número', false, 'Buscar por número ej: 300...', 'Segundo número alternativo...')}
                                </th>

                                {/* CONTRASEÑA COLUMN HEADER */}
                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300">
                                    Contraseña
                                </th>

                                {/* CORREO COLUMN HEADER */}
                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 relative">
                                    <div className="flex items-center justify-between gap-1.5">
                                        <span>Cuenta / Correo</span>
                                        <div className="flex items-center gap-1">
                                            {isFilterActive(filterEmail) && (
                                                <span className="w-1.5 h-1.5 rounded-full bg-brand-primary animate-pulse" title="Filtro activo" />
                                            )}
                                            <Filter
                                                className={`w-3.5 h-3.5 cursor-pointer transition-colors column-filter-btn ${isFilterActive(filterEmail) ? 'text-brand-primary fill-brand-primary/20' : 'text-gray-450 hover:text-brand-primary'}`}
                                                onClick={() => openFilterPopover('correo')}
                                                title="Filtrar por correo"
                                            />
                                        </div>
                                    </div>
                                    {activePopover === 'correo' && renderColumnFilterPopover('correo', 'Cuenta / Correo', true, 'Buscar correo ej: sheers...', 'Segundo correo o dominio...')}
                                </th>

                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300">Vencimiento</th>
                                <th className="py-3 px-4 text-sm font-semibold text-gray-600 dark:text-gray-300 text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(() => {
                                // Ordenar idéntico a Excel: Nivel 1: streaming (A a Z) -> Nivel 2: correo (A a Z) -> Nivel 3: orden de fila / perfiles
                                const sortedFiltered = [...filtered].sort((a, b) => {
                                    const streamA = (a.Streaming || a.Plataforma || '').toString().trim().toUpperCase();
                                    const streamB = (b.Streaming || b.Plataforma || '').toString().trim().toUpperCase();
                                    if (streamA !== streamB) {
                                        if (!streamA && streamB) return 1;
                                        if (streamA && !streamB) return -1;
                                        return streamA.localeCompare(streamB);
                                    }

                                    const emailA = (a.correo || a.Correo || a.account_email || '').toString().trim().toLowerCase();
                                    const emailB = (b.correo || b.Correo || b.account_email || '').toString().trim().toLowerCase();
                                    if (emailA !== emailB) {
                                        if (!emailA && emailB) return 1;
                                        if (emailA && !emailB) return -1;
                                        return emailA.localeCompare(emailB);
                                    }

                                    // Tercer nivel: respetar el orden de perfiles / filas tal como están en Excel
                                    const rowA = a._rowNumber || a.rowNumber || 0;
                                    const rowB = b._rowNumber || b.rowNumber || 0;
                                    return rowA - rowB;
                                });

                                // Pre-calcular grupos de cuentas por servicio + correo para paletas visuales de color
                                let groupCounter = 0;
                                const accountGroupMap = new Map<string, number>();
                                sortedFiltered.forEach(c => {
                                    const stream = (c.Streaming || c.Plataforma || '').toString().trim().toUpperCase();
                                    const email = (c.correo || c.Correo || c.account_email || '').toString().trim().toLowerCase();
                                    const groupKey = `${stream}:::${email}`;
                                    if (email && !accountGroupMap.has(groupKey)) {
                                        accountGroupMap.set(groupKey, groupCounter % ACCOUNT_COLOR_PALETTES.length);
                                        groupCounter++;
                                    }
                                });

                                return sortedFiltered.slice(0, visibleRowsCount).map((c, i) => {
                                    const phone = c.numero || c.Numero;
                                    const emptySlot = isEmptySlotRow(c);
                                    const clientExpRaw = emptySlot ? '' : (c.deben || c.Columna4 || '');
                                    const daysLeft = emptySlot ? 999 : getDaysRemaining(clientExpRaw);
                                    const stream = (c.Streaming || c.Plataforma || '').toString().trim().toUpperCase();
                                    const email = (c.correo || c.Correo || c.account_email || '').toString().trim().toLowerCase();
                                    const groupKey = `${stream}:::${email}`;
                                    const paletteIndex = email ? accountGroupMap.get(groupKey) : undefined;
                                    const palette = paletteIndex !== undefined ? ACCOUNT_COLOR_PALETTES[paletteIndex] : null;

                                    const prevClient = i > 0 ? sortedFiltered[i - 1] : null;
                                    const prevStream = prevClient ? (prevClient.Streaming || prevClient.Plataforma || '').toString().trim().toUpperCase() : '';
                                    const prevEmail = prevClient ? (prevClient.correo || prevClient.Correo || prevClient.account_email || '').toString().trim().toLowerCase() : '';
                                    const prevGroupKey = `${prevStream}:::${prevEmail}`;

                                    const isNewPlatform = i > 0 && stream !== prevStream;
                                    const isNewAccountBlock = i > 0 && groupKey !== prevGroupKey;

                                    const rowBgClass = palette
                                        ? `${palette.bg} ${palette.borderLeft}`
                                        : 'bg-white dark:bg-gray-800 border-l-4 border-l-transparent';

                                    const blockDividerClass = isNewPlatform
                                        ? 'border-t-4 border-t-brand-primary/50 dark:border-t-brand-primary/60'
                                        : isNewAccountBlock
                                            ? 'border-t-2 border-t-gray-300 dark:border-t-gray-600'
                                            : '';

                                    // Color badges setup based on expiration days or cut status
                                    let badgeColor = "text-gray-500 dark:text-gray-400";
                                    let badgeBg = "bg-gray-100 dark:bg-gray-700/50";
                                    let statusText = "";

                                    const rawObs = String(c.observaciones || c.Observaciones || '').trim();
                                    const obs = rawObs.toLowerCase();
                                    const isAlreadyCut = obs.includes('cortado');
                                    const isVoluntaryNonRenewal = !isAlreadyCut && (obs.includes('no renueva') || obs.includes('cortar (bot'));
                                    const isPendingCut = !isAlreadyCut && (obs.includes('cortar') || obs.includes('corte'));

                                    if (isVoluntaryNonRenewal) {
                                        const botDateMatch = rawObs.match(/(\d{1,2}\/\d{1,2}\/\d{2,4})/);
                                        badgeColor = "text-orange-800 dark:text-orange-200";
                                        badgeBg = "bg-orange-100 dark:bg-orange-950/70 border border-orange-400 dark:border-orange-700 rounded-lg whitespace-nowrap";
                                        statusText = botDateMatch ? `🚫 Por cortar (${botDateMatch[1]})` : "🚫 Por cortar · No renueva";
                                    } else if (isAlreadyCut && daysLeft > 0 && daysLeft !== 999) {
                                        badgeColor = "text-amber-800 dark:text-amber-200";
                                        badgeBg = "bg-amber-50 dark:bg-amber-950/60 border border-amber-400 dark:border-amber-700";
                                        statusText = `⚠️ Vigente (${daysLeft}d) · Revisar corte`;
                                    } else if (isAlreadyCut) {
                                        badgeColor = "text-rose-700 dark:text-rose-300";
                                        badgeBg = "bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800";
                                        statusText = "✂️ Cortado";
                                    } else if (isPendingCut) {
                                        badgeColor = "text-amber-700 dark:text-amber-300";
                                        badgeBg = "bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800";
                                        statusText = "✂️ Por cortar";
                                    } else if (daysLeft < 0) {
                                        badgeColor = "text-red-700 dark:text-red-300";
                                        badgeBg = "bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/50";
                                        statusText = `🔴 Vencido (${Math.abs(daysLeft)}d)`;
                                    } else if (daysLeft === 0) {
                                        badgeColor = "text-red-700 dark:text-red-300";
                                        badgeBg = "bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/50";
                                        statusText = "⚠️ Vence hoy";
                                    } else if (daysLeft === 1) {
                                        badgeColor = "text-amber-700 dark:text-amber-300";
                                        badgeBg = "bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-900/50";
                                        statusText = "⚠️ Vence mañana";
                                    } else if (daysLeft <= 7) {
                                        badgeColor = "text-amber-700 dark:text-amber-300";
                                        badgeBg = "bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-900/50";
                                        statusText = `⚠️ Vence en ${daysLeft} días`;
                                    } else if (daysLeft !== 999) {
                                        badgeColor = "text-green-700 dark:text-green-300";
                                        badgeBg = "bg-green-50 dark:bg-green-950/45 border border-green-200 dark:border-green-900/50";
                                        statusText = `🟢 ${daysLeft} días vigentes`;
                                    }

                                    return (
                                        <React.Fragment key={i}>
                                            <tr className={`border-b dark:border-gray-700/60 hover:bg-gray-150/60 dark:hover:bg-gray-700/40 transition-all ${rowBgClass} ${blockDividerClass}`}>
                                                {showBulkSender ? (
                                                    <td className="py-3.5 px-4 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedClientPhones.includes(getBulkRowKey(c, i))}
                                                            onChange={() => handleToggleSelectClient(getBulkRowKey(c, i))}
                                                            className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary cursor-pointer w-4 h-4"
                                                        />
                                                    </td>
                                                ) : (
                                                    <td className="py-3.5 px-3 text-center">
                                                        {c._rowNumber && (c.Nombre || phone) ? (
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedCutRowNumbers.includes(c._rowNumber)}
                                                                onChange={() => toggleCutRowSelection(c._rowNumber)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                title="Seleccionar para corte masivo"
                                                                className="rounded border-gray-300 text-rose-600 focus:ring-rose-500 cursor-pointer w-4 h-4"
                                                            />
                                                        ) : null}
                                                    </td>
                                                )}
                                                <td data-label="Nombre" className="py-3.5 px-4 text-sm dark:text-gray-200 font-medium">
                                                    <div className="flex flex-col gap-1">
                                                        <span>{`${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim() || 'N/A'}</span>
                                                        {(() => {
                                                            const p10 = String(phone || '').replace(/\D/g, '').slice(-10);
                                                            const creditBucket = p10 ? creditsByPhone10[p10] : null;
                                                            if (!creditBucket || creditBucket.total <= 0) return null;
                                                            return (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setCreditModalClient({
                                                                            name: `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim() || 'Cliente',
                                                                            phone: String(phone || '').replace(/\D/g, ''),
                                                                            platform: normalizeServiceName(c.Streaming || '')
                                                                        });
                                                                    }}
                                                                    className="w-fit px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-900/40 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/50 transition-colors cursor-pointer"
                                                                    title="Saldo a favor activo (se descuenta automáticamente en cobros)"
                                                                >
                                                                    🎁 Saldo: ${creditBucket.total.toLocaleString('es-CO')}
                                                                </button>
                                                            );
                                                        })()}
                                                    </div>
                                                </td>
                                                <td data-label="Número" className="py-3.5 px-4 text-sm dark:text-gray-200 font-mono">{phone}</td>
                                                <td data-label="Contraseña" className="py-3.5 px-4 text-sm dark:text-gray-200 font-mono group/passcell">
                                                    <div className="flex items-center gap-1.5">
                                                        <span>{c.contraseña || c.Clave || c.clave || c.password || '-'}</span>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditClientModal(c);
                                                            }}
                                                            className="p-1 text-gray-400 hover:text-indigo-500 opacity-50 group-hover/passcell:opacity-100 hover:bg-indigo-500/10 rounded-md transition-all cursor-pointer"
                                                            title="Editar contraseña, customer mail o datos del cliente"
                                                        >
                                                            <Pencil className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </td>
                                                <td
                                                    data-label="Cuenta / Correo"
                                                    onDoubleClick={() => c.correo && openAccountRenewalModal(normalizeServiceName(c.Streaming), c.correo)}
                                                    className="py-3.5 px-4 text-sm break-all font-mono group/emailcell cursor-pointer relative"
                                                    title="💡 Doble clic para registrar renovación de cuenta matriz con tarjeta temporal"
                                                >
                                                    <div className="flex flex-col gap-1">
                                                        {c.Streaming && (
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary dark:text-brand-light w-fit">
                                                                {normalizeServiceName(c.Streaming)}
                                                            </span>
                                                        )}
                                                        <div className="flex items-center justify-between gap-1.5">
                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                {palette && (
                                                                    <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${palette.dot} shadow-2xs`} title="Cuenta agrupada por color" />
                                                                )}
                                                                <span className={`truncate text-xs ${palette ? `${palette.text} font-bold` : 'text-gray-600 dark:text-gray-300'}`}>
                                                                    {c.correo || '-'}
                                                                </span>
                                                            </div>
                                                            {c.correo && (
                                                                <div className="flex items-center gap-1 flex-shrink-0">
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            openQuick2faModal(c.correo, normalizeServiceName(c.Streaming), `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim());
                                                                        }}
                                                                        className="px-1.5 py-0.5 rounded-md text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/25 border border-indigo-500/30 transition-all flex items-center gap-1 text-[10px] font-bold cursor-pointer opacity-80 group-hover/emailcell:opacity-100 shadow-2xs"
                                                                        title="Ver código 2FA (TOTP) y correos recientes de esta cuenta"
                                                                    >
                                                                        <Key className="w-3 h-3" />
                                                                        <span className="hidden xl:inline">2FA</span>
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            openAccountRenewalModal(normalizeServiceName(c.Streaming), c.correo);
                                                                        }}
                                                                        className="px-1.5 py-0.5 rounded-md text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/25 border border-emerald-500/30 transition-all flex items-center gap-1 text-[10px] font-bold cursor-pointer opacity-75 group-hover/emailcell:opacity-100 shadow-2xs"
                                                                        title="Renovar cuenta matriz (Pago a proveedor / tarjeta)"
                                                                    >
                                                                        <CreditCard className="w-3 h-3" />
                                                                        <span className="hidden xl:inline">Renovar</span>
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                        {c.vencimiento && (
                                                            <div className="flex items-center gap-1 text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold" title="Vencimiento de la cuenta matriz en proveedor (Columna vencimiento en Excel)">
                                                                <Calendar className="w-2.5 h-2.5 opacity-60 flex-shrink-0" />
                                                                <span>Matriz: {formatExcelDate(c.vencimiento)}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td data-label="Vencimiento" className="py-3.5 px-4 text-sm font-mono dark:text-gray-300">
                                                    {editingDateClient && editingDateClient.rowKey === `${phone}_${c.Streaming}_${i}` ? (
                                                        <div className="flex flex-col gap-1.5 p-2 bg-purple-50 dark:bg-purple-900/30 rounded-xl border border-purple-300 dark:border-purple-700 animate-fadeIn">
                                                            <label className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase">Editar Vencimiento:</label>
                                                            <input
                                                                type="date"
                                                                value={editingDateClient.date}
                                                                onChange={(e) => setEditingDateClient({ ...editingDateClient, date: e.target.value })}
                                                                className="px-2 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-600 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-purple-500"
                                                            />
                                                            <div className="flex gap-1.5 mt-1">
                                                                <button
                                                                    disabled={isSavingDate}
                                                                    onClick={() => saveNewExpirationDate(c)}
                                                                    className="flex-1 py-1 px-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1 disabled:opacity-50"
                                                                >
                                                                    {isSavingDate ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                                                    <span>Guardar</span>
                                                                </button>
                                                                <button
                                                                    disabled={isSavingDate}
                                                                    onClick={() => setEditingDateClient(null)}
                                                                    className="py-1 px-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 text-gray-700 dark:text-gray-200 rounded-lg text-xs font-bold transition-all"
                                                                >
                                                                    <X className="w-3 h-3" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-col group/venc relative">
                                                            {emptySlot ? (
                                                                <span className="text-xs text-gray-400 dark:text-gray-500 italic">—</span>
                                                            ) : (
                                                                <>
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="font-semibold">{formatExcelDate(clientExpRaw)}</span>
                                                                        <button
                                                                            onClick={() => {
                                                                                const currentDateStr = formatExcelDate(clientExpRaw);
                                                                                let dateForPicker = currentDateStr;
                                                                                if (!currentDateStr || currentDateStr === '-' || !currentDateStr.includes('-')) {
                                                                                    dateForPicker = new Date().toISOString().split('T')[0];
                                                                                }
                                                                                setEditingDateClient({
                                                                                    rowKey: `${phone}_${c.Streaming}_${i}`,
                                                                                    rowNumber: c._rowNumber,
                                                                                    phone,
                                                                                    streaming: c.Streaming || '',
                                                                                    date: dateForPicker
                                                                                });
                                                                            }}
                                                                            className="p-1 text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 opacity-60 hover:opacity-100 transition-all rounded-md hover:bg-purple-50 dark:hover:bg-purple-900/30 cursor-pointer"
                                                                            title="Editar fecha de vencimiento a tu gusto"
                                                                        >
                                                                            <Calendar className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    </div>
                                                                    {statusText && (
                                                                        <span className={`inline-block text-[10px] px-2 py-0.5 rounded-full mt-1.5 font-bold w-fit ${badgeBg} ${badgeColor}`}>
                                                                            {statusText}
                                                                        </span>
                                                                    )}
                                                                </>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td data-label="Acciones" className="py-3.5 px-4 text-sm text-center">
                                                    <div className="flex gap-2 justify-center items-center">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openEditClientModal(c);
                                                            }}
                                                            className="p-2 rounded-xl text-xs font-bold transition-all border bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/50 flex items-center gap-1 shadow-2xs"
                                                            title="Editar datos del cliente, contraseña o customer mail"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                            <span>Editar</span>
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const rawPhone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
                                                                const rawName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim();
                                                                setSaleModalClient({ phone: rawPhone, name: rawName });
                                                                setSaleModalOpen(true);
                                                            }}
                                                            className="p-2 rounded-xl text-xs font-bold transition-all border bg-green-50 hover:bg-green-100 text-green-750 dark:bg-green-950/30 dark:hover:bg-green-900/50 dark:text-green-300 border-green-200/50 dark:border-green-800/40 flex items-center gap-1 shadow-2xs"
                                                            title="Registrar cobro, descuento o renovar servicio para este cliente"
                                                        >
                                                            <CreditCard className="w-3.5 h-3.5" />
                                                            <span>Venta / Renovar</span>
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const rawPhone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
                                                                const rawName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim() || 'Cliente';
                                                                setCutModalClient({
                                                                    clientRow: c,
                                                                    phone: rawPhone,
                                                                    name: rawName,
                                                                    streaming: c.Streaming || '',
                                                                    accountEmail: c.correo || '',
                                                                    rowNumber: c._rowNumber
                                                                });
                                                                setCutReason('Mora > 3 días / No renovó');
                                                                setCustomCutReason('');
                                                                setResetDevices(/gpt|chatgpt|claude/i.test(c.Streaming || ''));
                                                            }}
                                                            className="p-2 rounded-xl text-xs font-bold transition-all border bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/50 flex items-center gap-1 shadow-2xs"
                                                            title="Aplicar corte de servicio a este cliente y gestionar reinicio de dispositivos si se sacan todas las sesiones"
                                                        >
                                                            <Scissors className="w-3.5 h-3.5" />
                                                            <span>Cortar</span>
                                                        </button>
                                                        {/gpt|chatgpt|claude/i.test(c.Streaming || '') && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const rawPhone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
                                                                    const rawName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim() || 'Cliente';
                                                                    setManualResetConfirmed(false);
                                                                    setManualResetClient({
                                                                        phone: rawPhone,
                                                                        name: rawName,
                                                                        streaming: c.Streaming || '',
                                                                        email: c.correo || ''
                                                                    });
                                                                }}
                                                                className="p-2 rounded-xl text-xs font-bold transition-all border bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:hover:bg-amber-900/60 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/50 flex items-center gap-1 shadow-2xs"
                                                                title="Reiniciar manualmente el contador de tokens/dispositivos de este cliente"
                                                            >
                                                                <RefreshCw className="w-3.5 h-3.5" />
                                                                <span>Reiniciar Tokens</span>
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const rawPhone = (c.numero || c.Numero || c.whatsapp || '').toString().replace(/\D/g, '');
                                                                const rawName = `${c.Nombre || ''} ${c.apellido || c.Apellido || ''}`.trim() || 'Cliente';
                                                                setCreditModalClient({
                                                                    name: rawName,
                                                                    phone: rawPhone,
                                                                    platform: normalizeServiceName(c.Streaming || '')
                                                                });
                                                            }}
                                                            className="p-2 rounded-xl text-xs font-bold transition-all border bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/50 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800/40 flex items-center gap-1 shadow-2xs"
                                                            title="Ver o registrar saldo a favor del cliente"
                                                        >
                                                            <span>💰</span>
                                                            <span>Saldo</span>
                                                        </button>
                                                        <button
                                                            onClick={() => toggleExpandHistory(phone, i, c)}
                                                            className={`p-2 rounded-xl text-xs font-bold transition-all border ${expandedClient === i
                                                                    ? 'bg-purple-600 text-white border-purple-600'
                                                                    : 'bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 text-purple-750 dark:text-purple-200 border-purple-200/50 dark:border-purple-800/40'
                                                                }`}
                                                            title="Historial de compras"
                                                        >
                                                            🕒 Historial
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                            {/* Purchase History Expanded Drawer */}
                                            {expandedClient === i && (
                                                <tr className={rowBgClass}>
                                                    <td colSpan={showBulkSender ? 7 : 6} className="bg-gray-50/20 dark:bg-gray-900/10 px-6 py-4 border-b dark:border-gray-700">
                                                        {historyLoading ? (
                                                            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                                                                <Clock className="w-4 h-4 animate-spin text-brand-primary" />
                                                                <span>Analizando historial en la base de datos...</span>
                                                            </div>
                                                        ) : (
                                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-2 animate-fadeIn text-xs">
                                                                {/* CRM / Profile Column */}
                                                                <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 shadow-sm flex flex-col gap-4">
                                                                    <div>
                                                                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-1">
                                                                            🧠 Conocimientos y Perfil de Cliente
                                                                        </h4>
                                                                        <p className="text-xxs text-gray-400">Registra información valiosa y notas personalizadas sobre este cliente.</p>
                                                                    </div>

                                                                    <div className="flex flex-col gap-3">
                                                                        <div>
                                                                            <label className="block text-xxs font-bold text-gray-500 uppercase mb-1">Nombre Completo:</label>
                                                                            <input
                                                                                type="text"
                                                                                value={editingProfile?.fullname || ''}
                                                                                onChange={(e) => setEditingProfile(prev => prev ? { ...prev, fullname: e.target.value } : null)}
                                                                                className="w-full px-3 py-1.5 border rounded-lg dark:bg-gray-855 dark:border-gray-700 dark:text-white text-xs"
                                                                                placeholder="Nombre del cliente"
                                                                            />
                                                                        </div>
                                                                        <div>
                                                                            <label className="block text-xxs font-bold text-gray-500 uppercase mb-1">Correo Electrónico:</label>
                                                                            <input
                                                                                type="email"
                                                                                value={editingProfile?.email || ''}
                                                                                onChange={(e) => setEditingProfile(prev => prev ? { ...prev, email: e.target.value } : null)}
                                                                                className="w-full px-3 py-1.5 border rounded-lg dark:bg-gray-855 dark:border-gray-700 dark:text-white text-xs"
                                                                                placeholder="correo@ejemplo.com"
                                                                            />
                                                                        </div>
                                                                        <div>
                                                                            <label className="block text-xxs font-bold text-gray-500 uppercase mb-1">Notas / Conocimientos del Cliente:</label>
                                                                            <textarea
                                                                                rows={4}
                                                                                value={editingProfile?.notes || ''}
                                                                                onChange={(e) => setEditingProfile(prev => prev ? { ...prev, notes: e.target.value } : null)}
                                                                                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-855 dark:border-gray-700 dark:text-white text-xs"
                                                                                placeholder="Escribe detalles importantes del cliente aquí..."
                                                                            />
                                                                        </div>
                                                                    </div>

                                                                    <button
                                                                        onClick={handleSaveProfileNotes}
                                                                        disabled={savingNotes}
                                                                        className="bg-brand-primary hover:bg-brand-dark text-white px-4 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50 mt-2"
                                                                    >
                                                                        {savingNotes ? 'Guardando...' : '💾 Guardar Datos del Perfil'}
                                                                    </button>
                                                                </div>

                                                                {/* History / Accounts Column */}
                                                                <div className="flex flex-col gap-5">
                                                                    {/* SUSCRIPCIONES (subscriptions table) */}
                                                                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 shadow-sm flex flex-col">
                                                                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-3">
                                                                            🍿 Cuentas y Suscripciones
                                                                        </h4>
                                                                        {!clientHistory.subscriptions || clientHistory.subscriptions.length === 0 ? (
                                                                            <span className="text-xxs text-gray-400 italic">No tiene cuentas activas asignadas.</span>
                                                                        ) : (
                                                                            <div className="max-h-[160px] overflow-y-auto space-y-2.5 pr-1">
                                                                                {clientHistory.subscriptions.map((sub: any, sIdx: number) => (
                                                                                    <div key={sIdx} className="p-3 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750 flex flex-col gap-1 shadow-xxs">
                                                                                        <div className="flex justify-between items-center">
                                                                                            <span className="font-bold text-brand-primary text-xs uppercase">{sub.streaming_platform}</span>
                                                                                            <span className={`px-2 py-0.5 rounded-lg text-[9px] font-extrabold uppercase ${sub.status === 'active'
                                                                                                    ? 'bg-green-500/10 text-green-600'
                                                                                                    : 'bg-red-500/10 text-red-500'
                                                                                                }`}>
                                                                                                {sub.status === 'active' ? 'Activo' : 'Vencido'}
                                                                                            </span>
                                                                                        </div>
                                                                                        <div className="text-xxs text-gray-500 dark:text-gray-400 flex flex-col gap-0.5 mt-0.5 font-mono">
                                                                                            <span><b>Correo:</b> {sub.account_email}</span>
                                                                                            <span><b>Clave:</b> {sub.account_password || 'N/A'}</span>
                                                                                            {sub.profile_pin && <span><b>PIN:</b> {sub.profile_pin}</span>}
                                                                                            <span className="text-[10px] text-gray-400 mt-1">Vence: {sub.expiration_date ? sub.expiration_date.substring(0, 10) : 'N/A'}</span>
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* COMPRAS Y PAGOS VALIDADOS (web_sales_approved + validated_payments_log) */}
                                                                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 shadow-sm flex flex-col">
                                                                        <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-3">
                                                                            💳 Historial de Compras, Pagos y Renovaciones
                                                                        </h4>
                                                                        {(!clientHistory.purchases || clientHistory.purchases.length === 0) && (!clientHistory.validatedPayments || clientHistory.validatedPayments.length === 0) ? (
                                                                            <span className="text-xxs text-gray-400 italic font-light">No tiene compras ni pagos validados registrados.</span>
                                                                        ) : (
                                                                            <div className="max-h-[200px] overflow-y-auto space-y-2 pr-1 font-mono text-xxs">
                                                                                {(clientHistory.validatedPayments || []).map((vp: any, vpIdx: number) => (
                                                                                    <div key={`vp-${vpIdx}`} className="flex justify-between items-start p-2.5 bg-emerald-50/40 dark:bg-emerald-900/10 rounded-xl border border-emerald-100 dark:border-emerald-800/40">
                                                                                        <div className="flex flex-col gap-0.5">
                                                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                                                <span className="font-bold text-gray-800 dark:text-gray-200 font-sans">{vp.platform}</span>
                                                                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-sans ${vp.payment_type === 'renewal' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'}`}>
                                                                                                    {vp.payment_type === 'renewal' ? `Renovación (${vp.duration_months}m)` : `Venta (${vp.duration_months}m)`}
                                                                                                </span>
                                                                                            </div>
                                                                                            <span className="text-[10px] text-gray-500 font-sans">
                                                                                                {vp.created_at ? new Date(vp.created_at).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}
                                                                                                {vp.bank || vp.payment_method ? ` · ${vp.bank || vp.payment_method}` : ''}
                                                                                                {vp.destination_key ? ` · Llave ${vp.destination_key}` : ''}
                                                                                            </span>
                                                                                            <span className="text-[10px] text-gray-400 font-sans">
                                                                                                {vp.transaction_reference ? `Ref: ${vp.transaction_reference}` : 'Sin ref.'}
                                                                                                {vp.receipt_date ? ` · Comp: ${vp.receipt_date}` : ''}
                                                                                                {vp.new_expiration ? ` · Vence: ${vp.new_expiration}` : ''}
                                                                                            </span>
                                                                                        </div>
                                                                                        <div className="text-right flex flex-col shrink-0 ml-2">
                                                                                            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">${Math.round(Number(vp.amount || 0)).toLocaleString('es-CO')}</span>
                                                                                            {vp.excel_row && <span className="text-[9px] text-gray-400 mt-0.5">Fila {vp.excel_row}</span>}
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                                {(clientHistory.purchases || []).map((pur: any, pIdx: number) => (
                                                                                    <div key={`pur-${pIdx}`} className="flex justify-between items-center p-2 border-b dark:border-gray-750">
                                                                                        <div className="flex flex-col">
                                                                                            <span className="font-bold text-gray-700 dark:text-gray-300">{pur.platformName}</span>
                                                                                            <span className="text-[10px] text-gray-400 font-sans mt-0.5">Web Bold · {pur.approvedAt ? pur.approvedAt.substring(0, 10) : 'N/A'}</span>
                                                                                        </div>
                                                                                        <div className="text-right flex flex-col">
                                                                                            <span className="font-bold text-emerald-600 dark:text-emerald-450 text-xs">${Number(pur.amount).toLocaleString('es-CO')}</span>
                                                                                            <span className="text-[9px] text-gray-400 mt-0.5">ID: {pur.order_id}</span>
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* EXCEL HISTORICO (Matriz de Excel Historico) */}
                                                                    <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl border dark:border-gray-700 shadow-sm flex flex-col">
                                                                        <div className="flex justify-between items-center mb-3">
                                                                            <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider">
                                                                                📊 Histórico de Excel (Cortes Mensuales)
                                                                            </h4>
                                                                            <button
                                                                                onClick={() => toggleExpandHistory(phone, i, c, true)}
                                                                                disabled={historyLoading}
                                                                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 hover:text-brand-primary transition-colors flex items-center gap-1 text-[10px] font-semibold"
                                                                                title="Sincronizar en vivo desde Excel"
                                                                            >
                                                                                <RefreshCw size={11} className={historyLoading ? 'animate-spin' : ''} />
                                                                                Sincronizar
                                                                            </button>
                                                                        </div>
                                                                        {!clientHistory.excelHistory || clientHistory.excelHistory.length === 0 ? (
                                                                            <span className="text-xxs text-gray-400 italic font-light">No tiene registros históricos en el Excel.</span>
                                                                        ) : (
                                                                            <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1 font-mono text-xxs">
                                                                                {clientHistory.excelHistory.map((hist: any, hIdx: number) => {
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
                                                                                            ['Vencimiento', hist.vencimiento ? String(hist.vencimiento).slice(0, 10) : null],
                                                                                            ['Valor', hist.deben ? `$${Number(hist.deben).toLocaleString('es-CO')}` : null]
                                                                                        ] as [string, any][]).filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '');
                                                                                    const custMail = rowDetails?.customer_mail ? String(rowDetails.customer_mail).trim() : '';
                                                                                    const matrizMail = rowDetails?.correo_matriz ? String(rowDetails.correo_matriz).trim() : '';
                                                                                    const showBothEmails = Boolean(custMail && matrizMail && custMail.toLowerCase() !== matrizMail.toLowerCase());
                                                                                    const vencLabel = hist.vencimiento ? String(hist.vencimiento).slice(0, 10) : 'N/A';
                                                                                    return (
                                                                                        <div key={hIdx} className="flex flex-col p-2.5 bg-gray-50 dark:bg-gray-850 rounded-xl border dark:border-gray-750 gap-1">
                                                                                            <div className="flex justify-between items-center font-bold">
                                                                                                <span className="text-brand-primary uppercase">{hist.streaming}</span>
                                                                                                <span className="text-gray-700 dark:text-gray-300">Corte: {hist.fecha_corte || 'N/A'}</span>
                                                                                            </div>
                                                                                            <div className="text-[10px] text-gray-550 dark:text-gray-400 font-sans flex flex-col gap-0.5 mt-0.5">
                                                                                                {showBothEmails ? (
                                                                                                    <>
                                                                                                        <span>📧 Correo cliente: {custMail}</span>
                                                                                                        <span>🔑 Matriz: {matrizMail}</span>
                                                                                                    </>
                                                                                                ) : (
                                                                                                    <span>📧 Correo: {hist.correo || 'N/A'}</span>
                                                                                                )}
                                                                                                <span>💳 Pago: {hist.metodo_pago || hist.payment_method || 'N/A'}</span>
                                                                                            </div>
                                                                                            <div className="flex justify-between items-center text-[10px] font-sans mt-1 pt-1 border-t border-gray-100 dark:border-gray-800">
                                                                                                <span className="text-gray-450 dark:text-gray-500">Vence: {vencLabel}</span>
                                                                                                <span className="font-bold text-emerald-600 dark:text-emerald-450">${Number(hist.deben || 0).toLocaleString('es-CO')}</span>
                                                                                            </div>
                                                                                            {detailEntries.length > 0 && (
                                                                                                <details className="mt-1 pt-1 border-t border-dashed border-gray-200 dark:border-gray-750 font-sans">
                                                                                                    <summary className="cursor-pointer text-[10px] font-semibold text-brand-primary hover:underline select-none">
                                                                                                        Ver fila completa ({detailEntries.length} campos)
                                                                                                    </summary>
                                                                                                    <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-white dark:bg-gray-900/60 p-2 rounded-lg border border-gray-100 dark:border-gray-800 text-[10px]">
                                                                                                        {detailEntries.map(([k, v], eIdx) => (
                                                                                                            <div key={eIdx} className="flex flex-col min-w-0">
                                                                                                                <span className="text-[9px] uppercase tracking-wide text-gray-400 font-semibold truncate">{k}</span>
                                                                                                                <span className="font-mono text-gray-700 dark:text-gray-200 break-all">{String(v)}</span>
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
                                                                </div>
                                                                <CustomBillingCard
                                                                    phone={phone || ''}
                                                                    clientName={clientHistory.fullname || name || ''}
                                                                    defaultPlatform={(c.Streaming || c.streaming || '').toString()}
                                                                    defaultAccountEmail={(c.correo || c.Correo || '').toString()}
                                                                    initialRules={clientHistory.customBillingRules || []}
                                                                    initialOverdueDebts={clientHistory.overdueDebts || []}
                                                                    onDatesUnified={(unifiedPhone, newDate) => {
                                                                        const tail = unifiedPhone.replace(/\D/g, '').slice(-10);
                                                                        if (!tail) return;
                                                                        setClients(prev => prev.map(row => {
                                                                            const rPhone = (row.numero || row.Numero || '').toString().replace(/\D/g, '');
                                                                            if (rPhone.includes(tail)) {
                                                                                return { ...row, deben: newDate, Columna4: newDate };
                                                                            }
                                                                            return row;
                                                                        }));
                                                                    }}
                                                                />
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })
                            })()}
                        </tbody>
                    </table>
                    {filtered.length > visibleRowsCount && (
                        <div className="flex flex-wrap items-center justify-center gap-3 mt-4 text-xs font-semibold text-gray-500 dark:text-gray-400">
                            <span>Mostrando {Math.min(visibleRowsCount, filtered.length)} de {filtered.length} cuentas registradas</span>
                            <button
                                type="button"
                                onClick={() => setVisibleRowsCount(prev => prev + 100)}
                                className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 transition-colors shadow-2xs font-bold"
                            >
                                + Cargar 100 más
                            </button>
                            <button
                                type="button"
                                onClick={() => setVisibleRowsCount(filtered.length)}
                                className="px-3 py-1.5 rounded-xl bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary dark:text-brand-light transition-colors shadow-2xs font-bold"
                            >
                                Mostrar todas ({filtered.length})
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* MODAL DE CORTE MASIVO DE SERVICIOS */}
            {batchCutModalOpen && selectedCutRowNumbers.length > 0 && (() => {
                const selectedRows = clients.filter(c => c._rowNumber && selectedCutRowNumbers.includes(c._rowNumber));
                const hasAnyAi = selectedRows.some(r => /gpt|chatgpt|claude/i.test(r.Streaming || ''));
                return (
                    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
                        <div className="w-full max-w-lg bg-white dark:bg-gray-850 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                            <div className="p-5 bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 text-white flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300">
                                        <Scissors className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-black">Corte Masivo ({selectedRows.length} cuentas)</h3>
                                        <p className="text-xs text-rose-200">Se liberarán todas las casillas a la vez</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setBatchCutModalOpen(false)}
                                    disabled={isCuttingService}
                                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </div>
                            <div className="p-5 space-y-4 text-xs">
                                <div className="max-h-40 overflow-y-auto rounded-2xl border border-gray-200 dark:border-gray-700 divide-y dark:divide-gray-700/60 bg-gray-50 dark:bg-gray-800/50">
                                    {selectedRows.map(r => (
                                        <div key={r._rowNumber} className="px-3 py-2 flex items-center justify-between gap-2">
                                            <div className="min-w-0">
                                                <span className="font-bold text-gray-800 dark:text-gray-100">{r.Streaming}</span>
                                                <span className="text-gray-500 dark:text-gray-400"> · {`${r.Nombre || ''} ${r.apellido || r.Apellido || ''}`.trim() || 'Sin nombre'}</span>
                                            </div>
                                            <span className="font-mono text-[11px] text-gray-500 truncate max-w-[160px]">{r.correo || '-'}</span>
                                        </div>
                                    ))}
                                </div>

                                <div>
                                    <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-1">Motivo del corte</label>
                                    <select
                                        value={cutReason}
                                        onChange={(e) => setCutReason(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium"
                                    >
                                        <option value="Mora > 3 días / No renovó">Mora &gt; 3 días / No renovó</option>
                                        <option value="Cliente canceló suscripción">Cliente canceló suscripción</option>
                                        <option value="Cambio de cuenta / Migración">Cambio de cuenta / Migración</option>
                                        <option value="OTRO">Otro motivo...</option>
                                    </select>
                                    {cutReason === 'OTRO' && (
                                        <input
                                            type="text"
                                            value={customCutReason}
                                            onChange={(e) => setCustomCutReason(e.target.value)}
                                            placeholder="Escribe el motivo..."
                                            className="mt-2 w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs"
                                        />
                                    )}
                                </div>

                                <label className="flex items-center gap-2 cursor-pointer text-gray-700 dark:text-gray-300">
                                    <input
                                        type="checkbox"
                                        checked={saveOverdueDebt}
                                        onChange={(e) => setSaveOverdueDebt(e.target.checked)}
                                        className="rounded text-rose-600"
                                    />
                                    <span>Guardar mora prorrateada por días vencidos (si aplica)</span>
                                </label>

                                {hasAnyAi && (
                                    <label className="flex items-center gap-2 cursor-pointer text-gray-700 dark:text-gray-300">
                                        <input
                                            type="checkbox"
                                            checked={resetDevices}
                                            onChange={(e) => setResetDevices(e.target.checked)}
                                            className="rounded text-rose-600"
                                        />
                                        <span>Resetear límite de dispositivos IA en cuentas GPT/Claude</span>
                                    </label>
                                )}

                                <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                                    <button
                                        type="button"
                                        onClick={() => setBatchCutModalOpen(false)}
                                        disabled={isCuttingService}
                                        className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-600 dark:text-gray-300"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={executeBatchCutServices}
                                        disabled={isCuttingService}
                                        className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5"
                                    >
                                        <Scissors className="w-3.5 h-3.5" />
                                        {isCuttingService ? 'Cortando...' : `Confirmar corte (${selectedRows.length})`}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* MODAL DE CORTE DE SERVICIO */}
            {cutModalClient && (
                <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
                    <div className="w-full max-w-lg bg-white dark:bg-gray-850 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                        {/* Header */}
                        <div className="p-6 bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300">
                                    <Scissors className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-black">Corte de Servicio</h3>
                                    <p className="text-xs text-rose-200">
                                        {cutModalClient.name} · {cutModalClient.streaming || 'Servicio'}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setCutModalClient(null)}
                                disabled={isCuttingService}
                                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm font-bold transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4 text-xs">
                            {/* Detalles del Cliente y Contador de Días de Más */}
                            {(() => {
                                const rawExp = cutModalClient.clientRow?.deben || cutModalClient.clientRow?.Columna4 || '';
                                const daysLeft = getDaysRemaining(rawExp);
                                const extraDays = daysLeft !== null && daysLeft < 0 ? Math.abs(daysLeft) : 0;
                                return (
                                    <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 space-y-2 font-medium text-gray-700 dark:text-gray-300">
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">WhatsApp:</span>
                                            <span className="font-mono font-bold">+{cutModalClient.phone || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-gray-400">Cuenta / Correo:</span>
                                            <span className="font-mono text-gray-900 dark:text-white truncate max-w-[240px]">
                                                {cutModalClient.accountEmail || 'Sin correo asignado'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center pt-1.5 border-t border-gray-200 dark:border-gray-700">
                                            <span className="text-gray-400">Vencimiento ({formatExcelDate(rawExp) || 'N/A'}):</span>
                                            {daysLeft === null ? (
                                                <span className="px-2.5 py-0.5 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-bold text-[11px]">
                                                    Sin fecha
                                                </span>
                                            ) : extraDays > 0 ? (
                                                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-black text-[11px]">
                                                    ⏱️ Tuvo +{extraDays} {extraDays === 1 ? 'día' : 'días'} de más
                                                </span>
                                            ) : daysLeft === 0 ? (
                                                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold text-[11px]">
                                                    Vence hoy (0 días de más)
                                                </span>
                                            ) : (
                                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                                                    Faltan {daysLeft} {daysLeft === 1 ? 'día' : 'días'} (0 días de más)
                                                </span>
                                            )}
                                        </div>
                                        {extraDays > 0 && (
                                            <label className="flex items-start gap-2.5 pt-2.5 mt-1 border-t border-rose-200/70 dark:border-rose-900/50 cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={saveOverdueDebt}
                                                    onChange={(e) => setSaveOverdueDebt(e.target.checked)}
                                                    className="mt-0.5 rounded border-rose-400 text-rose-600 focus:ring-rose-500"
                                                />
                                                <span className="text-[11px] leading-snug text-rose-700 dark:text-rose-300">
                                                    <strong>Guardar saldo de +{extraDays} {extraDays === 1 ? 'día' : 'días'} de más:</strong> si el cliente vuelve a activar, se hará la venta normal y en Excel se restará automáticamente en días el valor prorrateado de esta mora.
                                                </span>
                                            </label>
                                        )}
                                    </div>
                                );
                            })()}

                            {/* Motivo del Corte */}
                            <div className="space-y-1.5">
                                <label className="font-bold text-gray-800 dark:text-gray-200 block">
                                    Motivo del Corte:
                                </label>
                                <select
                                    value={cutReason}
                                    onChange={(e) => setCutReason(e.target.value)}
                                    className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-rose-500"
                                >
                                    <option value="Mora > 3 días / No renovó">Mora &gt; 3 días / No renovó</option>
                                    <option value="Cancelación solicitada por el cliente">Cancelación solicitada por el cliente</option>
                                    <option value="Cambio de cuenta o perfil">Cambio de cuenta o perfil</option>
                                    <option value="Incumplimiento de políticas / Sobreuso">Incumplimiento de políticas / Sobreuso</option>
                                    <option value="OTRO">Otro motivo personalizado...</option>
                                </select>

                                {cutReason === 'OTRO' && (
                                    <input
                                        type="text"
                                        placeholder="Escribe la razón detallada..."
                                        value={customCutReason}
                                        onChange={(e) => setCustomCutReason(e.target.value)}
                                        className="w-full mt-2 p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                                    />
                                )}
                            </div>

                            {/* CONDICIÓN CLAVE: SOLO PARA GPT / CLAUDE */}
                            {/gpt|chatgpt|claude/i.test(cutModalClient.streaming || '') && (
                                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 space-y-2">
                                    <label className="flex items-start gap-3 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={resetDevices}
                                            onChange={(e) => setResetDevices(e.target.checked)}
                                            className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                                        />
                                        <div className="space-y-1">
                                            <span className="font-bold text-amber-900 dark:text-amber-200 text-xs flex items-center gap-1.5">
                                                🔄 Reiniciar contador de códigos y dispositivos (Si sacaste todas las sesiones)
                                            </span>
                                            <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed">
                                                El límite de 3 dispositivos <b>no aplica</b> cuando sacamos todas las sesiones de la cuenta. Al marcar esta opción, se liberará el contador para que los usuarios válidos puedan solicitar códigos sin bloqueo.
                                            </p>
                                        </div>
                                    </label>
                                </div>
                            )}

                            {/* ACCIÓN OBLIGATORIA: LIBERAR CASILLA EN EXCEL */}
                            <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 space-y-1">
                                <span className="font-bold text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-1.5">
                                    ✨ Liberación obligatoria en Excel (casilla virgen)
                                </span>
                                <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
                                    Al confirmar el corte se limpiarán automáticamente el nombre, teléfono y fecha en Excel para dejar el cupo disponible para una nueva venta.
                                </p>
                            </div>

                            {/* Botones de Acción */}
                            <div className="flex gap-2.5 pt-2">
                                <button
                                    type="button"
                                    disabled={isCuttingService}
                                    onClick={() => setCutModalClient(null)}
                                    className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-bold transition-all"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    disabled={isCuttingService}
                                    onClick={executeCutService}
                                    className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold transition-all shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2"
                                >
                                    {isCuttingService ? (
                                        <>
                                            <RefreshCw className="w-4 h-4 animate-spin" />
                                            <span>Aplicando Corte...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Scissors className="w-4 h-4" />
                                            <span>Confirmar Corte</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL DE REINICIO MANUAL DE CONTADOR DE TOKENS / DISPOSITIVOS */}
            {manualResetClient && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                                        Reiniciar Contador de Tokens / Dispositivos
                                    </h3>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                        {manualResetClient.name} · {manualResetClient.streaming || 'Servicio'} (+{manualResetClient.phone})
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isManualResetting}
                                onClick={() => {
                                    setManualResetClient(null);
                                    setManualResetConfirmed(false);
                                }}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200 leading-relaxed">
                                ⚠️ <strong>Aviso importante:</strong> Antes de reiniciar el contador, asegúrate de que los dispositivos del cliente en verdad fueron sacados (sesiones cerradas) para evitar que supere el límite permitido.
                            </div>

                            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 cursor-pointer">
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

                            <div className="flex gap-2.5 pt-1">
                                <button
                                    type="button"
                                    disabled={isManualResetting}
                                    onClick={() => {
                                        setManualResetClient(null);
                                        setManualResetConfirmed(false);
                                    }}
                                    className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-bold transition-all"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    disabled={!manualResetConfirmed || isManualResetting}
                                    onClick={executeManualClientDeviceReset}
                                    className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold transition-all shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2"
                                >
                                    <RefreshCw className={`w-4 h-4 ${isManualResetting ? 'animate-spin' : ''}`} />
                                    <span>{isManualResetting ? 'Reiniciando...' : 'Reiniciar Contador'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL RÁPIDO: CREAR CUENTA MATRIZ EN BASE DE DATOS + EXCEL */}
            {quickMasterModalOpen && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                                    <Database className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                                        Crear Cuenta Matriz Rápida
                                    </h3>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                        Inserta los cupos libres en Excel y guarda la cuenta en MariaDB.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setQuickMasterModalOpen(false)}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveQuickMaster} className="p-5 space-y-3.5 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Plataforma</label>
                                    <select
                                        value={quickMasterForm.streaming}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            const cfg = getQuickMasterConfig(val);
                                            const nextExp = new Date(Date.now() + (cfg.durationDays || 30) * 86400000).toISOString().split('T')[0];
                                            setQuickMasterForm(f => ({
                                                ...f,
                                                streaming: val,
                                                perfiles: cfg.profileSlots,
                                                extraPerfiles: cfg.defaultExtraSlots || 0,
                                                isAutoSlots: true,
                                                vencimiento: nextExp,
                                                costPrice: cfg.defaultCost != null ? String(cfg.defaultCost) : ''
                                            }));
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    >
                                        {quickMasterPlatforms.map(p => (
                                            <option key={p} value={p}>{p}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400">N° Cupos</label>
                                        {(() => {
                                            const cfg = getQuickMasterConfig(quickMasterForm.streaming);
                                            if (!quickMasterForm.isAutoSlots) {
                                                return <span className="text-[10px] font-bold text-indigo-500">Editado manual</span>;
                                            }
                                            if (cfg.isVariableShared) {
                                                return <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">Compartida / variable (Contab: {cfg.profileSlots} — ajustable)</span>;
                                            }
                                            return <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Contabilidad: {cfg.profileSlots} perfiles</span>;
                                        })()}
                                    </div>
                                    <input
                                        type="number"
                                        min={1}
                                        max={30}
                                        value={quickMasterForm.perfiles}
                                        onChange={(e) => setQuickMasterForm({
                                            ...quickMasterForm,
                                            perfiles: parseInt(e.target.value, 10) || 1,
                                            isAutoSlots: false
                                        })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                        required
                                    />
                                </div>

                                {(() => {
                                    const cfg = getQuickMasterConfig(quickMasterForm.streaming);
                                    if (!cfg.extraPlatform) return null;
                                    const extraCount = Math.max(0, Number(quickMasterForm.extraPerfiles) || 0);
                                    const baseCostNum = Number(quickMasterForm.costPrice) || 0;
                                    const extraUnitCost = cfg.extraSlotCost || 11900;
                                    const totalCombinedCost = baseCostNum + (extraCount * extraUnitCost);
                                    return (
                                        <div className="sm:col-span-2 p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 space-y-2">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                <div>
                                                    <label className="block text-[10px] font-extrabold uppercase text-rose-700 dark:text-rose-300">
                                                        Cupos Extra ({cfg.extraPlatform})
                                                    </label>
                                                    <p className="text-[11px] text-rose-800/80 dark:text-rose-200/80">
                                                        Se crean como filas aparte de {cfg.extraPlatform} (costo ${extraUnitCost.toLocaleString('es-CO')} c/u, venta ${(cfg.extraSlotSalePrice || 18000).toLocaleString('es-CO')}).
                                                    </p>
                                                </div>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={5}
                                                    value={quickMasterForm.extraPerfiles}
                                                    onChange={(e) => setQuickMasterForm({
                                                        ...quickMasterForm,
                                                        extraPerfiles: Math.max(0, Math.min(5, parseInt(e.target.value, 10) || 0))
                                                    })}
                                                    className="w-24 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono font-bold text-center"
                                                />
                                            </div>
                                            <div className="text-[11px] font-mono font-semibold text-rose-900 dark:text-rose-200 bg-white/70 dark:bg-gray-900/60 px-2.5 py-1.5 rounded-lg border border-rose-200/70 dark:border-rose-900/40">
                                                Base: ${baseCostNum.toLocaleString('es-CO')} ({quickMasterForm.perfiles} perfiles) + {extraCount} extras × ${extraUnitCost.toLocaleString('es-CO')} = <span className="font-black">${totalCombinedCost.toLocaleString('es-CO')} total</span>
                                            </div>
                                        </div>
                                    );
                                })()}

                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Correo</label>
                                    <input
                                        type="email"
                                        value={quickMasterForm.correo}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, correo: e.target.value })}
                                        placeholder="correo@cuenta.com"
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Contraseña</label>
                                    <input
                                        type="text"
                                        value={quickMasterForm.contraseña}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, contraseña: e.target.value })}
                                        placeholder="Clave"
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Vencimiento (Opcional)</label>
                                    <input
                                        type="date"
                                        value={quickMasterForm.vencimiento}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, vencimiento: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Proveedor (Opcional)</label>
                                    <input
                                        type="text"
                                        value={quickMasterForm.proveedor}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, proveedor: e.target.value })}
                                        placeholder="Ej: Directo / Spotinet"
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Costo de Compra COP (Opcional)</label>
                                    <input
                                        type="number"
                                        value={quickMasterForm.costPrice}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, costPrice: e.target.value })}
                                        placeholder="Ej: 45000"
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                            </div>

                            {quickMasterForm.costPrice && Number(quickMasterForm.costPrice) > 0 && (
                                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={quickMasterForm.recordExpense}
                                        onChange={(e) => setQuickMasterForm({ ...quickMasterForm, recordExpense: e.target.checked })}
                                        className="rounded text-emerald-600"
                                    />
                                    <span className="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                                        Registrar compra como egreso en Contabilidad
                                    </span>
                                </label>
                            )}

                            <div className="flex justify-end gap-2.5 pt-2">
                                <button
                                    type="button"
                                    disabled={quickMasterSaving}
                                    onClick={() => setQuickMasterModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 font-bold text-gray-700 dark:text-gray-300"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={quickMasterSaving}
                                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-extrabold flex items-center gap-1.5"
                                >
                                    <Save className="w-3.5 h-3.5" />
                                    {quickMasterSaving ? 'Creando...' : 'Crear Cuenta Matriz'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL DE VENTA DIRECTA / RENOVACIÓN */}
            {saleModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
                    <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl">
                        <AddSaleForm
                            isModal={true}
                            initialPhone={saleModalClient?.phone || ''}
                            initialName={saleModalClient?.name || ''}
                            onClose={() => {
                                setSaleModalOpen(false);
                                setSaleModalClient(null);
                            }}
                            onSuccess={() => {
                                setSaleModalOpen(false);
                                setSaleModalClient(null);
                                fetchClientsData();
                            }}
                        />
                    </div>
                </div>
            )}

            {/* MODAL MODERNO: RENOVACIÓN DE CUENTA MATRIZ (PROVEEDOR / TARJETA TEMPORAL) */}
            {renewalModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-fadeIn">
                    <div className="relative w-full max-w-2xl bg-white dark:bg-gray-900 border border-emerald-500/30 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto">
                        {/* Glow decorativo de fondo */}
                        <div className="absolute -top-24 -right-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
                        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

                        {/* Header Premium (Fijo / Flex-shrink-0) */}
                        <div className="relative px-5 sm:px-6 py-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0 bg-gray-50/50 dark:bg-gray-900/50">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/30 flex-shrink-0">
                                    <CreditCard className="w-5 h-5 sm:w-6 sm:h-6" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-sm sm:text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
                                        Renovación de Cuenta Matriz
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex-shrink-0">
                                            Proveedor & Tarjeta
                                        </span>
                                    </h3>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                                        Asienta el pago de la cuenta matriz, guarda la tarjeta temporal y sincroniza con Excel y Contabilidad.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setRenewalModalOpen(false)}
                                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer flex-shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Contenido del Formulario (Flex-grow con Scroll Interno) */}
                        <form onSubmit={handleSaveAccountRenewal} className="relative flex flex-col flex-grow overflow-hidden">
                            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-grow">
                                {/* LIVE VIRTUAL CARD PREVIEW */}
                                {(() => {
                                    const isTransfer = (renewalForm.provider || '').toLowerCase().includes('net') ||
                                        (renewalForm.provider || '').toLowerCase().includes('transferencia') ||
                                        (renewalForm.payment_method || '').toLowerCase().includes('transferencia') ||
                                        (renewalForm.payment_method || '').toLowerCase().includes('nequi') ||
                                        (renewalForm.payment_method || '').toLowerCase().includes('bancolombia');

                                    return (
                                        <div className={`border rounded-2xl p-4 shadow-xl text-white relative overflow-hidden font-mono transition-all ${
                                            isTransfer
                                                ? 'bg-gradient-to-tr from-slate-950 via-blue-950 to-indigo-950 border-blue-500/40'
                                                : 'bg-gradient-to-tr from-slate-950 via-gray-900 to-emerald-950 border-emerald-500/40'
                                        }`}>
                                            <div className={`blur-xl w-32 h-32 rounded-full absolute -top-8 -right-8 pointer-events-none ${
                                                isTransfer ? 'bg-blue-400/15' : 'bg-emerald-400/15'
                                            }`} />

                                            <div className="flex justify-between items-center mb-3 relative z-10">
                                                {isTransfer ? (
                                                    <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[11px] font-black">
                                                        <span>📲 TRANSFERENCIA BANCARIA</span>
                                                    </div>
                                                ) : (
                                                    /* Chip metálico */
                                                    <div className="w-8 h-5.5 rounded-md bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 shadow-md border border-amber-200/50 flex items-center justify-center">
                                                        <div className="w-6.5 h-3.5 border border-amber-700/30 rounded-xs flex flex-col justify-around py-0.5">
                                                            <div className="h-px bg-amber-800/40 w-full" />
                                                            <div className="h-px bg-amber-800/40 w-full" />
                                                        </div>
                                                    </div>
                                                )}
                                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-wider uppercase border shadow-xs ${
                                                    isTransfer
                                                        ? 'bg-blue-500/20 text-blue-300 border-blue-400/30'
                                                        : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                                                }`}>
                                                    {renewalForm.platform || 'PLATAFORMA'}
                                                </span>
                                            </div>

                                            {/* Número / Detalle del método */}
                                            <div className="text-sm font-bold tracking-wider text-emerald-100/90 mb-3 truncate drop-shadow-sm">
                                                {renewalForm.payment_method || (isTransfer ? '📲 Transferencia Bancaria Directa (Sin tarjeta)' : '•••• •••• •••• •••• (Escribe la tarjeta abajo)')}
                                            </div>

                                            {/* Pie de la tarjeta */}
                                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-2 text-[10px] text-gray-300 border-t border-gray-700/60 pt-2.5 relative z-10">
                                                <div className="truncate max-w-[240px]">
                                                    <span className="text-[8px] uppercase tracking-wider text-gray-400 block">Cuenta</span>
                                                    <span className="font-bold text-white truncate block">{renewalForm.account_email || 'correo@proveedor.com'}</span>
                                                </div>
                                                <div>
                                                    <span className="text-[8px] uppercase tracking-wider text-gray-400 block">Proveedor</span>
                                                    <span className={`font-bold ${isTransfer ? 'text-blue-300' : 'text-emerald-400'}`}>
                                                        {renewalForm.provider || 'Directo'}
                                                    </span>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[8px] uppercase tracking-wider text-gray-400 block">Nuevo Vencimiento</span>
                                                    <span className={`font-black ${isTransfer ? 'text-blue-200' : 'text-emerald-300'}`}>
                                                        {renewalForm.expiration_date || 'AAAA-MM-DD'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Aviso de coincidencias en Excel */}
                                {matchingAccountRows.length > 0 && (
                                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300/60 dark:border-emerald-800/50 rounded-xl flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                                        <div className="flex items-center gap-2">
                                            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                            <span>Esta cuenta tiene <strong>{matchingAccountRows.length} cupo(s) / perfiles</strong> en la Base de Datos.</span>
                                        </div>
                                        <span className="text-[10px] bg-emerald-600 text-white font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                                            Sincronizable
                                        </span>
                                    </div>
                                )}

                                {/* SECCIÓN CUENTA MATRIZ: AHORRA LOS 2 INPUTS SI YA VIENE SELECCIONADA */}
                                {renewalForm.account_email ? (
                                    <div className="p-3.5 bg-gradient-to-r from-gray-50 via-gray-100 to-emerald-50/30 dark:from-gray-800/90 dark:via-gray-800 dark:to-emerald-950/20 border border-gray-200 dark:border-gray-700/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className="px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider bg-emerald-600 text-white shadow-xs flex-shrink-0">
                                                {renewalForm.platform || 'STREAMING'}
                                            </span>
                                            <div className="min-w-0">
                                                <span className="text-xs font-mono font-bold text-gray-900 dark:text-white block truncate">
                                                    {renewalForm.account_email}
                                                </span>
                                                {matchingAccountRows.length > 0 ? (
                                                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold block">
                                                        ✨ {matchingAccountRows.length} cupo(s) en Excel se actualizarán automáticamente con este pago.
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] text-gray-400 block">Cuenta matriz lista para renovar</span>
                                                )}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setRenewalForm(prev => ({ ...prev, account_email: '', platform: '' }))}
                                            className="text-[11px] font-bold text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 underline cursor-pointer flex-shrink-0 ml-auto"
                                        >
                                            Cambiar cuenta
                                        </button>
                                    </div>
                                ) : (
                                    /* Selector de cuenta si abrió el modal desde el botón general */
                                    <div className="p-4 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-2xl space-y-2">
                                        <label className="block text-[11px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                            Selecciona la Cuenta Matriz a Renovar *
                                        </label>
                                        <select
                                            value={renewalForm.account_email ? `${renewalForm.platform}:::${renewalForm.account_email}` : ''}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (!val) {
                                                    setRenewalForm(prev => ({ ...prev, platform: '', account_email: '' }));
                                                    return;
                                                }
                                                const [plat, em] = val.split(':::');
                                                setRenewalForm(prev => ({ ...prev, platform: plat, account_email: em }));
                                            }}
                                            className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-gray-300 dark:border-gray-600 dark:bg-gray-750 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                                        >
                                            <option value="">-- Elige una cuenta existente ({uniqueAccountOptions.length} cuentas) --</option>
                                            {uniqueAccountOptions.map((acc, idx) => (
                                                <option key={idx} value={`${acc.platform}:::${acc.email}`}>
                                                    [{acc.platform}] {acc.email} ({acc.count} perfiles en Excel)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {/* FILA 2: DATOS DE MÉTODO DE PAGO / TARJETA TEMPORAL Y PROVEEDOR */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <div className="flex justify-between items-center mb-1.5">
                                            <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                                                Método de Pago / Tarjeta
                                            </label>
                                            <span className="text-[10px] text-gray-400">
                                                {(renewalForm.provider || '').toLowerCase().includes('net') ? 'Opcional si es transferencia' : 'Tarjeta o Medio'}
                                            </span>
                                        </div>
                                        <input
                                            type="text"
                                            placeholder={(renewalForm.provider || '').toLowerCase().includes('net') ? "Ej. Transferencia Bancaria / Nequi / Comprobante" : "Ej. Mastercard 6833 CCV 791 exp 08/28"}
                                            value={renewalForm.payment_method}
                                            onChange={(e) => setRenewalForm({ ...renewalForm, payment_method: e.target.value })}
                                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium shadow-2xs"
                                        />
                                        {/* Pills rápidas de método */}
                                        <div className="flex flex-wrap gap-1.5 mt-2">
                                            {[
                                                { label: '💳 Tarjeta Virtual', val: 'Tarjeta Virtual' },
                                                { label: '💜 Nu - New Generation 2', val: 'Nu - New Generation 2' },
                                                { label: '📲 Transferencia', val: 'Transferencia Bancaria' },
                                                { label: '⚡ Nequi', val: 'Nequi' },
                                                { label: '🏦 Bancolombia', val: 'Bancolombia' }
                                            ].map(m => (
                                                <button
                                                    key={m.val}
                                                    type="button"
                                                    onClick={() => setRenewalForm(prev => ({ ...prev, payment_method: m.val }))}
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                                                        renewalForm.payment_method.includes(m.val)
                                                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-blue-400'
                                                    }`}
                                                >
                                                    {m.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-1.5">
                                            Proveedor / Vendedor *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="Ej. Net, Transferencia, Directo..."
                                            value={renewalForm.provider}
                                            onChange={(e) => {
                                                const p = e.target.value;
                                                const isNet = p.toLowerCase().includes('net');
                                                setRenewalForm(prev => ({
                                                    ...prev,
                                                    provider: p,
                                                    payment_method: (isNet && !prev.payment_method) ? 'Transferencia Bancaria' : prev.payment_method
                                                }));
                                            }}
                                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                                        />
                                        {/* Pills rápidas de proveedor */}
                                        <div className="flex flex-wrap gap-1.5 mt-2">
                                            {['Net', 'Directo', 'Transferencia', 'Miguel Botero', 'Nu', 'Nequi', 'Bancolombia', 'Digicolx'].map((p) => (
                                                <button
                                                    key={p}
                                                    type="button"
                                                    onClick={() => {
                                                        const isNet = p.toLowerCase().includes('net') || p.toLowerCase().includes('transferencia');
                                                        setRenewalForm(prev => ({
                                                            ...prev,
                                                            provider: p,
                                                            payment_method: (isNet && (!prev.payment_method || prev.payment_method.includes('Tarjeta'))) ? 'Transferencia Bancaria' : prev.payment_method
                                                        }));
                                                    }}
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${renewalForm.provider === p
                                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-emerald-500'
                                                        }`}
                                                >
                                                    +{p}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* FILA 3: MONTO, FECHA Y VENCIMIENTO */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-1.5">
                                            Monto Pagado ($ COP) *
                                        </label>
                                        <input
                                            type="number"
                                            required
                                            placeholder="Ej. 14000"
                                            value={renewalForm.amount_paid}
                                            onChange={(e) => setRenewalForm({ ...renewalForm, amount_paid: e.target.value })}
                                            className="w-full px-3.5 py-2.5 text-sm font-black text-rose-500 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-2xs"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide mb-1.5">
                                            Fecha de Pago *
                                        </label>
                                        <input
                                            type="date"
                                            required
                                            value={renewalForm.renewal_date}
                                            onChange={(e) => {
                                                const payDate = e.target.value;
                                                const d = new Date(payDate);
                                                d.setDate(d.getDate() + (renewalForm.duration_days || 30));
                                                setRenewalForm({
                                                    ...renewalForm,
                                                    renewal_date: payDate,
                                                    expiration_date: d.toISOString().slice(0, 10)
                                                });
                                            }}
                                            className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex justify-between items-center mb-1.5">
                                            <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wide">
                                                Nuevo Vencimiento *
                                            </label>
                                            <div className="flex gap-1">
                                                {[30, 60, 365].map((d) => (
                                                    <button
                                                        key={d}
                                                        type="button"
                                                        onClick={() => handleSetDuration(d)}
                                                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded cursor-pointer ${renewalForm.duration_days === d
                                                                ? 'bg-emerald-600 text-white'
                                                                : 'bg-gray-100 dark:bg-gray-800 text-gray-500 hover:text-emerald-500'
                                                            }`}
                                                    >
                                                        +{d === 365 ? '1a' : `${d}d`}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <input
                                            type="date"
                                            required
                                            value={renewalForm.expiration_date}
                                            onChange={(e) => setRenewalForm({ ...renewalForm, expiration_date: e.target.value })}
                                            className="w-full px-3.5 py-2.5 text-xs font-black text-emerald-600 dark:text-emerald-400 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono shadow-2xs"
                                        />
                                    </div>
                                </div>

                                {/* GARANTÍA DE EGRESO Y SINCRONIZACIÓN AUTOMÁTICA */}
                                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                        <span>Salida de caja y vencimiento en Excel Online actualizados automáticamente al confirmar.</span>
                                    </div>
                                    <span className="text-[10px] bg-emerald-600 text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider flex-shrink-0">
                                        Automático
                                    </span>
                                </div>
                            </div>

                            {/* FOOTER ACTIONS (Fijo / Flex-shrink-0) */}
                            <div className="flex items-center justify-end gap-3 px-6 py-3.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-900/80 flex-shrink-0">
                                <button
                                    type="button"
                                    disabled={submittingRenewal}
                                    onClick={() => setRenewalModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 text-xs font-bold transition-all cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingRenewal}
                                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                >
                                    {submittingRenewal ? (
                                        <>
                                            <RefreshCw className="w-4 h-4 animate-spin" />
                                            <span>Guardando Renovación...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check className="w-4 h-4" />
                                            <span>Confirmar y Asentar Renovación</span>
                                        </>
                                    )}
                                </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

            {/* Modal Editar Datos del Cliente / Contraseña / Customer Mail */}
            {editClientModal && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-2xl w-full border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                                    <Pencil className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                                        Editar Datos del Cliente y Credenciales
                                    </h3>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                        {editClientModal.Streaming || 'Servicio'} · Fila #{editClientModal._rowNumber || 'N/A'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditClientModal(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 mb-1">
                                        Plataforma / Streaming (Columna Excel)
                                    </label>
                                    <input
                                        type="text"
                                        list="edit-streaming-excel-options"
                                        value={editClientForm.Streaming}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, Streaming: e.target.value })}
                                        placeholder="Ej. NETFLIX, CLAUDE X2, CLAUDE MAX, APPLE ONE..."
                                        className="w-full px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-bold uppercase"
                                    />
                                    <datalist id="edit-streaming-excel-options">
                                        {Array.from(
                                            new Set(
                                                clients
                                                    .map((item: any) => String(item.Streaming || item.Plataforma || '').trim())
                                                    .filter(Boolean)
                                            )
                                        )
                                            .sort((a, b) => a.localeCompare(b))
                                            .map((platName) => (
                                                <option key={platName} value={platName} />
                                            ))}
                                    </datalist>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Nombre</label>
                                    <input
                                        type="text"
                                        value={editClientForm.Nombre}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, Nombre: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Apellido</label>
                                    <input
                                        type="text"
                                        value={editClientForm.apellido}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, apellido: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Teléfono / WhatsApp</label>
                                    <input
                                        type="text"
                                        value={editClientForm.numero}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, numero: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">PIN / Perfil</label>
                                    <input
                                        type="text"
                                        value={editClientForm.pinPerfil}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, pinPerfil: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Correo de Cuenta (Matriz)</label>
                                    <input
                                        type="text"
                                        value={editClientForm.correo}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, correo: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Contraseña</label>
                                    <input
                                        type="text"
                                        value={editClientForm.contraseña}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, contraseña: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 mb-1">
                                        Customer Mail (Correo personal del cliente)
                                    </label>
                                    <input
                                        type="email"
                                        value={editClientForm.customerMail}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, customerMail: e.target.value })}
                                        placeholder="cliente@gmail.com"
                                        className="w-full px-3 py-2 rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Operador / ISP</label>
                                    <input
                                        type="text"
                                        value={editClientForm.operador}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, operador: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400 mb-1">Observaciones</label>
                                    <input
                                        type="text"
                                        value={editClientForm.observaciones}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, observaciones: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase text-purple-600 dark:text-purple-400 mb-1">
                                        Número Invitado / Adicional (máx. 1 por cuenta)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={editGuestPhone}
                                            onChange={(e) => setEditGuestPhone(e.target.value)}
                                            placeholder={loadingGuestPhone ? 'Cargando...' : 'Ej: 573001234567 (dejar vacío para quitar)'}
                                            className="flex-1 px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                                        />
                                        {editGuestPhone && (
                                            <button
                                                type="button"
                                                onClick={() => setEditGuestPhone('')}
                                                className="px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-400 text-[11px] font-bold hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                            >
                                                Quitar
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {editClientForm.correo.trim() !== '' && (
                                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editClientForm.applyPasswordToAccount}
                                        onChange={(e) => setEditClientForm({ ...editClientForm, applyPasswordToAccount: e.target.checked })}
                                        className="mt-0.5 rounded text-amber-600 focus:ring-amber-500"
                                    />
                                    <span className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                                        <strong>Aplicar nuevo correo y/o contraseña a toda la cuenta matriz:</strong> Si cambiaste el correo o la contraseña, actualiza automáticamente todos los demás cupos en Excel que compartan el correo original <code className="font-mono">{(editClientModal?.correo || editClientModal?.Correo || editClientForm.correo).toString().trim()}</code>.
                                    </span>
                                </label>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3.5 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850">
                            <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={isSavingClientEdit}
                                onClick={() => {
                                    const rawPhone = (editClientForm.numero || editClientModal.numero || editClientModal.Numero || editClientModal.whatsapp || '').toString().replace(/\D/g, '');
                                    const rawName = `${editClientForm.Nombre || ''} ${editClientForm.apellido || ''}`.trim() || 'Cliente';
                                    if (!rawPhone) {
                                        alert('Este registro no tiene un teléfono válido asociado.');
                                        return;
                                    }
                                    setManualResetConfirmed(false);
                                    setManualResetClient({
                                        phone: rawPhone,
                                        name: rawName,
                                        streaming: editClientModal.Streaming || '',
                                        email: editClientForm.correo.trim() || editClientModal.correo || ''
                                    });
                                }}
                                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-bold transition-all"
                            >
                                <RefreshCw className="w-3.5 h-3.5" /> Reiniciar Contador Tokens
                            </button>
                            {(editClientModal?.Streaming || editClientForm.Streaming) && (editClientForm.correo || editClientModal?.correo || editClientModal?.Correo) && (
                                <button
                                    type="button"
                                    disabled={isSavingClientEdit}
                                    onClick={() => {
                                        setExtraSlotDelta(1);
                                        setExtraSlotReason('');
                                        setExtraSlotModal({
                                            platform: String(editClientForm.Streaming || editClientModal.Streaming || '').trim(),
                                            email: String(editClientForm.correo || editClientModal.correo || editClientModal.Correo || '').trim()
                                        });
                                    }}
                                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/50 text-purple-800 dark:text-purple-300 text-xs font-bold transition-all"
                                    title="Agregar un cupo adicional libre a esta cuenta matriz (caso específico con motivo obligatorio)"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Cupo Extra
                                </button>
                            )}
                            </div>
                            <div className="flex items-center gap-2.5 ml-auto">
                            <button
                                type="button"
                                disabled={isSavingClientEdit}
                                onClick={() => setEditClientModal(null)}
                                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={isSavingClientEdit}
                                onClick={saveClientEdit}
                                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm"
                            >
                                {isSavingClientEdit ? (
                                    <>
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Guardando...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-3.5 h-3.5" /> Guardar Cambios en Excel
                                    </>
                                )}
                            </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Rápido de 2FA (TOTP) y Buzón de Correos desde Base de Datos */}
            {quick2faModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn"
                    onClick={() => setQuick2faModal(null)}
                >
                    <div
                        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-850/80">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30">
                                        <Key className="w-3 h-3" /> {quick2faModal.platform}
                                    </span>
                                    {quick2faModal.clientName && (
                                        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 truncate">
                                            Cliente: <strong className="text-gray-700 dark:text-gray-200">{quick2faModal.clientName}</strong>
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                                    <h3 className="text-sm sm:text-base font-extrabold font-mono text-gray-900 dark:text-white break-all">
                                        {quick2faModal.email}
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() => copyQuick2faText(quick2faModal.email, 'modal_email')}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-gray-200/70 hover:bg-gray-300/70 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 transition-colors cursor-pointer"
                                        title="Copiar correo de la cuenta"
                                    >
                                        {quick2faCopiedKey === 'modal_email' ? (
                                            <><Check className="w-3 h-3 text-emerald-500" /> Copiado</>
                                        ) : (
                                            <><Copy className="w-3 h-3" /> Copiar correo</>
                                        )}
                                    </button>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                <button
                                    type="button"
                                    disabled={quick2faLoading}
                                    onClick={() => fetchQuick2faData(quick2faModal.email)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                    title="Actualizar código TOTP y correos recientes"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${quick2faLoading ? 'animate-spin' : ''}`} />
                                    <span className="hidden sm:inline">Actualizar</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setQuick2faModal(null)}
                                    className="p-1.5 rounded-xl text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-200/70 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                                    title="Cerrar"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-5 overflow-y-auto space-y-4">
                            {/* Sección TOTP 2FA en vivo */}
                            {quick2faTotp && (
                                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                                    <div className="flex items-center justify-between gap-3 flex-wrap">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                                                    Código 2FA en vivo ({quick2faTotp.service || 'TOTP'})
                                                </span>
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${quick2faTotpSeconds <= 6 ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'}`}>
                                                    <Clock className="w-3 h-3" /> {quick2faTotpSeconds}s
                                                </span>
                                            </div>
                                            <div className="mt-1.5 text-3xl font-black font-mono tracking-[0.22em] text-gray-900 dark:text-white select-all">
                                                {quick2faTotp.code}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => copyQuick2faText(quick2faTotp.code, 'totp_code')}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                                        >
                                            {quick2faCopiedKey === 'totp_code' ? (
                                                <><Check className="w-3.5 h-3.5" /> ¡Copiado!</>
                                            ) : (
                                                <><Copy className="w-3.5 h-3.5" /> Copiar código</>
                                            )}
                                        </button>
                                    </div>
                                    <div className="mt-3 h-1.5 w-full rounded-full bg-emerald-200/70 dark:bg-emerald-900/50 overflow-hidden">
                                        <div
                                            className={`h-full transition-all duration-1000 ${quick2faTotpSeconds <= 6 ? 'bg-red-500' : 'bg-emerald-500'}`}
                                            style={{ width: `${Math.max(0, Math.min(100, (quick2faTotpSeconds / 30) * 100))}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Sección Correos recientes (Gmail) */}
                            <div>
                                <div className="flex items-center justify-between mb-2.5">
                                    <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300">
                                        <Mail className="w-3.5 h-3.5 text-indigo-500" />
                                        Correos Recientes / Códigos / Enlaces
                                    </h4>
                                    {quick2faEmails.length > 0 && (
                                        <span className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold">
                                            Últimos {quick2faEmails.length}
                                        </span>
                                    )}
                                </div>

                                {quick2faLoading && quick2faEmails.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-10 text-gray-500 dark:text-gray-400 gap-2">
                                        <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
                                        <span className="text-xs font-semibold">Consultando 2FA y bandeja de entrada...</span>
                                    </div>
                                ) : quick2faEmails.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {quick2faEmails.map((msg) => {
                                            const extracted = extractQuickCodeAndLink(msg);
                                            const isExpanded = quick2faExpandedId === msg.id;
                                            return (
                                                <div
                                                    key={msg.id}
                                                    className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 hover:border-indigo-300 dark:hover:border-indigo-700/70 transition-colors"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                                                                {msg.subject || '(Sin asunto)'}
                                                            </p>
                                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                                                                <span className="truncate max-w-[260px]">{msg.from}</span>
                                                                <span>•</span>
                                                                <span>{msg.date}</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {(extracted.code || extracted.link) && (
                                                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                                            {extracted.code && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => copyQuick2faText(extracted.code!, `email_code_${msg.id}`)}
                                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold font-mono shadow-2xs transition-colors cursor-pointer"
                                                                    title="Copiar código extraído"
                                                                >
                                                                    <span>{extracted.code}</span>
                                                                    {quick2faCopiedKey === `email_code_${msg.id}` ? (
                                                                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                                                                    ) : (
                                                                        <Copy className="w-3.5 h-3.5 opacity-85" />
                                                                    )}
                                                                </button>
                                                            )}
                                                            {extracted.link && (
                                                                <div className="inline-flex items-center gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => copyQuick2faText(extracted.link!, `email_link_${msg.id}`)}
                                                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold transition-colors cursor-pointer"
                                                                        title="Copiar enlace de verificación"
                                                                    >
                                                                        {quick2faCopiedKey === `email_link_${msg.id}` ? (
                                                                            <><Check className="w-3 h-3" /> Enlace copiado</>
                                                                        ) : (
                                                                            <><Copy className="w-3 h-3" /> Copiar enlace</>
                                                                        )}
                                                                    </button>
                                                                    <a
                                                                        href={extracted.link}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-200/80 hover:bg-gray-300/80 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 text-[11px] font-bold transition-colors"
                                                                        title="Abrir enlace en nueva pestaña"
                                                                    >
                                                                        <ExternalLink className="w-3 h-3" /> Abrir
                                                                    </a>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    {msg.snippet && (
                                                        <p className="mt-2 text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">
                                                            {msg.snippet}
                                                        </p>
                                                    )}

                                                    {msg.body && (
                                                        <div className="mt-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => setQuick2faExpandedId(isExpanded ? null : msg.id)}
                                                                className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                                            >
                                                                {isExpanded ? 'Ocultar cuerpo completo' : 'Ver cuerpo completo'}
                                                            </button>
                                                            {isExpanded && (
                                                                <pre className="mt-2 p-2.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-[11px] font-mono text-gray-700 dark:text-gray-200 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
                                                                    {msg.body}
                                                                </pre>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className={`p-4 rounded-xl border text-xs ${quick2faTotp ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300' : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200'}`}>
                                        <p className="font-semibold">
                                            {quick2faEmailsError || 'No se encontraron correos recientes en esta bandeja.'}
                                        </p>
                                        {!quick2faTotp && (
                                            <p className="mt-1 text-[11px] opacity-85">
                                                Si es un correo Outlook o una cuenta sin secreto TOTP/Gmail vinculado en el módulo <strong>2FA / Correos</strong>, aún no es posible consultar códigos automáticamente aquí.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Auditoría / Historial de Cambios */}
            {showAuditModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                    <div className="bg-white dark:bg-gray-900 border dark:border-gray-700 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
                        <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold dark:text-white flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-amber-500" />
                                    Historial de Cambios en Base de Datos
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Auditoría en tiempo real de qué asesor modificó, cortó o actualizó cada registro y a qué hora.
                                </p>
                            </div>
                            <button
                                onClick={() => setShowAuditModal(false)}
                                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 border-b dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex items-center gap-2">
                            <div className="relative flex-1">
                                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    value={auditSearch}
                                    onChange={(e) => setAuditSearch(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') fetchAuditLogs(auditSearch);
                                    }}
                                    placeholder="Buscar por teléfono, correo, fila (#123), asesor o plataforma..."
                                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border dark:border-gray-600 bg-white dark:bg-gray-900 dark:text-white"
                                />
                            </div>
                            <button
                                onClick={() => fetchAuditLogs(auditSearch)}
                                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`} />
                                Buscar
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4">
                            {loadingAudit ? (
                                <div className="py-10 text-center text-xs text-gray-500">Cargando auditoría...</div>
                            ) : auditLogs.length === 0 ? (
                                <div className="py-10 text-center text-xs text-gray-500">No hay registros de cambios que coincidan con la búsqueda.</div>
                            ) : (
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b dark:border-gray-700 text-[10px] uppercase text-gray-400">
                                            <th className="py-2 pr-3">Fecha / Hora</th>
                                            <th className="py-2 pr-3">Asesor</th>
                                            <th className="py-2 pr-3">Acción</th>
                                            <th className="py-2">Detalle</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y dark:divide-gray-800">
                                        {auditLogs.map((log) => (
                                            <tr key={log.id} className="align-top">
                                                <td className="py-2.5 pr-3 font-mono text-[11px] text-gray-500 whitespace-nowrap">
                                                    {log.created_at
                                                        ? new Date(log.created_at).toLocaleString('es-CO', {
                                                              timeZone: 'America/Bogota',
                                                              year: 'numeric',
                                                              month: '2-digit',
                                                              day: '2-digit',
                                                              hour: '2-digit',
                                                              minute: '2-digit'
                                                          })
                                                        : '-'}
                                                </td>
                                                <td className="py-2.5 pr-3 font-semibold dark:text-gray-200 whitespace-nowrap">
                                                    {log.agent_name || log.agent_email}
                                                    {log.agent_name && log.agent_email && log.agent_name !== log.agent_email && (
                                                        <span className="block text-[10px] font-normal text-gray-400">{log.agent_email}</span>
                                                    )}
                                                </td>
                                                <td className="py-2.5 pr-3 whitespace-nowrap">
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                                                        {log.action_type}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 dark:text-gray-300 leading-snug">
                                                    {log.description}
                                                    {(() => {
                                                        let meta: any = log.metadata;
                                                        if (typeof meta === 'string') {
                                                            try {
                                                                meta = JSON.parse(meta);
                                                            } catch {
                                                                meta = null;
                                                            }
                                                        }
                                                        const metaCorreo = String(meta?.correo || meta?.email || '').trim();
                                                        const descText = String(log.description || '');
                                                        if (!metaCorreo || descText.toLowerCase().includes(metaCorreo.toLowerCase())) {
                                                            return null;
                                                        }
                                                        return (
                                                            <span className="block mt-1 text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                                                                Correo: {metaCorreo}
                                                            </span>
                                                        );
                                                    })()}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Saldos a Favor del Cliente */}
            {creditModalClient && (() => {
                const p10 = String(creditModalClient.phone || '').replace(/\D/g, '').slice(-10);
                const bucket = p10 ? creditsByPhone10[p10] : null;
                const activeCredits = bucket?.credits || [];
                const totalCredit = bucket?.total || 0;
                return (
                    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
                        <div className="bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                            <div className="px-5 py-4 border-b dark:border-gray-700 flex items-center justify-between bg-emerald-50/70 dark:bg-emerald-950/25">
                                <div>
                                    <h3 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
                                        <span>🎁 Saldos a Favor — {creditModalClient.name}</span>
                                    </h3>
                                    <p className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
                                        +{creditModalClient.phone} · Total disponible: <strong className="text-emerald-600 dark:text-emerald-400">${totalCredit.toLocaleString('es-CO')} COP</strong>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setCreditModalClient(null)}
                                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="p-5 space-y-4">
                                <div className="space-y-2 max-h-48 overflow-y-auto">
                                    {activeCredits.length === 0 ? (
                                        <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                                            Este cliente no tiene saldos a favor activos actualmente.
                                        </p>
                                    ) : (
                                        activeCredits.map((cr: any) => (
                                            <div key={cr.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 text-xs">
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-bold text-gray-900 dark:text-white truncate">{cr.reason}</div>
                                                    <div className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">
                                                        Disponible: ${Math.round(Number(cr.remaining_amount || 0)).toLocaleString('es-CO')} / ${Math.round(Number(cr.amount || 0)).toLocaleString('es-CO')} COP
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={creditSaving}
                                                    onClick={() => handleCancelCustomerCredit(cr.id)}
                                                    className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 text-[10px] font-bold shrink-0"
                                                >
                                                    Anular
                                                </button>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <form onSubmit={handleSaveCustomerCredit} className="space-y-3 pt-3 border-t dark:border-gray-700">
                                    <h4 className="text-xs font-extrabold text-gray-700 dark:text-gray-200 uppercase tracking-wider">
                                        Agregar nuevo saldo a favor
                                    </h4>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">Monto (COP)</label>
                                        <input
                                            type="number"
                                            min="1000"
                                            step="500"
                                            value={creditAmount}
                                            onChange={(e) => setCreditAmount(e.target.value)}
                                            placeholder="Ej: 10000"
                                            className="w-full px-3 py-2 text-xs rounded-xl border dark:bg-gray-800 dark:border-gray-700 dark:text-white font-mono"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1">Motivo / Plataformas destino</label>
                                        <input
                                            type="text"
                                            value={creditReason}
                                            onChange={(e) => setCreditReason(e.target.value)}
                                            placeholder="Ej: Pago previo dejado a favor para Microsoft y HBO"
                                            className="w-full px-3 py-2 text-xs rounded-xl border dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                                        />
                                    </div>
                                    <div className="flex justify-end gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setCreditModalClient(null)}
                                            className="px-3 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200"
                                        >
                                            Cerrar
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={creditSaving}
                                            className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                                        >
                                            {creditSaving ? 'Guardando...' : 'Guardar Saldo a Favor'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Modal para agregar cupo adicional a cuenta matriz (motivo obligatorio) */}
            {extraSlotModal && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn"
                    onClick={() => !savingExtraSlot && setExtraSlotModal(null)}
                >
                    <div
                        className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl border border-purple-200 dark:border-purple-800 shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-800">
                            <div>
                                <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                                    <Plus className="w-4 h-4 text-purple-600" /> Agregar Cupo Extra a Cuenta Matriz
                                </h3>
                                <p className="text-[11px] text-gray-500 font-mono mt-0.5">
                                    {extraSlotModal.platform} · {extraSlotModal.email}
                                </p>
                            </div>
                            <button
                                type="button"
                                disabled={savingExtraSlot}
                                onClick={() => setExtraSlotModal(null)}
                                className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleAddExtraSlot} className="p-5 space-y-4 text-xs">
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">
                                    Cantidad de cupos libres a crear
                                </label>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setExtraSlotDelta(d => Math.max(1, d - 1))}
                                        className="px-3 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 font-black"
                                    >
                                        -
                                    </button>
                                    <input
                                        type="number"
                                        min={1}
                                        max={10}
                                        value={extraSlotDelta}
                                        onChange={(e) => setExtraSlotDelta(Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 1)))}
                                        className="w-24 text-center px-3 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-mono font-bold"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setExtraSlotDelta(d => Math.min(10, d + 1))}
                                        className="px-3 py-1.5 rounded-xl border border-gray-300 dark:border-gray-700 font-black"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300 mb-1">
                                    ¿Para qué se agrega este cupo adicional? (Obligatorio)
                                </label>
                                <textarea
                                    rows={3}
                                    required
                                    value={extraSlotReason}
                                    onChange={(e) => setExtraSlotReason(e.target.value)}
                                    placeholder="Ej: Colocar a Andres Arenas en su cuenta para que el bot le entregue códigos 2FA"
                                    className="w-full px-3 py-2 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-xs"
                                />
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                                    Solo para casos específicos. Este motivo queda guardado en Excel y auditoría.
                                </p>
                            </div>
                            <div className="flex justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    disabled={savingExtraSlot}
                                    onClick={() => setExtraSlotModal(null)}
                                    className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 font-bold"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingExtraSlot || extraSlotReason.trim().length < 5}
                                    className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-extrabold"
                                >
                                    {savingExtraSlot ? 'Creando...' : `Crear +${extraSlotDelta} Cupo(s)`}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
