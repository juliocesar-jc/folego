// @vitest-environment jsdom
import abcjs from 'abcjs'
import { describe, expect, it } from 'vitest'
import { HARP_KEYS } from '../src/music/harmonica.ts'
import { buildInstrument, playOf, type Gear, type Instrument } from '../src/music/instrument.ts'
import { climb, FRESH, parseReading } from '../src/reading/level.ts'
import { compose, daily, LEAP, READING_LEVELS, type Phrase } from '../src/reading/phrase.ts'
import { readAloud, wallAbc } from '../src/reading/score.ts'
import { markOf } from '../src/reading/marks.ts'

const gear: Gear = { harp: 'C', flute: 'german', keys: 32 }
const harp = buildInstrument('gaita', gear)
const flute = buildInstrument('flauta', gear)
const keys = buildInstrument('escaleta', gear)
const thousand = (inst: Instrument, level: (typeof READING_LEVELS)[number], n = 1000): Phrase[] => {
  const all: Phrase[] = []
  for (let i = 0; i < n; i++) all.push(compose(inst, level, i * 7919 + level, all.at(-1)?.id))
  return all
}

/** As alturas que o desenhista entende do que foi escrito. */
const pitches = (tune: object) => (tune as { setUpAudio: (o: object) => { tracks: { cmd: string; pitch: number }[][] } }).setUpAudio({}).tracks.flat().filter((e) => e.cmd === 'note').map((e) => e.pitch)

describe('frases à primeira vista', () => {
  for (const inst of [harp, flute, keys]) for (const level of READING_LEVELS) {
    it(`mil frases: ${inst.id}, nível ${level}`, () => {
      const all = thousand(inst, level)
      all.forEach((p, i) => {
        expect(p.id).not.toBe(all[i - 1]?.id)
        expect(p.beats).toBe(4 * p.beatsPerBar)
        for (let k = 0; k < p.notes.length; k++) {
          const n = p.notes[k]!
          const play = playOf(inst, n.midi)
          if (!play || play.spot?.bend || play.spot?.over || n.spot?.bend) throw new Error(`não se toca: ${n.midi}`)
          // Nenhuma nota invade a seguinte nem atravessa a barra.
          const until = Math.min(p.notes[k + 1]?.start ?? p.beats, (Math.floor(n.start / p.beatsPerBar) + 1) * p.beatsPerBar)
          if (n.start + n.beats > until + 1e-9) throw new Error(`compasso estourado: ${p.id}`)
          if (k && Math.abs(n.midi - p.notes[k - 1]!.midi) > LEAP[level]) throw new Error(`salto grande demais: ${p.id}`)
        }
        for (let b = 0; b < 4; b++) expect(p.notes.some((n) => n.start === b * p.beatsPerBar)).toBe(true)
        // Sem pausa nos níveis baixos, os tempos fecham só com as notas.
        if (level < 4) expect(p.notes.reduce((s, n) => s + n.beats, 0)).toBe(p.beats)
        // Volta para casa numa nota longa.
        expect(p.notes.at(-1)!.beats).toBeGreaterThanOrEqual(2)
      })
      // Variedade de verdade, e não meia dúzia de moldes.
      expect(new Set(all.map((p) => p.id)).size).toBeGreaterThan(level === 1 ? 300 : 800)
      if (level > 1) expect(new Set(all.map((p) => p.beatsPerBar)).size).toBe(2)
    })
  }

  it('termina na casa do tom', () => {
    for (const level of READING_LEVELS) for (const p of thousand(keys, level, 100)) expect(p.home.startsWith(p.notes.at(-1)!.label)).toBe(true)
  })

  it('o teclado e a flauta escrevem Si bemol em Fá, e não Lá sustenido', () => {
    const names = thousand(keys, 5, 400).filter((p) => p.home === 'Fá maior').flatMap((p) => p.notes.map((n) => n.label))
    expect(names).toContain('Si♭')
    expect(names.join()).not.toContain('♯')
  })

  it('no menor, a sensível é escrita como sustenido', () => {
    const names = thousand(keys, 5, 1500).filter((p) => p.home === 'Sol menor' || p.home === 'Ré menor').flatMap((p) => p.notes.map((n) => n.label))
    expect(names).toContain('Fá♯')
    expect(names).not.toContain('Sol♭')
    expect(names).not.toContain('Ré♭')
    const minor = thousand(keys, 5, 1500).filter((p) => p.home === 'Sol menor').map((p) => ({ p, abc: wallAbc(p, 'escaleta') }))
    expect(minor.some(({ abc }) => abc.includes('^F') || abc.includes('^f'))).toBe(true)
    for (const { p, abc } of minor) {
      expect(abc).not.toMatch(/_[Gg]/)
      // O desenhista confere: a altura escrita é a altura tocada.
      const [tune] = abcjs.renderAbc('*', abc)
      expect(pitches(tune!)).toEqual(p.notes.map((n) => n.midi))
    }
  })

  it('serve para as sete gaitas e para a flauta barroca', () => {
    for (const level of READING_LEVELS) {
      for (const key of HARP_KEYS) thousand(buildInstrument('gaita', { ...gear, harp: key }), level, 60).forEach((p) => expect(p.notes.every((n) => n.spot && !n.spot.bend)).toBe(true))
      thousand(buildInstrument('flauta', { ...gear, flute: 'baroque' }), level, 60)
      thousand(buildInstrument('escaleta', { ...gear, keys: 37 }), level, 60)
    }
  })

  it('a pauta abre em todos os tons usados', () => {
    const drawn = new Set<string>()
    for (const inst of [flute, keys, ...HARP_KEYS.map((key) => buildInstrument('gaita', { ...gear, harp: key }))]) for (const level of READING_LEVELS) for (const p of thousand(inst, level, 80)) {
      const key = `${inst.id} ${inst.id === 'gaita' ? inst.harp.key : ''} ${p.home} ${p.beatsPerBar}`
      if (drawn.has(key)) continue
      drawn.add(key)
      const paper = document.createElement('div')
      const [tune] = abcjs.renderAbc(paper, wallAbc(p, inst.id, inst.id === 'gaita'), { add_classes: true })
      expect(tune!.warnings, key).toBeUndefined()
      expect(tune!.lines).toHaveLength(2)
      const sounding = tune!.lines.flatMap((l) => l.staff!.flatMap((s) => s.voices!.flat())).filter((v) => v.el_type === 'note' && v.pitches)
      expect(sounding, key).toHaveLength(p.notes.length)
      const written = tune!.lines.flatMap((l) => l.staff!.flatMap((s) => s.voices!.flat())).filter((v) => v.el_type === 'note').reduce((n, v) => n + v.duration! * 4, 0)
      expect(written, key).toBeCloseTo(p.beats)
      const heard = pitches(tune!)
      expect(heard, key).toEqual(p.notes.map((n) => n.midi - (inst.id === 'flauta' ? 12 : 0)))
    }
    expect(drawn.size).toBeGreaterThan(40)
  })

  it('diz a frase em palavras', () => {
    const p = compose(flute, 1, 3)
    expect(readAloud(p)).toMatch(/^Frase em Sol maior, 4 por 4\. Compasso 1: .+ Compasso 4: .+\.$/)
  })
})

