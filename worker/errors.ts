import { Hono } from 'hono'
import { cleanMessage, cleanScreen, cleanStack, ERROR_DAYS, type AppError, type StoredError } from '../shared/errors.ts'
import { ownerId } from './contact.ts'
import { hash, type Env } from './env.ts'
import { notifyLetter } from './push.ts'
import { allow, notTooSoon } from './quota.ts'

const DAY = 86_400_000
const [PERSON_LIMIT, DAY_LIMIT] = [20, 500]
/** Erros diferentes guardados. Passou disso, sai o que não acontece há mais tempo. */
const KINDS = 200

/** Guarda o erro já limpo e avisa o dono uma vez por dia, só quando aparece um tipo novo. */
export async function keepError(env: Env, raw: AppError, now = Date.now()): Promise<void> {
  const [screen, message, stack] = [cleanScreen(raw.screen), cleanMessage(raw.message), cleanStack(raw.stack)]
  // O nome do arquivo muda a cada versão publicada: fora do resumo, o mesmo defeito continua sendo um só.
  const id = (await hash(`${message}|${stack.split('\n')[0]?.replace(/-[\w-]{8}\.js.*$/, '') ?? ''}`)).slice(0, 32)
  const old = await env.DB.prepare('UPDATE app_errors SET times = times + 1, last_at = ?, screen = ?, stack = ? WHERE id = ?').bind(now, screen, stack, id).run()
  if (old.meta.changes) return
  await env.DB.batch([
    env.DB.prepare('INSERT INTO app_errors (id, first_at, last_at, screen, message, stack) VALUES (?1, ?2, ?2, ?3, ?4, ?5) ON CONFLICT (id) DO NOTHING').bind(id, now, screen, message, stack),
    env.DB.prepare('DELETE FROM app_errors WHERE id IN (SELECT id FROM app_errors ORDER BY last_at DESC LIMIT -1 OFFSET ?)').bind(KINDS),
  ])
  if (!(await notTooSoon(env.DB, 'erro', now, DAY))) return
  const owner = await ownerId(env)
  if (owner) await notifyLetter(env, owner, 'O app teve um erro novo')
}

/** Erro do próprio servidor. Falhar aqui não pode derrubar o que ainda funciona. */
export async function serverError(env: Env, screen: string, e: unknown): Promise<void> {
  const error = e instanceof Error ? e : new Error(String(e))
  console.error(screen, error.message, error.stack ?? '')
  await keepError(env, { screen, message: `${error.name}: ${error.message}`, stack: error.stack ?? '' }).catch(() => undefined)
}

export const errors = new Hono<{ Bindings: Env }>()

errors.post('/', async (c) => {
  if (c.req.header('origin') !== new URL(c.req.url).origin) return c.json({ error: 'origem inválida' }, 403)
  const raw = await c.req.text()
  let body = null as Partial<Record<keyof AppError, unknown>> | null
  if (raw.length <= 6000) {
    try {
      body = JSON.parse(raw) as typeof body
    } catch { /* cai na validação */ }
  }
  if (typeof body?.message !== 'string' || !body.message.trim() || typeof body.stack !== 'string' || typeof body.screen !== 'string') return c.json({ error: 'dados inválidos' }, 400)
  if (!(await allow(c.env, c.req.raw, 'erros', Date.now(), PERSON_LIMIT, DAY_LIMIT))) return c.json({ error: 'limite' }, 429)
  await keepError(c.env, { screen: body.screen, message: body.message, stack: body.stack })
  return c.json({ ok: true })
})

export const listErrors = async (db: D1Database) => (await db.prepare('SELECT * FROM app_errors ORDER BY last_at DESC').all<StoredError>()).results
export const countErrors = async (db: D1Database) => (await db.prepare('SELECT COUNT(*) AS n FROM app_errors').first<{ n: number }>())?.n ?? 0
export const dropOldErrors = (db: D1Database, now: number) => [db.prepare('DELETE FROM app_errors WHERE last_at < ?').bind(now - ERROR_DAYS * DAY)]
