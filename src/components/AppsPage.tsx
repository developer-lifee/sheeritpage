import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';
import {
  APPS,
  GRUPO_PROBADORES,
  URL_BASE_APPS,
  enlacePrueba,
  enlaceTienda,
  tieneCupos,
  type AppSheerit,
} from '../data/apps';

const FOCO =
  'focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-600 dark:focus-visible:ring-brand-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-gray-900';
const FOCO_PANEL = 'focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-primary';
const BOTON = 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-3 sm:px-5 text-base font-bold transition-colors';
const ENLACE = `rounded font-semibold text-cyan-800 underline underline-offset-4 hover:text-cyan-950 dark:text-brand-primary dark:hover:text-brand-light ${FOCO}`;

const slugActual = () => {
  const partes = window.location.pathname.split('/').filter(Boolean);
  return partes[0] === 'apps' ? (partes[1] || '').toLowerCase() : '';
};

const textoEstado = (app: AppSheerit) => {
  if (app.estado === 'publicada') return 'Ya está en Google Play';
  return tieneCupos(app) ? 'Cupos abiertos' : 'Abrimos cupos pronto';
};

const enlaceCompartir = (app: AppSheerit) => {
  const invitacion = tieneCupos(app)
    ? 'Buscan gente con Android para probar la app:'
    : app.estado === 'publicada'
      ? 'Ya está en Google Play:'
      : 'Pronto abren cupos para probar la app en Android:';
  const texto = `${app.nombre}. ${app.frase} ${invitacion} ${URL_BASE_APPS}/${app.slug}`;
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
};

/** Título y descripción propios mientras se ve la página; al salir vuelven los del sitio. */
function useMetadatos(titulo: string, descripcion: string, url: string) {
  useEffect(() => {
    const tituloAnterior = document.title;
    const cambios: [string, string, string][] = [
      ['meta[name="description"]', 'content', descripcion],
      ['meta[property="og:title"]', 'content', titulo],
      ['meta[property="og:description"]', 'content', descripcion],
      ['meta[property="og:url"]', 'content', url],
      ['link[rel="canonical"]', 'href', url],
    ];
    document.title = titulo;
    const restaurar = cambios.map(([selector, atributo, valor]) => {
      const el = document.querySelector(selector);
      const anterior = el?.getAttribute(atributo) ?? '';
      el?.setAttribute(atributo, valor);
      return () => el?.setAttribute(atributo, anterior);
    });
    return () => {
      document.title = tituloAnterior;
      restaurar.forEach((fn) => fn());
    };
  }, [titulo, descripcion, url]);
}

function Estado({ app }: { app: AppSheerit }) {
  const activo = app.estado === 'publicada' || tieneCupos(app);
  return (
    <p className="flex items-center gap-2 text-sm font-semibold text-white">
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 rounded-full ${activo ? 'bg-brand-primary' : 'border-2 border-white/80'}`}
      />
      {textoEstado(app)}
    </p>
  );
}

function BotonCompartir({ app, className }: { app: AppSheerit; className: string }) {
  return (
    <a
      href={enlaceCompartir(app)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Compartir ${app.nombre} por WhatsApp`}
      className={`${BOTON} ${className}`}
    >
      <FaWhatsapp className="h-5 w-5" aria-hidden="true" />
      Compartir
    </a>
  );
}

function Ayuda({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="mt-3">
      <summary className={`inline-block cursor-pointer py-2 text-base ${ENLACE}`}>{titulo}</summary>
      <div className="mt-1 max-w-prose text-base leading-relaxed text-gray-700 dark:text-gray-300">{children}</div>
    </details>
  );
}

function Paso({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-t border-gray-300 py-6 dark:border-gray-700 sm:grid-cols-[3.5rem_1fr]">
      <span aria-hidden="true" className="text-4xl font-extrabold leading-none text-cyan-800 dark:text-brand-primary">
        {numero}
      </span>
      <div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">{titulo}</h3>
        <div className="mt-2 max-w-prose text-base leading-relaxed text-gray-700 dark:text-gray-300">{children}</div>
      </div>
    </li>
  );
}

