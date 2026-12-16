import React from 'react';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';
import { ShieldCheck, Lock, Trash2, Mail, MessageSquare, ArrowLeft } from 'lucide-react';

export const PueblappPrivacyPage: React.FC = () => {
  const { getWaLink, getFormattedPhone } = useWhatsAppContact();
  const lastUpdated = '16 de diciembre de 2026';
  const DEVELOPER_NAME = 'Esteban Avila';
  const SUPPORT_EMAIL = 'estebanavila182@outlook.com';

  return (
    <div className="min-h-screen bg-[#060b13] text-white relative overflow-hidden font-sans">
      {/* Background Glows */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-200px] left-[-200px] w-[600px] h-[600px] rounded-full bg-emerald-600/6 blur-[130px]" />
        <div className="absolute bottom-[-150px] right-[-150px] w-[500px] h-[500px] rounded-full bg-amber-500/6 blur-[110px]" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
            backgroundSize: '60px 60px'
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 pt-12 pb-6 px-6 border-b border-white/5">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a
              href="/support/pueblapp"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-all"
            >
              <ArrowLeft className="w-5 h-5" />
            </a>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                PueblApp
              </h1>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                Política de Privacidad
              </p>
            </div>
          </div>
          <span className="text-xs text-gray-500 font-mono">Actualizado: {lastUpdated}</span>
        </div>
      </header>

      {/* Content */}
      <section className="relative z-10 px-6 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="rounded-3xl border border-white/10 bg-white/[0.015] p-8 md:p-12 space-y-8">

            <div>
              <p className="text-gray-300 text-sm md:text-base leading-relaxed">
                Esta Política de Privacidad describe cómo <strong className="text-white">PueblApp</strong> (publicada por <strong className="text-white">{DEVELOPER_NAME}</strong>) recopila, utiliza y protege la información en sus aplicaciones móviles para <strong className="text-white">Android e iOS</strong> y sus servicios web asociados. Respetamos plenamente la privacidad de nuestros usuarios, comerciantes y comunidades locales.
              </p>
            </div>

            {/* Core Privacy Highlights */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-center space-y-2">
                <div className="text-3xl">🚫</div>
                <h4 className="font-bold text-emerald-300 text-sm">Sin Venta de Datos ni Anuncios</h4>
                <p className="text-xs text-gray-400">Nunca vendemos ni compartimos tus datos con terceros, no mostramos publicidad ni usamos ID de publicidad.</p>
              </div>

              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 text-center space-y-2">
                <div className="text-3xl">🔑</div>
                <h4 className="font-bold text-amber-300 text-sm">Autenticación Segura</h4>
                <p className="text-xs text-gray-400">Acceso protegido con Supabase Auth: correo y contraseña en Android, y también Apple ID y Google en iOS.</p>
              </div>

              <div className="rounded-2xl border border-teal-500/20 bg-teal-500/5 p-5 text-center space-y-2">
                <div className="text-3xl">🗑️</div>
                <h4 className="font-bold text-teal-300 text-sm">Derecho al Borrado</h4>
                <p className="text-xs text-gray-400">Puedes eliminar tu cuenta e historial completo desde la app o mediante solicitud web en cualquier momento.</p>
              </div>
            </div>

            <div className="space-y-6 text-xs md:text-sm text-gray-300 leading-relaxed border-t border-white/5 pt-8">

              <div className="space-y-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  1. Información que Recopilamos
                </h3>
                <ul className="list-disc list-inside space-y-1 pl-2 text-gray-400">
                  <li><strong>Datos de Cuenta (solo al crear una cuenta):</strong> Correo electrónico, nombre o apodo e identificador único asignado por Supabase Auth (correo y contraseña en Android; en iOS también Apple ID y Google). Puedes explorar negocios, noticias, encargos y lugares sin iniciar sesión.</li>
                  <li><strong>Teléfono Opcional:</strong> Número telefónico cuando registras un negocio o envías una propuesta de encargo para facilitar el contacto directo por WhatsApp (visible para otros usuarios).</li>
                  <li><strong>Contenido Comunitario y Fotos (opcional):</strong> Negocios, productos, precios, avisos locales, evidencias, encargos, propuestas, lugares y reseñas. Las publicaciones son públicas en la comunidad.</li>
                  <li><strong>Permisos del Dispositivo:</strong> La app de Android solo utiliza conexión a internet. No solicita permisos de ubicación, contactos, cámara ni acceso amplio a tu galería; las fotos se eligen puntualmente mediante el selector del sistema o la app de cámara del dispositivo.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  2. Uso de la Información
                </h3>
                <p className="text-gray-400">
                  Utilizamos la información recopilada exclusivamente para permitir la conexión entre comerciantes, clientes y vecinos de la comunidad. No rastreamos tu ubicación en segundo plano, no mostramos anuncios, no usamos identificadores publicitarios ni vendemos ni compartimos tus datos con terceros.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  3. Almacenamiento y Seguridad (Supabase Storage & PostgreSQL)
                </h3>
                <p className="text-gray-400">
                  Todos los datos viajan cifrados en tránsito mediante HTTPS/TLS. La base de datos utiliza políticas de seguridad de nivel de fila (Row Level Security - RLS) y las imágenes se almacenan en contenedores seguros de Supabase Storage.
                </p>
              </div>

              <div id="eliminar-cuenta" className="space-y-3 scroll-mt-8">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  4. Eliminación de Cuenta y Datos — En la App y Vía Web
                </h3>
                <p className="text-gray-400">
                  De acuerdo con las políticas de Google Play y Apple App Store, puedes eliminar tu cuenta y tus datos en cualquier momento por cualquiera de estas dos vías:
                </p>
                <ul className="list-disc list-inside space-y-1.5 pl-2 text-gray-400">
                  <li><strong>Desde la app (inmediato):</strong> Entra a <strong className="text-white">Perfil → Eliminar mi cuenta</strong> para ejecutar el borrado inmediato e irreversible sin salir de la aplicación.</li>
                  <li><strong>Sin tener la app instalada (solicitud web):</strong> Envía un correo a <strong className="text-white">{SUPPORT_EMAIL}</strong> con el asunto <strong className="text-white">Eliminar cuenta PueblApp</strong> indicando el correo registrado, o escríbenos por WhatsApp de soporte. Procesaremos tu solicitud en un plazo máximo de <strong className="text-white">7 días hábiles</strong>.</li>
                  <li><strong>Datos que se eliminan:</strong> Tu cuenta de autenticación, perfil, negocios y productos registrados, noticias y evidencias, encargos y propuestas, reseñas y fotos almacenadas.</li>
                  <li><strong>Retención:</strong> Una vez completada la eliminación, no conservamos copias personales de tus datos.</li>
                </ul>
                <div className="pt-1">
                  <a
                    href={`mailto:${SUPPORT_EMAIL}?subject=Eliminar%20cuenta%20PueblApp&body=Hola%2C%20solicito%20la%20eliminaci%C3%B3n%20definitiva%20de%20mi%20cuenta%20en%20PueblApp%20asociada%20al%20correo%3A%20`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/30 text-teal-300 font-bold text-xs transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Solicitar eliminación de cuenta por correo</span>
                  </a>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  5. Moderación de Contenido y Edad Mínima
                </h3>
                <p className="text-gray-400">
                  Al crear una cuenta el usuario acepta las normas de la comunidad. Cualquier persona puede reportar publicaciones desde la app u ocultar a otros usuarios para proteger la convivencia. PueblApp está dirigida a personas de <strong className="text-white">18 años o más</strong>, dado que facilita acuerdos comerciales directos e intercambio voluntario de datos de contacto entre vecinos.
                </p>
              </div>

              <div id="estandares-seguridad" className="space-y-3 scroll-mt-8">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  6. Estándares de Seguridad Infantil y Prevención de CSAE
                </h3>
                <p className="text-gray-400">
                  <strong className="text-white">PueblApp</strong> mantiene tolerancia cero frente al abuso y la explotación sexual infantil (<strong className="text-white">CSAE</strong>) y cualquier material de abuso sexual infantil (<strong className="text-white">CSAM</strong>). Está terminantemente prohibido publicar, solicitar o compartir contenido que vulnere o explote a menores.
                </p>
                <ul className="list-disc list-inside space-y-1.5 pl-2 text-gray-400">
                  <li><strong>Reporte dentro de la app:</strong> Todas las publicaciones (negocios, avisos, evidencias, encargos, lugares y reseñas) cuentan con opción directa de reporte hacia moderación e instrumento para ocultar al usuario emisor.</li>
                  <li><strong>Acción inmediata y reporte a autoridades:</strong> Todo contenido infractor es eliminado de forma inmediata, la cuenta responsable es suspendida permanentemente y los hechos aplicables se reportan a las autoridades regionales/nacionales competentes y a organizaciones como el <strong className="text-white">NCMEC</strong> conforme a la ley.</li>
                  <li><strong>Contacto de Seguridad Infantil (CSAE):</strong> Cualquier alerta o consulta sobre seguridad infantil puede enviarse directamente a <strong className="text-white">{SUPPORT_EMAIL}</strong>.</li>
                </ul>
              </div>

            </div>

            {/* Contact Box */}
            <div className="p-6 rounded-2xl border border-white/10 bg-white/5 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
              <div>
                <h4 className="font-bold text-white text-sm">¿Dudas sobre la Política de Privacidad?</h4>
                <p className="text-xs text-gray-400">Contáctanos directamente por correo o WhatsApp.</p>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=Privacidad%20PueblApp`}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all flex items-center gap-2"
                >
                  <Mail className="w-4 h-4 text-emerald-400" />
                  <span>Email</span>
                </a>
                <a
                  href={getWaLink('Consulta sobre Privacidad de PueblApp.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs transition-all shadow-md flex items-center gap-2"
                >
                  <MessageSquare className="w-4 h-4 fill-black" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 py-8 px-6 border-t border-white/5 text-center text-xs text-gray-500">
        <p>© 2026 PueblApp. Todos los derechos reservados. 🇨🇴</p>
      </footer>
    </div>
  );
};
