import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { fitOf } from '../src/coach/reach.ts'
import { JOURNEYS } from '../src/content/journeys.ts'
import { findSong } from '../src/content/songs.ts'
import { loadPacked } from '../src/library/acervo.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../src/music/instrument.ts'
import { STYLES } from '../src/music/song.ts'

const gear = { harp: 'C', flute: 'german', keys: 32 } as const
const ALL = INSTRUMENT_IDS.map((id) => buildInstrument(id, gear))
await loadPacked(JOURNEYS.flatMap((j) => j.songs), async (name) => readFileSync(new URL(`../public/acervo/${name}`, import.meta.url), 'utf8'))

describe('roteiros', () => {
  test('ids únicos, nomes curtos, frase com ponto e de 6 a 12 músicas', () => {
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length)
    for (const j of JOURNEYS) {
      expect(j.name.length, j.id).toBeLessThanOrEqual(34)
      expect(j.text, j.id).toMatch(/^[\p{Lu}“].{20,110}\.$/u)
      expect(STYLES[j.style], j.id).toBeTruthy()
      expect(j.songs.length, j.id).toBeGreaterThanOrEqual(6)
      expect(j.songs.length, j.id).toBeLessThanOrEqual(12)
      expect(new Set(j.songs).size, j.id).toBe(j.songs.length)
    }
  })
  test('toda música existe e cabe inteira nos três instrumentos', () => {
    const wrong = JOURNEYS.flatMap((j) => j.songs.filter((id) => {
      const song = findSong(id)
      return !song || ALL.some((inst) => fitOf(song, inst).arrangement.missing)
    }).map((id) => `${j.id}: ${id}`))
    expect(wrong).toEqual([])
  })
  test('da mais fácil para a mais difícil, somando os três instrumentos', () => {
    for (const j of JOURNEYS) {
      const steps = j.songs.map((id) => ALL.reduce((n, inst) => n + fitOf(findSong(id)!, inst).level, 0))
      expect(steps, j.id).toEqual(steps.toSorted((a, b) => a - b))
    }
  })
})
