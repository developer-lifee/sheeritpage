import React from 'react';
import { useWhatsAppContact } from '../hooks/useWhatsAppContact';

const DEVELOPER_NAME = 'Esteban Avila';
const CONTACT_EMAIL = 'estebanavila182@outlook.com';
const LAST_UPDATED = '15 de diciembre de 2026';

const sections: { title: string; body: string }[] = [
  {
    title: '1. Datos que recopilamos',
    body: 'No recopilamos datos personales en servidores ni requerimos registro de cuenta. La aplicación no muestra anuncios, no utiliza analítica, no emplea identificadores publicitarios y no envía información a terceros.'
  },
  {
    title: '2. Comunicación local Peer-to-Peer (Sin Internet)',
    body: 'Parche Radar (CrowdMesh) conecta teléfonos cercanos directamente entre sí usando Google Nearby Connections API (Wi-Fi Direct y Bluetooth), BLE GATT secundario y, de forma opcional, una red LAN Wi-Fi local. Tu apodo visible, los mensajes del chat offline, los pings y los bloques de cómputo viajan únicamente entre los dispositivos enlazados en tu malla local.'
  },
  {
    title: '3. Permisos de Bluetooth y Dispositivos Cercanos',
    body: 'Los permisos de Bluetooth (BLUETOOTH_SCAN, BLUETOOTH_ADVERTISE, BLUETOOTH_CONNECT) y dispositivos Wi-Fi cercanos (NEARBY_WIFI_DEVICES con bandera neverForLocation) se usan exclusivamente para descubrir nodos cercanos y transmitir mensajes y datos de proximidad. No accedemos al GPS ni rastreamos tu ubicación geográfica.'
  },
  {
    title: '4. Almacenamiento local y eliminación',
    body: 'Tu apodo del nodo, identificador de antena y personalizaciones del radar (esferas, stickers o fotos elegidas mediante el selector del sistema) se guardan únicamente en tu dispositivo. Puedes borrarlos en cualquier momento borrando los datos de la app en los ajustes de Android o desinstalándola.'
  },
  {
    title: '5. Cambios a esta política',
    body: 'Si una versión futura modifica el funcionamiento de la red o el manejo de información, actualizaremos esta página y su fecha antes de publicarla en Google Play.'
  }
];

export const CrowdMeshPrivacyPage: React.FC = () => {
  const { getWaLink, getFormattedPhone } = useWhatsAppContact();

  return (
    <div className="min-h-screen bg-[#07110b] text-white">
      <header className="pt-12 pb-6 px-6">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-2xl font-extrabold tracking-tight">Parche Radar (CrowdMesh)</h1>
          <p className="text-sm text-emerald-300/80 mt-1">Política de privacidad · Android</p>
        </div>
      </header>

      <main className="px-6 pb-16">
        <div className="max-w-3xl mx-auto rounded-3xl border border-emerald-500/20 bg-white/[0.02] p-8 md:p-12 space-y-8">
          <div>
            <p className="text-sm text-gray-400 mb-4">Última actualización: {LAST_UPDATED}</p>
            <p className="text-gray-300 leading-relaxed">
              Esta política describe cómo maneja la información{' '}
              <strong className="text-white">Parche Radar (CrowdMesh)</strong> para Android, publicada en Google Play por{' '}
              <strong className="text-white">{DEVELOPER_NAME}</strong>.
            </p>
          </div>

          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-bold mb-2 text-white">{section.title}</h2>
              <p className="text-gray-300 leading-relaxed">{section.body}</p>
            </section>
          ))}

          <section>
            <h2 className="text-lg font-bold mb-2 text-white">6. Contacto</h2>
            <p className="text-gray-300 leading-relaxed mb-3">Si tienes preguntas sobre esta política, contáctanos:</p>
            <p>
              <span className="text-gray-400">Correo: </span>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=Privacidad%20Parche%20Radar`}
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 break-all"
              >
                {CONTACT_EMAIL}
              </a>
            </p>
            <p className="mt-2">
              <span className="text-gray-400">WhatsApp: </span>
              <a
                href={getWaLink('Hola, tengo una pregunta sobre la privacidad de Parche Radar (CrowdMesh)')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2"
              >
                {getFormattedPhone()}
              </a>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};
