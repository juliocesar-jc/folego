import { describe, expect, test } from 'vitest'
import { barReport, barsName, hardestPart, markBars, meanOf } from '../src/coach/bars.ts'
import type { Attempt } from '../src/coach/progress.ts'
import { bestAt, climb, ENOUGH, highest, isOver, startClimb, STEPS, type Climb } from '../src/practice/ladder.ts'
import { attemptOf, partFrom } from '../src/practice/task.ts'
import { Pulse, scaleAt, tapTempo, tempoName, type Sound } from '../src/practice/pulse.ts'
import { centsFrom, hold, lengthOf, Needle, refine, SPAN, wobble, type LongNote } from '../src/practice/tuning.ts'
import { midiToFreq } from '../src/music/notes.ts'
import { reed, TIMBRES } from './synth.ts'

let id = 0
const song = (bars: Attempt['bars'], more: Partial<Attempt> = {}): Attempt =>
  ({ id: String(id++), at: id, day: '2026-12-24', kind: 'song', ref: 'saints', mode: 'slow', score: 80, ...(bars ? { bars } : {}), ...more })

describe('mapa da música', () => {
  test('cada nota conta no compasso em que começa, e pausa fica sem nota', () => {
    expect(markBars([0, 1, 4, 5, 12], [1, 0, 1, 0.5, 1], 4, 4)).toEqual({ from: 0, marks: [50, 75, null, 100] })
  })
  test('registro antigo e outro instrumento não pintam nada', () => {
    expect(barReport('saints', [song(undefined), song({ from: 0, marks: [90] }, { instrument: 'flauta' })], 'gaita', 2)).toEqual([null, null])
  })
  test('trecho só mexe nos compassos tocados', () => {
    const whole = song({ from: 0, marks: [100, 100, 40, 40] })
    const part = song({ from: 2, marks: [100, 40] }, { partial: true })
    expect(barReport('saints', [whole, part], 'gaita', 4)).toEqual([100, 100, 76, 40])
  })
  test('só as três últimas contam, e a mais nova pesa mais', () => {
    const list = [0, 0, 0, 100].map((mark) => song({ from: 0, marks: [mark] }))
    expect(barReport('saints', list, 'gaita', 1)).toEqual([50])
    expect(barReport('saints', [...list, ...[100, 100].map((mark) => song({ from: 0, marks: [mark] }))], 'gaita', 1)).toEqual([100])
  })
  test('música que encolheu depois de editada não quebra', () => {
    expect(barReport('saints', [song({ from: 3, marks: [50, 60] })], 'gaita', 4)).toEqual([null, null, null, 50])
  })
  test('o mais difícil são os dois piores vizinhos; com tudo bom não há', () => {
    expect(hardestPart([90, 100, 50, 60, 95])).toEqual([2, 4])
    expect(hardestPart([90, 100, 85])).toBeNull()
    expect(hardestPart([null, null])).toBeNull()
    expect(hardestPart([40])).toEqual([0, 1])
    expect(meanOf([null, 80, 60], [0, 3])).toBe(70)
  })
  test('nome do trecho', () => {
    expect([[4, 5], [4, 6], [4, 8]].map((p) => barsName(p as [number, number]))).toEqual(['compasso 5', 'compassos 5 e 6', 'compassos 5 a 8'])
  })
})

describe('subida de andamento', () => {
  const run = (...scores: number[]) => scores.reduce<Climb>(climb, startClimb())
  test('boa sobe um degrau; uma ruim só repete', () => {
    expect(STEPS[run(90).step]).toBe(0.7)
    expect(run(84).step).toBe(run().step)
    expect(run(84, 90, 84, 90).step).toBe(3)
  })
  test('duas ruins seguidas descem um degrau, e nunca abaixo do primeiro', () => {
    expect(run(90, 50, 50).step).toBe(1)
    expect(run(50, 50, 50, 50, 50, 50).step).toBe(0)
  })
  test('termina com uma boa no andamento normal', () => {
    const top = run(90, 90, 90, 90)
    expect(STEPS[top.step]).toBe(1)
    expect(top.done).toBe(false)
    expect(climb(top, 88)).toMatchObject({ done: true, step: STEPS.length - 1 })
    expect(highest(climb(top, 88))).toBe(STEPS.length - 1)
  })
  test('para de insistir depois de muitas passadas', () => {
    const tired = run(...Array.from({ length: ENOUGH }, () => 60))
    expect(isOver(tired)).toBe(true)
    expect(highest(tired)).toBeNull()
    expect(bestAt(run(70, 80), 1)).toBe(80)
  })
})

