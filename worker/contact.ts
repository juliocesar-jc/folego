import { Hono } from 'hono'
import { CONTACT_DAYS, CONTACT_KINDS, CONTACT_MAX, CONTACT_MIN, EMAIL, type ContactKind, type Letter } from '../shared/contact.ts'
import type { Person } from './auth.ts'
import type { Env } from './env.ts'
import { notifyLetter } from './push.ts'
import { allow, dayOf } from './quota.ts'

const DAY = 86_400_000
const PERSON_LIMIT = 5
/** Um ataque enche a fila, e não o banco. */
const DAY_LIMIT = 200

const tidy = (text: string) => text.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]/gu, '').replace(/\n{3,}/g, '\n\n').trim()

interface Said { kind?: unknown; text?: unknown; reply?: unknown }

export const contact = new Hono<{ Bindings: Env }>()

contact.post('/', async (c) => {
  if (c.req.header('origin') !== new URL(c.req.url).origin) return c.json({ error: 'origem inválida' }, 403)
  const raw = await c.req.text()
  let body: Said | null = null
  if (raw.length <= 12_000) {
    try {
      body = JSON.parse(raw) as Said | null
    } catch { /* cai na validação */ }
  }
  const text = typeof body?.text === 'string' ? tidy(body.text) : ''
  const reply = typeof body?.reply === 'string' ? body.reply.trim() : ''
  if (!body || typeof body.kind !== 'string' || !Object.hasOwn(CONTACT_KINDS, body.kind) || text.length < CONTACT_MIN || text.length > CONTACT_MAX || (reply && !EMAIL.test(reply))) return c.json({ error: 'dados inválidos' }, 400)
  const now = Date.now()
  if (!(await allow(c.env, c.req.raw, 'recados', now, PERSON_LIMIT, DAY_LIMIT))) return c.json({ error: 'limite' }, 429)
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO contacts (id, at, kind, text, reply) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), now, body.kind, text, reply || null),
    c.env.DB.prepare('DELETE FROM contact_quota WHERE day < ?').bind(dayOf(now)),
  ])
  c.executionCtx.waitUntil(tellOwner(c.env, 'Chegou um recado', body.kind === 'protecao').catch((e) => console.error('aviso de recado', e instanceof Error ? e.message : e)))
  return c.json({ ok: true })
})

export const ownerId = async (env: Env) => env.OWNER_EMAIL
  ? (await env.DB.prepare('SELECT id FROM "user" WHERE lower(email) = ?').bind(env.OWNER_EMAIL.trim().toLowerCase()).first<{ id: string }>())?.id ?? null
  : null

/**
 * Um aviso só, no primeiro da fila: o resto se lê junto. Denúncia e proteção de menores não esperam:
 * avisam sempre. O limite de recados por dia é o que impede alguém de fazer o celular apitar sem parar.
 */
export async function tellOwner(env: Env, title: string, urgent = false) {
  if (!urgent && (await countLetters(env.DB)) !== 1) return
  const owner = await ownerId(env)
  if (owner) await notifyLetter(env, owner, title)
}

/** O que chegou, para quem cuida do app. */
export const letters = new Hono<{ Bindings: Env; Variables: { person: Person } }>()
letters.use('*', async (c, next) => (c.var.person.owner ? next() : c.json({ error: 'só o dono lê' }, 403)))
letters.get('/', async (c) => c.json((await c.env.DB.prepare("SELECT id, at, kind, text, reply FROM contacts ORDER BY kind IN ('protecao', 'dados', 'direitos') DESC, at LIMIT 300").all<Letter & { kind: ContactKind }>()).results))
letters.delete('/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM contacts WHERE id = ?').bind(c.req.param('id')).run()
  return c.json({ ok: true })
})

/** Recados e denúncias esperando o dono. */
export const countLetters = async (db: D1Database) => (await db.prepare('SELECT (SELECT COUNT(*) FROM contacts) + (SELECT COUNT(*) FROM social_cases) AS n').first<{ n: number }>())?.n ?? 0
export const dropOldLetters = (db: D1Database, now: number) => [
  db.prepare('DELETE FROM contacts WHERE at < ?').bind(now - CONTACT_DAYS * DAY),
  db.prepare('DELETE FROM contact_quota WHERE day < ?').bind(dayOf(now)),
]
