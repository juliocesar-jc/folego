import { afterEach, expect, test, vi } from 'vitest'
import worker, { remind } from '../worker/index.ts'
import { decode, encode, encrypt, publicKey } from '../worker/webpush.ts'

/** Banco mínimo: devolve os aparelhos dados e anota o que foi gravado. */
function fakeDb(rows: Record<string, unknown>[]) {
  const writes: { sql: string; args: unknown[] }[] = []
  const prepare = (sql: string) => {
    let args: unknown[] = []
    const q = {
      bind: (...a: unknown[]) => ((args = a), q),
      all: async () => ({ results: rows }),
      first: async () => rows[0] ?? null,
      run: async () => void writes.push({ sql, args }),
    }
    return q
  }
  return { DB: { prepare } as unknown as D1Database, writes }
}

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
  const { DB, writes } = fakeDb([row])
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
  expect(writes[0]!.args).toEqual(['2026-12-24', '2026-12-21', 1, 'a'])
})

test('aparelho que não existe mais é apagado', async () => {
  const { jwk, row } = await setup()
  vi.stubGlobal('fetch', async () => new Response(null, { status: 410 }))
  const { DB, writes } = fakeDb([row])
  expect(await remind({ DB, VAPID_PRIVATE_JWK: jwk }, EVENING)).toBe(0)
  expect(writes.at(-1)).toMatchObject({ sql: expect.stringContaining('DELETE'), args: ['a'] })
})

test('quem já treinou não recebe nada', async () => {
  const { jwk, row } = await setup({ trained: ['2026-12-24'] })
  const push = vi.fn()
  vi.stubGlobal('fetch', push)
  expect(await remind({ DB: fakeDb([row]).DB, VAPID_PRIVATE_JWK: jwk }, EVENING)).toBe(0)
  expect(push).not.toHaveBeenCalled()
})

test('entrega a chave pública e recusa quem não se identifica', async () => {
  const { jwk } = await setup()
  const env = { DB: fakeDb([]).DB, VAPID_PRIVATE_JWK: jwk }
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
