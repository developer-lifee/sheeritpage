import React, { useState, useEffect } from 'react';
import { Shield, Phone, Key, Tv, Lock, Eye, EyeOff, RefreshCw, CheckCircle, AlertCircle, Copy, LogOut, ExternalLink, Check, Smartphone, Globe, CreditCard, X } from 'lucide-react';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';
import { calculatePSEFee } from '../utils/fees';

interface ClientAccount {
  id: number;
  rowIndex?: number | null;
  platform: string;
  email: string;
  password?: string;
  accessUrl?: string;
  profile: string;
  rawProfile?: string;
  vencimiento: string;
  renewalPrice?: number;
  canRenew?: boolean;
  isPendingDelivery?: boolean;
  isAutomated?: boolean;
  automationType?: string;
  automationLabel?: string;
  isGuestAccess?: boolean;
  guestPhone?: string | null;
  isLimitedPlatform?: boolean;
  devicesUsed?: number | null;
  devicesRemaining?: number | null;
  maxDevices?: number | null;
  registeredDevices?: string[];
}

function getExpirationStatus(vencimiento?: string): { status: 'expired' | 'expiring_soon' | 'active' | 'unknown'; daysLeft: number | null } {
  if (!vencimiento) return { status: 'unknown', daysLeft: null };
  const clean = String(vencimiento).trim();
  if (!clean || clean.toLowerCase().includes('curso') || clean.toLowerCase().includes('n/a')) {
    return { status: 'unknown', daysLeft: null };
  }
  const isoMatch = clean.match(/^(\d{4}-\d{2}-\d{2})/);
  const parsed = isoMatch ? new Date(`${isoMatch[1]}T23:59:59`) : new Date(clean);
  if (isNaN(parsed.getTime())) return { status: 'unknown', daysLeft: null };
  const daysLeft = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (daysLeft <= 0) return { status: 'expired', daysLeft };
  if (daysLeft <= 7) return { status: 'expiring_soon', daysLeft };
  return { status: 'active', daysLeft };
}

interface Account2faResult {
  code?: string;
  link?: string;
  snippet?: string;
  message?: string;
  type?: string;
}

