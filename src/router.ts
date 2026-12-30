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
/** Quantas telas foram abertas aqui. Recarregar a página não apaga o histórico, então também não zera a conta. */
const MOVES = 'folego:telas'
let moves = typeof sessionStorage === 'undefined' ? 0 : Number(sessionStorage.getItem(MOVES)) || 0
const count = (by: number) => {
  moves = Math.max(0, moves + by)
  try { sessionStorage.setItem(MOVES, String(moves)) } catch { /* Sem espaço, só vale até recarregar. */ }
}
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
  // Entre as abas, cada uma volta onde estava. Dentro da mesma, um toque abre do topo; só o voltar recupera a altura.
  const restore = kind === 'tab' ? going !== 'open' || next[0] !== route()[0] : kind !== 'open'
  const home = going === 'open' ? null : lifted
  // Voltar pelo aparelho também desconta: senão o botão da tela sairia do app.
  if (!going) count(-1)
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
  // Um link comum é ida, e não volta: precisa contar como os botões.
  document.addEventListener('click', (e) => {
    const link = e.target instanceof Element ? e.target.closest('a[href^="#/"]') : null
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    go(link.getAttribute('href')!.slice(2))
  })
  addEventListener('scroll', () => heights.set(placeOf(route()), scrollY), { passive: true })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}
export const useRoute = (): string[] => useSyncExternalStore(subscribe, route)

/** Janelas abertas sobre a tela. O voltar do aparelho fecha a janela, e não a tela embaixo dela. */
const sheets: (() => void)[] = []
let leaving = false
const lifts = () => !!(history.state as { sheet?: boolean } | null)?.sheet

/** Avisa que uma janela abriu. Devolve o que chamar quando ela fechar. */
export function overlay(close: () => void): () => void {
  if (!lifts()) history.pushState({ ...(history.state as object | null), sheet: true }, '')
  sheets.push(close)
  return () => {
    const at = sheets.indexOf(close)
    if (at >= 0) sheets.splice(at, 1)
    // Espera um instante: outra janela pode abrir no lugar desta.
    setTimeout(() => { if (!sheets.length && lifts() && !leaving) history.back() })
  }
}
if (typeof window !== 'undefined') {
  addEventListener('popstate', () => {
    leaving = false
    if (lifts()) {
      // Um degrau de janela que já fechou: passa direto por ele.
      if (!sheets.length) history.back()
    } else sheets.at(-1)?.()
  })
}
/** Sai do degrau da janela antes de trocar de tela. */
const landed = (then: () => void) => {
  if (!lifts()) return then()
  leaving = true
  addEventListener('popstate', then, { once: true })
  history.back()
}

/** `from` é o que foi tocado: se tiver uma capa, ela acompanha a troca de tela. */
export function go(path: string, from?: Element | null) {
  const next = `#/${path}`
  if (location.hash === next) return
  count(1)
  going = 'open'
  if (!isTab(path.split('/'))) openers.push(from ?? document.activeElement)
  const cover = from?.closest('.record, .song, .feature')?.querySelector<HTMLElement>('.cover')
  lifted = cover ? { path, cover } : lifted
  landed(() => { location.hash = `/${path}` })
}

/** Troca a tela atual por outra: voltar leva para antes das duas, e não para um passo que já terminou. */
export function swap(path: string) {
  landed(() => {
    going = 'open'
    location.replace(`#/${path}`)
  })
}

/** Fecha os `steps` passos da tela atual e abre outra no lugar: voltar dali não passa por eles de novo. */
export function leap(path: string, steps: number) {
  if (steps < 2 || moves < steps - 1) return swap(path)
  count(1 - steps)
  going = 'back'
  addEventListener('hashchange', () => swap(path), { once: true })
  history.go(1 - steps)
}

/** A tela de cima, para quem chegou por um link direto. */
export function above([page = '', id = '', mode]: string[]): string {
  if (page === 'musica') return mode ? `musica/${id}` : 'musicas'
  if (page === 'conhecida' || page === 'roteiro') return 'musicas'
  if (page === 'adicionar') return id === 'editor' && mode ? `musica/${mode}` : id ? 'adicionar' : 'musicas'
  if (page === 'licao' || page === 'tema') return 'trilha'
  if (page === 'conversa') return 'amigos'
  if (page === 'privacidade' || page === 'termos' || page === 'creditos' || page === 'recados') return 'ajustes'
  if (page === 'contato') return id ? 'privacidade' : 'ajustes'
  if (page === 'microfone') return id ? 'microfone' : 'ajustes'
  return ''
}

/** Volta uma tela, ou `steps` passos da mesma tela. */
export function back(steps: unknown = 1) {
  const n = typeof steps === 'number' ? steps : 1
  if (moves >= n) {
    count(-n)
    going = 'back'
    leaving = lifts()
    history.go(leaving ? -n - 1 : -n)
  } else location.replace(`#/${above(route())}`)
}
