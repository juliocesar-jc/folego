import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { describe as askYouTube, embedUrl, hasVideo, hiddenIds, hiddenKey, loadVideos, myVideoKey, namesOf, parseVideos, searchUrl, videoCode, videosOf } from '../src/library/videos.ts'
import { DEFAULTS, fits } from '../src/store/db.ts'
import { refusal } from '../scripts/videos/regras.mjs'

const file = readFileSync(new URL('../public/videos.tsv', import.meta.url), 'utf8')
await loadVideos(async () => file)
afterEach(() => vi.unstubAllGlobals())

const ID = 'dQw4w9WgXcQ'

test('todas as linhas do arquivo publicado são válidas e dão crédito a um canal', () => {
  const [head = '', body = ''] = file.split('\n\n')
  const channels = head.split('\n')
  for (const c of channels) expect(c).toMatch(/^[^\t/]*[^\t]*\t[^\t]+$/)
  const lines = body.trimEnd().split('\n')
  for (const line of lines) {
    const [kind, song, artist, id, channel] = line.split('\t')
    expect(line).toMatch(/^[orgfeGFE]\t/)
    expect(song && artist && id?.length === 11 && !!channels[Number(channel)], line).toBe(true)
    expect(videosOf({ title: song!.split('|')[0]!, artist: artist === '*' ? 'Tradicional' : artist! }, ({ f: 'flauta', e: 'escaleta' } as const)[kind!.toLowerCase()] ?? 'gaita').length, line).toBeGreaterThan(0)
  }
  // O celular baixa isso inteiro: que continue pequeno.
  expect(file.length).toBeLessThan(700_000)
})

test('acha o original e o vídeo do instrumento, nesta ordem', () => {
  expect(videosOf({ title: 'Asa Branca', artist: 'Luiz Gonzaga' }, 'gaita').map((v) => v.kind)).toEqual(['original', 'gaita'])
  expect(videosOf({ title: 'Asa Branca', artist: 'Luiz Gonzaga' }, 'flauta').at(-1)).toMatchObject({ kind: 'flauta', lesson: true, channelUrl: expect.stringMatching(/^https:\/\/www\.youtube\.com\/./) })
  expect(hasVideo({ title: 'Asa Branca', artist: 'Luiz Gonzaga' }, 'escaleta')).toBe(true)
  expect(hasVideo({ title: 'Uma que não existe', artist: 'Ninguém' }, 'gaita')).toBe(false)
})

test('casa nomes escritos de outro jeito, sem confundir músicas de mesmo nome', () => {
  const index = parseVideos('@a\tCanal\n\no\tCreep\tRadiohead\tAAAAAAAAAAA\t0\t\ng\tGarota de Ipanema|The Girl from Ipanema\t*\tBBBBBBBBBBB\t0\tIpanema')
  expect(index.get('thegirlfromipanema')).toEqual(index.get('garotadeipanema'))
  expect(index.get('creep')![0]).toMatchObject({ title: 'Radiohead - Creep', channel: 'Canal' })
  expect(namesOf('Hello (canção de Adele)')).toEqual(['hello'])
  expect(namesOf('Londonderry Air (Danny Boy)')).toEqual(['londonderryairdannyboy', 'londonderryair', 'dannyboy'])
  const beatles = videosOf({ title: 'Something', artist: 'Beatles' }, 'gaita')
  expect(beatles.some((v) => v.kind === 'gaita')).toBe(true)
  expect(videosOf({ title: 'Something', artist: 'Fulana' }, 'gaita')).toEqual([])
  // Sem artista, só vale melodia de todos.
  expect(videosOf({ title: 'Something', artist: '' }, 'gaita')).toEqual([])
  expect(videosOf({ title: 'Noite Feliz', artist: 'Franz Xaver Gruber' }, 'gaita').some((v) => v.kind === 'gaita')).toBe(true)
})

test('o arquivo só é pedido uma vez', async () => {
  const read = vi.fn(async () => file)
  await loadVideos(read)
  expect(read).not.toHaveBeenCalled()
})

test('lê o código de qualquer link do YouTube', () => {
  for (const link of [
    ID, ` https://www.youtube.com/watch?v=${ID} `, `https://youtu.be/${ID}?si=abc&t=30`, `youtube.com/watch?app=desktop&v=${ID}&list=PL1`, `https://m.youtube.com/watch?v=${ID}#t=1`,
    `https://music.youtube.com/watch?v=${ID}&feature=share`, `https://www.youtube.com/shorts/${ID}?feature=share`, `https://www.youtube.com/live/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}?rel=0`,
    `//www.youtube.com/embed/${ID}`, `<iframe width="560" src="https://www.youtube.com/embed/${ID}?si=x" title="a"></iframe>`, `Olha isso: https://youtu.be/${ID}`,
    `https://www.youtube.com/attribution_link?u=%2Fwatch%3Fv%3D${ID}`, `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
  ]) expect(videoCode(link), link).toBe(ID)
  for (const link of ['', 'abc', 'https://vimeo.com/123456789', `https://youtube.com.exemplo.net/watch?v=${ID}`, 'https://www.youtube.com/@canal', 'https://www.youtube.com/watch?v=curto', `https://naoyoutube.com/watch?v=${ID}`, 'javascript:alert(1)']) {
    expect(videoCode(link), link).toBeNull()
  }
})

test('o player não usa cookies antes da hora e a busca leva o instrumento', () => {
  const url = new URL(embedUrl(ID, 'https://folego.exemplo'))
  expect(url.origin).toBe('https://www.youtube-nocookie.com')
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ autoplay: '1', playsinline: '1', rel: '0', origin: 'https://folego.exemplo' })
  expect(new URL(searchUrl({ title: 'Samba Lelê', artist: 'Tradicional' }, 'flauta')).searchParams.get('search_query')).toBe('Samba Lelê flauta doce cover')
})

