import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { AccountInfo } from '../shared/account.ts'
import type { Social } from '../shared/social.ts'
import type { Change, SyncAnswer } from '../shared/sync.ts'
import type { Env } from '../worker/env.ts'
import worker from '../worker/index.ts'
import { sync } from '../worker/sync.ts'
import { makeD1 } from './d1.ts'

const HOME = 'https://folego.exemplo.workers.dev'
let env: Env

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
/** Google de mentira: troca o código por uma identidade. */
function google(email: string, verified = true) {
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.startsWith('https://oauth2.googleapis.com/token')) throw new Error(`chamada inesperada: ${url}`)
    const claims = { iss: 'https://accounts.google.com', aud: 'cliente', sub: `id-${email}`, email, email_verified: verified, name: 'Pessoa', picture: 'https://foto.exemplo/x.png', exp: Date.now() / 1000 + 3600, iat: Date.now() / 1000 }
    return Response.json({ access_token: 'segredo-do-google', refresh_token: 'outro-segredo', id_token: `${b64({ alg: 'none' })}.${b64(claims)}.x`, expires_in: 3600, token_type: 'Bearer', scope: 'openid email profile' })
  })
}

class Browser {
  jar = new Map<string, string>()
  async go(path: string, init: { method?: string; body?: unknown; origin?: string | null } = {}) {
    const headers = new Headers({ cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), 'cf-connecting-ip': '203.0.113.9' })
    if (init.origin !== null) headers.set('origin', init.origin ?? HOME)
    if (init.body !== undefined) headers.set('content-type', 'application/json')
    const r = await worker.fetch(new Request(path.startsWith('http') ? path : HOME + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'), headers, ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    }) as Request<unknown, IncomingRequestCfProperties>, env, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext)
    for (const c of r.headers.getSetCookie()) {
      const [, name, value] = c.match(/^([^=]+)=([^;]*)/)!
      if (/max-age=0/i.test(c) || !value) this.jar.delete(name!)
      else this.jar.set(name!, value!)
    }
    return r
  }
  async login() {
    const start = await this.go('/api/auth/sign-in/social', { body: { provider: 'google', callbackURL: '/#/ajustes', errorCallbackURL: '/?conta=erro' } })
    const { url } = (await start.json()) as { url: string }
    const state = new URL(url).searchParams.get('state')
    return this.go(`/api/auth/callback/google?code=abc&state=${state}`, { origin: null })
  }
  info = async () => (await (await this.go('/api/account')).json()) as Extract<AccountInfo, { ready: true }>
  sync = async (since: number, changes: Change[] = []) => (await (await this.go('/api/sync', { body: { since, changes } })).json()) as SyncAnswer
}

beforeEach(() => {
  env = { DB: makeD1(), GOOGLE_CLIENT_ID: 'cliente', GOOGLE_CLIENT_SECRET: 'segredo', BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(), OWNER_EMAIL: 'Dona@exemplo.test' }
})
afterEach(() => vi.unstubAllGlobals())

const attempt = (id: string, score = 80): Change => ({ kind: 'attempt', id, updated: 1000, data: { id, score } })
const setting = (key: string, value: unknown, updated: number): Change => ({ kind: 'setting', id: key, updated, data: { key, value, updated } })

test('sem as chaves, o app sabe que não há conta', async () => {
  env = { DB: makeD1() }
  const b = new Browser()
  expect(await b.info()).toEqual({ ready: false })
  expect((await b.go('/api/auth/sign-in/social', { body: { provider: 'google' } })).status).toBe(404)
  expect((await b.go('/api/sync', { body: { since: 0, changes: [] } })).status).toBe(401)
})

test('a dona entra e o banco não guarda chaves do Google, foto nem endereço', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  expect((await b.info()).person).toBeNull()
  const back = await b.login()
  expect(back.headers.get('location')).toBe('/#/ajustes')
  expect((await b.info()).person).toMatchObject({ email: 'dona@exemplo.test', owner: true })
  for (const table of ['user', 'account', 'session']) {
    const { results } = await env.DB.prepare(`SELECT * FROM "${table}"`).all()
    expect(results).toHaveLength(1)
    expect(JSON.stringify(results)).not.toMatch(/segredo|foto\.exemplo|203\.0\.113/)
  }
  // Entrar de novo não traz as chaves de volta.
  await new Browser().login()
  expect(JSON.stringify((await env.DB.prepare('SELECT * FROM "account"').all()).results)).not.toContain('segredo')
  await b.go('/api/auth/sign-out', { body: {} })
  expect((await b.info()).person).toBeNull()
})