/** Con `app` y cupos abiertos, cada paso trae su botón. Si no, solo explica. */
function Pasos({ app }: { app?: AppSheerit }) {
  const abierta = app && tieneCupos(app) ? app : undefined;
  const boton = (href: string, texto: string) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`${BOTON} mt-4 w-full bg-brand-primary text-gray-900 hover:bg-brand-light sm:w-auto ${FOCO}`}
    >
      {texto}
      <ExternalLink className="h-4 w-4" aria-hidden="true" />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );

  return (
    <ol className="border-b border-gray-300 dark:border-gray-700">
      <Paso numero={1} titulo="Entre al grupo de probadores">
        <p>Es un grupo de Google. Entre con el mismo Gmail que usa en la Play Store. Sirve para todas las apps.</p>
        {abierta && boton(GRUPO_PROBADORES, 'Entrar al grupo')}
        <Ayuda titulo="No sé cuál es mi Gmail">
          Abra la Play Store y toque su foto, arriba a la derecha. El correo que aparece ahí es el que debe usar.
        </Ayuda>
      </Paso>
      <Paso numero={2} titulo="Acepte la prueba">
        <p>Google le muestra una página con un botón para volverse probador. Tóquelo una sola vez.</p>
        {abierta && boton(enlacePrueba(abierta), 'Aceptar la prueba')}
        <Ayuda titulo="Dice que la app no está disponible">
          Casi siempre es porque el navegador está con otro correo. Cambie a la cuenta con la que entró al grupo. Si
          acaba de entrar, espere un rato y vuelva a intentar.
        </Ayuda>
      </Paso>
      <Paso numero={3} titulo="Instálela y quédese 14 días">
        <p>Úsela cuando pueda y cuéntenos qué falló. Durante esos 14 días no se salga de la prueba.</p>
        {abierta && boton(enlaceTienda(abierta), 'Instalar desde Google Play')}
        <Ayuda titulo="No me aparece en la Play Store">
          Ábrala desde el enlace de esta página, no desde el buscador. Revise también que la Play Store esté con el
          mismo Gmail. Una prueba recién abierta puede tardar unas horas en aparecer.
        </Ayuda>
      </Paso>
    </ol>
  );
}

function PorQueGrupo() {
  return (
    <section aria-labelledby="por-que-grupo">
      <h2 id="por-que-grupo" className="text-2xl font-extrabold text-gray-900 dark:text-white">
        ¿Por qué un grupo de Google?
      </h2>
      <div className="mt-3 max-w-prose space-y-3 text-base leading-relaxed text-gray-700 dark:text-gray-300">
        <p>
          Antes de publicar una app, Google nos pide que al menos 12 personas la tengan en prueba durante 14 días
          seguidos. El grupo le dice a Google quiénes son esas personas.
        </p>
        <p>
          Usted entra directamente en Google. Esta página no le pide ni guarda su correo, aunque quienes administramos
          el grupo sí podemos ver con cuál entró. Puede salirse cuando quiera.
        </p>
        <p className="font-semibold text-gray-900 dark:text-white">
          Nunca le pediremos claves ni códigos. Si alguien se los pide a nombre nuestro, no los dé.
        </p>
      </div>
    </section>
  );
}

function Icono({ app, className }: { app: AppSheerit; className: string }) {
  if (!app.icono) return null;
  return <img src={app.icono} alt="" width={384} height={384} className={`rounded-[22%] ${className}`} />;
}

function PanelApp({ app, primera, abrir }: { app: AppSheerit; primera: boolean; abrir: (e: MouseEvent, slug: string) => void }) {
  const carga = primera ? 'eager' : 'lazy';
  const vertical = app.formato === 'vertical';
  const conImagen = app.capturas.length > 0 || Boolean(app.icono);
  return (
    <article
      style={{ backgroundColor: app.color }}
      className={`overflow-hidden rounded-3xl text-white lg:grid lg:items-center ${
        conImagen ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''
      }`}
    >
      <div className="p-6 sm:p-10">
        {app.capturas.length > 0 && <Icono app={app} className="mb-5 h-16 w-16" />}
        <Estado app={app} />
        <h2 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{app.nombre}</h2>
        <p className="mt-3 max-w-prose text-lg leading-relaxed text-white/90">{app.frase}</p>
        <div className="mt-6 flex flex-wrap gap-2 sm:gap-3">
          <a
            href={`/apps/${app.slug}`}
            onClick={(e) => abrir(e, app.slug)}
            className={`${BOTON} bg-white text-gray-900 hover:bg-gray-200 ${FOCO_PANEL}`}
          >
            {tieneCupos(app) ? 'Quiero probar' : 'Ver más'}
            <span className="sr-only">: {app.nombre}</span>
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </a>
          <BotonCompartir app={app} className={`border-2 border-white/70 text-white hover:bg-white/10 ${FOCO_PANEL}`} />
        </div>
      </div>

      {vertical ? (
        <div className="flex h-72 gap-4 overflow-hidden px-6 sm:h-96 sm:px-10 lg:h-[27rem] lg:self-end lg:pl-0 lg:pt-10">
          {app.capturas.slice(0, 3).map((c, i) => (
            <img
              key={c.src}
              src={c.src}
              alt={c.alt}
              loading={carga}
              width={620}
              height={1277}
              className={`h-auto min-w-0 flex-1 self-start rounded-t-2xl ${i === 2 ? 'hidden sm:block' : ''}`}
            />
          ))}
        </div>
      ) : app.capturas.length > 0 ? (
        <img
          src={app.capturas[0].src}
          alt={app.capturas[0].alt}
          loading={carga}
          width={1200}
          height={534}
          className="h-56 w-full object-cover sm:h-80 lg:h-full lg:min-h-[26rem]"
        />
      ) : app.icono ? (
        <div className="flex justify-center px-6 pb-8 lg:py-8">
          <Icono app={app} className="h-auto w-56 sm:w-72 lg:w-80" />
        </div>
      ) : null}
      {vertical && app.notaCapturas && (
        <p className="bg-black/30 px-6 py-3 text-sm text-white sm:px-10 lg:col-span-2">{app.notaCapturas}</p>
      )}
    </article>
  );
}

