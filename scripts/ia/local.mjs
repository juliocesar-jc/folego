// Coach com IA só neste computador, para usar antes de publicar: sem conta Google e sem Cloudflare.
// Existe apenas no `npm run dev`, nunca na versão publicada. A chave fica em .dev.vars, que o Git ignora.
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'

const HOME = new URL('../../', import.meta.url)
const key = () => {
  const file = new URL('.dev.vars', HOME)
  return existsSync(file) ? readFileSync(file, 'utf8').match(/^ANTHROPIC_API_KEY\s*=\s*"?([^"\s]+)"?\s*$/m)?.[1] : undefined
}

/** O contador de gasto usa a mesma conta do servidor de verdade, em um arquivo daqui. */
function spending() {
  mkdirSync(new URL('.wrangler/', HOME), { recursive: true })
  const db = new DatabaseSync(new URL('.wrangler/ia-local.sqlite', HOME))
  db.exec('CREATE TABLE IF NOT EXISTS ai_usage (month TEXT PRIMARY KEY, spent INTEGER NOT NULL)')
  return {
    prepare: (sql) => ({
      bind: (...args) => ({
        run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
        first: async () => db.prepare(sql).get(...args) ?? null,
      }),
    }),
  }
}

/** Só a própria página, neste computador: outro site aberto no navegador não pode gastar por você. */
const fromHere = (req) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') && req.headers['sec-fetch-site'] === 'same-origin'

export function localCoach({ env = {} } = {}) {
  let db
  return {
    name: 'folego-ia-local',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/coach', (req, res, next) => void (async () => {
        const secret = env.ANTHROPIC_API_KEY ?? key()
        if (!secret) return next()
        const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)) }
        if (!fromHere(req)) return send(403, { problem: 'off' })
        const { coach, spentThisMonth, validRequest } = await import(new URL('worker/coach.ts', HOME).href)
        const { MONTH_CAP } = await import(new URL('shared/coach.ts', HOME).href)
        db ??= env.DB ?? spending()
        if (req.method === 'GET') return send(200, { spent: await spentThisMonth(db), cap: MONTH_CAP })
        if (req.method !== 'POST') return send(405, { error: 'método' })
        const parts = []
        let size = 0
        for await (const p of req) if ((size += p.length) <= 60_000) parts.push(p)
        if (size > 60_000) return send(413, { error: 'grande demais' })
        let body = null
        try { body = JSON.parse(Buffer.concat(parts).toString()) } catch { /* cai na validação */ }
        if (!validRequest(body)) return send(400, { error: 'dados inválidos' })
        send(200, await coach({ ...env, DB: db, ANTHROPIC_API_KEY: secret }, body))
      })().catch((e) => { console.error('ia local', e instanceof Error ? e.name : 'erro'); res.writeHead(500); res.end('{}') }))
    },
  }
}
