import { Hono } from 'hono'
import { TERMS_VERSION, type AccountInfo } from '../shared/account.ts'
import { accountsReady, authFor, dropUnfinished, INVITE_COOKIE, isOpen, whoIs, type Person } from './auth.ts'
import { contact, countLetters, dropOldLetters, letters } from './contact.ts'
import { hash, type Env } from './env.ts'
import { countErrors, dropOldErrors, errors, listErrors, serverError } from './errors.ts'
import { push, remind } from './push.ts'
import { dropOldSocial, social, socialErase, socialExport } from './social.ts'
import { parseSync, sync } from './sync.ts'
import { dropOldSearches, videos } from './videos.ts'

export { remind }

const app = new Hono<{ Bindings: Env; Variables: { person: Person } }>().basePath('/api')

app.use('*', async (c, next) => {
  await next()
  c.header('cache-control', 'no-store')
})
app.route('/push', push)
app.route('/videos', videos)
app.route('/contact', contact)
app.route('/errors', errors)

app.onError(async (e, c) => {
  await serverError(c.env, 'servidor', e)
  return c.json({ error: 'erro no servidor' }, 500)
})

/** Só os caminhos que o app usa: o resto da biblioteca de login fica fechado. */
const AUTH = ['POST /api/auth/sign-in/social', 'GET /api/auth/callback/google', 'POST /api/auth/sign-out']
app.on(['GET', 'POST'], '/auth/*', (c) => {
  if (!accountsReady(c.env) || !AUTH.includes(`${c.req.method} ${c.req.path}`)) return c.json({ error: 'não existe' }, 404)
  return authFor(c.env, new URL(c.req.url).origin).handler(c.req.raw)
})

app.get('/account', async (c) => {
  if (!accountsReady(c.env)) return c.json({ ready: false } satisfies AccountInfo)
  const person = await whoIs(c.env, c.req.raw, (cookie) => c.header('set-cookie', cookie, { append: true }))
  return c.json({
    ready: true, open: isOpen(c.env), by: c.env.CONTROLLER_NAME?.trim() || null, person,
    letters: person?.owner ? (await countLetters(c.env.DB)) + (await countErrors(c.env.DB)) : 0,
  } satisfies AccountInfo)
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
  const person = await whoIs(c.env, c.req.raw, (cookie) => c.header('set-cookie', cookie, { append: true }))
  if (!person) return c.json({ error: 'entre na conta' }, 401)
  c.set('person', person)
  return next()
})

/** Idade e textos: sem isto, a conta só serve para levar ou apagar o que já existe. */
signedIn.post('/agree', async (c) => {
  const body = await c.req.json<{ version?: unknown; adult?: unknown }>().catch(() => null)
  if (body?.version !== TERMS_VERSION || body.adult !== true) return c.json({ error: 'dados inválidos' }, 400)
  await c.env.DB.prepare('INSERT INTO agreements (user_id, version, at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET version = ?2, at = ?3').bind(c.var.person.id, TERMS_VERSION, Date.now()).run()
  return c.json({ ok: true })
})
signedIn.use('*', async (c, next) => (c.var.person.agreed || c.req.path === '/api/mine' ? next() : c.json({ error: 'falta aceitar' }, 409)))

signedIn.post('/sync', async (c) => {
  const body = await parseSync(c.req.raw)
  if (!body) return c.json({ error: 'dados inválidos' }, 400)
  const answer = await sync(c.env.DB, c.var.person.id, body.since, body.changes)
  return answer === 'full' ? c.json({ error: 'conta cheia' }, 507) : c.json(answer)
})

