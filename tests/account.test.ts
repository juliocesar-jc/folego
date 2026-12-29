import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { TERMS_VERSION, type AccountInfo } from '../shared/account.ts'
import type { Letter } from '../shared/contact.ts'
import { MESSAGE_PAGE, MESSAGE_RATE, type Chat, type Social } from '../shared/social.ts'
import type { Change, SyncAnswer } from '../shared/sync.ts'
import type { Env } from '../worker/env.ts'
import { ACCOUNTS_LIMIT } from '../worker/auth.ts'
import worker from '../worker/index.ts'
import { TELL_AFTER } from '../worker/push.ts'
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
  agree = (body: object = { version: TERMS_VERSION, adult: true }) => this.go('/api/agree', { body })
  /** Entra e aceita os textos, como quase toda visita. */
  async login() {
    const back = await this.enter()
    if ((await this.info()).person) await this.agree()
    return back
  }
  async enter() {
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
  expect((await ana.go('/api/invites', { body: {} })).status).toBe(403)
  google('beto@exemplo.test')
  await beto.login()
  expect((await beto.info()).person).toBeNull()
})

test('nada sobe antes de confirmar a idade e aceitar os textos, mas dá para levar e apagar', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  await b.enter()
  expect((await b.info()).person).toMatchObject({ agreed: false })
  for (const [path, body] of [['/api/sync', { since: 0, changes: [] }], ['/api/social/profile', { nick: 'Dona', share: true }], ['/api/invites', {}]] as const) expect((await b.go(path, { body })).status, path).toBe(409)
  for (const wrong of [{ version: TERMS_VERSION }, { version: TERMS_VERSION, adult: false }, { version: '2020-01-01', adult: true }, {}]) expect((await b.agree(wrong)).status).toBe(400)
  expect((await b.go('/api/mine')).status).toBe(200)
  expect((await b.agree()).status).toBe(200)
  expect((await b.info()).person).toMatchObject({ agreed: true })
  expect(await (await b.go('/api/mine')).json()).toMatchObject({ agreed: { version: TERMS_VERSION } })
  // Texto novo pede aceite novo.
  await env.DB.prepare("UPDATE agreements SET version = '2020-01-01'").run()
  expect((await b.info()).person).toMatchObject({ agreed: false })
  expect((await b.go('/api/mine', { method: 'DELETE' })).status).toBe(200)
  expect((await env.DB.prepare('SELECT * FROM agreements').all()).results).toEqual([])
})

test('aberto, qualquer pessoa entra até acabar as vagas; sem o nome do responsável, não abre', async () => {
  env.SIGNUP = 'aberto'
  google('ana@exemplo.test')
  const early = new Browser()
  await early.login()
  expect(await early.info()).toMatchObject({ open: false, by: null, person: null })
  env.CONTROLLER_NAME = 'Pessoa Responsável'
  const ana = new Browser()
  await ana.login()
  expect(await ana.info()).toMatchObject({ open: true, by: 'Pessoa Responsável', person: { email: 'ana@exemplo.test', owner: false } })
  for (let i = 1; i < ACCOUNTS_LIMIT; i++) {
    await env.DB.prepare('INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES (?1, ?1, ?1, 1, 1, 1)').bind(`x${i}`).run()
    // O último só abriu o login e não aceitou os Termos: não ocupa vaga.
    if (i < ACCOUNTS_LIMIT - 1) await env.DB.prepare('INSERT INTO agreements (user_id, version, at) VALUES (?, ?, 1)').bind(`x${i}`, 'v').run()
  }
  google('carla@exemplo.test')
  expect((await new Browser().login()).headers.get('location')).not.toContain('sem_vaga')
  google('beto@exemplo.test')
  const late = await new Browser().login()
  expect(late.headers.get('location')).toContain('sem_vaga')
  // Quem já tem conta continua entrando.
  google('ana@exemplo.test')
  const again = new Browser()
  await again.login()
  expect((await again.info()).person).not.toBeNull()
})

