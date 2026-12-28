import { describe, expect, it } from 'vitest'
import { findAttacks, measureAttacks, sayAttacks, verdictOf, type Articulation } from '../src/lab/attacks.ts'
import { LAB_LESSONS, labOf } from '../src/content/lab.ts'
import { lessonById } from '../src/content/lessons.ts'
import { BAND, bendAt, BENDS, farName, goalOf, holdOf, measureBend, PATH, rangeOf, sayBend } from '../src/lab/bend.ts'
import { parseMarks } from '../src/lab/marks.ts'
import { EVEN, measureWaves, sayWaves, sourceOf } from '../src/lab/vibrato.ts'
import { Breath, VoiceLine, type Point, type Puff } from '../src/lab/voice.ts'
import { bendsOf, buildHarp, tab } from '../src/music/harmonica.ts'
import { shaped, tongued, type Shape } from './lab-synth.ts'
import { random } from './synth.ts'

const RATE = 48000
const GATE = 0.004
/** Sala com ventilador e um pouco de eco: o quarto de quem estuda. */
const ROOM = { noise: 0.05, echo: 0.3 }
const WIDE: [number, number] = [50, 100]

function hear(s: Float32Array, range = WIDE, { rate = RATE, block = 1024 } = {}) {
  const line = new VoiceLine(rate, GATE, range)
  const points: Point[] = []
  const puffs: Puff[] = []
  for (let i = 0; i < s.length; i += block) {
    const r = line.push(s.subarray(i, i + block))
    points.push(...r.points)
    puffs.push(...r.puffs)
  }
  return { points, puffs }
}

/** Uma nota de `from` a `to` segundos; fora disso, só a sala. */
const within = (from: number, to: number, gain: (t: number) => number = () => 1) => (t: number) => (t > from && t < to ? gain(t) : 0)
const wave = (hz: number) => (t: number) => Math.sin(2 * Math.PI * hz * t)
const decibels = (d: number) => 10 ** (d / 20)

describe('a voz contínua', () => {
  it('segue um deslize de dois semitons sem grudar na nota mais próxima', () => {
    const at = (t: number) => 71 - 2 * Math.min(1, Math.max(0, (t - 0.6) / 1))
    const { points } = hear(shaped(RATE, { seconds: 2.2, midi: at, gain: within(0.1, 2.1), ...ROOM }))
    const inside = points.filter((p) => p.at > 0.3 && p.at < 2)
    expect(inside.every((p) => p.midi !== null)).toBe(true)
    const worst = Math.max(...inside.map((p) => Math.abs(p.midi! - at(p.at)) * 100))
    expect(worst).toBeLessThan(12)
  })

  it('dá o mesmo resultado em pedaços de qualquer tamanho e nas duas taxas dos aparelhos', () => {
    const sound: Shape = { seconds: 1, midi: () => 72.3, gain: within(0.1, 0.9), ...ROOM }
    const whole = hear(shaped(RATE, sound), WIDE, { block: 48000 }).points
    const bits = hear(shaped(RATE, sound), WIDE, { block: 128 }).points
    expect(bits).toHaveLength(whole.length)
    bits.forEach((p, i) => {
      expect(p.midi === null).toBe(whole[i]!.midi === null)
      expect(Math.abs((p.midi ?? 0) - (whole[i]!.midi ?? 0))).toBeLessThan(1e-5)
    })
    const other = hear(shaped(44100, sound), WIDE, { rate: 44100 }).points.filter((p) => p.at > 0.3 && p.at < 0.8)
    for (const p of other) expect(Math.abs(p.midi! - 72.3)).toBeLessThan(0.05)
  })

  it('sala vazia não tem nota', () => {
    const { points } = hear(shaped(RATE, { seconds: 1.5, midi: () => 72, gain: () => 0, noise: 0.1 }))
    expect(points.length).toBeGreaterThan(100)
    expect(points.filter((p) => p.midi !== null)).toHaveLength(0)
  })

  it('entrega um fôlego por nota sustentada', () => {
    const { points } = hear(shaped(RATE, { seconds: 4, midi: () => 74, gain: (t) => (within(0.2, 1.4)(t) || within(2.2, 3.2)(t)), ...ROOM }))
    const breath = new Breath()
    const ends = points.flatMap((p) => breath.push(p) ?? []).length
    expect(ends).toBeGreaterThan(150)
    const again = new Breath()
    expect(points.filter((p) => again.push(p))).toHaveLength(2)
  })
})

