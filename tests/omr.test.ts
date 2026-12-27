import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { itemsFrom } from '../src/library/photo.ts'
import { plane } from '../src/omr/image.ts'
import { notesOf, readSheet, type ReadBar } from '../src/omr/read.ts'
import { page, shoot } from './partituras/foto.ts'

const want = JSON.parse(readFileSync(new URL('./partituras/notas.json', import.meta.url), 'utf8')) as Record<string, { key: number; meter: string; notes: [number | null, number][] }>

/** Parte das notas que saiu com a altura e a duração certas. */
function hits(a: [number | null, number][], b: [number | null, number][]): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  a.forEach((x, i) => {
    const next = [i + 1]
    b.forEach((y, j) => next.push(Math.min(row[j + 1]! + 1, next[j]! + 1, row[j]! + (x[0] === y[0] && Math.abs(x[1] - y[1]) < 0.02 ? 0 : 1))))
    row = next
  })
  return 1 - row[b.length]! / a.length
}
const read = (p: ReturnType<typeof page>) => {
  const sheet = readSheet(p)!
  return { sheet, notes: notesOf(sheet).flatMap((b) => b.notes.map((n): [number | null, number] => [n.midi, n.beats])) }
}

describe('partitura por foto', () => {
  test.each(Object.keys(want))('página limpa: %s', (name) => {
    const { sheet, notes } = read(page(name))
    const { key, meter } = want[name]!
    const [top, bottom] = meter.split('/').map(Number)
    expect(sheet.key).toBe(key)
    expect(sheet.beatsPerBar).toBe((top! * 4) / bottom!)
    expect(hits(want[name]!.notes, notes)).toBeGreaterThan(0.93)
  })
  test.each([
    ['torta', { degrees: 4, noise: 6 }], ['de cima', { degrees: -1.5, tilt: 0.08, shade: 0.35, noise: 8 }], ['curva', { degrees: 2, tilt: 0.12, bend: 0.012, shade: 0.45, noise: 10 }],
  ])('foto %s', (_, shot) => {
    const { sheet, notes } = read(shoot(page('amazing-abcjs'), shot))
    expect(sheet.beatsPerBar).toBe(3)
    expect(hits(want['amazing-abcjs']!.notes, notes)).toBeGreaterThan(0.85)
  })
  test('papel em branco não vira música', () => {
    const blank = plane(900, 600)
    blank.d.fill(240)
    expect(readSheet(blank)).toBeNull()
  })
  test('a armadura e os lugares das notas seguem a página', () => {
    const sheet = readSheet(page('amazing-abcjs'))!
    const plain = notesOf(sheet, 0).flatMap((b) => b.notes)
    const sharp = notesOf(sheet, 7).flatMap((b) => b.notes)
    expect(sharp.every((n, i) => n.midi === null || n.midi === plain[i]!.midi! + 1)).toBe(true)
    const ys = sheet.staves.map((s) => s.marks[0]!.at[1])
    expect(ys).toEqual(ys.toSorted((a, b) => a - b))
  })
})

test('compasso curto ganha pausa, e a anacruse começa no fim', () => {
  const bar = (total: number, fits = true): ReadBar => ({ total, fits, notes: [{ midi: 60, beats: total, at: [0, 0] }] })
  expect(itemsFrom([bar(1), bar(4), bar(3, false), bar(5, false)], 4)).toEqual([
    { midi: null, beats: 3 }, { midi: 60, beats: 1 }, { midi: 60, beats: 4 }, { midi: 60, beats: 3 }, { midi: null, beats: 1 }, { midi: 60, beats: 5 },
  ])
})
