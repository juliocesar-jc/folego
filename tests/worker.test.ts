import { afterEach, expect, test, vi } from 'vitest'
import worker, { remind } from '../worker/index.ts'
import { PER_TURN } from '../worker/push.ts'
import { network } from '../worker/quota.ts'
import { decode, encode, encrypt, publicKey } from '../worker/webpush.ts'
import { makeD1 } from './d1.ts'

const COLUMNS = ['id', 'origin', 'subscription', 'state', 'last_day', 'last_summary', 'ignored', 'snooze_day', 'last_test']
/** O banco de verdade, com estes aparelhos. */
async function dbWith(rows: Record<string, unknown>[]) {
  const DB = makeD1()
  for (const r of rows) await DB.prepare(`INSERT INTO devices (${COLUMNS.join(', ')}, updated_at) VALUES (${COLUMNS.map(() => '?').join(', ')}, 0)`).bind(...COLUMNS.map((c) => r[c] ?? null)).run()
  return DB
}
const all = async (DB: D1Database) => (await DB.prepare('SELECT * FROM devices ORDER BY id').all<Record<string, unknown>>()).results

const b64 = (b: ArrayBuffer | Uint8Array<ArrayBuffer>) => Buffer.from(b as Uint8Array).toString('base64url')

async function setup(day: { trained?: string[] } = {}) {
  const vapid = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const { kty, crv, x, y, d } = (await crypto.subtle.exportKey('jwk', vapid.privateKey)) as JsonWebKey
  const jwk = JSON.stringify({ alg: 'ES256', kty, crv, x, y, d })
  const client = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const row = {
    id: 'a', origin: 'https://exemplo.test', last_day: null, last_summary: '2026-12-21', ignored: 0, snooze_day: null, last_test: 0,
    subscription: JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/x',
      keys: { p256dh: b64((await crypto.subtle.exportKey('raw', client.publicKey)) as ArrayBuffer), auth: b64(crypto.getRandomValues(new Uint8Array(16))) },
    }),
    state: JSON.stringify({ zone: 'America/Sao_Paulo', time: '19:00', days: [1, 2, 3, 4, 5], goal: 5, minutes: 15, trained: [], pauses: [], focus: null, ...day }),
  }
  return { jwk, vapid, row }
}

const EVENING = new Date('2026-12-24T19:00:00-03:00')
afterEach(() => vi.unstubAllGlobals())

test('envia cifrado e assinado, e anota o dia', async () => {
  const { jwk, vapid, row } = await setup()
  const push = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', push)
  const DB = await dbWith([row])
  expect(await remind({ DB, VAPID_PRIVATE_JWK: jwk }, EVENING)).toBe(1)

  const [url, init] = push.mock.calls[0]!
  expect(url).toBe('https://fcm.googleapis.com/fcm/send/x')
  const headers = new Headers(init.headers)
  expect(headers.get('content-encoding')).toBe('aes128gcm')
  expect(headers.get('ttl')).toBe('10800')
  const [head, claims, signature] = headers.get('authorization')!.match(/([\w-]+)\.([\w-]+)\.([\w-]+)/)!.slice(1) as [string, string, string]
  expect(JSON.parse(Buffer.from(claims, 'base64url').toString()).aud).toBe('https://fcm.googleapis.com')
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, vapid.publicKey, Buffer.from(signature, 'base64url'), Buffer.from(`${head}.${claims}`))).toBe(true)
  expect(headers.get('authorization')).toContain(publicKey(jwk))
  expect((await all(DB))[0]).toMatchObject({ last_day: '2026-12-24', last_summary: '2026-12-21', ignored: 1, snooze_day: null })
  // Na volta seguinte, ainda dentro da mesma hora, não repete.
  expect(await remind({ DB, VAPID_PRIVATE_JWK: jwk }, new Date(EVENING.getTime() + 300_000))).toBe(0)
})