describe('bend', () => {
  it('conhece os doze bends da gaita e a ordem de estudo passa por todos', () => {
    expect(BENDS).toHaveLength(12)
    expect(PATH.toSorted()).toEqual(BENDS.map(tab).toSorted())
    for (const b of BENDS) expect(b.bend).toBeLessThanOrEqual(bendsOf(b.hole, b.dir))
    const c = buildHarp('C')
    expect(goalOf(c, bendAt("-3'''")!)).toMatchObject({ natural: 71, target: 68, floor: 67 })
    expect(goalOf(c, bendAt("10''")!)).toMatchObject({ natural: 96, target: 94, floor: 93 })
  })

  const slide = (natural: number, land: number): Shape => ({
    seconds: 2.2, midi: (t) => natural + (land - natural) * Math.min(1, Math.max(0, (t - 0.6) / 0.3)), gain: within(0.1, 2.1), ...ROOM,
  })
  for (const key of ['G', 'F'] as const) {
    it(`gaita em ${key}: cada bend dá o veredito certo, com erro menor que 10 centésimos`, () => {
      for (const spot of BENDS) {
        const goal = goalOf(buildHarp(key), spot)
        for (const [off, verdict] of [[0, 'chegou'], [12, 'chegou'], [55, 'faltou'], [-45, 'passou']] as const) {
          const t = measureBend(hear(shaped(RATE, slide(goal.natural, goal.target + off / 100)), rangeOf(goal)).points.filter((p) => p.midi !== null), goal)
          expect(t, `${tab(spot)} a ${off}`).toMatchObject({ verdict })
          expect(Math.abs(t!.off - off), `${tab(spot)} a ${off}`).toBeLessThan(10)
          if (verdict === 'chegou') expect(Math.abs(t!.held - 1.2)).toBeLessThan(0.15)
        }
      }
    }, 60_000)
  }

  const goal = goalOf(buildHarp('C'), bendAt("-4'")!)
  const line = (at: (t: number) => number | null, seconds: number): Point[] => Array.from({ length: Math.round(seconds * 100) }, (_, i) => ({ at: i / 100, midi: at(i / 100), level: 0.1 }))
  it('distingue o que escapou, o que nem desceu e o furo errado', () => {
    expect(measureBend(line((t) => (t < 0.4 ? 74 : t < 0.7 ? 73 : 73.6), 1.6), goal)?.verdict).toBe('soltou')
    expect(measureBend(line(() => 74.03, 1.2), goal)?.verdict).toBe('parado')
    expect(measureBend(line(() => 74.7, 1.2), goal)?.verdict).toBe('outro')
    expect(measureBend(line(() => 73, 0.2), goal)).toBeNull()
  })
  it('passar pelo alvo sem parar não vale como chegar', () => {
    const t = measureBend(line((t) => 74 - Math.min(1.7, t * 1.7), 2), goal)
    expect(t?.verdict).toBe('passou')
  })
  it('um tropeço curto não zera o tempo; um longo zera', () => {
    expect(holdOf(line((t) => (t > 0.5 && t < 0.54 ? 73.4 : 73), 1), goal).best).toBeCloseTo(0.99, 2)
    expect(holdOf(line((t) => (t > 0.5 && t < 0.7 ? 73.4 : 73), 1), goal).best).toBeCloseTo(0.5, 1)
    expect(holdOf(line(() => 73 + (BAND + 1) / 100, 1), goal).best).toBe(0)
  })
  it('a frase vem antes do número e o conselho muda com o sentido do ar', () => {
    const missed = { verdict: 'faltou', held: 0, off: 52, seconds: 1 } as const
    expect(sayBend(missed, goal)).toEqual({ what: 'Faltou um quarto de tom.', how: 'Recue mais a língua, de "i" para "u", sem puxar mais forte.' })
    expect(sayBend(missed, goalOf(buildHarp('C'), bendAt("8'")!)).how).toContain('à frente')
    expect([10, 50, 100, 150, 200].map(farName)).toEqual(['um fio', 'um quarto de tom', 'meio tom', 'quase um tom', 'mais de um tom'])
  })
})

