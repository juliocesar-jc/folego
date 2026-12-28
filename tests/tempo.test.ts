import { describe, expect, it } from 'vitest'
import type { Heard } from '../src/audio/listener.ts'
import { skillReport, type Attempt } from '../src/coach/progress.ts'
import { drillsOf, type SkillId } from '../src/content/lessons.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'
import { LATENCY, RhythmGrader, rhythmScore, tightFor } from '../src/practice/rhythm.ts'
import { attemptOf } from '../src/practice/task.ts'
import { bestTempo, dueTempo, inTempo, nextTempo, TEMPOS } from '../src/practice/tempo.ts'

const gear = { harp: 'C', flute: 'german', melodica: 32 } as unknown as Parameters<typeof buildInstrument>[1]
const all = INSTRUMENT_IDS.flatMap((id) => {
  const inst = buildInstrument(id, gear)
  return drillsOf(id).map((d) => ({ id: d.id, notes: playsOf(inst, d.notes) }))
})

describe('exercício no tempo', () => {
  it('todo exercício de nota solta vira compassos inteiros, com ar para respirar', () => {
    let ready = 0
    for (const { id, notes } of all) {
      const paced = inTempo(notes)
      if (!paced) continue
      ready++
      expect(paced.beats % 4, id).toBe(0)
      expect(paced.notes.length, id).toBeGreaterThanOrEqual(8)
      let run = 0
      paced.notes.forEach((n, i) => {
        const before = paced.notes[i - 1]
        if (before) expect(n.start, id).toBeGreaterThanOrEqual(before.start + before.beats)
        run = before && n.start === before.start + before.beats ? run + n.beats : n.beats
        // Mais de sete batidas sem pausa, a 60 bpm, já falta ar.
        expect(run, id).toBeLessThanOrEqual(7)
      })
      expect(paced.notes.at(-1)!.start + paced.notes.at(-1)!.beats, id).toBeLessThanOrEqual(paced.beats)
    }
    expect(ready).toBeGreaterThan(all.length * 0.7)
  })

  it('acorde e overblow ficam só no passo da pessoa', () => {
    for (const { notes } of all) if (notes.some((n) => n.chord || n.spot?.over)) expect(inTempo(notes)).toBeNull()
  })

  const play = (delay: (i: number) => number, beat = 1) => {
    const { notes } = inTempo(all.find((d) => inTempo(d.notes))!.notes)!
    const timed = notes.map((n) => ({ midi: n.midi, from: n.start * beat, to: (n.start + n.beats) * beat }))
    const grader = new RhythmGrader(timed, 0, tightFor(beat))
    for (let t = -1; t < timed.at(-1)!.to + 1; t += 0.02) {
      const i = timed.findIndex((n, k) => t >= n.from + delay(k) && t < Math.min(n.to - 0.1 + delay(k), (timed[k + 1]?.from ?? Infinity) + delay(k + 1) - 0.08))
      grader.push(t + LATENCY, i < 0 ? { kind: 'silence' } : { kind: 'note', midi: timed[i]!.midi, cents: 0 } as Heard)
    }
    return rhythmScore(grader.finish(), true)
  }
  it('no tempo vale 100, com atraso igual em todas também, e tropeço perde pontos', () => {
    expect(play(() => 0)).toBe(100)
    expect(play(() => 0.25)).toBe(100)
    expect(play((i) => (i % 2 ? 0.45 : 0))).toBeLessThan(85)
    // A 120 bpm, um quarto de segundo de vaivém é meia batida.
    expect(play((i) => (i % 2 ? 0.25 : 0), 0.5)).toBeLessThan(85)
    expect(play((i) => (i % 2 ? 0.05 : 0), 0.5)).toBe(100)
  })

  it('o ritmo não mexe no domínio da técnica, e o recorde de andamento só sobe com nota boa', () => {
    const drill = drillsOf('gaita')[0]!.id
    const made = (tempo: number, score: number) => ({ id: `${tempo}`, at: tempo, day: '2026-12-28', ...attemptOf({ kind: 'drill', ref: drill, tempo }, { score, misses: [] }, 0, 'gaita') }) as Attempt
    expect(made(60, 90).skill).toBe('ritmo')
    expect(attemptOf({ kind: 'drill', ref: drill }, { score: 90, misses: [] }, 0, 'gaita').skill).not.toBe('ritmo')
    const list = [made(60, 90), made(72, 88), made(84, 50)]
    expect(bestTempo(drill, list, 'gaita')).toBe(72)
    expect(bestTempo(drill, list, 'flauta')).toBeNull()
    expect(nextTempo(72)).toBe(84)
    expect(nextTempo(null)).toBe(TEMPOS[0])
    expect(nextTempo(120)).toBe(120)
  })
})

describe('o coach usa o metrônomo', () => {
  const inst = buildInstrument('gaita', gear)
  const drill = drillsOf('gaita').find((d) => dueTempo(d.id, [{ id: 'x', at: 1, day: '2026-12-01', kind: 'drill', ref: d.id, score: 90 }], inst))!
  const at = (day: string, extra: Partial<Attempt>): Attempt => ({ id: day, at: Date.parse(day), day, kind: 'drill', ref: drill.id, score: 90, ...extra })

  it('só depois que as notas saem bem', () => {
    expect(dueTempo(drill.id, [], inst)).toBeNull()
    expect(dueTempo(drill.id, [at('2026-12-01', { score: 70 })], inst)).toBeNull()
    expect(dueTempo(drill.id, [at('2026-12-01', {})], inst)).toBe(60)
  })
  it('acertar no tempo revisa a técnica; errar não a derruba', () => {
    const skill = drill.skill as SkillId
    const base = [at('2026-12-01', { skill }), at('2026-12-02', { skill })]
    const before = skillReport(skill, base, '2026-12-10')
    expect(before.state).toBe('review')
    expect(skillReport(skill, [...base, at('2026-12-10', { skill: 'ritmo', tempo: 60 })], '2026-12-10').state).toBe('mastered')
    expect(skillReport(skill, [...base, at('2026-12-10', { skill: 'ritmo', tempo: 60, score: 40 })], '2026-12-10')).toEqual(before)
  })
})
