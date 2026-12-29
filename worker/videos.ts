import { Hono, type Context } from 'hono'
import { WANTS, type FoundVideo, type VideoAnswer, type VideoWant } from '../shared/videos.ts'
import { hash, type Env } from './env.ts'

/** A cota grátis é de 100 buscas por dia. A folga cobre pedidos que falham no meio. */
const DAY_LIMIT = 90
const PERSON_LIMIT = 12
/** O YouTube manda apagar ou renovar em 30 dias. */
const KEEP = 29 * 86_400_000

const WORDS: Record<VideoWant, string> = { original: 'oficial', gaita: 'gaita diatônica harmonica cover', flauta: 'flauta doce cover', escaleta: 'escaleta melodica cover' }

/** A cota do YouTube vira à meia-noite da Califórnia. */
export const quotaDay = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now)

const tidy = (q: string) => q.normalize('NFC').replace(/[\p{C}|"]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase()

/** A API devolve o título com os sinais escritos como em HTML. */
const ENTITIES: Record<string, string> = { amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'" }
const unescape = (s: string) => s.replace(/&(amp|quot|lt|gt|#39);/g, (_, e: string) => ENTITIES[e]!)

/** Reserva uma busca antes de fazê-la: pedidos ao mesmo tempo não passam do limite. */
async function reserve(db: D1Database, day: string, who: string, limit: number): Promise<boolean> {
  const r = await db.prepare(
    `INSERT INTO video_quota (day, who, used) VALUES (?1, ?2, 1)
     ON CONFLICT(day, who) DO UPDATE SET used = used + 1 WHERE used < ?3`,
  ).bind(day, who, limit).run()
  return r.meta.changes > 0
}

interface Item {
  id?: { videoId?: string }
  snippet?: { title?: string; channelTitle?: string; channelId?: string }
}

async function ask(key: string, q: string): Promise<FoundVideo[]> {
  const query = new URLSearchParams({
    part: 'snippet', type: 'video', q, maxResults: '6', videoEmbeddable: 'true', videoSyndicated: 'true', safeSearch: 'strict',
    regionCode: 'BR', relevanceLanguage: 'pt', fields: 'items(id/videoId,snippet(title,channelTitle,channelId))',
  })
  const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${query}`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`YouTube ${r.status}`)
  const { items = [] } = (await r.json()) as { items?: Item[] }
  return items.flatMap(({ id, snippet }) => id?.videoId && /^[\w-]{11}$/.test(id.videoId)
    ? { id: id.videoId, title: unescape(snippet?.title ?? ''), channel: unescape(snippet?.channelTitle ?? ''), channelId: snippet?.channelId ?? '' }
    : [])
}

export async function findVideos(env: Env, key: string, q: string, want: VideoWant, ip: string, now = new Date()): Promise<VideoAnswer> {
  const at = now.getTime()
  const name = `${want}|${q}`
  const saved = await env.DB.prepare('SELECT videos FROM video_searches WHERE key = ? AND at > ?').bind(name, at - KEEP).first<{ videos: string }>()
  if (saved) return { videos: JSON.parse(saved.videos) as FoundVideo[] }
  const day = quotaDay(now)
  // O endereço nunca é gravado: só um resumo dele, misturado com o dia e com a chave, que não vale para amanhã.
  if (!(await reserve(env.DB, day, await hash(`${day}|${ip}|${key}`), PERSON_LIMIT)) || !(await reserve(env.DB, day, '*', DAY_LIMIT))) return { problem: 'limit' }
  try {
    const videos = await ask(key, `${q} ${WORDS[want]}`)
    await env.DB.batch([
      env.DB.prepare('INSERT INTO video_searches (key, at, videos) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET at = ?2, videos = ?3').bind(name, at, JSON.stringify(videos)),
      env.DB.prepare('DELETE FROM video_searches WHERE at <= ?').bind(at - KEEP),
      env.DB.prepare('DELETE FROM video_quota WHERE day < ?').bind(day),
    ])
    return { videos }
  } catch (e) {
    console.error('vídeos', e instanceof Error ? e.message : 'erro')
    return { problem: 'busy' }
  }
}

export const dropOldSearches = (db: D1Database, now: Date) => [
  db.prepare('DELETE FROM video_searches WHERE at <= ?').bind(now.getTime() - KEEP),
  db.prepare('DELETE FROM video_quota WHERE day < ?').bind(quotaDay(now)),
]

export const videos = new Hono<{ Bindings: Env }>()

const STATUS = { off: 503, limit: 429, busy: 502 } as const
const send = (c: Context, a: VideoAnswer) => c.json(a, 'problem' in a ? STATUS[a.problem] : 200)

/** Sem `q`, só diz se o servidor sabe procurar. */
videos.get('/', async (c) => {
  const key = c.env.YOUTUBE_API_KEY
  const raw = c.req.query('q')
  if (raw === undefined) return c.json({ ready: !!key })
  const want = c.req.query('instrument') as VideoWant
  const q = tidy(raw)
  if (raw.length > 200 || q.length < 2 || q.length > 120 || !WANTS.includes(want)) return c.json({ error: 'dados inválidos' }, 400)
  if (!key) return send(c, { problem: 'off' })
  // Outra página não pode gastar a cota pelo navegador de quem a visita.
  if (/^(cross-site|same-site)$/.test(c.req.header('sec-fetch-site') ?? '')) return c.json({ error: 'origem inválida' }, 403)
  return send(c, await findVideos(c.env, key, q, want, c.req.header('cf-connecting-ip') ?? 'local'))
})
