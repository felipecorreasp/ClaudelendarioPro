interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallStatus = 'installed' | 'available' | 'manual';
const displayMode = window.matchMedia('(display-mode: standalone)');
const listeners = new Set<() => void>();
let promptEvent: InstallPromptEvent | null = null;
let installed = false;

const notify = () => listeners.forEach((listener) => listener());

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  promptEvent = event as InstallPromptEvent;
  notify();
});

window.addEventListener('appinstalled', () => {
  installed = true;
  promptEvent = null;
  notify();
});

displayMode.addEventListener?.('change', notify);

export function subscribeToInstallation(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function installationStatus(): InstallStatus {
  const appleStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  if (installed || displayMode.matches || appleStandalone) return 'installed';
  return promptEvent ? 'available' : 'manual';
}

export async function requestAppInstallation() {
  const next = promptEvent;
  if (!next) return false;
  promptEvent = null;
  try {
    await next.prompt();
    if ((await next.userChoice).outcome === 'accepted') installed = true;
  } catch {
    return false;
  } finally {
    notify();
  }
  return installed;
}