describe('vibrato', () => {
  it('velocidade com erro menor que 0,3 Hz e profundidade a menos de 3 centésimos, do grave ao agudo', () => {
    for (const midi of [55, 74, 96]) for (const hz of [2, 3.5, 5, 6.5, 8]) {
      const w = measureWaves(hear(shaped(RATE, { seconds: 3.4, midi: (t) => midi + 0.2 * wave(hz)(t), gain: within(0.1, 3.3), ...ROOM })).points, 'flauta')
      expect(w, `${midi} a ${hz}`).not.toBeNull()
      expect(Math.abs(w!.rate - hz), `${midi} a ${hz}`).toBeLessThan(0.3)
      expect(Math.abs(w!.cents - 20), `${midi} a ${hz}`).toBeLessThan(3)
      expect(w!.by).toBe('altura')
      expect(w!.even).toBeGreaterThan(0.8)
    }
  }, 60_000)

  it('vibrato de mão aparece no volume, com a queda certa', () => {
    for (const hz of [3, 5, 7]) {
      const w = measureWaves(hear(shaped(RATE, { seconds: 3.4, midi: () => 72, gain: within(0.1, 3.3, (t) => decibels(2.5 * wave(hz)(t))), ...ROOM })).points, 'gaita')
      expect(w?.by).toBe('volume')
      expect(Math.abs(w!.rate - hz)).toBeLessThan(0.3)
      expect(Math.abs(w!.dip - (1 - decibels(-5)))).toBeLessThan(0.06)
    }
  })

  it('na flauta, volume que balança sem mexer na altura é a sala, não o sopro', () => {
    const sway = (cents: number) => hear(shaped(RATE, { seconds: 3.4, midi: (t) => 80 + (cents / 100) * wave(2.8)(t), gain: within(0.1, 3.3, (t) => decibels(1.7 * wave(2.8)(t))), ...ROOM })).points
    expect(measureWaves(sway(0), 'flauta')).toBeNull()
    expect(measureWaves(sway(0), 'escaleta')?.by).toBe('volume')
    expect(measureWaves(sway(12), 'flauta')?.rate).toBeCloseTo(2.8, 0)
  })

  it('nota lisa, nota caindo devagar e tremor miúdo não são vibrato', () => {
    for (const f of [() => 0, (t: number) => -0.1 * t, (t: number) => 0.03 * Math.sin(23 * t)])
      expect(measureWaves(hear(shaped(RATE, { seconds: 3.4, midi: (t) => 72 + f(t), gain: within(0.1, 3.3), ...ROOM })).points, 'gaita')).toBeNull()
  })

  it('ondas desiguais são ouvidas, mas não passam por iguais', () => {
    // Cada onda com o seu tamanho e a sua duração, até 35% para cada lado.
    const rand = random(2)
    const waves: { at: number; long: number; size: number }[] = []
    for (let at = 0; at < 4; at += waves.at(-1)!.long) waves.push({ at, long: 0.2 * (1 + 0.35 * (rand() * 2 - 1)), size: 0.2 * (1 + 0.525 * (rand() * 2 - 1)) })
    const midi = (t: number) => {
      const w = waves.findLast((o) => o.at <= t)!
      return 72 + w.size * Math.sin((2 * Math.PI * (t - w.at)) / w.long)
    }
    const w = measureWaves(hear(shaped(RATE, { seconds: 4, midi, gain: within(0.1, 3.8), noise: 0.05 })).points, 'gaita')
    expect(w).not.toBeNull()
    expect(w!.even).toBeLessThan(EVEN)
    expect(sayWaves(w, 'flauta', 3.7).what).toContain('desiguais')
  })

  it('diz o que está balançando conforme o instrumento', () => {
    expect(sourceOf('volume', 'gaita')).toContain('mão')
    expect(sourceOf('altura', 'flauta')).toContain('sopro')
    expect(sayWaves(null, 'gaita', 3).what).toBe('Ainda sem ondas que se repitam.')
    expect(sayWaves(null, 'gaita', 0.6).what).toBe('Curta demais para medir.')
  })
})

