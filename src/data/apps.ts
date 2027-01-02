/**
 * APPS PARA PROBAR (sheerit.co/apps)
 *
 * Este es el único archivo que hay que tocar para abrir o cerrar cupos:
 *
 * 1. GRUPO_PROBADORES: pegue el enlace del grupo de Google, por ejemplo
 *    'https://groups.google.com/g/nombre-del-grupo'. Mientras esté vacío, la
 *    página dice «Abrimos cupos pronto» y no muestra enlaces.
 * 2. estado de cada app:
 *    - 'pronto':    todavía no se puede probar.
 *    - 'abierta':   la prueba cerrada ya está publicada en Play Console.
 *    - 'publicada': ya la puede descargar cualquiera desde Google Play.
 */
import lumiIcono from '../assets/apps/lumi-icono.webp';
import lumiSalon from '../assets/apps/lumi-salon.webp';
import lumiArcoiris from '../assets/apps/lumi-arcoiris.webp';
import lumiAgua from '../assets/apps/lumi-agua.webp';
import lumiEscudo from '../assets/apps/lumi-escudo.webp';
import lumiCofre from '../assets/apps/lumi-cofre.webp';
import parcheIcono from '../assets/apps/parche-radar-icono.webp';
import pueblappIcono from '../assets/apps/pueblapp-icono.webp';
import pueblappNegocios from '../assets/apps/pueblapp-negocios.webp';
import pueblappNoticias from '../assets/apps/pueblapp-noticias.webp';
import pueblappEncargos from '../assets/apps/pueblapp-encargos.webp';
import pueblappLugares from '../assets/apps/pueblapp-lugares.webp';
import juegaIcono from '../assets/apps/enlajuega-icono.webp';
import juegaSeptima from '../assets/apps/enlajuega-septima.webp';
import juegaSanVictorino from '../assets/apps/enlajuega-san-victorino.webp';
import juegaLa26 from '../assets/apps/enlajuega-la-26.webp';

export const GRUPO_PROBADORES: string = '';

export type EstadoApp = 'abierta' | 'pronto' | 'publicada';

export interface CapturaApp {
  src: string;
  alt: string;
}

export interface AppSheerit {
  /** Va en el enlace: sheerit.co/apps/<slug> */
  slug: string;
  nombre: string;
  estado: EstadoApp;
  /** Identificador en Google Play. No cambia después de la primera subida. */
  applicationId: string;
  frase: string;
  detalle: string;
  icono?: string;
  /** Color de fondo de su panel. El texto encima es blanco: use tonos oscuros. */
  color: string;
  formato?: 'horizontal' | 'vertical';
  capturas: CapturaApp[];
  notaCapturas?: string;
  datos: string[];
  privacidad?: string;
}