test('qualquer pessoa manda recado; só o dono lê, e abuso para no limite', async () => {
  const someone = new Browser()
  const letter = { kind: 'dados', text: '  Quero apagar os meus dados.\u0000  ', reply: 'ana@exemplo.test' }
  expect((await someone.go('/api/contact', { body: letter })).status).toBe(200)
  for (const wrong of [{ ...letter, kind: 'toString' }, { ...letter, text: 'oi' }, { ...letter, text: 'x'.repeat(2001) }, { ...letter, reply: 'ana@x\nbcc: y' }, null]) expect((await someone.go('/api/contact', { body: wrong })).status).toBe(400)
  expect((await someone.go('/api/contact', { body: letter, origin: 'https://outro.exemplo' })).status).toBe(403)
  expect((await someone.go('/api/letters')).status).toBe(401)
  for (let i = 0; i < 4; i++) expect((await someone.go('/api/contact', { body: { kind: 'erro', text: `Erro número ${i} no app` } })).status).toBe(200)
  expect((await someone.go('/api/contact', { body: letter })).status).toBe(429)
  expect(JSON.stringify([(await env.DB.prepare('SELECT * FROM contacts').all()).results, (await env.DB.prepare('SELECT * FROM contact_quota').all()).results])).not.toContain('203.0.113')

  google('dona@exemplo.test')
  const owner = new Browser()
  await owner.login()
  expect((await owner.info()).letters).toBe(5)
  const list = (await (await owner.go('/api/letters')).json()) as Letter[]
  const mine = list.find((l) => l.kind === 'dados')!
  expect(mine).toMatchObject({ text: 'Quero apagar os meus dados.', reply: 'ana@exemplo.test' })
  await owner.go(`/api/letters/${mine.id}`, { method: 'DELETE' })
  expect((await owner.info()).letters).toBe(4)
  const { link } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  const ana = new Browser()
  await ana.go(link)
  google('ana@exemplo.test')
  await ana.login()
  expect((await ana.go('/api/letters')).status).toBe(403)
  expect((await ana.info()).letters).toBe(0)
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
  expect((await social(beto)).why).toBe('apelido ofensivo')
  expect((await social(beto, '/profile', { nick: 'Outro' }, 'PUT')).status).toBe(403)
  expect((await social(beto, '/post', post())).status).toBe(403)
})

test('a denúncia guarda a conversa, resiste à conta apagada e o fechado não volta limpo', async () => {
  const { owner, ana, beto } = await trio()
  await befriend(ana, beto)
  const pidOf = async (b: Browser) => (await social(b)).friends[0]!.pid
  await social(beto, '/say', { pid: await pidOf(beto), text: 'ofensa', key: crypto.randomUUID() })
  await social(ana, '/leave', { pid: await pidOf(ana), how: 'report', reason: 'mensagem ofensiva' })
  expect((await env.DB.prepare('SELECT * FROM social_messages').all()).results).toEqual([])
  const email = (await beto.info()).person!.email
  expect((await beto.go('/api/mine', { method: 'DELETE' })).status).toBe(200)
  const [report] = (await social(owner)).reports
  expect(report).toMatchObject({ nick: 'Beto', messages: [{ mine: 0, text: 'ofensa' }] })
  expect(JSON.stringify((await env.DB.prepare('SELECT * FROM social_cases').all()).results)).not.toContain(email)
  await social(owner, '/judge', { id: report!.id, close: true })

  const { link } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  google(email)
  const back = new Browser()
  await back.go(link)
  await back.login()
  expect((await social(back, '/profile', { nick: 'Novo' }, 'PUT')).status).toBe(403)
  expect((await social(ana, '/reopen', { email })).status).toBe(403)
  expect((await social(owner, '/reopen', { email })).status).toBe(200)
  expect((await social(back, '/profile', { nick: 'Novo' }, 'PUT')).status).toBe(200)

  // Denunciar de novo não apaga a prova, e fechar alcança a conta nova do mesmo e-mail.
  await befriend(ana, back)
  await social(back, '/say', { pid: await pidOf(back), text: 'de novo', key: crypto.randomUUID() })
  const again = await pidOf(ana)
  for (let i = 0; i < 2; i++) await social(ana, '/leave', { pid: again, how: 'report', reason: 'mensagem ofensiva' })
  const cases = (await social(owner)).reports
  expect(cases.map((r) => r.messages.length).toSorted()).toEqual([0, 1])
  expect((await owner.info()).person).not.toBeNull()
  await back.go('/api/mine', { method: 'DELETE' })
  const { link: other } = (await (await owner.go('/api/invites', { body: {} })).json()) as { link: string }
  const third = new Browser()
  await third.go(other)
  await third.login()
  await social(third, '/profile', { nick: 'Terceiro' }, 'PUT')
  await social(owner, '/judge', { id: cases.find((r) => r.messages.length)!.id, close: true })
  expect(await social(third)).toMatchObject({ closed: true, why: 'mensagem ofensiva', profile: null })
  // Fechado, ainda leva e apaga o que é seu.
  expect(JSON.stringify(await (await third.go('/api/mine')).json())).toContain('Terceiro')
  expect((await third.go('/api/social/profile', { method: 'DELETE', body: {} })).status).toBe(200)
  expect((await social(third, '/profile', { nick: 'Quarto' }, 'PUT')).status).toBe(403)

  // O dono apaga a conta de um menor, mas não a própria.
  expect((await ana.go('/api/erase', { body: { email } })).status).toBe(403)
  expect((await owner.go('/api/erase', { body: { email: 'dona@exemplo.test' } })).status).toBe(404)
  expect((await owner.go('/api/erase', { body: { email } })).status).toBe(200)
  expect((await third.info()).person).toBeNull()
})

