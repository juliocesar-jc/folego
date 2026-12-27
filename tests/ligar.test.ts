import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { SONGS } from '../src/content/songs.ts'
import { parseIndex } from '../src/library/acervo.ts'
import { loadIndex, findKnown } from '../src/library/known.ts'
import { candidatesFor, playableFor, samePerson } from '../src/library/match.ts'

const read = (name: string) => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8')
const list = [...SONGS, ...parseIndex(read('acervo/indice.tsv'))]
const title = (t: string, artist: string, free = false, author = '') => playableFor(t, artist, list, free, author)?.title

describe('ligar o índice ao acervo', () => {
  test('acha a mesma obra com o nome em outra língua', () => {
    expect(title('Sinfonia n.º 9', 'Ludwig van Beethoven', true)).toBe('Ode à Alegria')
    expect(title('Swan Lake', 'Piotr Ilitch Tchaikovsky', true)).toBe('O Lago dos Cisnes')
    expect(title('Stille Nacht Heilige Nacht', 'Chet Baker', false, 'Franz Xaver Gruber, traditional')).toBe('Noite Feliz')
    expect(title('Minuit, chrétiens', 'Adolphe Adam', true)).toMatch(/Holy Night/)
    expect(title('Deutschlandlied', 'Joseph Haydn', true)).toMatch(/^Hino da Alemanha/)
  })
  test('números de catálogo e de obra valem mais que o nome', () => {
    expect(title('K545', 'Wolfgang Amadeus Mozart', true)).toMatch(/K 545/)
    expect(title('Prelúdio, Op. 28, nº 4', 'Frédéric Chopin', true)).toMatch(/^Prelúdio em Mi menor, Op\. 28 nº 4/)
    expect(title('Nocturnes, Op. 32', 'Frédéric Chopin', true)).toBeUndefined()
    expect(title('Symphony No. 8', 'Ludwig van Beethoven', true)).toBeUndefined()
  })
  test('quem procura um trecho não recebe outro trecho da mesma obra', () => {
    expect(title('Na Gruta do Rei da Montanha', 'Edvard Grieg', true)).toMatch(/Mountain King|Rei da Montanha/)
    expect(title('Morning Mood', 'Edvard Grieg', true)).toMatch(/Morning Mood/)
    expect(title('Liederkreis, Op. 24', 'Robert Schumann', true) ?? '').not.toMatch(/Op\. 39/)
    expect(title('Peer Gynt', 'Edvard Grieg', true)).toBeDefined()
  })
  test('nunca aponta uma melodia livre homônima para a música de um artista de hoje', () => {
    for (const [t, artist] of [['Hang Fire', 'The Rolling Stones'], ['Telephone', 'Lady Gaga'], ['California', 'Joni Mitchell'], ['Hallelujah', 'Leonard Cohen'], ['Air', 'Coldplay'], ['Serenata', 'Mariza'], ['Waterloo', 'ABBA'], ['Ohio', 'Neil Young'], ['Opera', 'Super Junior'], ['Ave Maria', 'Beyoncé'], ['Somebody', 'Depeche Mode'], ['Butterfly', 'Mariah Carey'], ['Winter', 'Tori Amos'], ['Queen of Hearts', 'Juice Newton'], ['Amor', 'Ricky Martin']] as const) {
      expect(title(t, artist), `${t}, ${artist}`).toBeUndefined()
    }
  })
  test('no índice inteiro, toda ligação tem autor compatível, é tradicional ou é anterior a 1890', async () => {
    const lines = read('catalogo.tsv').split('\n').filter(Boolean)
    let linked = 0
    const wrong: string[] = []
    for (const line of lines) {
      const [t = '', artist = '', author = '', year, flags = ''] = line.split('\t')
      const free = flags.includes('L')
      const hit = candidatesFor({ title: t, artist, author, free, ...(year ? { year: Number(year) } : {}) }, list)[0]
      if (!hit) continue
      linked++
      const by = `${author || artist}`.split(/, | e /)
      if (!free && !(Number(year) < 1890) && !/tradi|an[oô]n/i.test(`${author} ${artist}`) && !by.some((p) => samePerson(p, hit.author))) wrong.push(line)
    }
    expect(wrong).toEqual([])
    expect(linked).toBeGreaterThan(550)
  }, 30_000)
  test('nomes de autores', () => {
    expect(samePerson('Georg Friedrich Händel', 'George Frideric Handel (1685–1759)')).toBe(true)
    expect(samePerson('Piotr Ilitch Tchaikovsky', 'Pyotr Ilyich Tchaikovsky (1840–1893)')).toBe(true)
    expect(samePerson('Felix Mendelssohn Bartholdy', 'Felix Mendelssohn (1809–1847)')).toBe(true)
    expect(samePerson('Johann Christian Bach', 'Johann Sebastian Bach (1685–1750)')).toBe(false)
    expect(samePerson('Johann Strauss', 'Richard Strauss')).toBe(false)
    expect(samePerson('Michael Haydn', 'Joseph Haydn')).toBe(false)
  })
  test('o índice devolve o compositor que o endereço da página não leva', async () => {
    await loadIndex(async () => read('catalogo.tsv'))
    expect(await findKnown('The Star-Spangled Banner', 'Dolly Parton')).toMatchObject({ author: 'John Stafford Smith', free: true })
    expect(await findKnown('Isto não existe', 'Ninguém')).toBeNull()
  })
})
