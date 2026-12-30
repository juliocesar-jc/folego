import { hash, type Env } from './env.ts'

export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10)

/** Quem tem IPv6 recebe uma faixa inteira de endereços: a pessoa é a faixa, não cada endereço dela. */
export function network(ip: string): string {
  if (!ip.includes(':')) return ip
  const [head = '', tail] = ip.split('::')
  const left = head.split(':').filter(Boolean)
  const right = tail?.split(':').filter(Boolean) ?? []
  const all = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return all.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, '')).join(':')
}

/** O endereço de internet nunca é gravado: só um resumo misturado com o dia e com um segredo, que não vale para amanhã. */
export const whoAsks = (env: Env, request: Request, use: string, now: number) =>
  hash(`${use}|${dayOf(now)}|${network(request.headers.get('cf-connecting-ip') ?? 'local')}|${env.BETTER_AUTH_SECRET ?? env.VAPID_PRIVATE_JWK ?? ''}`)

/** Reserva antes de gravar: pedidos ao mesmo tempo não passam do limite. */
export async function reserve(db: D1Database, day: string, who: string, limit: number): Promise<boolean> {
  const r = await db.prepare(
    `INSERT INTO contact_quota (day, who, used) VALUES (?1, ?2, 1)
     ON CONFLICT (day, who) DO UPDATE SET used = used + 1 WHERE used < ?3`,
  ).bind(day, who, limit).run()
  return r.meta.changes > 0
}

/** Cada pessoa e o dia inteiro têm um teto. `use` separa os assuntos: um não gasta o limite do outro. */
export async function allow(env: Env, request: Request, use: string, now: number, person: number, everyone: number): Promise<boolean> {
  return (await reserve(env.DB, dayOf(now), await whoAsks(env, request, use, now), person)) && (await reserve(env.DB, dayOf(now), `*${use}`, everyone))
}

/** No máximo uma vez a cada `gap`. Aqui a coluna guarda a hora da última vez, e não uma conta. */
export async function notTooSoon(db: D1Database, use: string, now: number, gap: number): Promise<boolean> {
  const r = await db.prepare(
    `INSERT INTO contact_quota (day, who, used) VALUES (?1, ?2, ?3)
     ON CONFLICT (day, who) DO UPDATE SET used = ?3 WHERE used <= ?4`,
  ).bind(dayOf(now), `!${use}`, now, now - gap).run()
  return r.meta.changes > 0
}
