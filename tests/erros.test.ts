import { afterEach, expect, test, vi } from 'vitest'
import { cleanMessage, cleanScreen, cleanStack } from '../shared/errors.ts'
import { tellOwner } from '../worker/contact.ts'
import { keepError, listErrors } from '../worker/errors.ts'
import type { Env } from '../worker/env.ts'
import worker from '../worker/index.ts'
import { sync } from '../worker/sync.ts'
import { makeD1 } from './d1.ts'

afterEach(() => vi.unstubAllGlobals())

const HOME = 'https://folego.exemplo'
const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as Uint8Array).toString('base64url')

/** Servidor com a dona e um aparelho dela que aceita avisos. */
async function withOwner() {
  const vapid = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const { kty, crv, x, y, d } = (await crypto.subtle.exportKey('jwk', vapid.privateKey)) as JsonWebKey
  const client = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const env: Env = { DB: makeD1(), VAPID_PRIVATE_JWK: JSON.stringify({ alg: 'ES256', kty, crv, x, y, d }), BETTER_AUTH_SECRET: 's', OWNER_EMAIL: 'dona@exemplo.test' }
  const subscription = JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: b64((await crypto.subtle.exportKey('raw', client.publicKey)) as ArrayBuffer), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } })
  await env.DB.prepare(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES ('dona', 'Dona', 'dona@exemplo.test', 1, 0, 0)`).run()
  await env.DB.prepare(`INSERT INTO devices (id, origin, subscription, state, updated_at, user_id) VALUES ('a', ?, ?, '{}', 0, 'dona')`).bind(HOME, subscription).run()
  const push = vi.fn(async () => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', push)
  return { env, push }
}

test('o erro sai do aparelho sem o que a pessoa escreveu', () => {
  expect(cleanMessage(`TypeError: Cannot read properties of undefined (reading 'midi')`)).toBe(`TypeError: Cannot read properties of undefined (reading 'midi')`)
  expect(cleanMessage(`SyntaxError: Unexpected token 'M', "Minha dor no peito" is not valid JSON`)).toBe(`SyntaxError: Unexpected token "…", "…" is not valid JSON`)
  expect(cleanMessage('falhou para ana@exemplo.test em https://x.test/#/conversa/123')).toBe('falhou para … em …')
  expect(cleanMessage(`TypeError: can't access property "midi", note is undefined`)).toBe(`TypeError: can't access property "midi", note is undefined`)
  for (const leak of [
    `can't access property "Asa Branca", x[y] is undefined`, `can't access property "midi", songs["Asa Branca"] is undefined`, `Can't find 'Asa Branca' here`,
    `bad "Joana d'Arc, Asa Branca" x`, `Unexpected token 'D', "Don't tell Asa Branca" is not valid JSON`, `Unexpected token 'e', "eu disse "tchau" Asa Branca" is not valid JSON`,
    `JSON Parse error: Unexpected identifier "Branca"`, 'falhou em /api/videos?q=asa%20Branca', `sem fim "Asa Branca`, '‘Asa Branca’ não achada', 'ruim `Asa Branca`',
  ]) expect(cleanMessage(leak)).not.toMatch(/Branca/)
  expect(cleanMessage('x'.repeat(900))).toHaveLength(200)
  expect(cleanStack(`TypeError: segredo da Ana\n    at Lista (https://x.test/assets/index-AbCd1234.js:1:200)\n    at https://x.test/assets/index-AbCd1234.js:1:300\n    at eval (Ana Maria)`)).toBe('Lista index-AbCd1234.js:1:200\nindex-AbCd1234.js:1:300')
  expect(cleanStack('Lista@https://x.test/assets/index-AbCd1234.js:1:200')).toBe('Lista index-AbCd1234.js:1:200')
  expect(cleanScreen('')).toBe('hoje')
})

test('erros iguais somam, os antigos cedem lugar e a dona é avisada uma vez por dia', async () => {
  const { env, push } = await withOwner()
  const at = Date.parse('2026-12-29T10:00:00Z')
  const e = (message: string, build = 'AbCd1234') => ({ screen: 'musica', message, stack: `at Capa (https://x.test/assets/index-${build}.js:1:20)` })
  await keepError(env, e('Error: um'), at)
  // Outra versão publicada, mesmo defeito.
  await keepError(env, e('Error: um', 'ZzZz9999'), at + 1000)
  await keepError(env, e('Error: dois'), at + 2000)
  expect(push).toHaveBeenCalledTimes(1)
  expect(await listErrors(env.DB)).toMatchObject([{ message: 'Error: dois', times: 1 }, { message: 'Error: um', times: 2, first_at: at, last_at: at + 1000 }])
  for (let i = 0; i < 205; i++) await keepError(env, e(`Error: número ${i}`), at + 3000 + i)
  const list = await listErrors(env.DB)
  expect(list).toHaveLength(200)
  expect(list.some((x) => x.message === 'Error: um')).toBe(false)
})