export default function ClientLoginView() {
  const { getWaLink } = useWhatsAppContact();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Input Phone, 2: Input OTP, 3: Dashboard
  const [loading, setLoading] = useState(false);
  const [requesting2fa, setRequesting2fa] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<ClientAccount[]>([]);
  const [showPass, setShowPass] = useState<Record<number, boolean>>({});
  const [accountResults, setAccountResults] = useState<Record<number, Account2faResult>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'otp' | 'password'>('otp');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [whatsappOfflineHint, setWhatsappOfflineHint] = useState(false);
  const [sessionToken, setSessionToken] = useState<string>(() => (
    typeof window !== 'undefined' ? (localStorage.getItem('client_session_token') || '') : ''
  ));
  const [hasPassword, setHasPassword] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordModalMsg, setPasswordModalMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [guestEditorId, setGuestEditorId] = useState<number | null>(null);
  const [guestInput, setGuestInput] = useState('');
  const [savingGuest, setSavingGuest] = useState(false);
  const [guestMsg, setGuestMsg] = useState<{ id: number; type: 'error' | 'success'; text: string } | null>(null);
  const [renewAccount, setRenewAccount] = useState<ClientAccount | null>(null);
  const [renewMonths, setRenewMonths] = useState<1 | 3 | 6>(1);
  const [renewingLoading, setRenewingLoading] = useState(false);
  const [renewError, setRenewError] = useState<string | null>(null);

  const handleOpenRenewModal = (acc: ClientAccount) => {
    setRenewAccount(acc);
    setRenewMonths(1);
    setRenewError(null);
    setRenewingLoading(false);
  };

  const handleStartRenewalPayment = async () => {
    if (!renewAccount) return;
    setRenewingLoading(true);
    setRenewError(null);
    try {
      const res = await fetch(`${API_BASE}/api/client/renew-bold`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          accountId: renewAccount.id,
          platform: renewAccount.platform,
          email: renewAccount.email,
          months: renewMonths,
          sessionToken
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.paymentUrl) {
        throw new Error(data.message || 'No se pudo generar el enlace de pago en Bold.');
      }
      window.location.href = data.paymentUrl;
    } catch (err: any) {
      setRenewError(err.message || 'Error al iniciar la pasarela de pago.');
      setRenewingLoading(false);
    }
  };

  const handleSaveGuestPhone = async (acc: ClientAccount) => {
    const cleanGuest = guestInput.replace(/\D/g, '');
    if (cleanGuest.length < 10) {
      setGuestMsg({ id: acc.id, type: 'error', text: 'Ingresa un número válido (mínimo 10 dígitos).' });
      return;
    }
    setSavingGuest(true);
    setGuestMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/client/guest-phone`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          sessionToken,
          accountId: acc.id,
          guestPhone: cleanGuest,
          platform: acc.platform,
          email: acc.email,
          rawProfile: acc.rawProfile || ''
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'No se pudo guardar el número invitado');
      }
      setAccounts(prev => prev.map(a => a.id === acc.id ? { ...a, guestPhone: data.guestPhone } : a));
      setGuestEditorId(null);
      setGuestInput('');
      setGuestMsg({ id: acc.id, type: 'success', text: 'Invitado guardado correctamente.' });
      setTimeout(() => setGuestMsg(prev => (prev?.id === acc.id ? null : prev)), 3500);
    } catch (err: any) {
      setGuestMsg({ id: acc.id, type: 'error', text: err.message || 'Error guardando invitado' });
    } finally {
      setSavingGuest(false);
    }
  };

  const handleRemoveGuestPhone = async (acc: ClientAccount) => {
    setSavingGuest(true);
    setGuestMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/client/guest-phone`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({
          sessionToken,
          accountId: acc.id,
          platform: acc.platform,
          email: acc.email,
          rawProfile: acc.rawProfile || ''
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'No se pudo eliminar el número invitado');
      }
      setAccounts(prev => prev.map(a => a.id === acc.id ? { ...a, guestPhone: null } : a));
      setGuestEditorId(null);
      setGuestInput('');
      setGuestMsg({ id: acc.id, type: 'success', text: 'Número invitado eliminado.' });
      setTimeout(() => setGuestMsg(prev => (prev?.id === acc.id ? null : prev)), 3500);
    } catch (err: any) {
      setGuestMsg({ id: acc.id, type: 'error', text: err.message || 'Error eliminando invitado' });
    } finally {
      setSavingGuest(false);
    }
  };

  const API_BASE = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
    ? 'http://localhost:3000'
    : window.location.origin;

  useEffect(() => {
    // Auto-login si viene de pasarela de pago o sesión guardada
    const urlParams = new URLSearchParams(window.location.search);
    const telParam = urlParams.get('tel') || urlParams.get('phone');
    const storedPhone = localStorage.getItem('client_session_phone') || localStorage.getItem('sheerit_client_phone');
    const targetPhone = telParam || storedPhone;

    if (targetPhone) {
      const cleanTarget = targetPhone.replace(/\D/g, '');
      if (cleanTarget.length >= 7) {
        setPhone(cleanTarget);
        setLoading(true);
        fetch(`${API_BASE}/api/client/auto-session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: cleanTarget })
        })
          .then(res => res.json())
          .then(data => {
            if (data.success && Array.isArray(data.accounts)) {
              setAccounts(data.accounts);
              if (data.sessionToken) {
                setSessionToken(data.sessionToken);
                localStorage.setItem('client_session_token', data.sessionToken);
              }
              setHasPassword(Boolean(data.hasPassword));
              setStep(3);
            }
          })
          .catch(err => console.warn("Auto-session check:", err))
          .finally(() => setLoading(false));
      }
    }
  }, []);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    setWhatsappOfflineHint(false);

    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone) {
      setError('Por favor ingresa un número de teléfono válido.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/client/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        if (data.whatsappOffline) {
          setWhatsappOfflineHint(true);
        }
        throw new Error(data.message || 'No se pudo enviar el código OTP');
      }

      setSuccess(data.message || 'Código OTP enviado a tu WhatsApp.');
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Error de red al solicitar el código');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone || !loginPassword) {
      setError('Ingresa tu número de WhatsApp y tu contraseña.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/client/login-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, password: loginPassword })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'No se pudo iniciar sesión con contraseña.');
      }

      setAccounts(data.accounts || []);
      if (data.sessionToken) {
        setSessionToken(data.sessionToken);
        localStorage.setItem('client_session_token', data.sessionToken);
      }
      localStorage.setItem('client_session_phone', cleanPhone);
      setHasPassword(true);
      setLoginPassword('');
      setWhatsappOfflineHint(false);
      setSuccess('Inicio de sesión exitoso con tu contraseña.');
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión con contraseña');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordModalMsg(null);

    if (newPassword.length < 6) {
      setPasswordModalMsg({ type: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordModalMsg({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }

    setSavingPassword(true);
    try {
      const response = await fetch(`${API_BASE}/api/client/set-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({ phone, newPassword, sessionToken })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'No se pudo guardar la contraseña.');
      }
      setHasPassword(true);
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordModal(false);
      setSuccess(data.message || 'Contraseña de respaldo guardada con éxito.');
    } catch (err: any) {
      setPasswordModalMsg({ type: 'error', text: err.message || 'Error guardando contraseña.' });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    const cleanPhone = phone.replace(/\D/g, '');
    try {
      const response = await fetch(`${API_BASE}/api/client/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone, code: code.trim() })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'El código ingresado es inválido o ha expirado');
      }

      setAccounts(data.accounts);
      if (data.sessionToken) {
        setSessionToken(data.sessionToken);
        localStorage.setItem('client_session_token', data.sessionToken);
      }
      setHasPassword(Boolean(data.hasPassword));
      localStorage.setItem('client_session_phone', cleanPhone);
      setSuccess('Inicio de sesión exitoso.');
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Código incorrecto');
    } finally {
      setLoading(false);
    }
  };

  const getOrCreateDeviceToken = () => {
    try {
      const existing = localStorage.getItem('sheerit_device_id');
      if (existing && existing.length >= 8) return existing;
      const generated = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? crypto.randomUUID()
        : `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem('sheerit_device_id', generated);
      return generated;
    } catch {
      return '';
    }
  };

  const handleRequest2fa = async (accountId: number) => {
    setRequesting2fa(accountId);
    setError(null);
    setSuccess(null);

    try {
      const targetAcc = accounts.find(a => a.id === accountId);
      if (targetAcc && targetAcc.isAutomated === false) {
        setError('Esta cuenta no está automatizada. Por favor solicita el código directamente con un asesor por WhatsApp.');
        return;
      }

      const deviceToken = getOrCreateDeviceToken();
      const response = await fetch(`${API_BASE}/api/client/request-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          accountId,
          email: targetAcc?.email,
          platform: targetAcc?.platform,
          deviceToken
        })
      });

      const data = await response.json();
      if (data.deviceToken) {
        try { localStorage.setItem('sheerit_device_id', data.deviceToken); } catch {}
      }
      if (!response.ok || !data.success) {
        if (data.unautomated) {
          throw new Error(data.message || 'Esta cuenta no está automatizada. Solicita el código directamente a un asesor por WhatsApp.');
        }
        if (data.limitReached) {
          setAccounts(prev => prev.map(a => a.id === accountId ? { ...a, devicesRemaining: 0, devicesUsed: data.devicesUsed || 3 } : a));
          throw new Error(data.message || 'Límite de 3 dispositivos alcanzado para esta cuenta.');
        }
        throw new Error(data.message || 'No se pudo generar la solicitud de código');
      }

      if (typeof data.devicesRemaining === 'number' || Array.isArray(data.registeredDevices)) {
        setAccounts(prev => prev.map(a => a.id === accountId ? {
          ...a,
          ...(typeof data.devicesRemaining === 'number' ? { devicesRemaining: data.devicesRemaining, devicesUsed: data.devicesUsed } : {}),
          ...(Array.isArray(data.registeredDevices) ? { registeredDevices: data.registeredDevices } : {})
        } : a));
      }

      setAccountResults(prev => ({
        ...prev,
        [accountId]: {
          code: data.code,
          link: data.link,
          snippet: data.snippet,
          message: data.message,
          type: data.type
        }
      }));

      const isLimited = data.isLimitedPlatform || (typeof data.devicesRemaining === 'number' && typeof data.maxDevices === 'number');
      const deviceRecognizedNote = data.deviceAlreadyRegistered && data.deviceLabel
        ? ` Dispositivo ya reconocido (${data.deviceLabel}) — sin consumir cupo nuevo.`
        : (data.isNewDevice && data.deviceLabel ? ` Dispositivo registrado: ${data.deviceLabel}.` : '');
      const remainingNote = (isLimited && typeof data.devicesRemaining === 'number')
        ? ` (Te quedan ${data.devicesRemaining} de ${data.maxDevices || 3} dispositivos)${deviceRecognizedNote}`
        : '';

      if (data.code) {
        setSuccess(`¡Código generado con éxito: ${data.code}!${remainingNote}`);
      } else if (data.link) {
        setSuccess(`¡Enlace de acceso listo!${remainingNote}`);
      } else {
        setSuccess((data.message || 'Buscando código en buzón...') + remainingNote);
      }
    } catch (err: any) {
      setError(err.message || 'Error de red al consultar código');
    } finally {
      setRequesting2fa(null);
    }
  };

  const togglePasswordVisibility = (id: number) => {
    setShowPass(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setSuccess(`${label} copiado al portapapeles.`);
    setTimeout(() => setSuccess(null), 3000);
  };

  const handleLogout = () => {
    localStorage.removeItem('client_session_phone');
    localStorage.removeItem('sheerit_client_phone');
    localStorage.removeItem('client_session_token');
    setPhone('');
    setCode('');
    setLoginPassword('');
    setSessionToken('');
    setHasPassword(false);
    setShowPasswordModal(false);
    setAccounts([]);
    setStep(1);
    setSuccess(null);
    setError(null);
  };

  return (
    <div className="max-w-md md:max-w-4xl mx-auto p-6 text-gray-800 dark:text-white min-h-[70vh] flex flex-col justify-center">
      
      {step === 1 && (
        <div className="max-w-md w-full mx-auto bg-white dark:bg-slate-900/60 backdrop-blur-md p-8 rounded-2xl border border-gray-150 dark:border-slate-800 space-y-6 shadow-md">
          <div className="text-center">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-indigo-500/20 text-indigo-500 dark:text-indigo-400">
              <Shield size={32} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-800 dark:text-white">Ingreso de Clientes</h2>
            <p className="text-gray-500 dark:text-slate-400 text-sm mt-1">
              Verifica tu identidad para ver tus credenciales o solicitar códigos 2FA.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 dark:bg-slate-950 rounded-xl border border-gray-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => { setAuthMode('otp'); setError(null); setWhatsappOfflineHint(false); }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${authMode === 'otp' ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-gray-500 dark:text-slate-400 hover:text-gray-700'}`}
            >
              <Smartphone size={13} /> Código WhatsApp
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('password'); setError(null); setWhatsappOfflineHint(false); }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${authMode === 'password' ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-gray-500 dark:text-slate-400 hover:text-gray-700'}`}
            >
              <Lock size={13} /> Con Contraseña
            </button>
          </div>

          <form onSubmit={authMode === 'otp' ? handleRequestOtp : handlePasswordLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-400 dark:text-slate-400 uppercase tracking-wider">
                Ingresa tu número de WhatsApp
              </label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="Ej: 573112513995"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  className="w-full bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl py-3 pl-4 pr-10 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500/50"
                />
                <Phone size={16} className="absolute right-3.5 top-4 text-gray-400 dark:text-slate-500" />
              </div>
              <p className="text-[10px] text-gray-400 dark:text-slate-500">
                Formato internacional con prefijo de país. Ej: 57 para Colombia.
              </p>
            </div>

            {authMode === 'password' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-400 dark:text-slate-400 uppercase tracking-wider">
                  Tu contraseña de respaldo
                </label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    placeholder="Ingresa tu contraseña"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    className="w-full bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl py-3 pl-4 pr-10 text-gray-800 dark:text-white placeholder-gray-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(prev => !prev)}
                    className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600 dark:text-slate-500"
                  >
                    {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 dark:text-slate-500">
                  Funciona incluso si WhatsApp está temporalmente fuera de línea.
                </p>
              </div>
            )}

            {error && (
              <div className="space-y-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 dark:text-rose-400 text-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{error}</span>
                </div>
                {whatsappOfflineHint && authMode === 'otp' && (
                  <button
                    type="button"
                    onClick={() => { setAuthMode('password'); setError(null); setWhatsappOfflineHint(false); }}
                    className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg transition-colors text-center"
                  >
                    Ingresar con mi contraseña
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-medium rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/5"
            >
              {loading ? (
                <>
                  <RefreshCw size={16} className="animate-spin" /> {authMode === 'otp' ? 'Enviando...' : 'Verificando...'}
                </>
              ) : (
                <>
                  {authMode === 'otp' ? 'Obtener Código OTP por WhatsApp' : 'Ingresar con Contraseña'}
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {step === 2 && (
        <div className="max-w-md w-full mx-auto bg-white dark:bg-slate-900/60 backdrop-blur-md p-8 rounded-2xl border border-gray-150 dark:border-slate-800 space-y-6 shadow-md">
          <div className="text-center">
            <div className="w-16 h-16 bg-indigo-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-indigo-500/20 text-indigo-500 dark:text-indigo-400">
              <Key size={32} />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-800 dark:text-white">Verificación OTP</h2>
            <p className="text-gray-500 dark:text-slate-400 text-sm mt-1">
              Ingresa el código OTP de 6 dígitos que enviamos al chat de WhatsApp de @{phone}.
            </p>
          </div>

          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-gray-400 dark:text-slate-400 uppercase tracking-wider">
                Código de 6 dígitos
              </label>
              <input
                type="text"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="w-full bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl py-3 text-center text-2xl tracking-widest font-bold font-mono text-indigo-500 dark:text-indigo-400 focus:outline-none focus:border-indigo-500/50"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 dark:text-rose-400 text-xs">
                <AlertCircle size={14} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs">
                <CheckCircle size={14} className="shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/3 py-3 px-4 bg-gray-150 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-white font-medium rounded-xl transition-all duration-200"
              >
                Atrás
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-2/3 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-medium rounded-xl transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/5"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" /> Verificando...
                  </>
                ) : (
                  <>
                    Ingresar
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {step === 3 && (
        <div className="w-full space-y-6">
          {/* Header */}
          <div className="bg-white dark:bg-slate-900/60 backdrop-blur-md p-6 rounded-2xl border border-gray-150 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-gray-800 dark:text-white flex items-center gap-2">
                👋 Mis Servicios Contratados
              </h2>
              <p className="text-gray-500 dark:text-slate-400 text-xs mt-1">
                Consulta los accesos o solicita códigos de seguridad de tus perfiles vigentes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setPasswordModalMsg(null); setShowPasswordModal(prev => !prev); }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-xl transition-colors"
              >
                <Lock size={12} /> {hasPassword ? 'Cambiar Contraseña' : 'Mi Contraseña'}
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/20 text-rose-500 dark:text-rose-400 rounded-xl transition-colors"
              >
                <LogOut size={12} /> Salir
              </button>
            </div>
          </div>

          {!hasPassword && !showPasswordModal && (
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Shield size={18} className="text-indigo-500 shrink-0 mt-0.5" />
                <p className="text-xs text-gray-700 dark:text-slate-200 leading-relaxed">
                  <strong>Crea una contraseña de respaldo</strong> para entrar y pedir tus códigos 2FA en el portal incluso si WhatsApp no está disponible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setPasswordModalMsg(null); setShowPasswordModal(true); }}
                className="shrink-0 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-colors"
              >
                Crear contraseña
              </button>
            </div>
          )}

          {showPasswordModal && (
            <form onSubmit={handleSavePassword} className="bg-white dark:bg-slate-900/80 border border-indigo-500/30 rounded-2xl p-5 space-y-4 shadow-md">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-800 dark:text-white flex items-center gap-2">
                  <Lock size={15} className="text-indigo-500" /> {hasPassword ? 'Actualizar contraseña de respaldo' : 'Crear contraseña de respaldo'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-slate-200"
                >
                  Cerrar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder="Nueva contraseña (mín. 6 caracteres)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  maxLength={64}
                  className="w-full bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl py-2.5 px-3 text-xs text-gray-800 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="password"
                  placeholder="Confirmar contraseña"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  maxLength={64}
                  className="w-full bg-white dark:bg-slate-950 border border-gray-200 dark:border-slate-800 rounded-xl py-2.5 px-3 text-xs text-gray-800 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              {passwordModalMsg && (
                <p className={`text-xs ${passwordModalMsg.type === 'error' ? 'text-rose-500' : 'text-emerald-500'}`}>
                  {passwordModalMsg.text}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-3.5 py-2 text-xs font-medium bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl flex items-center gap-1.5"
                >
                  {savingPassword ? 'Guardando...' : 'Guardar contraseña'}
                </button>
              </div>
            </form>
          )}

          {/* Banner notification */}
          {(error || success) && (
            <div className="space-y-3 font-medium">
              {error && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Error al solicitar</p>
                    <p className="text-rose-600 dark:text-rose-450 mt-0.5">{error}</p>
                  </div>
                </div>
              )}
              {success && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs animate-fade-in">
                  <CheckCircle size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Solicitud recibida</p>
                    <p className="text-emerald-600 dark:text-emerald-450 mt-0.5">{success}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Accounts Grid */}
          {accounts.length === 0 ? (
            <div className="bg-gray-50 dark:bg-slate-900/20 rounded-2xl border border-gray-150 dark:border-slate-800/50 p-12 text-center text-gray-400 dark:text-slate-500">
              <Tv size={48} className="mx-auto mb-4 opacity-50" />
              <p className="text-sm">No encontramos cuentas o servicios activos registrados para tu número.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="bg-white dark:bg-slate-900/40 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between hover:border-gray-300 dark:hover:border-slate-750 transition-colors shadow-sm"
                >
                  <div className="p-6 space-y-4">
                    {/* Header card */}
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest">
                            {acc.platform}
                          </span>
                          {acc.isGuestAccess && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-500/20 rounded-full">
                              Compartida (Invitado)
                            </span>
                          )}
                          {acc.isAutomated === false ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 rounded-full">
                              <AlertCircle size={10} /> Código con Asesor
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 rounded-full">
                              <CheckCircle size={10} /> Código Automático
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-800 dark:text-white text-sm truncate max-w-[200px]" title={acc.email}>
                          {acc.email}
                        </h3>
                      </div>
                      {(() => {
                        const exp = getExpirationStatus(acc.vencimiento);
                        const pillClass = exp.status === 'expired'
                          ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400'
                          : exp.status === 'expiring_soon'
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300'
                          : 'bg-gray-50 dark:bg-slate-950 border-gray-200 dark:border-slate-800 text-gray-500 dark:text-slate-400';
                        const label = exp.status === 'expired' ? 'Vencida' : exp.status === 'expiring_soon' ? 'Por vencer' : 'Vence';
                        return (
                          <span className={`text-[10px] font-semibold px-2 py-0.5 border rounded-full shrink-0 ${pillClass}`}>
                            {label}: {acc.vencimiento}
                          </span>
                        );
                      })()}
                    </div>

                    {/* Details */}
                    <div className="space-y-2.5 pt-2 text-xs">
                      {/* Password line */}
                      {acc.password ? (
                        <div className="flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-850">
                          <div className="flex items-center gap-1.5 truncate">
                            <Lock size={12} className="text-gray-400 dark:text-slate-500 shrink-0" />
                            <span className="text-gray-400 dark:text-slate-500">Clave:</span>
                            <span className="font-mono text-gray-700 dark:text-slate-300 font-semibold truncate">
                              {showPass[acc.id] ? acc.password : '••••••••'}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => togglePasswordVisibility(acc.id)}
                              className="text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                            >
                              {showPass[acc.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                            {showPass[acc.id] && (
                              <button
                                onClick={() => copyToClipboard(acc.password || '', 'Contraseña')}
                                className="text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors"
                              >
                                <Copy size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-2 rounded-lg bg-gray-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-850 text-gray-400 dark:text-slate-500 italic text-[11px]">
                          Acceso por invitación/perfil propio
                        </div>
                      )}

                      {/* Access URL / Server (IPTV) */}
                      {acc.accessUrl && (
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-500/30">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Globe size={12} className="text-indigo-500 shrink-0" />
                            <span className="text-gray-500 dark:text-slate-400 shrink-0">Servidor / Link:</span>
                            {/^https?:\/\//i.test(acc.accessUrl) ? (
                              <a
                                href={acc.accessUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold truncate hover:underline inline-flex items-center gap-1"
                                title={acc.accessUrl}
                              >
                                <span className="truncate">{acc.accessUrl}</span>
                                <ExternalLink size={11} className="shrink-0" />
                              </a>
                            ) : (
                              <span className="font-mono text-gray-800 dark:text-slate-200 font-semibold truncate" title={acc.accessUrl}>
                                {acc.accessUrl}
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => copyToClipboard(acc.accessUrl || '', 'Link de acceso')}
                            className="text-gray-400 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 transition-colors shrink-0"
                            title="Copiar link de acceso"
                          >
                            <Copy size={14} />
                          </button>
                        </div>
                      )}

                      {/* Profile / PIN line */}
                      <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-850 text-gray-750 dark:text-slate-300">
                        <span className="text-gray-400 dark:text-slate-500 mr-1.5 font-medium">Perfil asignado:</span> {acc.profile}
                      </div>

                      {/* Número invitado (solo editable por el titular de la cuenta) */}
                      {!acc.isGuestAccess && (
                        <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-850 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400 min-w-0">
                              <Phone size={12} className="text-indigo-500 shrink-0" />
                              <span className="font-medium shrink-0">Invitado:</span>
                              <span className="font-mono text-gray-700 dark:text-slate-200 truncate">
                                {acc.guestPhone ? acc.guestPhone : 'Sin asignar'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setGuestMsg(null);
                                  if (guestEditorId === acc.id) {
                                    setGuestEditorId(null);
                                  } else {
                                    setGuestEditorId(acc.id);
                                    setGuestInput(acc.guestPhone || '');
                                  }
                                }}
                                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                              >
                                {guestEditorId === acc.id ? 'Cerrar' : (acc.guestPhone ? 'Cambiar' : '+ Agregar')}
                              </button>
                              {acc.guestPhone && guestEditorId !== acc.id && (
                                <button
                                  type="button"
                                  disabled={savingGuest}
                                  onClick={() => handleRemoveGuestPhone(acc)}
                                  className="text-[11px] font-semibold text-rose-500 hover:underline disabled:opacity-50"
                                >
                                  Quitar
                                </button>
                              )}
                            </div>
                          </div>
                          {guestEditorId === acc.id && (
                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                type="tel"
                                placeholder="Ej: 3001234567"
                                value={guestInput}
                                onChange={(e) => setGuestInput(e.target.value)}
                                className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-gray-800 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                              <button
                                type="button"
                                disabled={savingGuest}
                                onClick={() => handleSaveGuestPhone(acc)}
                                className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-semibold rounded-lg"
                              >
                                {savingGuest ? '...' : 'Guardar'}
                              </button>
                            </div>
                          )}
                          {guestMsg?.id === acc.id && (
                            <p className={`text-[11px] ${guestMsg.type === 'error' ? 'text-rose-500' : 'text-emerald-500'}`}>
                              {guestMsg.text}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Dispositivos permitidos y contador (Exclusivo para cuentas de Claude y GPT) */}
                      {(acc.isLimitedPlatform || (acc.platform && (acc.platform.toLowerCase().includes('gpt') || acc.platform.toLowerCase().includes('claude')))) && (
                        <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-850 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
                              <Smartphone size={13} className="text-indigo-500 shrink-0" />
                              <span>Dispositivos:</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-bold ${
                                (acc.devicesRemaining ?? 3) === 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : (acc.devicesRemaining ?? 3) === 1
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}>
                                {(acc.devicesRemaining ?? 3) === 0
                                  ? 'Límite alcanzado (3/3)'
                                  : `Te quedan ${acc.devicesRemaining ?? 3} de ${acc.maxDevices ?? 3}`}
                              </span>
                              <div className="flex gap-1" title={`${acc.devicesUsed ?? 0} de ${acc.maxDevices ?? 3} dispositivos vinculados`}>
                                {[1, 2, 3].map((dot) => {
                                  const isUsed = dot <= (acc.devicesUsed ?? (3 - (acc.devicesRemaining ?? 3)));
                                  return (
                                    <span
                                      key={dot}
                                      className={`w-2 h-2 rounded-full transition-all ${
                                        isUsed
                                          ? ((acc.devicesRemaining ?? 3) === 0 ? 'bg-rose-500' : 'bg-indigo-500')
                                          : 'bg-gray-200 dark:bg-slate-800'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                          {Array.isArray(acc.registeredDevices) && acc.registeredDevices.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1 border-t border-gray-200/70 dark:border-slate-800/70">
                              {acc.registeredDevices.map((dev, i) => (
                                <span
                                  key={`${dev}-${i}`}
                                  className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20"
                                >
                                  {dev}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Display extracted 2FA code / link directly in the card */}
                      {accountResults[acc.id] && (
                        <div className="pt-2 animate-fade-in">
                          {accountResults[acc.id].code && (
                            <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-center space-y-2">
                              <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-widest block">
                                🔐 Código de Acceso / 2FA
                              </span>
                              <div className="flex items-center justify-center gap-2">
                                <span className="font-mono text-2xl sm:text-3xl font-black tracking-widest text-indigo-600 dark:text-indigo-300 select-all">
                                  {accountResults[acc.id].code}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    copyToClipboard(accountResults[acc.id].code || '', 'Código');
                                    setCopiedKey(`code_${acc.id}`);
                                    setTimeout(() => setCopiedKey(null), 2500);
                                  }}
                                  className="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-sm"
                                  title="Copiar Código"
                                >
                                  {copiedKey === `code_${acc.id}` ? <Check size={14} /> : <Copy size={14} />}
                                </button>
                              </div>
                              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                                Digita este código en tu pantalla o app para iniciar sesión.
                              </p>
                            </div>
                          )}

                          {accountResults[acc.id].link && (
                            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-center space-y-2">
                              <a
                                href={accountResults[acc.id].link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-600/20"
                              >
                                <span>🚀 Abrir Enlace de Acceso Oficial</span>
                                <ExternalLink size={14} />
                              </a>
                              <p className="text-[10px] text-gray-500 dark:text-slate-400">
                                Haz clic para confirmar el acceso o dispositivo en Netflix.
                              </p>
                            </div>
                          )}

                          {!accountResults[acc.id].code && !accountResults[acc.id].link && (
                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-300 text-xs">
                              {accountResults[acc.id].message}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="p-4 bg-gray-50/50 dark:bg-slate-900/60 border-t border-gray-100 dark:border-slate-800/80 space-y-2.5">
                    {((acc.isLimitedPlatform || (acc.platform && (acc.platform.toLowerCase().includes('gpt') || acc.platform.toLowerCase().includes('claude')))) && acc.devicesRemaining === 0) ? (
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center text-xs text-rose-600 dark:text-rose-400 font-semibold flex items-center justify-center gap-1.5">
                          <AlertCircle size={14} />
                          <span>Límite de 3 dispositivos alcanzado</span>
                        </div>
                        <a
                          href={getWaLink(`Hola, alcancé el límite de 3 dispositivos en mi perfil de ${acc.platform} (${acc.email})`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5"
                        >
                          <span>Solicitar Liberar / Transferir Dispositivo</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    ) : acc.isAutomated === false ? (
                      <div className="space-y-2.5 pt-1">
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs">
                          <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400 mb-1">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>Código no automatizado</span>
                          </div>
                          <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                            Esta cuenta no cuenta con entrega automática de código. Para recibir tu código de acceso o verificación, solicítalo directamente con un asesor por WhatsApp.
                          </p>
                        </div>
                        <a
                          href={getWaLink(`Hola, solicito código para mi servicio de ${acc.platform} (${acc.email}) perfil ${acc.profile}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/15"
                        >
                          <Phone size={14} />
                          <span>Pedir Código al Asesor por WhatsApp</span>
                          <ExternalLink size={12} className="opacity-80" />
                        </a>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleRequest2fa(acc.id)}
                        disabled={requesting2fa !== null}
                        className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/5"
                      >
                        {requesting2fa === acc.id ? (
                          <>
                            <RefreshCw size={12} className="animate-spin" /> Consultando buzón seguro...
                          </>
                        ) : (
                          <>
                            <Key size={12} />
                            {(() => {
                              const p = (acc.platform || "").toUpperCase();
                              if (p.includes('NETFLIX')) return 'Actualizar Hogar / Código de Acceso';
                              if (p.includes('DISNEY')) return 'Solicitar Código / Enlace de Acceso';
                              return 'Solicitar Código 2FA / Acceso';
                            })()}
                          </>
                        )}
                      </button>
                    )}

                    {acc.canRenew && acc.renewalPrice && acc.renewalPrice > 0 && (() => {
                      const exp = getExpirationStatus(acc.vencimiento);
                      const isUrgent = exp.status === 'expired' || exp.status === 'expiring_soon';
                      return (
                        <button
                          type="button"
                          onClick={() => handleOpenRenewModal(acc)}
                          className={`w-full py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
                            isUrgent
                              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/20'
                              : 'bg-white dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                          }`}
                        >
                          <CreditCard size={13} />
                          <span>
                            {isUrgent ? '¡Renovar ahora! (Tarjeta / PSE)' : 'Renovar cuenta (Tarjeta / PSE)'}
                          </span>
                          <span className={`text-[11px] font-extrabold ${isUrgent ? 'text-emerald-100' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            · ${acc.renewalPrice.toLocaleString('es-CO')}
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}

          {renewAccount && (() => {
            const unitPrice = renewAccount.renewalPrice || 0;
            const baseTotal = unitPrice * renewMonths;
            const boldFee = calculatePSEFee(baseTotal);
            const totalAmount = baseTotal + boldFee;

            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <CreditCard size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-gray-800 dark:text-white">
                          Renovar {renewAccount.platform}
                        </h3>
                        <p className="text-[11px] text-gray-500 dark:text-slate-400">
                          Pago con Tarjeta o PSE (Bold)
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => !renewingLoading && setRenewAccount(null)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="p-5 space-y-4 text-xs">
                    <div className="p-3 rounded-xl bg-gray-50 dark:bg-slate-950/70 border border-gray-150 dark:border-slate-800 space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500 dark:text-slate-400">Cuenta:</span>
                        <span className="font-mono font-semibold text-gray-800 dark:text-slate-200 truncate max-w-[230px]">
                          {renewAccount.email}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500 dark:text-slate-400">Perfil:</span>
                        <span className="font-semibold text-gray-800 dark:text-slate-200 truncate max-w-[230px]">
                          {renewAccount.profile}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-gray-500 dark:text-slate-400">Vencimiento actual:</span>
                        <span className="font-semibold text-gray-800 dark:text-slate-200">
                          {renewAccount.vencimiento}
                        </span>
                      </div>
                      <div className="pt-1.5 mt-1.5 border-t border-gray-200 dark:border-slate-800 flex items-start gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle size={13} className="shrink-0 mt-0.5" />
                        <span>Se renovará exactamente esta misma cuenta y perfil (no se creará una cuenta nueva).</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-slate-400">
                        Duración a renovar
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {([1, 3, 6] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            disabled={renewingLoading}
                            onClick={() => setRenewMonths(m)}
                            className={`py-2.5 px-2 rounded-xl font-bold border transition-all ${
                              renewMonths === m
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-gray-50 dark:bg-slate-950/60 text-gray-700 dark:text-slate-300 border-gray-200 dark:border-slate-800 hover:border-emerald-400'
                            }`}
                          >
                            {m} {m === 1 ? 'mes' : 'meses'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-gray-150 dark:border-slate-800 space-y-2">
                      <div className="flex justify-between text-gray-600 dark:text-slate-400">
                        <span>Valor del plan ({renewMonths} {renewMonths === 1 ? 'mes' : 'meses'}):</span>
                        <span className="font-semibold text-gray-800 dark:text-slate-200">
                          ${baseTotal.toLocaleString('es-CO')} COP
                        </span>
                      </div>
                      <div className="flex justify-between text-gray-600 dark:text-slate-400">
                        <span>Comisión pasarela Bold (Tarjeta / PSE):</span>
                        <span className="font-semibold text-gray-800 dark:text-slate-200">
                          ${boldFee.toLocaleString('es-CO')} COP
                        </span>
                      </div>
                      <div className="pt-2 border-t border-gray-200 dark:border-slate-800 flex justify-between items-center">
                        <span className="font-bold text-gray-800 dark:text-white text-sm">Total a pagar:</span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400 text-base">
                          ${totalAmount.toLocaleString('es-CO')} COP
                        </span>
                      </div>
                    </div>

                    {renewError && (
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{renewError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleStartRenewalPayment}
                      disabled={renewingLoading}
                      className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                    >
                      {renewingLoading ? (
                        <>
                          <RefreshCw size={15} className="animate-spin" /> Generando enlace seguro Bold...
                        </>
                      ) : (
                        <>
                          <CreditCard size={15} /> Pagar con Tarjeta / PSE (${totalAmount.toLocaleString('es-CO')})
                        </>
                      )}
                    </button>

                    <div className="text-center text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                      ¿Prefieres transferir sin recargo de pasarela? Paga{' '}
                      <strong className="text-gray-700 dark:text-slate-200">${baseTotal.toLocaleString('es-CO')}</strong>{' '}
                      a nuestra Llave Bre-V <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">0087387259</span> y envíanos el comprobante por{' '}
                      <a
                        href={getWaLink(`Hola, quiero renovar ${renewMonths} ${renewMonths === 1 ? 'mes' : 'meses'} de mi cuenta ${renewAccount.platform} (${renewAccount.email}) por Bre-V ($${baseTotal.toLocaleString('es-CO')}).`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                      >
                        WhatsApp
                      </a>.
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

    </div>
  );
}
