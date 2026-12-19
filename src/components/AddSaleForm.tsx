import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Calculator, Send, CheckCircle2, X } from 'lucide-react';
import { getAdminAuthHeaders } from '../utils/adminAuth';

interface Plan {
  name: string;
  price: number;
}

interface Platform {
  id: string;
  name: string;
  plans: Plan[];
  discountTier?: string;
}

export interface AddSaleFormProps {
  initialPhone?: string;
  initialName?: string;
  onClose?: () => void;
  onSuccess?: () => void;
  isModal?: boolean;
}

const DEFAULT_RULES = {
  discountPerPlatform: 1000,
  durationDiscounts: {
    "A": {
      "1": { factor: 1.00 },
      "3": { factor: 0.97 },
      "6": { factor: 0.93 },
      "12": { factor: 0.85 }
    },
    "B": {
      "1": { factor: 1.00 },
      "3": { factor: 0.98 },
      "6": { factor: 0.95 },
      "12": { factor: 0.90 }
    },
    "C": {
      "1": { factor: 1.00 },
      "3": { factor: 0.99 },
      "6": { factor: 0.97 },
      "12": { factor: 0.94 }
    }
  }
};

export const AddSaleForm: React.FC<AddSaleFormProps> = ({ 
  initialPhone = '', 
  initialName = '', 
  onClose, 
  onSuccess,
  isModal = false 
}) => {
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [selectedItems, setSelectedItems] = useState<{ platformId: string, planName: string, preferredEmail?: string }[]>([]);
  const [phone, setPhone] = useState(initialPhone);
  const [name, setName] = useState(initialName);
  const [duration, setDuration] = useState<string>('1');
  const [total, setTotal] = useState(0);
  const [customTotal, setCustomTotal] = useState<number | ''>('');
  const [hasCustomTotal, setHasCustomTotal] = useState(false);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const [message, setMessage] = useState('');

  // Client verification / Renewal state
  const [customerServices, setCustomerServices] = useState<any[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRenewal, setIsRenewal] = useState(false);
  const [selectedServicesToRenew, setSelectedServicesToRenew] = useState<any[]>([]);
  const [paymentMethod, setPaymentMethod] = useState('Nequi');
  const [customExpirationDate, setCustomExpirationDate] = useState('');
  const [operador, setOperador] = useState('');
  const [customerMail, setCustomerMail] = useState('');

  const computeDefaultExpirationIso = (monthsStr: string) => {
    const months = Math.max(1, parseInt(monthsStr, 10) || 1);
    const nowBogota = new Date(Date.now() - 5 * 3600 * 1000);
    nowBogota.setUTCMonth(nowBogota.getUTCMonth() + months);
    return nowBogota.toISOString().slice(0, 10);
  };

  // Available stock accounts per service
  const [availableAccounts, setAvailableAccounts] = useState<any[]>([]);
  const [searchTerms, setSearchTerms] = useState<Record<number, string>>({});
  const [activeDropdownIndex, setActiveDropdownIndex] = useState<number | null>(null);

  useEffect(() => {
    const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
    fetch(`${apiUrl}/api/public/platforms`)
      .then(res => res.json())
      .then(data => setPlatforms(data))
      .catch(err => console.error("Error loading platforms:", err));

    fetch(`${apiUrl}/api/admin/available-accounts`)
      .then(res => res.json())
      .then(data => {
        if (data && data.success && Array.isArray(data.accounts)) {
          setAvailableAccounts(data.accounts);
        }
      })
      .catch(err => console.error("Error loading available accounts:", err));
  }, []);

  useEffect(() => {
    if (initialPhone) {
      setPhone(initialPhone);
      handleVerifyClientPhone(initialPhone);
    }
  }, [initialPhone]);

  useEffect(() => {
    calculateTotal();
  }, [selectedItems, duration, platforms]);

  const calculateTotal = () => {
    if (selectedItems.length === 0) {
      setTotal(0);
      if (!hasCustomTotal) setCustomTotal('');
      return;
    }

    const numPlatforms = selectedItems.length;
    const discountPerItem = numPlatforms > 1 ? ((numPlatforms - 1) * DEFAULT_RULES.discountPerPlatform) / numPlatforms : 0;

    let finalTotal = 0;
    selectedItems.forEach(item => {
      const plat = platforms.find(p => String(p.id) === String(item.platformId));
      const plan = plat?.plans.find(p => p.name === item.planName);
      if (!plan || !plat) return;
      
      const tier = plat.discountTier || 'A';
      const tierRules = DEFAULT_RULES.durationDiscounts[tier as keyof typeof DEFAULT_RULES.durationDiscounts] || DEFAULT_RULES.durationDiscounts['A'];
      
      // Fallback in case of custom months
      const durationKey = ['1', '3', '6', '12'].includes(duration) ? duration : '1';
      const durationRule = tierRules[durationKey as keyof typeof tierRules];
      const factor = durationRule ? durationRule.factor : 1.0;
      
      const itemMonthlyPrice = plan.price - discountPerItem;
      finalTotal += (itemMonthlyPrice * parseInt(duration)) * factor;
    });

    const calculated = Math.ceil(finalTotal / 1000) * 1000;
    setTotal(calculated);
    if (!hasCustomTotal) {
      setCustomTotal(calculated);
    }
  };

  const handleVerifyClientPhone = async (phoneToVerify: string) => {
    const rawSearch = phoneToVerify.replace(/\D/g, '');
    if (!rawSearch) return;
    const cleanSearchPhone = rawSearch.length >= 10 ? rawSearch.slice(-10) : rawSearch;
    setIsVerifying(true);
    setMessage('');
    
    const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
    try {
      const response = await fetch(`${apiUrl}/api/admin/clients`);
      const allClients = await response.json();
      
      const filtered = allClients.filter((c: any) => {
        const numPhone = String(c.numero || c.Numero || '').replace(/\D/g, '');
        const waPhone = String(c.whatsapp || c.WhatsApp || '').replace(/\D/g, '');
        return (numPhone && numPhone.includes(cleanSearchPhone)) || (waPhone && waPhone.includes(cleanSearchPhone));
      });
      
      setCustomerServices(filtered);
      if (filtered.length > 0) {
        const foundName = filtered[0].Nombre || filtered[0].nombre || filtered[0].whatsapp || initialName || '';
        setName(foundName);
        setMessage(`🔍 Encontrado cliente: ${foundName} con ${filtered.length} servicio(s) registrado(s).`);
      } else {
        setMessage('ℹ️ No se encontraron servicios activos para este número. Procediendo como Venta Nueva.');
        setCustomerServices([]);
        setIsRenewal(false);
        setSelectedServicesToRenew([]);
      }
    } catch (err) {
      console.error(err);
      setMessage('❌ Error al conectar con el servidor de clientes.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleVerifyClient = async () => {
    if (!phone) {
      setMessage('⚠️ Por favor ingresa el número de WhatsApp.');
      return;
    }
    await handleVerifyClientPhone(phone);
  };

  const addItem = () => {
    setSelectedItems(prev => [...prev, { platformId: String(platforms[0]?.id || ''), planName: platforms[0]?.plans[0]?.name || '' }]);
  };

  const removeItem = (index: number) => {
    setSelectedItems(prev => {
      const newItems = [...prev];
      newItems.splice(index, 1);
      return newItems;
    });
  };

  const updateItemFields = (index: number, patch: Partial<{ platformId: string; planName: string; preferredEmail?: string }>) => {
    setSelectedItems(prev => {
      const newItems = [...prev];
      newItems[index] = { ...newItems[index], ...patch };
      return newItems;
    });
  };

  const updateItem = (index: number, field: string, value: string) => {
    updateItemFields(index, { [field]: value });
  };

  const handleSelectPlatform = (e: React.SyntheticEvent, index: number, plat: any) => {
    e.preventDefault();
    e.stopPropagation();
    updateItemFields(index, {
      platformId: String(plat.id),
      planName: plat.plans?.[0]?.name || '',
      preferredEmail: ''
    });
    setSearchTerms(prev => ({ ...prev, [index]: '' }));
    setActiveDropdownIndex(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    if (!phone || !name || (selectedItems.length === 0 && !isRenewal)) return;
    
    submittingRef.current = true;
    setLoading(true);
    const apiUrl = window.location.hostname === 'localhost' ? 'http://localhost:3000' : window.location.origin;
    
    // Prepare items based on mode
    let requestItems = [];
    if (isRenewal && selectedServicesToRenew.length > 0) {
      requestItems = selectedServicesToRenew.map(srv => ({
        platformName: srv.Streaming,
        _rowNumber: srv._rowNumber || srv.rowNumber,
        correo: srv.correo,
        contraseña: srv.contraseña,
        pin: srv['pin perfil'] || srv.pin || null,
        deben: srv.deben || srv.vencimiento || null
      }));
    } else {
      requestItems = selectedItems.map(item => {
        const p = platforms.find(plt => String(plt.id) === String(item.platformId));
        return { 
          platformName: p?.name,
          planName: item.planName,
          preferredEmail: item.preferredEmail || undefined
        };
      });
    }

    const finalAmountToSend = (hasCustomTotal && customTotal !== '' && Number(customTotal) > 0)
      ? Number(customTotal)
      : total;

    try {
      const response = await fetch(`${apiUrl}/api/admin/sales/create`, {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          phone,
          name,
          items: requestItems,
          duration,
          total: finalAmountToSend,
          isRenewal,
          paymentMethod,
          customExpirationDate: customExpirationDate || null,
          operador: operador.trim() || null,
          customerMail: customerMail.trim() || null,
          agentName: localStorage.getItem('ticket_agent_name') || localStorage.getItem('ticket_agent_email') || 'Esteban',
          agentEmail: localStorage.getItem('ticket_agent_email') || 'estebanavila182@outlook.com'
        })
      });
      
      const result = await response.json();
      const itemResults = Array.isArray(result.results) ? result.results : [];
      const failedItems = itemResults.filter((r: any) => r && r.status !== 'success');
      const succeededItems = itemResults.filter((r: any) => r && r.status === 'success');

      if (result.success && (itemResults.length === 0 || succeededItems.length > 0)) {
        if (failedItems.length > 0) {
          const failTxt = failedItems.map((f: any) => `${f.name || 'Servicio'} (${f.reason || f.status})`).join(', ');
          setMessage(`⚠️ Registrado parcialmente (${succeededItems.length} asignado(s); fallaron: ${failTxt}).`);
        } else {
          setMessage(isRenewal ? '✅ Renovación registrada con éxito en Excel.' : '✅ Venta registrada con éxito y cupos asignados.');
        }
        setSelectedItems([]);
        if (!initialPhone) setPhone('');
        if (!initialName) setName('');
        setCustomerServices([]);
        setIsRenewal(false);
        setSelectedServicesToRenew([]);
        setHasCustomTotal(false);
        setCustomTotal('');
        setCustomExpirationDate('');
        setOperador('');
        setCustomerMail('');
        if (onSuccess) {
          setTimeout(() => {
            onSuccess();
          }, 1000);
        }
      } else {
        const errDetail = result.message || result.error || failedItems.map((f: any) => `${f.name || 'Servicio'}: ${f.reason || f.status}`).join(' | ') || 'No se pudo asignar ningún cupo.';
        setMessage('❌ No se asignó ningún cupo: ' + errDetail);
      }
    } catch (err) {
      setMessage('❌ Error de conexión con el backend.');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-2xl shadow-md border dark:border-gray-700 p-6 md:p-8 max-w-4xl mx-auto ${isModal ? 'relative' : ''}`}>
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-primary/10 rounded-xl flex items-center justify-center">
            <Calculator className="text-brand-primary w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold dark:text-white">
              {isRenewal ? '💳 Registrar Renovación de Cliente' : '🛒 Registrar Venta Directa'}
            </h2>
            <p className="text-gray-500 text-xs">Asigna cupos, actualiza vencimientos y registra el ingreso en caja real.</p>
          </div>
        </div>
        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-450 hover:text-gray-700 dark:hover:text-white rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold mb-2 dark:text-gray-300">WhatsApp del Cliente</label>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej: 57313..."
                className="flex-grow px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-medium"
                required
              />
              <button
                type="button"
                onClick={handleVerifyClient}
                disabled={isVerifying}
                className="px-4 py-3 bg-brand-primary hover:bg-brand-dark text-white rounded-xl font-bold transition-all disabled:opacity-50 text-sm whitespace-nowrap"
              >
                {isVerifying ? 'Verificando...' : 'Verificar'}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2 dark:text-gray-300">Nombre del Cliente</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre Completo"
              className="w-full px-4 py-3 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-medium"
              required
            />
          </div>
        </div>

        {/* Customer Active Services (for Renewals - Multi-Select) */}
        {customerServices.length > 0 && (() => {
          const resolveRenewalCatalogMatch = (srv: any): { platformId: string; planName: string; price: number } | null => {
            const raw = String(srv.Streaming || '').trim();
            if (!raw) return null;
            const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

            const findPlat = (predicate: (p: Platform) => boolean) => platforms.find(predicate);
            let matchedPlat: Platform | undefined;

            if (norm.includes('netflix')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('netflix'));
            } else if (norm.includes('amazon') || norm.includes('prime')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('prime'));
            } else if (norm.includes('disney')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('disney'));
            } else if (norm.includes('hbo') || /\bmax\b/.test(norm)) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('hbo'));
            } else if (norm.includes('gpt') || norm.includes('chatgpt')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('chatgpt'));
            } else if (norm.includes('claude')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('claude'));
            } else if (norm.includes('gemini')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('gemini'));
            } else if (norm.includes('spotify')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('spotify'));
            } else if (norm.includes('youtube')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('youtube'));
            } else if (norm.includes('paramount')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('paramount'));
            } else if (norm.includes('vix')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('vix'));
            } else if (norm.includes('crunchy')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('crunchy'));
            } else if (norm.includes('apple')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('apple'));
            } else if (norm.includes('office') || norm.includes('365') || norm.includes('microsoft')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('microsoft') || p.name.toLowerCase().includes('365'));
            } else if (norm.includes('platzi')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('platzi'));
            } else if (norm.includes('iptv')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('iptv'));
            } else if (norm.includes('canva')) {
              matchedPlat = findPlat(p => p.name.toLowerCase().includes('canva'));
            } else {
              const firstWord = norm.split(/\s+/)[0];
              matchedPlat = findPlat(p => p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(firstWord));
            }

            if (!matchedPlat || !matchedPlat.plans || matchedPlat.plans.length === 0) return null;

            const plans = matchedPlat.plans;
            let matchedPlan: Plan | undefined;
            const findPlan = (re: RegExp) => plans.find(pl => re.test(pl.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));

            if (norm.includes('netflix')) {
              matchedPlan = norm.includes('extra') ? findPlan(/extra/) : findPlan(/4k|estandar|perfil/);
            } else if (norm.includes('hbo') || /\bmax\b/.test(norm)) {
              matchedPlan = norm.includes('platino') ? findPlan(/platino/) : findPlan(/estandar/);
            } else if (norm.includes('apple')) {
              matchedPlan = norm.includes('tv') ? findPlan(/tv/) : findPlan(/one/);
            } else if (norm.includes('gpt') || norm.includes('chatgpt')) {
              if (/\b(scale|50x|100x|200)\b/.test(norm)) matchedPlan = findPlan(/scale|100x/);
              else if (/\b(pro|20x|25x|100)\b/.test(norm)) matchedPlan = findPlan(/20x|25x|pro/);
              else if (/\b(4x|6x|x2|plus\s*4|plus\s*6)\b/.test(norm)) matchedPlan = findPlan(/4x|6x/);
              else matchedPlan = findPlan(/1\.5x|2\.5x/) || plans[0];
            } else if (norm.includes('claude')) {
              if (/\b(ultra|scale|100x|50x|200|230)\b/.test(norm)) matchedPlan = findPlan(/ultra|scale|100x|50x/);
              else if (/\b(max|5x|x5|20x|25x)\b/.test(norm)) matchedPlan = findPlan(/max|5x|20x|25x/);
              else if (/\b(personal|privado|60)\b/.test(norm)) matchedPlan = findPlan(/personal|privado|60/);
              else if (/\b(x2|2x|4x|6x|35)\b/.test(norm)) matchedPlan = findPlan(/x2|2x|4x|6x/);
              else matchedPlan = findPlan(/^claude pro$/) || plans[0];
            } else if (norm.includes('gemini')) {
              if (norm.includes('ultra') && (norm.includes('propio') || norm.includes('personal'))) matchedPlan = findPlan(/ultra.*propio/);
              else if (norm.includes('ultra')) matchedPlan = findPlan(/ultra/);
              else if (norm.includes('propio') || norm.includes('personal')) matchedPlan = findPlan(/propio/);
              else matchedPlan = findPlan(/compartida/) || plans[0];
            } else if (norm.includes('spotify')) {
              matchedPlan = (norm.includes('personal') || norm.includes('propio') || norm.includes('tu correo'))
                ? findPlan(/personal/)
                : findPlan(/sheerit|nuestro/) || plans[0];
            } else if (norm.includes('office') || norm.includes('365') || norm.includes('microsoft')) {
              matchedPlan = norm.includes('personal') ? findPlan(/personal/) : findPlan(/compartida/) || plans[0];
            } else if (norm.includes('canva')) {
              matchedPlan = norm.includes('anual') ? findPlan(/anual/) : findPlan(/mensual/) || plans[0];
            } else if (norm.includes('platzi')) {
              matchedPlan = (norm.includes('trimestral') || norm.includes('personal')) ? findPlan(/trimestral|personal/) : findPlan(/compartida/) || plans[0];
            }

            const finalPlan = matchedPlan || plans[0];
            return {
              platformId: String(matchedPlat.id),
              planName: finalPlan.name,
              price: Number(finalPlan.price || 0)
            };
          };

          const syncRenewalItems = (nextServices: any[]) => {
            setSelectedServicesToRenew(nextServices);
            setIsRenewal(nextServices.length > 0);
            setHasCustomTotal(false);
            const mappedItems = nextServices
              .map(srv => {
                const match = resolveRenewalCatalogMatch(srv);
                return match ? { platformId: match.platformId, planName: match.planName } : null;
              })
              .filter(Boolean) as { platformId: string; planName: string }[];
            setSelectedItems(mappedItems);
          };
          const allSelected = selectedServicesToRenew.length === customerServices.length && customerServices.length > 0;
          return (
            <div className="bg-blue-50/40 dark:bg-blue-900/10 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-blue-900 dark:text-blue-200">
                  Servicios Activos Encontrados (Selecciona uno o varios para Renovar)
                </h3>
                {customerServices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => syncRenewalItems(allSelected ? [] : [...customerServices])}
                    className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                      allSelected
                        ? 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200'
                        : 'bg-green-600 hover:bg-green-700 text-white shadow-xs'
                    }`}
                  >
                    {allSelected ? 'Desmarcar todos' : `✓ Renovar todos (${customerServices.length})`}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {customerServices.map((service, index) => {
                  const serviceRow = service._rowNumber || service.rowNumber;
                  const isSelected = isRenewal && selectedServicesToRenew.some(s => (s._rowNumber || s.rowNumber) === serviceRow);
                  return (
                    <div
                      key={index}
                      onClick={() => {
                        const next = isSelected
                          ? selectedServicesToRenew.filter(s => (s._rowNumber || s.rowNumber) !== serviceRow)
                          : [...selectedServicesToRenew, service];
                        syncRenewalItems(next);
                      }}
                      className={`flex justify-between items-center p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-green-50 border-green-400 dark:bg-green-950/30 dark:border-green-700 ring-1 ring-green-400/40'
                          : 'bg-white border-gray-150 dark:bg-gray-750 dark:border-gray-700 hover:border-brand-primary/50'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black text-brand-primary uppercase tracking-wider">{service.Streaming}</span>
                          {(() => {
                            const match = resolveRenewalCatalogMatch(service);
                            return match && match.price > 0 ? (
                              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                ${match.price.toLocaleString('es-CO')}
                              </span>
                            ) : null;
                          })()}
                        </div>
                        <p className="text-xs font-bold text-gray-800 dark:text-gray-250 truncate">{service.correo}</p>
                        <span className="text-[10px] text-gray-400 block mt-0.5">Vence: {service.deben || service.vencimiento}</span>
                      </div>
                      <button
                        type="button"
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all shrink-0 ${
                          isSelected
                            ? 'bg-green-600 text-white shadow-sm'
                            : 'bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/25'
                        }`}
                      >
                        {isSelected ? '✓ Elegido' : 'Renovar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Renewal Banner */}
        {isRenewal && selectedServicesToRenew.length > 0 && (
          <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/50 p-4 rounded-xl flex justify-between items-center gap-3 text-xs">
            <span className="text-green-800 dark:text-green-300 font-medium">
              <b>Modo Renovación Activo ({selectedServicesToRenew.length}):</b> Se renovarán{' '}
              <b>{selectedServicesToRenew.map(s => s.Streaming).join(', ')}</b> en un solo paso.
            </span>
            <button
              type="button"
              onClick={() => {
                setIsRenewal(false);
                setSelectedServicesToRenew([]);
                setSelectedItems([]);
              }}
              className="text-red-500 hover:underline font-bold shrink-0"
            >
              Cambiar a Venta Nueva
            </button>
          </div>
        )}

        {/* Services Selection: Hide or show depending on renewal mode */}
        {!isRenewal && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold dark:text-white">Servicios Seleccionados</h3>
              <button 
                type="button" 
                onClick={addItem}
                className="flex items-center text-sm font-bold text-brand-primary"
              >
                <Plus className="w-4 h-4 mr-1" /> Agregar Servicio
              </button>
            </div>

            {selectedItems.map((item, index) => {
              const currentPlat = platforms.find(p => String(p.id) === String(item.platformId));
              const availablePlans = currentPlat?.plans || [];
              const platName = currentPlat?.name || '';
              
              // Filtrar cuentas en stock que coincidan con la plataforma elegida
              const matchesAccountTier = (accStreamingRaw: string, platformLabel: string, selectedPlanLabel: string) => {
                const accS = (accStreamingRaw || '').toLowerCase().trim();
                const pL = (platformLabel || '').toLowerCase().trim();
                const plL = (selectedPlanLabel || '').toLowerCase().trim();
                const combined = `${pL} ${plL}`;

                if (!accS) return false;

                // Claude: separar estrictamente Pro, Pro x2, Max y Ultra/Max x5
                if (combined.includes('claude')) {
                  if (!accS.includes('claude')) return false;
                  const wantUltra = /\b(ultra|x\s*5|5\s*x|100x|scale)\b/i.test(plL);
                  const wantMax = !wantUltra && /\b(max|20x|25x|intensivo)\b/i.test(plL);
                  const wantX2 = !wantUltra && !wantMax && /\b(x\s*2|2\s*x)\b/i.test(plL);
                  const accUltra = /\b(ultra|x\s*5|5\s*x)\b/i.test(accS);
                  const accMax = !accUltra && /\bmax\b/i.test(accS);
                  const accX2 = !accUltra && !accMax && /\b(x\s*2|2\s*x)\b/i.test(accS);
                  if (wantUltra) return accUltra;
                  if (wantMax) return accMax;
                  if (wantX2) return accX2;
                  return !accUltra && !accMax && !accX2;
                }

                // ChatGPT / GPT: separar planes 4x/6x de estándar
                if (/\b(chatgpt|gpt)\b/i.test(combined)) {
                  if (!/\b(chatgpt|gpt)\b/i.test(accS)) return false;
                  const wantHigh = /\b(4x|6x|pro)\b/i.test(combined);
                  const accHigh = /\b(4x|6x|pro)\b/i.test(accS);
                  return wantHigh === accHigh;
                }

                // Netflix: separar Extra de estándar
                if (combined.includes('netflix')) {
                  if (!accS.includes('netflix')) return false;
                  return combined.includes('extra') === accS.includes('extra');
                }

                // HBO / Max: separar Platino de estándar (soporta "HBOMax" sin espacio)
                if ((pL.includes('hbo') || /\bmax\b/i.test(pL)) && !pL.includes('claude')) {
                  if ((!accS.includes('hbo') && !/\bmax\b/i.test(accS)) || accS.includes('claude')) return false;
                  return /platino|platinum/i.test(combined) === /platino|platinum/i.test(accS);
                }

                // Apple: separar Apple One de Apple TV
                if (combined.includes('apple')) {
                  if (!accS.includes('apple')) return false;
                  if (plL.includes('one') || pL.includes('one')) return accS.includes('one');
                  if (plL.includes('tv') || pL.includes('tv')) return accS.includes('tv');
                  return true;
                }

                // Platzi / Microsoft / Gemini: separar Compartida de Personal/Trimestral
                if (/\b(platzi|microsoft|office|gemini)\b/i.test(combined)) {
                  const baseKey = combined.includes('platzi') ? 'platzi' : combined.includes('gemini') ? 'gemini' : 'microsoft';
                  if (!accS.includes(baseKey) && !(baseKey === 'microsoft' && accS.includes('office'))) return false;
                  const wantComp = plL.includes('compartida');
                  const accComp = accS.includes('compartida');
                  return wantComp === accComp;
                }

                // Genérico (Disney, Prime, Paramount, Crunchyroll, Vix, Canva, Spotify, YouTube, etc.)
                if (pL.includes('prime') || pL.includes('amazon')) return accS.includes('prime') || accS.includes('amazon');
                if (pL.includes('crunchy')) return accS.includes('crunchy');
                return accS.includes(pL) || pL.includes(accS);
              };

              const matchedAccounts = availableAccounts
                .filter(acc => matchesAccountTier(acc.streaming || '', platName, item.planName || ''))
                .sort((a, b) => (Number(b.freeSlots || 0) - Number(a.freeSlots || 0)));

              const currentSearch = searchTerms[index] ?? '';
              const filteredPlatforms = platforms.filter(p => {
                if (!currentSearch) return true;
                const term = currentSearch.toLowerCase();
                return p.name.toLowerCase().includes(term) || (p.plans || []).some(pl => pl.name.toLowerCase().includes(term));
              });

              return (
                <div key={index} className="p-4 rounded-2xl bg-gray-50/70 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700/80 space-y-3 animate-in slide-in-from-left duration-200">
                  <div className="flex gap-3 items-start">
                    {/* Buscador y selector de Plataforma */}
                    <div className="flex-1 min-w-[180px] relative">
                      <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Plataforma / Servicio</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={activeDropdownIndex === index ? currentSearch : (currentPlat?.name || '')}
                          onFocus={() => {
                            setActiveDropdownIndex(index);
                            setSearchTerms(prev => ({ ...prev, [index]: '' }));
                          }}
                          onClick={() => {
                            setActiveDropdownIndex(index);
                            setSearchTerms(prev => ({ ...prev, [index]: '' }));
                          }}
                          onBlur={() => {
                            // Delay para permitir que el click del mouse se registre
                            setTimeout(() => {
                              setActiveDropdownIndex(prev => prev === index ? null : prev);
                            }, 250);
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSearchTerms(prev => ({ ...prev, [index]: val }));
                          }}
                          placeholder="Buscar plataforma (ej. Gemini, Disney)..."
                          className="w-full px-3 py-2.5 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-semibold text-sm focus:ring-2 focus:ring-brand-primary focus:outline-none cursor-pointer"
                        />
                        {activeDropdownIndex === index && (
                          <div 
                            className="absolute left-0 right-0 top-full mt-1 max-h-64 overflow-y-auto bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 z-[999] py-1"
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            {filteredPlatforms.length > 0 ? (
                              filteredPlatforms.map(p => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onMouseDown={(e) => handleSelectPlatform(e, index, p)}
                                  onClick={(e) => handleSelectPlatform(e, index, p)}
                                  className={`w-full text-left px-3.5 py-2.5 text-sm hover:bg-brand-primary/10 dark:hover:bg-brand-primary/20 flex items-center justify-between transition-colors cursor-pointer ${
                                    String(item.platformId) === String(p.id) ? 'bg-brand-primary/10 font-bold text-brand-primary' : 'text-gray-700 dark:text-gray-200'
                                  }`}
                                >
                                  <span className="font-medium">{p.name}</span>
                                  {p.plans && p.plans.length > 0 && (
                                    <span className="text-[10px] text-gray-400 font-normal ml-2 truncate">
                                      {p.plans.map(pl => pl.name).join(', ')}
                                    </span>
                                  )}
                                </button>
                              ))
                            ) : (
                              <div className="px-3 py-2.5 text-xs text-gray-400 italic">No se encontraron plataformas</div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Selector de Plan / Perfil (si la plataforma tiene planes) */}
                    {availablePlans.length > 0 && (
                      <div className="w-44">
                        <label className="text-[10px] uppercase font-bold text-gray-400 block mb-1">Plan / Modalidad</label>
                        <select
                          value={item.planName}
                          onChange={(e) => updateItem(index, 'planName', e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-medium text-sm focus:ring-2 focus:ring-brand-primary focus:outline-none"
                        >
                          {availablePlans.map((pl, plIdx) => (
                            <option key={plIdx} value={pl.name}>
                              {pl.name} {pl.price ? `($${pl.price.toLocaleString()})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Botón eliminar servicio */}
                    <div className="pt-5">
                      <button 
                        type="button" 
                        onClick={() => removeItem(index)}
                        className="p-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors"
                        title="Eliminar servicio"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Asignación específica de Cuenta/Correo (Stock en Excel) */}
                  <div className="bg-white/80 dark:bg-gray-750/70 p-3 rounded-xl border border-gray-150 dark:border-gray-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500 dark:text-gray-400 font-semibold">📍 Asignar a cuenta específica:</span>
                      <select
                        value={item.preferredEmail || ''}
                        onChange={(e) => updateItem(index, 'preferredEmail', e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white font-medium text-xs focus:ring-2 focus:ring-brand-primary"
                      >
                        <option value="">Automático (Primer cupo disponible en stock)</option>
                        {matchedAccounts.map((acc, aIdx) => (
                          <option key={aIdx} value={acc.email}>
                            {acc.email} ({acc.freeSlots} libres de {acc.totalSlots})
                          </option>
                        ))}
                      </select>
                    </div>
                    {matchedAccounts.length > 0 && (
                      <span className="text-[11px] text-green-600 dark:text-green-400 font-medium">
                        ✓ {matchedAccounts.reduce((sum, a) => sum + (a.freeSlots || 0), 0)} cupos libres en Excel
                      </span>
                    )}
                  </div>

                  {/* Correo del Cliente (Customer Mail) para plataformas con correo personal */}
                  {/youtube|spotify|extra|personal|microsoft|canva|apple|duolingo|gemini|platzi/i.test(`${currentPlat?.name || ''} ${item.planName || ''}`) && (
                    <div className="bg-sky-50/70 dark:bg-sky-950/20 p-3 rounded-xl border border-sky-200/70 dark:border-sky-800/40 flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                      <span className="text-sky-900 dark:text-sky-200 font-bold whitespace-nowrap">📧 Correo del Cliente:</span>
                      <input
                        type="email"
                        value={customerMail}
                        onChange={(e) => setCustomerMail(e.target.value)}
                        placeholder="Ej. correo.cliente@gmail.com (se guarda en Customer Mail)"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-gray-800 dark:text-white font-medium text-xs focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  )}

                  {/* Operador de Internet (ISP) para Netflix / Disney */}
                  {/netflix|disney/i.test(currentPlat?.name || '') && (
                    <div className="bg-amber-50/70 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-200/70 dark:border-amber-800/40 flex flex-col gap-2 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <span className="text-amber-900 dark:text-amber-200 font-bold whitespace-nowrap">📡 Operador de Internet:</span>
                        <input
                          type="text"
                          value={operador}
                          onChange={(e) => setOperador(e.target.value)}
                          placeholder="Ej. Claro, Movistar, Tigo, ETB..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-gray-800 dark:text-white font-medium text-xs focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {['Claro', 'Movistar', 'Tigo', 'ETB', 'Wom', 'Somos', 'Starlink'].map(isp => (
                          <button
                            key={isp}
                            type="button"
                            onClick={() => setOperador(isp)}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              operador.toLowerCase() === isp.toLowerCase()
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-amber-200 dark:border-amber-800 hover:border-amber-400'
                            }`}
                          >
                            {isp}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pricing, payment method and custom months selectors */}
        <div className="bg-gray-50 dark:bg-gray-900/50 p-6 rounded-2xl flex flex-col md:flex-row justify-between items-stretch md:items-center gap-6 border dark:border-gray-700">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase font-bold text-gray-450 tracking-wider">Duración (Meses)</span>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="px-4 py-2 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-bold text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                  <option key={m} value={String(m)}>
                    {m === 1 ? '1 Mes' : `${m} Meses`}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] uppercase font-bold text-gray-450 tracking-wider">Método de Pago</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="px-4 py-2 rounded-xl border dark:bg-gray-700 dark:border-gray-600 dark:text-white font-bold text-sm"
              >
                <option value="Nequi">Nequi</option>
                <option value="Daviplata">Daviplata</option>
                <option value="Bancolombia">Bancolombia</option>
                <option value="Efectivo">Efectivo</option>
                <option value="Bold Pagos">Bold Pagos</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-bold text-gray-450 tracking-wider">Fecha Vencimiento</span>
                {customExpirationDate && (
                  <button
                    type="button"
                    onClick={() => setCustomExpirationDate('')}
                    className="text-[10px] text-brand-primary hover:underline font-bold"
                    title="Volver al cálculo automático según los meses"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="date"
                value={customExpirationDate || computeDefaultExpirationIso(duration)}
                onChange={(e) => setCustomExpirationDate(e.target.value)}
                className={`px-3 py-2 rounded-xl border font-bold text-sm dark:bg-gray-700 dark:text-white ${
                  customExpirationDate
                    ? 'border-amber-400 dark:border-amber-500 ring-1 ring-amber-400/40'
                    : 'dark:border-gray-600'
                }`}
                title="Ajusta manualmente la fecha si el cliente debe días o tiene corte especial"
              />
              <span className="text-[10px] text-gray-400">
                {customExpirationDate ? '✏️ Fecha ajustada manualmente' : 'Auto · edita si debe días'}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:items-end justify-center gap-1 border-t md:border-t-0 md:border-l dark:border-gray-700 pt-4 md:pt-0 md:pl-6">
            <span className="text-[10px] text-gray-450 font-bold uppercase tracking-wider">
              Monto Cobrado en esta ocasión
            </span>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 font-bold">$</span>
              <input
                type="number"
                value={hasCustomTotal ? customTotal : (total > 0 ? total : '')}
                onChange={(e) => {
                  setHasCustomTotal(true);
                  setCustomTotal(e.target.value === '' ? '' : Number(e.target.value));
                }}
                placeholder={String(total)}
                className="w-36 px-3 py-1.5 rounded-xl border border-brand-primary/50 dark:bg-gray-750 dark:border-brand-primary/60 dark:text-white font-black text-xl text-brand-primary text-right focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
              <span className="text-xs font-bold text-gray-400">COP</span>
            </div>
            {hasCustomTotal && customTotal !== total && (
              <button
                type="button"
                onClick={() => {
                  setHasCustomTotal(false);
                  setCustomTotal(total);
                }}
                className="text-2xs text-brand-primary hover:underline font-bold"
              >
                Restablecer tarifa regular (${total.toLocaleString()})
              </button>
            )}
            <span className="text-[10px] text-gray-400">
              * Entra a la contabilidad de este mes.
            </span>
          </div>
        </div>

        {message && (
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 font-medium flex items-center text-sm">
            <CheckCircle2 className="w-5 h-5 mr-2 flex-shrink-0" /> {message}
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading || (selectedItems.length === 0 && !isRenewal)}
          className="w-full bg-brand-primary hover:bg-brand-dark text-white py-3.5 rounded-2xl font-black text-base shadow-lg shadow-brand-primary/20 hover:scale-[1.005] active:scale-[0.995] transition-all flex items-center justify-center disabled:opacity-50"
        >
          <Send className="w-5 h-5 mr-2" />
          {loading ? 'Procesando registro...' : isRenewal ? 'Registrar Renovación en Excel y Flujo Real' : 'Registrar Venta y Asignar Cupos'}
        </button>
      </form>
    </div>
  );
};