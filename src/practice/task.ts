import { drillById, jamName, type SkillId } from '../content/lessons.ts'
import { songById } from '../content/songs.ts'
import type { Attempt, BarMarks, SongMode } from '../coach/progress.ts'
import type { Block } from '../coach/plan.ts'
import { percent } from './speeds.ts'
import { tab } from '../music/harmonica.ts'
import type { Together } from '../music/duet.ts'
import type { InstrumentId, Play } from '../music/instrument.ts'

/** O que a pessoa vai fazer agora, sem depender de treino, lição ou música avulsa. */
export type Task =
  /** Com `tempo`, o mesmo exercício corre com o metrônomo. */
  | { kind: 'drill'; ref: string; tempo?: number }
  | { kind: 'song'; ref: string; mode: SongMode; bars?: [number, number]; record?: boolean; speed?: number; together?: Together }
  | { kind: 'breath'; seconds: number }
  /** Com `notes`, a pergunta vem escrita na pauta. */
  | { kind: 'read'; notes?: string }
  | { kind: 'tap'; ref: string }
  | { kind: 'ear' }
  | { kind: 'jam'; ref: string; seconds: number }

export interface Outcome {
  score: number
  misses: string[]
  /** Quantas notas saíram, mesmo depois de errar. */
  played?: number
  /** Trecho com mais erros, em compassos. */
  hard?: [number, number]
  /** Acerto por compasso do que foi tocado, contando do começo do trecho. */
  bars?: BarMarks
  /** Notas certas que entraram antes ou depois da hora. */
  off?: number
  /** Destas, as que entraram antes, as que entraram depois e as iguais que saíram num sopro só. */
  early?: number
  late?: number
  joined?: number
  /** Notas longas que acabaram cedo, e notas que seguiram soando na pausa. */
  cut?: number
  over?: number
  /** Tocar livre que não vale como feito: durou pouco ou o microfone quase não ouviu notas. */
  short?: 'time' | 'quiet'
  recording?: Blob
  /** Segundo da gravação em que a música começa. */
  lead?: number
}

/** O trecho que veio no endereço, "de=6&ate=8", se existir nesta música. */
export function partFrom(options: string, total: number): [number, number] | undefined {
  const q = new URLSearchParams(options)
  const [from, to] = [Number(q.get('de')), Number(q.get('ate'))]
  return Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to > from && to <= total ? [from, to] : undefined
}

/** Com quem a pessoa vai tocar, do endereço: "grupo=trio&voz=2". */
export function togetherFrom(options: string): Together | undefined {
  const q = new URLSearchParams(options)
  const group = q.get('grupo')
  return group === 'dueto' || group === 'trio' ? { trio: group === 'trio', part: q.get('voz') === '2' ? 'second' : 'melody' } : undefined
}

export const needsMic = (t: Task) => t.kind === 'drill' || t.kind === 'song'
/** Feito é feito: não tem nota. */
export const ungraded = (t: Task) => t.kind === 'breath' || t.kind === 'jam'
export const missOf = (p: Play) => (!p.chord && p.spot ? tab(p.spot) : p.label)

export function taskOf(block: Block): Task | null {
  switch (block.kind) {
    case 'lesson': return null
    case 'breath': return { kind: 'breath', seconds: Math.min(block.seconds, 90) }
    case 'drill': return { kind: 'drill', ref: block.ref, ...(block.tempo ? { tempo: block.tempo } : {}) }
    case 'song': return { kind: 'song', ref: block.ref, mode: block.mode, ...(block.speed ? { speed: block.speed } : {}) }
    case 'tap': return { kind: 'tap', ref: block.ref }
    case 'read': return { kind: 'read' }
    case 'ear': return { kind: 'ear' }
    case 'jam': return { kind: 'jam', ref: block.ref, seconds: block.seconds }
  }
}

export const MODE_NAME: Record<SongMode, string> = { learn: 'Aprender', slow: 'Ritmo lento', play: 'Tocar' }

export function taskTitle(t: Task): string {
  switch (t.kind) {
    case 'drill': return `${drillById(t.ref).title}${t.tempo ? `, a ${t.tempo} bpm` : ''}`
    case 'song': return `${songById(t.ref).title}, ${t.together?.part === 'second' ? 'segunda voz, ' : ''}${MODE_NAME[t.mode].toLowerCase()}${t.mode === 'slow' && t.speed ? `, a ${percent(t.speed)}` : ''}`
    case 'tap': return `Ritmo: ${songById(t.ref).title}`
    case 'breath': return 'Respiração'
    case 'read': return t.notes ? 'Ler a nota na pauta' : 'Ler e encontrar a nota'
    case 'ear': return 'Ouvido'
    case 'jam': return jamName(t.ref)
  }
}

export function attemptOf(t: Task, o: Outcome, ease: number, instrument: InstrumentId, lesson?: string): Omit<Attempt, 'id' | 'at' | 'day'> {
  const base = { score: o.score, misses: o.misses, instrument, ...(lesson ? { lesson } : {}) }
  const partial = ease > 0
  switch (t.kind) {
    // No tempo, o que está em prova é o ritmo: errar ali não tira o domínio da técnica.
    case 'drill': return { ...base, kind: 'drill', ref: t.ref, skill: t.tempo ? 'ritmo' : drillById(t.ref).skill as SkillId, ...(t.tempo ? { tempo: t.tempo } : {}), partial }
    case 'song': {
      // Mais devagar que o original não vale recorde.
      const reduced = t.bars !== undefined || t.together?.part === 'second' || (t.mode === 'play' && t.speed !== undefined && t.speed < 1) || (t.mode === 'slow' && t.speed !== undefined && t.speed < 0.6)
      // A segunda voz do dueto é outra melodia: não pinta o mapa desta.
      const bars = t.together?.part !== 'second' && o.bars && { ...o.bars, from: o.bars.from + (t.bars?.[0] ?? 0) }
      return { ...base, ...(bars ? { bars } : {}), ...(t.together ? { stage: 'grupo' as const } : {}), kind: 'song', ref: t.ref, mode: t.mode, partial: partial || reduced, ...(t.mode === 'learn' ? {} : { skill: 'ritmo' as const }) }
    }
    case 'tap': return { ...base, kind: 'tap', ref: t.ref, skill: 'ritmo', partial }
    case 'jam': return { ...base, kind: 'jam', ref: t.ref }
    default: return { ...base, kind: t.kind, ref: t.kind }
  }
}