test('a limpeza da madrugada cumpre os prazos prometidos e não toca em quem usa', async () => {
  google('dona@exemplo.test')
  const owner = new Browser()
  await owner.enter()
  env.SIGNUP = 'aberto'
  env.CONTROLLER_NAME = 'Pessoa'
  for (const [email, agrees] of [['usa@exemplo.test', true], ['parou@exemplo.test', false]] as const) {
    google(email)
    const b = new Browser()
    await (agrees ? b.login() : b.enter())
  }
  await new Browser().go('/api/contact', { body: { kind: 'erro', text: 'Um erro qualquer' } })
  const clean = (at: number) => worker.scheduled({ scheduledTime: at, cron: '', noRetry() {} }, env)
  const soon = new Date(Date.now() + 86_400_000).setUTCHours(6, 0, 0, 0)
  await clean(soon)
  const emails = async () => (await env.DB.prepare('SELECT email FROM "user" ORDER BY email').all<{ email: string }>()).results.map((r) => r.email)
  expect(await emails()).toHaveLength(3)
  expect((await env.DB.prepare('SELECT * FROM contact_quota').all()).results).toEqual([])
  await clean(soon + 8 * 86_400_000)
  expect(await emails()).toEqual(['dona@exemplo.test', 'usa@exemplo.test'])
  await clean(soon + 400 * 86_400_000)
  expect((await env.DB.prepare('SELECT * FROM contacts').all()).results).toEqual([])
  expect((await env.DB.prepare('SELECT * FROM "session"').all()).results).toEqual([])
})

test('usar o app renova os 60 dias da sessão', async () => {
  google('dona@exemplo.test')
  const b = new Browser()
  await b.login()
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 40 * 86_400_000 })
  try {
    // Quem volta com o app aberto pode sincronizar antes de perguntar pela conta: vale também aí.
    const r = await b.go('/api/social')
    expect(r.headers.getSetCookie().join()).toMatch(/session_token=.*Max-Age=5184000/i)
  } finally {
    vi.useRealTimers()
  }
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

const chat = async (b: Browser, path: 'chat' | 'say' | 'unsay', body: object) => {
  const r = await b.go(`/api/social/${path}`, { body })
  return { status: r.status, ...((await r.json()) as Chat & { error?: string }) }
}
const say = (b: Browser, pid: string, text: string, over: object = {}) => chat(b, 'say', { pid, text, key: crypto.randomUUID(), ...over })
const pidOf = async (b: Browser, nick: string) => (await social(b)).friends.find((f) => f.nick === nick)!.pid

test('mensagens: chegam ao amigo, contam como novas até abrir, e só quem mandou apaga', async () => {
  const { owner, ana, beto } = await trio()
  await befriend(ana, beto)
  await befriend(ana, owner)
  const [toBeto, toAna] = [await pidOf(ana, 'Beto'), await pidOf(beto, 'Ana')]
  await say(ana, toBeto, 'Oi, Beto!')
  await say(ana, toBeto, '', { song: 'ode' })
  expect((await social(beto)).friends[0]!.unread).toBe(2)
  expect((await social(ana)).friends.every((f) => f.unread === 0)).toBe(true)
  const seen = await chat(beto, 'chat', { pid: toAna })
  expect(seen).toMatchObject({ more: false, messages: [{ mine: false, text: 'Oi, Beto!', song: null }, { mine: false, text: '', song: 'ode' }] })
  expect((await social(beto)).friends[0]!.unread).toBe(0)
  // A dona também é amiga da Ana, mas não vê nada desta conversa.
  expect((await chat(owner, 'chat', { pid: await pidOf(owner, 'Ana') })).messages).toEqual([])
  const id = seen.messages[0]!.id
  expect((await chat(beto, 'unsay', { pid: toAna, id })).messages).toHaveLength(2)
  expect((await chat(ana, 'unsay', { pid: await pidOf(ana, 'Dona'), id })).messages).toHaveLength(0)
  expect((await chat(ana, 'unsay', { pid: toBeto, id })).messages).toHaveLength(1)
  expect((await chat(beto, 'chat', { pid: toAna })).messages).toMatchObject([{ song: 'ode' }])
})

