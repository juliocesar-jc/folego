import { Hono } from 'hono'
import { cleanText, CODE, FRIENDS_LIMIT, MESSAGE_DAYS, MESSAGE_PAGE, MESSAGE_RATE, NICK, POST_DAYS, POSTS_LIMIT, publicSong, REASONS, validPost, validWeek, type Chat, type Friend, type Message, type Post, type Social } from '../shared/social.ts'
import type { Person } from './auth.ts'
import { hash, type Env } from './env.ts'
import { notifyMessage } from './push.ts'

const DAY = 86_400_000
const ASKS_LIMIT = 50
/** Sem letras e números que se confundem. Doze caracteres não dão para adivinhar. */
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789'
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((n) => LETTERS[n % LETTERS.length]).join('')

type Row = Record<string, string | number | null>

export async function socialOf(db: D1Database, me: Person, now = Date.now()): Promise<Social> {
  const profile = await db.prepare('SELECT nick, code, since, share, closed FROM social_profiles WHERE user_id = ?').bind(me.id).first<Row>()
  const open = profile !== null && !profile.closed
  const empty = { results: [] as Row[] }
  const [friends, asks, blocked, feed] = open
    ? await db.batch<Row>([
      db.prepare(`SELECT p.pid, p.nick, CASE WHEN p.share THEN p.week END AS week, CASE WHEN p.share THEN p.days ELSE 0 END AS days, p.goal,
          (SELECT COUNT(*) FROM social_messages m WHERE m.from_id = l.to_id AND m.to_id = l.from_id AND m.read = 0) AS unread
        FROM social_links l JOIN social_profiles p ON p.user_id = l.to_id WHERE l.from_id = ? AND l.state = 'friend' AND NOT p.closed ORDER BY p.nick`).bind(me.id),
      db.prepare(`SELECT p.pid, p.nick FROM social_links l JOIN social_profiles p ON p.user_id = l.from_id WHERE l.to_id = ? AND l.state = 'asked' AND NOT p.closed ORDER BY p.nick`).bind(me.id),
      db.prepare(`SELECT p.pid, p.nick FROM social_links l JOIN social_profiles p ON p.user_id = l.to_id WHERE l.from_id = ? AND l.state = 'blocked' ORDER BY p.nick`).bind(me.id),
      db.prepare(`
        SELECT s.id, s.kind, s.ref, s.value, s.at, CASE WHEN s.user_id = ?1 THEN NULL ELSE p.nick END AS who,
          (SELECT COUNT(*) FROM social_claps c WHERE c.post_id = s.id) AS claps,
          EXISTS (SELECT 1 FROM social_claps c WHERE c.post_id = s.id AND c.user_id = ?1) AS clapped
        FROM social_posts s JOIN social_profiles p ON p.user_id = s.user_id
        WHERE s.at > ?2 AND p.share AND NOT p.closed
          AND (s.user_id = ?1 OR s.user_id IN (SELECT to_id FROM social_links WHERE from_id = ?1 AND state = 'friend'))
        ORDER BY s.at DESC, s.id LIMIT 60`).bind(me.id, now - POST_DAYS * DAY),
    ])
    : [empty, empty, empty, empty]
  const reports = me.owner
    ? await db.prepare('SELECT r.id, p.nick, r.reason, r.at FROM social_reports r JOIN social_profiles p ON p.user_id = r.about_id WHERE NOT p.closed ORDER BY r.at DESC LIMIT 50').all<Social['reports'][number]>()
    : { results: [] }
  return {
    profile: open ? { nick: String(profile.nick), code: String(profile.code), since: Number(profile.since), share: Boolean(profile.share) } : null,
    closed: Boolean(profile?.closed),
    friends: friends!.results as unknown as Friend[],
    asks: asks!.results as unknown as Social['asks'],
    blocked: blocked!.results as unknown as Social['blocked'],
    feed: feed!.results.map((r) => ({ ...r, clapped: Boolean(r.clapped) })) as unknown as Post[],
    reports: reports.results,
  }
}