export const APPS: AppSheerit[] = [
  {
    slug: 'lumi',
    nombre: 'Lumi: Laser Tracer',
    estado: 'pronto',
    applicationId: 'com.estebanavila.lumi',
    frase: 'Un juego de acción en el que la luz es su arma.',
    detalle:
      'El Salón quedó a oscuras. Dispare el láser, hágalo rebotar en los espejos, devuelva los ataques con el escudo y busque los cofres, que esconden minijuegos.',
    icono: lumiIcono,
    color: '#101a4a',
    formato: 'horizontal',
    capturas: [
      { src: lumiSalon, alt: 'Lumi dispara su láser en el Salón; el letrero de Sheerit se refleja en el piso.' },
      { src: lumiArcoiris, alt: 'El Salón Arcoíris, con bloques de colores y un planeta con anillos en el cielo.' },
      { src: lumiAgua, alt: 'Lumi nada por un túnel del Reino Sumergido.' },
      { src: lumiEscudo, alt: 'Lumi levanta el Escudo Espejo en el Salón Arcoíris.' },
      { src: lumiCofre, alt: 'Minijuego de un cofre: una cerradura de seis anillos.' },
    ],
    datos: ['Android 8 o más reciente', 'Desde los 13 años', 'Se juega sin internet', 'Sin anuncios ni compras'],
    privacidad: '/support/lumi/privacy',
  },
  {
    slug: 'parche-radar',
    nombre: 'Parche Radar',
    estado: 'pronto',
    applicationId: 'com.estebanavila.crowdmesh',
    frase: 'Encuentre a sus amigos y chatee con ellos sin internet.',
    detalle:
      'Pensada para conciertos, estadios y sitios sin señal: los celulares cercanos se conectan entre sí. Para probarla hacen falta al menos dos celulares con la app.',
    icono: parcheIcono,
    color: '#071b0e',
    capturas: [],
    datos: ['Android 8 o más reciente', 'Desde los 13 años', 'No pide crear cuenta', 'Sin anuncios ni compras'],
    privacidad: '/support/crowdmesh/privacy',
  },
  {
    slug: 'pueblapp',
    nombre: 'PueblApp',
    estado: 'pronto',
    applicationId: 'com.yaconecta.puebloapp',
    frase: 'Los negocios, las noticias y los encargos de su pueblo.',
    detalle:
      'Mire qué negocios hay, entérese de lo que avisan los vecinos y publique un encargo. Arranca en Cubarral, El Dorado y Guamal (Meta).',
    icono: pueblappIcono,
    color: '#9c2f17',
    formato: 'vertical',
    capturas: [
      { src: pueblappNegocios, alt: 'Lista de negocios del pueblo, con categorías como comida y mercado.' },
      { src: pueblappNoticias, alt: 'Noticias locales, con avisos confirmados por vecinos.' },
      { src: pueblappEncargos, alt: 'Encargos publicados por vecinos, con lugar y precio.' },
      { src: pueblappLugares, alt: 'Lugares recomendados para visitar cerca del pueblo.' },
    ],
    notaCapturas: 'Los negocios, las personas y las calificaciones de estas imágenes son de ejemplo.',
    datos: ['Android 8 o más reciente', 'Para mayores de 18 años', 'Se puede mirar sin cuenta', 'Sin anuncios ni compras'],
    privacidad: '/support/pueblapp/privacy',
  },
  {
    slug: 'en-la-juega',
    nombre: 'En la Juega',
    estado: 'pronto',
    applicationId: 'co.sheerit.enlajuega',
    frase: 'Un juego de mundo abierto hecho en Colombia.',
    detalle:
      'Nico tiene diecinueve años, no tiene pase y acaba de recoger la carpeta que no era. Camine, maneje, coja bus y conteste cuando le hablen.',
    icono: juegaIcono,
    color: '#3a1a4d',
    formato: 'horizontal',
    capturas: [
      { src: juegaSeptima, alt: 'Un taxi amarillo avanza por la Séptima, entre locales con letreros de colores.' },
      { src: juegaSanVictorino, alt: 'El taxi llega a San Victorino.' },
      { src: juegaLa26, alt: 'El taxi pasa bajo la lluvia junto a los murales de la 26.' },
    ],
    notaCapturas: 'Imágenes de una versión en desarrollo, tomadas en un iPhone.',
    datos: ['Solo para mayores de 18 años', 'Pesa unos 450 MB: descárguelo con wifi', 'Se juega sin internet', 'Sin anuncios ni compras'],
  },
  {
    slug: 'iaoffline',
    nombre: 'IAOffline',
    estado: 'pronto',
    applicationId: 'co.sheerit.iaoffline',
    frase: 'Un asistente de inteligencia artificial que responde dentro del celular.',
    detalle:
      'Se descarga una vez con internet y después conversa sin conexión. Todavía la estamos armando.',
    color: '#1f2937',
    capturas: [],
    datos: ['Android 9 o más reciente'],
  },
];

export const URL_BASE_APPS = 'https://sheerit.co/apps';

/** Solo hay cupos si el grupo existe y la prueba de esa app ya está publicada. */
export const tieneCupos = (app: AppSheerit) =>
  app.estado === 'abierta' && GRUPO_PROBADORES.startsWith('https://groups.google.com/');

export const enlacePrueba = (app: AppSheerit) => `https://play.google.com/apps/testing/${app.applicationId}`;

export const enlaceTienda = (app: AppSheerit) =>
  `https://play.google.com/store/apps/details?id=${app.applicationId}`;
