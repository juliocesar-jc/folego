import { describe, expect, test } from 'vitest'
import type { Heard } from '../src/audio/listener.ts'
import { chordNotes } from '../src/audio/band.ts'
import { SONGS } from '../src/content/songs.ts'
import { buildHarp } from '../src/music/harmonica.ts'
import { follow, followScore, isDone, skipStep, startFollow, type Follow } from '../src/practice/follow.ts'
import { hardestBars, judgeTaps, LATENCY, RhythmGrader, rhythmScore } from '../src/practice/rhythm.ts'

const harp = buildHarp('C')
const note = (midi: number): Heard => ({ kind: 'note', midi, cents: 0, notes: harp.notes.filter((n) => n.midi === midi) }) as Heard
const SILENCE: Heard = { kind: 'silence' }

/** Toca trechos [nota, ms] quadro a quadro, como o microfone faria. */
function play(f: Follow, parts: [Heard, number][]): Follow {
  let now = 1000
  for (const [heard, ms] of parts) {
    for (let t = 0; t < ms; t += 16) {
      const steady = heard.kind !== 'silence' && t >= 220 && t < 236 ? heard : null
      f = follow(f, { now: now + t, heard, steady, attack: heard.kind !== 'silence' && t === 0 })
    }
    now += ms
  }
  return f
}
const steps = (...m: number[]) => m.map((midi) => ({ midi }))

describe('seguir no próprio passo', () => {
  test('avança só com a nota certa', () => {
    const f = play(startFollow(steps(72, 76)), [[note(72), 300], [SILENCE, 100], [note(79), 300], [SILENCE, 100], [note(76), 300]])
    expect(isDone(f)).toBe(true)
    expect(f.wrong.map((w) => w.length)).toEqual([0, 1])
    expect(followScore(f)).toBe(75)
  })
  test('notas repetidas: com novo ataque ou segurando', () => {
    expect(isDone(play(startFollow(steps(72, 72)), [[note(72), 300], [SILENCE, 80], [note(72), 300]]))).toBe(true)
    expect(isDone(play(startFollow(steps(72, 72)), [[note(72), 1000]]))).toBe(true)
    expect(play(startFollow(steps(72, 72)), [[note(72), 500]]).index).toBe(1)
  })
  test('a nota anterior ainda soando não é erro', () => {
    const f = play(startFollow(steps(72, 76)), [[note(72), 1500], [note(76), 300]])
    expect(followScore(f)).toBe(100)
  })
  test('nota longa precisa durar, e soltar no meio conta', () => {
    const long = startFollow([{ midi: 72, hold: 2000 }])
    expect(isDone(play(long, [[note(72), 2300]]))).toBe(true)
    const broken = play(long, [[note(72), 1200], [SILENCE, 200], [note(72), 2300]])
    expect(isDone(broken)).toBe(true)
    expect(broken.wrong[0]).toEqual(['soltou antes'])
  })
  test('bend vale quando é a nota pedida, e desafinado só passa dentro da folga', () => {
    const bent = (cents: number): Heard => ({ kind: 'bend', midi: 73, cents, from: harp.notes.find((n) => n.hole === 4 && n.dir === 'draw')! })
    expect(isDone(play(startFollow(steps(73)), [[bent(10), 300]]))).toBe(true)
    const strict = startFollow([{ midi: 73, tolerance: 20 }])
    expect(isDone(play(strict, [[bent(35), 600]]))).toBe(false)
    expect(isDone(play(strict, [[bent(35), 300], [bent(12), 400]]))).toBe(true)
  })
  test('pular tudo dá zero', () => {
    expect(followScore(skipStep(skipStep(startFollow(steps(72, 76)))))).toBe(0)
  })
})

