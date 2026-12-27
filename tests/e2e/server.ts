import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'

// Sem tipos de propósito: os do servidor e os do navegador não convivem no mesmo projeto.
const load = (path: string) => import(path) as Promise<any>

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url).href)
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }

/** O app e o servidor de verdade, com Google e Anthropic de mentira. */
export async function startApp(port: number, email = 'dona@exemplo.test') {
  const real = globalThis.fetch
  const asked: Record<string, any>[] = []
  const state = { email, reply: 'ok', asked }
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
  globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (url.startsWith('https://oauth2.googleapis.com/token')) {
      const now = Math.floor(Date.now() / 1000)
      const claims = { iss: 'https://accounts.google.com', aud: 'cliente', sub: state.email, email: state.email, email_verified: true, name: 'Pessoa de Teste', exp: now + 3600, iat: now }
      return Response.json({ access_token: 'a', id_token: `${b64({ alg: 'none' })}.${b64(claims)}.x`, expires_in: 3600, token_type: 'Bearer' })
    }
    if (url.startsWith('https://api.anthropic.com/')) {
      asked.push(JSON.parse(String(init?.body)) as Record<string, any>)
      return Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [{ type: 'text', text: state.reply }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 2000, output_tokens: 600 } })
    }
    return real(input, init)
  }
  const { default: worker } = await load('../../worker/index.ts')
  const { makeD1 } = await load('../d1.ts')
  const env = { DB: makeD1(), GOOGLE_CLIENT_ID: 'cliente', GOOGLE_CLIENT_SECRET: 's', BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(), OWNER_EMAIL: 'dona@exemplo.test', ANTHROPIC_API_KEY: 'chave-de-teste' }
  const home = `http://localhost:${port}`
  const server: Server = createServer((req, res) => void (async () => {
    const path = new URL(req.url!, home).pathname
    if (!path.startsWith('/api/')) {
      const file = join(DIST, path)
      const found = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile() ? file : join(DIST, 'index.html')
      res.writeHead(200, { 'content-type': TYPES[extname(found)] ?? 'application/octet-stream' })
      return createReadStream(found).pipe(res)
    }
    const parts: Buffer[] = []
    for await (const p of req) parts.push(p as Buffer)
    const headers = new Headers(Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v] as [string, string]] : [])))
    const body = parts.length ? Buffer.concat(parts) : undefined
    const r = await worker.fetch(new Request(home + req.url, { method: req.method!, headers, ...(body ? { body } : {}) }) as never, env, { waitUntil() {}, passThroughOnException() {} } as never)
    const out: Record<string, string | string[]> = Object.fromEntries(r.headers)
    const cookies = r.headers.getSetCookie()
    if (cookies.length) out['set-cookie'] = cookies
    res.writeHead(r.status, out)
    res.end(Buffer.from(await r.arrayBuffer()))
  })().catch((e) => { console.error(e); res.writeHead(500); res.end() }))
  await new Promise<void>((ok) => server.listen(port, ok))
  return {
    home, env, state,
    stop: async () => {
      globalThis.fetch = real
      server.closeAllConnections()
      await new Promise((ok) => server.close(ok))
    },
  }
}

/** Tela do Google: aceita na hora. */
export const acceptGoogle = (page: Page, home: string) =>
  page.route('https://accounts.google.com/**', (route) => {
    const state = new URL(route.request().url()).searchParams.get('state')
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${home}/api/auth/callback/google?code=x&state=${state}`)})</script>` })
  })