/** Tudo da parte social que é da pessoa, para ela baixar. */
export async function socialExport(db: D1Database, me: Person) {
  const { profile, friends, blocked } = await socialOf(db, me)
  const { results: posts } = await db.prepare('SELECT kind, ref, value, at FROM social_posts WHERE user_id = ? ORDER BY at').bind(me.id).all()
  const claps = await db.prepare('SELECT COUNT(*) AS n FROM social_claps WHERE user_id = ?').bind(me.id).first<{ n: number }>()
  const { results: messages } = await db.prepare(`SELECT p.nick AS friend, CASE WHEN m.from_id = ?1 THEN 'enviada' ELSE 'recebida' END AS way, m.text, m.song, m.at
    FROM social_messages m JOIN social_profiles p ON p.user_id = CASE WHEN m.from_id = ?1 THEN m.to_id ELSE m.from_id END
    WHERE m.from_id = ?1 OR m.to_id = ?1 ORDER BY m.id`).bind(me.id).all()
  return { profile, friends: friends.map((f) => f.nick), blocked: blocked.map((b) => b.nick), posts, clapsGiven: claps?.n ?? 0, messages }
}

/** Apaga cada tabela por nome, sem depender só da exclusão em cascata. */
export const socialErase = (db: D1Database, id: string) => [
  db.prepare('DELETE FROM social_messages WHERE from_id = ?1 OR to_id = ?1').bind(id),
  db.prepare('UPDATE devices SET user_id = NULL WHERE user_id = ?').bind(id),
  db.prepare('DELETE FROM social_claps WHERE user_id = ?1 OR post_id IN (SELECT id FROM social_posts WHERE user_id = ?1)').bind(id),
  db.prepare('DELETE FROM social_posts WHERE user_id = ?').bind(id),
  db.prepare('DELETE FROM social_links WHERE from_id = ?1 OR to_id = ?1').bind(id),
  db.prepare('DELETE FROM social_reports WHERE by_id = ?1 OR about_id = ?1').bind(id),
  db.prepare('DELETE FROM social_profiles WHERE user_id = ?').bind(id),
]

export const social = new Hono<{ Bindings: Env; Variables: { person: Person; body: Record<string, unknown> } }>()

social.get('/', async (c) => c.json(await socialOf(c.env.DB, c.var.person)))

