import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { famousFrom, nameFor } from '../src/import/names.ts'

const famous = famousFrom(readFileSync(new URL('../public/catalogo.tsv', import.meta.url), 'utf8').split('\n').filter(Boolean))
const none = { title: '', author: '' }
const name = (path: string, inside: Partial<Parameters<typeof nameFor>[0]> = {}, trust = false) => {
  const { title, artist } = nameFor({ ...none, ...inside }, path, famous, trust)
  return `${artist} / ${title}`
}

describe('título e artista', () => {
  test('pelo nome do arquivo, em qualquer ordem', () => {
    for (const path of [
      'The Beatles - Help!.mid', 'the beatles - help.mid', 'Help - The Beatles.mid', 'Beatles, The - Help!.mid', '01 - The Beatles - Help (1).mid', 'the_beatles-help.mid', 'the-beatles-help.mid',
      'The_Beatles_-_Help!.MID', 'Help by The Beatles.mid', 'The%20Beatles%20-%20Help.mid', 'The Beatles - Help (karaoke).kar', 'THE BEATLES - HELP.mid', 'Beatles - Help midi v2.mid',
      'The Beatles/Help.mid', 'midis.zip/Beatles/Help! (1965)/02. Help.mid', 'The Beatles – Help!.mid',
    ]) expect(name(path), path).toBe('The Beatles / Help!')
  })
  test('pelo que o arquivo diz por dentro', () => {
    expect(name('x123.mid', { title: 'Help!', author: 'The Beatles' }, true)).toBe('The Beatles / Help!')
    expect(name('x123.mid', { title: 'Help', artist: 'The Beatles' })).toBe('The Beatles / Help!')
    expect(name('QmNLp3rdz8zLfF8x9jhZTXGRJxBUy5ZT2G3d5SsXFTpG15.mid', { title: 'Valsa da Serra' })).toBe(' / Valsa da Serra')
    expect(name('valsa.musicxml', { title: 'Valsa da Serra', author: 'Ana Prado' }, true)).toBe('Ana Prado / Valsa da Serra')
  })
  test('quem compôs não vira quem gravou', () => {
    const small = famousFrom(['Jingle Bells\tCantora Famosa\tJames Pierpont\t1857\tL'])
    expect(nameFor(none, 'James Pierpont - Jingle Bells.mid', small)).toMatchObject({ title: 'Jingle Bells', artist: 'James Pierpont' })
  })
  test('nome de faixa não vira nome de música', () => {
    for (const title of ['Piano', 'Track 1', 'untitled', 'Staff-2', 'Melody', 'Conductor', '']) expect(name('Valsa da Serra.mid', { title }, true), title).toBe(' / Valsa da Serra')
    expect(name('piano man.mid')).toBe(' / Piano Man')
  })
  test('sem estar no índice, fica a ordem mais comum e nada é inventado', () => {
    expect(name('Ana Prado - Valsa da Serra.mid')).toBe('Ana Prado / Valsa da Serra')
    expect(name('Help.mid')).toBe(' / Help')
    expect(name('Ana Prado (1841–1904) - Valsa da Serra.mid')).toBe('Ana Prado / Valsa da Serra')
    expect(name('Ana Prado—Valsa da Serra (1970).mid')).toBe('Ana Prado / Valsa da Serra (1970)')
    expect(name('Downloads/Help.mid')).toBe(' / Help')
    expect(name('7 Rings.mid')).toBe(' / 7 Rings')
    expect(name('Bem-te-vi.mid')).toBe(' / Bem-te-vi')
    expect(name('LUAR DO SERTAO.mid')).toBe(' / Luar do Sertao')
  })
  test('nomes estranhos', () => {
    expect(name('.mid')).toBe(' / Sem título')
    expect(name('100%.mid')).toBe(' / 100%')
    expect(name(`${'a'.repeat(5000)}.mid`).length).toBeLessThan(140)
  })
})