test('estranhos não entram; convite vale para uma pessoa só', async () => {
  google('estranho@exemplo.test')
  const refused = await new Browser().login()
  expect(refused.headers.get('location')).toMatch(/conta=erro.*error=/)
  expect((await env.DB.prepare('SELECT * FROM "user"').all()).results).toHaveLength(0)

  google('dona@exemplo.test')
  const owner = new Browser()
  await owner.login()
  const { link } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  expect(JSON.stringify((await env.DB.prepare('SELECT * FROM invites').all()).results)).not.toContain(link.split('/').at(-1))

  const [ana, beto] = [new Browser(), new Browser()]
  await ana.go(link)
  await beto.go(link)
  google('ana@exemplo.test')
  await ana.login()
  expect((await ana.info()).person).toMatchObject({ email: 'ana@exemplo.test', owner: false })
  expect((await ana.info()).ai).toBeNull()
  expect((await ana.go('/api/invites', { body: {} })).status).toBe(403)
  expect((await ana.go('/api/coach', { body: {} })).status).toBe(403)
  google('beto@exemplo.test')
  await beto.login()
  expect((await beto.info()).person).toBeNull()
})

test('e-mail não confirmado e convite vencido não entram', async () => {
  google('dona@exemplo.test', false)
  const b = new Browser()
  await b.login()
  expect((await b.info()).person).toBeNull()

  const code = crypto.randomUUID()
  const { hash } = await import('../worker/env.ts')
  await env.DB.prepare('INSERT INTO invites (id, expires) VALUES (?, ?)').bind(await hash(code), Date.now() - 1).run()
  google('ana@exemplo.test')
  const late = new Browser()
  await late.go(`/api/invite/${code}`)
  await late.login()
  expect((await late.info()).person).toBeNull()
})

test('dois aparelhos se encontram: treinos somam, ajustes ficam com a última mudança', async () => {
  google('dona@exemplo.test')
  const [phone, computer] = [new Browser(), new Browser()]
  await phone.login()
  await computer.login()
  const first = await phone.sync(0, [attempt('a'), attempt('b'), setting('harp', 'G', 5000)])
  expect(first.changes).toHaveLength(3)
  const second = await computer.sync(0, [attempt('c'), attempt('a', 0), setting('harp', 'C', 4000), setting('goal', 3, 1)])
  expect(second.changes.map((c) => c.id).toSorted()).toEqual(['a', 'b', 'c', 'goal', 'harp'])
  // O treino que já existia não é sobrescrito, e o ajuste mais antigo perde.
  expect(second.changes.find((c) => c.id === 'a')!.data).toMatchObject({ score: 80 })
  expect(second.changes.find((c) => c.id === 'harp')!.data).toMatchObject({ value: 'G' })
  const news = await phone.sync(first.cursor)
  expect(news.changes.map((c) => c.id).toSorted()).toEqual(['c', 'goal'])
  expect((await phone.sync(news.cursor)).changes).toEqual([])
})

test('pagina muitos registros e segura relógio adiantado', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  await b.login()
  for (let i = 0; i < 6; i++) await b.sync(1e9, Array.from({ length: 200 }, (_, j) => attempt(`${i}-${j}`)))
  const seen = new Set<string>()
  let cursor = 0
  for (let more = true, pages = 0; more; pages++) {
    expect(pages).toBeLessThan(4)
    const r = await b.sync(cursor)
    r.changes.forEach((c) => seen.add(c.id))
    ;({ cursor, more } = r)
  }
  expect(seen.size).toBe(1200)
  await sync(env.DB, (await b.info()).person!.id, 0, [setting('harp', 'A', 9e15)], 1_000_000)
  expect((await b.sync(cursor, [setting('harp', 'D', Date.now())])).changes.at(-1)!.data).toMatchObject({ value: 'D' })
})

test('músicas grandes chegam em várias viagens, sem faltar nenhuma', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  await b.login()
  for (let i = 0; i < 8; i++) await b.sync(1e9, [{ kind: 'song', id: `m${i}`, updated: 1, data: { id: `m${i}`, x: 'y'.repeat(120_000) } }])
  const seen: string[] = []
  let cursor = 0
  for (let more = true; more;) {
    const r = await b.sync(cursor)
    expect(JSON.stringify(r).length).toBeLessThan(400_000)
    seen.push(...r.changes.map((c) => c.id))
    ;({ cursor, more } = r)
  }
  expect(seen).toEqual(Array.from({ length: 8 }, (_, i) => `m${i}`))
})

