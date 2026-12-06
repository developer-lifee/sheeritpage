import React, { useState, useEffect } from 'react';
import { QrCode, Phone, CheckCircle, AlertCircle, RefreshCw, Key, Globe } from 'lucide-react';

interface Country {
  code: string;
  name: string;
  flag: string;
}

const COUNTRIES: Country[] = [
  { code: '57', name: 'Colombia', flag: '🇨🇴' },
  { code: '52', name: 'México', flag: '🇲🇽' },
  { code: '1', name: 'Estados Unidos / Canadá', flag: '🇺🇸' },
  { code: '34', name: 'España', flag: '🇪🇸' },
  { code: '54', name: 'Argentina', flag: '🇦🇷' },
  { code: '51', name: 'Perú', flag: '🇵🇪' },
  { code: '56', name: 'Chile', flag: '🇨🇱' },
  { code: '593', name: 'Ecuador', flag: '🇪🇨' },
  { code: '58', name: 'Venezuela', flag: '🇻🇪' },
  { code: '55', name: 'Brasil', flag: '🇧🇷' },
  { code: '507', name: 'Panamá', flag: '🇵🇦' },
  { code: '506', name: 'Costa Rica', flag: '🇨🇷' },
  { code: '502', name: 'Guatemala', flag: '🇬🇹' },
  { code: '503', name: 'El Salvador', flag: '🇸🇻' },
  { code: '504', name: 'Honduras', flag: '🇭🇳' },
  { code: '505', name: 'Nicaragua', flag: '🇳🇮' },
  { code: '591', name: 'Bolivia', flag: '🇧🇴' },
  { code: '595', name: 'Paraguay', flag: '🇵🇾' },
  { code: '598', name: 'Uruguay', flag: '🇺🇾' },
  { code: '1809', name: 'República Dominicana', flag: '🇩🇴' },
  { code: '44', name: 'Reino Unido', flag: '🇬🇧' },
  { code: '33', name: 'Francia', flag: '🇫🇷' },
  { code: '49', name: 'Alemania', flag: '🇩🇪' },
  { code: '39', name: 'Italia', flag: '🇮🇹' },
  { code: '351', name: 'Portugal', flag: '🇵🇹' }
];

interface WhatsappState {
  status: string;
  qr: string | null;
  qrDataUrl?: string | null;
  pairingCode: string | null;
  reason?: string;
}

