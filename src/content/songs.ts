import { harmonize } from '../music/harmonize.ts'
import { parseSong, type Song } from '../music/song.ts'
import { CATALOGUE } from './catalogue.ts'

/** Só melodias tradicionais ou de autores mortos há mais de 70 anos. */
const BASE: Song[] = [
  parseSong({
    id: 'mary', title: 'Mary Had a Little Lamb', author: 'Tradicional', origin: 'Melodia infantil do século 19',
    style: 'infantil', bpm: 92, beatsPerBar: 4,
    melody: `E5 D5 C5 D5 | E5 E5 E5:2 | D5 D5 D5:2 | E5 G5 G5:2 | E5 D5 C5 D5 | E5 E5 E5 E5 | D5 D5 E5 D5 | C5:4`,
    harmony: 'C C G7 C C C G7 C',
  }),
  parseSong({
    id: 'frei-joao', title: 'Frei João (Frère Jacques)', author: 'Tradicional', origin: 'Cantiga francesa do século 18',
    style: 'infantil', bpm: 96, beatsPerBar: 4,
    melody: `C5 D5 E5 C5 | C5 D5 E5 C5 | E5 F5 G5:2 | E5 F5 G5:2 | G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 |
      G5:.5 A5:.5 G5:.5 F5:.5 E5 C5 | C5 G4 C5:2 | C5 G4 C5:2`,
    harmony: 'C C C C C C G7/C G7/C',
  }),
  parseSong({
    id: 'brilha', title: 'Brilha, Brilha, Estrelinha', author: 'Tradicional', origin: 'Melodia francesa do século 18',
    style: 'infantil', bpm: 92, beatsPerBar: 4,
    melody: `C5 C5 G5 G5 | A5 A5 G5:2 | F5 F5 E5 E5 | D5 D5 C5:2 | G5 G5 F5 F5 | E5 E5 D5:2 | G5 G5 F5 F5 | E5 E5 D5:2 |
      C5 C5 G5 G5 | A5 A5 G5:2 | F5 F5 E5 E5 | D5 D5 C5:2`,
    harmony: 'C F/C F/C G7/C C/F C/G7 C/F C/G7 C F/C F/C G7/C',
  }),
  parseSong({
    id: 'saints', title: 'When the Saints Go Marching In', author: 'Tradicional', origin: 'Spiritual norte-americano',
    style: 'folk', bpm: 104, beatsPerBar: 4,
    melody: `r C5 E5 F5 | G5:4 | r C5 E5 F5 | G5:4 | r C5 E5 F5 | G5:2 E5:2 | C5:2 E5:2 | D5:4 |
      r E5 E5 D5 | C5:3 C5 | E5:2 G5 G5 | G5 F5:3 | r:2 E5 F5 | G5:2 E5:2 | C5:2 D5:2 | C5:4`,
    harmony: '- C C C C C C G7 G7 C C7 F F C G7 C',
  }),
  parseSong({
    id: 'ode', title: 'Ode à Alegria', author: 'Ludwig van Beethoven (1770–1827)', origin: 'Da Nona Sinfonia, simplificada',
    style: 'classica', bpm: 100, beatsPerBar: 4,
    melody: `E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | E5:1.5 D5:.5 D5:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2 |
      D5 D5 E5 C5 | D5 E5:.5 F5:.5 E5 C5 | D5 E5:.5 F5:.5 E5 D5 | C5 D5 G4:2 | E5 E5 F5 G5 | G5 F5 E5 D5 | C5 C5 D5 E5 | D5:1.5 C5:.5 C5:2`,
    harmony: 'C G7 C C/G7 C G7 C G7/C G7 G7/C G7/C C/G7 C G7 C G7/C',
  }),
  parseSong({
    id: 'jingle', title: 'Jingle Bells (refrão)', author: 'James Lord Pierpont (1822–1893)', origin: 'Canção de 1857',
    style: 'natal', bpm: 108, beatsPerBar: 4,
    melody: `E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | E5 D5 D5 E5 | D5:2 G5:2 |
      E5 E5 E5:2 | E5 E5 E5:2 | E5 G5 C5:1.5 D5:.5 | E5:4 | F5 F5 F5:1.5 F5:.5 | F5 E5 E5 E5:.5 E5:.5 | G5 G5 F5 D5 | C5:4`,
    harmony: 'C C C C F C G7 G7 C C C C F C G7 C',
  }),
  parseSong({
    id: 'susanna', title: 'Oh! Susanna', author: 'Stephen Foster (1826–1864)', origin: 'Canção de 1848',
    style: 'folk', bpm: 104, beatsPerBar: 4,
    melody: `r:3 C5:.5 D5:.5 | E5 G5 G5:1.5 A5:.5 | G5 E5 C5:1.5 D5:.5 | E5 E5 D5 C5 | D5:3 C5:.5 D5:.5 | E5 G5 G5:1.5 A5:.5 |
      G5 E5 C5:1.5 D5:.5 | E5 E5 D5 D5 | C5:4 | F5:2 F5:2 | A5 A5:2 A5 | G5 G5 E5 C5 | D5:3 C5:.5 D5:.5 |
      E5 G5 G5:1.5 A5:.5 | G5 E5 C5:1.5 D5:.5 | E5 E5 D5 D5 | C5:4`,
    harmony: '- C C C G7 C C C/G7 C F F C G7 C C C/G7 C',
  }),
  parseSong({
    id: 'largo', title: 'Largo do Novo Mundo', author: 'Antonín Dvořák (1841–1904)', origin: 'Da Sinfonia nº 9, tema simplificado',
    style: 'classica', bpm: 72, beatsPerBar: 4,
    melody: `E5:1.5 G5:.5 G5:2 | E5:1.5 D5:.5 C5:2 | D5 E5 G5:1.5 E5:.5 | D5:4 | E5:1.5 G5:.5 G5:2 | E5:1.5 D5:.5 C5:2 | D5 E5 D5:1.5 C5:.5 | C5:4 |
      A5:1.5 C6:.5 C6:2 | B5 G5 A5:2 | A5 C6 B5 G5 | A5:4 | A5:1.5 C6:.5 C6:2 | B5 G5 A5:2 | A5 C6 B5 G5 | A5:4 |
      E5:1.5 G5:.5 G5:2 | E5:1.5 D5:.5 C5:2 | D5 E5 D5:1.5 C5:.5 | C5:4`,
    harmony: 'C C G7 G7 C C G7 C F Em/Am Am/Em Am F Em/Am Am/Em Am C C G7 C',
  }),
  parseSong({
    id: 'amazing', title: 'Amazing Grace', author: 'Tradicional', origin: 'Melodia "New Britain", de 1829',
    style: 'folk', bpm: 84, beatsPerBar: 3,
    melody: `r:2 G5 | C6:2 E6:.5 C6:.5 | E6:2 D6 | C6:2 A5 | G5:2 G5 | C6:2 E6:.5 C6:.5 | E6:2 D6 | G6:3 | r:2 E6 |
      G6:2 E6:.5 C6:.5 | E6:2 D6 | C6:2 A5 | G5:2 G5 | C6:2 E6:.5 C6:.5 | E6:2 D6 | C6:3`,
    harmony: '- C C F C C G7 G7 C C C F C C G7 C',
  }),
]

