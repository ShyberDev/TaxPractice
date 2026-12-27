// PWA registration, update prompt, offline indicator and persistent storage.
// Registration is relative to this module so it works at a domain root and
// under the GitHub Pages project path. No external requests are made.

export const PWA_UPDATE_EVENT = 'taxpractice:pwa-update';

let offline = false;
let updateReady = false;
let registration = null;
let waitingWorker = null;
let persistencePromise = null;
let persistenceGranted = null;
let bound = false;

export function isOffline() { return offline; }
export function isUpdateReady() { return updateReady; }
export function persistenceState() { return persistenceGranted; }

export function syncPwaIndicators() {
  if (typeof document === 'undefined') return;
  const offlineEl = document.getElementById('offlineBanner');
  if (offlineEl) offlineEl.hidden = !offline;
  const updateEl = document.getElementById('pwaUpdateBanner');
  if (updateEl) updateEl.hidden = !updateReady;
  const statusEl = document.getElementById('pwaStatus');
  if (statusEl) {
    statusEl.textContent = offline ? 'Offline ready' : updateReady ? 'Update ready' : 'Online · saved locally';
    statusEl.dataset.pwaState = offline ? 'offline' : updateReady ? 'update' : 'online';
  }
}

export function bindPwaUi() {
  if (typeof window === 'undefined') return;
  offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (!bound) {
    bound = true;
    window.addEventListener('online', () => { offline = false; syncPwaIndicators(); });
    window.addEventListener('offline', () => { offline = true; syncPwaIndicators(); });
  }
  syncPwaIndicators();
}

function watchWorker(worker) {
  if (!worker) return;
  const check = () => {
    if (worker.state === 'installed' && navigator.serviceWorker?.controller) {
      waitingWorker = worker;
      updateReady = true;
      syncPwaIndicators();
      window.dispatchEvent(new CustomEvent(PWA_UPDATE_EVENT));
    }
  };
  worker.addEventListener('statechange', check);
  check();
}

export async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const swUrl = new URL('../sw.js', import.meta.url);
    const scope = new URL('../', import.meta.url);
    registration = await navigator.serviceWorker.register(swUrl, { scope });
    if (registration.waiting && navigator.serviceWorker.controller) {
      waitingWorker = registration.waiting;
      updateReady = true;
      syncPwaIndicators();
    }
    watchWorker(registration.installing);
    registration.addEventListener('updatefound', () => watchWorker(registration.installing));
    return registration;
  } catch {
    // Offline/file URLs or blocked storage simply skip service-worker setup.
    return null;
  }
}

export async function requestPersistentStorage() {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    persistenceGranted = false;
    return false;
  }
  if (persistencePromise) return persistencePromise;
  persistencePromise = (async () => {
    try {
      if (navigator.storage.persisted) {
        const already = await navigator.storage.persisted();
        if (already) { persistenceGranted = true; return true; }
      }
      if (navigator.storage.persist) {
        persistenceGranted = await navigator.storage.persist();
        return persistenceGranted;
      }
    } catch {
      // Ignore unsupported or denied persistence requests.
    }
    persistenceGranted = false;
    return false;
  })();
  return persistencePromise;
}

export function persistenceLabel(granted) {
  if (granted === true) return 'Persistent storage granted — the browser will not clear this practice data automatically. Still download a backup regularly.';
  if (granted === false) return 'Persistent storage not granted — download a backup regularly to keep your practice data safe if browser storage is cleared.';
  return 'Checking persistent storage…';
}

export function activateUpdateAndReload() {
  if (typeof window === 'undefined') return;
  const worker = waitingWorker;
  if (!worker) { window.location.reload(); return; }
  let reloaded = false;
  const reload = () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  };
  navigator.serviceWorker?.addEventListener('controllerchange', reload, { once: true });
  worker.postMessage({ type: 'SKIP_WAITING' });
  setTimeout(reload, 1500);
}

export function initPwa() {
  bindPwaUi();
  registerServiceWorker();
  requestPersistentStorage();
}