social.use('*', async (c, next) => {
  const text = await c.req.text()
  let body: unknown = null
  if (text.length <= 10_000) {
    try {
      body = JSON.parse(text || '{}')
    } catch { /* cai na validação */ }
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return c.json({ error: 'dados inválidos' }, 400)
  c.set('body', body as Record<string, unknown>)
  return next()
})

/** Cria ou muda o apelido, e liga ou desliga o que os amigos veem. */
social.put('/profile', async (c) => {
  const nick = typeof c.var.body.nick === 'string' ? c.var.body.nick.normalize('NFC').trim().replace(/ +/g, ' ') : ''
  const { share = true } = c.var.body
  if (!NICK.test(nick) || typeof share !== 'boolean') return c.json({ error: 'apelido inválido' }, 400)
  const r = await c.env.DB.prepare(`INSERT INTO social_profiles (user_id, pid, nick, code, since, share) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
    ON CONFLICT (user_id) DO UPDATE SET nick = excluded.nick, share = excluded.share WHERE NOT closed`)
    .bind(c.var.person.id, crypto.randomUUID(), nick, newCode(), Date.now(), Number(share)).run()
  if (!r.meta.changes) return c.json({ error: 'perfil fechado' }, 403)
  return c.json(await socialOf(c.env.DB, c.var.person))
})

// Daqui para baixo é preciso ter perfil aberto.
social.use('*', async (c, next) => {
  const mine = await c.env.DB.prepare('SELECT closed FROM social_profiles WHERE user_id = ?').bind(c.var.person.id).first<{ closed: number }>()
  if (c.var.person.owner && c.req.path.endsWith('/judge')) return next()
  if (!mine || mine.closed) return c.json({ error: 'crie um apelido' }, 403)
  return next()
})

social.delete('/profile', async (c) => {
  await c.env.DB.batch(socialErase(c.env.DB, c.var.person.id))
  return c.json(await socialOf(c.env.DB, c.var.person))
})

/** Troca o código: o link antigo para de funcionar. */
social.post('/code', async (c) => {
  await c.env.DB.prepare('UPDATE social_profiles SET code = ? WHERE user_id = ?').bind(newCode(), c.var.person.id).run()
  return c.json(await socialOf(c.env.DB, c.var.person))
})

const befriend = (db: D1Database, a: string, b: string) => {
  const q = `INSERT INTO social_links (from_id, to_id, state) VALUES (?, ?, 'friend') ON CONFLICT (from_id, to_id) DO UPDATE SET state = 'friend', told = 0`
  return db.batch([db.prepare(q).bind(a, b), db.prepare(q).bind(b, a)])
}
const countOf = async (db: D1Database, id: string, state: string) =>
  (await db.prepare('SELECT COUNT(*) AS n FROM social_links WHERE from_id = ? AND state = ?').bind(id, state).first<{ n: number }>())?.n ?? 0

social.post('/ask', async (c) => {
  const { code } = c.var.body
  const db = c.env.DB
  const me = c.var.person.id
  if (typeof code !== 'string' || !CODE.test(code)) return c.json({ error: 'código inválido' }, 400)
  const other = await db.prepare('SELECT user_id FROM social_profiles WHERE code = ? AND NOT closed').bind(code).first<{ user_id: string }>()
  if (!other) return c.json({ error: 'código inválido' }, 404)
  if (other.user_id === me) return c.json({ error: 'é você' }, 400)
  if ((await countOf(db, me, 'friend')) >= FRIENDS_LIMIT || (await countOf(db, me, 'asked')) >= ASKS_LIMIT) return c.json({ error: 'limite' }, 409)
  const { results } = await db.prepare('SELECT from_id, state FROM social_links WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)').bind(me, other.user_id).all<{ from_id: string; state: string }>()
  const mine = results.find((r) => r.from_id === me)?.state
  const theirs = results.find((r) => r.from_id !== me)?.state
  // Quem foi bloqueado recebe a mesma resposta de um pedido comum.
  if (theirs === 'blocked' || theirs === 'friend') return c.json(await socialOf(db, c.var.person))
  if (theirs === 'asked') await befriend(db, me, other.user_id)
  else if (mine !== 'asked') await db.prepare(`INSERT INTO social_links (from_id, to_id, state) VALUES (?, ?, 'asked') ON CONFLICT (from_id, to_id) DO UPDATE SET state = 'asked'`).bind(me, other.user_id).run()
  return c.json(await socialOf(db, c.var.person))
})

const personOf = async (db: D1Database, pid: unknown) =>
  typeof pid === 'string' ? (await db.prepare('SELECT user_id FROM social_profiles WHERE pid = ?').bind(pid).first<{ user_id: string }>())?.user_id : undefined
const linkOf = async (db: D1Database, from: string, to: string) =>
  (await db.prepare('SELECT state FROM social_links WHERE from_id = ? AND to_id = ?').bind(from, to).first<{ state: string }>())?.state

social.post('/answer', async (c) => {
  const db = c.env.DB
  const me = c.var.person.id
  const other = await personOf(db, c.var.body.pid)
  if (!other || (await linkOf(db, other, me)) !== 'asked') return c.json({ error: 'pedido não existe' }, 404)
  if (c.var.body.yes === true) {
    if ((await countOf(db, me, 'friend')) >= FRIENDS_LIMIT || (await countOf(db, other, 'friend')) >= FRIENDS_LIMIT) return c.json({ error: 'limite' }, 409)
    await befriend(db, me, other)
  } else await db.prepare('DELETE FROM social_links WHERE from_id = ? AND to_id = ?').bind(other, me).run()
  return c.json(await socialOf(db, c.var.person))
})

/** Desfaz a amizade, bloqueia, desbloqueia ou denuncia. Só vale para quem já tem ligação com a pessoa. */
social.post('/leave', async (c) => {
  const db = c.env.DB
  const me = c.var.person.id
  const { pid, how, reason } = c.var.body
  const other = await personOf(db, pid)
  const [mine, theirs] = other ? await Promise.all([linkOf(db, me, other), linkOf(db, other, me)]) : []
  if (!other || (!mine && !theirs)) return c.json({ error: 'pessoa não existe' }, 404)
  if (how === 'unblock') {
    if (mine === 'blocked') await db.prepare('DELETE FROM social_links WHERE from_id = ? AND to_id = ?').bind(me, other).run()
    return c.json(await socialOf(db, c.var.person))
  }
  if (how !== 'remove' && how !== 'block' && how !== 'report') return c.json({ error: 'dados inválidos' }, 400)
  if (how === 'report' && !REASONS.includes(reason as (typeof REASONS)[number])) return c.json({ error: 'dados inválidos' }, 400)
  const steps = [
    db.prepare('DELETE FROM social_messages WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)').bind(me, other),
    db.prepare(`DELETE FROM social_links WHERE from_id = ? AND to_id = ? AND state != 'blocked'`).bind(other, me),
    how === 'remove'
      ? db.prepare(`DELETE FROM social_links WHERE from_id = ? AND to_id = ? AND state != 'blocked'`).bind(me, other)
      : db.prepare(`INSERT INTO social_links (from_id, to_id, state) VALUES (?, ?, 'blocked') ON CONFLICT (from_id, to_id) DO UPDATE SET state = 'blocked', told = 0`).bind(me, other),
  ]
  if (how === 'report') {
    steps.push(
      db.prepare('DELETE FROM social_reports WHERE by_id = ? AND about_id = ?').bind(me, other),
      db.prepare('INSERT INTO social_reports (id, by_id, about_id, reason, at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), me, other, reason, Date.now()),
    )
  }
  await db.batch(steps)
  return c.json(await socialOf(db, c.var.person))
})

const TELL_AGAIN = 30 * 60_000

/** O prazo vale mesmo para quem parou de usar o app. */
export const dropOldMessages = (db: D1Database, now: number) => db.prepare('DELETE FROM social_messages WHERE at < ?').bind(now - MESSAGE_DAYS * DAY).run()

/** Amigo dos dois lados e com perfil aberto. A conversa inteira depende disto. */
const friendOf = async (db: D1Database, me: string, pid: unknown) =>
  typeof pid === 'string'
    ? (await db.prepare(`SELECT p.user_id FROM social_profiles p JOIN social_links l ON l.from_id = ?1 AND l.to_id = p.user_id AND l.state = 'friend'
      WHERE p.pid = ?2 AND NOT p.closed`).bind(me, pid).first<{ user_id: string }>())?.user_id
    : undefined

async function chatOf(db: D1Database, me: string, other: string, before = Number.MAX_SAFE_INTEGER): Promise<Chat> {
  const { results } = await db.prepare(`SELECT id, from_id = ?1 AS mine, text, song, at, CASE WHEN from_id = ?1 THEN key END AS key FROM (
      SELECT * FROM (SELECT * FROM social_messages WHERE from_id = ?1 AND to_id = ?2 AND id < ?3 ORDER BY id DESC LIMIT ?4)
      UNION ALL
      SELECT * FROM (SELECT * FROM social_messages WHERE from_id = ?2 AND to_id = ?1 AND id < ?3 ORDER BY id DESC LIMIT ?4)
    ) ORDER BY id DESC LIMIT ?4`).bind(me, other, before, MESSAGE_PAGE + 1).all<Omit<Message, 'mine' | 'key'> & { mine: number; key: string | null }>()
  return { more: results.length > MESSAGE_PAGE, messages: results.slice(0, MESSAGE_PAGE).toReversed().map(({ mine, key, ...m }) => ({ ...m, mine: Boolean(mine), ...(key ? { key } : {}) })) }
}

/** Abre a conversa, ou uma página mais antiga dela. Abrir conta como ler. */
social.post('/chat', async (c) => {
  const db = c.env.DB
  const me = c.var.person.id
  const { pid, before } = c.var.body
  if (before !== undefined && !Number.isSafeInteger(before)) return c.json({ error: 'dados inválidos' }, 400)
  const other = await friendOf(db, me, pid)
  if (!other) return c.json({ error: 'conversa não existe' }, 404)
  const chat = await chatOf(db, me, other, before as number | undefined)
  const last = chat.messages.findLast((m) => !m.mine)
  if (before === undefined) {
    await db.batch([
      // Só até a última mostrada: uma que chegou neste instante continua como não lida.
      db.prepare('UPDATE social_messages SET read = 1 WHERE to_id = ? AND from_id = ? AND read = 0 AND id <= ?').bind(me, other, last?.id ?? 0),
      db.prepare('UPDATE social_links SET told = 0 WHERE from_id = ? AND to_id = ? AND told > 0').bind(other, me),
    ])
  }
  return c.json(chat)
})

social.post('/say', async (c) => {
  const db = c.env.DB
  const me = c.var.person.id
  const { pid, key, song = null } = c.var.body
  const text = cleanText(c.var.body.text ?? '')
  if (text === null || (!text && song === null) || (song !== null && !publicSong(song)) || typeof key !== 'string' || !/^[0-9a-f-]{36}$/.test(key)) return c.json({ error: 'mensagem inválida' }, 400)
  const other = await friendOf(db, me, pid)
  if (!other) return c.json({ error: 'conversa não existe' }, 404)
  const now = Date.now()
  // A própria mensagem não conta: repetir um envio que já chegou precisa dar certo.
  const recent = await db.prepare('SELECT COUNT(*) AS n FROM social_messages WHERE from_id = ? AND at > ? AND key != ?').bind(me, now - 60_000, key).first<{ n: number }>()
  if (recent!.n >= MESSAGE_RATE) return c.json({ error: 'devagar' }, 429)
  // Confere a amizade de novo na hora de gravar: ela pode ter acabado neste instante.
  const added = await db.prepare(`INSERT INTO social_messages (from_id, to_id, key, text, song, at) SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE EXISTS (SELECT 1 FROM social_links WHERE from_id = ?2 AND to_id = ?1 AND state = 'friend') ON CONFLICT (from_id, key) DO NOTHING`).bind(me, other, key, text, song, now).run()
  if (added.meta.changes) {
    // Uma rajada dá um aviso só. Passado um tempo, avisa de novo: o primeiro pode ter se perdido.
    const claimed = await db.prepare('UPDATE social_links SET told = ? WHERE from_id = ? AND to_id = ? AND told < ?').bind(now, me, other, now - TELL_AGAIN).run()
    if (claimed.meta.changes) c.executionCtx.waitUntil(notifyMessage(c.env, me, other, now))
  }
  return c.json(await chatOf(db, me, other))
})

/** Apaga para os dois. Só o que a própria pessoa mandou. */
social.post('/unsay', async (c) => {
  const db = c.env.DB
  const me = c.var.person.id
  const { pid, id } = c.var.body
  if (!Number.isSafeInteger(id)) return c.json({ error: 'dados inválidos' }, 400)
  const other = await friendOf(db, me, pid)
  if (!other) return c.json({ error: 'conversa não existe' }, 404)
  await db.prepare('DELETE FROM social_messages WHERE id = ? AND from_id = ? AND to_id = ?').bind(id, me, other).run()
  return c.json(await chatOf(db, me, other))
})

/** Liga o aviso de mensagem neste aparelho. Desligar é em /api/push, que não depende da conta. */
social.post('/notify', async (c) => {
  const { device } = c.var.body
  if (typeof device !== 'string' || !/^[0-9a-f-]{72}$/.test(device)) return c.json({ error: 'dados inválidos' }, 400)
  const r = await c.env.DB.prepare('UPDATE devices SET user_id = ? WHERE id = ?').bind(c.var.person.id, await hash(device)).run()
  if (!r.meta.changes) return c.json({ error: 'sem lembrete' }, 404)
  return c.json(await socialOf(c.env.DB, c.var.person))
})

/** Conquistas novas e os treinos da semana. Mandar de novo não repete nada. */
social.post('/post', async (c) => {
  const { posts, week, days, goal } = c.var.body
  const db = c.env.DB
  const me = c.var.person.id
  const now = Date.now()
  if (!Array.isArray(posts) || posts.length > POSTS_LIMIT || !posts.every(validPost) || !validWeek(week, days, goal)) return c.json({ error: 'dados inválidos' }, 400)
  await db.batch([
    db.prepare('UPDATE social_profiles SET week = ?, days = ?, goal = ? WHERE user_id = ?').bind(week, days, goal, me),
    ...posts.map((p) => db.prepare(`INSERT INTO social_posts (user_id, kind, ref, value, at, id) SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE (SELECT share FROM social_profiles WHERE user_id = ?1) ON CONFLICT DO NOTHING`).bind(me, p.kind, p.ref, p.value, Math.min(p.at, now), crypto.randomUUID())),
    db.prepare('DELETE FROM social_claps WHERE post_id IN (SELECT id FROM social_posts WHERE user_id = ? AND at < ?)').bind(me, now - POST_DAYS * DAY),
    db.prepare('DELETE FROM social_posts WHERE user_id = ? AND at < ?').bind(me, now - POST_DAYS * DAY),
  ])
  return c.json(await socialOf(db, c.var.person))
})

social.post('/clap', async (c) => {
  const { id, on } = c.var.body
  const db = c.env.DB
  const me = c.var.person.id
  if (typeof id !== 'string' || typeof on !== 'boolean') return c.json({ error: 'dados inválidos' }, 400)
  if (on) {
    // Só para conquistas que a pessoa pode ver, e nunca para as próprias.
    await db.prepare(`INSERT INTO social_claps (post_id, user_id) SELECT s.id, ?1 FROM social_posts s JOIN social_profiles p ON p.user_id = s.user_id
      JOIN social_links l ON l.from_id = ?1 AND l.to_id = s.user_id AND l.state = 'friend' WHERE s.id = ?2 AND p.share AND NOT p.closed ON CONFLICT DO NOTHING`).bind(me, id).run()
  } else await db.prepare('DELETE FROM social_claps WHERE post_id = ? AND user_id = ?').bind(id, me).run()
  return c.json(await socialOf(db, c.var.person))
})

/** O dono decide sobre uma denúncia: fecha o perfil ou descarta. */
social.post('/judge', async (c) => {
  const { id, close } = c.var.body
  if (!c.var.person.owner) return c.json({ error: 'só o dono' }, 403)
  if (typeof id !== 'string' || typeof close !== 'boolean') return c.json({ error: 'dados inválidos' }, 400)
  const db = c.env.DB
  if (close) await db.prepare('UPDATE social_profiles SET closed = 1 WHERE user_id = (SELECT about_id FROM social_reports WHERE id = ?)').bind(id).run()
  await db.prepare('DELETE FROM social_reports WHERE id = ?').bind(id).run()
  return c.json(await socialOf(db, c.var.person))
})
