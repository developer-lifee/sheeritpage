import React, { useState, useEffect } from 'react';
import { Clock, User, Plus, Trash2, Save, RefreshCw, AlertTriangle, CheckCircle, Calendar, Users, X, ChevronLeft, ChevronRight, Lock, DollarSign, Gift, Settings, ShieldAlert, FileText, Printer, Award, History, Copy, Zap, Info, Unlock, Activity } from 'lucide-react';
import { isDemoMode, DEMO_AGENTS, DEMO_SCHEDULES, DEMO_PAYROLL } from '../utils/demoMode';
import { EmploymentCertificateModal, CertificateEmployeeOption } from './EmploymentCertificateModal';
import { MyPayslipView } from './MyPayslipView';

interface Agent {
  id: number;
  username: string;
  fullname: string;
  email: string;
  role: string;
  status: string;
  exclude_from_payroll?: boolean;
  max_weekly_hours?: number;
}

interface ScheduleSlot {
  day_of_week: number;
  start_time: string;
  end_time: string;
  break_type?: 'none' | 'break_30' | 'lunch_60';
  break_start?: string;
}

interface PayrollAgent {
  agent_id: number;
  fullname: string;
  email: string;
  role: string;
  contract_status?: string;
  start_date?: string;
  end_date?: string;
  total_hours: number;
  trial_hours?: number;
  normal_hours?: number;
  trial_hours_target?: number;
  trial_hours_left?: number;
  total_hist_trial?: number;
  hourly_rate: number;
  trial_hourly_rate?: number;
  bonuses: Array<{ id: number; amount: number; reason: string; bonus_month: string }>;
  total_bonuses: number;
  total_payment: number;
  exclude_from_payroll?: boolean;
  status: 'draft' | 'paid';
}

interface PayrollHistoryRecord {
  id: number;
  agent_id: number;
  fullname: string;
  email: string;
  role?: string;
  current_role?: string;
  payroll_month: string;
  start_date: string;
  end_date: string;
  total_hours: number;
  trial_hours: number;
  normal_hours: number;
  hourly_rate: number;
  total_bonuses: number;
  total_payment: number;
  period_label: string;
  status: string;
  created_at: string;
}

export const calculateSlotHours = (slot: { start_time: string; end_time: string; break_type?: string }) => {
  if (!slot.start_time || !slot.end_time) return 0;
  const [sh, sm] = slot.start_time.split(':').map(Number);
  const [eh, em] = slot.end_time.split(':').map(Number);
  const diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff <= 0) return 0;
  let hours = diff / 60;
  if (slot.break_type === 'break_30') {
    hours = Math.max(0, hours - 0.5);
  } else if (slot.break_type === 'lunch_60') {
    hours = Math.max(0, hours - 1.0);
  } else if (slot.break_type === 'lunch_120') {
    hours = Math.max(0, hours - 2.0);
  }
  return hours;
};

const DAYS_OF_WEEK = [
  { value: 1, label: 'Lunes' },
  { value: 2, label: 'Martes' },
  { value: 3, label: 'Miércoles' },
  { value: 4, label: 'Jueves' },
  { value: 5, label: 'Viernes' },
  { value: 6, label: 'Sábado' },
  { value: 0, label: 'Domingo' }
];

interface AgentScheduleViewProps {
  agentEmail: string;
  role: string;
}

// Helpers for dates
const getMondayOfDate = (d: Date) => {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff));
};

const formatDateYMD = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getDayDateLabel = (mondayDate: Date, dayOfWeek: number) => {
  const d = new Date(mondayDate);
  const offset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  d.setDate(d.getDate() + offset);
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
  return d.toLocaleDateString('es-ES', options);
};

const sanitizeTimeForInput = (t?: string) => {
  if (!t) return '';
  if (t === '24:00') return '23:59';
  return t;
};

const generateTimeOptions = () => {
  const options = [];
  for (let h = 0; h < 24; h++) {
    const hStr = String(h).padStart(2, '0');
    options.push(`${hStr}:00`);
    options.push(`${hStr}:30`);
  }
  options.push("24:00");
  return options;
};

const getBreakStartOptions = (startTime: string, endTime: string, breakType: string) => {
  if (!startTime || !endTime || !breakType || breakType === 'none') return [];
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const duration = breakType === 'break_30' ? 30 : (breakType === 'lunch_120' ? 120 : 60);
  
  // Care for mental health: break must start at least 90 minutes after start_time
  // and must end at least 90 minutes before end_time.
  const buffer = 90; 
  const minStart = startMin + buffer;
  const maxStart = endMin - duration - buffer;
  
  const options = [];
  for (let m = minStart; m <= maxStart; m += 30) {
    const h = Math.floor(m / 60);
    const min = m % 60;
    const timeStr = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    options.push(timeStr);
  }
  return options;
};

interface AgentScheduleViewProps {
  agentEmail: string;
  role: string;
  activeMainTab?: 'calendar' | 'payroll';
  setActiveMainTab?: (tab: 'calendar' | 'payroll') => void;
  externalQueryDate?: string;
  onClearExternalQueryDate?: () => void;
}

