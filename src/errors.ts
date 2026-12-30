import { cleanMessage, cleanScreen, cleanStack } from '../shared/errors.ts'

/** Um defeito que se repete a cada quadro conta uma vez; vários diferentes também têm um fim. */
const MOST = 5
const told = new Set<string>()
/** Recusas esperadas do navegador e avisos sem defeito por trás. */
const NORMAL = ['AbortError', 'NotAllowedError']
const NOISE = /ResizeObserver loop|^Script error|Failed to fetch|Load failed|NetworkError/i

/** Conta ao servidor que algo quebrou: a tela, a mensagem limpa e o lugar no código. Nada diz quem é a pessoa. */
export function report(e: unknown): void {
  try {
    const error = e instanceof Error || e instanceof DOMException ? e : new Error(typeof e === 'string' ? e : 'sem descrição')
    const message = cleanMessage(`${error.name}: ${error.message}`)
    const stack = error.stack ?? ''
    if (!import.meta.env.PROD) return console.error(e)
    if (!navigator.onLine || told.size >= MOST || told.has(message)) return
    // Extensões do navegador quebram dentro da página, mas não são do app.
    if (NORMAL.includes(error.name) || NOISE.test(error.message) || /-extension:\/\//.test(stack)) return
    told.add(message)
    const screen = cleanScreen(location.hash.replace(/^#\/?/, '').split('/')[0] ?? '')
    void fetch('/api/errors', {
      // Sem o cookie da conta: nem no caminho o aviso leva quem é a pessoa.
      method: 'POST', credentials: 'omit', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ screen, message, stack: cleanStack(stack) }),
    }).catch(() => undefined)
  } catch { /* Contar um erro não pode criar outro. */ }
}

export function watchErrors(): void {
  addEventListener('error', (e) => e.error && report(e.error))
  addEventListener('unhandledrejection', (e) => report(e.reason))
}
