import { Hono } from 'hono'
import type { AccountInfo } from '../shared/account.ts'
import { MONTH_CAP } from '../shared/coach.ts'
import { accountsReady, authFor, INVITE_COOKIE, whoIs, type Person } from './auth.ts'
import { coach, spentThisMonth, validRequest } from './coach.ts'
import { hash, type Env } from './env.ts'
import { push, remind } from './push.ts'
import { dropOldMessages, social, socialErase, socialExport } from './social.ts'
import { parseSync, sync } from './sync.ts'
import { videos } from './videos.ts'

export { remind }

const app = new Hono<{ Bindings: Env; Variables: { person: Person } }>().basePath('/api')

app.use('*', async (c, next) => {
  await next()
  c.header('cache-control', 'no-store')
})
app.route('/push', push)
app.route('/videos', videos)

/** Só os caminhos que o app usa: o resto da biblioteca de login fica fechado. */
const AUTH = ['POST /api/auth/sign-in/social', 'GET /api/auth/callback/google', 'POST /api/auth/sign-out']
app.on(['GET', 'POST'], '/auth/*', (c) => {
  if (!accountsReady(c.env) || !AUTH.includes(`${c.req.method} ${c.req.path}`)) return c.json({ error: 'não existe' }, 404)
  return authFor(c.env, new URL(c.req.url).origin).handler(c.req.raw)
})

app.get('/account', async (c) => {
  if (!accountsReady(c.env)) return c.json({ ready: false } satisfies AccountInfo)
  const person = await whoIs(c.env, c.req.raw)
  if (!person) return c.json({ ready: true, person: null, ai: null } satisfies AccountInfo)
  const ai = person.owner && c.env.ANTHROPIC_API_KEY ? { spent: await spentThisMonth(c.env.DB), cap: MONTH_CAP } : null
  return c.json({ ready: true, person, ai } satisfies AccountInfo)
})

/** O link do convite só guarda o código no navegador. Ele é gasto quando a conta é criada. */
app.get('/invite/:code', (c) => {
  const code = c.req.param('code')
  if (!/^[0-9a-f-]{36}$/.test(code)) return c.redirect('/')
  const secure = c.req.url.startsWith('https:') ? '; Secure' : ''
  c.header('set-cookie', `${INVITE_COOKIE}=${code}; Path=/api/auth; Max-Age=86400; HttpOnly; SameSite=Lax${secure}`)
  c.header('referrer-policy', 'no-referrer')
  return c.redirect('/?convite=1#/ajustes')
})

const signedIn = new Hono<{ Bindings: Env; Variables: { person: Person } }>()
signedIn.use('*', async (c, next) => {
  // Outro site não pode usar a sessão da pessoa para gravar ou apagar.
  if (c.req.method !== 'GET' && c.req.header('origin') !== new URL(c.req.url).origin) return c.json({ error: 'origem inválida' }, 403)
  const person = await whoIs(c.env, c.req.raw)
  if (!person) return c.json({ error: 'entre na conta' }, 401)
  c.set('person', person)
  return next()
})

signedIn.post('/sync', async (c) => {
  const body = await parseSync(c.req.raw)
  if (!body) return c.json({ error: 'dados inválidos' }, 400)
  const answer = await sync(c.env.DB, c.var.person.id, body.since, body.changes)
  return answer === 'full' ? c.json({ error: 'conta cheia' }, 507) : c.json(answer)
})

/** Tudo o que o servidor sabe sobre a pessoa. */
signedIn.get('/mine', async (c) => {
  const { id, name, email } = c.var.person
  const user = await c.env.DB.prepare('SELECT "createdAt" FROM "user" WHERE id = ?').bind(id).first<{ createdAt: string }>()
  const { results } = await c.env.DB.prepare('SELECT kind, id, updated, data FROM records WHERE user_id = ? ORDER BY seq').bind(id).all<{ data: string }>()
  c.header('content-disposition', 'attachment; filename="folego-conta.json"')
  return c.json({ app: 'folego-conta', name, email, since: user?.createdAt, social: await socialExport(c.env.DB, c.var.person), records: results.map((r) => ({ ...r, data: JSON.parse(r.data) as unknown })) })
})

signedIn.delete('/mine', async (c) => {
  const { id } = c.var.person
  // Apaga cada tabela por nome, sem depender só da exclusão em cascata.
  await c.env.DB.batch([
    ...socialErase(c.env.DB, id),
    c.env.DB.prepare('DELETE FROM records WHERE user_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM "session" WHERE "userId" = ?').bind(id),
    c.env.DB.prepare('DELETE FROM "account" WHERE "userId" = ?').bind(id),
    c.env.DB.prepare('DELETE FROM "user" WHERE id = ?').bind(id),
  ])
  return c.json({ ok: true })
})

const DAY = 86_400_000
signedIn.post('/invites', async (c) => {
  if (!c.var.person.owner) return c.json({ error: 'só o dono convida' }, 403)
  const code = crypto.randomUUID()
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM invites WHERE expires < ?').bind(Date.now() - 30 * DAY),
    c.env.DB.prepare('INSERT INTO invites (id, expires) VALUES (?, ?)').bind(await hash(code), Date.now() + 14 * DAY),
  ])
  return c.json({ link: `${new URL(c.req.url).origin}/api/invite/${code}` })
})

signedIn.post('/coach', async (c) => {
  if (!c.var.person.owner) return c.json({ problem: 'off' }, 403)
  const text = await c.req.text()
  if (text.length > 60_000) return c.json({ error: 'grande demais' }, 413)
  let body: unknown = null
  try {
    body = JSON.parse(text)
  } catch { /* cai na validação */ }
  if (!validRequest(body)) return c.json({ error: 'dados inválidos' }, 400)
  return c.json(await coach(c.env, body))
})
signedIn.route('/social', social)
app.route('/', signedIn)

export default {
  fetch: app.fetch,
  async scheduled(event, env) {
    const now = new Date(event.scheduledTime)
    // Uma vez por dia, de madrugada. Uma falha aqui não pode segurar os lembretes.
    if (now.getUTCHours() === 6 && now.getUTCMinutes() < 15) await dropOldMessages(env.DB, now.getTime()).catch((e) => console.error('falha na limpeza', e instanceof Error ? e.message : e))
    if (env.VAPID_PRIVATE_JWK) await remind(env, now)
  },
} satisfies ExportedHandler<Env>
