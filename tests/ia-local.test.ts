import { expect, it, vi } from 'vitest'
import { localCoach } from '../scripts/ia/local.mjs'

/** Monta o servidor local e devolve uma função que pede a ele. */
function serve(env: Record<string, unknown>) {
  let handler!: (req: unknown, res: unknown, next: () => void) => void
  const plugin = localCoach({ env }) as unknown as { apply: string; configureServer: (s: unknown) => void }
  plugin.configureServer({ middlewares: { use: (_: string, h: typeof handler) => { handler = h } } })
  const ask = (method: string, headers: Record<string, string>, body = '') => new Promise<{ status: number; body: string }>((ok) => {
    let status = 0
    handler({ method, headers, async *[Symbol.asyncIterator]() { yield Buffer.from(body) } }, { writeHead: (s: number) => { status = s }, end: (b: string) => ok({ status, body: b }) }, () => ok({ status: 0, body: 'passou' }))
  })
  return { plugin, ask }
}
const DB = { prepare: () => ({ bind: () => ({ first: async () => ({ spent: 20_000 }), run: async () => ({ meta: { changes: 1 } }) }) }) }
const home = { host: 'localhost:5173', 'sec-fetch-site': 'same-origin' }

it('só existe no computador de quem desenvolve e só atende a própria página', async () => {
  const { plugin, ask } = serve({ ANTHROPIC_API_KEY: 'chave-de-teste', DB })
  expect(plugin.apply).toBe('serve')
  const never = vi.fn()
  vi.stubGlobal('fetch', never)
  expect(JSON.parse((await ask('GET', home)).body)).toEqual({ spent: 0.02, cap: 10 })
  expect((await ask('GET', { ...home, 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  expect((await ask('POST', { host: 'localhost:5173' }, '{}')).status).toBe(403)
  expect((await ask('POST', { ...home, host: 'site-de-fora.test' }, '{}')).status).toBe(403)
  expect((await ask('POST', home, '{"kind":"outro"}')).status).toBe(400)
  expect(never).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})