export const SONGS: Song[] = [
  ...BASE,
  ...CATALOGUE.map((source) => {
    const song = parseSong(source)
    return { ...song, chords: harmonize(song) }
  }),
]

/** As cinco músicas da meta de três meses, em ordem de dificuldade. */
export const GOAL_SONGS = ['saints', 'ode', 'susanna', 'largo', 'amazing']

/** Músicas da pessoa, carregadas do aparelho pelo armazenamento. */
let own: Song[] = []
export const setOwnSongs = (songs: Song[]) => void (own = songs)
export const allSongs = (): Song[] => [...own, ...SONGS]

/** Músicas do acervo que alguma tela já abriu. O acervo inteiro não cabe na memória de uma vez. */
const packed = new Map<string, Song>()
export const addPacked = (songs: Song[]) => songs.forEach((s) => packed.set(s.id, s))
export const hasPacked = (id: string) => packed.has(id)
export const packedSongs = (): Song[] => [...packed.values()]

/** As prontas e as do acervo já abertas: onde o histórico da pessoa pode estar. */
export const everySong = (): Song[] => [...allSongs(), ...packedSongs()]

export const findSong = (id: string): Song | undefined => own.find((s) => s.id === id) ?? SONGS.find((s) => s.id === id) ?? packed.get(id)
export const songById = (id: string): Song => findSong(id) ?? SONGS[0]!
