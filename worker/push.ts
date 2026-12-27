import { Hono } from 'hono'
import type { Env } from './env.ts'
import { decide, localTime, mondayOf, type Notice, type PushLog, type PushState } from '../shared/reminder.ts'
import { validState, validSubscription, type Subscription } from './validate.ts'
import { publicKey, sendPush } from './webpush.ts'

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

export const push = new Hono<{ Bindings: Env; Variables: { device: string } }>()

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((n) => n.toString(16).padStart(2, '0')).join('')

push.use('*', async (c, next) => {
  if (!c.env.VAPID_PRIVATE_JWK) return c.json({ error: 'lembretes desligados' }, 503)
  const secret = c.req.header('authorization')?.match(/^Bearer ([0-9a-f-]{72})$/)?.[1]
  if (!secret) return c.json({ error: 'aparelho inválido' }, 401)
  if (Number(c.req.header('content-length') ?? 0) > 8000) return c.json({ error: 'grande demais' }, 413)
  c.set('device', hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))))
  await next()
})

push.get('/key', (c) => c.json({ publicKey: publicKey(c.env.VAPID_PRIVATE_JWK!) }))

push.post('/subscribe', async (c) => {
  const body = await c.req.json<{ subscription?: unknown; state?: unknown }>().catch(() => null)
  if (!body || !validSubscription(body.subscription) || !validState(body.state)) return c.json({ error: 'dados inválidos' }, 400)
  await c.env.DB.prepare(
    `INSERT INTO devices (id, origin, subscription, state, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(id) DO UPDATE SET origin = ?2, subscription = ?3, state = ?4, updated_at = ?5`,
  ).bind(c.var.device, new URL(c.req.url).origin, JSON.stringify(body.subscription), JSON.stringify(body.state), Date.now()).run()
  return c.json({ ok: true })
})

push.delete('/subscribe', async (c) => {
  await c.env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(c.var.device).run()
  return c.json({ ok: true })
})

push.put('/state', async (c) => {
  const state = await c.req.json<unknown>().catch(() => null)
  if (!validState(state)) return c.json({ error: 'dados inválidos' }, 400)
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

async function send(env: Env, row: Row, notice: Notice): Promise<number> {
  const status = await sendPush({
    jwk: env.VAPID_PRIVATE_JWK!,
    subscription: JSON.parse(row.subscription) as Subscription,
    payload: notice,
    // Contato exigido pelo protocolo: o endereço do próprio app, sem dado pessoal.
    contact: row.origin.startsWith('https://') ? row.origin : 'https://localhost',
    ttl: 3 * 3600,
    topic: 'treino',
  })
  // Aparelho desinstalado ou permissão retirada: o endereço não volta a valer.
  if (status === 404 || status === 410) await env.DB.prepare('DELETE FROM devices WHERE id = ?').bind(row.id).run()
  return status
}

export async function remind(env: Env, now: Date): Promise<number> {
  const { results } = await env.DB.prepare('SELECT * FROM devices').all<Row>()
  let sent = 0
  for (const row of results) {
    const state = JSON.parse(row.state) as PushState
    const local = localTime(now, state.zone)
    const log: PushLog = { lastDay: row.last_day, lastSummary: row.last_summary, ignored: row.ignored, snoozeDay: row.snooze_day }
    const notice = decide(state, log, local)
    if (!notice) continue
    // Anota antes de enviar: se algo falhar no meio, melhor perder um aviso que mandar dois.
    await env.DB.prepare('UPDATE devices SET last_day = ?, last_summary = ?, ignored = ?, snooze_day = NULL WHERE id = ?')
      .bind(local.day, notice.kind === 'summary' ? mondayOf(local) : row.last_summary, notice.kind === 'time' ? 0 : row.ignored + 1, row.id).run()
    try {
      if ((await send(env, row, notice)) < 300) sent++
    } catch (e) {
      console.error('falha ao enviar', e instanceof Error ? e.message : e)
    }
  }
  return sent
}
