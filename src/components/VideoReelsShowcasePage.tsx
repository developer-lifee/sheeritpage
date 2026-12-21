import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Film,
  Flame,
  Heart,
  MessageCircle,
  Music,
  Play,
  ShoppingCart,
  Sparkles,
  Wand2
} from 'lucide-react';
import { useComboCart } from '../hooks/useComboCart';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';

export type VideoPlacement = 'home_strip' | 'videos_page';
export type VideoEventType = 'impression' | 'play' | 'watch_5s' | 'cta_whatsapp' | 'cta_cart';
type VideoCategoryFilter = 'all' | 'pareja_10k' | 'cancion_35k' | 'artista_95k';

interface VideoExampleItem {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  videoSrc: string;
  posterSrc: string;
  aspect: '9:16' | '16:9';
  planId: number;
  planName: string;
  price: number;
  priceLabel: string;
  category: Exclude<VideoCategoryFilter, 'all'>;
  angle: string;
  whatsappPrompt: string;
  youtubeUrl?: string;
}

export const VIDEO_EXAMPLES: VideoExampleItem[] = [
  {
    id: 'anime_videojuego_9x16',
    title: 'Serie Anime / Videojuego Interactivo 9:16',
    shortTitle: 'Anime Videojuego 9:16',
    subtitle: 'Episodios interactivos estilo anime-videojuego con decisiones A/B para redes',
    badge: 'Vertical 9:16 • Anime & Gaming',
    videoSrc: '/videos_demos/anime-videojuego-9x16.mp4',
    posterSrc: '/videos_demos/anime-videojuego-9x16.jpg',
    aspect: '9:16',
    planId: 2501,
    planName: 'Reel Viral / Anime / Regalo (Pago Único)',
    price: 10000,
    priceLabel: '$10.000 COP',
    category: 'pareja_10k',
    angle: 'Episodios interactivos estilo anime-videojuego con decisiones A/B ideales para TikTok, Shorts y canales virales.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir una *Serie Anime / Videojuego 9:16* ($10.000 COP pago único) como el ejemplo de TikTok/Shorts.'
  },
  {
    id: 'reel_pareja_9x16',
    title: 'Reel de Pareja 9:16 (Romántico / Aniversario)',
    shortTitle: 'Reel de Pareja 9:16',
    subtitle: 'Ideal para estados de WhatsApp, Instagram Reels y aniversarios',
    badge: 'Vertical 9:16 • Regalo Pareja',
    videoSrc: '/videos_demos/reel-pareja-9x16.mp4',
    posterSrc: '/videos_demos/reel-pareja-9x16.jpg',
    aspect: '9:16',
    planId: 2501,
    planName: 'Reel Viral / Anime / Regalo (Pago Único)',
    price: 10000,
    priceLabel: '$10.000 COP',
    category: 'pareja_10k',
    angle: 'Tu historia o fotos convertidas en reel vertical con música y frases románticas.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir un *Reel de Pareja 9:16* ($10.000 COP pago único) como el ejemplo de pareja.'
  },
  {
    id: 'comercial_3d_9x16',
    title: 'Comercial / Story 3D para Marcas y Apps 9:16',
    shortTitle: 'Comercial 3D 9:16',
    subtitle: 'Presenta tu marca, app o producto con animación 3D de alto impacto',
    badge: 'Marcas & Apps • 3D Vertical',
    videoSrc: '/videos_demos/comercial-3d-9x16.mp4',
    posterSrc: '/videos_demos/comercial-3d-9x16.jpg',
    aspect: '9:16',
    planId: 2502,
    planName: 'Comercial 3D / Historia / Canción (Pago Único)',
    price: 35000,
    priceLabel: '$35.000 COP',
    category: 'cancion_35k',
    angle: 'Anuncio o historia animada en 3D para presentar tu app, negocio o producto con impacto visual en redes.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir un *Comercial / Story 3D 9:16* ($35.000 COP pago único) para mi marca o app.'
  },
  {
    id: 'cinematica_juego_3d',
    title: 'Cinemática 3D para Videojuegos e Intros',
    shortTitle: 'Cinemática 3D Gaming',
    subtitle: 'Escenas 3D con iluminación neón para tráilers e intros de canal',
    badge: 'Videojuegos • Cinemática 3D',
    videoSrc: '/videos_demos/cinematica-juego-3d.mp4',
    posterSrc: '/videos_demos/cinematica-juego-3d.jpg',
    aspect: '16:9',
    planId: 2502,
    planName: 'Comercial 3D / Historia / Canción (Pago Único)',
    price: 35000,
    priceLabel: '$35.000 COP',
    category: 'cancion_35k',
    angle: 'Escena cinematográfica 3D original para tráilers de videojuegos indie, intros de canal o lanzamientos digitales.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir una *Cinemática 3D Gaming* ($35.000 COP pago único) como el ejemplo 3D.'
  },
  {
    id: 'madrugada_romantica',
    title: 'Te Voy a Querer Igual (Romántico / Madrugada)',
    shortTitle: 'Romántico Madrugada',
    subtitle: 'Canción original íntima con historia visual cinematográfica',
    badge: 'Canción + Video • Romántico',
    videoSrc: '/videos_demos/madrugada-romantica.mp4',
    posterSrc: '/videos_demos/madrugada-romantica.jpg',
    aspect: '16:9',
    planId: 2502,
    planName: 'Comercial 3D / Historia / Canción (Pago Único)',
    price: 35000,
    priceLabel: '$35.000 COP',
    category: 'cancion_35k',
    angle: 'Canción original escrita con tu historia de pareja y video emotivo para fechas especiales.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir el paquete *Canción + Video* ($35.000 COP) estilo Te Voy a Querer Igual.'
  },
  {
    id: 'futbol_de_calle_live',
    title: 'Fútbol de Calle (Videoclip Live-Action 90s)',
    shortTitle: 'Live-Action 90s (Tu Rostro)',
    subtitle: 'Videoclip o cortometraje live-action con consistencia facial real en cada plano',
    badge: 'Producción Full • Consistencia Real',
    videoSrc: '/videos_demos/futbol-de-calle-live.mp4',
    posterSrc: '/videos_demos/futbol-de-calle-live.jpg',
    aspect: '16:9',
    planId: 2503,
    planName: 'Videoclip Live-Action / Producción Full (Pago Único)',
    price: 95000,
    priceLabel: '$95.000 COP',
    category: 'artista_95k',
    angle: 'Videoclip o cortometraje live-action 1080p manteniendo tu rostro real en cada escena, listo para YouTube y TikTok.',
    whatsappPrompt: 'Hola Sheerit! Quiero el paquete *Videoclip Live-Action / Producción Full* ($95.000 COP) con consistencia de rostro como Fútbol de Calle.',
    youtubeUrl: 'https://youtu.be/w0zU0-MXQA0'
  },
  {
    id: 'pelaita_arrepentida',
    title: 'Pelaita Arrepentida (Videoclip Urbano HD)',
    shortTitle: 'Videoclip Urbano HD',
    subtitle: 'Producción visual urbana sincronizada al beat con estética de videoclip',
    badge: 'Artistas • Urbano 1080p',
    videoSrc: '/videos_demos/pelaita-arrepentida.mp4',
    posterSrc: '/videos_demos/pelaita-arrepentida.jpg',
    aspect: '16:9',
    planId: 2503,
    planName: 'Videoclip Live-Action / Producción Full (Pago Único)',
    price: 95000,
    priceLabel: '$95.000 COP',
    category: 'artista_95k',
    angle: 'Videoclip completo con narrativa urbana y cortes rítmicos pensado para lanzamientos en YouTube.',
    whatsappPrompt: 'Hola Sheerit! Soy artista y quiero el paquete *Videoclip de $95.000 COP* estilo Pelaita Arrepentida.'
  },
  {
    id: 'surreal_animado',
    title: 'Estilo Surreal Animado (Arte Visual)',
    shortTitle: 'Surreal Animado',
    subtitle: 'Animación artística de autor con transiciones surrealistas al beat',
    badge: 'Animación • Arte Surreal',
    videoSrc: '/videos_demos/surreal-animado.mp4',
    posterSrc: '/videos_demos/surreal-animado.jpg',
    aspect: '16:9',
    planId: 2503,
    planName: 'Videoclip Live-Action / Producción Full (Pago Único)',
    price: 95000,
    priceLabel: '$95.000 COP',
    category: 'artista_95k',
    angle: 'Visual ilustrado único ideal para diferenciarse con arte animado original en lanzamientos o regalos.',
    whatsappPrompt: 'Hola Sheerit! Quiero pedir un video con el *Estilo Surreal Animado* como el ejemplo de estudio.'
  }
];

