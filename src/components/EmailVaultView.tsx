import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock, ShieldCheck, Plus, Search, RefreshCw, Eye, EyeOff,
  Copy, Check, Edit3, Trash2, X, Mail, Server, AlertTriangle
} from 'lucide-react';

interface VaultEntry {
  id: number;
  email: string;
  provider: string;
  emailPassword: string;
  appPassword: string;
  hasEmailPassword: boolean;
  hasAppPassword: boolean;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  recoveryEmail: string;
  recoveryPhone: string;
  notes: string;
  updatedBy: string;
  updatedAt?: string;
}

const PROVIDER_PRESETS: Record<string, { imapHost: string; imapPort: number; smtpHost: string; smtpPort: number }> = {
  Gmail: { imapHost: 'imap.gmail.com', imapPort: 993, smtpHost: 'smtp.gmail.com', smtpPort: 465 },
  Outlook: { imapHost: 'outlook.office365.com', imapPort: 993, smtpHost: 'smtp.office365.com', smtpPort: 587 },
  Hostinger: { imapHost: 'imap.hostinger.com', imapPort: 993, smtpHost: 'smtp.hostinger.com', smtpPort: 465 },
  Zoho: { imapHost: 'imap.zoho.com', imapPort: 993, smtpHost: 'smtp.zoho.com', smtpPort: 465 },
  Otro: { imapHost: '', imapPort: 993, smtpHost: '', smtpPort: 465 }
};

