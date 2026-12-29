import { Download } from 'lucide-react';
import { useId, useState, useSyncExternalStore } from 'react';
import { installationStatus, requestAppInstallation, subscribeToInstallation } from '@/lib/appInstallation';

export function AppInstallationCard() {
  const status = useSyncExternalStore(subscribeToInstallation, installationStatus);
  const [showSteps, setShowSteps] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const stepsId = useId();

  async function install() {
    if (status !== 'available') {
      setShowSteps((previous) => !previous);
      return;
    }
    setRequesting(true);
    const accepted = await requestAppInstallation();
    setRequesting(false);
    setShowSteps(!accepted);
  }

  return <section className="settings-card">
    <div className="settings-card-heading">
      <div className="settings-heading-icon"><Download size={17} aria-hidden="true" /></div>
      <div><h3>Aplicación instalable</h3><p>Abre Claudelendario desde un icono en tu dispositivo.</p></div>
    </div>
    {status === 'installed' ? <p role="status">Claudelendario está instalado en este dispositivo.</p>
      : <button type="button" className="ghost-button" onClick={() => void install()} disabled={requesting}
        aria-controls={showSteps ? stepsId : undefined} aria-expanded={showSteps}>
        <Download size={15} aria-hidden="true" /> Instalar aplicación
      </button>}
    {showSteps && status !== 'installed' && <ul id={stepsId}>
      <li><strong>Computador.</strong> En Chrome o Edge, usa el icono de instalación en la barra de direcciones o busca «Instalar» en el menú del navegador.</li>
      <li><strong>Android.</strong> En Chrome, abre el menú y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</li>
      <li><strong>iPhone o iPad.</strong> En Safari, pulsa «Compartir» y luego «Añadir a pantalla de inicio».</li>
    </ul>}
  </section>;
}