test('aparelho que não existe mais é apagado', async () => {
  const { jwk, row } = await setup()
  vi.stubGlobal('fetch', async () => new Response(null, { status: 410 }))
  const DB = await dbWith([row])
  expect(await remind({ DB, VAPID_PRIVATE_JWK: jwk }, EVENING)).toBe(0)
  expect(await all(DB)).toEqual([])
})

test('quem já treinou não recebe nada', async () => {
  const { jwk, row } = await setup({ trained: ['2026-12-24'] })
  const push = vi.fn()
  vi.stubGlobal('fetch', push)
  expect(await remind({ DB: await dbWith([row]), VAPID_PRIVATE_JWK: jwk }, EVENING)).toBe(0)
  expect(push).not.toHaveBeenCalled()
})

test('com muita gente no mesmo horário, todos recebem em poucas voltas e ninguém recebe dois', async () => {
  const { jwk, row } = await setup()
  const state = JSON.parse(row.state) as object
  // Quem não treina às quintas vem primeiro na lista e não pode prender a fila.
  const free = Array.from({ length: 170 }, (_, i) => ({ ...row, id: `a${String(i).padStart(3, '0')}`, state: JSON.stringify({ ...state, days: [1] }) }))
  const busy = Array.from({ length: 70 }, (_, i) => ({ ...row, id: `b${i}` }))
  const early = { ...row, id: 'c', state: JSON.stringify({ ...state, zone: 'Asia/Tokyo' }) }
  const late = { ...row, id: 'd', last_day: '2026-12-24', snooze_day: '2026-12-24' }
  const push = vi.fn(async () => new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', push)
  const DB = await dbWith([...free, ...busy, early, late])
  const env = { DB, VAPID_PRIVATE_JWK: jwk }
  const turns: number[] = []
  for (let i = 0; i < 6; i++) turns.push(await remind(env, new Date(EVENING.getTime() + i * 300_000)))
  expect(Math.max(...turns)).toBeLessThanOrEqual(PER_TURN)
  expect(turns.reduce((a, b) => a + b)).toBe(70)
  expect((await all(DB)).filter((r) => r.last_day === '2026-12-24').map((r) => r.id)).toHaveLength(71)
  // Quem adiou recebe às 21h.
  expect(await remind(env, new Date('2026-12-24T21:05:00-03:00'))).toBe(1)
})

test('cadastrar aparelhos tem limite por rede, e quem já está cadastrado muda à vontade', async () => {
  const { jwk, row } = await setup()
  const env = { DB: makeD1(), VAPID_PRIVATE_JWK: jwk }
  const body = JSON.stringify({ subscription: JSON.parse(row.subscription), state: JSON.parse(row.state) })
  const send = async (id: string, ip: string, text = body) => (await worker.fetch(new Request('https://exemplo.test/api/push/subscribe', { method: 'POST', body: text, headers: { authorization: `Bearer ${id}`, 'cf-connecting-ip': ip } }), env, {} as ExecutionContext)).status
  const ids = Array.from({ length: 22 }, () => crypto.randomUUID() + crypto.randomUUID())
  const codes = []
  // A mesma rede com endereços diferentes conta junto.
  for (const [i, id] of ids.entries()) codes.push(await send(id, `2001:db8:1:2::${i + 1}`))
  expect(codes).toEqual([...Array(20).fill(200), 429, 429])
  expect(await send(ids[0]!, '2001:db8:1:2::1')).toBe(200)
  expect(await send(ids[21]!, '2001:db8:1:3::1')).toBe(200)
  expect(await send(ids[20]!, '198.51.100.7', `${body}${' '.repeat(9000)}`)).toBe(400)
  expect(await all(env.DB)).toHaveLength(21)
  expect(JSON.stringify((await env.DB.prepare('SELECT * FROM contact_quota').all()).results)).not.toMatch(/2001|198/)
  await env.DB.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 3000)
    INSERT INTO devices (id, origin, subscription, state, updated_at) SELECT 'x' || i, '', '{}', '{}', 0 FROM n`).run()
  expect(await send(ids[20]!, '198.51.100.8')).toBe(429)
  expect(await send(ids[0]!, '198.51.100.8')).toBe(200)
})

test('quando não cabe todo mundo na hora, quem ficou de fora vem primeiro no outro dia', async () => {
  const { jwk, row } = await setup()
  vi.stubGlobal('fetch', async () => new Response(null, { status: 201 }))
  const DB = await dbWith(Array.from({ length: 400 }, (_, i) => ({ ...row, id: `d${i}` })))
  const day = async (from: Date) => { for (let i = 0; i < 12; i++) await remind({ DB, VAPID_PRIVATE_JWK: jwk }, new Date(from.getTime() + i * 300_000)) }
  await day(new Date('2026-12-23T19:00:00-03:00'))
  const left = (await all(DB)).filter((r) => r.last_day === null).map((r) => r.id)
  expect(left).toHaveLength(400 - 12 * PER_TURN)
  await day(EVENING)
  const second = new Map((await all(DB)).map((r) => [r.id, r.last_day]))
  for (const id of left) expect(second.get(id)).toBe('2026-12-24')
})

test('o estado guardado tem só os campos conhecidos, no fuso oficial', async () => {
  const { jwk, row } = await setup()
  const env = { DB: await dbWith([]), VAPID_PRIVATE_JWK: jwk }
  const headers = { authorization: `Bearer ${crypto.randomUUID()}${crypto.randomUUID()}` }
  const go = async (path: string, method: string, body: unknown) => (await worker.fetch(new Request(`https://exemplo.test/api/push/${path}`, { method, headers, body: new Blob([JSON.stringify(body)]).stream(), duplex: 'half' } as RequestInit), env, {} as ExecutionContext)).status
  const state = JSON.parse(row.state) as object
  expect(await go('subscribe', 'POST', { subscription: { ...JSON.parse(row.subscription) as object, extra: 'x' }, state: { ...state, zone: 'aMeRiCa/sAo_PaUlO', extra: 'x' } })).toBe(200)
  expect(await go('state', 'PUT', { ...state, extra: 'x'.repeat(9000) })).toBe(400)
  expect(await go('state', 'PUT', { ...state, zone: '+01:23' })).toBe(400)
  expect(JSON.stringify(await all(env.DB))).not.toContain('extra')
  expect(JSON.parse((await all(env.DB))[0]!.state as string)).toMatchObject({ zone: 'America/Sao_Paulo' })
})