interface VideoPackage {
  planId: number;
  name: string;
  tag: string;
  priceLabel: string;
  description: string;
  features: string[];
  highlighted?: boolean;
  exampleId: string;
  whatsappText: string;
}

const VIDEO_PACKAGES: VideoPackage[] = [
  {
    planId: 2501,
    name: 'Reel Viral / Anime / Regalo',
    tag: 'Más vendido • Pago Único',
    priceLabel: '$10.000 COP',
    description: 'Ideal para episodios estilo anime-videojuego, contenido para TikTok/Reels o un regalo romántico con tus fotos.',
    features: [
      'Clip vertical 9:16 u horizontal HD listo para TikTok, Reels y Shorts',
      'Estilo anime/videojuego con decisiones A/B o dedicatoria personalizada',
      'Subtítulos dinámicos, efectos de sonido y música sincronizada',
      'Pago único por Nequi / Bre-V / PSE • Sin suscripciones'
    ],
    highlighted: true,
    exampleId: 'anime_videojuego_9x16',
    whatsappText: 'Hola Sheerit! Quiero un *Reel Viral / Anime / Regalo por $10.000 COP* (pago único).'
  },
  {
    planId: 2502,
    name: 'Comercial 3D / Historia / Canción',
    tag: 'Marcas & Regalos',
    priceLabel: '$35.000 COP',
    description: 'Comerciales 3D para marcas o apps, cinemáticas para videojuegos indie o una canción + video con tu historia.',
    features: [
      'Comercial 3D animado para tu negocio/app o canción 100% original',
      'Escenas estilo Cinemática 3D Gaming, Diorama 2D o Anime al ritmo',
      'Entrega en MP4 HD + versión lista para redes o audio aparte',
      'Pago único • Ideal para lanzamientos, marcas o fechas especiales'
    ],
    highlighted: false,
    exampleId: 'comercial_3d_9x16',
    whatsappText: 'Hola Sheerit! Quiero el paquete *Comercial 3D / Historia / Canción de $35.000 COP*.'
  },
  {
    planId: 2503,
    name: 'Videoclip Live-Action / Producción Full',
    tag: 'Consistencia Real • 1080p',
    priceLabel: '$95.000 COP',
    description: 'Producción completa con consistencia real de tu rostro o personaje en estilo live-action 90s, cine o animación.',
    features: [
      'Consistencia real de tu rostro o personaje escena por escena',
      'Estética Live-Action 90s, cine urbano o animación surreal sincronizada',
      'Master 1080p horizontal (YouTube) + 1 clip vertical 9:16 para TikTok',
      'Pago único • Envías tu canción, guion o fotos y recibes el máster'
    ],
    exampleId: 'futbol_de_calle_live',
    whatsappText: 'Hola Sheerit! Quiero el paquete *Videoclip Live-Action / Producción Full de $95.000 COP*.'
  }
];

