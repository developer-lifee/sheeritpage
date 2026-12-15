// sheeritpage/src/components/PlatformCard.tsx
import { useState, useEffect, useRef } from 'react';
import { useComboCart } from '../hooks/useComboCart';
import { useCurrency } from '../hooks/useCurrency';

const VIDEO_CARD_PREVIEWS = [
  {
    label: 'Anime Videojuego 9:16',
    src: '/videos_demos/anime-videojuego-9x16.mp4',
    poster: '/videos_demos/anime-videojuego-9x16.jpg',
    aspect: '9:16' as const
  },
  {
    label: 'Live-Action 90s (Tu Rostro)',
    src: '/videos_demos/futbol-de-calle-live.mp4',
    poster: '/videos_demos/futbol-de-calle-live.jpg',
    aspect: '16:9' as const
  },
  {
    label: 'Comercial 3D 9:16',
    src: '/videos_demos/comercial-3d-9x16.mp4',
    poster: '/videos_demos/comercial-3d-9x16.jpg',
    aspect: '9:16' as const
  },
  {
    label: 'Cinemática 3D Gaming',
    src: '/videos_demos/cinematica-juego-3d.mp4',
    poster: '/videos_demos/cinematica-juego-3d.jpg',
    aspect: '16:9' as const
  }
];

interface Plan { 
  id: number; 
  name: string; 
  price: number; 
  originalPrice?: number;
  promoEndsAt?: string;
  characteristics: string[]; 
  isPersonalEmail?: boolean; 
  isAvailable?: boolean;
  reason?: string;
  detalles?: string;
}

interface PlatformCardProps {
  id: number;
  name: string;
  image: string;
  price?: number;
  characteristics?: string[];
  plans?: Plan[];
  isPersonalEmail?: boolean;
  isAvailable?: boolean;
  reason?: string;
  incident?: string;
}



