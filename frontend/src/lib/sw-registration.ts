type UpdateListener = (hasUpdate: boolean) => void;

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let waitingWorker: ServiceWorker | null = null;
const updateListeners = new Set<UpdateListener>();

function notifyUpdateListeners(hasUpdate: boolean) {
  updateListeners.forEach((listener) => listener(hasUpdate));
}

/**
 * Registers the single Doodo Service Worker (`/sw.js`) once per page load
 * and tracks waiting worker updates so the user can refresh safely.
 */
export function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }

  if (registrationPromise) return registrationPromise;

  registrationPromise = navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .then((reg) => {
      if (reg.waiting) {
        waitingWorker = reg.waiting;
        notifyUpdateListeners(true);
      }

      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        if (!newWorker) return;

        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            waitingWorker = newWorker;
            notifyUpdateListeners(true);
          }
        });
      });

      return reg;
    })
    .catch(() => null);

  return registrationPromise;
}

export function subscribeToSwUpdates(listener: UpdateListener): () => void {
  updateListeners.add(listener);
  if (waitingWorker) {
    listener(true);
  }
  return () => {
    updateListeners.delete(listener);
  };
}

export function applyServiceWorkerUpdate(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  if (waitingWorker) {
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!reloaded) {
        reloaded = true;
        window.location.reload();
      }
    });
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  } else {
    window.location.reload();
  }
}