function Listado({ abrir, noEncontrada }: { abrir: (e: MouseEvent, slug: string) => void; noEncontrada: boolean }) {
  const { getWaLink } = useWhatsAppContact();
  const hayCupos = APPS.some(tieneCupos);
  useMetadatos(
    'Pruebe las apps de Sheerit en su Android',
    'Juegos y apps hechos en Colombia que necesitan probadores antes de salir en Google Play. Conózcalos y ayúdenos a probarlos.',
    URL_BASE_APPS,
  );

  return (
    <>
      <header className="max-w-3xl">
        {noEncontrada && (
          <p role="status" className="mb-6 rounded-xl border-2 border-gray-400 p-4 text-base text-gray-900 dark:border-gray-500 dark:text-white">
            No encontramos esa app. Estas son las que tenemos.
          </p>
        )}
        <h1 tabIndex={-1} className="text-4xl font-extrabold leading-tight tracking-tight text-gray-900 focus:outline-none dark:text-white sm:text-5xl">
          Pruebe nuestras apps antes de que salgan
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-gray-700 dark:text-gray-300">
          Las hacemos en Colombia y necesitamos gente con Android que las use, las dañe y nos cuente qué falló.
        </p>
        {!hayCupos && (
          <p className="mt-4 text-lg font-bold text-gray-900 dark:text-white">
            Abrimos cupos pronto. Mientras tanto, puede ir conociéndolas.
          </p>
        )}
      </header>

      <div className="mt-10 space-y-6 sm:space-y-8">
        {APPS.map((app, i) => (
          <PanelApp key={app.slug} app={app} primera={i === 0} abrir={abrir} />
        ))}
      </div>

      <div className="mt-16 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <section aria-labelledby="como-funciona">
          <h2 id="como-funciona" className="mb-5 text-2xl font-extrabold text-gray-900 dark:text-white">
            Cómo se prueba una app
          </h2>
          <Pasos />
        </section>
        <div className="space-y-10">
          <PorQueGrupo />
          <p className="max-w-prose text-base text-gray-700 dark:text-gray-300">
            ¿Tiene dudas?{' '}
            <a
              href={getWaLink('Hola, tengo una pregunta sobre las apps que están probando.')}
              target="_blank"
              rel="noopener noreferrer"
              className={ENLACE}
            >
              Escríbanos por WhatsApp
            </a>
            .
          </p>
        </div>
      </div>
    </>
  );
}

