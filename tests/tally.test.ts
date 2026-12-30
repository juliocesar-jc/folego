import { expect, test } from 'vitest'
import type { Heard } from '../src/audio/listener.ts'
import { Tally } from '../src/practice/tally.ts'
import { takeTurn } from '../src/sounding.ts'

const note = (midi: number) => ({ kind: 'note', midi, cents: 0, notes: [] }) as unknown as Heard
const quiet: Heard = { kind: 'silence' }
const run = (parts: [Heard, number][]) => {
  const t = new Tally()
  let now = 1000
  for (const [h, ms] of parts) for (let i = 0; i < ms; i += 16) t.push(h, now += 16)
  return t.notes
}

test('conta notas tocadas, inclusive repetidas, e ignora estalos e falhas curtas', () => {
  expect(run([[quiet, 2000]])).toBe(0)
  expect(run([[note(60), 400], [note(62), 400], [note(64), 400]])).toBe(3)
  expect(run([[note(60), 300], [quiet, 120], [note(60), 300]])).toBe(2)
  expect(run([[note(60), 300], [quiet, 32], [note(60), 300]])).toBe(1)
  expect(run([[note(60), 40], [quiet, 200], [note(71), 40], [quiet, 200]])).toBe(0)
  expect(run([[note(60), 30_000]])).toBe(1)
})

test('um som de cada vez', () => {
  const log: string[] = []
  const [a, b] = [() => void log.push('a'), () => void log.push('b')]
  const leaveA = takeTurn(a)
  takeTurn(a)
  expect(log).toEqual([])
  const leaveB = takeTurn(b)
  expect(log).toEqual(['a'])
  // Quem já saiu da vez não tira a vez do outro.
  leaveA()
  takeTurn(a)
  expect(log).toEqual(['a', 'b'])
  leaveB()
  leaveA()
  takeTurn(b)
  expect(log).toEqual(['a', 'b'])
})