/** Tudo o que o servidor sabe sobre a pessoa. */
signedIn.get('/mine', async (c) => {
  const { id, name, email } = c.var.person
  const agreed = await c.env.DB.prepare('SELECT version, at FROM agreements WHERE user_id = ?').bind(id).first()
  const user = await c.env.DB.prepare('SELECT "createdAt" FROM "user" WHERE id = ?').bind(id).first<{ createdAt: string }>()
  const { results } = await c.env.DB.prepare('SELECT kind, id, updated, data FROM records WHERE user_id = ? ORDER BY seq').bind(id).all<{ data: string }>()
  const { results: sessions } = await c.env.DB.prepare('SELECT "createdAt", "expiresAt" FROM "session" WHERE "userId" = ?').bind(id).all()
  const google = await c.env.DB.prepare('SELECT "accountId" FROM "account" WHERE "userId" = ?').bind(id).first<{ accountId: string }>()
  const { results: devices } = await c.env.DB.prepare('SELECT state FROM devices WHERE user_id = ?').bind(id).all<{ state: string }>()
  c.header('content-disposition', 'attachment; filename="folego-conta.json"')
  return c.json({ app: 'folego-conta', name, email, googleId: google?.accountId, since: user?.createdAt, sessions, devices: devices.map((d) => JSON.parse(d.state) as unknown), agreed, social: await socialExport(c.env.DB, c.var.person), records: results.map((r) => ({ ...r, data: JSON.parse(r.data) as unknown })) })
})

/** Apaga cada tabela por nome, sem depender só da exclusão em cascata. */
const eraseAccount = (db: D1Database, id: string) => db.batch([
  ...socialErase(db, id),
  db.prepare('DELETE FROM records WHERE user_id = ?').bind(id),
  db.prepare('DELETE FROM agreements WHERE user_id = ?').bind(id),
  db.prepare('DELETE FROM "session" WHERE "userId" = ?').bind(id),
  db.prepare('DELETE FROM "account" WHERE "userId" = ?').bind(id),
  db.prepare('DELETE FROM "user" WHERE id = ?').bind(id),
])

signedIn.delete('/mine', async (c) => {
  await eraseAccount(c.env.DB, c.var.person.id)
  return c.json({ ok: true })
})

/** Para conta de menor de idade e para quem perdeu o acesso e pediu por escrito. */
signedIn.post('/erase', async (c) => {
  if (!c.var.person.owner) return c.json({ error: 'só o dono' }, 403)
  const { email } = (await c.req.json<{ email?: unknown }>().catch(() => null)) ?? {}
  const found = typeof email === 'string' ? await c.env.DB.prepare('SELECT id FROM "user" WHERE lower(email) = ?').bind(email.trim().toLowerCase()).first<{ id: string }>() : null
  if (!found || found.id === c.var.person.id) return c.json({ error: 'conta não existe' }, 404)
  await eraseAccount(c.env.DB, found.id)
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

/** O que quebrou no app, só para o dono. */
signedIn.get('/errors', async (c) => (c.var.person.owner ? c.json(await listErrors(c.env.DB)) : c.json({ error: 'só o dono lê' }, 403)))
signedIn.delete('/errors/:id', async (c) => {
  if (!c.var.person.owner) return c.json({ error: 'só o dono' }, 403)
  await c.env.DB.prepare('DELETE FROM app_errors WHERE id = ?').bind(c.req.param('id')).run()
  return c.json({ ok: true })
})
signedIn.route('/letters', letters)
signedIn.route('/social', social)
app.route('/', signedIn)

export default {
  fetch: app.fetch,
  async scheduled(event, env) {
    const now = new Date(event.scheduledTime)
    // Uma vez por dia, de madrugada. Uma falha aqui não pode segurar os lembretes.
    if (now.getUTCHours() === 6 && now.getUTCMinutes() < 5) await env.DB.batch([...dropOldSocial(env.DB, now.getTime()), ...dropOldLetters(env.DB, now.getTime()), ...dropOldSearches(env.DB, now), ...dropUnfinished(env, now.getTime()), ...dropOldErrors(env.DB, now.getTime())]).catch((e) => serverError(env, 'limpeza', e))
    if (env.VAPID_PRIVATE_JWK) await remind(env, now).catch((e) => serverError(env, 'lembretes', e))
  },
} satisfies ExportedHandler<Env>
