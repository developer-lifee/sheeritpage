import React, { useState, useEffect } from 'react';
import { Calculator, Save, Plus, Trash2, Edit2, TrendingUp, CreditCard, RefreshCcw, DollarSign, Calendar, Eye, EyeOff, Receipt, CheckCircle2, X, Users, Wallet, ChevronDown, ChevronUp, ChevronRight, UserCheck, Search, Lock, Copy, Check } from 'lucide-react';
import { isDemoMode, DEMO_ACCOUNTING } from '../utils/demoMode';
import { ValidatedPaymentsTab } from './ValidatedPaymentsTab';
import { RefundsTab } from './RefundsTab';
import { SaasBotsAdminTab } from './SaasBotsAdminTab';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface AccountingRow {
  platform: string;
  ingreso_total: number;
  egreso_total: number;
  ganancia_porcentaje: number;
  egreso_porcentaje: number;
  utilidad_total: number;
  indicador_gan: number;
  active_profiles: number;
  monthly_refunds?: number;
  monthly_refunds_count?: number;
  monthly_profit?: number;
  is_api_workspace?: boolean;
  api_cost_usd?: number;
  api_calls_count?: number;
}

interface SalariesBreakdownItem {
  agent_id: number;
  fullname: string;
  weekly_hours: number;
  monthly_hours: number;
  monthly_total: number;
  is_settled?: boolean;
}

interface SalariesProjection {
  projected_monthly: number;
  by_hours_rules: number;
  last_month_actual: number;
  last_month_label?: string;
  hourly_rate: number;
  avg_weekly_hours: number;
  projected_monthly_hours: number;
  active_agents: number;
  breakdown?: SalariesBreakdownItem[];
}

interface AccountingTotals {
  ingreso_total: number;
  egreso_total: number;
  utilidad_total: number;
  porcentaje_utilidad: number;
  mensual_ingreso: number;
  mensual_egreso: number;
  mensual_utilidad: number;
  salaries_projection?: SalariesProjection;
  fixed_infra_monthly?: number;
  fixed_infra_breakdown?: Record<string, number>;
  fixed_infra_items?: Array<{ key: string; label: string; amount: number }>;
  monthly_refunds?: number;
  monthly_refunds_count?: number;
  mensual_utilidad_post_salarios?: number;
  diario_utilidad_post_salarios?: number;
}

interface RealCashFlowData {
  daily: Array<{ date: string; income: number; expense: number; profit: number }>;
  totals: { income: number; expense: number; profit: number };
  breakdown: {
    income: Array<{ name: string; value: number }>;
    expense: Array<{ name: string; value: number }>;
  };
}

interface PriceConfig {
  platform: string;
  normal_price: number;
}

interface CostConfig {
  id?: number;
  platform: string;
  email: string;
  provider?: string | null;
  total_cost: number;
  profile_slots: number;
  duration_days: number;
  expiration_date: string | null;
  payment_method?: string | null;
}

interface AccountRenewal {
  id: number;
  platform: string;
  account_email: string;
  provider: string | null;
  payment_method: string | null;
  has_virtual_card_details?: boolean;
  amount_paid: number;
  renewal_date: string;
  expiration_date: string;
  duration_days: number;
  profile_slots: number;
  notes: string | null;
  registered_by: string | null;
  sync_to_cash_flow: number;
  created_at: string;
}