const JINGLE_PACKAGES = [
  {
    id: 'jingle_express',
    name: 'Jingle Express (10–15 s)',
    tag: 'Negocios Locales • Pago Único',
    priceLabel: '$45.000 COP',
    description: 'Ideal para cafeterías, barberías, tiendas, restaurantes y estados de WhatsApp o TikTok.',
    features: [
      '1 jingle original (10–15 s) con el nombre real de tu negocio',
      'Entrega en alta calidad (WAV y MP3) lista para subir',
      '1 ajuste menor de nombre, frase o cierre',
      'Permiso de uso comercial en redes sociales de tu marca'
    ],
    highlighted: false,
    whatsappText: 'Hola Sheerit! Quiero pedir un *Jingle Express (10–15 s) por $45.000 COP* para mi negocio.'
  },
  {
    id: 'jingle_comercial_pro',
    name: 'Pack Comercial Pro (20–30 s)',
    tag: 'Más vendido • Pauta & Ads',
    priceLabel: '$95.000 COP',
    description: 'Pensado para pauta en TikTok Ads, Meta Ads, YouTube y cuñas digitales que sí se quedan en la cabeza.',
    features: [
      '2 variaciones de estilo para probar qué gancho convierte mejor',
      'Master final (WAV 48 kHz + MP3) + versión instrumental de fondo',
      '1 ronda de ajustes sobre la versión elegida',
      'Licencia comercial para redes sociales y pauta digital'
    ],
    highlighted: true,
    whatsappText: 'Hola Sheerit! Quiero el *Pack Comercial Pro de Jingle (20–30 s) por $95.000 COP*.'
  },
  {
    id: 'jingle_identidad_video',
    name: 'Identidad Sonora + Video Anuncio',
    tag: 'Audio + Visual 9:16',
    priceLabel: '$180.000 COP',
    description: 'Todo listo para publicar: tu jingle pegajoso, intro de marca y un video vertical para Reels y TikTok.',
    features: [
      'Jingle comercial (20–30 s) + audio-logo corto (5 s)',
      '1 video anuncio vertical 9:16 sincronizado al ritmo con subtítulos',
      'Entrega en WAV, MP3 y MP4 HD listo para pauta',
      'Licencia comercial digital y reproducción en punto físico'
    ],
    highlighted: false,
    whatsappText: 'Hola Sheerit! Me interesa *Identidad Sonora + Video Anuncio ($180.000 COP)* para mi marca.'
  },
  {
    id: 'jingle_exclusivo',
    name: 'Licencia Ampliada / Exclusiva',
    tag: 'Marcas & Agencias',
    priceLabel: 'Desde $350.000 COP',
    description: 'Para campañas de mayor alcance, radio local, TV, apps o marcas que necesitan múltiples cortes y exclusividad.',
    features: [
      'Paquete de cortes: 5 s (logo), 15 s (Reels) y 30 s (cuña completa)',
      'Versiones con voz y solo instrumental en calidad master',
      '2 rondas de ajustes + entrega prioritaria',
      'Acuerdo escrito de licencia ampliada o exclusividad'
    ],
    highlighted: false,
    whatsappText: 'Hola Sheerit! Quiero cotizar una *Licencia Ampliada / Exclusiva de Jingle (desde $350.000 COP)*.'
  }
];