test('mensagens: sem amizade não há conversa, e o fim dela apaga tudo', async () => {
  const { owner, ana, beto } = await trio()
  await befriend(ana, beto)
  const [toBeto, toAna] = [await pidOf(ana, 'Beto'), await pidOf(beto, 'Ana')]
  expect((await say(owner, toBeto, 'oi')).status).toBe(404)
  expect((await chat(owner, 'chat', { pid: toBeto })).status).toBe(404)
  await say(ana, toBeto, 'oi')
  await say(beto, toAna, 'olá')
  await social(ana, '/leave', { pid: toBeto, how: 'block' })
  expect((await say(beto, toAna, 'por quê?')).status).toBe(404)
  expect((await env.DB.prepare('SELECT * FROM social_messages').all()).results).toEqual([])
  expect((await new Browser().go('/api/social/chat', { body: { pid: toAna } })).status).toBe(401)
  expect((await ana.go('/api/social/say', { body: { pid: toBeto }, origin: 'https://outro.exemplo' })).status).toBe(403)
})

test('mensagens: repetir o envio não duplica, dado ruim não entra e há um limite por minuto', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  const pid = await pidOf(ana, 'Beto')
  const key = crypto.randomUUID()
  await say(ana, pid, 'uma vez', { key })
  expect((await say(ana, pid, 'uma vez', { key })).messages).toHaveLength(1)
  for (const bad of [{ text: '   ' }, { text: 'x'.repeat(501) }, { text: 5 }, { key: 'x' }, { song: 'minha-123' }, { song: 7 }]) expect((await say(ana, pid, 'oi', bad)).status).toBe(400)
  expect((await chat(ana, 'chat', { pid, before: 'x' })).status).toBe(400)
  for (let i = 1; i < MESSAGE_RATE; i++) await say(ana, pid, `n${i}`)
  expect(await say(ana, pid, 'demais')).toMatchObject({ status: 429, error: 'devagar' })
  // A que já chegou pode ser repetida mesmo no limite: a resposta dela pode ter se perdido.
  expect((await say(ana, pid, 'uma vez', { key })).status).toBe(200)
})