export function PlatformCard({ 
  id, 
  name, 
  image, 
  price, 
  characteristics, 
  plans, 
  isAvailable = true, 
  reason, 
  incident 
}: PlatformCardProps) {
  const { addToCombo, setIsComboOpen } = useComboCart();
  const { formatPrice } = useCurrency();
  const [activePlanIndex, setActivePlanIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const safePlans: Plan[] = Array.isArray(plans) ? plans : [];
  const hasPlans = safePlans.length > 0;
  
  // Sort plans by price ascending (cheapest first)
  const sortedPlans = hasPlans ? [...safePlans].sort((a, b) => a.price - b.price) : [];
  
  // Auto-slide effect for multiple plans
  useEffect(() => {
    if (sortedPlans.length <= 1 || isHovered) return;
    const interval = setInterval(() => {
      setActivePlanIndex((prev) => (prev + 1) % sortedPlans.length);
    }, 4500); // Transitions every 4.5 seconds
  

  return () => clearInterval(interval);
  }, [sortedPlans.length, isHovered]);

  const activePlan = hasPlans ? sortedPlans[activePlanIndex] : null;
  const currentPrice = activePlan ? activePlan.price : (price || 0);
  const originalPrice = activePlan ? activePlan.originalPrice : undefined;
  const promoEndsAt = activePlan?.promoEndsAt;
  const [countdownLabel, setCountdownLabel] = useState<string>('');

  useEffect(() => {
    if (!promoEndsAt) {
      setCountdownLabel('');
      return;
    }
    const targetMs = new Date(promoEndsAt).getTime();
    if (!Number.isFinite(targetMs)) {
      setCountdownLabel('');
      return;
    }
    const updateCountdown = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setCountdownLabel('');
        return;
      }
      const totalSec = Math.floor(diff / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      const pad = (n: number) => String(n).padStart(2, '0');
      setCountdownLabel(`${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [promoEndsAt]);
  const currentCharacteristics = activePlan ? activePlan.characteristics : (characteristics || []);
  const currentPlanName = activePlan ? activePlan.name : '';
  const currentId = activePlan ? activePlan.id : (id * 1000);

  // Stock availability check
  const isPlatformAvailable = isAvailable !== false;
  const isPlanAvailable = activePlan ? (activePlan.isAvailable !== false && isPlatformAvailable) : isPlatformAvailable;
  const outOfStockReason = activePlan?.reason || reason || 'Sin stock de momento';

  function calculatePSEFee(price: number) {
    return price * 0.03 + 2000;
  }

  const pseFee = currentPrice ? calculatePSEFee(currentPrice) : 0;
  const totalWithPSE = currentPrice + pseFee;

  const checkIsPersonalEmail = () => {
    const combinedPlanText = [
      name,
      currentPlanName,
      ...currentCharacteristics,
      activePlan?.detalles || ''
    ].join(' ').toLowerCase();

    // 1. Negative override: If plan text mentions shared account / sheerit account / account provided by us
    const isExplicitlyShared = [
      'compartida', 
      'nuestro correo', 
      'proporcionada por nosotros', 
      'proporcionado por nosotros', 
      'login compartido',
      'correo de sheerit',
      'pantalla'
    ].some(kw => combinedPlanText.includes(kw));

    if (isExplicitlyShared && !combinedPlanText.includes('tu correo') && !combinedPlanText.includes('correo propio') && !combinedPlanText.includes('tu propia cuenta') && !combinedPlanText.includes('extra') && !combinedPlanText.includes('one')) {
      return false;
    }

    // 2. Positive check: Check plan text and platform name for personal email indicators
    const isPersonal = [
      'tu correo', 
      'correo propio', 
      'tu cuenta', 
      'tu propio correo', 
      'mismo apple id', 
      'apple id',
      'apple one',
      'extra',
      'invitacion', 
      'invitación', 
      'familiar', 
      'family', 
      'owner',
      'personal'
    ].some(kw => combinedPlanText.includes(kw) || (name.toLowerCase().includes('youtube') && !isExplicitlyShared));

    return isPersonal;
  };

  const isPersonalEmail = activePlan && activePlan.isPersonalEmail !== undefined
    ? activePlan.isPersonalEmail
    : checkIsPersonalEmail();

  const isVideoProduct = (name || '').toLowerCase().includes('reel') || (name || '').toLowerCase().includes('videos ia');

  const getFallbackImage = (platformName: string, originalImage: string) => {
    const n = (platformName || '').toLowerCase();
    if (n.includes('reel') || n.includes('videos ia')) return '/plataform/reels_ia.svg';
    if (n.includes('whatsapp') || n.includes('bot')) return '/plataform/whatsapp.svg';
    if (n.includes('claude')) return '/plataform/claude.svg';
    if (n.includes('netflix')) return '/plataform/netflix.webp';
    if (n.includes('disney')) return '/plataform/disney.webp';
    if (n.includes('prime') || n.includes('amazon')) return '/plataform/prime_video.png';
    if (n.includes('spotify')) return '/plataform/spotify.png';
    if (n.includes('youtube')) return '/plataform/youtube.webp';
    if (n.includes('crunchyroll') || n.includes('crunchy')) return '/plataform/crunchyroll.svg';
    if (n.includes('paramount')) return '/plataform/paramount.webp';
    if (n.includes('chatgpt') || n.includes('gpt')) return '/plataform/chatgpt-icon-logo.webp';
    if (n.includes('hbo') || n.includes('max platino') || n.includes('hbomax') || (n.includes('max') && !n.includes('claude'))) return '/plataform/hbo.webp';
    return originalImage || '/faviconsheerit.png';
  };

  const [imgSrc, setImgSrc] = useState(() => getFallbackImage(name, image));
  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    setImgSrc(getFallbackImage(name, image));
  }, [name, image]);

  useEffect(() => {
    if (!isVideoProduct) return;
    const interval = setInterval(() => {
      setActiveVideoIdx((prev) => (prev + 1) % VIDEO_CARD_PREVIEWS.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isVideoProduct]);

  useEffect(() => {
    if (!isVideoProduct) return;
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      vid.muted = true;
      if (idx === activeVideoIdx) {
        try {
          vid.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads
        }
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
    });
  }, [isVideoProduct, activeVideoIdx]);

  return (
    <div 
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden rounded-2xl shadow-lg w-full max-w-sm bg-white dark:bg-gray-800 flex flex-col justify-between transition-all duration-300 hover:shadow-xl border ${
        !isPlanAvailable ? 'border-red-300 dark:border-red-900/50 opacity-95' : 'border-gray-100 dark:border-gray-700'
      } min-h-[580px] h-full`}
    >
      {/* Top Badges Bar: Stock Status & Delivery Type (shared flex container to prevent overlap) */}
      <div className="absolute top-2.5 inset-x-2.5 z-20 flex items-start justify-between gap-1.5 pointer-events-none">
        {!isPlanAvailable ? (
          <span className="bg-red-600/95 backdrop-blur-md text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-md border border-red-400/50 flex items-center gap-1 tracking-tight animate-pulse shrink-0">
            🚫 Sin Stock
          </span>
        ) : <div />}

        {isVideoProduct ? (
          <span className="bg-rose-600/95 backdrop-blur-md text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-md border border-rose-400/40 flex items-center gap-1 tracking-tight shrink-0">
            🎬 Pago Único
          </span>
        ) : isPersonalEmail ? (
          <span className="bg-emerald-600/95 backdrop-blur-md text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-md border border-emerald-400/40 flex items-center gap-1 tracking-tight shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-pulse"></span>
            ✉️ Correo Personal
          </span>
        ) : (
          <span className="bg-indigo-600/95 backdrop-blur-md text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-md border border-indigo-400/40 flex items-center gap-1 tracking-tight shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-200"></span>
            🔑 Perfil Sheerit
          </span>
        )}
      </div>

      {isVideoProduct ? (
        <div
          onClick={() => window.dispatchEvent(new CustomEvent('open-videos-page'))}
          title="Ver todos los estilos de videos con audio en /videos"
          className="relative h-48 bg-slate-950 flex-shrink-0 overflow-hidden cursor-pointer group"
        >
          {VIDEO_CARD_PREVIEWS.map((preview, idx) => (
            <video
              key={preview.src}
              ref={(el) => {
                videoRefs.current[idx] = el;
              }}
              src={preview.src}
              poster={preview.poster}
              muted
              autoPlay={idx === activeVideoIdx}
              loop
              playsInline
              preload="auto"
              className={`absolute inset-0 w-full h-full transition-opacity duration-500 ${
                preview.aspect === '9:16'
                  ? 'object-contain bg-gradient-to-b from-slate-950 via-purple-950/40 to-slate-950'
                  : 'object-cover'
              } ${idx === activeVideoIdx ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'}`}
            />
          ))}

          <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent px-3 pt-6 pb-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-white/95 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              {VIDEO_CARD_PREVIEWS[activeVideoIdx].label} · Sin audio
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {VIDEO_CARD_PREVIEWS.map((preview, idx) => (
                <button
                  key={preview.src}
                  type="button"
                  aria-label={`Ver adelanto ${preview.label}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveVideoIdx(idx);
                  }}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeVideoIdx ? 'w-4 bg-rose-500' : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Header Banner Background */}
          <div className="relative h-32 bg-slate-900 flex-shrink-0 overflow-hidden">
            <div 
              className="absolute inset-0 bg-cover bg-center opacity-30 blur-sm scale-110" 
              style={{ backgroundImage: imgSrc ? `url(${imgSrc})` : 'none' }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/40 to-transparent" />
          </div>

          <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-10">
            <img 
              src={imgSrc} 
              alt={name} 
              onError={() => setImgSrc(getFallbackImage(name, ''))}
              className="w-16 h-16 object-contain p-2 rounded-full border-4 border-white dark:border-gray-800 shadow-md bg-white" 
            />
          </div>
        </>
      )}

      <div className={`p-4 ${isVideoProduct ? 'pt-4' : 'pt-10'} flex flex-col flex-grow justify-between`}>
        <div>
          <h3 className="text-xl font-bold mb-1 text-center dark:text-white line-clamp-1">{name}</h3>

          {/* Active Incident Warning chip */}
          {incident && (
            <div className="mb-2 mx-auto max-w-[280px] p-1.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-lg flex items-center justify-center gap-1 text-amber-800 dark:text-amber-200 text-[10.5px] font-bold text-center leading-tight">
              <span>⚠️</span>
              <span className="line-clamp-2">{incident}</span>
            </div>
          )}

          {/* Out of stock reason chip */}
          {!isPlanAvailable && (
            <div className="mb-2 mx-auto max-w-[280px] p-1.5 bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 rounded-lg flex items-center justify-center gap-1 text-red-700 dark:text-red-300 text-[11px] font-extrabold text-center leading-tight">
              <span>🚫 {outOfStockReason}</span>
            </div>
          )}

          {/* Informative Sub-tag */}
          <div className="flex justify-center mb-2">
            {isVideoProduct ? (
              <span className="inline-flex items-center gap-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border border-rose-200 dark:border-rose-800">
                🎬 Entrega digital por WhatsApp
              </span>
            ) : isPersonalEmail ? (
              <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                ✉️ Se activa en tu correo personal
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                🔑 Se entrega correo y clave asignados
              </span>
            )}
          </div>

          {/* Plan navigation slot (carrusel original) */}
          <div className="h-8 mb-2 flex items-center justify-center">
            {sortedPlans.length > 1 && (
              <div className="w-full flex items-center justify-between bg-gray-50 dark:bg-gray-700/50 py-1 px-2 rounded-lg">
                <button 
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePlanIndex((prev) => (prev - 1 + sortedPlans.length) % sortedPlans.length);
                  }}
                  className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300 transition-colors cursor-pointer"
                  aria-label="Plan anterior"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div className="flex items-center justify-center gap-1 max-w-[210px] min-w-0">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded text-center truncate ${
                    activePlan?.isAvailable === false ? 'text-red-500 line-through' : 'text-brand-primary dark:text-brand-light'
                  }`}>
                    {currentPlanName}
                  </span>
                  {activePlan?.isAvailable === false && (
                    <span className="text-[9px] bg-red-100 text-red-700 px-1 py-0.2 rounded font-bold shrink-0">Agotado</span>
                  )}
                </div>
                <button 
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePlanIndex((prev) => (prev + 1) % sortedPlans.length);
                  }}
                  className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 dark:text-gray-300 transition-colors cursor-pointer"
                  aria-label="Siguiente plan"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Price display with discount support */}
          <div className="text-center mb-2">
            {originalPrice && originalPrice > currentPrice ? (
              <div className="flex flex-col items-center justify-center">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-sm font-bold text-gray-400 dark:text-gray-500 line-through">
                    {formatPrice(originalPrice)}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 px-1.5 py-0.2 rounded font-mono animate-pulse">
                    🔥 Promo
                  </span>
                </div>
                <p className="text-2xl font-black text-rose-600 dark:text-rose-400 transition-all duration-300">
                  {formatPrice(currentPrice)}{isVideoProduct ? '/único' : '/mes'}
                </p>
                {countdownLabel && (
                  <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-700/60 text-[10px] font-bold text-amber-800 dark:text-amber-300 font-mono">
                    <span>⏳ Oferta termina en {countdownLabel}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className={`text-2xl font-bold transition-all duration-300 ${
                !isPlanAvailable ? 'text-gray-400 dark:text-gray-500 line-through' : 'text-brand-primary dark:text-brand-light'
              }`}>
                {formatPrice(currentPrice)}{isVideoProduct ? '/único' : '/mes'}
              </p>
            )}
          </div>

          {/* Characteristics list container with fixed height */}
          <div key={activePlanIndex} className="h-[135px] overflow-y-auto space-y-1 text-gray-600 dark:text-gray-300 pr-1 scrollbar-thin">
            <ul className="space-y-1">
              {currentCharacteristics.map((feature, index) => (
                <li key={index} className="flex items-start text-xs">
                  <svg className={`w-3.5 h-3.5 mr-1.5 flex-shrink-0 mt-0.5 ${!isPlanAvailable ? 'text-gray-400' : 'text-green-500'}`} fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414L8.414 15 4 10.586l1.414-1.414L8.414 12l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span className={`leading-tight ${!isPlanAvailable ? 'text-gray-400 dark:text-gray-500' : ''}`}>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Section: PSE Fee + Dots + Button */}
        <div>
          <div className="text-[11px] text-gray-500 dark:text-gray-400 mb-2 text-center">
            <p>Pago electrónico aprox: <strong>{formatPrice(totalWithPSE)}</strong></p>
            <p className="opacity-70 text-[9.5px]">Incluye comisión estimada</p>
          </div>

          {/* Carousel indicators dots slot */}
          <div className="h-3 flex justify-center items-center gap-1.5 mb-3">
            {sortedPlans.length > 1 && sortedPlans.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePlanIndex(idx);
                }}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === activePlanIndex 
                    ? 'bg-brand-primary w-4' 
                    : 'bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 w-2'
                }`}
                aria-label={`Ir al plan ${idx + 1}`}
              />
            ))}
          </div>

          {isPlanAvailable ? (
            <div className="flex flex-col gap-2 w-full">
              {isVideoProduct && (
                <button
                  type="button"
                  data-track-name="Home Card: Ver Ejemplos Reels"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.dispatchEvent(new CustomEvent('open-videos-page'));
                  }}
                  className="w-full py-2.5 bg-gradient-to-r from-rose-500 to-fuchsia-600 hover:from-rose-600 hover:to-fuchsia-700 text-white font-extrabold rounded-xl transition-all text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transform hover:-translate-y-0.5 active:scale-95 border border-rose-400/40 cursor-pointer"
                >
                  <span>🎬 Ver Todos los Videos con Audio</span>
                </button>
              )}
              {(name.toLowerCase().includes('bot') || name.toLowerCase().includes('whatsapp')) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.dispatchEvent(new CustomEvent('open-bot-demo'));
                  }}
                  className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl transition-all text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transform hover:-translate-y-0.5 active:scale-95 border border-emerald-400/40 cursor-pointer"
                >
                  <span>✨ Probar Demo (20 Msgs Gratis)</span>
                </button>
              )}
              <button
                onClick={() => {
                  addToCombo(currentId);
                  setIsComboOpen(true);
                }}
                className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl transition-colors text-sm flex items-center justify-center gap-1.5 shadow-sm"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                </svg>
                Agregar al Combo
              </button>
            </div>
          ) : (
            <button
              disabled
              title={outOfStockReason}
              className="w-full py-2.5 bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 font-bold rounded-xl text-sm flex items-center justify-center gap-1.5 cursor-not-allowed shadow-none border border-gray-300 dark:border-gray-600"
            >
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              🚫 Sin Stock de Momento
            </button>
          )}
        </div>
      </div>
    </div>
  );
}