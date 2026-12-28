import { allLessonsOf, drillById, drillsOf, jamsOf, lessonsOf } from '../content/lessons.ts'
import { findSong } from '../content/songs.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Block } from './plan.ts'

export type BlockKind = Block['kind']

export const KIND_NAME: Record<BlockKind, string> = {
  breath: 'Respiração', drill: 'Exercício de técnica', lesson: 'Lição', song: 'Música', read: 'Ler e encontrar a nota',
  tap: 'Ritmo com as mãos', ear: 'Ouvido', jam: 'Tocar livre',
}
export const MAX_BLOCKS = 12
const MODES = ['learn', 'slow', 'play']

export const KINDS = (inst: InstrumentId) =>
  (Object.keys(KIND_NAME) as BlockKind[]).filter((k) => k !== 'jam' || jamsOf(inst).length > 0)

export function newBlock(kind: BlockKind, inst: InstrumentId, song: string): Block {
  switch (kind) {
    case 'breath': return { kind, seconds: 60 }
    case 'drill': return { kind, ref: drillsOf(inst)[0]!.id, seconds: 180 }
    case 'lesson': return { kind, ref: lessonsOf(inst)[0]!.id, seconds: 300 }
    case 'song': return { kind, ref: song, mode: 'learn', seconds: 240 }
    case 'tap': return { kind, ref: song, seconds: 120 }
    case 'jam': return { kind, ref: jamsOf(inst)[0]!.id, seconds: 180 }
    case 'read':
    case 'ear': return { kind, seconds: 120 }
  }
}

const between = (n: unknown, low: number, high: number) => typeof n === 'number' && n >= low && n <= high

/** Confere um bloco que veio de fora: arquivo, outro aparelho ou IA. */
export function isBlock(b: unknown, inst: InstrumentId): b is Block {
  const x = b as Record<string, unknown> | null
  if (!x || typeof x !== 'object' || !between(x.seconds, 15, 3600)) return false
  if (x.tempo !== undefined && !(Number.isInteger(x.tempo) && between(x.tempo, 40, 160))) return false
  if (x.reps !== undefined && !(Number.isInteger(x.reps) && between(x.reps, 1, 10))) return false
  if (x.speed !== undefined && !between(x.speed, 0.3, 1.2)) return false
  const ref = String(x.ref ?? '')
  switch (x.kind) {
    case 'breath':
    case 'read':
    case 'ear': return true
    case 'drill': return drillsOf(inst).some((d) => d.id === ref) && Boolean(drillById(ref))
    case 'lesson': return allLessonsOf(inst).some((l) => l.id === ref)
    case 'jam': return jamsOf(inst).some((j) => j.id === ref)
    case 'song': return Boolean(findSong(ref)) && MODES.includes(String(x.mode))
    case 'tap': return Boolean(findSong(ref))
    default: return false
  }
}
