import { DataStudioDetachedViewer } from './components/DataStudioDetachedViewer';
import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { ComboMenu } from './components/ComboMenu';
import { Features } from './components/Features';
import { PlatformCard } from './components/PlatformCard';
import { InvestmentCard } from './components/InvestmentCard';
import { ReviewsSection } from './components/ReviewsSection';
import { Footer } from './components/Footer';
import { WhatsAppButton } from './components/WhatsAppButton';
import { SupportSection } from './components/SupportSection';
import { AdminSupport } from './components/AdminSupport';
import { VerificationPage } from './components/VerificationPage';
import { SoftwarePricingPage } from './components/SoftwarePricingPage';
import { WhatsAppBotSimulatorModal } from './components/WhatsAppBotSimulatorModal';
import { useWhatsAppContact } from './hooks/useWhatsAppContact';
import { Sparkles, Bot } from 'lucide-react';
import { RayTracingSupportPage } from './components/RayTracingSupportPage';
import { RayTracingPrivacyPage } from './components/RayTracingPrivacyPage';
import { LumiPrivacyPage } from './components/LumiPrivacyPage';
import { CrowdMeshPrivacyPage } from './components/CrowdMeshPrivacyPage';
import { PueblappSupportPage } from './components/PueblappSupportPage';
import { PueblappPrivacyPage } from './components/PueblappPrivacyPage';
import PortfolioShowcasePage from './components/PortfolioShowcasePage';
import { AdvisorSkillTest } from './components/AdvisorSkillTest';
import ErrorBoundary from './components/ErrorBoundary';
import ClientLoginView from './components/ClientLoginView';
import { StoreBuilderPage } from './components/StoreBuilderPage';
import { TenantStorefrontPage } from './components/TenantStorefrontPage';
import { BotStudioPage } from './components/BotStudioPage';
import { VideoReelsShowcasePage } from './components/VideoReelsShowcasePage';
import { ClaudeWorkspacePage } from './components/ClaudeWorkspacePage';
import { AppsPage } from './components/AppsPage';
import { useDarkMode } from './hooks/useDarkMode';
import { Search, ShoppingCart, Lock, AlertCircle, Globe } from 'lucide-react';
import { ComboCartProvider, useComboCart } from './hooks/useComboCart';
import { CurrencyProvider } from './hooks/useCurrency';
import { enableDemoMode, isDemoMode } from './utils/demoMode';

interface Plan {
  id: number;
  name: string;
  price: number;
  characteristics: string[];
  isAvailable?: boolean;
  reason?: string;
  isPersonalEmail?: boolean;
}

interface Platform {
  id: number;
  name: string;
  image: string;
  price: number;
  characteristics: string[];
  plans: Plan[];
  isAvailable?: boolean;
  reason?: string;
  incident?: string;
}

export type ViewState = 'home' | 'support' | 'admin' | 'verificar' | 'servicios' | 'software' | 'raytracing-support' | 'raytracing-privacy' | 'lumi-privacy' | 'crowdmesh-privacy' | 'pueblapp-support' | 'pueblapp-privacy' | 'portafolio' | 'evaluacion' | 'crear' | 'tienda' | 'mibot' | 'videos' | 'claude' | 'apps';

const AUTHORIZED_ADVISORS: { [email: string]: string } = {
  'esclepiades@hotmail.com': 'Esclepiades',
  'camco08@hotmail.com': 'Camilo',
  'estebanavila182@outlook.com': 'Esteban',
  'carolcubillos03@outlook.es': 'Carol Cubillos',
  'yaristizabal948@gmail.com': 'melissa'
};

