import { SKILLS, type SkillId } from '../content/lessons.ts'
import { arrange, type Arrangement } from '../music/arrange.ts'
import { instrumentLabel, type Instrument } from '../music/instrument.ts'
import type { Level, Song } from '../music/song.ts'
import type { Attempt } from './progress.ts'

/** Mais rápido que isto, em segundos por nota, já pede a língua. */
const QUICK = 0.25

const isBlack = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12)

/** Técnicas que a música exige além do básico. */
export function needsOf(inst: Instrument, { notes }: Arrangement, bpm: number): SkillId[] {
  const need = new Set<SkillId>()
  const quick = notes.filter((n) => (n.beats * 60) / bpm < QUICK).length > notes.length * 0.04
  const steps = notes.slice(1).map((n, i) => [notes[i]!, n] as const)
  if (inst.id === 'gaita') {
    if (quick) need.add('articulacao')
    if (steps.filter(([a, b]) => Math.abs(a.spot!.hole - b.spot!.hole) > 1).length > notes.length * 0.12) need.add('saltos')
    for (const { spot } of notes) {
      const { hole, bend = 0, over, dir } = spot!
      if (over) need.add('overblow')
      else if (bend && hole > 7) need.add('bends-soprados')
      else if (bend) need.add(hole === 4 || hole === 6 || (hole === 3 && bend === 1) ? 'bends' : 'bends-fundos')
      if (hole > 7) need.add('agudos')
      if (hole < 3 || (hole === 3 && dir === 'blow')) need.add('graves')
    }
  } else if (inst.id === 'flauta') {
    if (notes.some((n) => n.midi < 79)) need.add('f-direita')
    if (notes.some((n) => isBlack(n.midi))) need.add('f-alteracoes')
    if (notes.some((n) => n.midi >= 88)) need.add('f-agudo')
  } else {
    const midis = notes.map((n) => n.midi)
    if (Math.max(...midis) - Math.min(...midis) > 7) need.add('e-polegar')
    if (midis.some(isBlack)) need.add('e-pretas')
    if (steps.some(([a, b]) => Math.abs(a.midi - b.midi) > 9)) need.add('e-saltos')
  }
  return [...need]
}

export const levelOf = (needs: SkillId[]): Level => Math.max(1, ...needs.map((n) => SKILLS[n].level)) as Level

export interface Fit {
  arrangement: Arrangement
  needs: SkillId[]
  level: Level
}

const cache = new WeakMap<Song, Map<string, Fit>>()

/** Arranjo e exigências da música no instrumento. Guardado, porque a biblioteca pergunta por todas de uma vez. */
export function fitOf(song: Song, inst: Instrument): Fit {
  const key = instrumentLabel(inst) + (inst.id === 'flauta' ? inst.system : '')
  const known = cache.get(song) ?? new Map<string, Fit>()
  cache.set(song, known)
  let fit = known.get(key)
  if (!fit) {
    const arrangement = arrange(song, inst)
    const needs = needsOf(inst, arrangement, song.bpm)
    fit = { arrangement, needs, level: levelOf(needs) }
    known.set(key, fit)
  }
  return fit
}

/** Técnicas que já deram certo pelo menos uma vez. */
export const knownSkills = (attempts: Attempt[]): Set<SkillId> =>
  new Set(attempts.flatMap((a) => (a.skill && !a.partial && a.score >= 85 ? [a.skill] : [])))

export type Distance = 'near' | 'step' | 'far'

export function distance(needs: SkillId[], known: Set<SkillId>): Distance {
  const missing = needs.filter((n) => !known.has(n)).length
  return missing === 0 ? 'near' : missing === 1 ? 'step' : 'far'
}
