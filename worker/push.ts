import { Hono } from 'hono'
import type { Env } from './env.ts'
import { decide, localTime, mondayOf, SNOOZE_TIME, toMinutes, WINDOW, type Local, type Notice, type PushLog, type PushState } from '../shared/reminder.ts'
import { stateOf, validSubscription, type Subscription } from './validate.ts'
import { publicKey, sendPush } from './webpush.ts'
import { allow } from './quota.ts'

interface Row {
  id: string
  origin: string
  subscription: string
  state: string
  last_day: string | null
  last_summary: string | null
  ignored: number
  snooze_day: string | null
  last_test: number
}

/** Aparelhos novos por dia: de uma mesma rede e de todas juntas. Quem já tem lembrete muda à vontade. */
const [NETWORK_LIMIT, DAY_LIMIT] = [20, 500]
/** Cada volta do relógio olha a tabela inteira: este teto cabe com folga na leitura grátis do dia. */
const DEVICE_LIMIT = 3000
const BODY_LIMIT = 8000

export const push = new Hono<{ Bindings: Env; Variables: { device: string } }>()

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('')

push.use('*', async (c, next) => {
  if (!c.env.VAPID_PRIVATE_JWK) return c.json({ error: 'lembretes desligados' }, 503)
  const secret = c.req.header('authorization')?.match(/^Bearer ([0-9a-f-]{72})$/)?.[1]
  if (!secret) return c.json({ error: 'aparelho inválido' }, 401)
  if (Number(c.req.header('content-length') ?? 0) > BODY_LIMIT) return c.json({ error: 'grande demais' }, 413)
  c.set('device', hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))))
  await next()
})