export const AgentScheduleView: React.FC<AgentScheduleViewProps> = ({
  agentEmail,
  role,
  activeMainTab: externalActiveMainTab,
  setActiveMainTab: externalSetActiveMainTab,
  externalQueryDate,
  onClearExternalQueryDate
}) => {
  // Check if current user is Esteban
  const isEsteban = agentEmail.trim().toLowerCase() === 'estebanavila182@outlook.com';
  const isAdminOrSupervisor = isEsteban || role === 'admin' || role === 'supervisor';

  const [internalActiveMainTab, internalSetActiveMainTab] = useState<'calendar' | 'payroll'>('calendar');
  const activeMainTab = externalActiveMainTab !== undefined ? externalActiveMainTab : internalActiveMainTab;
  const setActiveMainTab = externalSetActiveMainTab !== undefined ? externalSetActiveMainTab : internalSetActiveMainTab;
  const [agents, setAgents] = useState<Agent[]>([]);
  const [allSchedules, setAllSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Single-Day Date Query Modal State ("¿Quién estuvo el X día?")
  const [dateQueryModalOpen, setDateQueryModalOpen] = useState(false);
  const [queryDateStr, setQueryDateStr] = useState<string>('2026-07-15');
  const [queryIncludeTerminated, setQueryIncludeTerminated] = useState<boolean>(true);
  const [queryDateSchedules, setQueryDateSchedules] = useState<any[]>([]);
  const [queryDateSchedulesLoading, setQueryDateSchedulesLoading] = useState(false);

  useEffect(() => {
    if (externalQueryDate) {
      setQueryDateStr(externalQueryDate);
      setDateQueryModalOpen(true);
      if (onClearExternalQueryDate) {
        onClearExternalQueryDate();
      }
    }
  }, [externalQueryDate]);

  useEffect(() => {
    if (!dateQueryModalOpen || !queryDateStr) return;

    const parts = queryDateStr.split('-').map(Number);
    const targetDate = new Date(parts[0], parts[1] - 1, parts[2]);
    const mondayDate = getMondayOfDate(targetDate);
    const targetWeekStart = formatDateYMD(mondayDate);

    const fetchQueryDateSchedules = async () => {
      setQueryDateSchedulesLoading(true);
      const apiUrl = getApiUrl();
      try {
        const res = await fetch(`${apiUrl}/api/admin/agents/schedules/all?week_start=${targetWeekStart}`);
        const data = await res.json();
        if (data.success && Array.isArray(data.schedules)) {
          setQueryDateSchedules(data.schedules);
        } else {
          setQueryDateSchedules([]);
        }
      } catch (err) {
        console.error("Error fetching schedules for query date:", err);
        setQueryDateSchedules([]);
      } finally {
        setQueryDateSchedulesLoading(false);
      }
    };

    fetchQueryDateSchedules();
  }, [dateQueryModalOpen, queryDateStr]);

  const getAgentsStatusForDate = (targetDateYMD: string) => {
    if (!targetDateYMD) return { dayLabel: '', targetDateYMD: '', results: [] };
    const parts = targetDateYMD.split('-').map(Number);
    const targetDate = new Date(parts[0], parts[1] - 1, parts[2]);
    const dayOfWeek = targetDate.getDay(); // 0-6 (0=Domingo, 1=Lunes...)
    const dayObj = DAYS_OF_WEEK.find(d => d.value === dayOfWeek) || { label: 'Día', value: dayOfWeek };

    const activeSchedulePool = queryDateSchedules.length > 0 ? queryDateSchedules : allSchedules;

    const results = agents.map(agent => {
      const emailLower = agent.email.toLowerCase();
      const isCurrentlyInactive = agent.status === 'inactive';
      
      let statusType: 'active' | 'terminated_later' | 'inactive' = 'active';
      let statusLabel = '✅ Contrato Activo';
      let statusBadgeClass = 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30';

      if (isCurrentlyInactive) {
        statusType = 'terminated_later';
        statusLabel = '⚠️ Contrato Finalizado Posteriormente (Presente en la fecha)';
        statusBadgeClass = 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40 shadow-xs';
      }

      // Find slots assigned for this day_of_week from the specific target week's schedule
      const slots = activeSchedulePool.filter((s: any) => s.email.toLowerCase() === emailLower && s.day_of_week === dayOfWeek);
      
      let totalNetHours = 0;
      slots.forEach(slot => {
        totalNetHours += calculateSlotHours(slot);
      });

      const isTrial = agent.role === 'trial';
      const rate = isTrial ? trialHourlyRate : hourlyRate;
      const dailyEstEarnings = agent.exclude_from_payroll ? 0 : totalNetHours * rate;

      return {
        agent,
        statusType,
        statusLabel,
        statusBadgeClass,
        slots,
        totalNetHours,
        rate,
        dailyEstEarnings,
        dayLabel: dayObj.label
      };
    }).filter(item => {
      if (!queryIncludeTerminated && item.statusType === 'terminated_later') {
        return false;
      }
      return true;
    });

    return { dayLabel: dayObj.label, targetDateYMD, results };
  };

  // Helper: Restricción de 15 Días Máximo de Anticipación para Equidad
  const isDateBeyond15DaysLimit = (targetDate: Date) => {
    if (isTemplateMode) return false;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    const diffMs = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays > 15;
  };
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Admin Config State (Only for Esteban)
  const [hourlyRate, setHourlyRate] = useState<number>(8333);
  const [trialHourlyRate, setTrialHourlyRate] = useState<number>(5000);
  const [trialHoursTarget, setTrialHoursTarget] = useState<number>(80);
  const [allowOvertime, setAllowOvertime] = useState<boolean>(true);
  const [maxHoursLimit, setMaxHoursLimit] = useState<number>(10);
  const [maxGroupHoursLimit, setMaxGroupHoursLimit] = useState<number>(10);
  const [shiftStartLimit, setShiftStartLimit] = useState<string>('08:00');
  const [shiftEndLimit, setShiftEndLimit] = useState<string>('22:00');
  const [whatsappContactNumber, setWhatsappContactNumber] = useState<string>('573118587974');
  const [updatingConfig, setUpdatingConfig] = useState(false);
  
  // Week Pager State
  const [currentWeekDate, setCurrentWeekDate] = useState<Date>(getMondayOfDate(new Date()));
  const [isTemplateMode, setIsTemplateMode] = useState(false);

  // Modal Editing States
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [editingDay, setEditingDay] = useState<{ value: number; label: string } | null>(null);
  const [editingSlots, setEditingSlots] = useState<ScheduleSlot[]>([]);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalSaving, setModalSaving] = useState(false);

  // Modal de solicitud de aprobación (<24h) con motivo obligatorio y aviso de duplicado
  const [approvalModal, setApprovalModal] = useState<{
    open: boolean;
    mode: 'reason' | 'duplicate' | 'sent';
    payload: any;
    nearTermDays: string[];
    changes: string[];
    message: string;
    requestId?: number;
    onDone?: () => void;
  } | null>(null);
  const [approvalReason, setApprovalReason] = useState('');
  const [approvalError, setApprovalError] = useState('');
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);

  const openApprovalModal = (dataSave: any, payload: any, onDone?: () => void) => {
    setApprovalReason('');
    setApprovalError('');
    setApprovalModal({
      open: true,
      mode: dataSave.duplicate ? 'duplicate' : (dataSave.requiresReason ? 'reason' : 'sent'),
      payload,
      nearTermDays: Array.isArray(dataSave.nearTermDays) ? dataSave.nearTermDays : [],
      changes: Array.isArray(dataSave.changes) ? dataSave.changes : [],
      message: dataSave.message || 'Este cambio requiere aprobación de Esteban por realizarse con menos de 24 horas de anticipación.',
      requestId: dataSave.requestId,
      onDone
    });
  };

  const handleSubmitApprovalWithReason = async () => {
    if (!approvalModal) return;
    const reason = approvalReason.trim();
    if (reason.length < 5) {
      setApprovalError('Escribe brevemente la razón del cambio o cancelación (mínimo 5 caracteres).');
      return;
    }
    setApprovalSubmitting(true);
    setApprovalError('');
    try {
      const apiUrl = getApiUrl();
      const resSave = await fetch(`${apiUrl}/api/admin/agents/schedule/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...approvalModal.payload,
          change_reason: reason
        })
      });
      const dataSave = await resSave.json().catch(() => ({}));
      if (dataSave.duplicate) {
        setApprovalModal({
          ...approvalModal,
          mode: 'duplicate',
          requestId: dataSave.requestId,
          message: dataSave.message || 'Ya enviaste una solicitud pendiente para este cambio. Comunícate directamente con Esteban.'
        });
        return;
      }
      if (dataSave.success && dataSave.requiresApproval) {
        setApprovalModal({
          ...approvalModal,
          mode: 'sent',
          requestId: dataSave.requestId,
          message: dataSave.message || 'Solicitud enviada a Esteban con tu motivo.'
        });
        if (approvalModal.onDone) approvalModal.onDone();
        fetchAllSchedules();
        fetchPayrollData();
        return;
      }
      setApprovalError(dataSave.message || 'No se pudo enviar la solicitud.');
    } catch (err) {
      console.error('Error submitting <24h reason:', err);
      setApprovalError('Error de conexión al enviar la solicitud.');
    } finally {
      setApprovalSubmitting(false);
    }
  };

  // Payroll & Cutoff States (Only for Esteban)
  const [selectedPeriodMode, setSelectedPeriodMode] = useState<'month' | 'range'>('month');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });
  const [payrollList, setPayrollList] = useState<PayrollAgent[]>([]);
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [bonusModalOpen, setBonusModalOpen] = useState(false);
  const [bonusAgent, setBonusAgent] = useState<PayrollAgent | null>(null);
  const [editingBonusId, setEditingBonusId] = useState<number | null>(null);
  const [bonusType, setBonusType] = useState<'bonus' | 'advance'>('advance');
  const [bonusAmount, setBonusAmount] = useState<string>('');
  const [bonusReason, setBonusReason] = useState<string>('');
  const [advanceChargeCommission, setAdvanceChargeCommission] = useState<boolean>(false);
  const [advanceCommissionAmount, setAdvanceCommissionAmount] = useState<string>('10000');
  const [bonusSaving, setBonusSaving] = useState(false);

  // Bonus Edit History Modal State (Only for Esteban)
  const [bonusHistoryModalOpen, setBonusHistoryModalOpen] = useState<boolean>(false);
  const [selectedBonusHistory, setSelectedBonusHistory] = useState<any[]>([]);
  const [selectedBonusHistoryLoading, setSelectedBonusHistoryLoading] = useState<boolean>(false);
  const [selectedBonusInfo, setSelectedBonusInfo] = useState<any>(null);

  // Pay Stub & History Modals State
  const [stubModalOpen, setStubModalOpen] = useState<boolean>(false);
  const [selectedStubAgent, setSelectedStubAgent] = useState<PayrollAgent | null>(null);

  // Visible "Mis Bonos y Adelantos" Section State (for any logged-in advisor/admin)
  const [myBonuses, setMyBonuses] = useState<Array<{ id: number; bonus_month: string; amount: number; reason: string; created_at?: string }>>([]);
  const [myBonusesMonth, setMyBonusesMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [myBonusesLoading, setMyBonusesLoading] = useState<boolean>(false);

  useEffect(() => {
    const cleanEmail = (agentEmail || '').trim().toLowerCase();
    if (!cleanEmail || isDemoMode()) return;
    let cancelled = false;
    const loadMyBonuses = async () => {
      setMyBonusesLoading(true);
      try {
        const res = await fetch(`${getApiUrl()}/api/admin/my-bonuses?email=${encodeURIComponent(cleanEmail)}`);
        const data = await res.json();
        if (!cancelled && data.success && Array.isArray(data.bonuses)) {
          setMyBonuses(data.bonuses);
        }
      } catch (err) {
        console.error('Error loading my bonuses:', err);
      } finally {
        if (!cancelled) setMyBonusesLoading(false);
      }
    };
    loadMyBonuses();
    return () => {
      cancelled = true;
    };
  }, [agentEmail]);

  // Employment Certificate Modal State
  const [certModalOpen, setCertModalOpen] = useState<boolean>(false);
  const [certInitialEmployee, setCertInitialEmployee] = useState<CertificateEmployeeOption | null>(null);

  // Agent Employee Management Modal State
  const [agentModalOpen, setAgentModalOpen] = useState(false);
  const [agentForm, setAgentForm] = useState({
    id: undefined as number | undefined,
    fullname: '',
    email: '',
    password: '',
    role: 'agent',
    status: 'active',
    exclude_from_payroll: false
  });
  const [agentFormSaving, setAgentFormSaving] = useState(false);
  const [agentFormError, setAgentFormError] = useState('');

  const handleSaveAgentForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentForm.fullname || !agentForm.email) {
      setAgentFormError('Nombre completo y correo son obligatorios.');
      return;
    }
    setAgentFormSaving(true);
    setAgentFormError('');

    try {
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/admin/agents/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: agentForm.id,
          fullname: agentForm.fullname,
          email: agentForm.email,
          password: agentForm.password,
          role: agentForm.role,
          status: agentForm.status,
          exclude_from_payroll: agentForm.exclude_from_payroll
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.message || 'Empleado guardado correctamente.');
        setAgentModalOpen(false);
        setAgentForm({ id: undefined, fullname: '', email: '', password: '', role: 'agent', status: 'active', exclude_from_payroll: false });
        fetchAgents();
        fetchAllSchedules();
        fetchPayrollData();
        fetchPayrollHistory();
      } else {
        setAgentFormError(data.message || data.error || 'Error al guardar el empleado.');
      }
    } catch (err: any) {
      setAgentFormError(err.message || 'Error de conexión');
    } finally {
      setAgentFormSaving(false);
    }
  };

  const handleTerminateAgent = async (agent: { id: number; fullname: string; email?: string; status?: string }) => {
    const existingAgent = agents.find(a => a.id === agent.id);
    const currentStatus = existingAgent?.status || agent.status || 'active';
    const isTerminated = currentStatus === 'inactive';
    const promptLabel = isTerminated
      ? `Motivo o nota para reactivar el contrato de ${agent.fullname}:`
      : `Ingresa el motivo o descripción de la terminación de contrato para ${agent.fullname}:`;
    
    const defaultReason = isTerminated ? 'Reactivación de contrato laboral' : 'Fin de período de servicio / contrato';
    const reasonInput = window.prompt(promptLabel, defaultReason);
    
    if (reasonInput === null) return;

    try {
      const apiUrl = getApiUrl();
      const newStatus = isTerminated ? 'active' : 'inactive';
      const res = await fetch(`${apiUrl}/api/admin/agents/terminate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: agent.id,
          status: newStatus,
          reason: reasonInput,
          performed_by: agentEmail || 'admin'
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.message);
        fetchAgents();
        fetchAllSchedules();
        fetchPayrollData();
        fetchPayrollHistory();
      } else {
        setError(data.message || 'Error al actualizar el contrato.');
      }
    } catch (err: any) {
      setError(err.message || 'Error de conexión');
    }
  };

  // Contract History Modal
  const [contractHistoryModalOpen, setContractHistoryModalOpen] = useState(false);
  const [contractHistoryAgent, setContractHistoryAgent] = useState<{ id: number; fullname: string; email: string } | null>(null);
  const [contractHistoryList, setContractHistoryList] = useState<any[]>([]);
  const [contractHistoryLoading, setContractHistoryLoading] = useState(false);

  // Modal Logs de Sistema / Auditoría
  const [systemLogsModalOpen, setSystemLogsModalOpen] = useState(false);
  const [systemLogsList, setSystemLogsList] = useState<any[]>([]);
  const [systemLogsLoading, setSystemLogsLoading] = useState(false);

  const fetchSystemLogs = async () => {
    setSystemLogsLoading(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/logs?limit=150`);
      const data = await res.json();
      if (data.success) {
        setSystemLogsList(Array.isArray(data.logs) ? data.logs : []);
      } else {
        setSystemLogsList([]);
      }
    } catch (e) {
      setSystemLogsList([]);
    } finally {
      setSystemLogsLoading(false);
    }
  };

  const handleOpenContractHistory = async (agent: { id: number; fullname: string; email?: string }) => {
    setContractHistoryAgent(agent as Agent);
    setContractHistoryModalOpen(true);
    setContractHistoryLoading(true);

    try {
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/admin/agents/${agent.id}/contract-history`);
      const data = await res.json();
      if (data.success) {
        setContractHistoryList(data.history || []);
      } else {
        setContractHistoryList([]);
      }
    } catch (err) {
      console.error("Error cargando historial de contrato:", err);
      setContractHistoryList([]);
    } finally {
      setContractHistoryLoading(false);
    }
  };
  const [historyModalOpen, setHistoryModalOpen] = useState<boolean>(false);
  const [payrollHistory, setPayrollHistory] = useState<PayrollHistoryRecord[]>([]);
  // Drag & Drop + Multiple Selection & Copy/Paste States
  const [selectedCells, setSelectedCells] = useState<{ email: string; dayValue: number; dayLabel: string }[]>([]);
  const [lastClickedCell, setLastClickedCell] = useState<{ email: string; dayValue: number; dayLabel: string } | null>(null);
  const [copiedSlots, setCopiedSlots] = useState<{ slots: ScheduleSlot[]; sourceName: string; sourceDayLabel: string } | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);
  const [draggedSlotsData, setDraggedSlotsData] = useState<{ slots: ScheduleSlot[]; sourceEmail: string; sourceDay: number } | null>(null);
  const [dragOverCell, setDragOverCell] = useState<{ email: string; dayValue: number } | null>(null);

  const isCellSelected = (email: string, dayValue: number) => {
    return selectedCells.some(c => c.email.toLowerCase() === email.toLowerCase() && c.dayValue === dayValue);
  };

  const getWeekStartParam = () => {
    return isTemplateMode ? 'default' : formatDateYMD(currentWeekDate);
  };

  const getApiUrl = () => {
    return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'http://localhost:3000'
      : window.location.origin;
  };

  const fetchAgents = async () => {
    if (isDemoMode()) {
      setAgents(DEMO_AGENTS as any);
      return;
    }
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/agents`);
      const data = await res.json();
      if (data.success && Array.isArray(data.agents)) {
        setAgents(data.agents);
      } else if (isDemoMode()) {
        setAgents(DEMO_AGENTS as any);
      }
    } catch (err) {
      console.error('Error fetching agents:', err);
      if (isDemoMode()) setAgents(DEMO_AGENTS as any);
    }
  };

  const fetchSupportConfig = async () => {
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/support-schedule`);
      if (res.ok) {
        const data = await res.json();
        setAllowOvertime(data.allow_overtime !== false);
        setHourlyRate(Number(data.hourly_rate || 8333));
        setTrialHourlyRate(Number(data.trial_hourly_rate || 5000));
        setTrialHoursTarget(Number(data.trial_hours_target || 80));
        setMaxHoursLimit(Number(data.max_hours_limit || 10));
        setMaxGroupHoursLimit(Number(data.max_group_hours_limit || 10));
        setShiftStartLimit(data.shift_start_limit || '08:00');
        setShiftEndLimit(data.shift_end_limit || '22:00');
        setWhatsappContactNumber(data.whatsapp_contact_number || '573118587974');
      }
    } catch (err) {
      console.error('Error fetching support schedule config:', err);
    }
  };

  const fetchAllSchedules = async () => {
    setLoading(true);
    setError('');
    if (isDemoMode()) {
      setAllSchedules(DEMO_SCHEDULES as any);
      setLoading(false);
      return;
    }
    const apiUrl = getApiUrl();
    const weekStart = getWeekStartParam();
    try {
      const res = await fetch(`${apiUrl}/api/admin/agents/schedules/all?week_start=${weekStart}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.schedules)) {
        setAllSchedules(data.schedules);
        setError('');
      } else if (isDemoMode()) {
        setAllSchedules(DEMO_SCHEDULES as any);
      } else {
        setError(data.message || 'Error al obtener todos los horarios.');
      }
    } catch (err) {
      console.error('Error fetching all schedules:', err);
      if (isDemoMode()) {
        setAllSchedules(DEMO_SCHEDULES as any);
      } else {
        setError('No se pudo conectar con el servidor para cargar el panel de horarios.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchPayrollData = async () => {
    setPayrollLoading(true);
    setError('');
    if (isDemoMode()) {
      setPayrollList(DEMO_PAYROLL as any);
      setPayrollLoading(false);
      return;
    }
    const apiUrl = getApiUrl();
    try {
      const url = selectedPeriodMode === 'range'
        ? `${apiUrl}/api/admin/payroll?start_date=${startDate}&end_date=${endDate}`
        : `${apiUrl}/api/admin/payroll?month=${selectedMonth}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && Array.isArray(data.payroll)) {
        setPayrollList(data.payroll);
        setError('');
      } else if (isDemoMode()) {
        setPayrollList(DEMO_PAYROLL as any);
      } else {
        setPayrollList([]);
        setError(data.message || 'Error al cargar los datos de nómina.');
      }
    } catch (err) {
      console.error('Error fetching payroll:', err);
      if (isDemoMode()) {
        setPayrollList(DEMO_PAYROLL as any);
      } else {
        setPayrollList([]);
        setError('Error al conectar para obtener los reportes de nómina.');
      }
    } finally {
      setPayrollLoading(false);
    }
  };

  const fetchPayrollHistory = async () => {
    setHistoryLoading(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/payroll/history`);
      const data = await res.json();
      if (data.success) {
        setPayrollHistory(Array.isArray(data.history) ? data.history : []);
      } else {
        setPayrollHistory([]);
      }
    } catch (err) {
      console.error('Error fetching payroll history:', err);
      setPayrollHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleUpdateAgentRole = async (agentId: number, newRole: string) => {
    const apiUrl = getApiUrl();
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`${apiUrl}/api/admin/agents/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent_id: agentId, role: newRole })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess('Rol de asesor actualizado.');
        fetchPayrollData();
        fetchAgents();
      } else {
        setError(data.message || 'Error al actualizar el rol.');
      }
    } catch (err) {
      console.error('Error updating role:', err);
      setError('Error de conexión al actualizar rol.');
    }
  };

  useEffect(() => {
    fetchAgents();
    fetchSupportConfig();
  }, []);

  useEffect(() => {
    if (activeMainTab === 'calendar') {
      fetchAllSchedules();
    } else {
      fetchPayrollData();
    }
  }, [currentWeekDate, isTemplateMode, activeMainTab, selectedMonth]);

  // Navigate Weeks
  const handlePrevWeek = () => {
    setIsTemplateMode(false);
    setCurrentWeekDate(prev => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 7);
      return d;
    });
  };

  const handleNextWeek = () => {
    setIsTemplateMode(false);
    setCurrentWeekDate(prev => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 7);
      return d;
    });
  };

  const handleCurrentWeek = () => {
    setIsTemplateMode(false);
    setCurrentWeekDate(getMondayOfDate(new Date()));
  };

  const handleTemplateMode = () => {
    setIsTemplateMode(true);
  };

  // Open Edit Modal for a cell
  const handleCellClick = async (agent: Agent, day: { value: number; label: string }) => {
    const isSelf = agent.email.toLowerCase() === agentEmail.toLowerCase();
    if (!isAdminOrSupervisor && !isSelf) return;

    // Check 15-day forward scheduling limit for non-admin/supervisors
    if (!isAdminOrSupervisor) {
      const cellDate = new Date(currentWeekDate);
      const offset = day.value === 0 ? 6 : day.value - 1;
      cellDate.setDate(cellDate.getDate() + offset);
      if (isDateBeyond15DaysLimit(cellDate)) {
        setCopyToast(`⚠️ Restricción de Equidad: No es posible programar turnos con más de 15 días de anticipación (Fecha intentada: ${formatDateYMD(cellDate)}).`);
        setTimeout(() => setCopyToast(null), 5000);
        return;
      }
    }

    setEditingAgent(agent);
    setEditingDay(day);
    setModalError('');
    setModalLoading(true);

    const apiUrl = getApiUrl();
    const weekStart = getWeekStartParam();

    try {
      const res = await fetch(`${apiUrl}/api/admin/agents/schedule?email=${encodeURIComponent(agent.email)}&week_start=${weekStart}`);
      const data = await res.json();
      if (data.success) {
        const formatted = data.schedule
          .filter((s: any) => s.day_of_week === day.value)
          .map((s: any) => ({
            day_of_week: s.day_of_week,
            start_time: s.start_time.substring(0, 5),
            end_time: s.end_time.substring(0, 5),
            break_type: s.break_type || 'none',
            break_start: s.break_start ? s.break_start.substring(0, 5) : ''
          }));
        setEditingSlots(formatted);
      } else {
        setModalError(data.message || 'Error al obtener el horario.');
      }
    } catch (err) {
      console.error('Error fetching schedule for modal:', err);
      setModalError('Error de conexión al cargar los turnos.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleAddSlot = () => {
    if (!editingDay) return;
    setEditingSlots(prev => [
      ...prev,
      {
        day_of_week: editingDay.value,
        start_time: '08:00',
        end_time: '17:00',
        break_type: 'lunch_60',
        break_start: '12:00'
      }
    ]);
  };

  const handleRemoveSlot = (index: number) => {
    setEditingSlots(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleSlotChange = (index: number, field: keyof ScheduleSlot, value: any) => {
    setEditingSlots(prev => prev.map((slot, idx) => {
      if (idx === index) {
        const updated = { ...slot, [field]: value };
        
        // Calculate slot duration
        const [sh, sm] = updated.start_time.split(':').map(Number);
        const [eh, em] = updated.end_time.split(':').map(Number);
        const durationHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
        
        // Enforce mental health break logic on time change
        if (updated.start_time === '10:00' && updated.end_time === '22:00') {
          updated.break_type = 'lunch_120';
          updated.break_start = '15:00';
        } else if (durationHours >= 11 && (updated.break_type === 'none' || updated.break_type === 'lunch_60')) {
          updated.break_type = 'lunch_120';
        } else if (durationHours >= 5 && updated.break_type === 'none') {
          updated.break_type = 'lunch_60';
        } else if (durationHours < 4) {
          updated.break_type = 'none';
          updated.break_start = '';
        }

        if (field === 'break_type' || (durationHours >= 5 && updated.break_type === 'none') || field === 'start_time' || field === 'end_time') {
          if (updated.break_type === 'none') {
            updated.break_start = '';
          } else {
            const options = getBreakStartOptions(updated.start_time, updated.end_time, updated.break_type || 'lunch_60');
            if (updated.start_time === '10:00' && updated.end_time === '22:00' && updated.break_type === 'lunch_120') {
              updated.break_start = '15:00';
            } else {
              updated.break_start = options.length > 0 ? options[0] : '';
            }
          }
        }
        return updated;
      }
      return slot;
    }));
  };

  const applyShiftPreset = (startTime: string, endTime: string, breakType: 'none' | 'break_30' | 'lunch_60' | 'lunch_120', breakStart: string) => {
    if (!editingDay) return;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    const durationHours = (endMin - startMin) / 60;

    let effectiveBreakType = breakType;
    if (durationHours >= 5 && (!effectiveBreakType || effectiveBreakType === 'none')) {
      effectiveBreakType = 'break_30';
    }

    let effectiveBreakStart = breakStart;
    if (effectiveBreakType !== 'none' && !effectiveBreakStart) {
      const midMin = Math.floor(((startMin + endMin) / 2) / 30) * 30;
      const bh = String(Math.floor(midMin / 60)).padStart(2, '0');
      const bm = String(midMin % 60).padStart(2, '0');
      effectiveBreakStart = `${bh}:${bm}`;
    } else if (effectiveBreakType === 'none') {
      effectiveBreakStart = '';
    }

    setModalError('');
    if (editingSlots.length === 0) {
      setEditingSlots([{
        day_of_week: editingDay.value,
        start_time: startTime,
        end_time: endTime,
        break_type: effectiveBreakType,
        break_start: effectiveBreakStart
      }]);
    } else {
      const updated = [...editingSlots];
      updated[0] = {
        ...updated[0],
        day_of_week: editingDay.value,
        start_time: startTime,
        end_time: endTime,
        break_type: effectiveBreakType,
        break_start: effectiveBreakStart
      };
      setEditingSlots(updated);
    }
  };

  const handleSaveModal = async () => {
    if (!editingAgent || !editingDay) return;

    // Check 15-day limit on save
    if (!isAdminOrSupervisor && editingDay) {
      const targetDate = new Date(currentWeekDate);
      const offset = editingDay.value === 0 ? 6 : editingDay.value - 1;
      targetDate.setDate(targetDate.getDate() + offset);
      if (isDateBeyond15DaysLimit(targetDate)) {
        setModalError(`⚠️ Restricción de Equidad: No es posible guardar turnos con más de 15 días de anticipación (${formatDateYMD(targetDate)}).`);
        setModalSaving(false);
        return;
      }
    }

    // Validate editing slots
    for (const slot of editingSlots) {
      if (slot.start_time >= slot.end_time) {
        setModalError(`La hora de inicio debe ser menor a la de cierre (${slot.start_time} - ${slot.end_time}).`);
        return;
      }
      const [sh, sm] = slot.start_time.split(':').map(Number);
      const [eh, em] = slot.end_time.split(':').map(Number);
      const durationHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (durationHours >= 4 && slot.break_type && slot.break_type !== 'none') {
        if (!slot.break_start) {
          setModalError('Debes seleccionar la hora del break/almuerzo.');
          return;
        }
        const [bsh, bsm] = slot.break_start.split(':').map(Number);
        const breakStartMin = bsh * 60 + bsm;
        const breakDuration = slot.break_type === 'break_30' ? 30 : (slot.break_type === 'lunch_120' ? 120 : 60);
        const breakEndMin = breakStartMin + breakDuration;
        const endMin = eh * 60 + em;

        if (slot.break_start <= slot.start_time || breakEndMin > endMin) {
          setModalError(`El descanso de ${breakDuration} min debe estar contenido completamente dentro de la franja (${slot.start_time} - ${slot.end_time}).`);
          return;
        }
      }
    }

    setModalSaving(true);
    setModalError('');
    const apiUrl = getApiUrl();
    const weekStart = getWeekStartParam();

    try {
      // Clear breaks for slots under 4 hours
      for (const slot of editingSlots) {
        const [sh, sm] = slot.start_time.split(':').map(Number);
        const [eh, em] = slot.end_time.split(':').map(Number);
        const durationHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
        if (durationHours < 4) {
          slot.break_type = 'none';
          slot.break_start = '';
        }
      }

      // Validate Overtime Local rule
      const resConfig = await fetch(`${apiUrl}/api/admin/support-schedule`);
      const dataConfig = await resConfig.json();
      const allowOvertimeVal = dataConfig.allow_overtime !== false;
      
      if (!allowOvertimeVal) {
        let dailyNetMinutes = 0;
        for (const slot of editingSlots) {
          const [sh, sm] = slot.start_time.split(':').map(Number);
          const [eh, em] = slot.end_time.split(':').map(Number);
          const diff = (eh * 60 + em) - (sh * 60 + sm);
          if (diff <= 0) continue;
          
          let breakMin = 0;
          if (slot.break_type === 'break_30') breakMin = 30;
          else if (slot.break_type === 'lunch_60') breakMin = 60;
          else if (slot.break_type === 'lunch_120') breakMin = 120;
          
          dailyNetMinutes += Math.max(0, diff - breakMin);
        }
        const limitVal = parseFloat(dataConfig.max_hours_limit || 10);
        if (dailyNetMinutes > limitVal * 60) {
          setModalError(`No se permiten horas extras. El límite diario configurado es de ${limitVal.toFixed(1)} horas netas.`);
          setModalSaving(false);
          return;
        }
      }

      // Fetch current full schedule
      const resSchedule = await fetch(`${apiUrl}/api/admin/agents/schedule?email=${encodeURIComponent(editingAgent.email)}&week_start=${weekStart}`);
      const dataSchedule = await resSchedule.json();
      
      let fullSchedule: ScheduleSlot[] = [];
      if (dataSchedule.success) {
        fullSchedule = dataSchedule.schedule
          .filter((s: any) => s.day_of_week !== editingDay.value)
          .map((s: any) => ({
            day_of_week: s.day_of_week,
            start_time: s.start_time.substring(0, 5),
            end_time: s.end_time.substring(0, 5),
            break_type: s.break_type || 'none',
            break_start: s.break_start ? s.break_start.substring(0, 5) : ''
          }));
      }

      const mergedSchedule = [...fullSchedule, ...editingSlots];

      const savePayload = {
        email: editingAgent.email,
        schedule: mergedSchedule,
        week_start: weekStart,
        requester_email: agentEmail,
        day_of_week: editingDay.value
      };
      const resSave = await fetch(`${apiUrl}/api/admin/agents/schedule/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(savePayload)
      });
      const dataSave = await resSave.json();

      if (dataSave.requiresApproval) {
        openApprovalModal(dataSave, savePayload, () => {
          setEditingAgent(null);
          setEditingDay(null);
        });
        return;
      }

      if (dataSave.success) {
        setSuccess(`Horario de ${editingAgent.fullname} para el día ${editingDay.label} guardado.`);
        setEditingAgent(null);
        setEditingDay(null);
        fetchAllSchedules();
        fetchPayrollData();
      } else {
        setModalError(dataSave.message || 'Error al guardar.');
      }
    } catch (err) {
      console.error('Error saving slot:', err);
      setModalError('Error de conexión al guardar.');
    } finally {
      setModalSaving(false);
    }
  };

  // Save Config (Only for Esteban)
  const handleSaveAdminConfig = async () => {
    if (!isEsteban) return;
    setUpdatingConfig(true);
    setError('');
    setSuccess('');
    const apiUrl = getApiUrl();
    try {
      // 1. Fetch current config
      const resGet = await fetch(`${apiUrl}/api/admin/support-schedule`);
      const currentConfig = await resGet.json();

      // 2. Merge changes
      const updatedConfig = {
        ...currentConfig,
        allow_overtime: allowOvertime,
        hourly_rate: hourlyRate,
        trial_hourly_rate: trialHourlyRate,
        trial_hours_target: trialHoursTarget,
        max_hours_limit: maxHoursLimit,
        max_group_hours_limit: maxGroupHoursLimit,
        shift_start_limit: shiftStartLimit,
        shift_end_limit: shiftEndLimit,
        whatsapp_contact_number: whatsappContactNumber
      };

      // 3. Save
      const resSave = await fetch(`${apiUrl}/api/admin/support-schedule/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: updatedConfig })
      });
      const dataSave = await resSave.json();
      if (dataSave.success) {
        setSuccess('Configuración de tarifas y horas de prueba actualizada.');
      } else {
        setError(dataSave.message || 'Error al guardar la configuración.');
      }
    } catch (err) {
      console.error('Error saving admin config:', err);
      setError('Error al guardar las configuraciones de administrador.');
    } finally {
      setUpdatingConfig(false);
    }
  };

  // Add Bonus or Advance / Deduction (Only for Esteban)
  const handleSaveBonus = async () => {
    if (!bonusAgent || !bonusAmount) return;
    setBonusSaving(true);

    const rawVal = Math.abs(parseFloat(bonusAmount.toString().replace(/\./g, '').replace(/,/g, '')) || 0);
    if (rawVal <= 0) {
      alert('Ingresa un monto válido mayor a 0.');
      setBonusSaving(false);
      return;
    }

    let finalAmount = rawVal;
    let finalReason = bonusReason.trim();

    if (bonusType === 'advance') {
      const commVal = advanceChargeCommission
        ? Math.abs(parseFloat(advanceCommissionAmount.toString().replace(/\./g, '')) || 0)
        : 0;
      finalAmount = -(rawVal + commVal);
      if (!finalReason) {
        finalReason = commVal > 0
          ? `Adelanto de nómina ($${rawVal.toLocaleString('es-CO')}) + Comisión ($${commVal.toLocaleString('es-CO')})`
          : `Adelanto de nómina ($${rawVal.toLocaleString('es-CO')})`;
      } else if (commVal > 0 && !finalReason.toLowerCase().includes('comisión')) {
        finalReason = `${finalReason} (Adelanto: $${rawVal.toLocaleString('es-CO')} + Comisión: $${commVal.toLocaleString('es-CO')})`;
      }
    } else {
      if (!finalReason) finalReason = 'Bono / Incentivo por desempeño';
    }

    const apiUrl = getApiUrl();
    const commToPass = (bonusType === 'advance' && advanceChargeCommission)
      ? Math.abs(parseFloat(advanceCommissionAmount.toString().replace(/\./g, '')) || 0)
      : 0;

    try {
      const res = await fetch(`${apiUrl}/api/admin/bonuses/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingBonusId || undefined,
          email: bonusAgent.email,
          amount: finalAmount,
          reason: finalReason,
          bonus_month: selectedMonth,
          performed_by: agentEmail || 'estebanavila182@outlook.com',
          advance_base: bonusType === 'advance' ? rawVal : undefined,
          commission_amount: commToPass
        })
      });
      const data = await res.json();
      if (data.success) {
        setBonusModalOpen(false);
        setEditingBonusId(null);
        setBonusAmount('');
        setBonusReason('');
        setBonusAgent(null);
        fetchPayrollData();
      } else {
        alert(data.message || 'Error al guardar ajuste.');
      }
    } catch (err) {
      console.error('Error saving bonus/advance:', err);
    } finally {
      setBonusSaving(false);
    }
  };

  // Open Edit Bonus Modal (Only for Esteban)
  const handleOpenEditBonus = (bonus: { id: number; amount: number; reason: string }, agent: PayrollAgent) => {
    if (!isEsteban) return;
    setBonusAgent(agent);
    setEditingBonusId(bonus.id);
    const num = parseFloat(bonus.amount as any) || 0;
    if (num < 0) {
      setBonusType('advance');
      setAdvanceChargeCommission(false);
      setBonusAmount(Math.abs(num).toLocaleString('es-CO'));
    } else {
      setBonusType('bonus');
      setBonusAmount(num.toLocaleString('es-CO'));
    }
    setBonusReason(bonus.reason);
    setBonusModalOpen(true);
  };

  // Open Bonus History Modal (Only for Esteban)
  const handleOpenBonusHistory = async (bonus: { id: number; amount: number; reason: string }, agent: PayrollAgent) => {
    if (!isEsteban) return;
    setSelectedBonusInfo({ ...bonus, agentName: agent.fullname });
    setSelectedBonusHistoryLoading(true);
    setBonusHistoryModalOpen(true);
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/bonuses/${bonus.id}/history`);
      const data = await res.json();
      if (data.success && Array.isArray(data.history)) {
        setSelectedBonusHistory(data.history);
      } else {
        setSelectedBonusHistory([]);
      }
    } catch (err) {
      console.error('Error fetching bonus history:', err);
      setSelectedBonusHistory([]);
    } finally {
      setSelectedBonusHistoryLoading(false);
    }
  };

  // Delete Bonus (Only for Esteban)
  const handleDeleteBonus = async (bonusId: number) => {
    if (!window.confirm('¿Seguro de eliminar este ajuste de nómina? Quedará registrado en la auditoría.')) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/bonuses/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          id: bonusId,
          performed_by: agentEmail || 'estebanavila182@outlook.com'
        })
      });
      const data = await res.json();
      if (data.success) {
        fetchPayrollData();
      } else {
        alert(data.message || 'Error al eliminar ajuste.');
      }
    } catch (err) {
      console.error('Error deleting bonus:', err);
    }
  };

  // Close Payroll Period (Only for Esteban)
  const handleClosePayroll = async (agent: PayrollAgent) => {
    let sDate = startDate;
    let eDate = endDate;
    if (selectedPeriodMode === 'month') {
      const [yr, mo] = selectedMonth.split('-').map(Number);
      const lastDay = new Date(yr, mo, 0).getDate();
      sDate = `${selectedMonth}-01`;
      eDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    }

    const periodDesc = selectedPeriodMode === 'range' ? `período ${sDate} al ${eDate}` : `mes ${selectedMonth}`;
    if (!window.confirm(`¿Seguro de cerrar/pagar la nómina de ${agent.fullname} para el ${periodDesc}? Esto archivará las horas pagadas y generará el desprendible.`)) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/payroll/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: agent.email,
          payroll_month: selectedMonth,
          start_date: sDate,
          end_date: eDate,
          total_hours: agent.total_hours,
          trial_hours: agent.trial_hours || 0,
          normal_hours: agent.normal_hours || agent.total_hours,
          hourly_rate: agent.hourly_rate,
          total_bonuses: agent.total_bonuses,
          total_payment: agent.total_payment,
          period_label: `Período ${sDate} al ${eDate}`,
          status: 'paid'
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.message || 'Nómina cerrada correctamente.');
        alert(`✅ ${data.message || 'Nómina archivada y cerrada correctamente.'}`);
        fetchPayrollData();
      } else {
        alert(`❌ Error al cerrar nómina: ${data.message || data.error || 'Ocurrió un problema en el servidor.'}`);
      }
    } catch (err: any) {
      console.error('Error closing payroll:', err);
      alert(`❌ Error de conexión al cerrar nómina: ${err.message || 'Error inesperado'}`);
    }
  };

  // Re-open / Cancel Closed Payroll (Admin Only)
  const handleReopenPayroll = async (agent: PayrollAgent) => {
    let sDate = startDate;
    let eDate = endDate;
    if (selectedPeriodMode === 'month') {
      const [yr, mo] = selectedMonth.split('-').map(Number);
      const lastDay = new Date(yr, mo, 0).getDate();
      sDate = `${selectedMonth}-01`;
      eDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
    }

    if (!window.confirm(`¿Seguro de reabrir la nómina de ${agent.fullname}? Esto cambiará su estado a BORRADOR para que puedas corregir horas, bonos o estatus.`)) return;
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/payroll/reopen`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: agent.agent_id,
          payroll_month: selectedMonth,
          start_date: sDate,
          end_date: eDate
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.message || 'Nómina reabierta correctamente.');
        alert(`🔓 ${data.message || 'Nómina reabierta correctamente.'}`);
        fetchPayrollData();
      } else {
        alert(`❌ Error al reabrir nómina: ${data.message || data.error}`);
      }
    } catch (err: any) {
      console.error('Error reopening payroll:', err);
      alert(`❌ Error de conexión al reabrir nómina: ${err.message}`);
    }
  };

  const handleTogglePayrollExclusion = async (agentId: number, currentExclude: boolean) => {
    const apiUrl = getApiUrl();
    try {
      const res = await fetch(`${apiUrl}/api/admin/agents/toggle-payroll`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agent_id: agentId,
          exclude_from_payroll: !currentExclude
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(data.message);
        fetchPayrollData();
      } else {
        setError(data.message || 'Error al actualizar exclusión de nómina.');
      }
    } catch (err) {
      console.error('Error toggling payroll exclusion:', err);
      setError('Error al actualizar exclusión de nómina.');
    }
  };

  const handleOpenStubModal = (agent: PayrollAgent) => {
    setSelectedStubAgent(agent);
    setStubModalOpen(true);
  };

  const handlePrintStub = () => {
    window.print();
  };

  const getAgentSlotsForDay = (agentEmail: string, dayValue: number) => {
    return allSchedules.filter((s: any) => s.email.toLowerCase() === agentEmail.toLowerCase() && s.day_of_week === dayValue);
  };

  // Selección de celdas (Soporta Click simple, Shift+Click para rangos y Cmd/Ctrl+Click para selección múltiple)
  const handleCellClickSelection = (agent: any, day: any, e: React.MouseEvent) => {
    const currentCell = { email: agent.email, dayValue: day.value, dayLabel: day.label };

    if (e.shiftKey && lastClickedCell) {
      // Selección de rango rectangular con Shift
      const agentIndexStart = agents.findIndex(a => a.email.toLowerCase() === lastClickedCell.email.toLowerCase());
      const agentIndexEnd = agents.findIndex(a => a.email.toLowerCase() === agent.email.toLowerCase());

      const minAgentIdx = Math.min(agentIndexStart === -1 ? 0 : agentIndexStart, agentIndexEnd === -1 ? 0 : agentIndexEnd);
      const maxAgentIdx = Math.max(agentIndexStart === -1 ? 0 : agentIndexStart, agentIndexEnd === -1 ? 0 : agentIndexEnd);

      const dayIdxStart = DAYS_OF_WEEK.findIndex(d => d.value === lastClickedCell.dayValue);
      const dayIdxEnd = DAYS_OF_WEEK.findIndex(d => d.value === day.value);

      const minDayIdx = Math.min(dayIdxStart === -1 ? 0 : dayIdxStart, dayIdxEnd === -1 ? 0 : dayIdxEnd);
      const maxDayIdx = Math.max(dayIdxStart === -1 ? 0 : dayIdxStart, dayIdxEnd === -1 ? 0 : dayIdxEnd);

      const rangeCells: { email: string; dayValue: number; dayLabel: string }[] = [];
      for (let aIdx = minAgentIdx; aIdx <= maxAgentIdx; aIdx++) {
        const ag = agents[aIdx];
        if (!ag) continue;
        for (let dIdx = minDayIdx; dIdx <= maxDayIdx; dIdx++) {
          const d = DAYS_OF_WEEK[dIdx];
          if (!d) continue;
          rangeCells.push({
            email: ag.email,
            dayValue: d.value,
            dayLabel: d.label
          });
        }
      }
      setSelectedCells(rangeCells);
    } else if (e.metaKey || e.ctrlKey) {
      // Selección acumulativa o toggle con Cmd / Ctrl
      const exists = selectedCells.some(
        c => c.email.toLowerCase() === currentCell.email.toLowerCase() && c.dayValue === currentCell.dayValue
      );
      if (exists) {
        setSelectedCells(prev => prev.filter(
          c => !(c.email.toLowerCase() === currentCell.email.toLowerCase() && c.dayValue === currentCell.dayValue)
        ));
      } else {
        setSelectedCells(prev => [...prev, currentCell]);
        setLastClickedCell(currentCell);
      }
    } else {
      // Click normal (selecciona 1 sola celda)
      setSelectedCells([currentCell]);
      setLastClickedCell(currentCell);
    }
  };

  // Pegado en múltiples celdas seleccionadas (Ctrl+V)
  const executeMultiCellPaste = async (targetCells: { email: string; dayValue: number; dayLabel: string }[], slotsToPaste: ScheduleSlot[]) => {
    if (targetCells.length === 0 || slotsToPaste.length === 0) return;
    const apiUrl = getApiUrl();
    const weekStart = getWeekStartParam();

    // Validar restricción de 15 días si no es admin o supervisor
    if (!isAdminOrSupervisor && !isTemplateMode) {
      for (const cell of targetCells) {
        const targetDate = getDateForDayOfWeek(currentWeekDate, cell.dayValue);
        if (isDateBeyond15DaysLimit(targetDate)) {
          setCopyToast(`⚠️ Restricción de Equidad: No es posible pegar turnos a más de 15 días en el futuro.`);
          setTimeout(() => setCopyToast(null), 5000);
          return;
        }
      }
    }

    // Agrupar celdas por asesor para optimizar guardados
    const cellsByEmail = new Map<string, number[]>();
    for (const cell of targetCells) {
      const isEditable = isAdminOrSupervisor || cell.email.toLowerCase() === agentEmail.toLowerCase();
      if (!isEditable) continue;
      const days = cellsByEmail.get(cell.email.toLowerCase()) || [];
      if (!days.includes(cell.dayValue)) days.push(cell.dayValue);
      cellsByEmail.set(cell.email.toLowerCase(), days);
    }

    if (cellsByEmail.size === 0) {
      setCopyToast('⚠️ Solo puedes modificar tu propio horario.');
      setTimeout(() => setCopyToast(null), 3000);
      return;
    }

    try {
      for (const [targetEmailLower, targetDays] of cellsByEmail.entries()) {
        const agentObj = agents.find(a => a.email.toLowerCase() === targetEmailLower);
        const actualEmail = agentObj ? agentObj.email : targetEmailLower;

        const resSchedule = await fetch(`${apiUrl}/api/admin/agents/schedule?email=${encodeURIComponent(actualEmail)}&week_start=${weekStart}`);
        const dataSchedule = await resSchedule.json();

        let remainingSchedule: ScheduleSlot[] = [];
        if (dataSchedule.success && Array.isArray(dataSchedule.schedule)) {
          remainingSchedule = dataSchedule.schedule
            .filter((s: any) => !targetDays.includes(s.day_of_week))
            .map((s: any) => ({
              day_of_week: s.day_of_week,
              start_time: s.start_time.substring(0, 5),
              end_time: s.end_time.substring(0, 5),
              break_type: s.break_type || 'none',
              break_start: s.break_start ? s.break_start.substring(0, 5) : ''
            }));
        }

        const newSlots: ScheduleSlot[] = [];
        for (const d of targetDays) {
          for (const s of slotsToPaste) {
            newSlots.push({
              day_of_week: d,
              start_time: s.start_time.substring(0, 5),
              end_time: s.end_time.substring(0, 5),
              break_type: s.break_type || 'none',
              break_start: s.break_start ? s.break_start.substring(0, 5) : ''
            });
          }
        }

        const mergedSchedule = [...remainingSchedule, ...newSlots];

        const pastePayload = {
          email: actualEmail,
          schedule: mergedSchedule,
          week_start: weekStart,
          requester_email: agentEmail
        };
        const resSave = await fetch(`${apiUrl}/api/admin/agents/schedule/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pastePayload)
        });
        const dataSave = await resSave.json().catch(() => ({}));
        if (dataSave.requiresApproval) {
          openApprovalModal(dataSave, pastePayload);
          return;
        }
        if (!resSave.ok || !dataSave.success) {
          setCopyToast(`⚠️ ${dataSave.message || 'No se pudieron pegar los turnos.'}`);
          setTimeout(() => setCopyToast(null), 5500);
          return;
        }
      }

      setCopyToast(`⚡ ¡Franjas pegadas con éxito en ${targetCells.length} días seleccionados!`);
      setTimeout(() => setCopyToast(null), 3500);
      fetchAllSchedules();
      fetchPayrollData();
    } catch (err) {
      console.error('Error in multi-cell paste:', err);
      alert('Error de conexión al pegar franjas.');
    }
  };

  // Eliminación de turnos en múltiples celdas seleccionadas (Delete / Supr)
  const executeMultiCellDelete = async (targetCells: { email: string; dayValue: number; dayLabel: string }[]) => {
    if (targetCells.length === 0) return;
    const apiUrl = getApiUrl();
    const weekStart = getWeekStartParam();

    const cellsByEmail = new Map<string, number[]>();
    for (const cell of targetCells) {
      const isEditable = isAdminOrSupervisor || cell.email.toLowerCase() === agentEmail.toLowerCase();
      if (!isEditable) continue;
      const days = cellsByEmail.get(cell.email.toLowerCase()) || [];
      if (!days.includes(cell.dayValue)) days.push(cell.dayValue);
      cellsByEmail.set(cell.email.toLowerCase(), days);
    }

    if (cellsByEmail.size === 0) {
      setCopyToast('⚠️ Solo puedes modificar tu propio horario.');
      setTimeout(() => setCopyToast(null), 3000);
      return;
    }

    try {
      for (const [targetEmailLower, targetDays] of cellsByEmail.entries()) {
        const agentObj = agents.find(a => a.email.toLowerCase() === targetEmailLower);
        const actualEmail = agentObj ? agentObj.email : targetEmailLower;

        const resSchedule = await fetch(`${apiUrl}/api/admin/agents/schedule?email=${encodeURIComponent(actualEmail)}&week_start=${weekStart}`);
        const dataSchedule = await resSchedule.json();

        let remainingSchedule: ScheduleSlot[] = [];
        if (dataSchedule.success && Array.isArray(dataSchedule.schedule)) {
          remainingSchedule = dataSchedule.schedule
            .filter((s: any) => !targetDays.includes(s.day_of_week))
            .map((s: any) => ({
              day_of_week: s.day_of_week,
              start_time: s.start_time.substring(0, 5),
              end_time: s.end_time.substring(0, 5),
              break_type: s.break_type || 'none',
              break_start: s.break_start ? s.break_start.substring(0, 5) : ''
            }));
        }

        const deletePayload = {
          email: actualEmail,
          schedule: remainingSchedule,
          week_start: weekStart,
          requester_email: agentEmail
        };
        const resSave = await fetch(`${apiUrl}/api/admin/agents/schedule/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(deletePayload)
        });
        const dataSave = await resSave.json().catch(() => ({}));
        if (dataSave.requiresApproval) {
          openApprovalModal(dataSave, deletePayload);
          return;
        }
        if (!resSave.ok || !dataSave.success) {
          setCopyToast(`⚠️ ${dataSave.message || 'No se pudieron eliminar los turnos.'}`);
          setTimeout(() => setCopyToast(null), 5500);
          return;
        }
      }

      setCopyToast(`🗑️ Turnos eliminados en ${targetCells.length} días (dejados en Libre).`);
      setTimeout(() => setCopyToast(null), 3500);
      fetchAllSchedules();
      fetchPayrollData();
    } catch (err) {
      console.error('Error in multi-cell delete:', err);
      alert('Error de conexión al eliminar turnos.');
    }
  };

  // Atajos de teclado: Ctrl+C (Copiar), Ctrl+V (Pegar en selección), Supr/Delete (Borrar) y Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editingAgent && editingDay) return;

      // Ignorar si el usuario está escribiendo en un input, textarea o select
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      const isCopyKey = e.key.toLowerCase() === 'c' || e.code === 'KeyC';
      const isPasteKey = e.key.toLowerCase() === 'v' || e.code === 'KeyV';
      
      // Ctrl+C / Cmd+C (Copiar)
      if (isCmdOrCtrl && isCopyKey) {
        if (selectedCells.length > 0) {
          e.preventDefault();
          let foundSlots: ScheduleSlot[] = [];
          let sourceCell = selectedCells[0];

          for (const cell of selectedCells) {
            const s = getAgentSlotsForDay(cell.email, cell.dayValue);
            if (s.length > 0) {
              foundSlots = s;
              sourceCell = cell;
              break;
            }
          }

          if (foundSlots.length > 0) {
            const agentObj = agents.find(a => a.email.toLowerCase() === sourceCell.email.toLowerCase());
            const agentName = agentObj ? agentObj.fullname : sourceCell.email;
            setCopiedSlots({
              slots: foundSlots,
              sourceName: agentName,
              sourceDayLabel: sourceCell.dayLabel
            });
            setCopyToast(`📋 Franja de ${sourceCell.dayLabel} (${foundSlots.map(s => `${s.start_time.substring(0, 5)}-${s.end_time.substring(0, 5)}`).join(', ')}) copiada. Selecciona los días de destino y presiona Ctrl+V.`);
            setTimeout(() => setCopyToast(null), 4500);
          } else {
            setCopyToast(`⚠️ Las celdas seleccionadas están libres. No hay franjas para copiar.`);
            setTimeout(() => setCopyToast(null), 3000);
          }
        }
      }
      
      // Ctrl+V / Cmd+V (Pegar en todas las celdas seleccionadas)
      if (isCmdOrCtrl && isPasteKey) {
        if (selectedCells.length > 0 && copiedSlots) {
          e.preventDefault();
          executeMultiCellPaste(selectedCells, copiedSlots.slots);
        } else if (!copiedSlots) {
          setCopyToast('⚠️ Primero copia una celda con turnos usando Ctrl+C.');
          setTimeout(() => setCopyToast(null), 3000);
        }
      }

      // Delete o Backspace (Suprimir turnos en las celdas seleccionadas)
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedCells.length > 0) {
          e.preventDefault();
          executeMultiCellDelete(selectedCells);
        }
      }

      // Escape (Deseleccionar)
      if (e.key === 'Escape') {
        setSelectedCells([]);
        setLastClickedCell(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCells, copiedSlots, agents, role, agentEmail, currentWeekDate, isTemplateMode, allSchedules, editingAgent, editingDay]);

  const getFormattedWeekLabel = () => {
    if (isTemplateMode) return 'Plantilla / Horario Base';
    const nextSunday = new Date(currentWeekDate);
    nextSunday.setDate(nextSunday.getDate() + 6);
    
    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' };
    const startStr = currentWeekDate.toLocaleDateString('es-ES', options);
    const endStr = nextSunday.toLocaleDateString('es-ES', options);
    const year = currentWeekDate.getFullYear();
    return `Semana del ${startStr} al ${endStr}, ${year}`;
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-md border dark:border-gray-700 p-6 animate-fadeIn relative">
      
      {/* TABS PRINCIPALES (Esteban: Nómina y Pagos admin | Agentes: Mi Desprendible solo lectura) */}
      <div className="flex border-b border-gray-100 dark:border-gray-750 mb-6 gap-4">
        <button
          onClick={() => setActiveMainTab('calendar')}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-bold text-sm transition-colors ${
            activeMainTab === 'calendar'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Calendario de Turnos
        </button>
        <button
          onClick={() => setActiveMainTab('payroll')}
          className={`flex items-center gap-2 py-3 px-5 border-b-2 font-bold text-sm transition-colors ${
            activeMainTab === 'payroll'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          {isEsteban ? 'Nómina y Pagos' : 'Mi Desprendible'}
        </button>
      </div>

      {error && (
        <div className="flex items-center bg-red-50/10 text-red-800 dark:text-red-200 p-4 rounded-xl mb-6 border border-red-250 dark:border-red-900/50">
          <AlertTriangle className="w-5 h-5 mr-3 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {success && (
        <div className="flex items-center bg-green-50/10 text-green-800 dark:text-green-200 p-4 rounded-xl mb-6 border border-green-250 dark:border-green-900/50">
          <CheckCircle className="w-5 h-5 mr-3 flex-shrink-0" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      {(!isEsteban || activeMainTab !== 'payroll') ? (
        <>
          {/* VISTA CALENDARIO - BARRA SUPERIOR FIJA (STICKY) */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 mb-4 sticky top-0 z-30 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md pb-3 pt-2 border-b dark:border-gray-700 -mx-6 px-6 transition-all shadow-xs">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold flex items-center dark:text-white">
                <Calendar className="mr-2 text-brand-primary" /> Horarios de Trabajo de Asesores
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 hidden sm:block">
                Revisa y agenda las franjas horarias y almuerzos. Haz clic o arrastra celdas para modificar horarios.
              </p>
            </div>

            {/* Paginador de semanas STICKY y RESPONSIVO */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-gray-50 dark:bg-gray-850 p-2 rounded-2xl border dark:border-gray-700 w-full lg:w-auto shadow-xs">
              <div className="flex items-center justify-between gap-1 w-full sm:w-auto flex-grow">
                <button
                  onClick={handlePrevWeek}
                  className="p-2 hover:bg-white dark:hover:bg-gray-750 rounded-xl transition-all dark:text-gray-300 border dark:border-gray-700 sm:border-0"
                  title="Semana anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                
                <span className="text-xs font-black text-gray-800 dark:text-gray-100 px-2 min-w-[160px] text-center font-sans tracking-tight">
                  {getFormattedWeekLabel()}
                </span>

                <button
                  onClick={handleNextWeek}
                  className="p-2 hover:bg-white dark:hover:bg-gray-750 rounded-xl transition-all dark:text-gray-300 border dark:border-gray-700 sm:border-0"
                  title="Semana siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="hidden sm:block h-5 w-[1px] bg-gray-200 dark:bg-gray-700 mx-1"></div>

              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                <button
                  onClick={handleCurrentWeek}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-extrabold rounded-xl transition-all text-center ${
                    !isTemplateMode && formatDateYMD(currentWeekDate) === formatDateYMD(getMondayOfDate(new Date()))
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'bg-white dark:bg-gray-750 text-gray-700 dark:text-gray-300 border dark:border-gray-700'
                  }`}
                >
                  Esta Semana
                </button>
                
                <button
                  onClick={handleTemplateMode}
                  className={`flex-1 sm:flex-initial px-3 py-1.5 text-xs font-extrabold rounded-xl transition-all text-center ${
                    isTemplateMode
                      ? 'bg-brand-primary text-white shadow-sm'
                      : 'bg-white dark:bg-gray-750 text-gray-700 dark:text-gray-300 border dark:border-gray-700'
                  }`}
                  title="Editar la plantilla base recurrente"
                >
                  Plantilla Base
                </button>

                <button
                  onClick={() => setDateQueryModalOpen(true)}
                  className="w-full sm:w-auto justify-center flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-md transition-all active:scale-95 whitespace-nowrap"
                  title="Consultar quién estuvo laborando en una fecha específica (incluyendo contratos terminados)"
                >
                  <Calendar className="w-3.5 h-3.5 text-purple-200" />
                  <span>🔍 ¿Quién estuvo ese día?</span>
                </button>

                {/* Crear empleado trasladado a Nómina de Pagos */}
              </div>
            </div>
          </div>

          {/* Sección Visible: Mis Bonos y Adelantos */}
          {(() => {
            const currentYYYYMM = new Date().toISOString().slice(0, 7);
            const distinctMonths = Array.from(
              new Set([currentYYYYMM, ...myBonuses.map(b => b.bonus_month).filter(Boolean)])
            ).sort((a, b) => b.localeCompare(a));

            const filteredMyBonuses = myBonusesMonth === 'all'
              ? myBonuses
              : myBonuses.filter(b => b.bonus_month === myBonusesMonth);

            const totalPos = filteredMyBonuses.reduce((acc, b) => {
              const v = parseFloat(b.amount as any) || 0;
              return v > 0 ? acc + v : acc;
            }, 0);
            const totalAdv = filteredMyBonuses.reduce((acc, b) => {
              const v = parseFloat(b.amount as any) || 0;
              return v < 0 ? acc + Math.abs(v) : acc;
            }, 0);
            const netBonuses = totalPos - totalAdv;

            return (
              <div className="mb-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 dark:from-emerald-950/20 dark:via-gray-800 dark:to-gray-850 p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                        <span>🎁 Mis Bonos y Adelantos</span>
                        {myBonusesLoading && (
                          <span className="text-[10px] font-medium text-gray-400">Actualizando...</span>
                        )}
                      </h3>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Consulta tus bonos otorgados y adelantos registrados para tu nómina.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={myBonusesMonth}
                      onChange={(e) => setMyBonusesMonth(e.target.value)}
                      className="text-xs font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl px-2.5 py-1.5 text-gray-700 dark:text-gray-200"
                    >
                      {distinctMonths.map(m => (
                        <option key={m} value={m}>
                          {m === currentYYYYMM ? `${m} (Mes actual)` : m}
                        </option>
                      ))}
                      <option value="all">Todos los meses</option>
                    </select>

                    <span className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-mono">
                      Bonos: +${Math.round(totalPos).toLocaleString('es-CO')}
                    </span>
                    {totalAdv > 0 && (
                      <span className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 font-mono">
                        Adelantos: -${Math.round(totalAdv).toLocaleString('es-CO')}
                      </span>
                    )}
                    <span className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold font-mono ${
                      netBonuses >= 0
                        ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
                        : 'bg-rose-600 text-white'
                    }`}>
                      Neto: {netBonuses >= 0 ? `+$${Math.round(netBonuses).toLocaleString('es-CO')}` : `-$${Math.round(Math.abs(netBonuses)).toLocaleString('es-CO')}`}
                    </span>
                  </div>
                </div>

                {filteredMyBonuses.length === 0 ? (
                  <p className="mt-3 text-xs text-gray-500 dark:text-gray-400 italic">
                    Sin bonos ni adelantos registrados en este periodo.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {filteredMyBonuses.map((b) => {
                      const amt = parseFloat(b.amount as any) || 0;
                      const isAdvance = amt < 0;
                      return (
                        <div
                          key={b.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                            isAdvance
                              ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
                              : 'bg-white dark:bg-gray-900/70 border-emerald-200 dark:border-emerald-900/50 text-gray-800 dark:text-gray-100'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold truncate" title={b.reason}>
                              {isAdvance ? '💸' : '🎁'} {b.reason}
                            </p>
                            <span className="inline-block mt-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
                              {b.bonus_month}
                            </span>
                          </div>
                          <strong className={`font-mono text-xs flex-shrink-0 ${
                            isAdvance ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}>
                            {isAdvance
                              ? `-$${Math.round(Math.abs(amt)).toLocaleString('es-CO')}`
                              : `+$${Math.round(amt).toLocaleString('es-CO')}`}
                          </strong>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Banner de Regla de Equidad (15 días máx) */}
          <div className="bg-purple-500/10 border border-purple-500/25 text-purple-800 dark:text-purple-300 rounded-xl p-3 flex items-center justify-between text-xs font-bold mb-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-purple-600 dark:text-purple-400 flex-shrink-0" />
              <span>⚖️ <strong>Regla de Equidad Activa:</strong> La programación de turnos está limitada a un máximo de <strong>15 días de anticipación</strong> hacia el futuro para prevenir el acaparamiento mensual.</span>
            </div>
            <span className="text-[11px] text-purple-600/80 dark:text-purple-400 font-mono hidden md:inline">
              (Admins y Supervisores exentos)
            </span>
          </div>

          {/* Banner de Rango Permitido */}
          <div className="bg-brand-primary/10 border border-brand-primary/20 text-brand-primary rounded-xl p-3 flex items-center justify-between gap-2 text-xs font-bold mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-brand-primary flex-shrink-0" />
              <span>📌 Franja laboral permitida para asignación de turnos: <strong className="font-mono bg-brand-primary/15 px-1.5 py-0.5 rounded">{shiftStartLimit}</strong> a <strong className="font-mono bg-brand-primary/15 px-1.5 py-0.5 rounded">{shiftEndLimit}</strong>.</span>
            </div>
            <span className="text-[11px] text-gray-500 font-normal hidden md:inline">
              (Máximo {maxHoursLimit.toFixed(1)}h netas diarias)
            </span>
          </div>

          {/* Toast & Toolbar de Arrastre / Copiar / Pegar */}
          {copyToast && (
            <div className="bg-emerald-600 text-white font-bold text-xs p-3 rounded-xl mb-4 shadow-lg flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-300 animate-bounce" />
                <span>{copyToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setCopyToast(null)}
                className="text-white/80 hover:text-white font-mono text-xs ml-2"
              >
                ✕
              </button>
            </div>
          )}

          {selectedCells.length > 0 && (
            <div className="bg-brand-primary/10 border border-brand-primary/30 p-2.5 rounded-xl mb-4 flex flex-wrap items-center justify-between gap-2 text-xs animate-fadeIn">
              <div className="flex items-center gap-2 font-bold text-brand-primary">
                <Calendar className="w-4 h-4" />
                <span>
                  <strong>{selectedCells.length}</strong> {selectedCells.length === 1 ? 'día seleccionado' : 'días seleccionados'}
                  {selectedCells.length === 1 && (
                    <span className="font-normal ml-1">
                      ({selectedCells[0].dayLabel} - {agents.find(a => a.email.toLowerCase() === selectedCells[0].email.toLowerCase())?.fullname || selectedCells[0].email})
                    </span>
                  )}
                </span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 font-normal hidden lg:inline">
                  (Shift: Rango | Cmd/Ctrl: Varios | Supr: Borrar)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    let foundSlots: ScheduleSlot[] = [];
                    let sourceCell = selectedCells[0];
                    for (const cell of selectedCells) {
                      const s = getAgentSlotsForDay(cell.email, cell.dayValue);
                      if (s.length > 0) {
                        foundSlots = s;
                        sourceCell = cell;
                        break;
                      }
                    }
                    if (foundSlots.length > 0) {
                      const agentObj = agents.find(a => a.email.toLowerCase() === sourceCell.email.toLowerCase());
                      setCopiedSlots({
                        slots: foundSlots,
                        sourceName: agentObj ? agentObj.fullname : sourceCell.email,
                        sourceDayLabel: sourceCell.dayLabel
                      });
                      setCopyToast(`📋 Franja de ${sourceCell.dayLabel} copiada. Selecciona los días de destino y presiona Ctrl+V.`);
                    } else {
                      setCopyToast(`⚠️ No hay turnos en los días seleccionados para copiar.`);
                    }
                  }}
                  className="bg-brand-primary text-white font-bold px-2.5 py-1.5 rounded-lg hover:bg-brand-dark transition-all flex items-center gap-1 text-xxs active:scale-95 shadow-sm"
                  title="Copiar turnos de la selección (Ctrl+C / Cmd+C)"
                >
                  <Copy className="w-3 h-3" /> Copiar (Ctrl+C)
                </button>
                {copiedSlots && (
                  <button
                    type="button"
                    onClick={() => executeMultiCellPaste(selectedCells, copiedSlots.slots)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1 text-xxs active:scale-95 shadow-sm animate-pulse"
                    title="Pegar turnos en todos los días seleccionados (Ctrl+V / Cmd+V)"
                  >
                    <Zap className="w-3 h-3" /> Pegar en selección (Ctrl+V)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => executeMultiCellDelete(selectedCells)}
                  className="bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/30 dark:hover:bg-red-950/50 dark:text-red-300 font-bold px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-800/40 transition-all flex items-center gap-1 text-xxs active:scale-95 shadow-sm"
                  title="Eliminar turnos de los días seleccionados (Supr / Delete / Backspace)"
                >
                  <Trash2 className="w-3 h-3" /> Borrar (Supr)
                </button>
                <button
                  type="button"
                  onClick={() => { setSelectedCells([]); setLastClickedCell(null); }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xs px-1 font-bold"
                  title="Deseleccionar (Escape)"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400 font-light">
              Cargando cuadrante de colaboradores...
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (md:block) */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-750">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-850 text-gray-700 dark:text-gray-300 uppercase text-xxs font-bold tracking-wider border-b border-gray-100 dark:border-gray-750">
                      <th className="py-3.5 px-4 min-w-[170px]">Colaborador</th>
                      {DAYS_OF_WEEK.map(day => (
                        <th key={day.value} className="py-3.5 px-4 text-center font-bold">
                          <div className="flex flex-col items-center">
                            <span>{day.label}</span>
                            {!isTemplateMode && (
                              <span className="text-[10px] text-gray-400 font-normal mt-0.5">
                                ({getDayDateLabel(currentWeekDate, day.value)})
                              </span>
                            )}
                          </div>
                        </th>
                      ))}
                      <th className="py-3.5 px-4 text-center font-bold min-w-[150px]">Costo Semanal / Horas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                    {agents.filter(a => a.status !== 'inactive').map(agent => {
                      const agentSlots = allSchedules.filter((s: any) => s.email.toLowerCase() === agent.email.toLowerCase());
                      const totalWeeklyHours = agentSlots.reduce((acc, slot) => acc + calculateSlotHours(slot), 0);
                      const isEditableRow = isAdminOrSupervisor || agent.email.toLowerCase() === agentEmail.toLowerCase();
                      const estimatedPay = totalWeeklyHours * hourlyRate;

                      return (
                        <tr
                          key={agent.id}
                          className="hover:bg-gray-50/30 dark:hover:bg-gray-750/20 text-gray-900 dark:text-gray-100 transition-colors"
                        >
                          {/* Collaborador Info */}
                          <td className="py-4 px-4">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-2">
                                <span className="font-bold flex items-center gap-1.5 text-xs text-gray-800 dark:text-gray-200">
                                  <User className="w-3.5 h-3.5 text-gray-400" />
                                  {agent.fullname}
                                  {!isEditableRow && <Lock className="w-3 h-3 text-gray-400" title="Solo lectura" />}
                                </span>
                                {role === 'admin' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAgentForm({
                                        id: agent.id,
                                        fullname: agent.fullname,
                                        email: agent.email,
                                        password: '',
                                        role: agent.role,
                                        status: agent.status || 'active',
                                        exclude_from_payroll: !!agent.exclude_from_payroll
                                      });
                                      setAgentFormError('');
                                      setAgentModalOpen(true);
                                    }}
                                    className="text-xxs text-brand-primary hover:underline font-bold"
                                    title="Editar datos / Contraseña"
                                  >
                                    ✏️ Editar
                                  </button>
                                )}
                              </div>
                              <span className="text-xxs text-gray-400 dark:text-gray-500 mt-0.5 font-mono">{agent.email}</span>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                <span className="text-xxs font-extrabold text-brand-primary uppercase tracking-wider">{agent.role}</span>
                                {agent.status === 'inactive' ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-red-700 dark:text-red-300 bg-red-500/10 px-1.5 py-0.5 rounded border border-red-500/20">
                                    🔴 Contrato Terminado / Inactivo
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                    🟢 Activo
                                  </span>
                                )}
                                {agent.exclude_from_payroll && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                                    🚫 Sueldo Excluido
                                  </span>
                                )}
                              </div>
                              {/* Terminar Contrato y Historial se trasladaron a la vista de Nómina y Pagos */}
                            </div>
                          </td>

                          {/* Week Days */}
                          {DAYS_OF_WEEK.map(day => {
                            const slots = getAgentSlotsForDay(agent.email, day.value);
                            const isSelected = isCellSelected(agent.email, day.value);
                            const isDragSource = draggedSlotsData?.sourceEmail.toLowerCase() === agent.email.toLowerCase() && draggedSlotsData?.sourceDay === day.value;
                            const isDragOver = !isDragSource && dragOverCell?.email.toLowerCase() === agent.email.toLowerCase() && dragOverCell?.dayValue === day.value;

                            return (
                              <td
                                key={day.value}
                                onClick={(e) => handleCellClickSelection(agent, day, e)}
                                onDoubleClick={() => handleCellClick(agent, day)}
                                onDragOver={(e) => {
                                  if (isEditableRow && !isDragSource) {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'copy';
                                    setDragOverCell(prev =>
                                      prev?.email.toLowerCase() === agent.email.toLowerCase() && prev?.dayValue === day.value
                                        ? prev
                                        : { email: agent.email, dayValue: day.value }
                                    );
                                  }
                                }}
                                onDragLeave={(e) => {
                                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                    setDragOverCell(prev =>
                                      prev?.email.toLowerCase() === agent.email.toLowerCase() && prev?.dayValue === day.value
                                        ? null
                                        : prev
                                    );
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  setDragOverCell(null);
                                  let slotsToDrop = draggedSlotsData?.slots;
                                  if (!slotsToDrop || slotsToDrop.length === 0) {
                                    try {
                                      const raw = e.dataTransfer.getData('text/plain');
                                      if (raw) slotsToDrop = JSON.parse(raw);
                                    } catch (_) {}
                                  }
                                  setDraggedSlotsData(null);
                                  if (isEditableRow && !isDragSource && Array.isArray(slotsToDrop) && slotsToDrop.length > 0) {
                                    executeMultiCellPaste([{ email: agent.email, dayValue: day.value, dayLabel: day.label }], slotsToDrop);
                                  }
                                }}
                                className={`group py-3 px-2 text-center align-middle transition-all relative select-none ${
                                  isDragOver
                                    ? 'bg-emerald-500/20 border-2 border-dashed border-emerald-500 shadow-lg'
                                    : isSelected
                                    ? 'ring-2 ring-brand-primary bg-brand-primary/15 dark:bg-brand-primary/25 z-10 shadow-sm'
                                    : isEditableRow
                                    ? 'cursor-pointer hover:bg-brand-primary/5 dark:hover:bg-brand-primary/10'
                                    : 'cursor-not-allowed opacity-90'
                                }`}
                                title={isEditableRow ? "Click: Seleccionar | Shift+Click: Rango | Cmd/Ctrl: Múltiple | Ctrl+C/V: Copiar/Pegar | Supr: Borrar | Doble clic: Editar" : "Solo lectura"}
                              >
                                {isEditableRow && slots.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      executeMultiCellDelete([{ email: agent.email, dayValue: day.value, dayLabel: day.label }]);
                                    }}
                                    className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md text-red-500 hover:bg-red-500/15 transition-all z-10"
                                    title="Eliminar horario de este día (dejar Libre)"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                                {isDragOver && (
                                  <div className="absolute inset-0 pointer-events-none bg-emerald-500/15 backdrop-blur-[1px] flex flex-col items-center justify-center gap-0.5 text-emerald-700 dark:text-emerald-300 font-bold text-xxs z-20 animate-pulse">
                                    <Zap className="w-4 h-4 text-emerald-500" />
                                    <span>Soltar aquí</span>
                                  </div>
                                )}
                                {slots.length === 0 ? (
                                  <span className="text-gray-350 dark:text-gray-600 italic text-xxs font-light hover:text-brand-primary">
                                    {isEditableRow ? '+ Libre' : 'Libre'}
                                  </span>
                                ) : (
                                  <div className="flex flex-col gap-1 items-center">
                                    {slots.map((s: any, idx: number) => (
                                      <span
                                        key={idx}
                                        draggable={isEditableRow}
                                        onDragStart={(e) => {
                                          e.stopPropagation();
                                          e.dataTransfer.effectAllowed = 'copy';
                                          e.dataTransfer.setData('text/plain', JSON.stringify(slots));
                                          setDraggedSlotsData({ slots, sourceEmail: agent.email, sourceDay: day.value });
                                        }}
                                        onDragEnd={() => {
                                          setDragOverCell(null);
                                          setDraggedSlotsData(null);
                                        }}
                                        className="inline-flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-xxs font-semibold bg-brand-primary/10 text-brand-primary border border-brand-primary/20 dark:bg-brand-primary/20 dark:text-brand-light font-mono min-w-[90px] cursor-grab active:cursor-grabbing hover:shadow-md transition-all"
                                        title="Mantén presionado y arrastra para copiar a otro día"
                                      >
                                        <span className="flex items-center gap-1">
                                          <Clock className="w-2.5 h-2.5" />
                                          {s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)}
                                        </span>
                                        {s.break_type && s.break_type !== 'none' && (
                                          <span className="text-[9px] text-gray-500 dark:text-gray-400 mt-0.5 font-sans flex items-center gap-0.5">
                                            {s.break_type === 'lunch_60' ? '🍱 Almuerzo' : '☕ Break'}: {s.break_start.substring(0, 5)}
                                          </span>
                                        )}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                            );
                          })}

                          {/* Cost & Hours Info */}
                          <td className="py-4 px-4 text-center align-middle font-mono font-bold text-sm text-brand-primary">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`px-2.5 py-1 rounded-xl text-xs font-bold ${
                                totalWeeklyHours > (agent.max_weekly_hours || 40)
                                  ? 'bg-red-500/10 text-red-500'
                                  : 'bg-brand-primary/5 text-brand-primary'
                              }`}>
                                {totalWeeklyHours.toFixed(1)} / {(agent.max_weekly_hours || 40).toFixed(0)} hrs
                              </span>
                              {allowOvertime && (
                                <span className="text-[9px] text-emerald-600 dark:text-emerald-450 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded-lg mt-0.5">
                                  Extras permitidas
                                </span>
                              )}
                              <span className="text-[11px] text-gray-500 dark:text-gray-400 font-sans font-normal mt-1">
                                {agent.exclude_from_payroll ? (
                                  <span className="text-gray-400 font-bold">Est: $0 (Excluido)</span>
                                ) : (
                                  `Est: $${estimatedPay.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`
                                )}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE CARDS VIEW (block md:hidden) */}
              <div className="block md:hidden space-y-4">
                {agents.filter(a => a.status !== 'inactive').map(agent => {
                  const agentSlots = allSchedules.filter((s: any) => s.email.toLowerCase() === agent.email.toLowerCase());
                  const totalWeeklyHours = agentSlots.reduce((acc, slot) => acc + calculateSlotHours(slot), 0);
                  const isEditableRow = isAdminOrSupervisor || agent.email.toLowerCase() === agentEmail.toLowerCase();
                  const estimatedPay = totalWeeklyHours * hourlyRate;

                  return (
                    <div
                      key={agent.id}
                      className="bg-white dark:bg-gray-850 p-4 rounded-2xl border dark:border-gray-750 shadow-sm flex flex-col gap-3"
                    >
                      {/* Agent Header */}
                      <div className="flex justify-between items-start border-b dark:border-gray-750 pb-3">
                        <div className="flex flex-col">
                          <span className="font-bold flex items-center gap-1.5 text-sm text-gray-900 dark:text-white">
                            <User className="w-4 h-4 text-brand-primary" />
                            {agent.fullname}
                            {!isEditableRow && <Lock className="w-3.5 h-3.5 text-gray-400" title="Solo lectura" />}
                          </span>
                          <span className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-mono">{agent.email}</span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[10px] font-extrabold text-brand-primary uppercase tracking-wider bg-brand-primary/10 px-2 py-0.5 rounded-md">
                              {agent.role}
                            </span>
                            {agent.exclude_from_payroll && (
                              <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                                🚫 Sueldo Excluido
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Totals */}
                        <div className="flex flex-col items-end text-right">
                          <span className="text-xs font-black text-brand-primary font-mono bg-brand-primary/10 px-2.5 py-1 rounded-xl">
                            {totalWeeklyHours.toFixed(1)} / {(agent.max_weekly_hours || 40).toFixed(0)}h
                          </span>
                          <span className="text-xxs text-gray-500 dark:text-gray-400 font-sans mt-1">
                            {agent.exclude_from_payroll ? (
                              <span className="text-gray-400 font-bold">$0 (Excluido)</span>
                            ) : (
                              `Est: $${estimatedPay.toLocaleString('es-CO', { maximumFractionDigits: 0 })}`
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Days Grid in Mobile Card */}
                      <div className="grid grid-cols-1 gap-2">
                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider">
                          Días de la Semana (Toca para editar / arrastrar / Ctrl+C/V):
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {DAYS_OF_WEEK.map(day => {
                            const slots = getAgentSlotsForDay(agent.email, day.value);
                            const isSelected = isCellSelected(agent.email, day.value);
                            const isDragSource = draggedSlotsData?.sourceEmail.toLowerCase() === agent.email.toLowerCase() && draggedSlotsData?.sourceDay === day.value;
                            const isDragOver = !isDragSource && dragOverCell?.email.toLowerCase() === agent.email.toLowerCase() && dragOverCell?.dayValue === day.value;

                            return (
                              <div
                                key={day.value}
                                onClick={(e) => handleCellClickSelection(agent, day, e)}
                                onDoubleClick={() => handleCellClick(agent, day)}
                                onDragOver={(e) => {
                                  if (isEditableRow && !isDragSource) {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'copy';
                                    setDragOverCell(prev =>
                                      prev?.email.toLowerCase() === agent.email.toLowerCase() && prev?.dayValue === day.value
                                        ? prev
                                        : { email: agent.email, dayValue: day.value }
                                    );
                                  }
                                }}
                                onDragLeave={(e) => {
                                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                    setDragOverCell(prev =>
                                      prev?.email.toLowerCase() === agent.email.toLowerCase() && prev?.dayValue === day.value
                                        ? null
                                        : prev
                                    );
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  setDragOverCell(null);
                                  let slotsToDrop = draggedSlotsData?.slots;
                                  if (!slotsToDrop || slotsToDrop.length === 0) {
                                    try {
                                      const raw = e.dataTransfer.getData('text/plain');
                                      if (raw) slotsToDrop = JSON.parse(raw);
                                    } catch (_) {}
                                  }
                                  setDraggedSlotsData(null);
                                  if (isEditableRow && !isDragSource && Array.isArray(slotsToDrop) && slotsToDrop.length > 0) {
                                    executeMultiCellPaste([{ email: agent.email, dayValue: day.value, dayLabel: day.label }], slotsToDrop);
                                  }
                                }}
                                className={`p-2.5 rounded-xl border flex items-center justify-between transition-all relative select-none ${
                                  isDragOver
                                    ? 'bg-emerald-500/20 border-2 border-dashed border-emerald-500'
                                    : isSelected
                                    ? 'ring-2 ring-brand-primary bg-brand-primary/15 dark:bg-brand-primary/25 border-brand-primary shadow-sm'
                                    : isEditableRow
                                    ? 'cursor-pointer active:scale-98 bg-gray-50 hover:bg-brand-primary/5 dark:bg-gray-800 dark:hover:bg-gray-750 border-gray-200 dark:border-gray-700'
                                    : 'cursor-not-allowed opacity-90 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                                }`}
                              >
                                {isDragOver && (
                                  <div className="absolute inset-0 pointer-events-none bg-emerald-500/15 rounded-xl flex items-center justify-center text-xxs font-bold text-emerald-700 dark:text-emerald-300 z-20 animate-pulse">
                                    📥 Soltar aquí
                                  </div>
                                )}
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300 w-16">
                                    {day.label}:
                                  </span>
                                  {!isTemplateMode && (
                                    <span className="text-[10px] text-gray-400 font-mono">
                                      {getDayDateLabel(currentWeekDate, day.value)}
                                    </span>
                                  )}
                                </div>

                                <div>
                                  {slots.length === 0 ? (
                                    <span className="text-xxs text-gray-400 italic">
                                      {isEditableRow ? '+ Asignar' : 'Libre'}
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      <div className="flex flex-col items-end gap-0.5">
                                        {slots.map((s: any, idx: number) => (
                                          <span
                                            key={idx}
                                            draggable={isEditableRow}
                                            onDragStart={(e) => {
                                              e.stopPropagation();
                                              e.dataTransfer.effectAllowed = 'copy';
                                              e.dataTransfer.setData('text/plain', JSON.stringify(slots));
                                              setDraggedSlotsData({ slots, sourceEmail: agent.email, sourceDay: day.value });
                                            }}
                                            onDragEnd={() => {
                                              setDragOverCell(null);
                                              setDraggedSlotsData(null);
                                            }}
                                            className="text-xxs font-mono font-bold text-brand-primary bg-brand-primary/10 px-2 py-0.5 rounded-lg border border-brand-primary/20 cursor-grab active:cursor-grabbing"
                                          >
                                            {s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)}
                                          </span>
                                        ))}
                                      </div>
                                      {isEditableRow && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            executeMultiCellDelete([{ email: agent.email, dayValue: day.value, dayLabel: day.label }]);
                                          }}
                                          className="p-1.5 rounded-lg text-red-500 bg-red-500/10 hover:bg-red-500/20 active:scale-95 transition-all"
                                          title="Eliminar horario de este día"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      ) : !isEsteban ? (
        <MyPayslipView />
      ) : (
        <>
          {/* PESTAÑA NÓMINA (SOLO ESTEBAN) */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h2 className="text-xl font-bold flex items-center dark:text-white">
                <DollarSign className="mr-2 text-brand-primary" /> Reporte y Cierre de Nómina
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Visualiza, efectúa cierres parciales/mitad de mes, asigna bonos y genera desprendibles de pago.
              </p>
            </div>

            {/* Selector de Período y Modal Historial */}
            <div className="flex flex-wrap items-center gap-3">
              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setAgentForm({ id: undefined, fullname: '', email: '', password: '', role: 'agent', status: 'active', exclude_from_payroll: false });
                    setAgentFormError('');
                    setAgentModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 bg-brand-primary hover:bg-brand-secondary text-white text-xs font-extrabold rounded-xl transition-all shadow-sm"
                  title="Crear un nuevo asesor / colaborador"
                >
                  <Plus className="w-4 h-4" /> Crear Empleado
                </button>
              )}
              <button
                onClick={() => { fetchPayrollHistory(); setHistoryModalOpen(true); }}
                className="flex items-center gap-1.5 px-3 py-2 border rounded-xl dark:bg-gray-800 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
              >
                <History className="w-4 h-4 text-brand-primary" /> Historial de Desprendibles
              </button>

              {role === 'admin' && (
                <button
                  onClick={() => { setCertInitialEmployee(null); setCertModalOpen(true); }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-teal-200 dark:border-teal-900/50 bg-teal-50/60 dark:bg-teal-950/30 rounded-xl text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40 transition-colors"
                  title="Generar certificado laboral con logo de la empresa"
                >
                  <Award className="w-4 h-4 text-teal-600 dark:text-teal-400" /> Certificado Laboral
                </button>
              )}

              {role === 'admin' && (
                <button
                  onClick={() => { fetchSystemLogs(); setSystemLogsModalOpen(true); }}
                  className="flex items-center gap-1.5 px-3 py-2 border border-purple-200 dark:border-purple-900/50 bg-purple-50/50 dark:bg-purple-950/30 rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-colors"
                  title="Ver registro de auditoría de actividad de empleados"
                >
                  <Activity className="w-4 h-4 text-purple-600 dark:text-purple-400" /> Logs de Sistema
                </button>
              )}

              <div className="flex items-center bg-gray-100 dark:bg-gray-850 p-1 rounded-xl border dark:border-gray-700 text-xs">
                <button
                  onClick={() => setSelectedPeriodMode('month')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    selectedPeriodMode === 'month'
                      ? 'bg-white dark:bg-gray-700 text-brand-primary shadow-sm'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
                  }`}
                >
                  Mes Completo
                </button>
                <button
                  onClick={() => setSelectedPeriodMode('range')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    selectedPeriodMode === 'range'
                      ? 'bg-white dark:bg-gray-700 text-brand-primary shadow-sm'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'
                  }`}
                >
                  Cierre por Fecha Corte
                </button>
              </div>

              <button
                onClick={() => setDateQueryModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-md transition-all active:scale-95 whitespace-nowrap"
                title="Consultar personal activo y turnos por fecha histórica"
              >
                <Calendar className="w-3.5 h-3.5 text-purple-200" />
                <span>🔍 ¿Quién estuvo ese día?</span>
              </button>

              {selectedPeriodMode === 'month' ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-600 dark:text-gray-400">Mes:</span>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="px-3 py-1.5 border rounded-xl dark:bg-gray-850 dark:border-gray-700 dark:text-white text-xs font-mono font-bold"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-850 p-2 rounded-xl border dark:border-gray-700">
                  <div className="flex items-center gap-1">
                    <span className="text-xxs font-bold text-gray-500">Desde:</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-2 py-1 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white text-xs font-mono"
                    />
                  </div>
                  <span className="text-xs text-gray-400">a</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xxs font-bold text-gray-500">Hasta:</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-2 py-1 border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Preset Buttons for Quick Cutoffs */}
          {selectedPeriodMode === 'range' && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="text-xxs font-bold text-gray-400 uppercase tracking-wider">Atajos de Fecha Corte:</span>
              <button
                onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = String(now.getMonth() + 1).padStart(2, '0');
                  setStartDate(`${y}-${m}-01`);
                  setEndDate(`${y}-${m}-15`);
                }}
                className="px-2.5 py-1 text-xxs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
              >
                1 al 15 (Primera Quincena)
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = String(now.getMonth() + 1).padStart(2, '0');
                  const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
                  setStartDate(`${y}-${m}-16`);
                  setEndDate(`${y}-${m}-${lastDay}`);
                }}
                className="px-2.5 py-1 text-xxs font-bold bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
              >
                16 a Fin de Mes
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = String(now.getMonth() + 1).padStart(2, '0');
                  const d = String(now.getDate()).padStart(2, '0');
                  setStartDate(`${y}-${m}-01`);
                  setEndDate(`${y}-${m}-${d}`);
                }}
                className="px-2.5 py-1 text-xxs font-bold bg-brand-primary/10 hover:bg-brand-primary/20 text-brand-primary rounded-lg transition-colors"
              >
                1 al {new Date().getDate()} (Cierre a hoy)
              </button>
            </div>
          )}

          {/* Tarjeta de Resumen de Nómina */}
          {!payrollLoading && payrollList.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700 flex justify-between items-center">
                <div>
                  <span className="text-xxs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Total Horas Acumuladas</span>
                  <div className="text-xl font-black text-gray-800 dark:text-white mt-1 font-mono">
                    {payrollList.filter(a => !a.exclude_from_payroll).reduce((sum, agent) => sum + Number(agent.total_hours || 0), 0).toFixed(1)} hrs
                  </div>
                </div>
                <Clock className="w-8 h-8 text-brand-primary/20" />
              </div>

              <div className="bg-amber-500/5 dark:bg-amber-500/10 p-4 rounded-xl border border-amber-500/25 flex justify-between items-center">
                <div>
                  <span className="text-xxs font-bold text-amber-600 dark:text-amber-450 uppercase tracking-wider">Meta de Horas Trial</span>
                  <div className="text-xl font-black text-amber-600 dark:text-amber-450 mt-1 font-mono">
                    {trialHoursTarget} hrs/promoción
                  </div>
                </div>
                <Award className="w-8 h-8 text-amber-500/20" />
              </div>

              <div className="bg-rose-500/5 dark:bg-rose-500/10 p-4 rounded-xl border border-rose-500/25 flex justify-between items-center">
                <div>
                  <span className="text-xxs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">Total Adelantos / Abonos</span>
                  <div className="text-xl font-black text-rose-600 dark:text-rose-400 mt-1 font-mono">
                    -${Math.round(
                      payrollList.reduce(
                        (sum, agent) =>
                          sum +
                          (agent.bonuses || []).reduce((bSum, b) => {
                            const val = parseFloat(b.amount as any) || 0;
                            return val < 0 ? bSum + Math.abs(val) : bSum;
                          }, 0),
                        0
                      )
                    ).toLocaleString('es-CO')}
                  </div>
                </div>
                <DollarSign className="w-8 h-8 text-rose-500/20" />
              </div>

              <div className="bg-emerald-500/5 dark:bg-emerald-500/10 p-4 rounded-xl border border-emerald-500/25 flex justify-between items-center">
                <div>
                  <span className="text-xxs font-bold text-emerald-600/70 dark:text-emerald-450 uppercase tracking-wider">Costo de Nómina Consolidado</span>
                  <div className="text-xl font-black text-emerald-600 dark:text-emerald-450 mt-1 font-mono">
                    ${Math.round(payrollList.filter(a => !a.exclude_from_payroll).reduce((sum, agent) => sum + Number(agent.total_payment || 0), 0)).toLocaleString('es-CO')}
                  </div>
                </div>
                <DollarSign className="w-8 h-8 text-emerald-500/20" />
              </div>
            </div>
          )}

          {/* Tabla de Nómina */}
          {payrollLoading ? (
            <div className="text-center py-12 text-gray-500">Cargando reportes de nómina...</div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-750">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-850 text-gray-700 dark:text-gray-300 uppercase text-xxs font-bold tracking-wider border-b border-gray-100 dark:border-gray-750">
                    <th className="py-3 px-4">Asesor</th>
                    <th className="py-3 px-4 text-center">Progreso Trial</th>
                    <th className="py-3 px-4 text-center">Horas en Período</th>
                    <th className="py-3 px-4 text-center">Valor Hora</th>
                    <th className="py-3 px-4">Bonos y Adelantos</th>
                    <th className="py-3 px-4 text-right">Total a Pagar</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                  {payrollList.map(agent => {
                    const isTrial = agent.role === 'trial';
                    const trialHist = agent.total_hist_trial || 0;
                    const trialPct = Math.min(100, (trialHist / trialHoursTarget) * 100);

                    return (
                      <tr
                        key={agent.agent_id}
                        className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 text-gray-900 dark:text-gray-100 transition-colors"
                      >
                        {/* Name / Info */}
                        <td className="py-4 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-xs text-gray-800 dark:text-gray-200">
                              {agent.fullname}
                              {isTrial && (
                                <span className="ml-2 bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-450 px-1.5 py-0.5 rounded-full text-xxs font-extrabold uppercase">
                                  En Prueba
                                </span>
                              )}
                            </span>
                            <span className="text-xxs text-gray-500 font-mono mt-0.5">{agent.email}</span>
                            {isEsteban ? (
                              <select
                                value={agent.role}
                                onChange={(e) => handleUpdateAgentRole(agent.agent_id, e.target.value)}
                                className="mt-1 text-xxs font-bold uppercase bg-gray-50 dark:bg-gray-700 dark:text-white border dark:border-gray-600 rounded px-1 py-0.5 w-24 outline-none"
                              >
                                <option value="agent">Asesor</option>
                                <option value="trial">En Prueba</option>
                                <option value="supervisor">Supervisor</option>
                                <option value="admin">Admin</option>
                              </select>
                            ) : (
                              <span className="text-xxs font-bold text-brand-primary uppercase tracking-wider mt-1">{agent.role}</span>
                            )}
                            {isEsteban && (
                              <button
                                type="button"
                                onClick={() => handleTogglePayrollExclusion(agent.agent_id, !!agent.exclude_from_payroll)}
                                className={`mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded transition-all border ${
                                  agent.exclude_from_payroll
                                    ? 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-300 dark:border-gray-600 hover:bg-emerald-500/10 hover:text-emerald-600'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-red-500/10 hover:text-red-500'
                                }`}
                                title={agent.exclude_from_payroll ? "Haz clic para volver a contar el sueldo de esta persona" : "Haz clic para no contar el sueldo de esta persona en el reporte"}
                              >
                                {agent.exclude_from_payroll ? (
                                  <>🚫 Excluido de Nómina ($0)</>
                                ) : (
                                  <>💰 Contar en Nómina</>
                                )}
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Progreso Trial */}
                        <td className="py-4 px-4 text-center">
                          {isTrial ? (
                            <div className="flex flex-col items-center gap-1 max-w-[130px] mx-auto">
                              <div className="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    trialPct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${trialPct}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 font-mono font-bold">
                                {trialHist.toFixed(1)} / {trialHoursTarget} hrs ({trialPct.toFixed(0)}%)
                              </span>
                              {trialPct >= 100 && (
                                <span className="text-[9px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-md mt-0.5 animate-pulse">
                                  🎉 Meta 80h alcanzada
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xxs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-lg">
                              <CheckCircle className="w-3 h-3" /> Graduado Agent
                            </span>
                          )}
                        </td>

                        {/* Hours */}
                        <td className="py-4 px-4 text-center font-mono font-bold">
                          <div className="flex flex-col items-center">
                            <span>{(Number(agent.total_hours) || 0).toFixed(1)} hrs</span>
                            {isTrial && agent.trial_hours !== undefined && (
                              <span className="text-[9px] text-gray-400 font-sans">
                                ({(Number(agent.trial_hours) || 0).toFixed(1)}h trial + {(Number(agent.normal_hours) || 0).toFixed(1)}h agent)
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Rate */}
                        <td className="py-4 px-4 text-center font-mono text-xs">
                          {agent.exclude_from_payroll ? (
                            <span className="text-gray-400 italic text-[11px]">Sin Sueldo</span>
                          ) : (
                            `$${(Number(agent.hourly_rate) || 0).toLocaleString('es-CO')} / h`
                          )}
                        </td>

                        {/* Bonuses and Advances List */}
                        <td className="py-4 px-4">
                          {(() => {
                            const bonusesList = agent.bonuses || [];
                            const totalAdvances = bonusesList.reduce((acc, b) => {
                              const v = parseFloat(b.amount as any) || 0;
                              return v < 0 ? acc + Math.abs(v) : acc;
                            }, 0);
                            const totalBonusesPos = bonusesList.reduce((acc, b) => {
                              const v = parseFloat(b.amount as any) || 0;
                              return v > 0 ? acc + v : acc;
                            }, 0);

                            return (
                              <div className="flex flex-col gap-1.5 min-w-[240px] max-w-[300px]">
                                {bonusesList.length === 0 ? (
                                  <span className="text-xxs text-gray-400 italic">Sin ajustes</span>
                                ) : (
                                  <>
                                    {bonusesList.map(b => {
                                      const numAmount = parseFloat(b.amount as any) || 0;
                                      const isDeduction = numAmount < 0;
                                      return (
                                        <div 
                                          key={b.id} 
                                          className={`flex items-center justify-between gap-2 border rounded-lg px-2 py-1 text-xxs transition-colors ${
                                            isDeduction
                                              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/60 dark:border-rose-900/40 text-rose-800 dark:text-rose-300'
                                              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/60 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                                          }`}
                                        >
                                          <span className="truncate flex-1 min-w-0" title={b.reason}>
                                            {isDeduction ? '💸' : '🎁'} {b.reason}
                                          </span>
                                          <strong className={`font-mono flex-shrink-0 ${isDeduction ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                            {isDeduction ? `-$${Math.abs(numAmount).toLocaleString('es-CO')}` : `+$${numAmount.toLocaleString('es-CO')}`}
                                          </strong>
                                          {agent.status !== 'paid' && (
                                            <div className="flex items-center gap-1 flex-shrink-0">
                                              {isEsteban && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleOpenEditBonus(b, agent)}
                                                  className="text-gray-400 hover:text-amber-500 font-bold cursor-pointer p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                                                  title="Editar este ajuste (Solo Esteban)"
                                                >
                                                  ✏️
                                                </button>
                                              )}
                                              {isEsteban && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleOpenBonusHistory(b, agent)}
                                                  className="text-gray-400 hover:text-indigo-500 font-bold cursor-pointer p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                                                  title="Ver historial de cambios y auditoría"
                                                >
                                                  📜
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteBonus(b.id)}
                                                className="text-red-500 hover:text-red-700 font-bold cursor-pointer p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                                                title="Eliminar ajuste"
                                              >
                                                ✕
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}

                                    {(totalAdvances > 0 || totalBonusesPos > 0) && (
                                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 mt-0.5 border-t border-gray-200/70 dark:border-gray-700/70 text-[10px] font-bold">
                                        {totalAdvances > 0 && (
                                          <span className="text-rose-600 dark:text-rose-400 font-mono bg-rose-500/10 px-1.5 py-0.5 rounded">
                                            Total Adelantos: -${Math.round(totalAdvances).toLocaleString('es-CO')}
                                          </span>
                                        )}
                                        {totalBonusesPos > 0 && (
                                          <span className="text-emerald-600 dark:text-emerald-400 font-mono bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                            Total Bonos: +${Math.round(totalBonusesPos).toLocaleString('es-CO')}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}
                            {agent.status !== 'paid' && (
                              <div className="flex items-center gap-2 mt-1">
                                <button
                                  type="button"
                                  onClick={() => { 
                                    setBonusAgent(agent); 
                                    setBonusType('advance'); 
                                    setBonusAmount('');
                                    setBonusReason('');
                                    setAdvanceChargeCommission(false);
                                    setBonusModalOpen(true); 
                                  }}
                                  className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline flex items-center cursor-pointer"
                                  title="Registrar adelanto de nómina o deducción/abono"
                                >
                                  💸 - Adelanto / Abono
                                </button>
                                <span className="text-gray-300 dark:text-gray-600 text-xxs">|</span>
                                <button
                                  type="button"
                                  onClick={() => { 
                                    setBonusAgent(agent); 
                                    setBonusType('bonus'); 
                                    setBonusAmount('');
                                    setBonusReason('');
                                    setBonusModalOpen(true); 
                                  }}
                                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center cursor-pointer"
                                  title="Registrar bono o incentivo"
                                >
                                  🎁 + Bono
                                </button>
                              </div>
                            )}
                          </div>
                            );
                          })()}
                        </td>

                        {/* Total to pay */}
                        <td className="py-4 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {agent.exclude_from_payroll ? (
                            <span className="text-gray-400 font-sans text-xs italic">
                              $0 <span className="text-[10px] bg-gray-200 dark:bg-gray-750 text-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded ml-1 font-bold">Excluido</span>
                            </span>
                          ) : (
                            `$${Math.round(Number(agent.total_payment) || 0).toLocaleString('es-CO')}`
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded-lg text-xxs font-extrabold uppercase ${
                            agent.status === 'paid'
                              ? 'bg-emerald-500/10 text-emerald-500'
                              : 'bg-amber-500/10 text-amber-500'
                          }`}>
                            {agent.status === 'paid' ? 'CERRADO / PAGADO' : 'BORRADOR'}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-4 text-center">
                          <div className="flex flex-col gap-1.5 items-center min-w-[130px]">
                            {isAdminOrSupervisor && (
                              <button
                                type="button"
                                onClick={() => handleTogglePayrollExclusion(agent.agent_id, !!agent.exclude_from_payroll)}
                                className={`w-full flex items-center justify-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg transition-all border ${
                                  agent.exclude_from_payroll
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                                    : 'bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/50 hover:bg-red-500/10 hover:text-red-500'
                                }`}
                                title={agent.exclude_from_payroll ? "Haz clic para volver a contar el sueldo de esta persona" : "Haz clic para no contar el sueldo de esta persona en el reporte"}
                              >
                                {agent.exclude_from_payroll ? (
                                  <>💰 Incluir en Nómina</>
                                ) : (
                                  <>🚫 Excluir de Nómina ($0)</>
                                )}
                              </button>
                            )}

                            {agent.status !== 'paid' ? (
                              <button
                                onClick={() => handleClosePayroll(agent)}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xxs px-2.5 py-1.5 rounded-lg transition-all shadow-xs flex items-center justify-center gap-1"
                              >
                                <CheckCircle className="w-3 h-3" /> Cerrar Nómina
                              </button>
                            ) : (
                              <div className="flex flex-col items-center gap-1 w-full">
                                <span className="text-xxs text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-md w-full">
                                  <CheckCircle className="w-3 h-3 text-emerald-500" /> Archivado / Pagado
                                </span>
                                {isAdminOrSupervisor && (
                                  <button
                                    type="button"
                                    onClick={() => handleReopenPayroll(agent)}
                                    className="w-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-xxs px-2 py-1 rounded-lg transition-all flex items-center justify-center gap-1"
                                    title="Reabrir nómina para hacer correcciones en horas o bonos"
                                  >
                                    <Unlock className="w-3 h-3" /> Reabrir Nómina
                                  </button>
                                )}
                              </div>
                            )}

                            <button
                              onClick={() => handleOpenStubModal(agent)}
                              className="flex items-center gap-1 text-xxs font-bold text-brand-primary hover:underline mt-0.5"
                            >
                              <FileText className="w-3 h-3" /> Ver Desprendible
                            </button>

                            {role === 'admin' && (
                              <div className="flex flex-col gap-1 w-full mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const contractStatus = agent.contract_status || (agents.find(a => a.id === agent.agent_id)?.status);
                                    handleTerminateAgent({ id: agent.agent_id, fullname: agent.fullname, email: agent.email, status: contractStatus });
                                  }}
                                  className={`w-full text-[10px] font-bold px-2 py-1 rounded-lg border transition-all ${
                                    (agent.contract_status || (agents.find(a => a.id === agent.agent_id)?.status)) === 'inactive'
                                      ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20'
                                      : 'bg-red-500/10 text-red-600 border-red-500/30 hover:bg-red-500/20'
                                  }`}
                                >
                                  {(agent.contract_status || (agents.find(a => a.id === agent.agent_id)?.status)) === 'inactive' ? '🔄 Reactivar' : '❌ Terminar Contrato'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenContractHistory({ id: agent.agent_id, fullname: agent.fullname, email: agent.email })}
                                  className="w-full text-[10px] font-bold px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                                  title="Ver historial de cambios de contrato y reactivaciones"
                                >
                                  📜 Historial Contrato
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const contractStatus = agent.contract_status || (agents.find(a => a.id === agent.agent_id)?.status);
                                    setCertInitialEmployee({
                                      id: agent.agent_id,
                                      fullname: agent.fullname,
                                      email: agent.email,
                                      role: agent.role,
                                      status: contractStatus,
                                      hourly_rate: agent.hourly_rate,
                                    });
                                    setCertModalOpen(true);
                                  }}
                                  className="w-full text-[10px] font-bold px-2 py-1 rounded-lg border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40 transition-all"
                                  title="Generar certificado laboral para este colaborador"
                                >
                                  📄 Certificado Laboral
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Configuración Global del Sistema (Solo Esteban) */}
          {isEsteban && (
            <div className="mt-8 bg-white dark:bg-gray-800 p-6 rounded-2xl border dark:border-gray-700 shadow-xs">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-2 flex items-center gap-2">
                <Settings className="w-5 h-5 text-brand-primary" /> Configuración Global del Sitio y Tarifas
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                Configura el número oficial de WhatsApp que reciben los clientes en el sitio web y las tarifas de nómina.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* Número WhatsApp Contacto */}
                <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1">
                    📱 WhatsApp Oficial de Contacto (Web)
                  </label>
                  <input
                    type="text"
                    value={whatsappContactNumber}
                    onChange={(e) => setWhatsappContactNumber(e.target.value)}
                    placeholder="Ej. 573118587974"
                    className="w-full p-2.5 text-xs font-mono font-bold rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                  />
                  <p className="text-[10px] text-gray-400 mt-1.5 leading-relaxed">
                    Número al cual dirigirán los botones flotantes de WhatsApp, enlaces de ofertas y pie de página de Sheerit.
                  </p>
                </div>

                {/* Valor Hora Normal */}
                <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1">
                    💵 Valor Hora Agente Oficial (COP)
                  </label>
                  <input
                    type="number"
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(Number(e.target.value))}
                    className="w-full p-2.5 text-xs font-mono font-bold rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                  />
                  <p className="text-[10px] text-gray-400 mt-1.5">
                    Tarifa por hora para asesores graduados ($8,333/h).
                  </p>
                </div>

                {/* Valor Hora Prueba */}
                <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1">
                    🌱 Valor Hora Período de Prueba (COP)
                  </label>
                  <input
                    type="number"
                    value={trialHourlyRate}
                    onChange={(e) => setTrialHourlyRate(Number(e.target.value))}
                    className="w-full p-2.5 text-xs font-mono font-bold rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                  />
                  <p className="text-[10px] text-gray-400 mt-1.5">
                    Tarifa por hora para los primeros 80h de prueba ($4,000/h).
                  </p>
                </div>

                {/* Intercalación / Bolsa Grupal Diaria */}
                <div className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1">
                    ⏱️ Intercalación de Turnos / Bolsa Grupal Diaria
                  </label>
                  <select
                    value={maxGroupHoursLimit}
                    onChange={(e) => setMaxGroupHoursLimit(Number(e.target.value))}
                    className="w-full p-2.5 text-xs font-bold rounded-xl border dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white outline-none focus:ring-1 focus:ring-brand-primary"
                  >
                    <option value={10}>Estándar: 10h grupales (2h intercalación: Turno 2 desde las 5:00 PM)</option>
                    <option value={11}>Alta Demanda: 11h grupales (1h intercalación: Turno 2 desde las 4:00 PM)</option>
                    <option value={12}>Máxima Demanda: 12h grupales (Sin intercalación: Turno 2 continuo desde las 3:00 PM)</option>
                  </select>
                  <p className="text-[10px] text-gray-400 mt-1.5 leading-relaxed">
                    Controla cuándo puede iniciar el segundo turno vespertino tras terminar el primer turno a las 3:00 PM.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  disabled={updatingConfig}
                  onClick={handleSaveAdminConfig}
                  className="px-5 py-2.5 bg-brand-primary hover:bg-brand-dark text-white font-bold text-xs rounded-xl shadow-xs transition-all disabled:opacity-50 flex items-center gap-2 active:scale-95 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {updatingConfig ? 'Guardando Ajustes...' : '💾 Guardar Configuración Global'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Edit Slots Modal */}
      {editingAgent && editingDay && (
        <div className="fixed inset-0 bg-black/55 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-xl w-full border dark:border-gray-700 shadow-2xl p-6 relative">
            <button
              onClick={() => { setEditingAgent(null); setEditingDay(null); }}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-150 dark:hover:bg-gray-700 rounded-lg text-gray-400 dark:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold dark:text-white mb-1 flex items-center gap-1.5">
              <Calendar className="text-brand-primary" /> Editar Horario
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Configura los turnos para <strong>{editingAgent.fullname}</strong> el día <strong>{editingDay.label}</strong> ({getFormattedWeekLabel()}).
            </p>

            {modalError && (
              <div className="bg-red-50/10 text-red-800 dark:text-red-200 border border-red-250 dark:border-red-900/50 p-3 rounded-xl mb-4 text-xs">
                {modalError}
              </div>
            )}

            {modalLoading ? (
              <div className="text-center py-8 text-gray-500">Cargando turnos actuales...</div>
            ) : (
              <>
                {/* Atajos Rápidos de Turnos */}
                <div className="mb-3.5 bg-gray-50/80 dark:bg-gray-850/80 p-2.5 rounded-xl border border-gray-200/60 dark:border-gray-700/60">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1.5">
                    ⚡ Turnos Predefinidos (1 Clic)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyShiftPreset('10:00', '15:00', 'break_30', '12:30')}
                      className="px-2.5 py-1 text-xxs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 rounded-lg border border-amber-500/20 hover:bg-amber-500/20 transition-all cursor-pointer"
                      title="Turno mañana (10:00 AM a 3:00 PM - 5 horas con 30m de break)"
                    >
                      🌅 Mañana (10:00 - 15:00)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyShiftPreset('17:00', '22:00', 'break_30', '19:30')}
                      className="px-2.5 py-1 text-xxs font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 rounded-lg border border-indigo-500/20 hover:bg-indigo-500/20 transition-all cursor-pointer"
                      title="Turno tarde normal (5:00 PM a 10:00 PM - 5 horas con 30m de break)"
                    >
                      🌆 Tarde Normal (17:00 - 22:00)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyShiftPreset('16:00', '22:00', 'break_30', '19:00')}
                      className="px-2.5 py-1 text-xxs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-lg border border-emerald-500/20 hover:bg-emerald-500/20 transition-all cursor-pointer"
                      title="Alta demanda: 1h menos de intercalación (4:00 PM a 10:00 PM)"
                    >
                      ⚡ Tarde Alta Demanda (16:00 - 22:00)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyShiftPreset('15:00', '22:00', 'lunch_60', '18:00')}
                      className="px-2.5 py-1 text-xxs font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 rounded-lg border border-purple-500/20 hover:bg-purple-500/20 transition-all cursor-pointer"
                      title="Máxima demanda: Continuo desde las 3:00 PM"
                    >
                      🔥 Tarde Continuo (15:00 - 22:00)
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-4 max-h-[300px] overflow-y-auto pr-1">
                  {editingSlots.length === 0 ? (
                    <div className="text-center py-8 border border-dashed dark:border-gray-700 rounded-xl text-gray-400 dark:text-gray-500 italic text-sm">
                      Sin turnos asignados (Día libre)
                    </div>
                  ) : (
                    editingSlots.map((slot, index) => {
                      return (
                        <div
                          key={index}
                          className="bg-gray-50 dark:bg-gray-850 p-4 rounded-xl border dark:border-gray-700 flex flex-col gap-3 relative animate-fadeIn"
                        >
                          {/* Horario de la Franja */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-gray-600 dark:text-gray-400 min-w-[50px]">Franja:</span>
                            <input
                              type="time"
                              value={sanitizeTimeForInput(slot.start_time)}
                              onChange={(e) => handleSlotChange(index, 'start_time', e.target.value)}
                              className="px-2 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white bg-transparent"
                            />
                            <span className="text-xs text-gray-400">a</span>
                            <input
                              type="time"
                              value={sanitizeTimeForInput(slot.end_time)}
                              onChange={(e) => handleSlotChange(index, 'end_time', e.target.value)}
                              className="px-2 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white bg-transparent"
                            />

                            <span className="text-xxs font-bold text-brand-primary bg-brand-primary/5 px-2 py-1 rounded ml-auto">
                              {calculateSlotHours(slot).toFixed(1)} hrs netas
                            </span>
                          </div>

                          {/* Tipo de Break */}
                          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
                            <span className="text-xs font-bold text-gray-600 dark:text-gray-400 min-w-[50px]">Descanso:</span>
                            {(() => {
                              const [sh, sm] = slot.start_time.split(':').map(Number);
                              const [eh, em] = slot.end_time.split(':').map(Number);
                              const durationHours = (eh * 60 + em - (sh * 60 + sm)) / 60;
                              const needsBreak = durationHours >= 4;
                              
                              if (!needsBreak) {
                                return (
                                  <span className="text-xxs text-gray-450 italic">
                                    No requiere descanso (turno menor a 4 horas)
                                  </span>
                                );
                              }
                              
                              return (
                                <>
                                  <select
                                    value={slot.break_type || 'none'}
                                    onChange={(e) => handleSlotChange(index, 'break_type', e.target.value)}
                                    className="px-2 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white bg-transparent max-w-full"
                                  >
                                    {durationHours < 5 && <option value="none">Sin descanso</option>}
                                    <option value="break_30">Break (30 min)</option>
                                    <option value="lunch_60">Almuerzo (1 hora)</option>
                                    <option value="lunch_120">Descanso largo (2 horas)</option>
                                  </select>

                                  {/* Inicio del Break */}
                                  {slot.break_type && slot.break_type !== 'none' && (
                                    <div className="flex items-center gap-1.5 animate-fadeIn">
                                      <span className="text-xxs font-bold text-gray-500">Hora:</span>
                                      <input
                                        type="time"
                                        value={sanitizeTimeForInput(slot.break_start)}
                                        onChange={(e) => handleSlotChange(index, 'break_start', e.target.value)}
                                        className="px-2 py-1 text-xs border rounded-lg dark:bg-gray-800 dark:border-gray-700 dark:text-white bg-transparent"
                                      />
                                    </div>
                                  )}
                                </>
                              );
                            })()}

                            {/* Delete Slot Button */}
                            <button
                              type="button"
                              onClick={() => handleRemoveSlot(index)}
                              className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-lg transition-colors ml-auto"
                              title="Eliminar franja"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}

            {/* Modal Actions */}
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mt-6 pt-4 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={handleAddSlot}
                disabled={modalLoading || modalSaving}
                className="flex items-center justify-center text-xs font-bold text-brand-primary hover:text-brand-dark px-3 py-2.5 rounded-xl border border-brand-primary/20 hover:border-brand-primary/50 transition-colors w-full sm:w-auto"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Añadir Franja (9h def)
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => { setEditingAgent(null); setEditingDay(null); }}
                  className="flex-1 sm:flex-initial px-4 py-2.5 border rounded-xl hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 text-xs font-bold transition-all text-center"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveModal}
                  disabled={modalLoading || modalSaving}
                  className="flex-1 sm:flex-initial bg-brand-primary hover:bg-brand-dark text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center transition-all disabled:opacity-50 shadow-md"
                >
                  <Save className="w-4 h-4 mr-1.5" />
                  {modalSaving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bonus / Advance Modal (Esteban Only) */}
      {bonusModalOpen && bonusAgent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-md w-full border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative">
            <button
              onClick={() => { setBonusModalOpen(false); setBonusAgent(null); setEditingBonusId(null); }}
              className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full text-gray-400 dark:text-gray-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black dark:text-white mb-1 flex items-center gap-2">
              {editingBonusId ? (
                <>
                  <span className="p-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">✏️</span>
                  <span>Editar {bonusType === 'advance' ? 'Adelanto / Deducción' : 'Bono / Incentivo'}</span>
                </>
              ) : bonusType === 'advance' ? (
                <>
                  <span className="p-1.5 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">💸</span>
                  <span>Registrar Adelanto / Deducción</span>
                </>
              ) : (
                <>
                  <span className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">🎁</span>
                  <span>Registrar Bono / Incentivo</span>
                </>
              )}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Colaborador: <strong>{bonusAgent.fullname}</strong> · Período: <strong>{selectedMonth}</strong>
              {editingBonusId && <span className="ml-2 text-xxs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-2 py-0.5 rounded-full">Modo Edición</span>}
            </p>

            {/* Type Switcher Tabs */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 dark:bg-gray-900 rounded-2xl mb-4">
              <button
                type="button"
                onClick={() => setBonusType('advance')}
                className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  bonusType === 'advance'
                    ? 'bg-rose-600 text-white shadow-md'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                💸 Adelanto (-)
              </button>
              <button
                type="button"
                onClick={() => setBonusType('bonus')}
                className={`py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  bonusType === 'bonus'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                🎁 Bono (+)
              </button>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  {bonusType === 'advance' ? 'Monto Solicitado del Adelanto (COP):' : 'Monto del Bono (COP):'}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-400">$</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Ej. 50000 o 900000"
                    value={bonusAmount}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9]/g, '');
                      setBonusAmount(clean ? parseInt(clean, 10).toLocaleString('es-CO') : '');
                    }}
                    className="w-full pl-7 pr-3 py-2.5 border rounded-xl dark:bg-gray-850 dark:border-gray-700 dark:text-white text-sm font-bold font-mono focus:ring-2 focus:ring-brand-primary outline-none"
                  />
                </div>
              </div>

              {/* Si es adelanto: Opción de Comisión $10k */}
              {bonusType === 'advance' && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={advanceChargeCommission}
                      onChange={(e) => setAdvanceChargeCommission(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-amber-950 dark:text-amber-200 text-xs">
                        Cobrar comisión por adelanto (+${parseInt(advanceCommissionAmount || '10000', 10).toLocaleString('es-CO')} COP)
                      </span>
                      <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 leading-relaxed mt-0.5">
                        Marca esta casilla únicamente si es un adelanto solicitado por el asesor (ej. Melissa). Si es un abono de nómina, pago parcial o ajuste de la empresa (ej. Carol), déjala desmarcada ($0 comisión).
                      </p>
                    </div>
                  </label>

                  {/* Resumen en vivo */}
                  {(() => {
                    const base = Math.abs(parseFloat(bonusAmount.replace(/\./g, '')) || 0);
                    const comm = advanceChargeCommission ? Math.abs(parseFloat(advanceCommissionAmount.replace(/\./g, '')) || 0) : 0;
                    const total = base + comm;
                    return (
                      <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/40 text-[11px] font-medium space-y-1">
                        <div className="flex justify-between text-gray-600 dark:text-gray-400">
                          <span>Adelanto entregado:</span>
                          <span className="font-mono font-bold">${base.toLocaleString('es-CO')} COP</span>
                        </div>
                        {advanceChargeCommission && (
                          <div className="flex justify-between text-amber-700 dark:text-amber-300">
                            <span>Comisión por trámite:</span>
                            <span className="font-mono font-bold">+${comm.toLocaleString('es-CO')} COP</span>
                          </div>
                        )}
                        <div className="flex justify-between font-black text-rose-600 dark:text-rose-400 pt-1 border-t border-amber-200/40">
                          <span>Total a Descontar:</span>
                          <span className="font-mono text-sm">-${total.toLocaleString('es-CO')} COP</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Motivo / Concepto:
                </label>
                <input
                  type="text"
                  placeholder={bonusType === 'advance' ? "Ej. Adelanto brackets, abono 31 oct, comida, etc." : "Ej. Excelente desempeño dominical"}
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                  className="w-full px-3 py-2.5 border rounded-xl dark:bg-gray-850 dark:border-gray-700 dark:text-white text-xs outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6 pt-4 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={() => { setBonusModalOpen(false); setBonusAgent(null); setEditingBonusId(null); }}
                className="px-4 py-2.5 border rounded-xl hover:bg-gray-50 dark:hover:bg-gray-755 text-gray-700 dark:text-gray-300 text-xs font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveBonus}
                disabled={bonusSaving || !bonusAmount}
                className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center transition-all disabled:opacity-50 text-white shadow-md cursor-pointer ${
                  bonusType === 'advance'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                <Save className="w-4 h-4 mr-1.5" />
                {bonusSaving ? 'Guardando...' : (editingBonusId ? 'Actualizar Ajuste' : (bonusType === 'advance' ? 'Descontar Adelanto' : 'Asignar Bono'))}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bonus Audit History Modal (Only for Esteban) */}
      {bonusHistoryModalOpen && selectedBonusInfo && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-lg w-full border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative">
            <button
              onClick={() => { setBonusHistoryModalOpen(false); setSelectedBonusInfo(null); }}
              className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full text-gray-400 dark:text-gray-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-black dark:text-white mb-1 flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">📜</span>
              <span>Historial y Auditoría de Ajuste</span>
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Asesor: <strong>{selectedBonusInfo.agentName}</strong> · Concepto: <em>"{selectedBonusInfo.reason}"</em>
            </p>

            <div className="max-h-80 overflow-y-auto space-y-3 pr-1 text-xs">
              {selectedBonusHistoryLoading ? (
                <div className="text-center py-8 text-gray-400 font-bold">
                  Cargando trazabilidad de cambios...
                </div>
              ) : selectedBonusHistory.length === 0 ? (
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-850 border dark:border-gray-700 text-center text-gray-400">
                  No hay modificaciones previas registradas para este ajuste.
                </div>
              ) : (
                selectedBonusHistory.map((h, idx) => (
                  <div key={h.id || idx} className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-850 border border-gray-200 dark:border-gray-700 space-y-1.5">
                    <div className="flex items-center justify-between text-xxs">
                      <span className={`px-2 py-0.5 rounded-md font-bold uppercase ${
                        h.action === 'edit'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : h.action === 'create'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                      }`}>
                        {h.action === 'edit' ? '✏️ Modificación' : h.action === 'create' ? '✨ Registro Inicial' : '🗑️ Eliminación'}
                      </span>
                      <span className="text-gray-400 font-mono">
                        {h.created_at ? new Date(h.created_at).toLocaleString('es-CO') : ''}
                      </span>
                    </div>

                    <div className="text-xs text-gray-800 dark:text-gray-200 font-medium">
                      {h.action === 'edit' ? (
                        <div className="space-y-1">
                          <div>
                            <span className="text-gray-400 text-xxs block">Monto:</span>
                            <span className="line-through text-gray-400 mr-2">${parseFloat(h.old_amount).toLocaleString('es-CO')}</span>
                            <span className="font-bold text-brand-primary">➜ ${parseFloat(h.new_amount).toLocaleString('es-CO')} COP</span>
                          </div>
                          {h.old_reason !== h.new_reason && (
                            <div>
                              <span className="text-gray-400 text-xxs block">Motivo:</span>
                              <span className="line-through text-gray-400 mr-2">{h.old_reason}</span>
                              <span className="font-bold text-gray-700 dark:text-gray-300">➜ {h.new_reason}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <span>Monto: </span>
                          <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                            ${parseFloat(h.new_amount || h.old_amount).toLocaleString('es-CO')} COP
                          </strong>
                          <p className="text-gray-500 text-xxs mt-0.5">{h.new_reason || h.old_reason}</p>
                        </div>
                      )}
                    </div>

                    <div className="pt-1 text-[10px] text-gray-400 flex items-center justify-between border-t border-gray-200 dark:border-gray-800">
                      <span>Autor: <strong className="text-gray-700 dark:text-gray-300">{h.performed_by}</strong></span>
                      <span className="text-emerald-600 font-bold">Verificado</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end mt-4 pt-3 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={() => { setBonusHistoryModalOpen(false); setSelectedBonusInfo(null); }}
                className="px-5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-bold text-xs cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pay Stub Modal (Desprendible de Pago) */}
      {stubModalOpen && selectedStubAgent && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-2xl w-full border dark:border-gray-700 shadow-2xl p-6 relative print:p-0 print:border-none print:shadow-none print:bg-white print:text-black">
            <button
              onClick={() => { setStubModalOpen(false); setSelectedStubAgent(null); }}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-150 dark:hover:bg-gray-700 rounded-lg text-gray-400 dark:text-gray-300 print:hidden"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header del Desprendible */}
            <div className="border-b dark:border-gray-700 pb-4 mb-4 text-center print:border-b-2 print:border-black">
              <div className="flex justify-center items-center gap-2 mb-1">
                <span className="text-xl font-black text-brand-primary tracking-wider uppercase">SHEERIT PLATFORM</span>
              </div>
              <h3 className="text-lg font-bold text-gray-800 dark:text-white uppercase tracking-wide">
                COMPROBANTE Y DESPRENDIBLE DE NÓMINA
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Liquidación de Servicios de Soporte al Cliente
              </p>
            </div>

            {/* Datos del Asesor y Período */}
            <div className="grid grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-800 p-4 rounded-xl mb-4 border dark:border-gray-700 text-xs print:bg-gray-100 print:text-black">
              <div>
                <span className="text-xxs font-bold text-gray-400 uppercase">Colaborador / Asesor:</span>
                <p className="font-bold text-gray-800 dark:text-white text-sm">{selectedStubAgent.fullname}</p>
                <p className="text-gray-500 font-mono text-xxs">{selectedStubAgent.email}</p>
              </div>
              <div>
                <span className="text-xxs font-bold text-gray-400 uppercase">Período de Liquidación:</span>
                <p className="font-bold text-brand-primary text-sm">
                  {selectedStubAgent.start_date && selectedStubAgent.end_date
                    ? `Del ${selectedStubAgent.start_date} al ${selectedStubAgent.end_date}`
                    : `Mes ${selectedMonth}`}
                </p>
                <p className="text-xxs font-extrabold uppercase mt-0.5 text-amber-600 dark:text-amber-450">
                  Rol: {selectedStubAgent.role}
                </p>
              </div>
            </div>

            {/* Desglose de Conceptos */}
            <div className="border rounded-xl overflow-hidden mb-4 dark:border-gray-700 print:border-black">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase text-xxs font-bold tracking-wider border-b dark:border-gray-700">
                    <th className="py-2.5 px-4">Concepto</th>
                    <th className="py-2.5 px-4 text-center">Horas</th>
                    <th className="py-2.5 px-4 text-center">Tarifa Unit.</th>
                    <th className="py-2.5 px-4 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-750 font-mono text-gray-900 dark:text-slate-100">
                  {/* Trial Hours row if trial hours exist */}
                  {(selectedStubAgent.trial_hours || 0) > 0 && (
                    <tr className="text-gray-900 dark:text-slate-100">
                      <td className="py-3 px-4 font-sans font-semibold text-gray-900 dark:text-slate-100">Horas de Prueba (Trial)</td>
                      <td className="py-3 px-4 text-center font-bold text-gray-900 dark:text-slate-100">{selectedStubAgent.trial_hours?.toFixed(1)} hrs</td>
                      <td className="py-3 px-4 text-center text-gray-900 dark:text-slate-100">${(selectedStubAgent.trial_hourly_rate || 4000).toLocaleString('es-CO')}</td>
                      <td className="py-3 px-4 text-right font-bold text-gray-900 dark:text-white">
                        ${Math.round((selectedStubAgent.trial_hours || 0) * (selectedStubAgent.trial_hourly_rate || 4000)).toLocaleString('es-CO')}
                      </td>
                    </tr>
                  )}

                  {/* Normal Agent Hours row */}
                  {(selectedStubAgent.normal_hours || ((selectedStubAgent.trial_hours || 0) === 0 && selectedStubAgent.total_hours)) > 0 && (
                    <tr className="text-gray-900 dark:text-slate-100">
                      <td className="py-3 px-4 font-sans font-semibold text-gray-900 dark:text-slate-100">Horas Asesor Regular (Agent)</td>
                      <td className="py-3 px-4 text-center font-bold text-gray-900 dark:text-slate-100">
                        {((selectedStubAgent.trial_hours || 0) > 0 ? selectedStubAgent.normal_hours : (selectedStubAgent.normal_hours || selectedStubAgent.total_hours)).toFixed(1)} hrs
                      </td>
                      <td className="py-3 px-4 text-center text-gray-900 dark:text-slate-100">
                        ${(selectedStubAgent.normal_hourly_rate || (selectedStubAgent.hourly_rate && selectedStubAgent.hourly_rate > 6000 ? selectedStubAgent.hourly_rate : 8333)).toLocaleString('es-CO')}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-gray-900 dark:text-white">
                        ${Math.round(
                          (selectedStubAgent.trial_hours || 0) > 0
                            ? (selectedStubAgent.normal_hours * (selectedStubAgent.normal_hourly_rate || (selectedStubAgent.hourly_rate && selectedStubAgent.hourly_rate > 6000 ? selectedStubAgent.hourly_rate : 8333)))
                            : ((selectedStubAgent.normal_hours || selectedStubAgent.total_hours) * (selectedStubAgent.hourly_rate || 8333))
                        ).toLocaleString('es-CO')}
                      </td>
                    </tr>
                  )}

                  {/* Bonuses & Advances rows */}
                  {selectedStubAgent.bonuses && selectedStubAgent.bonuses.length > 0 && (
                    selectedStubAgent.bonuses.map(b => {
                      const numVal = parseFloat(b.amount as any) || 0;
                      const isDeduction = numVal < 0;
                      return (
                        <tr 
                          key={b.id} 
                          className={`text-gray-900 dark:text-slate-100 ${
                            isDeduction ? 'bg-rose-50/40 dark:bg-rose-950/20' : 'bg-emerald-50/20 dark:bg-emerald-950/20'
                          }`}
                        >
                          <td className={`py-2 px-4 font-sans font-semibold ${
                            isDeduction ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'
                          }`}>
                            {isDeduction ? '💸 Adelanto / Deducción:' : '🎁 Bono / Incentivo:'} {b.reason}
                          </td>
                          <td className="py-2 px-4 text-center text-gray-400 dark:text-gray-400">-</td>
                          <td className="py-2 px-4 text-center text-gray-400 dark:text-gray-400">-</td>
                          <td className={`py-2 px-4 text-right font-bold ${
                            isDeduction ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                          }`}>
                            {isDeduction ? `-$${Math.abs(numVal).toLocaleString('es-CO')}` : `+$${numVal.toLocaleString('es-CO')}`}
                          </td>
                        </tr>
                      );
                    })
                  )}

                  {/* Total Row */}
                  <tr className="bg-gray-50 dark:bg-gray-800 text-sm font-bold border-t-2 dark:border-gray-700 text-gray-900 dark:text-white">
                    <td colSpan={3} className="py-3 px-4 text-right font-sans uppercase text-gray-800 dark:text-slate-200">Total Neto a Pagar:</td>
                    <td className="py-3 px-4 text-right text-emerald-600 dark:text-emerald-400 font-mono text-base font-black">
                      ${Math.round(selectedStubAgent.total_payment).toLocaleString('es-CO')}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Note / Status */}
            <div className="flex justify-between items-center text-xxs text-gray-400 mb-6 print:mb-2">
              <span className="font-mono">Estado: {selectedStubAgent.status === 'paid' ? 'ARCHIVADO / CERRADO' : 'BORRADOR DE LIQUIDACIÓN'}</span>
              <span>Generado automáticamente por Sheerit Platform</span>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 print:hidden pt-4 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={() => { setStubModalOpen(false); setSelectedStubAgent(null); }}
                className="px-4 py-2 border rounded-xl hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 text-xs font-bold transition-all"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={handlePrintStub}
                className="bg-brand-primary hover:bg-brand-dark text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center transition-all"
              >
                <Printer className="w-4 h-4 mr-1.5" /> Imprimir / Guardar PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payroll History Modal */}
      {historyModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-4xl w-full border dark:border-gray-700 shadow-2xl p-6 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setHistoryModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-150 dark:hover:bg-gray-700 rounded-lg text-gray-400 dark:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-1 flex items-center gap-2">
              <History className="text-brand-primary" /> Historial de Nóminas Archivadas y Desprendibles
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
              Consulta todas las liquidaciones y cierres de nómina efectuados anteriormente.
            </p>

            {historyLoading ? (
              <div className="text-center py-12 text-gray-500">Cargando historial de desprendibles...</div>
            ) : payrollHistory.length === 0 ? (
              <div className="text-center py-12 text-gray-400 italic">No hay cierres de nómina archivados aún.</div>
            ) : (
              <div className="overflow-y-auto flex-1 border rounded-xl dark:border-gray-750">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase text-xxs font-bold tracking-wider border-b dark:border-gray-750 sticky top-0">
                      <th className="py-3 px-4">Asesor</th>
                      <th className="py-3 px-4">Período / Rango</th>
                      <th className="py-3 px-4 text-center">Horas Pagadas</th>
                      <th className="py-3 px-4 text-right">Total Liquidado</th>
                      <th className="py-3 px-4 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-750 font-mono">
                    {payrollHistory.map(rec => (
                      <tr key={rec.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30">
                        <td className="py-3 px-4 font-sans">
                          <div className="flex flex-col">
                            <span className="font-bold text-gray-800 dark:text-gray-200">{rec.fullname}</span>
                            <span className="text-xxs text-gray-400 font-mono">{rec.email}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-sans">
                          <span className="font-semibold text-brand-primary">
                            {rec.start_date && rec.end_date ? `${rec.start_date} al ${rec.end_date}` : rec.payroll_month}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-bold">
                          {Number(rec.total_hours).toFixed(1)} hrs
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          ${Math.round(Number(rec.total_payment)).toLocaleString('es-CO')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => {
                                setSelectedStubAgent({
                                  agent_id: rec.agent_id,
                                  fullname: rec.fullname,
                                  email: rec.email,
                                  role: rec.current_role || 'agent',
                                  start_date: rec.start_date,
                                  end_date: rec.end_date,
                                  total_hours: Number(rec.total_hours),
                                  trial_hours: Number(rec.trial_hours || 0),
                                  normal_hours: Number(rec.normal_hours || rec.total_hours),
                                  hourly_rate: Number(rec.hourly_rate),
                                  bonuses: [],
                                  total_bonuses: Number(rec.total_bonuses),
                                  total_payment: Number(rec.total_payment),
                                  status: 'paid'
                                });
                                setStubModalOpen(true);
                              }}
                              className="flex items-center gap-1 text-xxs font-bold text-brand-primary hover:underline bg-brand-primary/10 px-2 py-1 rounded-lg"
                            >
                              <FileText className="w-3 h-3" /> Ver Desprendible
                            </button>
                            {isAdminOrSupervisor && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`¿Seguro de reabrir/cancelar este cierre de nómina de ${rec.fullname}?`)) return;
                                  const apiUrl = getApiUrl();
                                  try {
                                    const res = await fetch(`${apiUrl}/api/admin/payroll/reopen`, {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ id: rec.id })
                                    });
                                    const data = await res.json();
                                    if (data.success) {
                                      alert(`🔓 ${data.message}`);
                                      fetchPayrollHistory();
                                      fetchPayrollData();
                                    } else {
                                      alert(`❌ Error al reabrir nómina: ${data.message || data.error}`);
                                    }
                                  } catch (err: any) {
                                    alert(`❌ Error de conexión: ${err.message}`);
                                  }
                                }}
                                className="flex items-center gap-1 text-xxs font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 px-2 py-1 rounded-lg transition-all"
                                title="Reabrir/eliminar este registro cerrado para hacer correcciones"
                              >
                                <Unlock className="w-3 h-3" /> Reabrir
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end mt-4 pt-3 border-t dark:border-gray-700">
              <button
                onClick={() => setHistoryModalOpen(false)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Crear / Editar Empleado */}
      {agentModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-md w-full border dark:border-gray-700 shadow-2xl p-6 relative">
            <button
              onClick={() => setAgentModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4 border-b dark:border-gray-700 pb-3">
              <User className="w-5 h-5 text-brand-primary" />
              <h3 className="text-base font-extrabold text-gray-800 dark:text-white">
                {agentForm.id ? 'Editar Empleado / Colaborador' : '➕ Crear Nuevo Empleado'}
              </h3>
            </div>

            {agentFormError && (
              <div className="bg-red-500/10 text-red-600 border border-red-500/20 p-2.5 rounded-xl mb-4 text-xs font-bold">
                {agentFormError}
              </div>
            )}

            <form onSubmit={handleSaveAgentForm} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  value={agentForm.fullname}
                  onChange={e => setAgentForm({ ...agentForm, fullname: e.target.value })}
                  placeholder="ej: Esclepiades Katherine"
                  className="w-full p-2.5 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">Correo Electrónico *</label>
                <input
                  type="email"
                  required
                  value={agentForm.email}
                  onChange={e => setAgentForm({ ...agentForm, email: e.target.value })}
                  placeholder="ej: katherine@outlook.es"
                  className="w-full p-2.5 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">
                  {agentForm.id ? 'Nueva Contraseña (dejar en blanco para no cambiar)' : 'Contraseña de Acceso *'}
                </label>
                <input
                  type="password"
                  required={!agentForm.id}
                  value={agentForm.password}
                  onChange={e => setAgentForm({ ...agentForm, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full p-2.5 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">Rol de Acceso</label>
                  <select
                    value={agentForm.role}
                    onChange={e => setAgentForm({ ...agentForm, role: e.target.value })}
                    className="w-full p-2.5 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="agent">Asesor (Agent)</option>
                    <option value="trial">Asesor en Prueba (Trial)</option>
                    <option value="admin">Administrador (Admin)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-gray-300 mb-1">Estado de Contrato</label>
                  <select
                    value={agentForm.status}
                    onChange={e => setAgentForm({ ...agentForm, status: e.target.value })}
                    className="w-full p-2.5 border dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white font-bold"
                  >
                    <option value="active">🟢 Activo</option>
                    <option value="inactive">🔴 Terminación de Contrato / Inactivo</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-gray-800 dark:text-gray-200 font-bold">
                  <input
                    type="checkbox"
                    checked={agentForm.exclude_from_payroll}
                    onChange={e => setAgentForm({ ...agentForm, exclude_from_payroll: e.target.checked })}
                    className="w-4 h-4 text-brand-primary rounded"
                  />
                  <span>🚫 Excluir de Nómina y Labores ($0 sueldo)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setAgentModalOpen(false)}
                  className="px-4 py-2 border rounded-xl text-gray-600 dark:text-gray-300 font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={agentFormSaving}
                  className="px-4 py-2 bg-brand-primary hover:bg-brand-secondary text-white font-extrabold rounded-xl shadow-sm"
                >
                  {agentFormSaving ? 'Guardando...' : 'Guardar Empleado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Historial de Auditoría de Contrato */}
      {contractHistoryModalOpen && contractHistoryAgent && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-lg w-full border dark:border-gray-700 shadow-2xl p-6 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setContractHistoryModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-2 border-b dark:border-gray-700 pb-3">
              <History className="w-5 h-5 text-brand-primary" />
              <div>
                <h3 className="text-base font-extrabold text-gray-800 dark:text-white">
                  Historial de Contrato y Cambios
                </h3>
                <p className="text-xs text-gray-500 font-mono">Colaborador: {contractHistoryAgent.fullname} ({contractHistoryAgent.email})</p>
              </div>
            </div>

            {contractHistoryLoading ? (
              <div className="text-center py-12 text-gray-400 text-xs">Cargando historial de contrato...</div>
            ) : contractHistoryList.length === 0 ? (
              <div className="text-center py-12 text-gray-400 italic text-xs">
                No hay registros de terminaciones o reactivaciones previas para este colaborador.
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 pr-1 my-3 space-y-3">
                {contractHistoryList.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-xl border dark:border-gray-750 bg-gray-50 dark:bg-gray-800/80 text-xs flex flex-col gap-1.5 shadow-xs"
                  >
                    <div className="flex justify-between items-center">
                      <span className={`font-extrabold text-xs px-2 py-0.5 rounded border ${
                        rec.action === 'terminated'
                          ? 'bg-red-500/10 text-red-600 border-red-500/20'
                          : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                      }`}>
                        {rec.action === 'terminated' ? '🔴 Terminación de Contrato' : '🟢 Reactivación de Contrato'}
                      </span>
                      <span className="font-mono text-[11px] text-gray-400">
                        {new Date(rec.created_at).toLocaleString('es-CO')}
                      </span>
                    </div>
                    <div className="text-gray-800 dark:text-gray-200 mt-1 font-sans">
                      <strong className="text-gray-500 dark:text-gray-400">Motivo / Descripción:</strong>{' '}
                      <span className="italic">{rec.reason || 'Sin descripción especificada'}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                      Registrado por: <strong>{rec.performed_by}</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={() => setContractHistoryModalOpen(false)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Auditoría de Logs de Sistema */}
      {systemLogsModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-2xl w-full border dark:border-gray-700 shadow-2xl p-6 relative max-h-[85vh] flex flex-col">
            <button
              onClick={() => setSystemLogsModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-3 border-b dark:border-gray-700 pb-3">
              <Activity className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <div>
                <h3 className="text-base font-extrabold text-gray-800 dark:text-white">
                  Auditoría y Logs de Actividad del Sistema
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Registro de acciones de colaboradores y eventos clave del panel.
                </p>
              </div>
            </div>

            {systemLogsLoading ? (
              <div className="text-center py-12 text-gray-400 text-xs">Cargando registros de auditoría...</div>
            ) : systemLogsList.length === 0 ? (
              <div className="text-center py-12 text-gray-400 italic text-xs">
                No hay registros de auditoría almacenados en el sistema.
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 pr-1 my-3 space-y-2.5">
                {systemLogsList.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl border dark:border-gray-750 bg-gray-50 dark:bg-gray-800/80 text-xs flex flex-col gap-1 shadow-xs"
                  >
                    <div className="flex justify-between items-center flex-wrap gap-1">
                      <span className="font-extrabold text-xs text-purple-700 dark:text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                        {log.action_type || 'ACCION'}
                      </span>
                      <span className="font-mono text-[11px] text-gray-400">
                        {new Date(log.created_at).toLocaleString('es-CO')}
                      </span>
                    </div>
                    <p className="text-gray-800 dark:text-gray-200 mt-1 font-medium text-xs">
                      {log.description}
                    </p>
                    <div className="text-[10px] text-gray-400 font-mono mt-1 flex justify-between">
                      <span>Asesor: <strong>{log.agent_name || log.agent_email}</strong> ({log.agent_email})</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-3 border-t dark:border-gray-700">
              <button
                type="button"
                onClick={() => setSystemLogsModalOpen(false)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Consulta de Horarios & Personal por Fecha Histórica */}
      {dateQueryModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white dark:bg-gray-850 rounded-2xl max-w-3xl w-full border dark:border-gray-700 shadow-2xl p-6 relative max-h-[90vh] flex flex-col">
            <button
              onClick={() => setDateQueryModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-400 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 border-b dark:border-gray-700 pb-3">
              <div className="p-2.5 bg-purple-500/10 rounded-xl text-purple-600 dark:text-purple-400 border border-purple-500/20">
                <Calendar className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                  Buscador de Horarios & Personal por Fecha Histórica
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Consulta quién estuvo programado en un día específico, incluyendo contratos que finalizaron posteriormente.
                </p>
              </div>
            </div>

            {/* Controles de Selección de Fecha y Filtros */}
            <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-xl border dark:border-gray-700 mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300">Fecha a Consultar:</label>
                <input
                  type="date"
                  value={queryDateStr}
                  onChange={(e) => setQueryDateStr(e.target.value)}
                  className="px-3 py-1.5 border rounded-xl dark:bg-gray-850 dark:border-gray-600 text-xs font-mono font-bold dark:text-white"
                />
              </div>

              {/* Atajos de Fechas */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setQueryDateStr('2026-07-15')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                    queryDateStr === '2026-07-15'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border dark:border-gray-600 hover:bg-gray-100'
                  }`}
                >
                  15 de Julio
                </button>
                <button
                  onClick={() => {
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    setQueryDateStr(formatDateYMD(yesterday));
                  }}
                  className="px-2.5 py-1 text-xs font-bold bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border dark:border-gray-600 rounded-lg hover:bg-gray-100 transition-all"
                >
                  Ayer
                </button>
                <button
                  onClick={() => setQueryDateStr(formatDateYMD(new Date()))}
                  className="px-2.5 py-1 text-xs font-bold bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border dark:border-gray-600 rounded-lg hover:bg-gray-100 transition-all"
                >
                  Hoy
                </button>
              </div>

              <div className="w-full pt-2 border-t dark:border-gray-700 flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={queryIncludeTerminated}
                    onChange={(e) => setQueryIncludeTerminated(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded focus:ring-purple-500"
                  />
                  <span>Mostrar colaboradores con contratos finalizados posteriormente</span>
                </label>

                <span className="text-[11px] text-gray-400 font-mono">
                  Día de la semana: <strong className="text-purple-600 dark:text-purple-400 uppercase font-bold">{getAgentsStatusForDate(queryDateStr).dayLabel}</strong>
                </span>
              </div>
            </div>

            {/* Tarjetas de Resumen Diario */}
            {(() => {
              const data = getAgentsStatusForDate(queryDateStr);
              const totalActiveCount = data.results.length;
              const totalHoursDay = data.results.reduce((sum, r) => sum + r.totalNetHours, 0);
              const totalCostDay = data.results.reduce((sum, r) => sum + r.dailyEstEarnings, 0);

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                    <div className="bg-purple-500/5 dark:bg-purple-500/10 p-3 rounded-xl border border-purple-500/20 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-extrabold text-purple-600 dark:text-purple-400 uppercase tracking-wider">Personal Programado</span>
                        <div className="text-lg font-black text-gray-900 dark:text-white mt-0.5">{totalActiveCount} colaboradores</div>
                      </div>
                      <Users className="w-7 h-7 text-purple-500/20" />
                    </div>

                    <div className="bg-blue-500/5 dark:bg-blue-500/10 p-3 rounded-xl border border-blue-500/20 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-extrabold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Horas Programadas</span>
                        <div className="text-lg font-black text-gray-900 dark:text-white mt-0.5 font-mono">{totalHoursDay.toFixed(1)} hrs</div>
                      </div>
                      <Clock className="w-7 h-7 text-blue-500/20" />
                    </div>

                    <div className="bg-emerald-500/5 dark:bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Costo Est. Día</span>
                        <div className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono">${Math.round(totalCostDay).toLocaleString('es-CO')}</div>
                      </div>
                      <DollarSign className="w-7 h-7 text-emerald-500/20" />
                    </div>
                  </div>

                  {/* Tabla de Resultados por Agente */}
                  <div className="overflow-y-auto flex-1 border border-gray-200 dark:border-gray-700 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 uppercase text-[10px] font-bold tracking-wider border-b border-gray-200 dark:border-gray-700 sticky top-0">
                          <th className="py-2.5 px-3">Asesor / Empleado</th>
                          <th className="py-2.5 px-3 text-center">Estado del Contrato</th>
                          <th className="py-2.5 px-3">Turno Programado</th>
                          <th className="py-2.5 px-3 text-center">Horas Netas</th>
                          <th className="py-2.5 px-3 text-right">Pago Proyectado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-750">
                        {data.results.map((res) => (
                          <tr key={res.agent.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/60 transition-colors">
                            <td className="py-3 px-3">
                              <div className="flex flex-col">
                                <span className="font-bold text-gray-900 dark:text-white text-xs">{res.agent.fullname}</span>
                                <span className="text-[10px] text-gray-500 font-mono">{res.agent.email}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className={`px-2 py-1 rounded-md text-[10px] font-extrabold border ${res.statusBadgeClass}`}>
                                {res.statusLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              {res.slots.length === 0 ? (
                                <span className="text-gray-400 italic text-[11px]">Día Libre / Sin turno</span>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  {res.slots.map((s: any, sIdx: number) => (
                                    <div key={sIdx} className="flex items-center gap-1.5 font-mono text-[11px] text-gray-800 dark:text-gray-200">
                                      <Clock className="w-3 h-3 text-indigo-500" />
                                      <span>{s.start_time.substring(0, 5)} - {s.end_time.substring(0, 5)}</span>
                                      {s.break_type && s.break_type !== 'none' && (
                                        <span className="text-[9px] bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-1 py-0.2 rounded font-sans">
                                          {s.break_type === 'break_30' ? 'Desc. 30m' : s.break_type === 'lunch_60' ? 'Alm. 60m' : 'Alm. 120m'}
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center font-mono font-bold text-gray-900 dark:text-white">
                              {res.totalNetHours > 0 ? `${res.totalNetHours.toFixed(1)} hrs` : '0 hrs'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {res.agent.exclude_from_payroll ? (
                                <span className="text-gray-400 italic font-sans text-[11px]">$0 (Excluido)</span>
                              ) : (
                                `$${Math.round(res.dailyEstEarnings).toLocaleString('es-CO')}`
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              );
            })()}

            <div className="flex justify-end gap-2 pt-4 border-t dark:border-gray-700 mt-3">
              <button
                type="button"
                onClick={() => setDateQueryModalOpen(false)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {approvalModal?.open && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 border border-amber-300 dark:border-amber-700/70 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-amber-700 dark:text-amber-400">
                  {approvalModal.mode === 'reason' && '⏰ Cambio con menos de 24 horas'}
                  {approvalModal.mode === 'duplicate' && '⚠️ Solicitud ya enviada — Habla con Esteban'}
                  {approvalModal.mode === 'sent' && '✅ Solicitud enviada a Esteban'}
                </h3>
                {approvalModal.nearTermDays.length > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Afecta: <strong>{approvalModal.nearTermDays.join(', ')}</strong>
                    {approvalModal.requestId ? ` · Solicitud #${approvalModal.requestId}` : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setApprovalModal(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-lg leading-none px-1"
              >
                ×
              </button>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl p-3 text-sm text-amber-900 dark:text-amber-200">
              {approvalModal.message}
            </div>

            {approvalModal.changes.length > 0 && (
              <div className="bg-gray-50 dark:bg-gray-800/70 rounded-xl p-3 text-xs text-gray-700 dark:text-gray-300 space-y-1">
                <div className="font-bold text-gray-900 dark:text-gray-100">Cambios solicitados:</div>
                {approvalModal.changes.map((ch, idx) => (
                  <div key={idx}>• {ch}</div>
                ))}
              </div>
            )}

            {approvalModal.mode === 'reason' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                  Razón por la que necesitas cambiar o cancelar este turno pactado *
                </label>
                <textarea
                  value={approvalReason}
                  onChange={(e) => {
                    setApprovalReason(e.target.value);
                    if (approvalError) setApprovalError('');
                  }}
                  rows={3}
                  placeholder="Ej. Corte de luz programado, urgencia médica, calamidad doméstica..."
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 p-3 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                {approvalError && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">{approvalError}</p>
                )}
              </div>
            )}

            {approvalModal.mode === 'duplicate' && (
              <p className="text-xs text-gray-600 dark:text-gray-300">
                No es necesario volver a intentar guardar o eliminar el turno: tu solicitud sigue pendiente en el panel de Esteban. <strong>Escríbele directamente por WhatsApp</strong> explicándole la razón para que te la apruebe.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setApprovalModal(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                {approvalModal.mode === 'reason' ? 'Cancelar' : 'Entendido'}
              </button>
              {approvalModal.mode === 'reason' && (
                <button
                  type="button"
                  disabled={approvalSubmitting}
                  onClick={handleSubmitApprovalWithReason}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-xs font-bold text-white shadow-sm"
                >
                  {approvalSubmitting ? 'Enviando...' : 'Enviar solicitud a Esteban'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <EmploymentCertificateModal
        isOpen={certModalOpen}
        onClose={() => {
          setCertModalOpen(false);
          setCertInitialEmployee(null);
        }}
        employees={
          agents.length > 0
            ? agents.map((a) => ({
                id: a.id,
                fullname: a.fullname,
                email: a.email,
                role: a.role,
                status: a.status,
                hourly_rate: payrollList.find((p) => p.agent_id === a.id)?.hourly_rate,
              }))
            : payrollList.map((p) => ({
                id: p.agent_id,
                fullname: p.fullname,
                email: p.email,
                role: p.role,
                status: p.contract_status,
                hourly_rate: p.hourly_rate,
              }))
        }
        initialEmployee={certInitialEmployee}
      />
    </div>
  );
};
