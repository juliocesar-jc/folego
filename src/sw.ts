/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: { url: string; revision: string | null }[] }

// O app inteiro fica guardado: o treino funciona sem internet.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()
const page = createHandlerBoundToURL('/index.html')
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate' && !new URL(e.request.url).pathname.startsWith('/api/')) {
    e.respondWith(page({ request: e.request, event: e, url: new URL(e.request.url) }))
  }
})

interface Notice {
  kind: 'daily' | 'risk' | 'summary' | 'time'
  title: string
  body: string
}

self.addEventListener('push', (e) => {
  const n = (e.data?.json() ?? { kind: 'daily', title: 'Hora do treino', body: 'Seu treino está pronto.' }) as Notice
  const options: NotificationOptions & { actions: { action: string; title: string }[] } = {
    body: n.body, icon: '/icon-192.png', badge: '/badge-96.png', tag: 'treino', lang: 'pt-BR', data: { kind: n.kind },
    actions: n.kind === 'time' ? [{ action: 'settings', title: 'Mudar horário' }] : [{ action: 'train', title: 'Treinar' }, { action: 'snooze', title: 'Lembrar às 21h' }],
  }
  e.waitUntil(self.registration.showNotification(n.title, options))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  if (e.action === 'snooze') return e.waitUntil(snooze())
  const settings = e.action === 'settings' || e.notification.data?.kind === 'time'
  e.waitUntil(open(settings ? '/#/ajustes' : '/#/'))
})

/** O segredo do aparelho só existe na página, então ela o deixa neste cache para o adiamento funcionar com o app fechado. */
async function snooze() {
  const saved = await (await caches.open('folego-aparelho')).match('/aparelho')
  if (!saved) return open('/#/')
  await fetch('/api/push/snooze', { method: 'POST', headers: { authorization: `Bearer ${await saved.text()}` } })
}

async function open(url: string) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const w = windows[0]
  if (!w) return void (await self.clients.openWindow(url))
  await w.focus()
  // Quem já está com o app aberto pode estar no meio de um treino: não troca de tela.
}
