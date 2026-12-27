import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { VideoAnswer } from '../shared/videos.ts'
import type { Env } from '../worker/env.ts'
import worker from '../worker/index.ts'
import { findVideos, quotaDay } from '../worker/videos.ts'
import { makeD1 } from './d1.ts'

const DAY = 86_400_000
let env: Env
let calls: { url: URL; headers: Headers }[]

function youtube(status = 200, items: unknown = [{ id: { videoId: 'dQw4w9WgXcQ' }, snippet: { title: 'Tom &amp; Jerry &#39;na gaita&#39;', channelTitle: 'Canal', channelId: 'UC1' } }, { id: { videoId: 'x<script>' } }]) {
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url: new URL(url), headers: new Headers(init.headers) })
    return Response.json({ items }, { status })
  })
}
const context = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext
const get = async (query: string, headers: Record<string, string> = {}) => worker.fetch!(new Request(`https://folego.test/api/videos${query}`, { headers }) as Parameters<NonNullable<typeof worker.fetch>>[0], env, context)

beforeEach(() => {
  calls = []
  env = { DB: makeD1(), YOUTUBE_API_KEY: 'chave-de-teste' }
  youtube()
})
afterEach(() => vi.unstubAllGlobals())

test('sem chave diz que não sabe procurar e não chama ninguém', async () => {
  delete env.YOUTUBE_API_KEY
  expect(await (await get('')).json()).toEqual({ ready: false })
  const r = await get('?q=asa+branca&instrument=gaita')
  expect([r.status, await r.json()]).toEqual([503, { problem: 'off' }])
  expect(calls).toHaveLength(0)
})

test('procura só vídeos seguros que podem ser incorporados, com a chave fora do endereço', async () => {
  expect(await (await get('')).json()).toEqual({ ready: true })
  expect(calls).toHaveLength(0)
  const r = await get('?q=Asa%20Branca%20Luiz%20Gonzaga&instrument=gaita')
  expect(await r.json()).toEqual({ videos: [{ id: 'dQw4w9WgXcQ', title: "Tom & Jerry 'na gaita'", channel: 'Canal', channelId: 'UC1' }] })
  const { url, headers } = calls[0]!
  expect(url.origin + url.pathname).toBe('https://www.googleapis.com/youtube/v3/search')
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ type: 'video', videoEmbeddable: 'true', safeSearch: 'strict', q: 'asa branca luiz gonzaga gaita diatônica harmonica cover' })
  expect(url.search).not.toContain('chave-de-teste')
  expect(headers.get('x-goog-api-key')).toBe('chave-de-teste')
})

test('a mesma música não gasta outra busca, até o prazo do YouTube', async () => {
  const now = new Date('2026-12-27T12:00:00Z')
  const ask = (at: Date) => findVideos(env, 'k', 'asa branca', 'gaita', '1.1.1.1', at)
  await ask(now)
  await ask(new Date(+now + 20 * DAY))
  expect(calls).toHaveLength(1)
  await ask(new Date(+now + 30 * DAY))
  expect(calls).toHaveLength(2)
})

test('cada endereço tem um limite no dia, o servidor tem outro, e nenhum endereço é gravado', async () => {
  const now = new Date('2026-12-27T12:00:00Z')
  const ask = (i: number, ip: string, at = now) => findVideos(env, 'k', `música ${i}`, 'gaita', ip, at)
  const answers: VideoAnswer[] = []
  for (let i = 0; i < 13; i++) answers.push(await ask(i, '1.1.1.1'))
  expect(answers.filter((a) => 'problem' in a)).toEqual([{ problem: 'limit' }])
  for (let i = 100; i < 200; i++) await ask(i, `2.2.2.${i}`)
  expect(calls).toHaveLength(90)
  const { results } = await env.DB.prepare('SELECT * FROM video_quota').all()
  expect(JSON.stringify(results)).not.toMatch(/1\.1\.1\.1|2\.2\.2/)
  expect(await ask(300, '3.3.3.3', new Date(+now + DAY))).toHaveProperty('videos')
  expect((await env.DB.prepare('SELECT DISTINCT day FROM video_quota').all()).results).toHaveLength(1)
  expect(quotaDay(new Date('2026-12-27T07:59:00Z'))).toBe('2026-12-26')
})

test('recusa pedido malformado e pedido vindo de outra página', async () => {
  for (const q of ['?q=', '?q=a&instrument=gaita', '?q=asa+branca', '?q=asa+branca&instrument=tuba', `?q=${'a'.repeat(121)}&instrument=gaita`]) expect((await get(q)).status, q).toBe(400)
  expect((await get('?q=asa+branca&instrument=gaita', { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  expect(calls).toHaveLength(0)
})

test('erro do YouTube não vira resposta guardada', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  youtube(403)
  expect((await get('?q=asa+branca&instrument=gaita')).status).toBe(502)
  youtube()
  expect((await get('?q=asa+branca&instrument=gaita')).status).toBe(200)
})