function getApiUrl(): string {
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3000';
  }
  return typeof window !== 'undefined' ? window.location.origin : 'https://sheerit.co';
}

function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  const ua = navigator.userAgent.toLowerCase();
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|iemobile|kindle|silk-accelerated|(hpw|web)os|opera m(obi|ini)/.test(ua) || width < 768) {
    return 'mobile';
  }
  return 'desktop';
}

function getOrCreateAbSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session';
  const key = 'sheerit_video_ab_sid';
  try {
    let existing = window.sessionStorage.getItem(key);
    if (!existing) {
      existing = `vab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `vab_${Date.now().toString(36)}`;
  }
}

function hashStringDeterministic(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = hashStringDeterministic(seedStr) || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

interface RankingResponseItem {
  exampleId: string;
  impressions: number;
  plays: number;
  conversions: number;
  conversionRate: number;
  score: number;
}

function useAbOrderedVideoExamples() {
  const sessionId = useMemo(() => getOrCreateAbSessionId(), []);
  const [rankingItems, setRankingItems] = useState<RankingResponseItem[]>([]);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [totalImpressions, setTotalImpressions] = useState<number>(0);
  const [isExploreMode, setIsExploreMode] = useState<boolean>(true);
  const trackedSetRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    fetch(`${getApiUrl()}/api/public/video-examples-ranking`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.success) return;
        const totalImp = Number(data.totalImpressions || 0);
        setTotalImpressions(totalImp);
        setRankingItems(Array.isArray(data.items) ? data.items : []);
        setWinnerId(data.winnerId || null);

        // Política 70% explotación / 30% exploración (cuando haya >= 20 impresiones totales)
        const bucket = hashStringDeterministic(sessionId) % 100;
        const shouldExplore = totalImp < 20 || bucket < 30 || !data.winnerId;
        setIsExploreMode(shouldExplore);
      })
      .catch(() => {
        if (!cancelled) setIsExploreMode(true);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const orderedExamples = useMemo(() => {
    if (isExploreMode || rankingItems.length === 0) {
      return deterministicShuffle(VIDEO_EXAMPLES, sessionId);
    }
    const scoreMap = new Map(rankingItems.map((item) => [item.exampleId, item.score]));
    return [...VIDEO_EXAMPLES].sort((a, b) => {
      const sa = scoreMap.get(a.id) ?? 0;
      const sb = scoreMap.get(b.id) ?? 0;
      return sb - sa;
    });
  }, [isExploreMode, rankingItems, sessionId]);

  const trackVideoEvent = (
    exampleId: string,
    exampleTitle: string,
    eventType: VideoEventType,
    placement: VideoPlacement,
    positionIndex: number
  ) => {
    const dedupeKey = `${placement}:${exampleId}:${eventType}`;
    if (eventType === 'impression' || eventType === 'play' || eventType === 'watch_5s') {
      if (trackedSetRef.current.has(dedupeKey)) return;
      trackedSetRef.current.add(dedupeKey);
    }

    fetch(`${getApiUrl()}/api/public/video-example-event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        exampleId,
        exampleTitle,
        eventType,
        placement,
        positionIndex,
        sessionId,
        deviceType: getDeviceType()
      })
    }).catch(() => {});
  };

  return {
    orderedExamples,
    winnerId,
    totalImpressions,
    isExploreMode,
    trackVideoEvent
  };
}

