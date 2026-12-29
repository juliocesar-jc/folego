import { expect, test } from 'vitest'
import SOUNDS from '../src/assets/som.json' with { type: 'json' }

test('toda nota dos três instrumentos tem o volume acertado', () => {
  for (const id of ['gaita', 'flauta', 'escaleta'] as const) {
    for (const p of SOUNDS[id] as { midi: number; trim?: number }[]) {
      expect(p.trim, `${id} ${p.midi}: rode scripts/som/igualar.mjs`).toBeTypeOf('number')
      expect(Math.abs(p.trim!)).toBeLessThan(8)
    }
  }
})