describe('metrônomo', () => {
  /** Anda o relógio de 10 em 10 ms e devolve o que foi marcado. */
  function play(beat: ConstructorParameters<typeof Pulse>[1], seconds: number, onTime?: (now: number, p: Pulse) => void) {
    const clock = { currentTime: 0 }
    const out: [number, Sound][] = []
    const pulse = new Pulse(clock, beat, (when, sound) => out.push([Math.round(when * 1000) / 1000, sound]))
    pulse.start()
    for (let t = 0; t < seconds; t += 0.01) {
      clock.currentTime = t
      onTime?.(t, pulse)
      ;(pulse as unknown as { schedule: () => void }).schedule()
    }
    pulse.stop()
    return out
  }
  test('compasso, acento, mudo e subdivisão na hora exata', () => {
    const out = play({ bpm: 120, accents: ['strong', 'normal', 'mute'], parts: 2 }, 1.8)
    expect(out.slice(0, 5)).toEqual([[0.1, 'strong'], [0.35, 'soft'], [0.6, 'normal'], [0.85, 'soft'], [1.6, 'strong']])
  })
  test('mudar o andamento no meio não repete nem atropela clique', () => {
    for (const to of [60, 90, 200, 240]) {
      let changed = false
      const out = play({ bpm: 120, accents: ['normal'], parts: 1 }, 4, (now, p) => {
        if (now < 1.3 || changed) return
        changed = true
        p.set({ bpm: to, accents: ['normal'], parts: 1 })
      })
      const gaps = out.slice(1).map(([t], i) => t - out[i]![0])
      expect(Math.min(...gaps)).toBeGreaterThan(Math.min(0.2, 60 / to) - 0.01)
      expect(gaps.at(-1)).toBeCloseTo(60 / to, 2)
    }
  })
  test('compasso novo começa pela forte', () => {
    let changed = false
    const out = play({ bpm: 120, accents: ['strong', 'normal', 'normal', 'normal'], parts: 1 }, 4, (now, p) => {
      if (now < 0.8 || changed) return
      changed = true
      p.set({ bpm: 120, accents: ['strong', 'normal', 'normal'], parts: 1 })
    })
    expect(out.map(([, s]) => s).slice(0, 6)).toEqual(['strong', 'normal', 'strong', 'normal', 'normal', 'strong'])
  })
  test('a posição acompanha o relógio, inclusive com atraso da caixa de som', () => {
    const clock = { currentTime: 0, outputLatency: 0.05 }
    const pulse = new Pulse(clock, { bpm: 60, accents: ['strong'], parts: 1 }, () => undefined)
    pulse.start()
    clock.currentTime = 0.65
    expect(pulse.at).toBeCloseTo(0.5)
    pulse.stop()
  })
  test('bater na tela acha o andamento, mesmo com um toque torto', () => {
    expect(tapTempo([0])).toBeNull()
    expect(tapTempo([0, 500])).toBe(120)
    expect(tapTempo([0, 505, 1000, 1700, 2205, 2700])).toBe(120)
    expect(tapTempo([0, 50])).toBe(240)
  })
  test('peso na marca certa da escala', () => {
    expect(scaleAt(40)).toBe(0)
    expect(scaleAt(88)).toBeCloseTo(0.5)
    expect(scaleAt(208)).toBe(1)
    expect(scaleAt(30)).toBeLessThan(0)
    expect(scaleAt(240)).toBeCloseTo(1.03)
    expect([tempoName(50), tempoName(92), tempoName(140), tempoName(230)]).toEqual(['Largo', 'Andante', 'Allegro', 'Prestissimo'])
  })
})

describe('afinador', () => {
  test('mede a distância com erro menor que dois centésimos, em toda a extensão', () => {
    for (const rate of [44100, 48000]) for (const midi of [53, 60, 69, 72, 79, 88, 96]) for (const cents of [-23, 0, 14]) {
      const sound = reed([{ midi, cents }], 0.4, rate, TIMBRES['celular sem graves']!, midi).subarray(3000, 3000 + SPAN)
      // O espectro erra um pouco: a medida fina precisa corrigir.
      const hz = refine(sound, rate, midiToFreq(midi + (cents + 18) / 100))
      expect(Math.abs(centsFrom(hz!, midi) - cents), `${midi} ${cents} ${rate}`).toBeLessThan(2.6)
    }
  })
  test('silêncio não vira nota, e o Lá pode ser 442', () => {
    expect(refine(new Float32Array(SPAN), 48000, 440)).toBeNull()
    expect(centsFrom(442, 69, 442)).toBeCloseTo(0)
    expect(centsFrom(442, 69)).toBeCloseTo(7.85, 1)
  })
  test('a agulha ignora um quadro torto e para sem passar do ponto', () => {
    const needle = new Needle()
    for (const c of [10, 10, 11, -45, 10, 9, 10]) needle.push(69, c)
    expect(needle.reading).toBe(10)
    let top = 0
    for (let t = 0; t < 2; t += 1 / 60) top = Math.max(top, needle.step(1 / 60))
    expect(needle.value).toBeCloseTo(10, 1)
    expect(top).toBeLessThan(10.5)
  })
  test('nota longa: falha curta não quebra, outra nota começa de novo', () => {
    let note: LongNote | null = null
    let ended: LongNote | null = null
    const at = (now: number, midi: number | null, cents = 0) => { ({ note, ended } = hold(note, now, midi, cents)) }
    for (let t = 0; t < 4; t += 0.02) at(t, t > 2 && t < 2.15 ? null : 69, 4 * Math.sin(t * 30))
    expect(lengthOf(note!)).toBeCloseTo(3.98, 1)
    expect(wobble(note!)).toBe(4)
    at(4.02, 72)
    expect(ended!.midi).toBe(69)
    expect(note!.midi).toBe(72)
    at(4.5, null)
    expect(note).toBeNull()
  })
})

describe('o que vai para o histórico', () => {
  const outcome = { score: 80, misses: [], bars: { from: 0, marks: [70, 90] } }

  test('conta o trecho a partir do compasso certo da música', () => {
    expect(attemptOf({ kind: 'song', ref: 'mary', mode: 'slow', bars: [3, 5] }, outcome, 0, 'gaita')).toMatchObject({ partial: true, bars: { from: 3, marks: [70, 90] } })
    expect(attemptOf({ kind: 'song', ref: 'mary', mode: 'slow' }, outcome, 0, 'gaita')).toMatchObject({ partial: false, bars: { from: 0 } })
  })

  test('só aceita trecho que existe na música', () => {
    expect(partFrom('de=3&ate=5', 8)).toEqual([3, 5])
    for (const bad of ['', 'de=5&ate=3', 'de=-1&ate=2', 'de=6&ate=9', 'de=a&ate=b']) expect(partFrom(bad, 8)).toBeUndefined()
  })
})
