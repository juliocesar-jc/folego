import { soundsReady } from './bank.ts'

let context: AudioContext | null = null

/** De quanto em quanto tempo confere, e por quanto tempo o relógio pode ficar parado, em milissegundos. */
const CHECK = 400
const STUCK = 1100

/** Pausa pedida pela pessoa: ninguém religa o som por conta própria. */
let held = false
export const isHeld = () => held
export function hold(on: boolean) {
  held = on
  if (context) void (on ? context.suspend() : context.resume()).catch(() => undefined)
}

/** Alguns aparelhos informam um atraso de saída sem pé nem cabeça, e a contagem ficaria presa no primeiro número. */
export const latencyOf = (context: { outputLatency?: number }) => Math.min(0.6, Math.max(0, context.outputLatency || 0))

/** Desliga e liga o som. Chame de dentro de um toque: há aparelho que só religa assim. */
export function kick(context: AudioContext) {
  held = false
  void context.suspend().catch(() => undefined)
  void context.resume().catch(() => undefined)
}

/** Quanto esperar o navegador ligar o som antes de seguir sem a resposta dele. */
const RESUME = 2000

/**
 * O relógio do áudio manda na contagem, na banda e na nota. Uma ligação, um fone que troca ou a placa de som ocupada
 * podem pará-lo, às vezes com o navegador ainda dizendo que está tudo rodando. Sem isto, a tela esperaria para sempre.
 */
export function keepAlive(context: AudioContext, visible = () => document.visibilityState === 'visible'): () => void {
  let last = -1
  let since = performance.now()
  let waking = false
  const id = setInterval(() => {
    const now = performance.now()
    const moved = context.currentTime !== last
    last = context.currentTime
    if (moved || waking || held || !visible() || context.state === 'closed') return void (since = now)
    if (context.state === 'running' && now - since < STUCK) return
    since = now
    waking = true
    // Parado com cara de rodando: só desligar e ligar abre a saída de novo.
    const off = context.state === 'running' ? context.suspend() : Promise.resolve()
    // Sem um toque na tela, alguns navegadores deixam o pedido em aberto: não fica esperando por ele.
    void Promise.race([off.then(() => context.resume()), new Promise((ok) => setTimeout(ok, 2000))]).catch(() => undefined).finally(() => { waking = false })
  }, CHECK)
  return () => clearInterval(id)
}

type Session = 'playback' | 'play-and-record'
/** O microfone fica aberto entre os exercícios: enquanto ele estiver, o som não pode voltar a ser só de saída. */
let recording = false
/**
 * No iPhone, o som de uma página obedece à chave de silencioso, como um aviso qualquer. Dizer que é música resolve;
 * com o microfone aberto, precisa dizer que é música e gravação, senão ele não abre.
 */
export function soundFor(use: Session) {
  recording = use === 'play-and-record'
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session && session.type !== use) try { session.type = use } catch { /* Recusado: fica como estava. */ }
}

/** Um só contexto de áudio para o app inteiro. Chame a partir de um toque na tela. */
export async function getAudio(): Promise<AudioContext> {
  held = false
  if (!recording) soundFor('playback')
  if (!context) {
    context = new AudioContext({ latencyHint: 'interactive' })
    keepAlive(context)
  }
  // O pedido pode ficar em aberto para sempre. A tela segue, e o `keepAlive` continua tentando.
  if (context.state !== 'running') await Promise.race([context.resume(), new Promise((ok) => setTimeout(ok, RESUME))])
  await soundsReady()
  return context
}