/** O tamanho anunciado pode faltar ou mentir: vale o que chegou. */
async function bodyOf<T>(request: Request): Promise<T | null> {
  const raw = await request.text()
  if (raw.length > BODY_LIMIT) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

push.get('/key', (c) => c.json({ publicKey: publicKey(c.env.VAPID_PRIVATE_JWK!) }))

push.post('/subscribe', async (c) => {
  const body = await bodyOf<{ subscription?: unknown; state?: unknown }>(c.req.raw)
  const state = stateOf(body?.state)
  if (!state || !validSubscription(body?.subscription)) return c.json({ error: 'dados inválidos' }, 400)
  const known = await c.env.DB.prepare('SELECT 1 FROM devices WHERE id = ?').bind(c.var.device).first()
  if (!known) {
    if (!(await allow(c.env, c.req.raw, 'aparelhos', Date.now(), NETWORK_LIMIT, DAY_LIMIT))) return c.json({ error: 'limite' }, 429)
    const all = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM devices').first<{ n: number }>()
    if ((all?.n ?? 0) >= DEVICE_LIMIT) return c.json({ error: 'cheio' }, 429)
  }
  await c.env.DB.prepare(
    `INSERT INTO devices (id, origin, subscription, state, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(id) DO UPDATE SET origin = ?2, subscription = ?3, state = ?4, updated_at = ?5, user_id = NULL`,
  ).bind(c.var.device, new URL(c.req.url).origin, JSON.stringify({ endpoint: body.subscription.endpoint, keys: { p256dh: body.subscription.keys.p256dh, auth: body.subscription.keys.auth } }), JSON.stringify(state), Date.now()).run()
  return c.json({ ok: true })
})

push.delete('/subscribe', async (c) => {
  await c.env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(c.var.device).run()
  return c.json({ ok: true })
})

/** Desliga só o aviso de mensagem. Vale o segredo do aparelho: funciona até para quem já saiu da conta. */
push.delete('/messages', async (c) => {
  await c.env.DB.prepare('UPDATE devices SET user_id = NULL WHERE id = ?').bind(c.var.device).run()
  return c.json({ ok: true })
})

push.put('/state', async (c) => {
  const state = stateOf(await bodyOf(c.req.raw))
  if (!state) return c.json({ error: 'dados inválidos' }, 400)
  const row = await c.env.DB.prepare('SELECT state, ignored FROM devices WHERE id = ?').bind(c.var.device).first<Pick<Row, 'state' | 'ignored'>>()
  if (!row) return c.json({ error: 'sem lembrete' }, 404)
  const old = JSON.parse(row.state) as PushState
  // Treinou de novo ou mudou o horário: os avisos voltam a valer.
  const answered = state.trained.at(-1) !== old.trained.at(-1) || state.time !== old.time
  await c.env.DB.prepare('UPDATE devices SET state = ?, ignored = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(state), answered ? 0 : row.ignored, Date.now(), c.var.device).run()
  return c.json({ ok: true })
})

push.post('/snooze', async (c) => {
  const row = await c.env.DB.prepare('SELECT state FROM devices WHERE id = ?').bind(c.var.device).first<Pick<Row, 'state'>>()
  if (!row) return c.json({ error: 'sem lembrete' }, 404)
  const { day } = localTime(new Date(), (JSON.parse(row.state) as PushState).zone)
  await c.env.DB.prepare('UPDATE devices SET snooze_day = ? WHERE id = ?').bind(day, c.var.device).run()
  return c.json({ ok: true })
})

push.post('/test', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM devices WHERE id = ?').bind(c.var.device).first<Row>()
  if (!row) return c.json({ error: 'sem lembrete' }, 404)
  if (Date.now() - row.last_test < 10_000) return c.json({ error: 'espere um pouco' }, 429)
  await c.env.DB.prepare('UPDATE devices SET last_test = ? WHERE id = ?').bind(Date.now(), row.id).run()
  const status = await send(c.env, row, { kind: 'daily', title: 'Tudo certo por aqui', body: 'É assim que o lembrete vai chegar.' })
  return c.json({ ok: status < 300 }, status < 300 ? 200 : 502)
})

async function send(env: Env, row: Pick<Row, 'id' | 'origin' | 'subscription'>, notice: Notice | MessageNotice | LetterNotice): Promise<number> {
  const status = await sendPush({
    jwk: env.VAPID_PRIVATE_JWK!,
    subscription: JSON.parse(row.subscription) as Subscription,
    payload: notice,
    // Contato exigido pelo protocolo: o endereço do próprio app, sem dado pessoal.
    contact: row.origin.startsWith('https://') ? row.origin : 'https://localhost',
    // Lembrete velho não serve; mensagem ainda serve no dia seguinte. O assunto é por pessoa: um amigo não apaga o aviso do outro.
    ttl: notice.kind === 'message' || notice.kind === 'letter' ? 24 * 3600 : 3 * 3600,
    topic: notice.kind === 'message' ? notice.pid.replaceAll('-', '') : notice.kind === 'letter' ? 'recado' : 'treino',
  })
  // Aparelho desinstalado ou permissão retirada: o endereço não volta a valer.
  if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(row.id).run()
  return status
}

/** Aviso de mensagem: diz quem mandou, nunca o que está escrito. */
interface MessageNotice { kind: 'message'; title: string; body: string; pid: string }

/** Só para quem cuida do app, sem dizer o assunto. */
interface LetterNotice { kind: 'letter'; title: string; body: string }

export async function notifyLetter(env: Env, owner: string, title: string): Promise<void> {
  if (!env.VAPID_PRIVATE_JWK) return
  const { results } = await env.DB.prepare('SELECT id, origin, subscription FROM devices WHERE user_id = ?').bind(owner).all<Row>()
  for (const row of results) await send(env, row, { kind: 'letter', title, body: 'Abra o Fôlego para ler.' })
}

/** Um pouco mais que o intervalo com que a conversa aberta pergunta por novidades. */
export const TELL_AFTER = 6500

/** `at` é a hora marcada em `told` por quem pediu este aviso. */
export async function notifyMessage(env: Env, from: string, to: string, at: number): Promise<void> {
  if (!env.VAPID_PRIVATE_JWK) return
  // Quem está com a conversa aberta lê neste meio-tempo, e o celular ao lado não precisa apitar.
  await new Promise((ok) => setTimeout(ok, TELL_AFTER))
  const now = await env.DB.prepare(`SELECT told, EXISTS (SELECT 1 FROM social_messages WHERE to_id = ?2 AND from_id = ?1 AND read = 0) AS waiting
    FROM social_links WHERE from_id = ?1 AND to_id = ?2`).bind(from, to).first<{ told: number; waiting: number }>()
  // A conversa foi lida; se chegou outra mensagem depois, ela marcou a própria hora e tem o próprio aviso.
  if (now?.told !== at) return
  // Quem mandou apagou: a próxima mensagem avisa sem esperar.
  if (!now.waiting) return void (await env.DB.prepare('UPDATE social_links SET told = 0 WHERE from_id = ? AND to_id = ? AND told = ?').bind(from, to, at).run())
  const [who, devices] = await env.DB.batch<Record<string, string>>([
    env.DB.prepare('SELECT nick, pid FROM social_profiles WHERE user_id = ?').bind(from),
    env.DB.prepare('SELECT id, origin, subscription FROM devices WHERE user_id = ?').bind(to),
  ])
  const sender = who!.results[0]
  if (!sender) return
  const notice: MessageNotice = { kind: 'message', title: `${sender.nick} mandou uma mensagem`, body: 'Toque para abrir a conversa.', pid: sender.pid! }
  for (const row of devices!.results) await send(env, row as unknown as Row, notice).catch((e) => console.error('falha ao enviar', e instanceof Error ? e.message : e))
}

/** Avisos por volta. O plano grátis dá pouco processamento a cada uma; quem sobrar vai na próxima, minutos depois. */
export const PER_TURN = 30
/** Quantos aparelhos na hora do aviso são lidos por volta. */
const LOOK = 150

/**
 * O banco já separa quem está na hora do aviso: ler e conferir todos aqui gastaria o tempo da volta antes do primeiro envio.
 * Quem foi olhado há mais tempo vem antes, então ninguém fica sempre no fim da fila.
 */
async function due(db: D1Database, now: Date): Promise<{ row: Row; local: Local }[]> {
  const { results: zones } = await db.prepare("SELECT DISTINCT state ->> 'zone' AS zone FROM devices").all<{ zone: string }>()
  // Uma conta por fuso, e não por aparelho: montar o relógio de um fuso é a parte cara.
  const clocks = new Map(zones.map(({ zone }) => [zone, localTime(now, zone)]))
  const { results } = await db.prepare(
    `WITH clock AS MATERIALIZED (SELECT value ->> 'zone' AS zone, value ->> 'day' AS day, value ->> 'minutes' AS minutes FROM json_each(?1)),
     ready AS (
       SELECT d.*, c.zone, c.day AS today, c.minutes - (CASE WHEN d.snooze_day = c.day THEN ?2 ELSE substr(d.state ->> 'time', 1, 2) * 60 + substr(d.state ->> 'time', 4, 2) END) AS late
       FROM devices d JOIN clock c ON c.zone = d.state ->> 'zone'
     )
     SELECT * FROM ready
     WHERE late >= 0 AND late < ${WINDOW} AND (last_day IS NOT today OR snooze_day IS today)
       AND NOT EXISTS (SELECT 1 FROM json_each(ready.state, '$.trained') t WHERE t.value = ready.today)
     ORDER BY looked_at, id LIMIT ${LOOK}`,
  ).bind(JSON.stringify([...clocks].map(([zone, l]) => ({ zone, ...l }))), toMinutes(SNOOZE_TIME)).all<Row & { zone: string }>()
  return results.map((row) => ({ row, local: clocks.get(row.zone)! }))
}

export async function remind(env: Env, now: Date): Promise<number> {
  const rows = await due(env.DB, now)
  const skipped: string[] = []
  const chosen: { row: Row; notice: Notice; day: string; summary: string | null }[] = []
  for (const { row, local } of rows) {
    const state = JSON.parse(row.state) as PushState
    const log: PushLog = { lastDay: row.last_day, lastSummary: row.last_summary, ignored: row.ignored, snoozeDay: row.snooze_day }
    const notice = decide(state, log, local)
    if (!notice) skipped.push(row.id)
    else chosen.push({ row, notice, day: local.day, summary: notice.kind === 'summary' ? mondayOf(local) : row.last_summary })
    if (chosen.length === PER_TURN) break
  }
  // Hoje não é dia deles: vão para o fim da fila e abrem lugar para os outros.
  if (skipped.length) await env.DB.prepare('UPDATE devices SET looked_at = ? WHERE id IN (SELECT value FROM json_each(?))').bind(now.getTime(), JSON.stringify(skipped)).run()
  let sent = 0
  for (const { row, notice, day, summary } of chosen) {
    // Anota antes de enviar, um por um: se algo falhar no meio, melhor perder um aviso que mandar dois.
    await env.DB.prepare('UPDATE devices SET last_day = ?, last_summary = ?, ignored = ?, snooze_day = NULL, looked_at = ? WHERE id = ?')
      .bind(day, summary, notice.kind === 'time' ? 0 : row.ignored + 1, now.getTime(), row.id).run()
    try {
      if ((await send(env, row, notice)) < 300) sent++
    } catch (e) {
      console.error('falha ao enviar', e instanceof Error ? e.message : e)
    }
  }
  return sent
}