test('a porta dos erros confere a origem, o tamanho e o limite, e só a dona lê', async () => {
  const env: Env = { DB: makeD1(), BETTER_AUTH_SECRET: 's' }
  const go = async (body: unknown, init: RequestInit = {}, origin = HOME) => (await worker.fetch(new Request(`${HOME}/api/errors`, { method: 'POST', headers: { origin, 'cf-connecting-ip': '203.0.113.9' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), ...init }) as Request<unknown, IncomingRequestCfProperties>, env, {} as ExecutionContext)).status
  const good = { screen: 'musica', message: 'Error: x', stack: '' }
  expect(await go(good, {}, 'https://outro.exemplo')).toBe(403)
  for (const wrong of [null, {}, { ...good, message: 3 }, { ...good, message: ' ' }, { ...good, stack: 'x'.repeat(7000) }]) expect(await go(wrong)).toBe(400)
  for (let i = 0; i < 20; i++) expect(await go(good)).toBe(200)
  expect(await go(good)).toBe(429)
  expect(await go(undefined, { method: 'GET' })).toBe(401)
  expect(JSON.stringify((await env.DB.prepare('SELECT * FROM contact_quota').all()).results)).not.toContain('203.0')
})

test('denúncia avisa sempre, mesmo com recados comuns na fila', async () => {
  vi.useFakeTimers({ now: Date.parse('2026-12-29T10:00:00Z'), toFake: ['Date'] })
  try {
    const { env, push } = await withOwner()
    const letter = () => env.DB.prepare(`INSERT INTO contacts (id, at, kind, text) VALUES (?, 0, 'erro', 'texto')`).bind(crypto.randomUUID()).run()
    await letter()
    await tellOwner(env, 'Chegou um recado')
    await letter()
    await tellOwner(env, 'Chegou um recado')
    expect(push).toHaveBeenCalledTimes(1)
    await tellOwner(env, 'Chegou uma denúncia', true)
    expect(push).toHaveBeenCalledTimes(2)
    await tellOwner(env, 'Chegou uma denúncia', true)
    expect(push).toHaveBeenCalledTimes(3)
  } finally {
    vi.useRealTimers()
  }
})

test('uma conta só não enche o banco', async () => {
  const DB = makeD1()
  for (const id of ['ana', 'beto']) await DB.prepare(`INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") VALUES (?1, ?1, ?1, 1, 0, 0)`).bind(id).run()
  const big = 'x'.repeat(140_000)
  const songs = (from: number) => Array.from({ length: 5 }, (_, i) => ({ kind: 'song' as const, id: `m${from + i}`, updated: 1, data: { big } }))
  let full = 0
  for (let i = 0; i < 80 && !full; i++) if ((await sync(DB, 'ana', 1e9, songs(i * 5))) === 'full') full = i * 5
  expect(full * 140_000).toBeGreaterThan(19_000_000)
  expect(full * 140_000).toBeLessThanOrEqual(20_000_000)
  // Outra conta segue normal.
  expect(await sync(DB, 'beto', 0, songs(0))).not.toBe('full')
  // Cheia, a conta ainda reenvia, encurta e apaga; e o espaço liberado volta a servir.
  const [old] = songs(0)
  const change = (data: object, updated: number) => [{ ...old!, updated, data }]
  expect(await sync(DB, 'ana', 1e9, [old!])).not.toBe('full')
  expect(await sync(DB, 'ana', 1e9, change(old!.data as object, old!.updated + 1))).not.toBe('full')
  expect(await sync(DB, 'ana', 1e9, songs(500))).toBe('full')
  for (let i = 0; i < 5; i++) expect(await sync(DB, 'ana', 1e9, [{ ...songs(0)[i]!, updated: old!.updated + 2, data: { id: songs(0)[i]!.id, song: null } }])).not.toBe('full')
  expect(await sync(DB, 'ana', 1e9, songs(500))).not.toBe('full')
})
