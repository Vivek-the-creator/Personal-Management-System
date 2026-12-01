// Doodo Service Worker — Offline App Shell, Safe Updates, Background Sync & Web Push

const SHELL_CACHE = "doodo-shell-v2";
const STATIC_CACHE = "doodo-static-v2";
const VALID_CACHES = new Set([SHELL_CACHE, STATIC_CACHE]);

const APP_SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/favicon.svg",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/badge-96.png",
];

// Install Event — Precache App Shell without forcing immediate takeover of active tabs
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
});

// Listen for explicit update activation from the app UI
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Activate Event — Clean up outdated caches and claim clients
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => !VALID_CACHES.has(name))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Fetch Event — Network-first for HTML navigations, Cache-first for hashed static assets, never cache /api/
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);

  // Only handle same-origin requests; never cache authenticated /api/ responses
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  // Navigation requests (SPA routes): Network-first with offline /index.html fallback
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put("/index.html", clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match("/index.html");
          return cached || Response.error();
        })
    );
    return;
  }

  // Static assets (JS/CSS/images/icons): Cache-first with background revalidation
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse.ok) {
              const clone = networkResponse.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (networkResponse.ok) {
          const clone = networkResponse.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      });
    })
  );
});

// Background Sync Event (Supported Chromium browsers)
self.addEventListener("sync", (event) => {
  if (event.tag === "doodo-sync") {
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: "TRIGGER_SYNC" });
        });
      })
    );
  }
});

// Push Event Listener — Displays notification even when app is closed
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {
    title: "Doodo",
    body: "You have an upcoming reminder.",
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    tag: "doodo-reminder",
    data: { url: "/calendar" },
  };

  try {
    const data = event.data.json();
    payload = {
      title: data.title || payload.title,
      body: data.body || payload.body,
      icon: data.icon || payload.icon,
      badge: data.badge || payload.badge,
      tag: data.tag || data.data?.eventId || payload.tag,
      data: {
        url: data.data?.url || "/calendar",
        eventId: data.data?.eventId,
        dateKey: data.data?.dateKey,
      },
    };
  } catch {
    payload.body = event.data.text() || payload.body;
  }

  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    data: payload.data,
    tag: payload.tag,
    renotify: true,
    vibrate: [100, 50, 100],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// Notification Click Event Listener — Focus existing window or open target URL
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || "/calendar";
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            await client.focus();
            if ("navigate" in client) {
              try {
                await client.navigate(targetUrl);
              } catch {
                client.postMessage({ type: "NOTIFICATION_NAVIGATE", url: rawUrl });
              }
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