export const EmailVaultView: React.FC = () => {
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formEmail, setFormEmail] = useState('');
  const [formProvider, setFormProvider] = useState('Gmail');
  const [formEmailPassword, setFormEmailPassword] = useState('');
  const [formAppPassword, setFormAppPassword] = useState('');
  const [formImapHost, setFormImapHost] = useState('imap.gmail.com');
  const [formImapPort, setFormImapPort] = useState<number>(993);
  const [formSmtpHost, setFormSmtpHost] = useState('smtp.gmail.com');
  const [formSmtpPort, setFormSmtpPort] = useState<number>(465);
  const [formRecoveryEmail, setFormRecoveryEmail] = useState('');
  const [formRecoveryPhone, setFormRecoveryPhone] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const getApiUrl = () => {
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      return 'http://localhost:3000';
    }
    return window.location.origin;
  };

  const getAuthHeaders = () => ({
    'Content-Type': 'application/json',
    Authorization: `Bearer ${localStorage.getItem('ticket_agent_token') || ''}`
  });

  const fetchEntries = useCallback(async (q = '') => {
    setLoading(true);
    setError(null);
    try {
      const qs = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`${getApiUrl()}/api/admin/email-vault${qs}`, {
        headers: getAuthHeaders()
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'No se pudo cargar la bóveda (verifica tu sesión de equipo)');
      }
      setEntries(json.entries || []);
    } catch (e: any) {
      setError(e?.message || 'Error cargando la bóveda de correos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const toggleReveal = (key: string) => {
    setRevealedMap(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const copySecret = (key: string, val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormEmail('');
    setFormProvider('Gmail');
    setFormEmailPassword('');
    setFormAppPassword('');
    setFormImapHost('imap.gmail.com');
    setFormImapPort(993);
    setFormSmtpHost('smtp.gmail.com');
    setFormSmtpPort(465);
    setFormRecoveryEmail('');
    setFormRecoveryPhone('');
    setFormNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (entry: VaultEntry) => {
    setEditingId(entry.id);
    setFormEmail(entry.email);
    setFormProvider(entry.provider || 'Gmail');
    setFormEmailPassword(entry.emailPassword || '');
    setFormAppPassword(entry.appPassword || '');
    setFormImapHost(entry.imapHost || '');
    setFormImapPort(entry.imapPort || 993);
    setFormSmtpHost(entry.smtpHost || '');
    setFormSmtpPort(entry.smtpPort || 465);
    setFormRecoveryEmail(entry.recoveryEmail || '');
    setFormRecoveryPhone(entry.recoveryPhone || '');
    setFormNotes(entry.notes || '');
    setIsModalOpen(true);
  };

  const applyPreset = (prov: string) => {
    setFormProvider(prov);
    const preset = PROVIDER_PRESETS[prov];
    if (preset) {
      setFormImapHost(preset.imapHost);
      setFormImapPort(preset.imapPort);
      setFormSmtpHost(preset.smtpHost);
      setFormSmtpPort(preset.smtpPort);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmail.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/email-vault/save`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          id: editingId || undefined,
          email: formEmail.trim(),
          provider: formProvider,
          emailPassword: formEmailPassword,
          appPassword: formAppPassword,
          imapHost: formImapHost.trim(),
          imapPort: formImapPort,
          smtpHost: formSmtpHost.trim(),
          smtpPort: formSmtpPort,
          recoveryEmail: formRecoveryEmail.trim(),
          recoveryPhone: formRecoveryPhone.trim(),
          notes: formNotes.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Error guardando credencial');
      }
      setIsModalOpen(false);
      fetchEntries(search);
    } catch (e: any) {
      setError(e?.message || 'Error guardando en la bóveda');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: VaultEntry) => {
    if (!window.confirm(`¿Eliminar de la bóveda las credenciales de ${entry.email}?`)) return;
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/email-vault/${entry.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Error eliminando registro');
      }
      fetchEntries(search);
    } catch (e: any) {
      setError(e?.message || 'Error al eliminar');
    }
  };

  const filteredEntries = entries.filter(item => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.email.toLowerCase().includes(q) ||
      item.provider.toLowerCase().includes(q) ||
      item.recoveryEmail.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border dark:border-gray-700 p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b dark:border-gray-700 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-500" />
              Bóveda Cifrada de Correos y Servidores Email
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="w-3.5 h-3.5" />
              AES-256 · Solo Equipo Interno (Bloqueada para Bot de Clientes)
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Guarda contraseñas de buzones, claves de aplicación (App Password), servidores IMAP/SMTP y correos de recuperación. También consultable por el Asistente IA interno del panel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar correo, proveedor o nota..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-800 dark:text-gray-100"
            />
          </div>
          <button
            onClick={() => fetchEntries(search)}
            disabled={loading}
            className="p-2 rounded-xl border dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
            title="Refrescar bóveda"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={openNewModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Agregar Correo
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto border dark:border-gray-700 rounded-xl">
        <table className="w-full text-xs text-left">
          <thead className="bg-gray-50 dark:bg-gray-900/70 text-gray-500 uppercase text-[10px]">
            <tr>
              <th className="p-3">Correo / Proveedor</th>
              <th className="p-3">Contraseña Buzón</th>
              <th className="p-3">Clave App / IMAP</th>
              <th className="p-3">Servidores IMAP / SMTP</th>
              <th className="p-3">Recuperación y Notas</th>
              <th className="p-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-gray-700">
            {loading && filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-400">
                  Cargando bóveda cifrada...
                </td>
              </tr>
            ) : filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-400">
                  No hay correos guardados aún. Haz clic en <strong>“Agregar Correo”</strong> para guardar el primero.
                </td>
              </tr>
            ) : (
              filteredEntries.map((item) => {
                const emailKey = `email-${item.id}`;
                const appKey = `app-${item.id}`;
                return (
                  <tr key={item.id} className="hover:bg-gray-50/70 dark:hover:bg-gray-900/40">
                    <td className="p-3">
                      <div className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>{item.email}</span>
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                        {item.provider}
                      </span>
                    </td>

                    <td className="p-3">
                      {item.emailPassword ? (
                        <div className="flex items-center gap-1.5">
                          <code className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-mono text-[11px]">
                            {revealedMap[emailKey] ? item.emailPassword : '••••••••••••'}
                          </code>
                          <button
                            onClick={() => toggleReveal(emailKey)}
                            className="p-1 text-gray-500 hover:text-indigo-500"
                            title={revealedMap[emailKey] ? 'Ocultar' : 'Mostrar'}
                          >
                            {revealedMap[emailKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => copySecret(emailKey, item.emailPassword)}
                            className="p-1 text-gray-500 hover:text-emerald-500"
                            title="Copiar contraseña"
                          >
                            {copiedKey === emailKey ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">Sin guardar</span>
                      )}
                    </td>

                    <td className="p-3">
                      {item.appPassword ? (
                        <div className="flex items-center gap-1.5">
                          <code className="px-2 py-1 rounded bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200 font-mono text-[11px]">
                            {revealedMap[appKey] ? item.appPassword : '••••••••••••'}
                          </code>
                          <button
                            onClick={() => toggleReveal(appKey)}
                            className="p-1 text-gray-500 hover:text-indigo-500"
                            title={revealedMap[appKey] ? 'Ocultar' : 'Mostrar'}
                          >
                            {revealedMap[appKey] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => copySecret(appKey, item.appPassword)}
                            className="p-1 text-gray-500 hover:text-emerald-500"
                            title="Copiar clave app"
                          >
                            {copiedKey === appKey ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      ) : (
                        <span className="text-gray-400 italic">Opcional</span>
                      )}
                    </td>

                    <td className="p-3 text-[11px] text-gray-600 dark:text-gray-300 space-y-0.5">
                      <div className="flex items-center gap-1">
                        <Server className="w-3 h-3 text-gray-400 shrink-0" />
                        <span>IMAP: {item.imapHost ? `${item.imapHost}:${item.imapPort}` : 'N/A'}</span>
                      </div>
                      <div className="text-gray-500 dark:text-gray-400 pl-4">
                        SMTP: {item.smtpHost ? `${item.smtpHost}:${item.smtpPort}` : 'N/A'}
                      </div>
                    </td>

                    <td className="p-3 text-[11px] text-gray-600 dark:text-gray-300 max-w-[240px]">
                      {item.recoveryEmail && <div>Rec: {item.recoveryEmail}</div>}
                      {item.recoveryPhone && <div>Tel: {item.recoveryPhone}</div>}
                      {item.notes && <div className="text-gray-400 truncate" title={item.notes}>{item.notes}</div>}
                      {!item.recoveryEmail && !item.recoveryPhone && !item.notes && (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                          title="Editar"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          title="Eliminar"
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

      {/* Modal Crear / Editar */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border dark:border-gray-700 w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center border-b dark:border-gray-700 pb-3">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-500" />
                {editingId ? 'Editar Credenciales de Correo' : 'Guardar Nuevo Correo en Bóveda'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Presets */}
              <div>
                <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1.5">Proveedor (Autocompleta IMAP / SMTP)</label>
                <div className="flex flex-wrap gap-2">
                  {Object.keys(PROVIDER_PRESETS).map((prov) => (
                    <button
                      type="button"
                      key={prov}
                      onClick={() => applyPreset(prov)}
                      className={`px-3 py-1.5 rounded-lg font-bold border transition-all ${
                        formProvider === prov
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      {prov}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Correo Electrónico *</label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="ej: cuentas@dominio.com"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Contraseña del Correo</label>
                  <input
                    type="text"
                    value={formEmailPassword}
                    onChange={(e) => setFormEmailPassword(e.target.value)}
                    placeholder="Clave principal de inicio de sesión"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Clave de App / IMAP (Opcional)</label>
                  <input
                    type="text"
                    value={formAppPassword}
                    onChange={(e) => setFormAppPassword(e.target.value)}
                    placeholder="ej: xxxx xxxx xxxx xxxx"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Servidor IMAP</label>
                  <input
                    type="text"
                    value={formImapHost}
                    onChange={(e) => setFormImapHost(e.target.value)}
                    placeholder="imap.gmail.com"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Puerto IMAP</label>
                  <input
                    type="number"
                    value={formImapPort}
                    onChange={(e) => setFormImapPort(Number(e.target.value) || 993)}
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Servidor SMTP</label>
                  <input
                    type="text"
                    value={formSmtpHost}
                    onChange={(e) => setFormSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Puerto SMTP</label>
                  <input
                    type="number"
                    value={formSmtpPort}
                    onChange={(e) => setFormSmtpPort(Number(e.target.value) || 465)}
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Correo de Recuperación</label>
                  <input
                    type="text"
                    value={formRecoveryEmail}
                    onChange={(e) => setFormRecoveryEmail(e.target.value)}
                    placeholder="respaldo@gmail.com"
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Teléfono Recuperación / 2FA</label>
                  <input
                    type="text"
                    value={formRecoveryPhone}
                    onChange={(e) => setFormRecoveryPhone(e.target.value)}
                    placeholder="311..."
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-600 dark:text-gray-300 mb-1">Notas Internas</label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Ej: Correo maestro de cuentas Claude / Netflix..."
                    className="w-full px-3 py-2 rounded-xl border dark:border-gray-600 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border dark:border-gray-600 font-bold text-gray-600 dark:text-gray-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold disabled:opacity-50"
                >
                  {saving ? 'Cifrando y guardando...' : 'Guardar en Bóveda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
