import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { indexed } from '../src/text.ts'
import { knownPath, loadIndex, sameSong, searchIndex, searchWorld } from '../src/library/known.ts'

const read = async () => readFileSync(new URL('../public/catalogo.tsv', import.meta.url), 'utf8')

describe('índice de músicas', () => {
  test('acha músicas famosas, com e sem acento, por título ou artista', async () => {
    const index = await loadIndex(read)
    expect(index.songs.length).toBeGreaterThan(50_000)
    // Quem digita no celular pula o apóstrofo, ou procura só a parte depois dele.
    expect(` ${indexed("Turlough O'Carolan")}`).toContain(' carolan')
    expect(` ${indexed("Turlough O'Carolan")}`).toContain(' ocarolan')
    expect(searchIndex(index, 'a hard days night')[0]!.title).toBe("A Hard Day's Night")
    expect(searchIndex(index, 'piano man')[0]).toMatchObject({ title: 'Piano Man', artist: 'Billy Joel', year: 1973 })
    expect(searchIndex(index, 'GAROTA de ipanema')[0]).toMatchObject({ title: 'Garota de Ipanema', brazilian: true })
    expect(searchIndex(index, 'love me do beatles')[0]!.title).toBe('Love Me Do')
    expect(searchIndex(index, '  ')).toEqual([])
    expect(searchIndex(index, 'xqzwk')).toEqual([])
  })
  test('cada palavra casa pelo começo, e o filtro brasileiro vale', async () => {
    const index = await loadIndex(read)
    expect(searchIndex(index, 'piano man').some((s) => s.title === 'Manopiano')).toBe(false)
    expect(searchIndex(index, 'samba', { brazilian: true }).every((s) => s.brazilian)).toBe(true)
  })
  test('o arquivo traz só nome, artista, autor, ano e marcas, sem repetir', async () => {
    const lines = (await read()).split('\n').filter(Boolean)
    expect(lines.every((l) => l.split('\t').length === 5)).toBe(true)
    expect(lines.every((l) => /^L?B?$/.test(l.split('\t')[4]!))).toBe(true)
    expect(new Set(lines).size).toBe(lines.length)
  })
})

describe('busca ao vivo', () => {
  afterEach(() => vi.unstubAllGlobals())
  const answer = (body: object, ok = true) => ({ ok, json: async () => body })
  const rec = (title: string, date: string) => ({ title, 'first-release-date': date, 'artist-credit': [{ name: 'Luiz Gonzaga' }] })

  test('insiste quando o serviço recusa e junta gravações repetidas pelo ano mais antigo', async () => {
    const ask = vi.fn().mockResolvedValueOnce(answer({}, false)).mockRejectedValueOnce(new Error('rede')).mockResolvedValue(answer({ recordings: [rec('Asa Branca', '1998'), rec('Asa branca', '1947-03'), { title: 'Sem artista' }] }))
    vi.stubGlobal('fetch', ask)
    expect(await searchWorld('asa branca', undefined, 1)).toEqual([{ title: 'Asa Branca', artist: 'Luiz Gonzaga', year: 1947 }])
    expect(ask).toHaveBeenCalledTimes(3)
  })
  test('desiste depois de sete recusas e para quando a pessoa sai', async () => {
    const ask = vi.fn().mockResolvedValue(answer({}, false))
    vi.stubGlobal('fetch', ask)
    await expect(searchWorld('x', undefined, 1)).rejects.toThrow('ocupado')
    expect(ask).toHaveBeenCalledTimes(7)
    const stop = new AbortController()
    stop.abort()
    await expect(searchWorld('x', stop.signal, 1)).rejects.toThrow()
  })
})

test('endereço da música e comparação de nomes', () => {
  expect(knownPath({ title: 'AC/DC?', artist: '', free: true })).toBe('conhecida/AC%2FDC%3F/-/0/livre')
  expect(sameSong('Águas de Março!', 'aguas de marco')).toBe(true)
})