describe('frase do dia', () => {
  it('é igual o dia inteiro e muda amanhã', () => {
    const today = daily(flute, 3, '2026-12-28')
    expect(daily(flute, 3, '2026-12-28')).toEqual(today)
    expect(daily(flute, 3, '2026-12-29').id).not.toBe(today.id)
    expect(daily(keys, 3, '2026-12-28').id).not.toBe(today.id)
  })
})

describe('nível', () => {
  it('sobe com duas boas seguidas e desce com duas difíceis', () => {
    let s = climb({ level: 2, run: 0 }, 95)
    expect(s).toEqual({ level: 2, run: 1 })
    s = climb(s, 90)
    expect(s).toEqual({ level: 3, run: 0 })
    s = climb(climb(s, 40), 59)
    expect(s).toEqual({ level: 2, run: 0 })
  })
  it('uma frase mediana zera a conta, e os extremos seguram', () => {
    expect(climb(climb({ level: 2, run: 1 }, 75), 95)).toEqual({ level: 2, run: 1 })
    expect(climb({ level: 2, run: -1 }, 95)).toEqual({ level: 2, run: 1 })
    expect(climb({ level: 5, run: 1 }, 100).level).toBe(5)
    expect(climb({ level: 1, run: -1 }, 0).level).toBe(1)
  })
  it('aguenta gravação estragada', () => {
    expect(parseReading('{')).toEqual(FRESH)
    expect(parseReading('{"levels":{"flauta":{"level":9}},"look":"x","day":3}')).toEqual(FRESH)
    const good = { pace: 'tempo', look: 'ambos', levels: { gaita: { level: 4, run: 1 } }, day: { date: '2026-12-28', of: { gaita: { level: 3, score: 80 } } } }
    expect(parseReading(JSON.stringify(good))).toEqual(good)
  })
})

describe('marcas na pauta', () => {
  it('no seu passo: de primeira, com um tropeço, com mais', () => {
    expect([1, 0.5, 0].map(markOf)).toEqual(['ok', 'off', 'wrong'])
  })
})
