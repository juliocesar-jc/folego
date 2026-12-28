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

// O que é grande fica guardado na primeira vez que aparece, e não na instalação. Os mais antigos saem quando a lista passa do limite.
const LATER: { name: string; keep: number; mine: (path: string) => boolean }[] = [
  { name: 'folego-modelos', keep: 8, mine: (p) => p.endsWith('.glb') },
  { name: 'folego-arte', keep: 700, mine: (p) => p.startsWith('/arte/') },
  { name: 'folego-som', keep: 8, mine: (p) => p.startsWith('/som/') },
  { name: 'folego-vitrine', keep: 220, mine: (p) => p.startsWith('/vitrine/') },
]
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return
  const shelf = LATER.find((l) => l.mine(url.pathname))
  if (!shelf) return
  e.respondWith((async () => {
    const cache = await caches.open(shelf.name)
    const hit = await cache.match(e.request)
    if (hit) return hit
    const res = await fetch(e.request)
    if (res.ok) {
      const copy = res.clone()
      e.waitUntil((async () => {
        await cache.put(e.request, copy)
        const old = await cache.keys()
        await Promise.all(old.slice(0, Math.max(0, old.length - shelf.keep)).map((k) => cache.delete(k)))
      })().catch(() => {}))
    }
    return res
  })())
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
