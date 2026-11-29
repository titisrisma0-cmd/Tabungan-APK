/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkOnly } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'

declare let self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()

// Precache static App Shell (JS, CSS, HTML, icons)
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// SECURITY: Never cache Supabase API, Auth, Storage, or Edge Function responses
registerRoute(
  ({ url }) =>
    url.hostname.endsWith('.supabase.co') ||
    url.pathname.startsWith('/rest/v1/') ||
    url.pathname.startsWith('/auth/v1/') ||
    url.pathname.startsWith('/functions/v1/') ||
    url.pathname.startsWith('/storage/v1/'),
  new NetworkOnly()
)

// Cache Google Fonts stylesheets/webfonts safely
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'tabungan-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 12,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
    ],
  })
)

// SPA Navigation fallback to precached index.html (allows offline screen inside app shell)
const navigationHandler = createHandlerBoundToURL('/index.html')
const navigationRoute = new NavigationRoute(navigationHandler, {
  denylist: [/^\/api\//, /^\/rest\//, /^\/auth\//],
})
registerRoute(navigationRoute)

// Web Push Notification listener
self.addEventListener('push', (event: PushEvent) => {
  let payload = {
    title: 'Tabungan-APK',
    body: 'Ada pembaruan tabungan liburanmu!',
    url: '/',
    tag: 'tabungan-apk-notif',
  }

  if (event.data) {
    try {
      const parsed = event.data.json()
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || parsed.message || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag,
      }
    } catch {
      const text = event.data.text()
      if (text) payload.body = text
    }
  }

  const options: NotificationOptions = {
    body: payload.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag,
    data: { url: payload.url },
  }

  event.waitUntil(self.registration.showNotification(payload.title, options))
})

// Notification click handler: focus or open app URL
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close()
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url || '/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus()
          if ('navigate' in client) {
            return (client as WindowClient).navigate(targetUrl)
          }
          return client
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    })
  )
})
