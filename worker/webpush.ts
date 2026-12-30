/** Envio de push pelo padrão: cifra RFC 8291 (aes128gcm) e identificação VAPID, RFC 8292. */
import type { Subscription } from './validate.ts'

type Bytes = Uint8Array<ArrayBuffer>
interface VapidKey { kty: string; crv: string; x: string; y: string; d: string }

const utf8 = (s: string) => new TextEncoder().encode(s) as Bytes
const RECORD = 4096
const P256 = { name: 'ECDH', namedCurve: 'P-256' }

export function decode(s: string): Bytes {
  return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}

export function encode(b: ArrayBuffer | Bytes): string {
  return btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function join(...parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

async function hkdf(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8))
}

/** Chave descartável e sal de cada mensagem. Só os testes escolhem os valores. */
export interface Once { keys: CryptoKeyPair; salt: Bytes }

const once = async (): Promise<Once> => ({
  keys: (await crypto.subtle.generateKey(P256, true, ['deriveBits'])) as CryptoKeyPair,
  salt: crypto.getRandomValues(new Uint8Array(16)),
})

export async function encrypt(text: string, target: Subscription['keys'], { keys, salt }: Once): Promise<Bytes> {
  const theirs = decode(target.p256dh)
  const ours = new Uint8Array((await crypto.subtle.exportKey('raw', keys.publicKey)) as ArrayBuffer)
  const publicKey = await crypto.subtle.importKey('raw', theirs, P256, false, [])
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: publicKey } as SubtleCryptoDeriveKeyAlgorithm, keys.privateKey, 256))
  const secret = await hkdf(shared, decode(target.auth), join(utf8('WebPush: info\0'), theirs, ours), 32)
  const key = await hkdf(secret, salt, utf8('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(secret, salt, utf8('Content-Encoding: nonce\0'), 12)

  // O byte 2 marca o fim do único bloco. A etiqueta de 16 bytes também conta no tamanho.
  const plain = join(utf8(text), new Uint8Array([2]))
  if (plain.length + 16 > RECORD - 103) throw new Error('aviso grande demais')
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt'])
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain))

  const size = new Uint8Array(4)
  new DataView(size.buffer).setUint32(0, RECORD)
  return join(salt, size, new Uint8Array([ours.length]), ours, sealed)
}

/** A chave pública sai da privada: assim só existe um segredo para configurar. */
export function publicKey(jwk: string): string {
  const { x, y } = JSON.parse(jwk) as VapidKey
  return encode(join(new Uint8Array([4]), decode(x), decode(y)))
}

/** A assinatura vale 12 horas para o mesmo serviço de push: reaproveitar poupa o processamento curto do plano grátis. */
const signed = new Map<string, { at: number; header: string }>()
const REUSE = 6 * 3_600_000

async function authorization(jwk: string, endpoint: string, contact: string, now: number): Promise<string> {
  const aud = new URL(endpoint).origin
  const id = `${aud} ${contact} ${jwk}`
  const before = signed.get(id)
  if (before && now >= before.at && now < before.at + REUSE) return before.header
  const { kty, crv, x, y, d } = JSON.parse(jwk) as VapidKey
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' }
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, algorithm, false, ['sign'])
  const part = (o: object) => encode(utf8(JSON.stringify(o)))
  const claims = { aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact }
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part(claims)}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned))
  const header = `vapid t=${unsigned}.${encode(signature)}, k=${publicKey(jwk)}`
  // Quem escolhe o serviço é o navegador: um teto evita guardar endereços sem fim.
  if (signed.size >= 50) signed.clear()
  signed.set(id, { at: now, header })
  return header
}

export interface Push {
  jwk: string
  subscription: Subscription
  /** Endereço https do app: é o contato que o protocolo pede. */
  contact: string
  payload: object
  /** Por quantos segundos o aviso ainda faz sentido se o aparelho estiver desligado. */
  ttl: number
  /** Um aviso novo com o mesmo assunto substitui o que ainda não foi entregue. */
  topic: string
}

export async function sendPush({ jwk, subscription, contact, payload, ttl, topic }: Push): Promise<number> {
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      authorization: await authorization(jwk, subscription.endpoint, contact, Date.now()),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String(ttl),
      topic,
      urgency: 'normal',
    },
    body: await encrypt(JSON.stringify(payload), subscription.keys, await once()),
  })
  return response.status
}