interface ExampleCardProps {
  example: VideoExampleItem;
  index: number;
  placement: VideoPlacement;
  isWinner: boolean;
  onTrack: (
    exampleId: string,
    exampleTitle: string,
    eventType: VideoEventType,
    placement: VideoPlacement,
    positionIndex: number
  ) => void;
  onSelectForBuilder?: (example: VideoExampleItem) => void;
  compact?: boolean;
}

function VideoExampleCard({
  example,
  index,
  placement,
  isWinner,
  onTrack,
  onSelectForBuilder,
  compact = false
}: ExampleCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const { addToCombo, setIsComboOpen } = useComboCart();
  const { getWaLink } = useWhatsAppContact();

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      onTrack(example.id, example.shortTitle, 'impression', placement, index);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            onTrack(example.id, example.shortTitle, 'impression', placement, index);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [example.id, example.shortTitle, placement, index]);

  const handlePlayToggle = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const handleWhatsAppOrder = () => {
    onTrack(example.id, example.shortTitle, 'cta_whatsapp', placement, index);
    if (onSelectForBuilder) onSelectForBuilder(example);
    window.open(getWaLink(example.whatsappPrompt), '_blank');
  };

  const handleAddToCart = () => {
    onTrack(example.id, example.shortTitle, 'cta_cart', placement, index);
    addToCombo(example.planId);
    setIsComboOpen(true);
  };

  return (
    <div
      ref={cardRef}
      className={`group rounded-2xl overflow-hidden bg-white dark:bg-gray-800 border transition-all duration-300 flex flex-col justify-between shadow-md hover:shadow-xl ${
        isWinner
          ? 'border-rose-400 dark:border-rose-500 ring-2 ring-rose-500/20'
          : 'border-gray-200 dark:border-gray-700'
      }`}
    >
      <div>
        <div className={`relative bg-slate-950 overflow-hidden ${compact ? 'h-56' : 'h-64'}`}>
          <video
            ref={videoRef}
            src={example.videoSrc}
            poster={example.posterSrc}
            preload="metadata"
            playsInline
            controls={isPlaying}
            onPlay={() => {
              setIsPlaying(true);
              onTrack(example.id, example.shortTitle, 'play', placement, index);
            }}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              if (e.currentTarget.currentTime >= 5) {
                onTrack(example.id, example.shortTitle, 'watch_5s', placement, index);
              }
            }}
            className={`w-full h-full ${
              example.aspect === '9:16' ? 'object-contain bg-gradient-to-b from-rose-950/80 via-slate-950 to-indigo-950/80' : 'object-cover'
            }`}
          />

          <div className="absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2 pointer-events-none">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-slate-950/80 text-white backdrop-blur-md border border-white/15">
              {example.badge}
            </span>
            {isWinner && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md flex items-center gap-1">
                <Flame className="w-3 h-3" /> Favorito
              </span>
            )}
          </div>

          {!isPlaying && (
            <button
              type="button"
              onClick={handlePlayToggle}
              data-track-name={`Video Demo Play: ${example.id}`}
              aria-label={`Reproducir ejemplo ${example.shortTitle}`}
              className="absolute inset-0 flex items-center justify-center bg-black/25 group-hover:bg-black/35 transition-colors cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-gradient-to-r from-rose-500 to-fuchsia-600 text-white flex items-center justify-center shadow-2xl transform group-hover:scale-110 transition-transform border-2 border-white/80">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </span>
            </button>
          )}
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h4 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
              {example.shortTitle}
            </h4>
            <span className="shrink-0 text-xs font-black px-2 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
              {example.priceLabel}
            </span>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
            {example.angle}
          </p>
          {example.youtubeUrl && (
            <a
              href={example.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
            >
              <ExternalLink className="w-3 h-3" />
              Ver video completo en YouTube
            </a>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 pt-1 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleWhatsAppOrder}
          data-track-name={`Video Demo WhatsApp: ${example.id}`}
          className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 hover:from-rose-600 hover:to-fuchsia-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
        >
          <MessageCircle className="w-4 h-4" />
          Pedir este estilo por WhatsApp
        </button>
        <button
          type="button"
          onClick={handleAddToCart}
          data-track-name={`Video Demo Cart: ${example.id}`}
          className="w-full py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Agregar {example.priceLabel} (Pago Único)
        </button>
      </div>
    </div>
  );
}

