import { expect, test } from 'vitest'
import { understood, updatedOf } from '../src/store/sync.ts'

test('data estranha não pode travar a conta', () => {
  for (const at of ['ontem', NaN, 1.5, -3, Infinity, undefined, null]) expect(updatedOf('attempt', { at }), String(at)).toBe(0)
  expect(updatedOf('attempt', { at: 1234 })).toBe(1234)
  expect(updatedOf('song', { at: 1, updated: 99 })).toBe(99)
})

test('de outro aparelho só entra o que esta versão entende', () => {
  const setting = (id: string, value: unknown) => understood({ kind: 'setting', id, updated: 1, data: { key: id, value } })
  expect(setting('goal', 4)).toBe(true)
  expect(setting('goal', 'quatro')).toBe(false)
  expect(setting('pauses', {})).toBe(false)
  expect(setting('lag', 0.2), 'o atraso é de cada aparelho').toBe(false)
  expect(setting('novidade', 1)).toBe(false)
  expect(understood({ kind: 'attempt', id: 'a', updated: 1, data: { id: 'b', score: 1, day: '2026-12-24' } })).toBe(false)
})