describe('ritmo', () => {
  const notes = [0, 1, 2, 2.5].map((s, i, all) => ({ midi: [72, 76, 77, 77][i]!, from: s, to: all[i + 1] ?? 3.5 }))
  const run = (sound: (t: number) => Heard) => {
    const g = new RhythmGrader(notes)
    for (let t = -1; t < 4; t += 1 / 60) g.push(t + LATENCY, sound(t))
    return g.finish()
  }
  const on = (shift: number) => (t: number) => {
    const n = notes.find((x) => t >= x.from + shift && t < x.to + shift - 0.08)
    return n ? note(n.midi) : SILENCE
  }
  test('no tempo, tudo certo', () => {
    expect(run(on(0))).toEqual(['ok', 'ok', 'ok', 'ok'])
    expect(run(on(0.1))).toEqual(['ok', 'ok', 'ok', 'ok'])
  })
  test('atrasado perde metade só quando o ritmo conta', () => {
    const v = run(on(0.35))
    expect(v[0]).toBe('off')
    expect(rhythmScore(['off', 'ok'], false)).toBe(100)
    expect(rhythmScore(['off', 'ok'], true)).toBe(75)
  })
  describe('atraso do aparelho', () => {
    const tune = Array.from({ length: 24 }, (_, i) => ({ midi: [72, 76, 77, 79, 79, 77][i % 6]!, from: i * 0.5, to: i * 0.5 + 0.5 }))
    const play = (lag: number, wobble: (i: number) => number, known = 0) => {
      const g = new RhythmGrader(tune, known)
      for (let t = -1; t < 14; t += 1 / 60) {
        const n = tune.find((x, i) => t >= x.from + lag + wobble(i) && t < x.to + lag + wobble(i) - 0.09)
        g.push(t + LATENCY, n ? note(n.midi) : SILENCE)
      }
      return { score: rhythmScore(g.finish(), true), lag: g.lag }
    }
    const human = (i: number) => 0.04 * Math.sin(i * 2.4)

    test.each([0, 0.1, 0.2, 0.3, 0.38])('%f s a mais em tudo não vira erro de ritmo', (lag) => {
      const first = play(lag, human)
      expect(first.score).toBeGreaterThanOrEqual(95)
      expect(play(lag, human, first.lag).lag).toBe(first.lag)
    })
    test('entradas desencontradas continuam fora do tempo', () => {
      expect(play(0, (i) => [0.33, -0.05, 0.36, 0, 0.3][i % 5]!).score).toBeLessThan(85)
    })
    test('atraso antigo que não vale mais é corrigido', () => {
      const back = play(0, human, 0.3)
      expect(back.score).toBeGreaterThanOrEqual(95)
      expect(Math.abs(back.lag)).toBeLessThan(0.05)
    })
  })
  test('silêncio e nota errada são diferentes', () => {
    expect(run(() => SILENCE)).toEqual(['missed', 'missed', 'missed', 'missed'])
    expect(run((t) => (t >= 0 ? note(84) : SILENCE))[0]).toBe('wrong')
  })
  test('nota repetida não vale pelo som da anterior', () => {
    const v = run((t) => (t >= 2 && t < 2.4 ? note(77) : SILENCE))
    expect(v.slice(2)).toEqual(['ok', 'missed'])
  })
  test('notas iguais num sopro só contam como uma; separadas de leve, contam todas', () => {
    const same = Array.from({ length: 8 }, (_, i) => ({ midi: 72, from: i * 0.5, to: i * 0.5 + 0.5 }))
    const blow = (tongue: boolean) => {
      const g = new RhythmGrader(same)
      let last = 0
      for (let t = -1; t < 5; t += 1 / 60) {
        const beat = Math.floor(t / 0.5)
        g.push(t + LATENCY, t >= 0 && t < 3.9 ? note(72) : SILENCE, tongue && t >= 0 && beat !== last)
        last = beat
      }
      return [g.finish(), g.joined] as const
    }
    expect(blow(true)).toEqual([Array(8).fill('ok'), 0])
    expect(blow(false)).toEqual([['ok', ...Array(7).fill('off')], 7])
  })
  test('quem alterna cedo e tarde não ganha um atraso de presente', () => {
    const tune = Array.from({ length: 16 }, (_, i) => ({ midi: [72, 76, 79][i % 3]!, from: i, to: i + 1 }))
    for (const swing of [0.3, 0.45]) {
      const g = new RhythmGrader(tune)
      for (let t = -1; t < 18; t += 1 / 60) {
        const n = tune.findLast((x, i) => t >= x.from + (i % 2 ? swing : 0))
        g.push(t + LATENCY, n && t < 16 ? note(n.midi) : SILENCE)
      }
      expect(rhythmScore(g.finish(), true)).toBeLessThan(85)
      expect(g.lag).toBe(0)
    }
  })
  test('nos níveis avançados, som sujo tira até um quinto', () => {
    expect(rhythmScore(['ok', 'ok'], true, 1)).toBe(100)
    expect(rhythmScore(['ok', 'ok'], true, 0.5)).toBe(90)
  })
  test('toque sempre adiantado está no ritmo; desencontrado, não', () => {
    expect(judgeTaps([...Array(10).fill(-0.12), null], 0.09).filter((v) => v === 'ok')).toHaveLength(10)
    expect(judgeTaps([0.2, -0.2, 0, 0.2, -0.2, 0, 0.2, -0.2, 0], 0.09).filter((v) => v === 'off')).toHaveLength(6)
  })
  test('acha o trecho mais difícil', () => {
    expect(hardestBars([0, 4, 8, 12], ['ok', 'ok', 'missed', 'wrong'], 4, 4)).toEqual([2, 4])
  })
})

test('todo acorde das músicas vira notas', () => {
  for (const s of SONGS) for (const c of s.chords) expect(chordNotes(c.name).tones.every(Number.isFinite), c.name).toBe(true)
  expect(chordNotes('G7').tones).toEqual([55, 59, 62, 65])
  expect(chordNotes('Am').tones).toEqual([57, 60, 64])
})
