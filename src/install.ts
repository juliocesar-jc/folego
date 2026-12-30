import { useSyncExternalStore } from 'react'

/** O convite do navegador para instalar. Só vale uma vez, e só dentro de um toque. */
interface Offer extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
/** `ask`: um botão instala. `iphone` e `menu`: só a pessoa consegue, e o app mostra onde. */
export type Install = 'done' | 'ask' | 'iphone' | 'menu'

const LATER = 'folego:instalar-depois'
let offer: Offer | null = null
let done = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

const inside = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** O iPad se apresenta como um Mac; os dedos entregam. */
export const isApple = (agent: string, touches: number) => /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1)

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    // Sem isto, o Chrome mostra a faixa dele por cima do treino.
    e.preventDefault()
    offer = e as Offer
    tell()
  })
  addEventListener('appinstalled', () => {
    offer = null
    done = true
    tell()
  })
}

export const installState = (): Install =>
  done || inside() ? 'done' : offer ? 'ask' : isApple(navigator.userAgent, navigator.maxTouchPoints) ? 'iphone' : 'menu'

export async function install() {
  const now = offer
  if (!now) return
  offer = null
  await now.prompt()
  if ((await now.userChoice).outcome === 'accepted') done = true
  tell()
}

export const putOff = () => {
  try { localStorage.setItem(LATER, '1') } catch { /* Sem espaço, o convite volta outro dia. */ }
  tell()
}
/** Em Hoje, o convite só aparece no celular e some de vez com um "Agora não". */
export const inviting = () => {
  const how = installState()
  if (how !== 'ask' && how !== 'iphone') return false
  try { if (localStorage.getItem(LATER)) return false } catch { /* Segue convidando. */ }
  return matchMedia('(pointer: coarse)').matches
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useInstall = () => useSyncExternalStore(subscribe, installState)
export const useInviting = () => useSyncExternalStore(subscribe, inviting)