export function AccountingView({
  initialViewMode,
  viewModeTrigger
}: {
  initialViewMode?: 'excel' | 'projections' | 'real' | 'payments' | 'refunds' | 'saas';
  viewModeTrigger?: number;
} = {}) {
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'excel' | 'projections' | 'real' | 'payments' | 'refunds' | 'saas'>(initialViewMode || 'excel');

  useEffect(() => {
    if (initialViewMode) {
      setViewMode(initialViewMode);
    }
  }, [initialViewMode, viewModeTrigger]);
  const [rows, setRows] = useState<AccountingRow[]>([]);
  const [families, setFamilies] = useState<any[]>([]);
  const [excelGrouping, setExcelGrouping] = useState<'families' | 'brands' | 'categories' | 'platforms'>('families');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'ai' | 'claude' | 'gpt' | 'gemini' | 'streaming' | 'edu'>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [redFlags, setRedFlags] = useState<any[]>([]);
  const [totals, setTotals] = useState<AccountingTotals | null>(null);
  const [realData, setRealData] = useState<RealCashFlowData | null>(null);
  const [prices, setPrices] = useState<PriceConfig[]>([]);
  const [costs, setCosts] = useState<CostConfig[]>([]);
  const [renewals, setRenewals] = useState<AccountRenewal[]>([]);
  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [submittingRenewal, setSubmittingRenewal] = useState(false);
  const [renewalFilterPlat, setRenewalFilterPlat] = useState('');
  const [renewalSearch, setRenewalSearch] = useState('');
  const renewalSearchClean = renewalSearch.trim().toLowerCase();
  const filteredRenewals = renewals.filter((r) => {
    if (renewalFilterPlat && r.platform !== renewalFilterPlat) return false;
    if (!renewalSearchClean) return true;
    const dateStr = r.renewal_date ? new Date(r.renewal_date).toISOString().slice(0, 10) : '';
    return (
      (r.account_email || '').toLowerCase().includes(renewalSearchClean) ||
      (r.platform || '').toLowerCase().includes(renewalSearchClean) ||
      (r.provider || '').toLowerCase().includes(renewalSearchClean) ||
      (r.payment_method || '').toLowerCase().includes(renewalSearchClean) ||
      (r.registered_by || '').toLowerCase().includes(renewalSearchClean) ||
      dateStr.includes(renewalSearchClean)
    );
  });
  const [revealedCardMap, setRevealedCardMap] = useState<Record<number, string>>({});
  const [loadingCardId, setLoadingCardId] = useState<number | null>(null);
  const [copiedCardId, setCopiedCardId] = useState<number | null>(null);

  // Estados para evaluación interactiva de deducción de salarios de asesores
  const [deductSalaries, setDeductSalaries] = useState<boolean>(true);
  const [salariesMode, setSalariesMode] = useState<'last_month' | 'rules' | 'custom'>('rules');
  const [customSalaryAmount, setCustomSalaryAmount] = useState<number>(2600000);
  const [showSalariesBreakdown, setShowSalariesBreakdown] = useState<boolean>(false);

  // Form states
  const [editingPrice, setEditingPrice] = useState<Record<string, number>>({});
  const [newTransaction, setNewTransaction] = useState({
    type: 'expense',
    platform: '',
    amount: '',
    description: '',
    entryDate: new Date().toISOString().slice(0, 10)
  });

  const [editingCostId, setEditingCostId] = useState<number | null>(null);

  const [newCost, setNewCost] = useState<CostConfig>({
    platform: '',
    email: '',
    provider: '',
    total_cost: 0,
    profile_slots: 5,
    duration_days: 30,
    expiration_date: '',
    payment_method: ''
  });

  const [newRenewal, setNewRenewal] = useState({
    platform: '',
    account_email: '',
    provider: '',
    payment_method: '',
    virtual_card_details: '',
    amount_paid: '',
    renewal_date: new Date().toISOString().slice(0, 10),
    expiration_date: '',
    duration_days: 30,
    profile_slots: 5,
    notes: '',
    sync_to_cash_flow: true,
    sync_to_excel: true
  });

  const getApiUrl = () => {
    return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'http://localhost:3000'
      : window.location.origin;
  };

  const adminToken = typeof window !== 'undefined' ? (localStorage.getItem('ticket_agent_token') || '') : '';
  const adminPassword = typeof window !== 'undefined' ? (localStorage.getItem('ticket_agent_password') || '') : '';
  const getAuthHeaders = (includeJson = true): Record<string, string> => {
    const h: Record<string, string> = {};
    if (includeJson) h['Content-Type'] = 'application/json';
    if (adminToken) h['Authorization'] = `Bearer ${adminToken}`;
    return h;
  };

  const handleEditCost = (cost: CostConfig) => {
    setEditingCostId(cost.id || null);
    setNewCost({
      id: cost.id,
      platform: cost.platform,
      email: cost.email || '',
      provider: cost.provider || '',
      total_cost: cost.total_cost || 0,
      profile_slots: cost.profile_slots || 1,
      duration_days: cost.duration_days || 30,
      expiration_date: cost.expiration_date ? new Date(cost.expiration_date).toISOString().slice(0, 10) : '',
      payment_method: cost.payment_method || ''
    });
    // Scroll al formulario suavemente
    const formElement = document.getElementById('account-cost-form');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCancelEditCost = () => {
    setEditingCostId(null);
    setNewCost({
      platform: '',
      email: '',
      provider: '',
      total_cost: 0,
      profile_slots: 5,
      duration_days: 30,
      expiration_date: '',
      payment_method: ''
    });
  };

  const fetchData = async () => {
    setLoading(true);
    if (isDemoMode()) {
      setRows(DEMO_ACCOUNTING.rows as any);
      setTotals(DEMO_ACCOUNTING.totals as any);
      setLoading(false);
      return;
    }
    const apiUrl = getApiUrl();
    try {
      // 1. Fetch accounting data (projections)
      const accRes = await fetch(`${apiUrl}/api/admin/accounting/daily`);
      const accData = await accRes.json();
      if (accData.rows) {
        setRows(accData.rows);
        setFamilies(Array.isArray(accData.families) ? accData.families : []);
        setTotals(accData.totals);
        setRedFlags(Array.isArray(accData.red_flags) ? accData.red_flags : []);
      }

      // 1b. Fetch real cash flow & transactions
      const realRes = await fetch(`${apiUrl}/api/admin/accounting/real`);
      const realJson = await realRes.json();
      let txList: any[] = [];
      try {
        const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
        const monthStart = `${todayStr.slice(0, 7)}-01`;
        const txRes = await fetch(`${apiUrl}/api/admin/accounting/transactions?startDate=${monthStart}&endDate=${todayStr}`);
        const txJson = await txRes.json();
        if (Array.isArray(txJson)) txList = txJson;
      } catch (_) {}
      setRealData({ ...realJson, transactions: txList });

      // 2. Fetch prices from admin prices catalog and sort A-Z
      const priceRes = await fetch(`${apiUrl}/api/admin/prices`);
      const priceData = await priceRes.json();
      const sortedPrices = Array.isArray(priceData)
        ? priceData.sort((a: any, b: any) => String(a.platform || '').localeCompare(String(b.platform || '')))
        : [];
      setPrices(sortedPrices);
      
      const priceMap: Record<string, number> = {};
      sortedPrices.forEach((p: PriceConfig) => {
        priceMap[p.platform] = p.normal_price;
      });
      setEditingPrice(priceMap);

      // 3. Fetch costs
      const costRes = await fetch(`${apiUrl}/api/admin/costs`);
      const costData = await costRes.json();
      setCosts(costData);

      // 4. Fetch renewals history
      const renRes = await fetch(`${apiUrl}/api/admin/accounting/renewals`);
      const renData = await renRes.json();
      if (Array.isArray(renData)) {
        setRenewals(renData);
      }
    } catch (e) {
      console.error('Error fetching accounting data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPlatform = String(newRenewal.platform || '').trim().toUpperCase();
    const rawAmountStr = String(newRenewal.amount_paid || '').trim();
    const parsedAmount = /^\d+\.\d{1,2}$/.test(rawAmountStr)
      ? Math.round(Number(rawAmountStr))
      : (Number(rawAmountStr.replace(/[^\d]/g, '')) || 0);

    if (!cleanPlatform || !newRenewal.account_email.trim() || !rawAmountStr || !newRenewal.expiration_date) {
      alert('Por favor completa todos los campos requeridos (Plataforma, Correo, Monto, Vencimiento).');
      return;
    }

    if (parsedAmount <= 0) {
      alert('El monto pagado debe ser mayor a $0 COP.');
      return;
    }

    if (parsedAmount < 1000) {
      const okLow = window.confirm(
        `⚠️ El monto ingresado ($${parsedAmount.toLocaleString('es-CO')} COP) parece muy bajo.\n¿Quizás faltaron ceros (ej. 7000 en lugar de 7)?\n\n¿Deseas guardarlo así de todas formas?`
      );
      if (!okLow) return;
    }

    const matchedCost = costs.find(c => String(c.platform || '').trim().toUpperCase() === cleanPlatform);
    const refCost = matchedCost ? Math.round(Number(matchedCost.total_cost) || 0) : 0;
    if (refCost >= 1000 && (parsedAmount > refCost * 2 || parsedAmount < refCost * 0.4)) {
      const okRange = window.confirm(
        `⚠️ Revisa el monto antes de guardar:\n\n• Plataforma: ${cleanPlatform}\n• Monto ingresado: $${parsedAmount.toLocaleString('es-CO')} COP\n• Costo normal registrado: $${refCost.toLocaleString('es-CO')} COP\n\n¿Confirmas que no hay un cero de más ni de menos?`
      );
      if (!okRange) return;
    }

    setSubmittingRenewal(true);
    const apiUrl = getApiUrl();
    try {
      const giftCardCode = String((newRenewal as any).gift_card_code || '').trim().toUpperCase();
      const basePaymentMethod = String(newRenewal.payment_method || '').trim();
      const finalPaymentMethod = giftCardCode
        ? `${basePaymentMethod || 'Tarjeta de regalo Netflix'} (Código: ${giftCardCode})`
        : basePaymentMethod;
      const baseNotes = String(newRenewal.notes || '').trim();
      const finalNotes = giftCardCode && !baseNotes.includes(giftCardCode)
        ? `${baseNotes ? `${baseNotes} | ` : ''}Código tarjeta regalo: ${giftCardCode}`
        : baseNotes;

      const res = await fetch(`${apiUrl}/api/admin/accounting/renewals/save`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          renewalData: {
            ...newRenewal,
            platform: cleanPlatform,
            payment_method: finalPaymentMethod,
            notes: finalNotes,
            amount_paid: parsedAmount
          }
        })
      });
      const result = await res.json();
      if (result.success) {
        alert('✅ Renovación de cuenta registrada con éxito' + (result.excel_updated_rows ? ` (y ${result.excel_updated_rows} fila(s) actualizadas en Excel Online)` : ''));
        setShowRenewalModal(false);
        setNewRenewal({
          platform: '',
          account_email: '',
          provider: '',
          payment_method: '',
          virtual_card_details: '',
          amount_paid: '',
          renewal_date: new Date().toISOString().slice(0, 10),
          expiration_date: '',
          duration_days: 30,
          profile_slots: 5,
          notes: '',
          sync_to_cash_flow: true,
          sync_to_excel: true
        });
        fetchData();
      } else {
        alert('Error: ' + (result.message || result.error));
      }
    } catch (e: any) {
      alert('Error de red al registrar la renovación');
    } finally {
      setSubmittingRenewal(false);
    }
  };

  const handleToggleRevealCard = async (id: number) => {
    if (revealedCardMap[id] !== undefined) {
      setRevealedCardMap(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      return;
    }
    setLoadingCardId(id);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/accounting/renewals/card-details`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id })
      });
      const result = await res.json();
      if (result.success && result.card_details) {
        setRevealedCardMap(prev => ({ ...prev, [id]: result.card_details }));
      } else {
        alert(result.message || result.error || 'No se pudieron obtener los datos de la tarjeta.');
      }
    } catch {
      alert('Error de red al descifrar los datos de la tarjeta.');
    } finally {
      setLoadingCardId(null);
    }
  };

  const handleCopyCard = (id: number, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedCardId(id);
      setTimeout(() => setCopiedCardId(prev => (prev === id ? null : prev)), 2000);
    }).catch(() => {});
  };

  const handleDeleteRenewal = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este registro de renovación? (También se revertirá su egreso del flujo de caja si estaba vinculado)')) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/accounting/renewals/delete`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id })
      });
      const result = await res.json();
      if (result.success) {
        fetchData();
      } else {
        alert('Error: ' + (result.message || result.error));
      }
    } catch (e) {
      alert('Error de red al eliminar la renovación');
    }
  };

  const handleSavePrice = async (platform: string) => {
    const apiUrl = getApiUrl();
    const price = editingPrice[platform];
    try {
      const res = await fetch(`${apiUrl}/api/admin/prices/save`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ platform, price })
      });
      const result = await res.json();
      if (result.success) {
        alert(`Precio de ${platform} actualizado a $${price.toLocaleString()}`);
        fetchData();
      } else {
        alert('Error: ' + result.message);
      }
    } catch (e) {
      alert('Error de red al guardar el precio');
    }
  };

  const handleReclassifyTransaction = async (tx: any) => {
    const currentPlat = String(tx.platform || 'OTROS').toUpperCase();
    const targetPlat = window.prompt(
      `Reclasificar plataforma de "${currentPlat}" (${Number(tx.amount || 0).toLocaleString()}).\nIngresa la plataforma destino (ej: DISNEY, NETFLIX, AMAZON):`,
      currentPlat === 'AMAZON' ? 'DISNEY' : currentPlat
    );
    if (!targetPlat || !targetPlat.trim()) return;
    const isNewSale = window.confirm('¿Cambiar también el tipo a "Venta confirmada" (new_sale)?\nAceptar = Venta nueva | Cancelar = Mantener tipo actual');
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/accounting/transaction/reclassify`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id: tx.id,
          platform: targetPlat.trim().toUpperCase(),
          paymentType: isNewSale ? 'new_sale' : null
        })
      });
      const result = await res.json();
      if (result.success) {
        alert(`Movimiento reclasificado: ${result.old_platform} -> ${result.new_platform}`);
        fetchData();
      } else {
        alert('Error: ' + (result.error || result.message || 'No se pudo reclasificar'));
      }
    } catch (e) {
      alert('Error de red al reclasificar el movimiento');
    }
  };

  const handleDeleteTransaction = async (tx: any) => {
    const reason = window.prompt(
      `Solicitud de anulación para ${tx.platform || 'OTROS'} ($${Number(tx.amount || 0).toLocaleString()} COP):\n\n` +
      `Escribe la razón del cambio (obligatorio, mín. 8 caracteres).\n` +
      `• Se guardará siempre un respaldo del asiento original.\n` +
      `• Si es un duplicado exacto en 24h se auto-aprueba; si no, queda en revisión en Errors bot.`
    );
    if (reason === null) return;
    if (reason.trim().length < 8) {
      alert('Debes escribir una razón clara (mínimo 8 caracteres).');
      return;
    }
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/accounting/cash-flow-adjustments/request`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          entryId: tx.id,
          action: 'delete',
          reason: reason.trim(),
          requestedBy: localStorage.getItem('sheerit_agent_name') || 'admin'
        })
      });
      const result = await res.json();
      if (result.success) {
        alert(result.status === 'auto_approved' ? `✅ ${result.message}` : `🕒 ${result.message}`);
        fetchData();
      } else {
        alert('Error: ' + (result.error || result.message || 'No se pudo enviar la solicitud'));
      }
    } catch (e) {
      alert('Error de red al enviar la solicitud de ajuste');
    }
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/accounting/transaction`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          ...newTransaction,
          amount: parseFloat(newTransaction.amount)
        })
      });
      const result = await res.json();
      if (result.success) {
        alert('Transacción registrada con éxito');
        setNewTransaction({
          type: 'expense',
          platform: '',
          amount: '',
          description: '',
          entryDate: new Date().toISOString().slice(0, 10)
        });
        fetchData();
      } else {
        alert('Error: ' + result.message);
      }
    } catch (e) {
      alert('Error de red');
    }
  };

  const handleAddCost = async (e: React.FormEvent) => {
    e.preventDefault();
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/costs/save`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          costData: {
            ...newCost,
            id: editingCostId || undefined
          }
        })
      });
      const result = await res.json();
      if (result.success) {
        alert(editingCostId ? '✅ Costo actualizado con éxito' : '✅ Costo guardado con éxito');
        handleCancelEditCost();
        fetchData();
      } else {
        alert('Error: ' + (result.message || result.error));
      }
    } catch (e) {
      alert('Error de red al guardar el costo');
    }
  };

  const handleDeleteCost = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este costo?')) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/costs/delete`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id })
      });
      const result = await res.json();
      if (result.success) {
        fetchData();
      }
    } catch (e) {
      alert('Error al eliminar');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-4">
        <RefreshCcw className="w-10 h-10 text-brand-primary animate-spin" />
        <p className="text-gray-500 font-medium">Cargando contabilidad en tiempo real...</p>
      </div>
    );
  }

  // Cálculos reactivos de deducción de salarios de asesores
  const defaultLastMonth = totals?.salaries_projection?.last_month_actual ?? 0;
  const defaultByRules = totals?.salaries_projection?.by_hours_rules ?? 0;
  const formatCompactCOP = (val: number) => {
    if (!val) return '$0';
    if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `$${Math.round(val / 1000)}k`;
    return `$${Math.round(val)}`;
  };
  
  const activeSalaryAmount = salariesMode === 'last_month' 
    ? defaultLastMonth 
    : salariesMode === 'rules' 
      ? defaultByRules 
      : customSalaryAmount;

  const fixedInfraMonthly = Number(totals?.fixed_infra_monthly ?? 2011000);
  const monthlyRefunds = Number(totals?.monthly_refunds ?? 0);
  const netProfitPostSalaries = (totals?.mensual_utilidad || 0) - fixedInfraMonthly - monthlyRefunds - (deductSalaries ? activeSalaryAmount : 0);
  const dailyProfitPostSalaries = netProfitPostSalaries / 30;
  const netMarginPostSalaries = (totals?.mensual_ingreso || 0) > 0 
    ? (netProfitPostSalaries / totals!.mensual_ingreso) * 100 
    : 0;

  // --- Agrupación dinámica, filtros por categoría y cálculo de selección múltiple ---
  const BACKEND_FAMILY_MAP: Record<string, string> = {
    'NETFLIX': 'NETFLIX (Base + Extra)',
    'NETFLIX EXTRA': 'NETFLIX (Base + Extra)',
    'APPLE ONE': 'APPLE (One + TV/Owner)',
    'APPLE TV': 'APPLE (One + TV/Owner)',
    'SPOTIFY': 'SPOTIFY (Normal + Owner)',
    'SPOTIFY OWNER': 'SPOTIFY (Normal + Owner)',
    'YOUTUBE': 'YOUTUBE (Normal + Owner)',
    'YOUTUBE OWNER': 'YOUTUBE (Normal + Owner)',
    'PLATZI': 'PLATZI (Full + Compartida)',
    'PLATZI COMPARTIDA': 'PLATZI (Full + Compartida)',
    'MICROSOFT': 'MICROSOFT (Normal + Compartida)',
    'MICROSOFT COMPARTIDA': 'MICROSOFT (Normal + Compartida)',
    'GEMINI': 'GEMINI (Normal + Compartida)',
    'GEMINI COMPARTIDA': 'GEMINI (Normal + Compartida)',
    'GEMINI ULTRA': 'GEMINI ULTRA (Familiar + Compartida)',
    'GEMINI ULTRA COMPARTIDA': 'GEMINI ULTRA (Familiar + Compartida)',
    'CLAUDE PERSONAL': 'CLAUDE PERSONAL (Web / API)'
  };

  const getPlatformMacroCategory = (platform: string) => {
    const p = String(platform || '').toUpperCase();
    if (/CLAUDE|GPT|CHATGPT|GEMINI|GAMMA/.test(p)) return '🤖 Inteligencia Artificial';
    if (/PLATZI|MICROSOFT|CANVA/.test(p)) return '🎓 Educación & Productividad';
    if (/NETFLIX|YOUTUBE|SPOTIFY|DISNEY|AMAZON|HBO|PARAMOUNT|CRUNCHY|VIX|APPLE|IPTV/.test(p)) return '🎬 Streaming & Música';
    return '📦 Otros';
  };

  const getPlatformBrandGroup = (platform: string) => {
    const p = String(platform || '').toUpperCase().trim();
    if (p.includes('CLAUDE')) return 'CLAUDE (Todos los Planes)';
    if (p.includes('GPT') || p.includes('CHATGPT')) return 'CHATGPT (Todos los Planes)';
    if (p.includes('YOUTUBE')) return 'YOUTUBE (Normal + Owner)';
    if (p.includes('NETFLIX')) return 'NETFLIX (Base + Extra)';
    if (p.includes('SPOTIFY')) return 'SPOTIFY (Normal + Owner)';
    if (p.includes('HBO')) return 'HBO (Base + Platino)';
    if (p.includes('PLATZI')) return 'PLATZI (Full + Compartida)';
    if (p.includes('APPLE')) return 'APPLE (One + TV)';
    if (p.includes('MICROSOFT')) return 'MICROSOFT (Normal + Compartida)';
    if (p.includes('GEMINI')) return 'GEMINI (Todos los Planes)';
    return p;
  };

  const matchesQuickFilter = (platform: string) => {
    const p = String(platform || '').toUpperCase();
    if (categoryFilter === 'ai') return /CLAUDE|GPT|CHATGPT|GEMINI|GAMMA/.test(p);
    if (categoryFilter === 'claude') return /CLAUDE/.test(p);
    if (categoryFilter === 'gpt') return /GPT|CHATGPT/.test(p);
    if (categoryFilter === 'gemini') return /GEMINI/.test(p);
    if (categoryFilter === 'streaming') return /NETFLIX|YOUTUBE|SPOTIFY|DISNEY|AMAZON|HBO|PARAMOUNT|CRUNCHY|VIX|APPLE|IPTV/.test(p);
    if (categoryFilter === 'edu') return /PLATZI|MICROSOFT|CANVA/.test(p);
    return true;
  };

  const normalizeAtomicRow = (row: any) => {
    const monthly_income = Number(row.monthly_income ?? row.monthly_client_income ?? ((row.ingreso_total || 0) * 30));
    const monthly_expense = Number(row.monthly_expense ?? row.monthly_inventory_cost ?? ((row.egreso_total || 0) * 30));
    const monthly_refunds = Number(row.monthly_refunds || 0);
    const monthly_refunds_count = Number(row.monthly_refunds_count || 0);
    const monthly_profit = Number(row.monthly_profit ?? (monthly_income - monthly_expense - monthly_refunds));
    const utilidad_total = Number(row.utilidad_total ?? ((monthly_profit) / 30));
    const accounts_needed = (row.is_implicit_cost || row.is_api_workspace)
      ? 0
      : Number(row.accounts_needed ?? Math.ceil((row.active_profiles || 0) / 5));
    return {
      ...row,
      platform: String(row.platform || '').toUpperCase().trim(),
      active_profiles: Number(row.active_profiles || 0),
      accounts_needed,
      monthly_income,
      monthly_expense,
      monthly_refunds,
      monthly_refunds_count,
      monthly_profit,
      utilidad_total,
      is_implicit_cost: Boolean(row.is_implicit_cost),
      is_api_workspace: Boolean(row.is_api_workspace),
      api_cost_usd: Number(row.api_cost_usd || 0),
      api_calls_count: Number(row.api_calls_count || 0)
    };
  };

  const searchClean = tableSearch.trim().toLowerCase();
  const isTableFiltered = categoryFilter !== 'all' || searchClean.length > 0;
  const atomicRows = rows.map(normalizeAtomicRow);
  const filteredAtomicRows = atomicRows.filter(r => {
    if (!matchesQuickFilter(r.platform)) return false;
    if (!searchClean) return true;
    const haystack = `${r.platform} ${getPlatformBrandGroup(r.platform)} ${getPlatformMacroCategory(r.platform)}`.toLowerCase();
    return haystack.includes(searchClean);
  });

  const buildGroupedItems = (sourceRows: any[], getGroupKey: (r: any) => string) => {
    const map: Record<string, any> = {};
    sourceRows.forEach(r => {
      const gKey = getGroupKey(r);
      if (!map[gKey]) {
        map[gKey] = {
          key: gKey,
          label: gKey,
          members: [],
          children: [],
          active_profiles: 0,
          accounts_needed: 0,
          monthly_income: 0,
          monthly_expense: 0,
          monthly_refunds: 0,
          monthly_refunds_count: 0,
          monthly_profit: 0,
          utilidad_total: 0,
          is_implicit_cost: true,
          is_api_workspace: false,
          api_cost_usd: 0,
          api_calls_count: 0
        };
      }
      const g = map[gKey];
      g.members.push(r.platform);
      g.children.push(r);
      g.active_profiles += r.active_profiles;
      g.accounts_needed += r.accounts_needed;
      g.monthly_income += r.monthly_income;
      g.monthly_expense += r.monthly_expense;
      g.monthly_refunds += r.monthly_refunds;
      g.monthly_refunds_count += r.monthly_refunds_count;
      g.monthly_profit += r.monthly_profit;
      g.utilidad_total += r.utilidad_total;
      if (!r.is_implicit_cost) g.is_implicit_cost = false;
      if (r.is_api_workspace) g.is_api_workspace = true;
      g.api_cost_usd += r.api_cost_usd;
      g.api_calls_count += r.api_calls_count;
    });

    return Object.values(map)
      .map(g => ({
        ...g,
        margin_pct: g.monthly_income > 0 ? (g.monthly_profit / g.monthly_income) * 100 : 0,
        indicador_gan: g.monthly_expense > 0
          ? (g.monthly_profit / g.monthly_expense) * 100
          : (g.monthly_income > 0 ? ((g.monthly_income - g.monthly_refunds) / g.monthly_income) * 100 : 0)
      }))
      .sort((a, b) => b.monthly_income - a.monthly_income);
  };

  let displayItems: any[] = [];
  if (excelGrouping === 'families' && !isTableFiltered && families.length > 0) {
    displayItems = families.map(f => {
      const normalizedChildren = Array.isArray(f.children) ? f.children.map(normalizeAtomicRow) : [];
      const famRefunds = Number(f.monthly_refunds || 0);
      const famProfit = Number(f.monthly_profit ?? (Number(f.monthly_income || 0) - Number(f.monthly_expense || 0) - famRefunds));
      return {
        key: f.family,
        label: f.family,
        members: Array.isArray(f.members) ? f.members : [f.family],
        children: normalizedChildren,
        active_profiles: Number(f.active_profiles || 0),
        accounts_needed: Number(f.accounts_needed || 0),
        monthly_income: Number(f.monthly_income || 0),
        monthly_expense: Number(f.monthly_expense || 0),
        monthly_refunds: famRefunds,
        monthly_refunds_count: Number(f.monthly_refunds_count || 0),
        monthly_profit: famProfit,
        utilidad_total: Number(f.utilidad_total || 0),
        margin_pct: Number(f.margin_pct || 0),
        indicador_gan: Number(f.indicador_gan || 0),
        is_implicit_cost: normalizedChildren.length > 0 && normalizedChildren.every((c: any) => c.is_implicit_cost),
        is_api_workspace: Boolean(f.is_api_workspace),
        api_cost_usd: Number(f.api_cost_usd || 0),
        api_calls_count: Number(f.api_calls_count || 0)
      };
    });
  } else if (excelGrouping === 'families') {
    displayItems = buildGroupedItems(filteredAtomicRows, r => BACKEND_FAMILY_MAP[r.platform] || r.platform);
  } else if (excelGrouping === 'brands') {
    displayItems = buildGroupedItems(filteredAtomicRows, r => getPlatformBrandGroup(r.platform));
  } else if (excelGrouping === 'categories') {
    displayItems = buildGroupedItems(filteredAtomicRows, r => getPlatformMacroCategory(r.platform));
  } else {
    displayItems = buildGroupedItems(filteredAtomicRows, r => r.platform);
  }

  const summarizeItems = (items: any[]) => {
    const acc = items.reduce(
      (s, it) => ({
        active_profiles: s.active_profiles + Number(it.active_profiles || 0),
        accounts_needed: s.accounts_needed + Number(it.accounts_needed || 0),
        monthly_income: s.monthly_income + Number(it.monthly_income || 0),
        monthly_expense: s.monthly_expense + Number(it.monthly_expense || 0),
        monthly_refunds: s.monthly_refunds + Number(it.monthly_refunds || 0),
        monthly_profit: s.monthly_profit + Number(it.monthly_profit || 0),
        utilidad_total: s.utilidad_total + Number(it.utilidad_total || 0)
      }),
      {
        active_profiles: 0,
        accounts_needed: 0,
        monthly_income: 0,
        monthly_expense: 0,
        monthly_refunds: 0,
        monthly_profit: 0,
        utilidad_total: 0
      }
    );
    return {
      ...acc,
      margin_pct: acc.monthly_income > 0 ? (acc.monthly_profit / acc.monthly_income) * 100 : 0
    };
  };

  const visibleTotals = summarizeItems(displayItems);
  const selectedItems = displayItems.filter(it => selectedKeys.includes(it.key));
  const selectedTotals = summarizeItems(selectedItems);
  const hasExpandableVisible = displayItems.some(it => it.children && it.children.length > 1);
  const allVisibleExpanded = hasExpandableVisible && displayItems.filter(it => it.children && it.children.length > 1).every(it => expandedGroups[it.key]);
  const allVisibleSelected = displayItems.length > 0 && displayItems.every(it => selectedKeys.includes(it.key));

  const handleGroupingChange = (mode: 'families' | 'brands' | 'categories' | 'platforms') => {
    setExcelGrouping(mode);
    setExpandedGroups({});
    setSelectedKeys([]);
  };

  const toggleGroupExpand = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleSelectKey = (key: string) => {
    setSelectedKeys(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(displayItems.map(it => it.key));
    }
  };

  const toggleExpandAllVisible = () => {
    if (allVisibleExpanded) {
      setExpandedGroups({});
    } else {
      const next: Record<string, boolean> = {};
      displayItems.forEach(it => {
        if (it.children && it.children.length > 1) next[it.key] = true;
      });
      setExpandedGroups(next);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold dark:text-white">Contabilidad y Configuración de Precios</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">Control de ingresos, costos operativos y precios de venta.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Botón interactivo para Deducir Salarios de Asesores */}
          <button
            onClick={() => setDeductSalaries(!deductSalaries)}
            className={`px-3 py-1.5 rounded-xl text-xxs font-extrabold flex items-center gap-1.5 transition-all border ${
              deductSalaries
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400 shadow-xs'
                : 'bg-gray-100 dark:bg-gray-750 border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700'
            }`}
            title="Evaluar cuánto te queda libre después de pagar salarios a asesores"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{deductSalaries ? '💼 Salarios Deducidos' : '💼 Deducir Salarios'}</span>
            <span className={`w-2 h-2 rounded-full ${deductSalaries ? 'bg-amber-500 animate-pulse' : 'bg-gray-400 dark:bg-gray-600'}`} />
          </button>

          {/* View mode toggle */}
          <div className="bg-gray-100 dark:bg-gray-750 p-1 rounded-xl flex flex-wrap gap-1">
            <button
              onClick={() => setViewMode('excel')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'excel'
                  ? 'bg-white dark:bg-gray-800 text-brand-primary shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              📊 Cartera Excel (Mensual / Inventario)
            </button>
            <button
              onClick={() => setViewMode('projections')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'projections'
                  ? 'bg-white dark:bg-gray-800 text-brand-primary shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              📈 Matriz Normalizada (Diaria)
            </button>
            <button
              onClick={() => setViewMode('real')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'real'
                  ? 'bg-white dark:bg-gray-800 text-brand-primary shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              💵 Flujo de Caja Real (Mes)
            </button>
            <button
              onClick={() => setViewMode('payments')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'payments'
                  ? 'bg-white dark:bg-gray-800 text-brand-primary shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              🔑 Pagos y Renovaciones (Llave)
            </button>
            <button
              onClick={() => setViewMode('refunds')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'refunds'
                  ? 'bg-white dark:bg-gray-800 text-rose-600 dark:text-rose-400 shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              💸 Reembolsos
            </button>
            <button
              onClick={() => setViewMode('saas')}
              className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                viewMode === 'saas'
                  ? 'bg-white dark:bg-gray-800 text-teal-600 dark:text-teal-400 shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
              }`}
            >
              🤖 Bots SaaS
            </button>
          </div>
          <button 
            onClick={fetchData}
            className="p-2 bg-gray-150 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-650 rounded-xl transition-all"
            title="Refrescar Datos"
          >
            <RefreshCcw className="w-4 h-4 dark:text-white" />
          </button>
        </div>
      </div>

      {viewMode === 'payments' && <ValidatedPaymentsTab />}
      {viewMode === 'refunds' && <RefundsTab adminPassword={adminPassword} onRefundChanged={fetchData} />}
      {viewMode === 'saas' && <SaasBotsAdminTab adminPassword={adminPassword} onBalanceChanged={fetchData} />}

      {viewMode !== 'payments' && viewMode !== 'refunds' && viewMode !== 'saas' && Array.isArray((realData as any)?.transactions) && (realData as any).transactions.length > 0 && (
        <details className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border dark:border-gray-700 p-4">
          <summary className="cursor-pointer font-bold text-sm text-gray-800 dark:text-gray-100 flex items-center justify-between">
            <span>Movimientos de Flujo de Caja del Mes ({(realData as any).transactions.length}) — Reclasificar / Anular</span>
            <span className="text-xs font-normal text-gray-500">Clic para desplegar</span>
          </summary>
          <div className="mt-3 overflow-x-auto max-h-80">
            <table className="w-full text-xs text-left">
              <thead className="text-gray-500 uppercase border-b dark:border-gray-700">
                <tr>
                  <th className="py-2 px-2">Fecha</th>
                  <th className="py-2 px-2">Tipo</th>
                  <th className="py-2 px-2">Plataforma</th>
                  <th className="py-2 px-2">Monto</th>
                  <th className="py-2 px-2">Descripción</th>
                  <th className="py-2 px-2 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-gray-700">
                {(realData as any).transactions.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="py-2 px-2 whitespace-nowrap">{String(tx.entry_date || '').slice(0, 10)}</td>
                    <td className="py-2 px-2 font-semibold">{tx.type === 'income' ? 'Ingreso' : 'Egreso'}</td>
                    <td className="py-2 px-2 font-bold">{tx.platform || 'OTROS'}</td>
                    <td className="py-2 px-2 font-mono">${Number(tx.amount || 0).toLocaleString()}</td>
                    <td className="py-2 px-2 max-w-md truncate" title={tx.description || ''}>{tx.description}</td>
                    <td className="py-2 px-2 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => handleReclassifyTransaction(tx)}
                        className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                      >
                        Reclasificar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTransaction(tx)}
                        className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
                      >
                        Anular
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {/* Totales Resumen - Cartera Excel (Mensual) */}
      {viewMode === 'excel' && totals && (
        <div className="space-y-4">
          <div className={`grid grid-cols-1 ${deductSalaries ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-6`}>
            {/* 1. Ingreso Total Cartera */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
              <span className="text-xs text-gray-400 font-semibold uppercase">Ingreso Total Cartera (Mensual)</span>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
                ${Math.round(totals.mensual_ingreso).toLocaleString()}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Equivalente Diario: ${Math.round(totals.ingreso_total).toLocaleString()} / día
              </div>
            </div>

            {/* 2. Egreso Total Cuentas Matriz */}
            <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
              <span className="text-xs text-gray-400 font-semibold uppercase">Egreso Cuentas Matriz (Mensual)</span>
              <div className="text-2xl font-bold text-red-650 dark:text-red-400 mt-1">
                ${Math.round(totals.mensual_egreso).toLocaleString()}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Costo Diario Inventario: ${Math.round(totals.egreso_total).toLocaleString()} / día
              </div>
            </div>

            {/* 3. Salarios Asesores (Solo visible cuando deductSalaries está activo) */}
            {deductSalaries && (
              <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-amber-300 dark:border-amber-800/60 relative overflow-hidden">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-bold uppercase flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Nómina Asesores
                  </span>
                  <button
                    onClick={() => setShowSalariesBreakdown(!showSalariesBreakdown)}
                    className="text-[10px] text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 font-semibold underline flex items-center gap-0.5"
                  >
                    <span>{showSalariesBreakdown ? 'Ocultar' : 'Ver Horas'}</span>
                    {showSalariesBreakdown ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                </div>
                <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                  -${Math.round(activeSalaryAmount).toLocaleString()}
                </div>
                {/* Selector rápido de método de cálculo de nómina */}
                <div className="flex items-center gap-1 mt-2.5">
                  <button
                    onClick={() => setSalariesMode('last_month')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                      salariesMode === 'last_month'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-500 hover:text-gray-700'
                    }`}
                    title={`Mes Anterior (${totals.salaries_projection?.last_month_label || 'prev'}) real en BD: $${Math.round(defaultLastMonth).toLocaleString('es-CO')} COP`}
                  >
                    Mes Ant. ({formatCompactCOP(defaultLastMonth)})
                  </button>
                  <button
                    onClick={() => setSalariesMode('rules')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                      salariesMode === 'rules'
                        ? 'bg-amber-500 text-white shadow-xs'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-500 hover:text-gray-700'
                    }`}
                    title={`Proyección mes actual según turnos de asesores activos: ~$${Math.round(defaultByRules).toLocaleString('es-CO')} COP`}
                  >
                    Regla Horas (~{formatCompactCOP(defaultByRules)})
                  </button>
                </div>
              </div>
            )}

            {/* 4. Utilidad Mensual Líquida (Para ti) */}
            <div className={`bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border ${
              deductSalaries 
                ? 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/20 dark:bg-emerald-950/10' 
                : 'dark:border-gray-700'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400 font-semibold uppercase">
                  {deductSalaries ? '✨ Te Queda a Ti (Líquido)' : 'Utilidad Mensual Neta (Inventario)'}
                </span>
                {deductSalaries && (
                  <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold rounded-full">
                    Post-Salarios
                  </span>
                )}
              </div>
              <div className={`text-2xl font-bold mt-1 ${deductSalaries ? 'text-emerald-600 dark:text-emerald-400' : 'text-brand-primary'}`}>
                ${Math.round(netProfitPostSalaries).toLocaleString()}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {deductSalaries ? (
                  <>
                    Margen Líquido: <strong className="text-emerald-600 dark:text-emerald-400">{netMarginPostSalaries.toFixed(1)}%</strong> | Diario Libre: <strong>${Math.round(dailyProfitPostSalaries).toLocaleString()} / día</strong>
                    {monthlyRefunds > 0 && (
                      <div className="text-[11px] text-rose-500 dark:text-rose-400 mt-0.5 font-medium">
                        Incluye -${Math.round(monthlyRefunds).toLocaleString()} de reembolsos del mes ({totals.monthly_refunds_count || 1})
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    Margen Neto: {totals.porcentaje_utilidad.toFixed(1)}% | Ganancia Diaria: ${Math.round(totals.utilidad_total).toLocaleString()} / día
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Desglose de Gastos Fijos y Obligaciones Empresariales */}
          {(() => {
            const infraItems = (totals.fixed_infra_items && totals.fixed_infra_items.length > 0)
              ? totals.fixed_infra_items
              : [
                  { key: 'deudas_proyectos', label: 'Amortización Deudas / Proyectos Sheerit', amount: 1500000 },
                  { key: 'manejo_empresarial_ccb', label: 'Manejo Empresarial y CCB', amount: 465000 },
                  { key: 'vps', label: 'Infraestructura VPS', amount: 20000 },
                  { key: 'deepseek', label: 'API Inteligencia Artificial', amount: 26000 }
                ];
            return (
              <div className="bg-slate-50/80 dark:bg-gray-800/70 border border-slate-200 dark:border-gray-700 rounded-2xl p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <span className="font-extrabold text-gray-800 dark:text-gray-100 flex items-center gap-1.5">
                    🏢 Gastos Fijos y Obligaciones Empresariales
                  </span>
                  <span className="font-mono font-black text-rose-600 dark:text-rose-400">
                    -${Math.round(fixedInfraMonthly).toLocaleString()} COP / mes
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {infraItems.map((it) => (
                    <div
                      key={it.key}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-gray-900/70 border border-slate-200 dark:border-gray-700 flex items-center gap-2 shadow-2xs"
                    >
                      <span className="text-gray-600 dark:text-gray-300 font-semibold">{it.label}:</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        -${Math.round(Number(it.amount || 0)).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Desglose desplegable de nómina de asesores */}
          {deductSalaries && showSalariesBreakdown && (
            <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-2xl p-4 text-xs animate-in slide-in-from-top-2 duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/60 dark:border-amber-900/40 pb-2 mb-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="font-bold text-amber-900 dark:text-amber-200">
                    Desglose de Nómina de Asesores ({totals.salaries_projection?.active_agents || 2} asesores en soporte)
                  </span>
                </div>
                <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                  Tarifa base soporte: <strong>${(totals.salaries_projection?.hourly_rate || 8333).toLocaleString()} COP / hora</strong>
                </span>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(totals.salaries_projection?.breakdown && totals.salaries_projection.breakdown.length > 0) ? (
                  totals.salaries_projection.breakdown.map((ag) => (
                    <div key={ag.agent_id} className="bg-white/80 dark:bg-gray-800/80 p-3 rounded-xl border border-amber-100 dark:border-gray-700">
                      <div className="flex items-center justify-between font-bold text-gray-800 dark:text-gray-100">
                        <span>{ag.fullname}</span>
                        <span className="text-amber-600 dark:text-amber-400">${Math.round(ag.monthly_total).toLocaleString()}</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1 flex justify-between">
                        <span>{ag.is_settled ? 'Liquidado / Adelantos' : `~${ag.weekly_hours} hrs/sem`}</span>
                        <span>~{ag.monthly_hours} hrs/mes</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded-xl border border-amber-100 dark:border-gray-700">
                      <div className="flex items-center justify-between font-bold text-gray-800 dark:text-gray-100">
                        <span>Carol Cubillos</span>
                        <span className="text-amber-600 dark:text-amber-400">~$1.237.450</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1 flex justify-between">
                        <span>~35 hrs/sem</span>
                        <span>~148 hrs/mes</span>
                      </div>
                    </div>
                    <div className="bg-white/80 dark:bg-gray-800/80 p-3 rounded-xl border border-amber-100 dark:border-gray-700">
                      <div className="flex items-center justify-between font-bold text-gray-800 dark:text-gray-100">
                        <span>Melissa</span>
                        <span className="text-amber-600 dark:text-amber-400">~$1.179.120</span>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1 flex justify-between">
                        <span>~33 hrs/sem</span>
                        <span>~141 hrs/mes</span>
                      </div>
                    </div>
                  </>
                )}
                <div className="bg-amber-100/60 dark:bg-amber-900/30 p-3 rounded-xl border border-amber-200 dark:border-amber-800/40 flex flex-col justify-between">
                  <div className="font-bold text-amber-900 dark:text-amber-200 flex justify-between">
                    <span>Total Nómina Proyectada</span>
                    <span>
                      ${Math.round(totals.salaries_projection?.projected_monthly || 0).toLocaleString()}
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-700 dark:text-amber-300">
                    Calculado en vivo desde MariaDB (turnos, liquidaciones y adelantos reales del mes).
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Totales Resumen - Normalizado Diario */}
      {viewMode === 'projections' && totals && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">Ingreso Diario (Normalizado)</span>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
              ${Math.round(totals.ingreso_total).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Proyección Mensual: ${Math.round(totals.mensual_ingreso).toLocaleString()}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">Egreso Diario (Normalizado)</span>
            <div className="text-2xl font-bold text-red-650 dark:text-red-400 mt-1">
              ${Math.round(totals.egreso_total).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Costo Mensual Estimado: ${Math.round(totals.mensual_egreso).toLocaleString()}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">
              {deductSalaries ? 'Utilidad Diaria Post-Salarios' : 'Utilidad Diaria (% Retorno)'}
            </span>
            <div className={`text-2xl font-bold mt-1 ${deductSalaries ? 'text-emerald-600 dark:text-emerald-400' : 'text-brand-primary'}`}>
              ${Math.round(deductSalaries ? dailyProfitPostSalaries : totals.utilidad_total).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              {deductSalaries ? (
                <>Margen: {netMarginPostSalaries.toFixed(1)}% | Mensual Post-Salarios: ${Math.round(netProfitPostSalaries).toLocaleString()}</>
              ) : (
                <>Margen Neto: {totals.porcentaje_utilidad.toFixed(1)}% | Mensual Proyectado: ${Math.round(totals.mensual_utilidad).toLocaleString()}</>
              )}
            </div>
          </div>
        </div>
      )}

      {viewMode === 'real' && realData && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">Ingresos Reales Cobrados (Mes)</span>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
              ${Math.round(realData.totals.income).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Ventas web cobradas + ingresos manuales
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">Egresos Reales Pagados (Mes)</span>
            <div className="text-2xl font-bold text-red-650 dark:text-red-400 mt-1">
              ${Math.round(realData.totals.expense).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Renovación de cuentas + gastos manuales
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <span className="text-xs text-gray-400 font-semibold uppercase">Flujo Neto / Utilidad Real</span>
            <div className={`text-2xl font-bold mt-1 ${realData.totals.profit >= 0 ? 'text-brand-primary' : 'text-red-500'}`}>
              ${Math.round(realData.totals.profit).toLocaleString()}
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Flujo de caja neto real acumulado del mes
            </div>
          </div>
        </div>
      )}

      {/* Alertas de Red Flags en Cuentas de Alto Costo ($100 USD / $200 USD) y Subplanes IA */}
      {(viewMode === 'excel' || viewMode === 'projections') && redFlags.length > 0 && (
        <div className="bg-rose-50/70 dark:bg-rose-950/20 rounded-2xl border border-rose-200 dark:border-rose-900/50 p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 bg-rose-600 text-white text-xs font-black rounded-lg uppercase tracking-wider animate-pulse">
                🚨 RED FLAGS ({redFlags.length})
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-rose-900 dark:text-rose-200">
                  Auditoría de Subplanes Claude & ChatGPT (Cuentas de $100 USD y $200 USD en Déficit / Sub-facturadas)
                </h3>
                <p className="text-xs text-rose-700 dark:text-rose-300/80">
                  Detecta cuentas matriz de alto valor donde el recaudo real de los clientes alojados no cubre el costo en dólares o tienen clientes de planes menores.
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase text-rose-500 block">Fuga Mensual Detectada</span>
              <span className="text-lg font-black text-rose-600 dark:text-rose-400">
                ${Math.round(redFlags.filter(f => f.net_balance < 0).reduce((s, f) => s + f.net_balance, 0)).toLocaleString()} COP/mes
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {redFlags.map((flag, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-rose-200 dark:border-rose-900/60 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-black uppercase text-gray-900 dark:text-white">
                      {flag.platform}
                    </span>
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full ${
                      flag.usd_tier === '$200 USD'
                        ? 'bg-rose-600 text-white'
                        : flag.usd_tier === '$100 USD'
                        ? 'bg-amber-500 text-white'
                        : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300'
                    }`}>
                      Costo: {flag.usd_tier}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-gray-500 dark:text-gray-400 mb-2 truncate" title={flag.email}>
                    📧 {flag.email} ({flag.occupied_slots}/{flag.total_slots} cupos)
                  </div>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-100 dark:border-rose-900/40 mb-3 leading-snug font-medium">
                    ⚠️ {flag.reason}
                  </p>

                  {/* Desglose de clientes alojados en la cuenta */}
                  <div className="space-y-1 mb-3 max-h-32 overflow-y-auto pr-1">
                    {flag.clients && flag.clients.map((cl: any, cIdx: number) => {
                      const isUnderpaid = cl.paid_amount < (flag.expected_slot_price - 6000);
                      return (
                        <div key={cIdx} className="flex items-center justify-between text-[11px] py-0.5 border-b border-gray-100 dark:border-gray-700/60 last:border-0">
                          <span className="truncate max-w-[140px] font-semibold text-gray-700 dark:text-gray-300">
                            #{cl.rowNumber} {cl.name}
                          </span>
                          <span className={`font-mono font-bold ${isUnderpaid ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            ${Math.round(cl.paid_amount).toLocaleString()} {isUnderpaid ? '⚠️' : '✓'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2.5 border-t dark:border-gray-700 grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div>
                    <span className="text-[9px] uppercase text-gray-400 block font-bold">Recaudo Real</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      ${Math.round(flag.real_monthly_income).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase text-gray-400 block font-bold">Costo Cuenta</span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      -${Math.round(flag.monthly_cost).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase text-gray-400 block font-bold">Balance Neto</span>
                    <span className={`font-black ${flag.net_balance < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600'}`}>
                      {flag.net_balance < 0 ? '' : '+'}${Math.round(flag.net_balance).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Table View */}
      {viewMode === 'excel' ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold dark:text-white text-sm">
                {excelGrouping === 'families'
                  ? 'Contabilidad por Familias Ligadas (Catálogo Vigente)'
                  : excelGrouping === 'brands'
                  ? 'Contabilidad Agrupada por Marca (Todo Claude, ChatGPT, YouTube, Platzi...)'
                  : excelGrouping === 'categories'
                  ? 'Contabilidad por Categoría (IAs, Streaming, Educación)'
                  : 'Contabilidad Desagrupada por Plan (Catálogo Vigente)'}
              </h3>
              <span className="text-xs text-gray-400">
                {excelGrouping === 'platforms'
                  ? 'Cada plan individual por separado (ej. Platzi vs Platzi Compartida, Claude Pro vs Max vs Ultra).'
                  : 'Haz clic en cualquier fila agrupada para desplegar sus subplanes, o marca casillas para sumar solo lo que quieras.'}
              </span>
            </div>
            <div className="bg-gray-100 dark:bg-gray-750 p-1 rounded-xl flex flex-wrap gap-1 self-start lg:self-auto">
              {[
                { id: 'families' as const, label: '🔗 Familias' },
                { id: 'brands' as const, label: '🏢 Por Marca' },
                { id: 'categories' as const, label: '🗂️ Por Categoría' },
                { id: 'platforms' as const, label: '📦 Desagrupado' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => handleGroupingChange(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xxs font-bold transition-all ${
                    excelGrouping === tab.id
                      ? 'bg-white dark:bg-gray-800 text-brand-primary shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Barra de Filtros Rápidos + Búsqueda */}
          <div className="px-6 py-3 bg-gray-50/70 dark:bg-gray-900/30 border-b dark:border-gray-700 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: 'Todas' },
                { id: 'ai' as const, label: '🤖 Todas las IAs' },
                { id: 'claude' as const, label: '🧠 Solo Claude' },
                { id: 'gpt' as const, label: '💬 Solo ChatGPT' },
                { id: 'gemini' as const, label: '✨ Solo Gemini' },
                { id: 'streaming' as const, label: '🎬 Streaming' },
                { id: 'edu' as const, label: '🎓 Platzi & Prod.' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => {
                    setCategoryFilter(f.id);
                    setSelectedKeys([]);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border ${
                    categoryFilter === f.id
                      ? 'bg-brand-primary text-white border-brand-primary shadow-xs'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-brand-primary/50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {hasExpandableVisible && (
                <button
                  onClick={toggleExpandAllVisible}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:text-brand-primary transition-all whitespace-nowrap"
                >
                  {allVisibleExpanded ? 'Contraer todo' : 'Desplegar todo'}
                </button>
              )}
              <div className="relative flex-1 md:w-56">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => {
                    setTableSearch(e.target.value);
                    setSelectedKeys([]);
                  }}
                  placeholder="Buscar plataforma..."
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs dark:text-white focus:ring-2 focus:ring-brand-primary/40 focus:outline-hidden"
                />
                {tableSearch && (
                  <button
                    onClick={() => setTableSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Resumen Dinámico de Selección Libre */}
          {selectedItems.length > 0 && (
            <div className="px-6 py-3 bg-indigo-50/90 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-800/60 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
                  🧮 Selección libre ({selectedItems.length}):
                </span>
                <div className="flex flex-wrap gap-1">
                  {selectedItems.slice(0, 6).map(it => (
                    <span key={it.key} className="text-[10px] px-2 py-0.5 rounded-full bg-white/80 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200 font-bold border border-indigo-200 dark:border-indigo-700">
                      {it.label}
                    </span>
                  ))}
                  {selectedItems.length > 6 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-200/70 dark:bg-indigo-800 text-indigo-800 dark:text-indigo-200 font-bold">
                      +{selectedItems.length - 6} más
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setSelectedKeys([])}
                  className="text-[11px] font-bold text-indigo-600 dark:text-indigo-300 hover:underline ml-1"
                >
                  Limpiar
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400 block font-bold">Cupos / Ctas</span>
                  <span className="font-bold dark:text-white">{selectedTotals.active_profiles} / {selectedTotals.accounts_needed}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400 block font-bold">Ingresos</span>
                  <span className="font-bold text-green-600 dark:text-green-400">${Math.round(selectedTotals.monthly_income).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400 block font-bold">Egresos</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">-${Math.round(selectedTotals.monthly_expense).toLocaleString()}</span>
                </div>
                {selectedTotals.monthly_refunds > 0 && (
                  <div>
                    <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400 block font-bold">Reembolsos</span>
                    <span className="font-bold text-rose-500">-${Math.round(selectedTotals.monthly_refunds).toLocaleString()}</span>
                  </div>
                )}
                <div>
                  <span className="text-[10px] uppercase text-gray-500 dark:text-gray-400 block font-bold">Margen</span>
                  <span className={`font-extrabold ${selectedTotals.margin_pct < 0 ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {selectedTotals.margin_pct.toFixed(1)}%
                  </span>
                </div>
                <div className="pl-2 border-l border-indigo-200 dark:border-indigo-700">
                  <span className="text-[10px] uppercase text-indigo-600 dark:text-indigo-300 block font-bold">Utilidad Selección</span>
                  <span className={`font-extrabold text-sm ${selectedTotals.monthly_profit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-brand-primary'}`}>
                    ${Math.round(selectedTotals.monthly_profit).toLocaleString()} / mes
                    <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-300 ml-1.5">
                      (${Math.round(selectedTotals.utilidad_total).toLocaleString()} / día)
                    </span>
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 font-bold text-gray-500 uppercase">
                  <th className="pl-4 pr-2 py-3 w-8 text-center">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="rounded border-gray-300 dark:border-gray-600 text-brand-primary focus:ring-brand-primary cursor-pointer"
                      title="Seleccionar o deseleccionar todas las filas visibles para sumar subtotal"
                    />
                  </th>
                  <th className="px-4 py-3">
                    {excelGrouping === 'platforms' ? 'Streaming' : excelGrouping === 'brands' ? 'Marca / Planes' : excelGrouping === 'categories' ? 'Categoría' : 'Familia / Streaming'}
                  </th>
                  <th className="px-6 py-3 text-center">Cupos Vendidos</th>
                  <th className="px-6 py-3 text-center">Cuentas Compradas</th>
                  <th className="px-6 py-3 text-right">Ingreso Mensual</th>
                  <th className="px-6 py-3 text-right">Egreso Cuentas (Mes)</th>
                  <th className="px-6 py-3 text-center">Margen %</th>
                  <th className="px-6 py-3 text-right">Utilidad Mensual</th>
                  <th className="px-6 py-3 text-right">Ganancia Diaria</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-gray-700 text-sm">
                {displayItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-8 text-center text-xs text-gray-400">
                      No hay plataformas que coincidan con el filtro o búsqueda actual.
                    </td>
                  </tr>
                ) : (
                  displayItems.map((item: any) => {
                    const isGroup = Array.isArray(item.children) && item.children.length > 1;
                    const isExpanded = Boolean(expandedGroups[item.key]);
                    const isSelected = selectedKeys.includes(item.key);
                    const marginColor =
                      item.margin_pct < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : item.margin_pct >= 25
                        ? 'text-green-500'
                        : 'text-yellow-500';
                    const isImplicitOnly = item.is_implicit_cost && !item.is_api_workspace && item.accounts_needed === 0;

                    return (
                      <React.Fragment key={item.key}>
                        <tr
                          onClick={() => isGroup && toggleGroupExpand(item.key)}
                          className={`text-xs transition-colors ${
                            isGroup ? 'cursor-pointer' : ''
                          } ${
                            isSelected
                              ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                              : 'hover:bg-gray-50/50 dark:hover:bg-gray-750/30'
                          }`}
                        >
                          <td
                            className="pl-4 pr-2 py-3.5 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectKey(item.key)}
                              className="rounded border-gray-300 dark:border-gray-600 text-brand-primary focus:ring-brand-primary cursor-pointer"
                              title="Marcar para sumar en la barra de selección"
                            />
                          </td>
                          <td className="px-4 py-3.5 font-bold dark:text-white uppercase">
                            <div className="flex items-center gap-1.5">
                              {isGroup ? (
                                isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-brand-primary shrink-0" />
                                ) : (
                                  <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                                )
                              ) : null}
                              <span>{item.label}</span>
                            </div>
                            {isGroup && (
                              <div className="flex flex-wrap gap-1 mt-1 pl-5">
                                {item.members.map((m: string, idxM: number) => (
                                  <span
                                    key={idxM}
                                    className="text-[9px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-semibold"
                                  >
                                    {m}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-center text-gray-500 font-semibold">{item.active_profiles}</td>
                          <td className="px-6 py-3.5 text-center text-indigo-400 font-bold">
                            {item.is_api_workspace && item.accounts_needed === 0 ? (
                              <span
                                className="text-[10px] px-2 py-0.5 bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded font-semibold"
                                title={`Costo implícito en suscripciones Claude Max/Ultra · Ref. uso: $${Number(item.api_cost_usd || 0).toFixed(2)} USD (${item.api_calls_count || 0} llamadas este mes)`}
                              >
                                0 (En Max/Ultra)
                              </span>
                            ) : isImplicitOnly ? (
                              <span className="text-[10px] px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded font-semibold" title="Costo de cuenta matriz ya incluido en el plan principal">
                                0 (En Matriz)
                              </span>
                            ) : (
                              item.accounts_needed
                            )}
                          </td>
                          <td className="px-6 py-3.5 text-right text-green-600 dark:text-green-400 font-semibold">
                            ${Math.round(item.monthly_income).toLocaleString()}
                          </td>
                          <td className="px-6 py-3.5 text-right text-red-650 dark:text-red-400 font-medium">
                            <div>${Math.round(item.monthly_expense).toLocaleString()}</div>
                            {item.is_api_workspace && item.api_cost_usd > 0 && (
                              <div className="text-[10px] text-gray-400 font-normal">
                                (Ref. tokens: ${Number(item.api_cost_usd).toFixed(2)} USD)
                              </div>
                            )}
                          </td>
                          <td className={`px-6 py-3.5 text-center font-bold ${marginColor}`}>
                            {isImplicitOnly && item.monthly_refunds === 0
                              ? '100% (Matriz)'
                              : `${Number(item.margin_pct || 0).toFixed(1)}%`}
                          </td>
                          <td className={`px-6 py-3.5 text-right font-bold ${item.monthly_profit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-brand-primary'}`}>
                            <div>${Math.round(item.monthly_profit).toLocaleString()}</div>
                            {item.monthly_refunds > 0 && (
                              <div className="text-[10px] text-rose-500 dark:text-rose-400 font-medium">
                                -${Math.round(item.monthly_refunds).toLocaleString()} reembolso{item.monthly_refunds_count > 1 ? `s (${item.monthly_refunds_count})` : ''}
                              </div>
                            )}
                          </td>
                          <td className={`px-6 py-3.5 text-right font-semibold ${item.utilidad_total < 0 ? 'text-rose-600 dark:text-rose-400' : 'dark:text-gray-300'}`}>
                            ${Math.round(item.utilidad_total).toLocaleString()} / día
                          </td>
                        </tr>
                        {isGroup && isExpanded && item.children.map((child: any, idxC: number) => {
                          const childMarginPct = child.monthly_income > 0 ? (child.monthly_profit / child.monthly_income) * 100 : 0;
                          const childImplicit = child.is_implicit_cost && !child.is_api_workspace;
                          return (
                            <tr key={`${item.key}::${child.platform}::${idxC}`} className="bg-gray-50/80 dark:bg-gray-900/40 text-[11px]">
                              <td className="pl-4 pr-2 py-2.5 text-center text-gray-400">↳</td>
                              <td className="px-4 py-2.5 pl-9 font-semibold text-gray-700 dark:text-gray-200 uppercase">
                                {child.platform}
                              </td>
                              <td className="px-6 py-2.5 text-center text-gray-500">{child.active_profiles}</td>
                              <td className="px-6 py-2.5 text-center text-indigo-400 font-semibold">
                                {child.is_api_workspace ? (
                                  <span className="text-[10px] px-1.5 py-0.5 bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded">
                                    0 (En Max/Ultra)
                                  </span>
                                ) : childImplicit || child.accounts_needed === 0 ? (
                                  <span className="text-[10px] px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded">
                                    0 (En Matriz)
                                  </span>
                                ) : (
                                  child.accounts_needed
                                )}
                              </td>
                              <td className="px-6 py-2.5 text-right text-green-600/90 dark:text-green-400/90 font-medium">
                                ${Math.round(child.monthly_income).toLocaleString()}
                              </td>
                              <td className="px-6 py-2.5 text-right text-red-600/90 dark:text-red-400/90 font-medium">
                                <div>${Math.round(child.monthly_expense).toLocaleString()}</div>
                                {child.is_api_workspace && child.api_cost_usd > 0 && (
                                  <div className="text-[9px] text-gray-400">
                                    (Ref. tokens: ${Number(child.api_cost_usd).toFixed(2)} USD)
                                  </div>
                                )}
                              </td>
                              <td className={`px-6 py-2.5 text-center font-semibold ${childMarginPct < 0 ? 'text-rose-500' : childMarginPct >= 25 ? 'text-green-500' : 'text-yellow-500'}`}>
                                {childImplicit && child.monthly_refunds === 0 ? '100% (Matriz)' : `${childMarginPct.toFixed(1)}%`}
                              </td>
                              <td className={`px-6 py-2.5 text-right font-bold ${child.monthly_profit < 0 ? 'text-rose-500' : 'text-brand-primary/90'}`}>
                                <div>${Math.round(child.monthly_profit).toLocaleString()}</div>
                                {child.monthly_refunds > 0 && (
                                  <div className="text-[9px] text-rose-500 font-medium">
                                    -${Math.round(child.monthly_refunds).toLocaleString()} reembolso
                                  </div>
                                )}
                              </td>
                              <td className={`px-6 py-2.5 text-right ${child.utilidad_total < 0 ? 'text-rose-500' : 'text-gray-500 dark:text-gray-400'}`}>
                                ${Math.round(child.utilidad_total).toLocaleString()} / día
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              {totals && (
                <tfoot>
                  <tr className="bg-gray-100 dark:bg-gray-900/60 font-bold border-t dark:border-gray-700 text-xs">
                    <td className="pl-4 pr-2 py-4" />
                    <td className="px-4 py-4 dark:text-white">
                      {isTableFiltered ? `SUBTOTAL FILTRADO (${displayItems.length})` : 'TOTALES CARTERA'}
                    </td>
                    <td className="px-6 py-4 text-center dark:text-white font-extrabold">
                      {visibleTotals.active_profiles} cupos
                    </td>
                    <td className="px-6 py-4 text-center text-indigo-400 font-extrabold">
                      {visibleTotals.accounts_needed} cuentas
                    </td>
                    <td className="px-6 py-4 text-right text-green-600 dark:text-green-400 font-extrabold">
                      ${Math.round(visibleTotals.monthly_income).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-right text-red-650 dark:text-red-400 font-extrabold">
                      ${Math.round(visibleTotals.monthly_expense).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-center text-brand-primary font-extrabold">
                      {visibleTotals.margin_pct.toFixed(1)}%
                    </td>
                    <td className="px-6 py-4 text-right text-brand-primary font-extrabold">
                      <div>${Math.round(visibleTotals.monthly_profit).toLocaleString()}</div>
                      {visibleTotals.monthly_refunds > 0 && (
                        <div className="text-[10px] text-rose-500 dark:text-rose-400 font-medium">
                          Reembolsos: -${Math.round(visibleTotals.monthly_refunds).toLocaleString()}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right text-brand-primary font-extrabold">
                      ${Math.round(visibleTotals.utilidad_total).toLocaleString()} / día
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : viewMode === 'projections' ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700">
            <h3 className="font-bold dark:text-white text-sm">Matriz de Contabilidad Diaria (Normalizada)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 font-bold text-gray-500 uppercase">
                  <th className="px-6 py-3">Streaming</th>
                  <th className="px-6 py-3 text-center">Cupos Activos</th>
                  <th className="px-6 py-3 text-right">Ingreso Diario</th>
                  <th className="px-6 py-3 text-center">Ganancia %</th>
                  <th className="px-6 py-3 text-right">Egreso Diario</th>
                  <th className="px-6 py-3 text-center">Egreso %</th>
                  <th className="px-6 py-3 text-center">Margen Utilidad</th>
                  <th className="px-6 py-3 text-right">Utilidad Diaria</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-gray-700 text-sm">
                {rows.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 text-xs">
                    <td className="px-6 py-3.5 font-bold dark:text-white uppercase">{row.platform}</td>
                    <td className="px-6 py-3.5 text-center text-gray-500">{row.active_profiles}</td>
                    <td className="px-6 py-3.5 text-right text-green-600 dark:text-green-400 font-semibold">
                      ${Math.round(row.ingreso_total).toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 text-center text-gray-500">{row.ganancia_porcentaje.toFixed(1)}%</td>
                    <td className="px-6 py-3.5 text-right text-red-650 dark:text-red-400">
                      ${Math.round(row.egreso_total).toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 text-center text-gray-500">{row.egreso_porcentaje.toFixed(1)}%</td>
                    <td className={`px-6 py-3.5 text-center font-bold ${row.indicador_gan >= 30 ? 'text-green-500' : 'text-yellow-500'}`}>
                      {(row as any).is_implicit_cost ? '100% (Matriz)' : `${row.indicador_gan.toFixed(0)}%`}
                    </td>
                    <td className="px-6 py-3.5 text-right font-bold dark:text-white">
                      ${Math.round(row.utilidad_total).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              {totals && (
                <tfoot>
                  <tr className="bg-gray-100 dark:bg-gray-900/60 font-bold border-t dark:border-gray-700 text-xs">
                    <td className="px-6 py-4 dark:text-white">TOTAL PROYECTADO</td>
                    <td className="px-6 py-4 text-center dark:text-white">
                      {rows.reduce((sum, r) => sum + r.active_profiles, 0)} cupos
                    </td>
                    <td className="px-6 py-4 text-right text-green-600 dark:text-green-400 font-extrabold">
                      ${Math.round(totals.ingreso_total).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-center">-</td>
                    <td className="px-6 py-4 text-right text-red-650 dark:text-red-400 font-extrabold">
                      ${Math.round(totals.egreso_total).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-center">-</td>
                    <td className="px-6 py-4 text-center text-brand-primary font-extrabold">
                      {totals.porcentaje_utilidad.toFixed(0)}%
                    </td>
                    <td className="px-6 py-4 text-right text-brand-primary font-extrabold">
                      ${Math.round(totals.utilidad_total).toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border dark:border-gray-700 overflow-hidden">
          <div className="px-6 py-4 border-b dark:border-gray-700">
            <h3 className="font-bold dark:text-white text-sm">Flujo de Caja Real Diario (Mensualizado)</h3>
          </div>
          <div className="overflow-x-auto max-h-[350px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-900/50 font-bold text-gray-500 uppercase sticky top-0">
                  <th className="px-6 py-3">Fecha</th>
                  <th className="px-6 py-3 text-right">Entradas Reales ($)</th>
                  <th className="px-6 py-3 text-right">Salidas Reales ($)</th>
                  <th className="px-6 py-3 text-right">Flujo Neto ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-gray-700 text-sm">
                {realData?.daily.filter(d => d.income > 0 || d.expense > 0).map((day, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 text-xs">
                    <td className="px-6 py-3.5 font-semibold dark:text-white">
                      {new Date(day.date).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-3.5 text-right text-green-600 dark:text-green-400 font-bold">
                      ${day.income.toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 text-right text-red-600 dark:text-red-400">
                      ${day.expense.toLocaleString()}
                    </td>
                    <td className={`px-6 py-3.5 text-right font-extrabold ${day.profit >= 0 ? 'text-brand-primary' : 'text-rose-500'}`}>
                      ${day.profit.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              {realData && (
                <tfoot>
                  <tr className="bg-gray-150 dark:bg-gray-900/60 font-bold border-t dark:border-gray-705 text-xs text-gray-800 dark:text-gray-250">
                    <td className="px-6 py-3.5 dark:text-white font-bold">TOTAL MENSUAL</td>
                    <td className="px-6 py-3.5 text-right text-green-650 dark:text-green-400 font-extrabold">
                      ${Math.round(realData.totals.income).toLocaleString()}
                    </td>
                    <td className="px-6 py-3.5 text-right text-red-650 dark:text-red-400 font-extrabold">
                      ${Math.round(realData.totals.expense).toLocaleString()}
                    </td>
                    <td className={`px-6 py-3.5 text-right font-extrabold ${realData.totals.profit >= 0 ? 'text-brand-primary' : 'text-rose-500'}`}>
                      ${Math.round(realData.totals.profit).toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-gray-100 dark:bg-gray-900/40 font-bold text-xxs uppercase tracking-wider text-gray-500 border-t dark:border-gray-750">
                    <td colSpan={3} className="px-6 py-3 text-right">Rentabilidad / Porcentaje Utilidad Real:</td>
                    <td className={`px-6 py-3 text-right font-extrabold ${realData.totals.profit >= 0 ? 'text-brand-primary' : 'text-rose-500'}`}>
                      {realData.totals.income > 0 ? ((realData.totals.profit / realData.totals.income) * 100).toFixed(1) : '0.0'}%
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
      {viewMode === 'real' && realData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Daily Trend Area Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
            <h3 className="font-bold dark:text-white text-sm mb-4 flex items-center">
              <TrendingUp className="w-4 h-4 mr-1.5 text-brand-primary" /> Tendencia de Flujo de Caja Diario
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={realData.daily} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#EF4444" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" className="dark:stroke-gray-700" />
                  <XAxis dataKey="date" tickFormatter={(val) => val.split('-')[2]} stroke="#9CA3AF" fontSize={10} />
                  <YAxis stroke="#9CA3AF" fontSize={10} />
                  <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Area type="monotone" dataKey="income" name="Entradas" stroke="#10B981" fillOpacity={1} fill="url(#colorIncome)" strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" name="Salidas" stroke="#EF4444" fillOpacity={1} fill="url(#colorExpense)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Platform Performance Breakdowns */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 flex flex-col justify-between">
            <div>
              <h3 className="font-bold dark:text-white text-sm mb-4">¿Qué plataforma da más y qué quita más?</h3>
              <div className="grid grid-cols-2 gap-6">
                {/* Income Breakdown */}
                <div>
                  <h4 className="text-2xs font-extrabold text-gray-400 uppercase mb-3 flex items-center">
                    <DollarSign className="w-3.5 h-3.5 text-green-500 mr-1" /> Mayores Ingresos
                  </h4>
                  <div className="space-y-2.5">
                    {realData.breakdown.income.slice(0, 5).map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs pb-1 border-b border-gray-50 dark:border-gray-700">
                        <span className="font-semibold text-gray-700 dark:text-gray-300 truncate max-w-[90px]">{item.name}</span>
                        <span className="text-green-600 dark:text-green-400 font-mono font-bold">${item.value.toLocaleString()}</span>
                      </div>
                    ))}
                    {realData.breakdown.income.length === 0 && <span className="text-xxs text-gray-400 italic">Sin ingresos</span>}
                  </div>
                </div>

                {/* Expense Breakdown */}
                <div>
                  <h4 className="text-2xs font-extrabold text-gray-400 uppercase mb-3 flex items-center">
                    <CreditCard className="w-3.5 h-3.5 text-red-500 mr-1" /> Mayores Egresos
                  </h4>
                  <div className="space-y-2.5">
                    {realData.breakdown.expense.slice(0, 5).map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs pb-1 border-b border-gray-50 dark:border-gray-700">
                        <span className="font-semibold text-gray-700 dark:text-gray-300 truncate max-w-[90px]">{item.name}</span>
                        <span className="text-red-500 dark:text-red-400 font-mono font-bold">${item.value.toLocaleString()}</span>
                      </div>
                    ))}
                    {realData.breakdown.expense.length === 0 && <span className="text-xxs text-gray-400 italic">Sin egresos</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Visual indicators */}
            <div className="mt-6 pt-4 border-t dark:border-gray-700 grid grid-cols-2 gap-4 text-center">
              <div className="bg-emerald-50 dark:bg-emerald-950/20 p-3.5 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                <span className="text-3xs font-extrabold text-emerald-800 dark:text-emerald-350 uppercase tracking-wider block">Producto Estrella (Inflow)</span>
                <div className="text-sm font-bold text-emerald-600 dark:text-emerald-405 mt-0.5 uppercase">
                  {realData.breakdown.income[0]?.name || 'N/A'}
                </div>
              </div>
              <div className="bg-rose-50 dark:bg-rose-950/20 p-3.5 rounded-xl border border-rose-100 dark:border-rose-900/30">
                <span className="text-3xs font-extrabold text-rose-800 dark:text-rose-350 uppercase tracking-wider block">Mayor Costo (Outflow)</span>
                <div className="text-sm font-bold text-rose-600 dark:text-rose-455 mt-0.5 uppercase">
                  {realData.breakdown.expense[0]?.name || 'N/A'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Prices Configurator */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
          <h3 className="font-bold dark:text-white text-sm mb-4">Configurar Precios de Venta</h3>
          <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
            {[...prices].sort((a, b) => String(a.platform || '').localeCompare(String(b.platform || ''))).map((p, index) => (
              <div key={index} className="flex items-center justify-between gap-4 p-2 bg-gray-50 dark:bg-gray-900/50 rounded-xl">
                <span className="font-bold text-xs uppercase dark:text-white">{p.platform}</span>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs">$</span>
                    <input
                      type="number"
                      value={editingPrice[p.platform] || 0}
                      onChange={(e) => setEditingPrice({ ...editingPrice, [p.platform]: parseFloat(e.target.value) })}
                      className="w-28 pl-6 pr-2 py-1.5 border rounded-lg text-xs dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                    />
                  </div>
                  <button
                    onClick={() => handleSavePrice(p.platform)}
                    className="p-2 bg-brand-primary text-white rounded-lg hover:bg-brand-dark transition-colors"
                  >
                    <Save className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Real Cash Flow Manual Registration */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700 h-fit">
          <h3 className="font-bold dark:text-white text-sm mb-4">Registrar Gasto o Ingreso Extra</h3>
          <form onSubmit={handleAddTransaction} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-2">Tipo</label>
                <select
                  value={newTransaction.type}
                  onChange={(e) => setNewTransaction({ ...newTransaction, type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl dark:bg-gray-700 dark:text-white dark:border-gray-600 text-xs"
                >
                  <option value="expense">Egreso / Gasto</option>
                  <option value="income">Ingreso</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-2">Plataforma (Opcional)</label>
                <input
                  type="text"
                  placeholder="ej. Netflix"
                  value={newTransaction.platform}
                  onChange={(e) => setNewTransaction({ ...newTransaction, platform: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl dark:bg-gray-700 dark:text-white dark:border-gray-600 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 mb-2">Monto ($)</label>
              <input
                type="number"
                required
                placeholder="Monto de la transacción"
                value={newTransaction.amount}
                onChange={(e) => setNewTransaction({ ...newTransaction, amount: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl dark:bg-gray-700 dark:text-white dark:border-gray-600 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-400 mb-2">Descripción</label>
              <textarea
                required
                placeholder="Detalle de la transacción"
                value={newTransaction.description}
                onChange={(e) => setNewTransaction({ ...newTransaction, description: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl dark:bg-gray-700 dark:text-white dark:border-gray-600 text-xs h-16"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-brand-primary hover:bg-brand-dark text-white font-bold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center"
            >
              <Plus className="w-4 h-4 mr-2" /> Registrar Transacción
            </button>
          </form>
        </div>
      </div>

      {/* Account Cost configurations */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="font-bold dark:text-white text-sm">Administrar Costos de Cuentas (Costo Real Operativo)</h3>
            <p className="text-xs text-gray-400">Edita o ingresa los costos exactos pagados a proveedores para cada plataforma matriz.</p>
          </div>
          {editingCostId && (
            <span className="px-2.5 py-1 bg-brand-primary/20 text-brand-primary text-xs font-bold rounded-lg border border-brand-primary/40">
              ✏️ Modo Edición Activo
            </span>
          )}
        </div>
        
        {/* Form to add/edit Cost */}
        <form 
          id="account-cost-form"
          onSubmit={handleAddCost} 
          className={`grid grid-cols-2 md:grid-cols-8 gap-3 mb-6 p-4 rounded-2xl border transition-all ${
            editingCostId 
              ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-brand-primary shadow-sm' 
              : 'bg-gray-50 dark:bg-gray-900/40 border-gray-200 dark:border-gray-700'
          }`}
        >
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Plataforma</label>
            <input
              type="text"
              required
              placeholder="NETFLIX, AMAZON, etc."
              value={newCost.platform}
              onChange={(e) => setNewCost({ ...newCost, platform: e.target.value.toUpperCase() })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white font-bold"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Correo/Cuenta (Opcional)</label>
            <input
              type="text"
              placeholder="Opcional o cuenta@correo.com"
              value={newCost.email}
              onChange={(e) => setNewCost({ ...newCost, email: e.target.value })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Costo Total ($)</label>
            <input
              type="number"
              required
              value={newCost.total_cost}
              onChange={(e) => setNewCost({ ...newCost, total_cost: parseFloat(e.target.value) || 0 })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white font-bold text-red-500"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Cupos / Perfiles</label>
            <input
              type="number"
              required
              value={newCost.profile_slots}
              onChange={(e) => setNewCost({ ...newCost, profile_slots: parseInt(e.target.value) || 1 })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Duración (Días)</label>
            <input
              type="number"
              required
              value={newCost.duration_days}
              onChange={(e) => setNewCost({ ...newCost, duration_days: parseInt(e.target.value) || 30 })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Vencimiento</label>
            <input
              type="date"
              value={newCost.expiration_date || ''}
              onChange={(e) => setNewCost({ ...newCost, expiration_date: e.target.value || null })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Proveedor</label>
            <input
              type="text"
              placeholder="Net, Directo..."
              value={newCost.provider || ''}
              onChange={(e) => setNewCost({ ...newCost, provider: e.target.value })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-2xs text-gray-400 uppercase font-bold mb-1">Método / Tarjeta</label>
            <input
              type="text"
              placeholder="Tarjeta temporal, CCV..."
              value={newCost.payment_method || ''}
              onChange={(e) => setNewCost({ ...newCost, payment_method: e.target.value })}
              className="w-full px-2 py-1.5 border rounded-lg text-xs dark:bg-gray-750 dark:text-white"
            />
          </div>
          <div className="col-span-2 md:col-span-1 flex flex-col justify-end gap-1">
            {editingCostId ? (
              <>
                <button
                  type="submit"
                  className="w-full bg-brand-primary hover:bg-brand-secondary text-white font-bold py-1.5 rounded-lg text-xs transition-colors"
                >
                  💾 Guardar
                </button>
                <button
                  type="button"
                  onClick={handleCancelEditCost}
                  className="w-full bg-gray-500 hover:bg-gray-600 text-white font-bold py-1 rounded-lg text-xxs transition-colors"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="submit"
                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-1.5 rounded-lg text-xs transition-colors"
              >
                + Agregar
              </button>
            )}
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-150 dark:bg-gray-900/60 font-bold text-gray-500 uppercase">
                <th className="px-3 py-2">Plataforma</th>
                <th className="px-3 py-2">Correo Cuenta</th>
                <th className="px-3 py-2">Proveedor</th>
                <th className="px-3 py-2">Costo Base</th>
                <th className="px-3 py-2">Cupos</th>
                <th className="px-3 py-2">Costo Perfil</th>
                <th className="px-3 py-2">Días</th>
                <th className="px-3 py-2">Vencimiento</th>
                <th className="px-3 py-2">Tarjeta / Método</th>
                <th className="px-3 py-2">Costo Diario</th>
                <th className="px-3 py-2 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-gray-700">
              {costs.map((cost, idx) => {
                const costPerProfile = cost.total_cost / (cost.profile_slots || 1);
                const dailyCost = costPerProfile / (cost.duration_days || 30);
                const isBeingEdited = editingCostId === cost.id;
                return (
                  <tr 
                    key={idx} 
                    className={`hover:bg-gray-50/50 dark:hover:bg-gray-750/30 transition-colors ${
                      isBeingEdited ? 'bg-indigo-50/60 dark:bg-indigo-950/40 font-semibold' : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-bold dark:text-white uppercase">{cost.platform}</td>
                    <td className="px-3 py-2 text-gray-400 font-mono">{cost.email}</td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 font-bold rounded-md">
                        {cost.provider || 'Directo'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-red-650 dark:text-red-400 font-semibold">
                      ${cost.total_cost.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-gray-500">{cost.profile_slots}</td>
                    <td className="px-3 py-2 text-gray-500">${costPerProfile.toFixed(0)}</td>
                    <td className="px-3 py-2 text-gray-500">{cost.duration_days} d</td>
                    <td className="px-3 py-2 text-gray-500 font-mono">
                      {cost.expiration_date ? new Date(cost.expiration_date).toISOString().slice(0, 10) : 'Sin vencimiento'}
                    </td>
                    <td className="px-3 py-2 text-gray-500">{cost.payment_method || 'N/A'}</td>
                    <td className="px-3 py-2 text-gray-500">${dailyCost.toFixed(1)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center justify-center space-x-1.5">
                        <button
                          onClick={() => handleEditCost(cost)}
                          className="p-1.5 text-blue-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors cursor-pointer"
                          title="Editar costo y valores"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => cost.id && handleDeleteCost(cost.id)}
                          className="p-1.5 text-red-500 hover:text-red-650 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar costo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Account Renewals and Exact Outflow Log */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border dark:border-gray-700">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <Receipt className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold dark:text-white text-base">Historial de Renovaciones y Salidas Reales de Cuentas Matriz</h3>
                <p className="text-xs text-gray-400">
                  Registro exacto de desembolsos a proveedores (Net, transferencias, tarjetas temporales) considerando promociones y alimentando la contabilidad real.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={renewalSearch}
                onChange={(e) => setRenewalSearch(e.target.value)}
                placeholder="Buscar correo, proveedor o asesor..."
                className="pl-8 pr-7 py-2 w-full sm:w-64 border rounded-xl dark:bg-gray-750 dark:text-white dark:border-gray-700 text-xs"
              />
              {renewalSearch && (
                <button
                  type="button"
                  onClick={() => setRenewalSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={renewalFilterPlat}
              onChange={(e) => setRenewalFilterPlat(e.target.value)}
              className="px-3 py-2 border rounded-xl dark:bg-gray-750 dark:text-white dark:border-gray-700 text-xs font-semibold"
            >
              <option value="">Todas las Plataformas</option>
              {Array.from(new Set(renewals.map(r => r.platform))).sort().map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowRenewalModal(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer ml-auto"
            >
              <Plus className="w-4 h-4" /> Registrar Pago de Renovación
            </button>
          </div>
        </div>

        {/* Resumen Métrico */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
          <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
            <span className="text-[11px] font-bold text-gray-400 uppercase">Total Renovaciones Registradas</span>
            <div className="text-xl font-black text-gray-800 dark:text-white mt-1">
              {filteredRenewals.length} desembolsos
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
            <span className="text-[11px] font-bold text-gray-400 uppercase">Total Salidas Pagadas (COP)</span>
            <div className="text-xl font-black text-rose-500 mt-1">
              ${filteredRenewals
                .reduce((acc, r) => acc + (parseFloat(r.amount_paid as any) || 0), 0)
                .toLocaleString()}
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
            <span className="text-[11px] font-bold text-gray-400 uppercase">Proveedores Identificados</span>
            <div className="text-xl font-black text-indigo-500 mt-1">
              {new Set(filteredRenewals.map(r => r.provider).filter(Boolean)).size} proveedores
            </div>
          </div>
        </div>

        {/* Tabla de Renovaciones */}
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-gray-150 dark:bg-gray-900/60 font-bold text-gray-500 uppercase sticky top-0">
                <th className="px-3.5 py-2.5">Fecha Pago</th>
                <th className="px-3.5 py-2.5">Plataforma</th>
                <th className="px-3.5 py-2.5">Correo Cuenta</th>
                <th className="px-3.5 py-2.5">Proveedor</th>
                <th className="px-3.5 py-2.5">Tarjeta / Método Pago</th>
                <th className="px-3.5 py-2.5 text-right">Monto Pagado ($)</th>
                <th className="px-3.5 py-2.5">Vencimiento Cuenta</th>
                <th className="px-3.5 py-2.5">Asesor</th>
                <th className="px-3.5 py-2.5 text-center">Flujo de Caja</th>
                <th className="px-3.5 py-2.5 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-gray-700">
              {filteredRenewals.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-gray-400 italic">
                    {renewals.length === 0
                      ? 'No hay renovaciones registradas todavía. Haz clic en "Registrar Pago de Renovación" para asentar el primer pago con tarjeta temporal y proveedor.'
                      : 'No se encontraron renovaciones que coincidan con la búsqueda o filtro aplicado.'}
                  </td>
                </tr>
              ) : (
                filteredRenewals
                  .map((ren) => (
                    <tr key={ren.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono text-gray-600 dark:text-gray-300">
                        {ren.renewal_date ? new Date(ren.renewal_date).toISOString().slice(0, 10) : 'N/A'}
                      </td>
                      <td className="px-3.5 py-2.5 font-bold dark:text-white uppercase">
                        <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-750 rounded-md">
                          {ren.platform}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-gray-500 dark:text-gray-400 font-mono">
                        {ren.account_email}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 font-bold rounded-md">
                          {ren.provider || 'Directo'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-gray-600 dark:text-gray-300">
                        <div className="flex flex-col gap-1">
                          <span>{ren.payment_method || 'Sin detalle'}</span>
                          {ren.has_virtual_card_details && (
                            revealedCardMap[ren.id] !== undefined ? (
                              <div className="p-2 rounded-lg bg-slate-900 text-emerald-300 font-mono text-[10px] whitespace-pre-wrap break-all border border-emerald-500/30 min-w-[200px]">
                                <div className="flex items-center justify-between gap-2 mb-1 pb-1 border-b border-slate-700 text-slate-300 font-sans">
                                  <span className="flex items-center gap-1 font-bold text-[10px] text-emerald-400">
                                    <Lock className="w-3 h-3" /> AES-256
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleCopyCard(ren.id, revealedCardMap[ren.id])}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white text-[9px] font-bold cursor-pointer"
                                      title="Copiar datos"
                                    >
                                      {copiedCardId === ren.id ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                                      {copiedCardId === ren.id ? 'Copiado' : 'Copiar'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleRevealCard(ren.id)}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[9px] font-bold cursor-pointer"
                                      title="Ocultar datos"
                                    >
                                      <EyeOff className="w-2.5 h-2.5" /> Ocultar
                                    </button>
                                  </div>
                                </div>
                                {revealedCardMap[ren.id]}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleToggleRevealCard(ren.id)}
                                disabled={loadingCardId === ren.id}
                                className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 dark:text-purple-300 border border-purple-200 dark:border-purple-700/50 text-[10px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                              >
                                <Lock className="w-2.5 h-2.5" />
                                <Eye className="w-2.5 h-2.5" />
                                {loadingCardId === ren.id ? 'Descifrando...' : 'Ver tarjeta'}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-black text-rose-500">
                        -${Math.round(ren.amount_paid).toLocaleString()}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        {ren.expiration_date ? new Date(ren.expiration_date).toISOString().slice(0, 10) : 'N/A'}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-750 text-gray-700 dark:text-gray-300 rounded-md font-semibold text-[11px]">
                          {ren.registered_by || 'N/A'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {ren.sync_to_cash_flow ? (
                          <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 text-[10px] font-bold rounded-full">
                            ✓ Asentado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-[10px] rounded-full">
                            No vinculado
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRenewal(ren.id)}
                          className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar registro y revertir flujo de caja"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Registrar Pago de Renovación de Cuenta */}
      {showRenewalModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-xl w-full border dark:border-gray-700 shadow-2xl p-6 relative">
            <button
              onClick={() => setShowRenewalModal(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-750 rounded-lg text-gray-400 dark:text-gray-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-base font-extrabold dark:text-white mb-1 flex items-center gap-2">
              <Receipt className="text-emerald-500 w-5 h-5" /> Registrar Pago de Renovación de Cuenta Matriz
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 leading-relaxed">
              Registra el desembolso exacto pagado al proveedor por la cuenta matriz, especificando tarjeta temporal y nueva fecha de vencimiento.
            </p>

            <form onSubmit={handleSaveRenewal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Plataforma */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Plataforma Streaming *
                  </label>
                  <input
                    type="text"
                    required
                    list="plat-list-options"
                    placeholder="Ej. NETFLIX, AMAZON..."
                    value={newRenewal.platform}
                    onChange={(e) => {
                      const plat = e.target.value.toUpperCase();
                      const platKey = plat.trim();
                      const matchedCost = costs.find(c => String(c.platform || '').trim().toUpperCase() === platKey);
                      const cleanCost = matchedCost ? Math.round(Number(matchedCost.total_cost) || 0) : 0;
                      setNewRenewal({
                        ...newRenewal,
                        platform: plat,
                        amount_paid: matchedCost && cleanCost > 0 && !newRenewal.amount_paid ? String(cleanCost) : newRenewal.amount_paid,
                        profile_slots: matchedCost ? matchedCost.profile_slots : newRenewal.profile_slots
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700 font-bold"
                  />
                  <datalist id="plat-list-options">
                    {Array.from(new Set(costs.map(c => c.platform))).map(p => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>

                {/* Correo Cuenta Matriz */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Correo Cuenta Matriz *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="correo@proveedor.com"
                    value={newRenewal.account_email}
                    onChange={(e) => setNewRenewal({ ...newRenewal, account_email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Proveedor */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Proveedor (Separado) *
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Net, Miguel Botero, Transferencia, Directo"
                    value={newRenewal.provider}
                    onChange={(e) => setNewRenewal({ ...newRenewal, provider: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700 font-semibold"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {['Net', 'Directo', 'Transferencia', 'Miguel Botero', 'Nu', 'Digicolx'].map(chip => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setNewRenewal({ ...newRenewal, provider: chip })}
                        className="px-2 py-0.5 text-3xs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 rounded text-gray-600 dark:text-gray-300 cursor-pointer"
                      >
                        +{chip}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Método de Pago / Tarjeta Temporal */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Método / Tarjeta Temporal (CCV, Fecha) *
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Nu - New Generation 2 / Mastercard 6833 CCV 791 exp 08/28"
                    value={newRenewal.payment_method}
                    onChange={(e) => setNewRenewal({ ...newRenewal, payment_method: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {['Nu - New Generation 2', 'NU mastercard', 'Tarjeta Virtual', 'Transferencia Bancaria', 'Nequi', 'PIN / Tarjeta de regalo (Código)', 'PIN Netflix'].map(chip => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setNewRenewal({ ...newRenewal, payment_method: chip })}
                        className={`px-2 py-0.5 text-3xs font-bold rounded cursor-pointer transition-colors ${
                          newRenewal.payment_method === chip
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300'
                        }`}
                      >
                        +{chip}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] text-gray-400 mt-1 block">
                    Aquí se guarda la referencia visible (ej. franquicia y últimos 4 dígitos). Se sincroniza con Excel Online.
                  </span>
                </div>
              </div>

              {/* Datos completos tarjeta virtual (opcional, cifrado AES-256-GCM) */}
              <div className="bg-purple-50/40 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-800/40 rounded-xl p-3">
                <label className="flex items-center gap-1.5 text-2xs font-bold text-purple-700 dark:text-purple-300 uppercase mb-1">
                  <Lock className="w-3 h-3" /> Datos tarjeta virtual (cifrado AES-256) — Opcional
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Titular, número completo, vence MM/AA, CVC (solo se guarda cifrado en MariaDB para soportes; nunca va a Excel)"
                  value={newRenewal.virtual_card_details}
                  onChange={(e) => setNewRenewal({ ...newRenewal, virtual_card_details: e.target.value })}
                  className="w-full px-3 py-2 border border-purple-200 dark:border-purple-800/60 rounded-xl text-xs font-mono dark:bg-gray-800 dark:text-white resize-y"
                />
                <span className="text-[10px] text-purple-600/80 dark:text-purple-300/70 mt-1 block">
                  Protegido con cifrado AES-256-GCM en MariaDB. Nunca se escribe en Excel Online ni en el flujo de caja.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Monto Real Pagado */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Monto Real Pagado ($ COP) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="Ej. 74900 (sin puntos ni comas)"
                    value={newRenewal.amount_paid}
                    onChange={(e) => setNewRenewal({ ...newRenewal, amount_paid: e.target.value.replace(/[^\d]/g, '') })}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700 font-black text-rose-500"
                  />
                  <span className="text-[10px] text-gray-400 mt-1 block">
                    Precio exacto con o sin promoción.
                  </span>
                </div>

                {/* Fecha del Pago / Renovación */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Fecha de Pago *
                  </label>
                  <input
                    type="date"
                    required
                    value={newRenewal.renewal_date}
                    onChange={(e) => {
                      const payDate = e.target.value;
                      const d = new Date(payDate);
                      d.setDate(d.getDate() + (newRenewal.duration_days || 30));
                      setNewRenewal({
                        ...newRenewal,
                        renewal_date: payDate,
                        expiration_date: d.toISOString().slice(0, 10)
                      });
                    }}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700"
                  />
                </div>

                {/* Nueva Fecha de Vencimiento */}
                <div>
                  <label className="block text-2xs font-bold text-gray-500 uppercase mb-1">
                    Nuevo Vencimiento Cuenta *
                  </label>
                  <input
                    type="date"
                    required
                    value={newRenewal.expiration_date}
                    onChange={(e) => setNewRenewal({ ...newRenewal, expiration_date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs dark:bg-gray-750 dark:text-white dark:border-gray-700 font-bold text-emerald-600 dark:text-emerald-400"
                  />
                </div>
              </div>

              {/* Sincronización Automática Total (Sin checkboxes innecesarios) */}
              <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-xl border border-emerald-500/30 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300 font-semibold">
                <span>⚡ Salida de caja y vencimiento en Excel Online actualizados automáticamente al confirmar.</span>
                <span className="text-[10px] bg-emerald-600 text-white font-black px-2 py-0.5 rounded-full uppercase">
                  Automático
                </span>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRenewalModal(false)}
                  className="px-4 py-2 border dark:border-gray-700 rounded-xl text-xs font-bold text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingRenewal}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submittingRenewal ? 'Guardando Renovación...' : '💾 Confirmar y Asentar Renovación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