export function VideoExamplesHomeStrip({ onOpenFullPage }: { onOpenFullPage: () => void }) {
  const { orderedExamples, winnerId, trackVideoEvent } = useAbOrderedVideoExamples();

  return (
    <section
      id="reels-pareja-section"
      className="mt-16 rounded-3xl bg-gradient-to-br from-rose-50 via-white to-fuchsia-50 dark:from-gray-800/90 dark:via-gray-900 dark:to-purple-950/30 border border-rose-200/80 dark:border-rose-900/40 p-6 sm:p-8 shadow-xl"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-extrabold">
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>NUEVO • PAGO ÚNICO SIN SUSCRIPCIÓN</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
            🎬 Videos IA: Anime, Comerciales 3D, Reels y Videoclips desde $10.000 COP
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Desde episodios estilo anime-videojuego y comerciales 3D hasta regalos de pareja y videoclips con tu rostro real. Mándanos tu idea, fotos o canción por WhatsApp y recíbelo listo.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullPage}
          data-track-name="Home Strip: Ver Todos los Paquetes Videos"
          className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:opacity-90 font-extrabold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
        >
          <Film className="w-4 h-4" />
          Ver todos los paquetes en /videos
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {orderedExamples.map((example, idx) => (
          <VideoExampleCard
            key={example.id}
            example={example}
            index={idx}
            placement="home_strip"
            isWinner={winnerId === example.id}
            onTrack={trackVideoEvent}
            compact
          />
        ))}
      </div>
    </section>
  );
}

