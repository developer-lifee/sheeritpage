import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Gift, Info, MessageSquare, Wallet } from 'lucide-react';

export interface AgentNotification {
  id: number;
  agent_email: string;
  type: 'bonus' | 'advance' | 'info' | string;
  title: string;
  message: string;
  metadata?: any;
  is_read: number | boolean;
  created_at: string;
}

interface NotificationBellProps {
  agentEmail: string;
  onNavigateToBonuses?: () => void;
}

const getApiUrl = () => {
  return (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'))
    ? 'http://localhost:3000'
    : window.location.origin;
};

const formatRelativeDate = (iso: string) => {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
};

export const NotificationBell: React.FC<NotificationBellProps> = ({
  agentEmail,
  onNavigateToBonuses
}) => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AgentNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    const email = (agentEmail || '').trim().toLowerCase();
    if (!email) return;
    try {
      setLoading(true);
      const res = await fetch(`${getApiUrl()}/api/admin/agent-notifications?email=${encodeURIComponent(email)}`);
      const data = await res.json();
      if (data.success) {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
        setUnreadCount(Number(data.unreadCount || 0));
      }
    } catch (err) {
      console.error('[NotificationBell] Error loading notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [agentEmail]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const markAsRead = async (id?: number) => {
    const email = (agentEmail || '').trim().toLowerCase();
    if (!email) return;

    // Optimistic update
    if (id !== undefined) {
      setNotifications(prev => prev.map(n => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount(prev => {
        const target = notifications.find(n => n.id === id);
        return target && !target.is_read ? Math.max(0, prev - 1) : prev;
      });
    } else {
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    }

    try {
      await fetch(`${getApiUrl()}/api/admin/agent-notifications/mark-read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id !== undefined ? { email, id } : { email })
      });
    } catch (err) {
      console.error('[NotificationBell] Error marking read:', err);
    }
  };

  const handleNotificationClick = (n: AgentNotification) => {
    if (!n.is_read) {
      markAsRead(n.id);
    }
    if (n.type === 'bonus' || n.type === 'advance') {
      onNavigateToBonuses?.();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) fetchNotifications();
        }}
        className="relative p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
        title="Notificaciones e información de bonos"
        aria-label="Notificaciones"
      >
        <Bell className={`h-5 w-5 ${unreadCount > 0 ? 'text-amber-300 animate-pulse' : 'text-white'}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 z-50 bg-white dark:bg-gray-900 text-gray-900 dark:text-white text-left border border-gray-200 dark:border-gray-700 rounded-2xl shadow-2xl overflow-hidden animate-fadeIn">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/70">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-brand-primary" />
              <span className="text-xs font-extrabold text-gray-900 dark:text-white">Notificaciones</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300">
                  {unreadCount} nueva{unreadCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAsRead()}
                className="flex items-center gap-1 text-[11px] font-bold text-brand-primary hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Marcar todo leído</span>
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500 dark:text-gray-400">
                Cargando notificaciones...
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-gray-500 dark:text-gray-400">
                No tienes notificaciones por ahora.
              </div>
            ) : (
              notifications.map((n) => {
                const isUnread = !n.is_read;
                const badgeStyle =
                  n.type === 'bonus'
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                    : n.type === 'advance'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300';

                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleNotificationClick(n)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/70 ${
                      isUnread ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${badgeStyle}`}>
                      {n.type === 'bonus' ? (
                        <Gift className="w-4 h-4" />
                      ) : n.type === 'advance' ? (
                        <Wallet className="w-4 h-4" />
                      ) : n.type === 'heavy_comment' || n.type === 'heavy_update' ? (
                        <MessageSquare className="w-4 h-4" />
                      ) : (
                        <Info className="w-4 h-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-gray-900 dark:text-white leading-snug">
                          {n.title}
                        </p>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1 font-mono">
                        {formatRelativeDate(n.created_at)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
