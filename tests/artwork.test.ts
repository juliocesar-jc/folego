import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { ART, PORTRAITS, type Artwork } from '../src/content/art.ts'
import { JOURNEYS } from '../src/content/journeys.ts'
import { SONGS } from '../src/content/songs.ts'
import { parseIndex } from '../src/library/acervo.ts'
import { artOf, artOfKnown, HAND } from '../src/library/artwork.ts'
import { STYLES, type Style } from '../src/music/song.ts'

const listed = parseIndex(readFileSync(new URL('../public/acervo/indice.tsv', import.meta.url), 'utf8'))
const all = new Map([...listed, ...SONGS].map((s) => [s.id, s]))
const file = (name: string) => existsSync(new URL(`../public/arte/${name}.webp`, import.meta.url))
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const light = (hex: string) => rgb(hex).reduce((n, c, i) => n + lin(c) * [0.2126, 0.7152, 0.0722][i]!, 0)
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
function hue(hex: string): number {
  const [r, g, b] = rgb(hex) as [number, number, number]
  return ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360
}
/** Quantas vezes sai a obra mais repetida, em fração do total. */
function most(arts: Artwork[]): number {
  return Math.max(...[...Map.groupBy(arts, (a) => a.id).values()].map((l) => l.length)) / arts.length
}

describe('coleção de obras', () => {
  test('ids únicos, ficha com endereço e as duas imagens no disco', () => {
    expect(new Set(ART.map((a) => a.id)).size).toBe(ART.length)
    expect(ART.length).toBeGreaterThanOrEqual(260)
    expect(ART.filter((a) => !file(a.id) || !file(`p/${a.id}`)).map((a) => a.id)).toEqual([])
    expect(ART.filter((a) => !a.url.startsWith('http') || !a.work || !a.museum || !a.shelves.length).map((a) => a.id)).toEqual([])
  })
  test('texto branco se lê sobre o fundo, e o destaque também', () => {
    expect(ART.filter((a) => contrast(a.ground, '#ffffff') < 7).map((a) => a.id)).toEqual([])
    expect(ART.filter((a) => contrast(a.ground, a.spot) < 3).map((a) => a.id)).toEqual([])
  })
  test('os fundos variam de matiz e nenhum é oliva ou mostarda', () => {
    const hues = ART.map((a) => hue(a.ground))
    expect(ART.filter((_, i) => hues[i]! > 42 && hues[i]! < 95).map((a) => a.id)).toEqual([])
    const sixths = [0, 0, 0, 0, 0, 0]
    for (const h of hues) sixths[Math.floor(((h + 30) % 360) / 60)]!++
    expect(Math.max(...sixths) / ART.length).toBeLessThan(0.5)
    expect(sixths.filter((n) => n / ART.length > 0.05).length).toBeGreaterThanOrEqual(4)
  })
  test('nenhuma imagem sobrando em public/arte', () => {
    const inside = (dir: string) => readdirSync(new URL(`../public/arte/${dir}`, import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5))
    const used = new Set(ART.map((a) => a.id))
    expect([...inside(''), ...inside('p')].filter((id) => !used.has(id))).toEqual([])
    expect(inside('autores').filter((id) => !Object.values(PORTRAITS).includes(id))).toEqual([])
  })
  test('todo retrato tem arquivo', () => {
    expect(Object.entries(PORTRAITS).filter(([, id]) => !file(`autores/${id}`))).toEqual([])
    // Os da faixa "Grandes autores", em src/screens/Songs.tsx.
    for (const name of ['Bach', 'Beethoven', 'Mozart', 'Chiquinha Gonzaga', 'Ernesto Nazareth', 'Schubert', 'Tchaikovsky', 'Vivaldi', 'Händel', 'Scott Joplin', 'O’Carolan', 'Chopin']) expect(PORTRAITS[name], name).toBeTruthy()
  })
})

describe('a capa de cada música', () => {
  test('as músicas do app e as coleções são escolhidas à mão, sem repetir', () => {
    const ids = [...SONGS.map((s) => s.id), ...Object.keys(STYLES).map((s) => `colecao-${s}`)]
    expect(ids.filter((id) => !ART.some((a) => a.id === HAND[id]))).toEqual([])
    expect(new Set(ids.map((id) => HAND[id])).size).toBe(ids.length)
  })
  test('toda escolha à mão aponta para obra e música que existem', () => {
    expect(Object.entries(HAND).filter(([id, art]) => !ART.some((a) => a.id === art) || (!id.startsWith('colecao-') && !all.has(id)))).toEqual([])
  })
  test('é sempre a mesma', () => {
    for (const s of listed.slice(0, 300)) expect(artOf({ ...s })).toBe(artOf(s))
    expect(artOfKnown('Yesterday', 'The Beatles')).toBe(artOfKnown('Yesterday', 'The Beatles'))
  })
  test('nenhuma obra domina um estilo', () => {
    for (const style of Object.keys(STYLES) as Style[]) {
      const own = listed.filter((s) => s.style === style).slice(0, 1000)
      const made = Array.from({ length: 1000 }, (_, i) => ({ id: `x${i}`, title: `Peça ${i}`, style }))
      expect(most(made.map(artOf)), style).toBeLessThan(0.12)
      if (own.length >= 200) expect(most(own.map(artOf)), `${style} no acervo`).toBeLessThan(0.12)
    }
  })
  test('o título puxa o assunto', () => {
    expect(artOfKnown('Moonlight Serenade', 'Glenn Miller').about).toContain('lua')
    expect(artOf({ id: 'z1', title: 'The Swallow and the Rose', style: 'celta' }).about.some((t) => t === 'passaro' || t === 'rosa')).toBe(true)
    // Palavra inteira: "marinha" não é "mar".
    expect(artOf({ id: 'z2', title: 'Marinha', style: 'propria' }).shelves).toContain('propria')
  })
  test('as quatro primeiras de cada roteiro têm capas diferentes', () => {
    const same = JOURNEYS.filter((j) => new Set(j.songs.slice(0, 4).map((id) => artOf(all.get(id)!).id)).size < Math.min(4, j.songs.length))
    expect(same.map((j) => j.id)).toEqual([])
  })
})
