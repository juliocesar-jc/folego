import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { describe as askYouTube, embedUrl, hasVideo, loadVideos, myVideoKey, namesOf, parseVideos, searchUrl, videoCode, videosOf } from '../src/library/videos.ts'
import { DEFAULTS } from '../src/store/db.ts'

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
