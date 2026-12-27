import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

/** Endereços depois do #: funcionam offline e o botão voltar do Android faz o esperado. */
const read = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)

/** As abas ficam vivas ao trocar: cada uma volta na altura em que foi deixada. */
export const TABS = ['', 'trilha', 'musicas', 'progresso', 'amigos', 'ajustes']
const isTab = (r: string[]) => TABS.includes(r[0] ?? '')
const placeOf = (r: string[]) => r.join('/')

let current: string[] | null = null
/** Lido só no primeiro uso: um texto compartilhado pode trocar o endereço antes. */
const route = () => (current ??= read())
let moves = 0
let going: 'open' | 'back' | null = null
/** A capa tocada na lista vira a capa grande da página, e volta para o lugar dela. */
let lifted: { path: string; cover: HTMLElement } | null = null
const heights = new Map<string, number>()
const listeners = new Set<() => void>()

function commit(next: string[], restore: boolean) {
  current = next
  flushSync(() => listeners.forEach((l) => l()))
  scrollTo({ top: restore ? heights.get(placeOf(next)) ?? 0 : 0, behavior: 'instant' })
}

/** De onde cada tela foi aberta: ao voltar, o foco do teclado continua do mesmo ponto. */
const openers: (Element | null)[] = []
const shown = (e: Element | null) => !!e && e !== document.body && e.checkVisibility()
function refocus(kind: 'tab' | 'open' | 'back') {
  if (kind === 'open') {
    // Uma tela que já escolheu onde pôr o foco, como a de busca, fica como está.
    if (shown(document.activeElement)) return
    const title = [...document.querySelectorAll('h1')].find(shown)
    title?.setAttribute('tabindex', '-1')
    title?.focus({ preventScroll: true })
  } else if (kind === 'back') {
    const from = openers.pop()
    if (from instanceof HTMLElement && shown(from)) from.focus({ preventScroll: true })
  }
}

function change() {
  const next = read()
  const kind = isTab(next) && isTab(route()) ? 'tab' : going ?? 'back'
  const restore = kind !== 'open'
  const home = going === 'open' ? null : lifted
  going = null
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  // Troca seca: sem capa para levar, dissolver uma tela na outra só mostra as duas ao mesmo tempo.
  const flies = kind !== 'tab' && lifted?.cover.isConnected
  if (!document.startViewTransition || still || !flies || document.visibilityState === 'hidden') {
    commit(next, restore)
    return refocus(kind)
  }
  document.documentElement.dataset.nav = kind
  const cover = lifted?.cover
  if (kind === 'open' && cover) cover.style.viewTransitionName = 'capa'
  const move = document.startViewTransition(() => {
    if (cover) cover.style.viewTransitionName = ''
    commit(next, restore)
    refocus(kind)
    if (home?.cover.isConnected && home.path !== placeOf(next) && isTab(next)) home.cover.style.viewTransitionName = 'capa'
  })
  // Um toque no meio da animação a encerra: ela nunca pode segurar a pessoa.
  move.ready.catch(() => undefined)
  move.finished.catch(() => undefined).finally(() => {
    if (home) {
      home.cover.style.viewTransitionName = ''
      if (lifted === home && isTab(next)) lifted = null
    }
  })
}

if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual'
  addEventListener('hashchange', change)
  addEventListener('scroll', () => heights.set(placeOf(route()), scrollY), { passive: true })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useRoute = (): string[] => useSyncExternalStore(subscribe, route)

/** `from` é o que foi tocado: se tiver uma capa, ela acompanha a troca de tela. */
export function go(path: string, from?: Element | null) {
  const next = `#/${path}`
  if (location.hash === next) return
  moves++
  going = 'open'
  openers.push(from ?? document.activeElement)
  const cover = from?.closest('.record, .song, .feature')?.querySelector<HTMLElement>('.cover')
  lifted = cover ? { path, cover } : lifted
  location.hash = `/${path}`
}

/** Troca a tela atual por outra: voltar leva para antes das duas, e não para um passo que já terminou. */
export function swap(path: string) {
  going = 'open'
  location.replace(`#/${path}`)
}

/** Volta uma tela; se o app foi aberto direto nela, vai para o início. */
export function back() {
  if (moves > 0) {
    moves--
    going = 'back'
    history.back()
  } else location.replace('#/')
}