test('o vídeo da pessoa fica nas preferências, que já entram no backup e na sincronização', () => {
  expect(DEFAULTS.videos).toEqual({})
  expect(myVideoKey({ title: 'Você (canção)', artist: 'Tim Maia' }, 'gaita')).toBe('gaita|voce|timmaia')
  expect(myVideoKey({ title: 'Você', artist: 'Tim Maia' }, 'flauta')).not.toBe(myVideoKey({ title: 'Você', artist: 'Tim Maia' }, 'gaita'))
})

test('confere o link colado e não aceita endereço de canal estranho', async () => {
  const answer = (body: unknown, status = 200) => vi.stubGlobal('fetch', async () => Response.json(body, { status }))
  answer({ title: 'Asa Branca', author_name: 'Fulano', author_url: 'https://www.youtube.com/@fulano' })
  expect(await askYouTube(ID)).toEqual({ id: ID, title: 'Asa Branca', channel: 'Fulano', channelUrl: 'https://www.youtube.com/@fulano' })
  answer({ title: 'x', author_name: 'y', author_url: 'javascript:alert(1)' })
  expect(await askYouTube(ID)).toMatchObject({ channelUrl: '' })
  answer({}, 401)
  expect(await askYouTube(ID)).toBe('blocked')
  answer({}, 404)
  expect(await askYouTube(ID)).toBe('gone')
  answer({}, 500)
  await expect(askYouTube(ID)).rejects.toThrow()
})

test('um vídeo marcado como errado some, entra a reserva, e o que se guarda passa na conferência da conta', () => {
  const song = { title: 'Last Christmas', artist: 'Wham!' }
  const [first] = videosOf(song, 'gaita')
  const saved = { [hiddenKey(song, first!.id)]: { id: first!.id, title: first!.title, channel: first!.channel, channelUrl: first!.channelUrl } }
  expect(fits('videos', saved)).toBe(true)
  const hidden = hiddenIds(saved, song)
  expect([...hidden]).toEqual([first!.id])
  const next = videosOf(song, 'gaita', hidden)[0]
  expect(next?.kind).toBe('original')
  expect(next?.id).not.toBe(first!.id)
  // Vale para a mesma música escrita de outro jeito, e não para outra.
  expect(hiddenIds(saved, { title: 'LAST CHRISTMAS', artist: 'wham' }).size).toBe(1)
  expect(hiddenIds(saved, { title: 'Last Christmas', artist: 'Ariana Grande' }).size).toBe(0)
  expect(hiddenIds(saved, { title: 'Last', artist: 'Wham!' }).size).toBe(0)
})

test('as regras recusam o que não é a música ou o instrumento, sem tropeçar nos nomes', () => {
  const original = (title: string, song = 'Hero', artist = 'Fulano') => refusal('o', song, artist, title, artist)
  for (const title of ['Fulano - Hero (Karaoke)', 'Hero REACTION', 'The Making-of "Hero"', 'Hero Medley', 'Hero (cover)', 'Como tocar Hero', 'Fulano / Hero (Short Ver.)', 'Hero (Japanese Version)']) expect(original(title), title).not.toBeNull()
  for (const title of ['Fulano - Hero (Official Video)', 'Fulano - Hero (Live)', 'Fulano - Hero (Tribute Video)']) expect(original(title), title).toBeNull()
  expect(refusal('o', 'The Time of My Life', 'Bill Medley', 'Bill Medley - The Time of My Life', 'BillMedleyVEVO')).toBeNull()
  expect(refusal('g', 'My Way', '*', 'My Way - Chromatic Harmonica', 'Canal')).toBe('outro instrumento')
  expect(refusal('f', 'Hero', '*', 'Hero on tin whistle and recorder', 'Canal')).toBe('outro instrumento')
  expect(refusal('e', 'Hero', '*', 'Hero piano', 'Canal')).toBe('o título e o canal não dizem o instrumento')
  expect(refusal('e', 'Hero', '*', 'Trem Bala - Hero (Piano e Escaleta)', 'Canal')).toBeNull()
  expect(refusal('g', 'Hero', '*', 'Hero', 'Diego Sales Harmonica')).toBeNull()
})