test('uma conta não vê a outra, e outro site não usa a sessão', async () => {
  google('dona@exemplo.test')
  const owner = new Browser()
  await owner.login()
  await owner.sync(0, [attempt('segredo-da-dona')])
  const { link } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  const ana = new Browser()
  await ana.go(link)
  google('ana@exemplo.test')
  await ana.login()
  expect((await ana.sync(0)).changes).toEqual([])
  expect((await owner.go('/api/sync', { body: { since: 0, changes: [] }, origin: 'https://outro.exemplo' })).status).toBe(403)
  expect((await owner.go('/api/mine', { method: 'DELETE', origin: null })).status).toBe(403)
  for (const body of [{ since: -1, changes: [] }, { since: 0, changes: [{ ...attempt('x'), kind: 'recording' }] }, { since: 0, changes: Array(201).fill(attempt('x')) }, { since: 0, changes: [{ ...attempt('x'), data: { x: 'y'.repeat(200_000) } }] }]) {
    expect((await owner.go('/api/sync', { body })).status).toBe(400)
  }
})

test('baixar tudo e apagar a conta', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  await b.login()
  await b.sync(0, [attempt('a')])
  expect(await (await b.go('/api/mine')).json()).toMatchObject({ email: 'dona@exemplo.test', records: [{ kind: 'attempt', id: 'a' }] })
  expect((await b.go('/api/mine', { method: 'DELETE' })).status).toBe(200)
  for (const t of ['user', 'account', 'session', 'records']) expect((await env.DB.prepare(`SELECT * FROM "${t}"`).all()).results, t).toEqual([])
  expect((await b.info()).person).toBeNull()
})

/** Entra com um convite novo da dona e já cria o apelido. */
async function guest(owner: Browser, email: string, nick: string) {
  google('dona@exemplo.test')
  const { link } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  const b = new Browser()
  await b.go(link)
  google(email)
  await b.login()
  await b.go('/api/social/profile', { method: 'PUT', body: { nick } })
  return b
}
const social = async (b: Browser, path = '', body?: object, method?: string) => {
  const r = await b.go(`/api/social${path}`, { ...(body ? { body } : {}), ...(method ? { method } : {}) })
  return { status: r.status, ...((await r.json()) as Social) }
}
async function trio() {
  google('dona@exemplo.test')
  const owner = new Browser()
  await owner.login()
  await social(owner, '/profile', { nick: 'Dona' }, 'PUT')
  return { owner, ana: await guest(owner, 'ana@exemplo.test', 'Ana'), beto: await guest(owner, 'beto@exemplo.test', 'Beto') }
}
const befriend = async (a: Browser, b: Browser) => {
  await social(a, '/ask', { code: (await social(b)).profile!.code })
  const { asks } = await social(b)
  return social(b, '/answer', { pid: asks[0]!.pid, yes: true })
}
const post = (over: object = {}) => ({ week: '2026-12-21', days: 3, goal: 5, posts: [{ kind: 'musica', ref: 'ode', value: 2, at: Date.now() - 1000 }], ...over })

test('amigos: só depois de aceitar um vê o outro, e nada de nome ou e-mail', async () => {
  const { owner, ana, beto } = await trio()
  await social(ana, '/post', post())
  expect((await social(beto)).feed).toEqual([])
  await social(beto, '/ask', { code: (await social(ana)).profile!.code })
  expect((await social(beto)).friends).toEqual([])
  expect((await social(ana)).asks.map((a) => a.nick)).toEqual(['Beto'])
  const [ask] = (await social(ana)).asks
  // Quem não recebeu o pedido não pode aceitar.
  expect((await social(owner, '/answer', { pid: ask!.pid, yes: true })).status).toBe(404)
  await social(ana, '/answer', { pid: ask!.pid, yes: true })
  const seen = await social(beto)
  expect(seen.friends).toMatchObject([{ nick: 'Ana', week: '2026-12-21', days: 3, goal: 5 }])
  expect(seen.feed).toMatchObject([{ kind: 'musica', ref: 'ode', value: 2, who: 'Ana', claps: 0, clapped: false }])
  expect(JSON.stringify(seen)).not.toMatch(/exemplo\.test|Pessoa/)
  expect((await social(owner)).feed).toEqual([])
})

test('conquista repetida não duplica; aplauso só de amigo e uma vez', async () => {
  const { owner, ana, beto } = await trio()
  await befriend(ana, beto)
  await social(ana, '/post', post())
  const { feed } = await social(ana, '/post', post())
  expect(feed).toHaveLength(1)
  const id = feed[0]!.id
  await social(owner, '/clap', { id, on: true })
  await social(ana, '/clap', { id, on: true })
  await social(beto, '/clap', { id, on: true })
  expect((await social(beto, '/clap', { id, on: true })).feed[0]).toMatchObject({ claps: 1, clapped: true })
  expect((await social(ana)).feed[0]).toMatchObject({ claps: 1, clapped: false, who: null })
  expect((await social(beto, '/clap', { id, on: false })).feed[0]).toMatchObject({ claps: 0 })
})

