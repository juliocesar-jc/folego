import { expect, it } from 'vitest'
import { buildInstrument } from '../src/music/instrument.ts'
import { temposOf } from '../src/practice/tempo.ts'
import { hearDrill, rhythm } from './bench/ritmo.ts'

const inst = buildInstrument('escaleta', { harp: 'C', flute: 'german', keys: 32 })
// Um arquivo por instrumento, para rodarem lado a lado. No andamento mais rápido, que é o mais difícil de ouvir.
it.each(rhythm(inst).map((d) => [d.id, d] as const))('%s soa certo para o app', (_, d) => {
  const heard = hearDrill(d, inst, temposOf(d).at(-1)!)
  expect(heard.score, heard.say).toBeGreaterThanOrEqual(92)
}, 60_000)