function AdminLoginOnApp({ onSuccess }: { onSuccess: () => void }) {
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const getApiUrl = () =>
    (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
      ? 'http://localhost:3000'
      : window.location.origin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    try {
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password: cleanPass })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || 'Credenciales incorrectas.');
        setLoading(false);
        return;
      }

      const agentName = data.agent?.fullname || AUTHORIZED_ADVISORS[cleanEmail] || cleanEmail.split('@')[0];
      localStorage.setItem('ticket_agent_email', cleanEmail);
      localStorage.setItem('ticket_agent_name', agentName);
      localStorage.setItem('ticket_agent_token', data.token);
      if (data.needsPasswordSetup) {
        localStorage.setItem('ticket_needs_password_change', '1');
      } else {
        localStorage.removeItem('ticket_needs_password_change');
      }
      localStorage.removeItem('ticket_agent_password');
      onSuccess();
    } catch (err) {
      setError('No se pudo conectar con el servidor de autenticación. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    try {
      const res = await fetch(`${getApiUrl()}/api/admin/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || 'No se pudo enviar el código de recuperación.');
        setLoading(false);
        return;
      }

      setSuccessMsg(data.message || 'Código enviado. Revisa tu WhatsApp e ingrésalo abajo.');
      setMode('reset');
    } catch (err) {
      setError('Error de conexión al solicitar el código.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (newPassword.trim().length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: resetCode.trim(),
          newPassword: newPassword.trim()
        })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.message || 'No se pudo restablecer la contraseña.');
        setLoading(false);
        return;
      }

      setPassword('');
      setResetCode('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(data.message || 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.');
      setMode('login');
    } catch (err) {
      setError('Error de conexión al actualizar la contraseña.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4 py-8">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-750 w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <div className="p-3 bg-brand-primary/10 rounded-full mb-3 text-brand-primary">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold dark:text-white text-center">
            {mode === 'login' && 'Panel de Control - Acceso'}
            {mode === 'forgot' && 'Recuperar Contraseña'}
            {mode === 'reset' && 'Crear Nueva Contraseña'}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center mt-1">
            {mode === 'login' && 'Ingresa tu correo autorizado y contraseña.'}
            {mode === 'forgot' && 'Te enviaremos un código de 6 dígitos por WhatsApp para restablecer tu clave.'}
            {mode === 'reset' && 'Ingresa el código recibido y define tu nueva contraseña.'}
          </p>
        </div>

        {mode === 'login' && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-login-email" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                Correo Electrónico
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="ejemplo@outlook.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="admin-login-password" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider">
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setMode('forgot');
                  }}
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              <input
                id="admin-login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm"
              />
            </div>

            {successMsg && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                {successMsg}
              </div>
            )}

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-primary hover:bg-brand-primary/90 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              {loading ? 'Verificando...' : 'Ingresar al Panel'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-forgot-email" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                Correo Electrónico Autorizado
              </label>
              <input
                id="admin-forgot-email"
                type="email"
                autoComplete="email"
                required
                placeholder="ejemplo@outlook.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-primary hover:bg-brand-primary/90 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              {loading ? 'Enviando código...' : 'Enviar código por WhatsApp'}
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setSuccessMsg('');
                setMode('login');
              }}
              className="w-full py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors"
            >
              ← Volver al inicio de sesión
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            {successMsg && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-300 text-xs font-medium">
                {successMsg}
              </div>
            )}

            <div>
              <label htmlFor="admin-reset-code" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                Código de 6 dígitos
              </label>
              <input
                id="admin-reset-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="123456"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm tracking-widest text-center font-bold"
              />
            </div>

            <div>
              <label htmlFor="admin-reset-newpass" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                Nueva Contraseña
              </label>
              <input
                id="admin-reset-newpass"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Mínimo 6 caracteres"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-reset-confirmpass" className="block text-xs font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider mb-2">
                Confirmar Contraseña
              </label>
              <input
                id="admin-reset-confirmpass"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Repite la nueva contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-2 focus:ring-brand-primary transition-all text-sm"
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-primary hover:bg-brand-primary/90 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              {loading ? 'Guardando...' : 'Restablecer Contraseña'}
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setSuccessMsg('');
                setMode('login');
              }}
              className="w-full py-2.5 text-xs font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white transition-colors"
            >
              ← Volver al inicio de sesión
            </button>
          </form>
        )}

        <div className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              enableDemoMode();
              onSuccess();
            }}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-extrabold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 text-sm active:scale-95"
          >
            <Globe className="w-4 h-4 text-purple-200" />
            <span>🌐 Probar Modo Demo Comercial</span>
          </button>
          <p className="text-[11px] text-gray-400 dark:text-gray-500 text-center font-medium">
            Entorno de presentación interactivo con datos sanitizados de muestra.
          </p>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const [isAdminAuth, setIsAdminAuth] = useState(() => {
    const email = localStorage.getItem('ticket_agent_email') || '';
    const token = localStorage.getItem('ticket_agent_token') || '';
    const cleanEmail = email.trim().toLowerCase();
    const hasValidEmail = !!cleanEmail;
    const isDemo = isDemoMode() || cleanEmail === 'demo@sheerit.com.co';
    // Requerir token JWT real emitido por el backend (eliminado bypass 'admin123')
    const hasValidSession = (token.trim().length > 20) || isDemo;
    
    if (hasValidEmail && hasValidSession) {
      if (!localStorage.getItem('ticket_agent_name')) {
        const fallbackName = isDemo ? 'Asesor Demo Comercial' : (AUTHORIZED_ADVISORS[cleanEmail] || cleanEmail.split('@')[0]);
        localStorage.setItem('ticket_agent_name', fallbackName);
      }
      return true;
    }
    return false;
  });

  // RUTA DIRECTA MONITOR 2: Si es una ventana desacoplada para segunda pantalla, renderizar visor completo SOLO si es Administrador
  const isDetachedScreen = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('datastudio_detached') === 'true';
  if (isDetachedScreen) {
    if (!isAdminAuth) {
      return <AdminLoginOnApp onSuccess={() => setIsAdminAuth(true)} />;
    }
    return <DataStudioDetachedViewer />;
  }

  const { getWaLink } = useWhatsAppContact();
  const [isBotModalOpen, setIsBotModalOpen] = useState(false);

  useEffect(() => {
    const handleOpenDemo = () => setIsBotModalOpen(true);
    const handleOpenVideos = () => navigateTo('videos');
    window.addEventListener('open-bot-demo', handleOpenDemo);
    window.addEventListener('open-videos-page', handleOpenVideos);
    return () => {
      window.removeEventListener('open-bot-demo', handleOpenDemo);
      window.removeEventListener('open-videos-page', handleOpenVideos);
    };
  }, []);
  const [currentView, setCurrentView] = useState<ViewState>(() => {
    const rawPath = window.location.pathname;
    const path = rawPath === '/' ? '/' : rawPath.replace(/\/$/, '');
    if (path === '/aiuda') return 'support';
    if (path === '/aiuda/admin') return 'admin';
    if (path === '/verificar' || path === '/actualizar' || path === '/hogar' || path === '/codigo') return 'verificar';
    if (path === '/mis-servicios') return 'servicios';
    if (path === '/software' || path === '/modulos' || path === '/suite' || path === '/bot-modulos') return 'software';
    if (path === '/videos' || path === '/cideos' || path === '/reels' || path === '/videos-pareja' || path === '/jingles' || path === '/musica-comercial') return 'videos';
    if (path === '/claude' || path === '/claude-ai' || path === '/claude-pro' || path === '/workspace') return 'claude';
    if (path === '/portafolio' || path === '/portfolio' || path === '/proyectos' || path === '/trabajos') return 'portafolio';
    if (path === '/support/raytracinggame') return 'raytracing-support';
    if (path === '/support/raytracinggame/privacy') return 'raytracing-privacy';
    if (path === '/support/lumi/privacy') return 'lumi-privacy';
    if (path === '/support/crowdmesh/privacy' || path === '/support/parcheradar/privacy') return 'crowdmesh-privacy';
    if (path === '/support/pueblapp' || path === '/support/puebloapp' || path === '/support/yaconecta') return 'pueblapp-support';
    if (path === '/support/pueblapp/privacy' || path === '/support/puebloapp/privacy' || path === '/support/yaconecta/privacy') return 'pueblapp-privacy';
    if (path === '/evaluacion' || path === '/test-asesor' || path === '/test-asesores' || path === '/simulador') return 'evaluacion';
    if (path === '/crear' || path === '/builder' || path === '/comenzar' || path === '/crear-tienda' || path === '/tienda/crear') return 'crear';
    if (path === '/mi-bot' || path === '/bot-studio') return 'mibot';
    if (path === '/apps' || path.startsWith('/apps/')) return 'apps';
    if (path.startsWith('/tienda/')) return 'tienda';
    return 'home';
  });

  const [tenantSlug, setTenantSlug] = useState<string>(() => {
    const raw = window.location.pathname.replace(/\/$/, '');
    if (raw.startsWith('/tienda/') && raw !== '/tienda/crear') {
      return raw.replace('/tienda/', '').split('/')[0] || '';
    }
    return '';
  });

  useEffect(() => {
    const clearAdminSession = () => {
      localStorage.removeItem('ticket_agent_email');
      localStorage.removeItem('ticket_agent_name');
      localStorage.removeItem('ticket_agent_password');
      localStorage.removeItem('ticket_agent_token');
      setIsAdminAuth(false);
    };

    // Validar y refrescar silenciosamente el token (30 días deslizantes) mientras el panel siga abierto
    const checkActiveSession = async () => {
      const email = localStorage.getItem('ticket_agent_email');
      if (!email) return;
      const cleanEmail = email.trim().toLowerCase();
      if (isDemoMode() || cleanEmail === 'demo@sheerit.com.co') return;

      const apiUrl = (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
        ? 'http://localhost:3000'
        : window.location.origin;
      const token = (localStorage.getItem('ticket_agent_token') || '').trim();

      if (token.length > 20) {
        try {
          const verifyRes = await fetch(`${apiUrl}/api/admin/verify-session`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (verifyRes.status === 401 || verifyRes.status === 403) {
            clearAdminSession();
            return;
          }
          if (verifyRes.ok) {
            const verifyData = await verifyRes.json();
            if (verifyData && verifyData.success && verifyData.token) {
              localStorage.setItem('ticket_agent_token', verifyData.token);
              if (verifyData.agent?.fullname) {
                localStorage.setItem('ticket_agent_name', verifyData.agent.fullname);
              }
            }
            return;
          }
        } catch (e) {}
      }

      try {
        const res = await fetch(`${apiUrl}/api/admin/agents`);
        const data = await res.json();
        if (data.success && Array.isArray(data.agents)) {
          const found = data.agents.find((a: any) => a.email && a.email.trim().toLowerCase() === cleanEmail);
          if (found && found.status === 'inactive') {
            clearAdminSession();
          }
        }
      } catch (e) {}
    };

    checkActiveSession();
    const intervalId = window.setInterval(checkActiveSession, 30 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [isAdminAuth]);

  useEffect(() => {
    // Handle initial route
    const rawPath = window.location.pathname;
    const path = rawPath === '/' ? '/' : rawPath.replace(/\/$/, '');
    
    if (path === '/aiuda') {
      setCurrentView('support');
    } else if (path === '/aiuda/admin') {
      setCurrentView('admin');
    } else if (path === '/verificar') {
      setCurrentView('verificar');
    } else if (path === '/mis-servicios') {
      setCurrentView('servicios');
    } else if (path === '/software' || path === '/modulos' || path === '/suite' || path === '/bot-modulos') {
      setCurrentView('software');
    } else if (path === '/videos' || path === '/cideos' || path === '/reels' || path === '/videos-pareja' || path === '/jingles' || path === '/musica-comercial') {
      setCurrentView('videos');
    } else if (path === '/claude' || path === '/claude-ai' || path === '/claude-pro' || path === '/workspace') {
      setCurrentView('claude');
    } else if (path === '/portafolio' || path === '/portfolio' || path === '/proyectos' || path === '/trabajos') {
      setCurrentView('portafolio');
    } else if (path === '/support/raytracinggame') {
      setCurrentView('raytracing-support');
    } else if (path === '/support/raytracinggame/privacy') {
      setCurrentView('raytracing-privacy');
    } else if (path === '/support/lumi/privacy') {
      setCurrentView('lumi-privacy');
    } else if (path === '/support/crowdmesh/privacy' || path === '/support/parcheradar/privacy') {
      setCurrentView('crowdmesh-privacy');
    } else if (path === '/support/pueblapp' || path === '/support/puebloapp' || path === '/support/yaconecta') {
      setCurrentView('pueblapp-support');
    } else if (path === '/support/pueblapp/privacy' || path === '/support/puebloapp/privacy' || path === '/support/yaconecta/privacy') {
      setCurrentView('pueblapp-privacy');
    } else if (path === '/evaluacion' || path === '/test-asesor' || path === '/test-asesores' || path === '/simulador') {
      setCurrentView('evaluacion');
    } else if (path === '/crear' || path === '/builder' || path === '/comenzar' || path === '/crear-tienda' || path === '/tienda/crear') {
      setCurrentView('crear');
    } else if (path === '/mi-bot' || path === '/bot-studio') {
      setCurrentView('mibot');
    } else if (path === '/apps' || path.startsWith('/apps/')) {
      setCurrentView('apps');
    } else if (path.startsWith('/tienda/')) {
      setTenantSlug(path.replace('/tienda/', '').split('/')[0] || '');
      setCurrentView('tienda');
    } else {
      setCurrentView('home');
    }

    // Handle back/forward buttons
    const handlePopState = () => {
      const rawCurrentPath = window.location.pathname;
      const currentPath = rawCurrentPath === '/' ? '/' : rawCurrentPath.replace(/\/$/, '');
      
      if (currentPath === '/aiuda') {
        setCurrentView('support');
      } else if (currentPath === '/aiuda/admin') {
        setCurrentView('admin');
      } else if (currentPath === '/verificar') {
        setCurrentView('verificar');
      } else if (currentPath === '/mis-servicios') {
        setCurrentView('servicios');
      } else if (currentPath === '/software' || currentPath === '/modulos' || currentPath === '/suite' || currentPath === '/bot-modulos') {
        setCurrentView('software');
      } else if (currentPath === '/videos' || currentPath === '/cideos' || currentPath === '/reels' || currentPath === '/videos-pareja' || currentPath === '/jingles' || currentPath === '/musica-comercial') {
        setCurrentView('videos');
      } else if (currentPath === '/claude' || currentPath === '/claude-ai' || currentPath === '/claude-pro' || currentPath === '/workspace') {
        setCurrentView('claude');
      } else if (currentPath === '/portafolio' || currentPath === '/portfolio' || currentPath === '/proyectos' || currentPath === '/trabajos') {
        setCurrentView('portafolio');
      } else if (currentPath === '/support/raytracinggame') {
        setCurrentView('raytracing-support');
      } else if (currentPath === '/support/raytracinggame/privacy') {
        setCurrentView('raytracing-privacy');
      } else if (currentPath === '/support/lumi/privacy') {
        setCurrentView('lumi-privacy');
      } else if (currentPath === '/support/crowdmesh/privacy' || currentPath === '/support/parcheradar/privacy') {
        setCurrentView('crowdmesh-privacy');
      } else if (currentPath === '/support/pueblapp' || currentPath === '/support/puebloapp' || currentPath === '/support/yaconecta') {
        setCurrentView('pueblapp-support');
      } else if (currentPath === '/support/pueblapp/privacy' || currentPath === '/support/puebloapp/privacy' || currentPath === '/support/yaconecta/privacy') {
        setCurrentView('pueblapp-privacy');
      } else if (currentPath === '/evaluacion' || currentPath === '/test-asesor' || currentPath === '/test-asesores' || currentPath === '/simulador') {
        setCurrentView('evaluacion');
      } else if (currentPath === '/crear' || currentPath === '/builder' || currentPath === '/comenzar' || currentPath === '/crear-tienda' || currentPath === '/tienda/crear') {
        setCurrentView('crear');
      } else if (currentPath === '/mi-bot' || currentPath === '/bot-studio') {
        setCurrentView('mibot');
      } else if (currentPath === '/apps' || currentPath.startsWith('/apps/')) {
        setCurrentView('apps');
      } else if (currentPath.startsWith('/tienda/')) {
        setTenantSlug(currentPath.replace('/tienda/', '').split('/')[0] || '');
        setCurrentView('tienda');
      } else {
        setCurrentView('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (view: ViewState) => {
    setCurrentView(view);
    let path = '/';
    if (view === 'support') path = '/aiuda';
    else if (view === 'admin') path = '/aiuda/admin';
    else if (view === 'verificar') path = '/verificar';
    else if (view === 'servicios') path = '/mis-servicios';
    else if (view === 'software') path = '/software';
    else if (view === 'videos') path = '/videos';
    else if (view === 'claude') path = '/claude';
    else if (view === 'portafolio') path = '/portafolio';
    else if (view === 'raytracing-support') path = '/support/raytracinggame';
    else if (view === 'raytracing-privacy') path = '/support/raytracinggame/privacy';
    else if (view === 'lumi-privacy') path = '/support/lumi/privacy';
    else if (view === 'crowdmesh-privacy') path = '/support/crowdmesh/privacy';
    else if (view === 'pueblapp-support') path = '/support/pueblapp';
    else if (view === 'pueblapp-privacy') path = '/support/pueblapp/privacy';
    else if (view === 'evaluacion') path = '/evaluacion';
    else if (view === 'crear') path = '/crear';
    else if (view === 'mibot') path = '/mi-bot';
    else if (view === 'apps') path = '/apps';
    window.history.pushState({}, '', path);
    window.scrollTo(0, 0);
  };

  // --- TRAFFIC & CLICK TRACKING ---
  useEffect(() => {
    if (currentView === 'admin') return;

    const getDeviceType = () => {
      const width = window.innerWidth;
      const ua = navigator.userAgent.toLowerCase();
      if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
        return 'tablet';
      }
      if (/mobile|iphone|ipod|android|blackberry|iemobile|kindle|silk-accelerated|(hpw|web)os|opera m(obi|ini)/.test(ua) || width < 768) {
        return 'mobile';
      }
      return 'desktop';
    };

    const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
    const deviceType = getDeviceType();

    // Detección e inicio de validación inmediata al retornar de la pasarela Bold / PSE
    const urlParams = new URLSearchParams(window.location.search);
    const redirectedOrderId = urlParams.get('orderId') || urlParams.get('order_id') || urlParams.get('bold-order-id') || urlParams.get('reference');

    if (redirectedOrderId) {
      const paymentParam = urlParams.get('payment') || urlParams.get('status') || 'success';
      fetch(`${apiUrl}/api/bold/check-status/${redirectedOrderId}?payment=${paymentParam}`)
        .then(res => res.json())
        .then(data => {
          if (data.success && data.status === 'APPROVED') {
            console.log(`[Redirection Validation] ✅ Orden ${redirectedOrderId} aprobada y procesada al instante.`);
            if (data.sale && data.sale.whatsapp) {
              const tel = data.sale.whatsapp.replace(/\D/g, '');
              localStorage.setItem('client_session_phone', tel);
              localStorage.setItem('sheerit_client_phone', tel);
              window.history.replaceState(null, '', `/?tel=${tel}`);
              setCurrentView('servicios');
            }
          }
        })
        .catch(err => console.error("Error al validar orden por redirección:", err));
    }

    fetch(`${apiUrl}/api/public/track-visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pagePath: window.location.pathname,
        referrer: document.referrer,
        userAgent: navigator.userAgent,
        deviceType
      })
    }).catch(err => console.warn('Failed to track visit:', err));

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;

      const path = window.location.pathname;
      const docWidth = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, window.innerWidth);
      const docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, window.innerHeight);

      const xPx = e.pageX;
      const yPx = e.pageY;

      const xPct = parseFloat(((xPx / (docWidth || 1)) * 100).toFixed(2));
      const yPct = parseFloat(((yPx / (docHeight || 1)) * 100).toFixed(2));

      // Resolutor inteligente de nombres amigables para analíticas
      let selector = '';
      const interactiveEl = (target.closest('button, a, input, select, textarea, [data-track-name], [role="button"]') as HTMLElement) || target;
      
      const trackName = interactiveEl.getAttribute('data-track-name');
      const ariaLabel = interactiveEl.getAttribute('aria-label');
      const placeholder = (interactiveEl as HTMLInputElement).placeholder;
      const text = (interactiveEl.innerText || '').trim().replace(/\s+/g, ' ').substring(0, 40);
      const tagName = interactiveEl.tagName.toLowerCase();

      if (trackName) {
        selector = trackName;
      } else if (tagName === 'button' || interactiveEl.getAttribute('role') === 'button') {
        selector = text ? `Botón: ${text}` : (ariaLabel ? `Botón: ${ariaLabel}` : 'Botón de Acción');
      } else if (tagName === 'a') {
        selector = text ? `Enlace: ${text}` : (ariaLabel ? `Enlace: ${ariaLabel}` : `Enlace (${interactiveEl.getAttribute('href') || 'Ruta'})`);
      } else if (tagName === 'input') {
        selector = placeholder ? `Campo: ${placeholder}` : (interactiveEl.getAttribute('name') ? `Campo: ${interactiveEl.getAttribute('name')}` : 'Campo de Entrada');
      } else if (tagName === 'select') {
        selector = `Selector: ${interactiveEl.getAttribute('name') || 'Desplegable'}`;
      } else {
        const cardTitle = target.closest('.group, [data-product-card]')?.querySelector('h1, h2, h3, h4, .font-bold, .font-extrabold')?.textContent?.trim();
        if (cardTitle && cardTitle.length < 35) {
          selector = `Tarjeta: ${cardTitle}`;
        } else if (text && text.length > 2 && text.length < 35) {
          selector = `Texto: ${text}`;
        } else {
          selector = `Página: ${path === '/' ? 'Inicio' : path}`;
        }
      }

      const isAuthenticated = Boolean(
        localStorage.getItem('ticket_agent_token') ||
        localStorage.getItem('sheerit_claude_token_v1') ||
        localStorage.getItem('sheerit_saas_bot_token') ||
        localStorage.getItem('client_session_phone') ||
        localStorage.getItem('sheerit_client_phone')
      );

      const explicitTrackEvent = interactiveEl.getAttribute('data-track-event');
      const isBuyCta = explicitTrackEvent === 'click_buy_plan' || (
        (tagName === 'button' || tagName === 'a' || interactiveEl.getAttribute('role') === 'button') &&
        /\b(comprar|adquirir|suscribir|pagar|elegir plan|activar plan|quiero este plan|contratar)\b/i.test(text)
      );
      const eventType = isBuyCta ? 'click_buy_plan' : 'click';

      fetch(`${apiUrl}/api/public/track-click`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pagePath: path,
          xPct,
          yPct,
          elementSelector: selector.substring(0, 100),
          screenWidth: window.innerWidth,
          screenHeight: window.innerHeight,
          isAuthenticated,
          eventType
        })
      }).catch(err => console.warn('Failed to track click:', err));
    };

    window.addEventListener('click', handleGlobalClick);
    return () => {
      window.removeEventListener('click', handleGlobalClick);
    };
  }, [currentView]);

  const [isDark, toggleDark] = useDarkMode();
  const [searchTerm, setSearchTerm] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
    fetch(`${apiUrl}/api/public/platforms`)
      .then(response => response.json())
      .then(data => {
        setPlatforms(data);
        setLoading(false);
      })
      .catch(error => {
        console.error('Error cargando precios:', error);
        setLoading(false);
      });
  }, []);
  
  // Filter platforms based on search term, promote Claude near top, and place Video card at the end
  const filteredPlatforms = (() => {
    const matches = platforms.filter(platform =>
      platform.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    const isVideoItem = (name: string) => {
      const n = name.toLowerCase();
      return n.includes('reel') || n.includes('videos ia');
    };
    const isClaudeItem = (name: string) => name.toLowerCase().includes('claude');

    const videoCards = matches.filter(p => isVideoItem(p.name));
    const claudeCards = matches.filter(p => !isVideoItem(p.name) && isClaudeItem(p.name));
    const rest = matches.filter(p => !isVideoItem(p.name) && !isClaudeItem(p.name));

    if (claudeCards.length > 0) {
      const chatGptIdx = rest.findIndex(p => p.name.toLowerCase().includes('chatgpt'));
      const insertIdx = chatGptIdx >= 0 ? chatGptIdx + 1 : Math.min(2, rest.length);
      rest.splice(insertIdx, 0, ...claudeCards);
    }

    return [...rest, ...videoCards];
  })();

  const { addToCombo, setIsComboOpen, clearCombo, isComboOpen } = useComboCart();

  const loadRandomCombo = async () => {
    if (platforms.length === 0) return;
    
    let selected: Platform[] = [];
    
    try {
      const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
      const response = await fetch(`${apiUrl}/api/public/recommended-combo`);
      const data = await response.json();
      
      if (data && data.success && Array.isArray(data.sortedPlatforms) && data.sortedPlatforms.length > 0) {
        // Take up to 3 platforms with the most free quota
        const topPlatforms = data.sortedPlatforms.slice(0, 3);
        
        // Map backend streaming names back to our local platform objects (case-insensitive substring match)
        selected = topPlatforms.map(name => {
          return platforms.find(p => p.name.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(p.name.toLowerCase()));
        }).filter(Boolean) as Platform[];
      }
    } catch (e) {
      console.warn("Failed to fetch recommended combos from backend, falling back to random:", e);
    }
    
    // Fallback: If fetch failed or returned empty, pick 2 or 3 random platforms
    if (selected.length === 0) {
      const count = Math.floor(Math.random() * 2) + 2; 
      const shuffled = [...platforms].sort(() => 0.5 - Math.random());
      selected = shuffled.slice(0, count);
    }
    
    clearCombo();
    selected.forEach(p => {
      if (p.plans && p.plans.length > 0) {
        const standardPlan = p.plans.find(pl => pl.name.toLowerCase().includes('estándar') || pl.name.toLowerCase().includes('suscripción') || pl.name.toLowerCase().includes('compartida')) || p.plans[0];
        addToCombo(standardPlan.id);
      } else {
        addToCombo(p.id * 1000);
      }
    });
    setIsComboOpen(true);
  };


  return (
    <div className={`min-h-screen ${currentView === 'mibot' ? 'bg-slate-100 dark:bg-slate-950' : currentView === 'claude' ? 'bg-[#1e1d1b]' : 'bg-gray-50 dark:bg-gray-900'} transition-all duration-300 ${isComboOpen && currentView !== 'mibot' && currentView !== 'claude' ? 'md:pr-96' : ''}`}>
      {currentView !== 'claude' && (
        <Navbar 
          isDark={isDark} 
          toggleDark={() => toggleDark(!isDark)} 
          onNavigate={navigateTo}
          currentView={currentView}
          agentEmail={isAdminAuth ? (localStorage.getItem('ticket_agent_email') || '') : undefined}
          agentName={isAdminAuth ? (localStorage.getItem('ticket_agent_name') || '') : undefined}
          onLogout={isAdminAuth ? () => {
            localStorage.removeItem('ticket_agent_email');
            localStorage.removeItem('ticket_agent_name');
            localStorage.removeItem('ticket_agent_password');
            localStorage.removeItem('ticket_agent_token');
            setIsAdminAuth(false);
          } : undefined}
        />
      )}
      
      {currentView === 'home' && (
        <>
          <Hero onRandomCombo={loadRandomCombo} />
          
          <main id="platforms-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="flex flex-col items-center mb-12">
              <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-4">
                Busca y arma tu combinación ideal 🔍
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 text-center max-w-lg">
                Agrega cuantas plataformas quieras. Recuerda que a mayor cantidad de plataformas o mayor tiempo contratado, ¡tu descuento automático aumenta!
              </p>
              
              {/* Prominent Search Box */}
              <div className="relative w-full max-w-md shadow-md rounded-xl">
                <Search className="h-5 w-5 absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar Netflix, Disney+, Canva..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-xl bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-gray-800 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-primary text-base transition-all duration-200"
                />
              </div>
            </div>
        
                {loading ? (
          <div className="text-center py-10">
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              Cargando plataformas...
            </p>
          </div>
        ) : filteredPlatforms.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-gray-600 dark:text-gray-300 text-lg">
              No se encontraron plataformas que coincidan con tu búsqueda.
            </p>
          </div>
        ) : (
          
        

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredPlatforms.map((platform) => (
              <PlatformCard
                key={platform.id}
                id={platform.id}
                name={platform.name}
                image={platform.image}
                price={platform.price}
                characteristics={platform.characteristics}
                plans={platform.plans}
                isAvailable={platform.isAvailable}
                reason={platform.reason}
                incident={platform.incident}
              />
            ))}
          </div>
        )}
        
        {/* <div className="mt-20 px-4 md:px-0">
          <InvestmentCard />
        </div> */}
      </main>
        </>
      )}
      
      {currentView === 'support' && (
        <SupportSection />
      )}

      {currentView === 'verificar' && (
        <VerificationPage />
      )}

      {currentView === 'servicios' && (
        <ClientLoginView />
      )}

      {currentView === 'software' && (
        <SoftwarePricingPage onNavigate={navigateTo} />
      )}

      {currentView === 'videos' && (
        <ErrorBoundary fallbackTitle="Reels y Videos IA">
          <VideoReelsShowcasePage onNavigateHome={() => navigateTo('home')} />
        </ErrorBoundary>
      )}

      {currentView === 'claude' && (
        <ErrorBoundary fallbackTitle="Claude Workspace">
          <ClaudeWorkspacePage onNavigateHome={() => navigateTo('home')} />
        </ErrorBoundary>
      )}

      {currentView === 'raytracing-support' && (
        <RayTracingSupportPage />
      )}

      {currentView === 'raytracing-privacy' && (
        <RayTracingPrivacyPage />
      )}

      {currentView === 'lumi-privacy' && (
        <LumiPrivacyPage />
      )}

      {currentView === 'crowdmesh-privacy' && (
        <CrowdMeshPrivacyPage />
      )}

      {currentView === 'pueblapp-support' && (
        <PueblappSupportPage />
      )}

      {currentView === 'pueblapp-privacy' && (
        <PueblappPrivacyPage />
      )}

      {currentView === 'apps' && (
        <ErrorBoundary fallbackTitle="Apps de Sheerit">
          <AppsPage />
        </ErrorBoundary>
      )}

      {currentView === 'portafolio' && (
        <ErrorBoundary fallbackTitle="Portafolio de Desarrollos">
          <PortfolioShowcasePage />
        </ErrorBoundary>
      )}

      {currentView === 'evaluacion' && (
        <ErrorBoundary fallbackTitle="Simulador y Evaluación de Asesores">
          <AdvisorSkillTest />
        </ErrorBoundary>
      )}

      {currentView === 'crear' && (
        <ErrorBoundary fallbackTitle="Creador de Tiendas Retailer OS">
          <StoreBuilderPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateBotStudio={() => navigateTo('mibot')}
          />
        </ErrorBoundary>
      )}

      {currentView === 'tienda' && (
        <ErrorBoundary fallbackTitle="Tienda Retailer OS">
          <TenantStorefrontPage
            slug={tenantSlug}
            onNavigateHome={() => navigateTo('home')}
            onNavigateCreate={() => navigateTo('crear')}
          />
        </ErrorBoundary>
      )}

      {currentView === 'mibot' && (
        <ErrorBoundary fallbackTitle="Sheerit Bot Studio">
          <BotStudioPage
            onNavigateHome={() => navigateTo('home')}
            onNavigateCreate={() => navigateTo('crear')}
          />
        </ErrorBoundary>
      )}

      {currentView === 'admin' && (
        isAdminAuth ? (
          <ErrorBoundary fallbackTitle="Panel de Control y Administración">
            <AdminSupport 
              agentEmail={localStorage.getItem('ticket_agent_email') || ''}
              agentName={localStorage.getItem('ticket_agent_name') || ''}
              adminPassword={localStorage.getItem('ticket_agent_password') || ''}
              onLogout={() => {
                localStorage.removeItem('ticket_agent_email');
                localStorage.removeItem('ticket_agent_name');
                localStorage.removeItem('ticket_agent_password');
                localStorage.removeItem('ticket_agent_token');
          localStorage.removeItem('ticket_agent_token');
            localStorage.removeItem('ticket_agent_token');
                setIsAdminAuth(false);
              }}
            />
          </ErrorBoundary>
        ) : (
          <AdminLoginOnApp onSuccess={() => setIsAdminAuth(true)} />
        )
      )}

      {currentView === 'home' && (
        <>
          <Features />
          <ReviewsSection />
        </>
      )}
      {currentView !== 'admin' && currentView !== 'claude' && <Footer />}
      {currentView !== 'admin' && currentView !== 'claude' && <WhatsAppButton />}
      
      {/* Floating Custom Combo Cart Button */}
      {currentView !== 'mibot' && currentView !== 'claude' && <FloatingCartButton />}
      
      {/* Global Combo Cart Modal */}
      {currentView !== 'mibot' && currentView !== 'claude' && <ComboMenu />}

      {/* Modal Simulador Interactivo Global */}
      <WhatsAppBotSimulatorModal
        isOpen={isBotModalOpen}
        onClose={() => setIsBotModalOpen(false)}
        onSelectPlan={(plan, price) => {
          const msg = encodeURIComponent('Hola Sheerit! Quiero activar el ' + plan + ' (' + price + ') para mi WhatsApp.');
          window.open(getWaLink(), '_blank');
        }}
      />
    </div>
  );
}

function FloatingCartButton() {
  const { getTotalItems, setIsComboOpen } = useComboCart();
  const count = getTotalItems();

  if (count === 0) return null;

  return (
    <button
      onClick={() => setIsComboOpen(true)}
      className="fixed bottom-24 right-6 z-40 flex items-center gap-2 px-5 py-3 bg-emerald-500 text-white rounded-full shadow-2xl hover:bg-emerald-600 transition-all duration-300 transform hover:scale-105 active:scale-95 animate-bounce-slow"
      title="Ver mi combo y pagar"
    >
      <div className="relative">
        <ShoppingCart className="h-5 w-5" />
        <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-extrabold rounded-full h-4 w-4 flex items-center justify-center border border-emerald-500 animate-pulse">
          {count}
        </span>
      </div>
      <span className="font-bold text-xs sm:text-sm tracking-wide">Pagar Combo ({count})</span>
    </button>
  );
}

export default function App() {
  return (
    <CurrencyProvider>
      <ComboCartProvider>
        <AppContent />
      </ComboCartProvider>
    </CurrencyProvider>
  );
}