export function VideoReelsShowcasePage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const { orderedExamples, winnerId, trackVideoEvent } = useAbOrderedVideoExamples();
  const { addToCombo, setIsComboOpen } = useComboCart();
  const { getWaLink } = useWhatsAppContact();

  const [categoryFilter, setCategoryFilter] = useState<VideoCategoryFilter>('all');
  const [occasion, setOccasion] = useState('Serie Anime / Videojuego (TikTok / Shorts)');
  const [selectedStyleId, setSelectedStyleId] = useState<string>(VIDEO_EXAMPLES[0].id);
  const [customIdea, setCustomIdea] = useState('');

  useEffect(() => {
    if (winnerId && VIDEO_EXAMPLES.some((e) => e.id === winnerId)) {
      setSelectedStyleId(winnerId);
    }
  }, [winnerId]);

  const visibleExamples = useMemo(() => {
    if (categoryFilter === 'all') return orderedExamples;
    return orderedExamples.filter((ex) => ex.category === categoryFilter);
  }, [orderedExamples, categoryFilter]);

  const selectedStyle = VIDEO_EXAMPLES.find((e) => e.id === selectedStyleId) || VIDEO_EXAMPLES[0];

  const handleBuilderSend = (e: React.FormEvent) => {
    e.preventDefault();
    const idx = orderedExamples.findIndex((ex) => ex.id === selectedStyle.id);
    trackVideoEvent(selectedStyle.id, selectedStyle.shortTitle, 'cta_whatsapp', 'videos_page', idx >= 0 ? idx : 0);

    const details = customIdea.trim() ? `\nIdea / frase: ${customIdea.trim()}` : '';
    const msg = `Hola Sheerit! Quiero pedir un *${selectedStyle.shortTitle}* (${selectedStyle.priceLabel} pago único).\nOcasión: ${occasion}.${details}`;
    window.open(getWaLink(msg), '_blank');
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-purple-950 to-rose-950 text-white py-14 sm:py-18 px-4">
        <div className="max-w-6xl mx-auto">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-200 hover:text-white mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver al catálogo principal
          </button>

          <div className="grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-extrabold">
                <Sparkles className="w-4 h-4" />
                <span>PAGO ÚNICO EN PESOS • NEQUI / BRE-V / PSE</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                Series Anime, Comerciales 3D, Reels y Videoclips IA{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-amber-300">
                  desde $10.000 COP
                </span>
              </h1>

              <p className="text-sm sm:text-base text-gray-200 max-w-2xl leading-relaxed">
                Sin pagar suscripciones en dólares ni pelearte con prompts difíciles. Producimos historias interactivas estilo anime/videojuego, comerciales 3D para marcas/apps, regalos de pareja y videoclips con tu rostro real.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="#ejemplos-videos"
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 hover:from-rose-600 hover:to-fuchsia-700 text-white font-extrabold text-sm shadow-lg transition-all"
                >
                  Ver ejemplos reales abajo ↓
                </a>
                <a
                  href="#jingles-marcas"
                  className="px-5 py-3 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-100 font-bold text-sm backdrop-blur-md transition-all"
                >
                  Jingles para Marcas ($45k) ↓
                </a>
                <button
                  type="button"
                  onClick={() => {
                    addToCombo(2501);
                    setIsComboOpen(true);
                  }}
                  data-track-name="Videos Hero: Agregar Reel 10k"
                  className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm backdrop-blur-md transition-all cursor-pointer"
                >
                  Pedir Reel / Anime ($10.000)
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-rose-300 font-extrabold text-xs uppercase tracking-wider">
                <Wand2 className="w-4 h-4" />
                <span>¿Cómo funciona en 3 pasos?</span>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-rose-500 text-white font-black text-xs flex items-center justify-center shrink-0">1</span>
                  <p className="text-gray-100"><strong>Eliges el estilo</strong> que más te guste abajo y nos envías 3 a 8 fotos o la historia/idea por WhatsApp.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-fuchsia-500 text-white font-black text-xs flex items-center justify-center shrink-0">2</span>
                  <p className="text-gray-100"><strong>Pagas una sola vez</strong> en pesos por Nequi, Bre-V o PSE desde $10.000 COP.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-500 text-white font-black text-xs flex items-center justify-center shrink-0">3</span>
                  <p className="text-gray-100"><strong>Recibes tu video en HD</strong> directo en tu WhatsApp listo para compartir o dedicar.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Galería A/B de ejemplos */}
      <section id="ejemplos-videos" className="max-w-6xl mx-auto px-4 pt-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
              🎥 Ejemplos Reales de Nuestro Estudio
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Dale Play a cada estilo y pide el que más conecte contigo.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: `Todos (${VIDEO_EXAMPLES.length})` },
              { id: 'pareja_10k', label: '⚡ Reels & Anime $10k' },
              { id: 'cancion_35k', label: '🚀 Marcas, 3D & Regalos $35k' },
              { id: 'artista_95k', label: '🎬 Live-Action & Videoclips $95k' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id as VideoCategoryFilter)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-rose-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleExamples.map((example, idx) => (
            <VideoExampleCard
              key={example.id}
              example={example}
              index={idx}
              placement="videos_page"
              isWinner={winnerId === example.id}
              onTrack={trackVideoEvent}
              onSelectForBuilder={(ex) => setSelectedStyleId(ex.id)}
            />
          ))}
        </div>
      </section>

      {/* Paquetes de Precio Único */}
      <section className="max-w-6xl mx-auto px-4 pt-16">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mb-2">
            Elige tu Paquete (Pago Único)
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Pagas solo cuando pides tu video. Cero mensualidades ni cargos escondidos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VIDEO_PACKAGES.map((pkg) => (
            <div
              key={pkg.planId}
              className={`rounded-3xl p-6 bg-white dark:bg-gray-800 border flex flex-col justify-between shadow-lg ${
                pkg.highlighted
                  ? 'border-rose-500 ring-2 ring-rose-500/20'
                  : 'border-gray-200 dark:border-gray-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                    pkg.highlighted
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  }`}>
                    {pkg.tag}
                  </span>
                </div>

                <h3 className="text-xl font-black text-gray-900 dark:text-white mb-1">{pkg.name}</h3>
                <div className="text-3xl font-black text-rose-600 dark:text-rose-400 mb-3">
                  {pkg.priceLabel}
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
                  {pkg.description}
                </p>

                <ul className="space-y-2 mb-6">
                  {pkg.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    trackVideoEvent(pkg.exampleId, pkg.name, 'cta_cart', 'videos_page', 0);
                    addToCombo(pkg.planId);
                    setIsComboOpen(true);
                  }}
                  data-track-name={`Videos Package Cart: ${pkg.planId}`}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Agregar al Carrito y Pagar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trackVideoEvent(pkg.exampleId, pkg.name, 'cta_whatsapp', 'videos_page', 0);
                    window.open(getWaLink(pkg.whatsappText), '_blank');
                  }}
                  data-track-name={`Videos Package WA: ${pkg.planId}`}
                  className="w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Consultar / Enviar Fotos por WhatsApp
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Jingles & Música Comercial para Marcas */}
      <section id="jingles-marcas" className="max-w-6xl mx-auto px-4 pt-16">
        <div className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-indigo-50 dark:from-gray-800/90 dark:via-gray-900 dark:to-indigo-950/40 border border-amber-200/80 dark:border-amber-800/40 p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                <Music className="w-3.5 h-3.5" />
                <span>NUEVO • JINGLES &amp; MÚSICA COMERCIAL (COP)</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                Jingles y Cuñas Originales para tu Marca o Negocio
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                Audio corto y pegajoso (10 a 30 segundos) con el nombre real de tu negocio para que te recuerden en TikTok, Reels, YouTube, podcasts y radio local. Pago único en pesos colombianos con Nequi, PSE o Bre-V.
              </p>
            </div>
            <a
              href="/guias/jingles-musica-comercial-colombia/"
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-gray-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-gray-700 text-xs font-extrabold transition-all"
            >
              Ver guía de precios y licencias
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {JINGLE_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className={`rounded-2xl p-5 bg-white dark:bg-gray-800 border flex flex-col justify-between shadow-md ${
                  pkg.highlighted
                    ? 'border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div>
                  <span
                    className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold mb-3 ${
                      pkg.highlighted
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                        : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    }`}
                  >
                    {pkg.tag}
                  </span>
                  <h3 className="text-base font-black text-gray-900 dark:text-white mb-1">{pkg.name}</h3>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mb-2">
                    {pkg.priceLabel}
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
                    {pkg.description}
                  </p>
                  <ul className="space-y-2 mb-5">
                    {pkg.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-gray-700 dark:text-gray-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    trackVideoEvent(pkg.id, pkg.name, 'cta_whatsapp', 'videos_page', 0);
                    window.open(getWaLink(pkg.whatsappText), '_blank');
                  }}
                  data-track-name={`Jingle Package WA: ${pkg.id}`}
                  className={`w-full py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer ${
                    pkg.highlighted
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white'
                      : 'bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                  Cotizar por WhatsApp
                </button>
              </div>
            ))}
          </div>

          <p className="mt-5 text-[11px] text-gray-500 dark:text-gray-400 text-center">
            ¿Quieres escuchar una prueba de 10 segundos con el nombre de tu negocio? Escríbenos por WhatsApp con el nombre y estilo de tu marca.
          </p>
        </div>
      </section>

      {/* Constructor rápido de pedido */}
      <section className="max-w-3xl mx-auto px-4 pt-16">
        <form
          onSubmit={handleBuilderSend}
          className="rounded-3xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-6 sm:p-8 shadow-xl space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                Arma tu Pedido en 15 Segundos
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Te abrimos WhatsApp con todo listo para que solo mandes tus fotos o canción.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Ocasión del video
              </label>
              <select
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="Serie Anime / Videojuego (TikTok / Shorts)">🎮 Serie Anime / Videojuego (TikTok / Shorts)</option>
                <option value="Comercial / Story 3D para Marca o App">🚀 Comercial / Story 3D para Marca o App</option>
                <option value="Jingle Comercial / Cuña para Marca o Negocio">🎵 Jingle Comercial / Cuña para Marca o Negocio</option>
                <option value="Aniversario / Pareja / Regalo">❤️ Aniversario / Pareja / Regalo</option>
                <option value="Videoclip Musical / Artista">🎤 Videoclip Musical / Artista</option>
                <option value="Cinemática Gaming / Intro de Canal">🎬 Cinemática Gaming / Intro de Canal</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
                Estilo visual favorito
              </label>
              <select
                value={selectedStyleId}
                onChange={(e) => setSelectedStyleId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500"
              >
                {VIDEO_EXAMPLES.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.shortTitle} ({ex.priceLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              Nombre, dedicatoria o canción (opcional)
            </label>
            <textarea
              rows={2}
              value={customIdea}
              onChange={(e) => setCustomIdea(e.target.value)}
              placeholder="Ej: Para Laura por nuestros 2 años, con fotos de nuestro viaje a Cartagena..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 resize-none"
            />
          </div>

          <button
            type="submit"
            data-track-name="Videos Builder Submit WhatsApp"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 hover:from-rose-600 hover:to-fuchsia-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
          >
            <MessageCircle className="w-5 h-5" />
            Enviar Idea por WhatsApp ({selectedStyle.priceLabel})
          </button>
        </form>
      </section>
    </div>
  );
}