export default function ConnectionView() {
  const [state, setState] = useState<WhatsappState>({
    status: 'DISCONNECTED',
    qr: null,
    pairingCode: null,
  });
  const [selectedCountry, setSelectedCountry] = useState<string>('57');
  const [dialCode, setDialCode] = useState<string>('57');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const API_BASE = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
    ? 'http://localhost:3000'
    : window.location.origin;

  useEffect(() => {
    // Connect to SSE stream
    const eventSource = new EventSource(`${API_BASE}/api/whatsapp/status-stream`);

    eventSource.addEventListener('status', (event: any) => {
      try {
        const data = JSON.parse(event.data);
        setState(data);
      } catch (err) {
        console.error('Error parsing SSE data:', err);
      }
    });

    eventSource.onerror = (err) => {
      console.error('SSE Connection failed, falling back to polling...');
    };

    const pollStatus = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/whatsapp/status`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setState(data);
        }
      } catch (err) {
        // Silent catch during server restart
      }
    };

    pollStatus();
    // Polling fallback to ensure it works even if SSE is buffered or server restarts
    const pollInterval = setInterval(pollStatus, 2000);

    return () => {
      eventSource.close();
      clearInterval(pollInterval);
    };
  }, []);

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    const cleanDial = dialCode.replace(/\D/g, '');
    let cleanNumber = phoneNumber.replace(/\D/g, '');

    // Si el usuario por error volvió a pegar el indicativo en el campo del teléfono (ej: si pegó 573118587974)
    if (cleanDial && cleanNumber.startsWith(cleanDial) && cleanNumber.length > cleanDial.length + 6) {
      cleanNumber = cleanNumber.slice(cleanDial.length);
    }

    if (!cleanDial) {
      setError('Por favor ingresa o selecciona un indicativo internacional válido.');
      setLoading(false);
      return;
    }
    if (!cleanNumber) {
      setError('Por favor ingresa tu número de teléfono.');
      setLoading(false);
      return;
    }

    const fullPhone = `${cleanDial}${cleanNumber}`;

    try {
      const response = await fetch(`${API_BASE}/api/whatsapp/request-pairing-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: fullPhone,
          password: 'admin123' // Stored password in SaaS
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || 'Error al solicitar el código de vinculación');
      }

      setSuccessMsg('Solicitud enviada con éxito. Esperando código...');
      if (data.pairingCode) {
        setState(prev => ({
          ...prev,
          status: 'PAIRING_CODE_READY',
          pairingCode: data.pairingCode,
          qr: null
        }));
      }
    } catch (err: any) {
      setError(err.message || 'Fallo de conexión con el bot');
    } finally {
      setLoading(false);
    }
  };
 
  const handleResetWhatsappSession = async () => {
    if (!window.confirm('¿Desvincular el WhatsApp actual (respaldando la sesión anterior) para conectar un nuevo número?')) {
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const response = await fetch(`${API_BASE}/api/whatsapp/reset-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'admin123' })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || 'Error al desvincular la sesión anterior');
      }
      setSuccessMsg('Sesión anterior respaldada. Reiniciando el bot para generar un nuevo QR / código de vinculación...');
      setState({ status: 'CONNECTING', qr: null, pairingCode: null });
    } catch (err: any) {
      setError(err.message || 'Fallo al desvincular sesión de WhatsApp');
    } finally {
      setLoading(false);
    }
  };

  const handleRestartBot = async () => {
    if (!window.confirm('¿Estás seguro de que deseas reiniciar la conexión del bot? Esto forzará un reinicio del proceso y generará un nuevo código QR.')) {
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const response = await fetch(`${API_BASE}/api/whatsapp/restart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'admin123' })
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Error al reiniciar el bot');
      }
      setSuccessMsg('Reinicio solicitado. El bot se reconectará y generará un nuevo código QR en unos segundos...');
      setState(prev => ({ ...prev, status: 'CONNECTING', qr: null, pairingCode: null }));
    } catch (err: any) {
      setError(err.message || 'Fallo al enviar comando de reinicio');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'CONNECTED':
        return (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
            <CheckCircle size={14} className="animate-pulse" /> Conectado
          </span>
        );
      case 'QR_READY':
        return (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
            <QrCode size={14} /> Esperando Escaneo QR
          </span>
        );
      case 'PAIRING_CODE_READY':
        return (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20">
            <Key size={14} /> Código de Vinculación Listo
          </span>
        );
      case 'CONNECTING':
        return (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
            <RefreshCw size={14} className="animate-spin" /> Conectando...
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-100 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
            <AlertCircle size={14} /> Desconectado
          </span>
        );
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6 text-slate-800 dark:text-white">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-900/60 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            🔌 Conexión de WhatsApp <span className="text-indigo-600 dark:text-indigo-400">SaaS</span>
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            Gestiona la vinculación del número oficial de soporte de Sheerit.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {getStatusBadge(state.status)}
          {state.status === 'CONNECTED' ? (
            <button
              onClick={handleResetWhatsappSession}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 transition-all disabled:opacity-50"
              title="Respalda la sesión actual y reinicia para conectar otro número de WhatsApp"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Cambiar / Desvincular Número
            </button>
          ) : (
            <button
              onClick={handleRestartBot}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-100 hover:bg-rose-200 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 transition-all disabled:opacity-50"
              title="Cierra el bot y lo vuelve a iniciar para generar un nuevo código QR"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Generar QR / Reiniciar Bot
            </button>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Left Side: QR Scanner / Code Display */}
        <div className="bg-white dark:bg-slate-900/40 p-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col items-center justify-center min-h-[400px]">
          {state.status === 'CONNECTED' ? (
            <div className="text-center space-y-4">
              <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                <CheckCircle size={44} className="animate-bounce" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">¡Bot Listo para Operar!</h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm max-w-xs mx-auto">
                El bot de WhatsApp está conectado y atendiendo solicitudes del canal de streaming.
              </p>
              <button
                onClick={handleResetWhatsappSession}
                disabled={loading}
                className="mt-2 px-4 py-2 bg-amber-100 hover:bg-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30 text-xs font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center gap-2 mx-auto"
              >
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Cambiar / Desvincular Número (Nuevo QR)
              </button>
            </div>
          ) : state.status === 'QR_READY' && (state.qrDataUrl || state.qr) ? (
            <div className="text-center space-y-6">
              <h3 className="text-lg font-semibold text-slate-850 dark:text-slate-200">Escanea el Código QR</h3>
              <div className="bg-white p-3 rounded-xl inline-block shadow-lg border border-slate-100 dark:border-slate-800">
                <img
                  src={state.qrDataUrl || `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(state.qr || '')}`}
                  alt="WhatsApp QR Code"
                  className="w-56 h-56 md:w-64 md:h-64"
                />
              </div>
              <p className="text-xs text-slate-550 dark:text-slate-400 max-w-xs mx-auto">
                Abre WhatsApp en tu teléfono {`>`} Dispositivos Vinculados {`>`} Vincular Dispositivo y escanea el QR.
              </p>
            </div>
          ) : state.status === 'PAIRING_CODE_READY' && state.pairingCode ? (
            <div className="text-center space-y-6">
              <h3 className="text-lg font-semibold text-slate-850 dark:text-slate-200">Código de Vinculación</h3>
              <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-xl border border-indigo-200 dark:border-indigo-500/30 inline-block shadow-inner">
                <span className="text-3xl font-extrabold tracking-widest text-indigo-600 dark:text-indigo-400 font-mono">
                  {state.pairingCode}
                </span>
              </div>
              <div className="text-xs text-slate-550 dark:text-slate-400 max-w-xs mx-auto space-y-2 text-left">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Pasos para vincular:</p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Abre WhatsApp en tu teléfono.</li>
                  <li>Ve a <span className="text-indigo-600 dark:text-indigo-300 font-medium">Dispositivos vinculados</span>.</li>
                  <li>Toca <span className="text-indigo-600 dark:text-indigo-300 font-medium">Vincular dispositivo</span>.</li>
                  <li>Selecciona <span className="text-indigo-600 dark:text-indigo-300 font-medium">Vincular con número de teléfono</span> e ingresa este código de 8 dígitos.</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-450 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700">
                <QrCode size={32} />
              </div>
              <h3 className="text-lg font-medium text-slate-800 dark:text-slate-300">Esperando conexión</h3>
              <p className="text-slate-550 dark:text-slate-400 text-sm max-w-xs mx-auto">
                Inicializa la conexión solicitando un código OTP por número o haz clic abajo para generar el código QR.
              </p>
              <button
                onClick={handleRestartBot}
                disabled={loading}
                className="mt-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 text-indigo-650 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 text-xs font-semibold rounded-xl transition-all disabled:opacity-50 flex items-center gap-2 mx-auto"
              >
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Generar Código QR (Reiniciar Bot)
              </button>
            </div>
          )}
        </div>

        {/* Right Side: Link with Phone Number (OTP) */}
        <div className="bg-white dark:bg-slate-900/40 p-8 rounded-2xl border border-slate-200 dark:border-slate-800/80 shadow-sm flex flex-col justify-between">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Phone size={18} className="text-indigo-600 dark:text-indigo-400" /> Vinculación Directa por Teléfono
              </h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
                Puedes vincular tu bot ingresando el número de teléfono directamente en lugar de escanear el QR.
              </p>
            </div>

            <form onSubmit={handleRequestPairingCode} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  País e Indicativo
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 relative">
                    <select
                      value={selectedCountry}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedCountry(val);
                        if (val !== 'custom') {
                          setDialCode(val);
                        }
                      }}
                      disabled={loading || state.status === 'CONNECTED'}
                      className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl py-3 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code + '-' + c.name} value={c.code}>
                          {c.flag} {c.name} (+{c.code})
                        </option>
                      ))}
                      <option value="custom">🌐 Otro indicativo...</option>
                    </select>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-sm font-semibold">
                      +
                    </div>
                    <input
                      type="text"
                      value={dialCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        setDialCode(val);
                        const match = COUNTRIES.find(c => c.code === val);
                        if (match) setSelectedCountry(match.code);
                        else setSelectedCountry('custom');
                      }}
                      placeholder="57"
                      maxLength={5}
                      disabled={loading || state.status === 'CONNECTED'}
                      className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl py-3 pl-7 pr-3 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors"
                      title="Indicativo internacional"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
                  Número de Teléfono
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    placeholder="Ej: 311 858 7974"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                    disabled={loading || state.status === 'CONNECTED'}
                    className="w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl py-3 pl-4 pr-10 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition-colors text-sm"
                  />
                  <Phone size={16} className="absolute right-3.5 top-3.5 text-slate-400" />
                </div>
              </div>

              {/* Live Preview */}
              <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">Número a vincular:</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 text-sm">
                  +{dialCode.replace(/\D/g, '') || '??'} {phoneNumber.replace(/\D/g, '') || '...'}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading || state.status === 'CONNECTED'}
                className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white font-medium rounded-xl transition-all duration-200 shadow-lg shadow-indigo-600/10 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" /> Generando Código...
                  </>
                ) : (
                  <>
                    <Key size={16} /> Obtener Código de Vinculación
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80">
            {error && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-650 dark:text-rose-450 text-xs">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-450 text-xs">
                <CheckCircle size={16} className="shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}
            {!error && !successMsg && (
              <p className="text-slate-400 dark:text-slate-500 text-xs text-center">
                Asegúrate de ingresar el prefijo de país sin símbolos (+). Ej: 57 para Colombia.
              </p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