test('a rede de um endereço', () => {
  expect(network('203.0.113.9')).toBe('203.0.113.9')
  expect(network('2001:0DB8:1:2:3:4:5:6')).toBe('2001:db8:1:2')
  expect(network('2001:db8::1')).toBe('2001:db8:0:0')
  expect(network('::1')).toBe('0:0:0:0')
})

test('entrega a chave pública e recusa quem não se identifica', async () => {
  const { jwk } = await setup()
  const env = { DB: makeD1(), VAPID_PRIVATE_JWK: jwk }
  const get = (headers: Record<string, string>) => worker.fetch(new Request('https://exemplo.test/api/push/key', { headers }), env, {} as ExecutionContext)
  expect((await get({})).status).toBe(401)
  const ok = await get({ authorization: `Bearer ${crypto.randomUUID()}${crypto.randomUUID()}` })
  expect(await ok.json()).toEqual({ publicKey: publicKey(jwk) })
  expect(Buffer.from(publicKey(jwk), 'base64url')).toHaveLength(65)
})

test('a cifra bate com o exemplo oficial do RFC 8291', async () => {
  const text = 'When I grow up, I want to be a watermelon'
  const point = decode('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
  const pub = { kty: 'EC', crv: 'P-256', x: encode(point.slice(1, 33)), y: encode(point.slice(33)) }
  const alg = { name: 'ECDH', namedCurve: 'P-256' }
  const keys = {
    publicKey: await crypto.subtle.importKey('jwk', pub, alg, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...pub, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, alg, false, ['deriveBits']),
  }
  const target = {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  }
  expect(encode(await encrypt(text, target, { keys, salt: decode('DGv6ra1nlYgDCS1FRnbzlw') }))).toBe(
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  )
})