describe('articulação', () => {
  const COUNT = 8
  /** Oito notas sobre o clique, que também vaza para o microfone. Cada uma escapa até 8 ms do lugar. */
  function play(bpm: number, midi: number, share: number, { floor = 0, late = 0.06, force = (_: number): number => 1, off = (i: number) => ((i % 3) - 1) * 0.008, skip = -1 } = {}) {
    const beat = 60 / bpm
    const starts = Array.from({ length: COUNT }, (_, i) => 1 + i * beat + off(i))
    const played = starts.filter((_, i) => i !== skip)
    const clicks = Array.from({ length: COUNT }, (_, i) => 1 - late + i * beat)
    const { points, puffs } = hear(shaped(RATE, { seconds: 1.6 + COUNT * beat, midi: () => midi, gain: tongued(played, beat * share, force, floor), noise: 0.05, echo: 0.35, clicks, click: 0.5 }))
    return { played, a: measureAttacks(findAttacks(puffs, points, 0.008), { zero: 1, beat, count: COUNT }) }
  }

  it('conta exatamente as notas de 60 a 140 bpm, curtas, soltas e ligadas', () => {
    [60, 72, 90, 100, 120, 140].forEach((bpm, n) => {
      ([[0.35, 0, 'curtas'], [0.65, 0, 'soltas'], [0.9, 0.12, 'ligadas']] as const).forEach(([share, floor, touch], k) => {
        const midi = [57, 74, 91][(n + k) % 3]!
        const { played, a } = play(bpm, midi, share, { floor })
        const name = `${bpm} bpm, ${midi}, ${touch}`
        expect(a?.attacks.length, name).toBe(COUNT)
        expect(a!.touch, name).toBe(touch)
        expect(verdictOf(a!), name).toBe('iguais')
        const worst = Math.max(...a!.attacks.map((n, i) => Math.abs(n.from - played[i]! - a!.lag)))
        expect(worst, name).toBeLessThan(0.015)
      })
    })
  }, 90_000)

  it('nota que falta, notas grudadas e vibrato de mão', () => {
    expect(verdictOf(play(90, 74, 0.6, { skip: 4 }).a!)).toBe('faltou')
    const { points, puffs } = hear(shaped(RATE, { seconds: 6, midi: () => 72, gain: within(1, 5.5), noise: 0.03 }))
    expect(verdictOf(measureAttacks(findAttacks(puffs, points, 0.008), { zero: 1, beat: 0.6, count: COUNT })!)).toBe('juntas')
    for (const hz of [2, 5, 8]) {
      const hand = hear(shaped(RATE, { seconds: 6, midi: () => 72, gain: within(1, 5.5, (t) => decibels(4 * wave(hz)(t))), noise: 0.03 }))
      expect(findAttacks(hand.puffs, hand.points, 0.008), `${hz} Hz`).toHaveLength(1)
    }
  })

  it('percebe quem corre, quem atrasa, quem sai do clique e quem toca desigual', () => {
    expect(verdictOf(play(90, 74, 0.6, { off: (i) => -0.03 * i }).a!)).toBe('correu')
    expect(verdictOf(play(90, 74, 0.6, { off: (i) => 0.03 * i }).a!)).toBe('atrasou')
    expect(verdictOf(play(90, 74, 0.6, { off: (i) => (i % 2 ? 0.07 : -0.07) }).a!)).toBe('fora')
    expect(verdictOf(play(90, 74, 0.6, { force: (i) => (i % 2 ? 0.3 : 1) }).a!)).toBe('desiguais')
  })

  it('o atraso do aparelho não vira erro da pessoa', () => {
    const { a } = play(100, 74, 0.6, { off: () => 0.12 })
    expect(Math.abs(a!.lag - 0.12)).toBeLessThan(0.02)
    expect(verdictOf(a!)).toBe('iguais')
  })

  it('clique sozinho não é nota', () => {
    const { points, puffs } = hear(shaped(RATE, { seconds: 4, midi: () => 72, gain: () => 0, noise: 0.03, clicks: [0.5, 1, 1.5, 2, 2.5, 3], click: 1 }))
    expect(findAttacks(puffs, points, 0.008)).toHaveLength(0)
  })

  it('fala primeiro o que aconteceu', () => {
    const base: Articulation = { attacks: Array.from({ length: 8 }, () => ({ from: 0, to: 1, force: 0 })), wanted: 8, touch: 'curtas', fill: 0.3, even: 0.9, lag: 0, stray: 0.01, drift: 0, beats: [] }
    expect(sayAttacks(base, 'gaita').what).toBe('Oito notas iguais, no tempo.')
    expect(sayAttacks({ ...base, attacks: base.attacks.slice(3) }, 'flauta').what).toBe('Ouvi cinco de oito notas.')
    expect(sayAttacks(null, 'escaleta').how).toContain('"ta"')
  })
})

describe('melhores marcas', () => {
  it('gravação estragada, vazia ou antiga não derruba a tela', () => {
    for (const saved of [null, undefined, 7, 'x', { bends: 3 }, { bends: { '-4': null }, bpm: { gaita: '90' } }]) expect(parseMarks(saved)).toEqual({ bends: {}, waves: {}, attacks: {}, guide: {}, bpm: {} })
    expect(parseMarks({ bends: { "-4'": { held: 1.2, off: 3 } } }).bends["-4'"]?.held).toBe(1.2)
  })
})

it('toda lição que passa pelo laboratório existe e mede algo que o instrumento faz', () => {
  for (const id of LAB_LESSONS) {
    const lesson = lessonById(id)
    expect(lesson, id).toBeDefined()
    const { kind, target } = labOf(id)!
    if (kind !== 'bend') continue
    expect(lesson!.instrument, id).toBe('gaita')
    expect(PATH, id).toContain(target)
  }
})