test('mensagens: páginas antigas sem repetir nem pular, e a de um ano atrás some mesmo de quem parou de usar', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  const pid = await pidOf(ana, 'Beto')
  const ids = Object.fromEntries((await env.DB.prepare('SELECT nick, user_id FROM social_profiles').all<{ nick: string; user_id: string }>()).results.map((r) => [r.nick, r.user_id]))
  for (let i = 0; i < MESSAGE_PAGE + 20; i++) {
    const [from, to] = i % 3 ? [ids.Ana, ids.Beto] : [ids.Beto, ids.Ana]
    await env.DB.prepare('INSERT INTO social_messages (from_id, to_id, key, text, at) VALUES (?, ?, ?, ?, ?)').bind(from, to, String(i), String(i), i === 1 ? 5 : Date.now() - 1e6).run()
  }
  const end = await chat(ana, 'chat', { pid })
  const start = await chat(ana, 'chat', { pid, before: end.messages[0]!.id })
  expect([end.more, start.more]).toEqual([true, false])
  expect([...start.messages, ...end.messages].map((m) => m.text)).toEqual(Array.from({ length: MESSAGE_PAGE + 20 }, (_, i) => String(i)))
  const cron = (at: string) => worker.scheduled({ scheduledTime: Date.parse(at), cron: '', noRetry() {} }, env)
  const texts = async () => (await chat(ana, 'chat', { pid, before: end.messages[0]!.id })).messages.map((m) => m.text)
  await cron(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`)
  expect(await texts()).toContain('1')
  await cron(`${new Date().toISOString().slice(0, 10)}T06:00:00Z`)
  expect(await texts()).toEqual(start.messages.map((m) => m.text).filter((t) => t !== '1'))
})

test('mensagens: entram na cópia da conta e saem quando ela é apagada', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  await say(ana, await pidOf(ana, 'Beto'), 'oi')
  expect(await (await beto.go('/api/mine')).json()).toMatchObject({ social: { messages: [{ friend: 'Ana', way: 'recebida', text: 'oi' }] } })
  await beto.go('/api/mine', { method: 'DELETE' })
  expect((await env.DB.prepare('SELECT * FROM social_messages').all()).results).toEqual([])
})

test('aviso de mensagem: uma rajada dá um só, e um aviso perdido não cala os próximos', async () => {
  const { ana, beto } = await trio()
  await befriend(ana, beto)
  const { privateKey } = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])) as CryptoKeyPair
  const { kty, crv, x, y, d } = (await crypto.subtle.exportKey('jwk', privateKey)) as JsonWebKey
  env.VAPID_PRIVATE_JWK = JSON.stringify({ alg: 'ES256', kty, crv, x, y, d })
  const client = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const raw = Buffer.from((await crypto.subtle.exportKey('raw', client.publicKey)) as ArrayBuffer).toString('base64url')
  const device = crypto.randomUUID() + crypto.randomUUID()
  const id = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(device))).toString('hex')
  expect((await social(beto, '/notify', { device })).status).toBe(404)
  await env.DB.prepare('INSERT INTO devices (id, origin, subscription, state, updated_at) VALUES (?, ?, ?, ?, 0)')
    .bind(id, HOME, JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: raw, auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url') } }), '{}').run()

  const sent = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', sent)
  const [toBeto, toAna] = [await pidOf(ana, 'Beto'), await pidOf(beto, 'Ana')]
  vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] })
  const later = async () => {
    await vi.advanceTimersByTimeAsync(TELL_AFTER)
    // A cifra do aviso roda fora desta fila; um instante de verdade basta para ela terminar.
    for (const end = performance.now() + 150; performance.now() < end;) await new Promise((ok) => setImmediate(ok))
    return sent.mock.calls.length
  }
  try {
    await say(ana, toBeto, 'antes de ligar')
    expect(await later()).toBe(0)
    await chat(beto, 'chat', { pid: toAna })
    expect((await social(beto, '/notify', { device })).status).toBe(200)
    await say(ana, toBeto, 'segredo')
    await say(ana, toBeto, 'outra')
    expect(await later()).toBe(1)
    const headers = new Headers(sent.mock.calls[0]![1].headers)
    expect([headers.get('topic'), headers.get('ttl')]).toEqual([toAna.replaceAll('-', ''), '86400'])
    // Meia hora sem abrir: avisa de novo. Apagar e mandar outra não burla o intervalo.
    await env.DB.prepare('UPDATE social_links SET told = told - 1900000 WHERE told > 0').run()
    const { messages } = await say(ana, toBeto, 'ainda aí?')
    expect(await later()).toBe(2)
    await chat(ana, 'unsay', { pid: toBeto, id: messages.at(-1)!.id })
    await say(ana, toBeto, 'oi?')
    expect(await later()).toBe(2)
    // Ao vivo: a primeira é lida e a segunda chega antes de o aviso da primeira acordar.
    await chat(beto, 'chat', { pid: toAna })
    await say(ana, toBeto, 'uma')
    await chat(beto, 'chat', { pid: toAna })
    await vi.advanceTimersByTimeAsync(4000)
    await say(ana, toBeto, 'duas')
    await vi.advanceTimersByTimeAsync(TELL_AFTER - 4000)
    await chat(beto, 'chat', { pid: toAna })
    expect(await later()).toBe(2)
    // Apagada antes do aviso: a corrigida avisa normalmente.
    const wrong = await say(ana, toBeto, 'errda')
    await chat(ana, 'unsay', { pid: toBeto, id: wrong.messages.at(-1)!.id })
    expect(await later()).toBe(2)
    await say(ana, toBeto, 'certa')
    expect(await later()).toBe(3)
    // Lida logo depois de chegar: quem está com a conversa aberta não recebe aviso.
    await chat(beto, 'chat', { pid: toAna })
    await say(ana, toBeto, 'com a tela aberta')
    await chat(beto, 'chat', { pid: toAna })
    expect(await later()).toBe(3)
    await say(ana, toBeto, 'depois de fechar')
    expect(await later()).toBe(4)
    // Desligado, para.
    await chat(beto, 'chat', { pid: toAna })
    const off = (bearer: string) => worker.fetch(new Request(`${HOME}/api/push/messages`, { method: 'DELETE', headers: { authorization: `Bearer ${bearer}` } }) as Request<unknown, IncomingRequestCfProperties>, env, {} as ExecutionContext)
    await off(crypto.randomUUID() + crypto.randomUUID())
    expect((await env.DB.prepare('SELECT user_id FROM devices').first<{ user_id: string }>())!.user_id).toBeTruthy()
    // Sem conta nenhuma, só com o segredo do aparelho.
    expect((await off(device)).status).toBe(200)
    await say(ana, toBeto, 'sem aviso')
    expect(await later()).toBe(4)
  } finally {
    vi.useRealTimers()
  }
})