test('esconder, desfazer, bloquear e trocar o link', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  await social(ana, '/post', post())
  await social(ana, '/profile', { nick: 'Ana', share: false }, 'PUT')
  expect(await social(beto)).toMatchObject({ feed: [], friends: [{ nick: 'Ana', week: null, days: 0 }] })
  await social(ana, '/profile', { nick: 'Ana', share: true }, 'PUT')
  const old = (await social(ana)).profile!.code
  await social(ana, '/code', {})
  const { pid } = (await social(ana)).friends[0]!
  await social(ana, '/leave', { pid, how: 'block' })
  expect(await social(beto)).toMatchObject({ friends: [], feed: [] })
  expect((await social(beto, '/ask', { code: old })).status).toBe(404)
  // O bloqueado recebe a resposta de sempre, e o pedido não chega.
  expect((await social(beto, '/ask', { code: (await social(ana)).profile!.code })).status).toBe(200)
  expect(await social(ana)).toMatchObject({ asks: [], blocked: [{ nick: 'Beto' }] })
  await social(ana, '/leave', { pid, how: 'unblock' })
  await befriend(beto, ana)
  expect((await social(ana)).friends).toHaveLength(1)
  await social(beto, '/leave', { pid: (await social(beto)).friends[0]!.pid, how: 'remove' })
  expect((await social(ana)).friends).toEqual([])
})

test('denúncia bloqueia, chega só à dona e pode fechar o perfil', async () => {
  const { owner, ana, beto } = await trio()
  await befriend(ana, beto)
  const { pid } = (await social(ana)).friends[0]!
  expect((await social(ana, '/leave', { pid, how: 'report', reason: 'texto livre' })).status).toBe(400)
  expect((await social(ana, '/leave', { pid, how: 'report', reason: 'apelido ofensivo' })).reports).toEqual([])
  const { reports } = await social(owner)
  expect(reports).toMatchObject([{ nick: 'Beto', reason: 'apelido ofensivo' }])
  expect((await social(ana, '/judge', { id: reports[0]!.id, close: true })).status).toBe(403)
  expect((await social(owner, '/judge', { id: reports[0]!.id, close: true })).reports).toEqual([])
  expect(await social(beto)).toMatchObject({ profile: null, closed: true })
  expect((await social(beto, '/profile', { nick: 'Outro' }, 'PUT')).status).toBe(403)
  expect((await social(beto, '/post', post())).status).toBe(403)
})

test('dados ruins, outra origem e quem não entrou são recusados', async () => {
  const { ana, beto } = await trio()
  for (const bad of [{ posts: [{ kind: 'musica', ref: 'minha-123', value: 2, at: 1 }] }, { posts: [{ kind: 'recado', ref: 'oi', value: 1, at: 1 }] }, { days: 9 }, { week: 'hoje' }, { goal: 0 }]) {
    expect((await social(ana, '/post', post(bad))).status).toBe(400)
  }
  expect((await social(ana, '/profile', { nick: '<b>' }, 'PUT')).status).toBe(400)
  expect((await social(ana, '/ask', { code: (await social(ana)).profile!.code })).status).toBe(400)
  const stranger = (await social(beto)).profile!
  expect((await social(ana, '/leave', { pid: stranger.code, how: 'block' })).status).toBe(404)
  expect((await ana.go('/api/social/post', { body: post(), origin: 'https://outro.exemplo' })).status).toBe(403)
  expect((await new Browser().go('/api/social')).status).toBe(401)
})

test('baixar traz a parte social, e apagar a conta ou o perfil não deixa rastro', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  await social(ana, '/post', post())
  await social(beto, '/clap', { id: (await social(beto)).feed[0]!.id, on: true })
  expect(await (await ana.go('/api/mine')).json()).toMatchObject({ social: { profile: { nick: 'Ana' }, friends: ['Beto'], posts: [{ ref: 'ode' }] } })
  expect(await social(beto, '/profile', {}, 'DELETE')).toMatchObject({ profile: null, closed: false })
  expect(await social(ana)).toMatchObject({ friends: [], feed: [{ claps: 0 }] })
  await ana.go('/api/mine', { method: 'DELETE' })
  const left = async (table: string) => (await env.DB.prepare(`SELECT * FROM ${table}`).all()).results.length
  expect([await left('social_profiles'), await left('social_links'), await left('social_posts'), await left('social_claps')]).toEqual([1, 0, 0, 0])
})
