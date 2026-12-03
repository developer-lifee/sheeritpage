import React from 'react';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';

// Debe coincidir con el nombre de desarrollador que aparece en Google Play
const DEVELOPER_NAME = 'Esteban Avila';
const CONTACT_EMAIL = 'estebanavila182@outlook.com';
const LAST_UPDATED = '2 de diciembre de 2026';

const sections: { title: string; body: string }[] = [
  {
    title: '1. Datos que recopilamos',
    body: 'Ninguno. La App no pide crear una cuenta, no muestra anuncios, no tiene compras y no usa analíticas ni identificadores publicitarios. Tampoco solicita acceso a internet, ubicación, cámara, micrófono, contactos ni archivos.'
  },
  {
    title: '2. Datos guardados en tu dispositivo',
    body: 'Tu progreso, tu puntaje y tus ajustes se guardan en el almacenamiento privado de la App en tu teléfono. Si tienes activada la copia de seguridad de Android, el sistema puede incluirlos en la copia de tu cuenta de Google. Nosotros no tenemos acceso a esa copia.'
  },
  {
    title: '3. Datos compartidos con terceros',
    body: 'No compartimos ni vendemos datos, porque no los recopilamos. La App no incluye servicios de publicidad ni de seguimiento de terceros.'
  },
  {
    title: '4. Seguridad',
    body: 'La App no envía información fuera de tu dispositivo. Los datos del juego quedan protegidos por el aislamiento entre aplicaciones de Android.'
  },
  {
    title: '5. Conservación y eliminación',
    body: 'Los datos del juego permanecen en tu teléfono hasta que los borres. Puedes borrar cada partida desde el menú del juego, borrar los datos de la App en los ajustes de Android o desinstalarla. Las copias de seguridad se administran desde tu cuenta de Google.'
  },
  {
    title: '6. Menores de edad',
    body: 'El juego está dirigido a personas de 13 años o más y no recopila datos de ningún usuario.'
  },
  {
    title: '7. Cambios a esta política',
    body: 'Si una versión futura de la App cambia la forma en que maneja los datos, actualizaremos esta página y su fecha antes de publicarla.'
  }
];

export const LumiPrivacyPage: React.FC = () => {
  const { getWaLink, getFormattedPhone } = useWhatsAppContact();

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white">
      <header className="pt-12 pb-6 px-6">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-2xl font-extrabold tracking-tight">Lumi: Laser Tracer</h1>
          <p className="text-sm text-gray-400 mt-1">Política de privacidad · Android</p>
        </div>
      </header>

      <main className="px-6 pb-16">
        <div className="max-w-3xl mx-auto rounded-3xl border border-white/10 bg-white/[0.02] p-8 md:p-12 space-y-8">
          <div>
            <p className="text-sm text-gray-400 mb-4">Última actualización: {LAST_UPDATED}</p>
            <p className="text-gray-300 leading-relaxed">
              Esta política explica cómo maneja la información la versión para Android de{' '}
              <strong className="text-white">Lumi: Laser Tracer</strong> (la «App»), publicada en Google Play por{' '}
              <strong className="text-white">{DEVELOPER_NAME}</strong>.
            </p>
          </div>

          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-bold mb-2">{section.title}</h2>
              <p className="text-gray-300 leading-relaxed">{section.body}</p>
            </section>
          ))}

          <section>
            <h2 className="text-lg font-bold mb-2">8. Contacto</h2>
            <p className="text-gray-300 leading-relaxed mb-3">Si tienes preguntas sobre esta política, escríbenos:</p>
            <p>
              <span className="text-gray-400">Correo: </span>
              <a href={`mailto:${CONTACT_EMAIL}?subject=Privacidad%20de%20Lumi`} className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 break-all">{CONTACT_EMAIL}</a>
            </p>
            <p className="mt-2">
              <span className="text-gray-400">WhatsApp: </span>
              <a href={getWaLink('Hola, tengo una pregunta sobre la privacidad de Lumi')} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2">{getFormattedPhone()}</a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};