function Ficha({ app, abrir }: { app: AppSheerit; abrir: (e: MouseEvent, slug: string) => void }) {
  const { getWaLink } = useWhatsAppContact();
  const vertical = app.formato === 'vertical';
  useMetadatos(`${app.nombre} | Apps de Sheerit`, `${app.frase} ${textoEstado(app)}.`, `${URL_BASE_APPS}/${app.slug}`);

  return (
    <>
      <a href="/apps" onClick={(e) => abrir(e, '')} className={`inline-flex min-h-[44px] items-center gap-2 ${ENLACE}`}>
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        Todas las apps
      </a>

      <article className="mt-4">
        <div style={{ backgroundColor: app.color }} className="overflow-hidden rounded-3xl text-white">
          <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:p-10">
            <Icono app={app} className="h-24 w-24 shrink-0 sm:h-32 sm:w-32" />
            <div>
              <Estado app={app} />
              <h1 tabIndex={-1} className="mt-2 text-4xl font-extrabold leading-tight focus:outline-none sm:text-5xl">
                {app.nombre}
              </h1>
              <p className="mt-3 max-w-prose text-xl leading-relaxed">{app.frase}</p>
              <p className="mt-3 max-w-prose text-base leading-relaxed text-white/90">{app.detalle}</p>
              <BotonCompartir app={app} className={`mt-6 bg-white text-gray-900 hover:bg-gray-200 ${FOCO_PANEL}`} />
            </div>
          </div>
          {app.capturas.length > 0 && (
            <div
              role="region"
              aria-label={`Imágenes de ${app.nombre}`}
              tabIndex={0}
              className="flex snap-x gap-4 overflow-x-auto px-6 pb-6 focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-brand-primary sm:px-10 sm:pb-10"
            >
              {app.capturas.map((c, i) => (
                <img
                  key={c.src}
                  src={c.src}
                  alt={c.alt}
                  loading={i === 0 ? 'eager' : 'lazy'}
                  width={vertical ? 620 : 1200}
                  height={vertical ? 1277 : 534}
                  className={`h-auto shrink-0 snap-center rounded-2xl ${
                    vertical ? 'w-56 sm:w-64' : 'w-[88%] sm:w-[36rem] lg:w-[44rem]'
                  }`}
                />
              ))}
            </div>
          )}
          {app.notaCapturas && <p className="bg-black/30 px-6 py-3 text-sm sm:px-10">{app.notaCapturas}</p>}
        </div>

        <div className="mt-12 grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <section aria-labelledby="probar">
            {app.estado === 'publicada' ? (
              <>
                <h2 id="probar" className="text-2xl font-extrabold text-gray-900 dark:text-white">
                  Ya la puede descargar
                </h2>
                <a
                  href={enlaceTienda(app)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${BOTON} mt-4 w-full bg-brand-primary text-gray-900 hover:bg-brand-light sm:w-auto ${FOCO}`}
                >
                  Abrir en Google Play
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </>
            ) : (
              <>
                <h2 id="probar" className="text-2xl font-extrabold text-gray-900 dark:text-white">
                  {tieneCupos(app) ? 'Pruebe la app en tres pasos' : 'Abrimos cupos pronto'}
                </h2>
                <p className="mb-5 mt-2 max-w-prose text-base leading-relaxed text-gray-700 dark:text-gray-300">
                  {tieneCupos(app)
                    ? 'Hágalos en orden y desde el celular donde la va a usar.'
                    : 'Todavía no se puede descargar. Cuando abramos, los enlaces van a aparecer aquí y se hará así:'}
                </p>
                <Pasos app={app} />
              </>
            )}
          </section>

          <div className="space-y-10">
            <section aria-labelledby="tener-en-cuenta">
              <h2 id="tener-en-cuenta" className="text-2xl font-extrabold text-gray-900 dark:text-white">
                Tenga en cuenta
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-base text-gray-700 marker:text-cyan-800 dark:text-gray-300 dark:marker:text-brand-primary">
                {app.datos.map((d) => (
                  <li key={d}>{d}</li>
                ))}
                <li>Es una versión de prueba: puede fallar</li>
              </ul>
              {app.privacidad && (
                <p className="mt-4">
                  <a href={app.privacidad} className={`inline-block py-2 ${ENLACE}`}>
                    Política de privacidad
                  </a>
                </p>
              )}
              <p>
                <a
                  href={getWaLink(`Hola, les escribo por la app ${app.nombre}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-block py-2 ${ENLACE}`}
                >
                  Contarnos algo de esta app
                </a>
              </p>
            </section>
            <PorQueGrupo />
          </div>
        </div>
      </article>

      <nav aria-label="Otras apps" className="mt-16 border-t border-gray-300 pt-8 dark:border-gray-700">
        <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">Las otras apps</h2>
        <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          {APPS.filter((a) => a.slug !== app.slug).map((a) => (
            <li key={a.slug}>
              <a
                href={`/apps/${a.slug}`}
                onClick={(e) => abrir(e, a.slug)}
                className={`inline-flex min-h-[48px] items-center gap-3 ${ENLACE}`}
              >
                <Icono app={a} className="h-10 w-10" />
                {a.nombre}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

export function AppsPage() {
  const [slug, setSlug] = useState(slugActual);
  const contenedor = useRef<HTMLElement>(null);
  const primerRender = useRef(true);

  useEffect(() => {
    const alVolver = () => setSlug(slugActual());
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  // Al cambiar de app, el lector de pantalla y el teclado siguen desde el título nuevo.
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    contenedor.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [slug]);

  const abrir = (e: MouseEvent, destino: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.history.pushState({}, '', destino ? `/apps/${destino}` : '/apps');
    setSlug(destino);
    window.scrollTo(0, 0);
  };

  const app = APPS.find((a) => a.slug === slug);

  return (
    <main ref={contenedor} className="mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 sm:pt-14 lg:px-8">
      {app ? <Ficha key={app.slug} app={app} abrir={abrir} /> : <Listado abrir={abrir} noEncontrada={slug !== ''} />}
    </main>
  );
}
