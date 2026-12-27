import type { Heard } from '../audio/listener.ts'
import { tab, type Harp, type HarpNote } from './harmonica.ts'
import { chordOf } from './chords.ts'
import { noteName } from './notes.ts'

export type TrialKind = 'quick' | 'full'
export type Outcome = 'ok' | 'missed' | 'skipped'

export interface TrialItem {
  hole: number
  dir: HarpNote['dir']
  midi: number
  outcome: Outcome | null
  /** Notas que o app ouviu antes de reconhecer a pedida. */
  others: string[]
}

export interface Trial {
  kind: TrialKind
  items: TrialItem[]
  index: number
  last: Heard | null
  /** Nota recém-acertada: ela não conta como tentativa da próxima até ser solta. */
  holding: number | null
}

export function startTrial(harp: Harp, kind: TrialKind): Trial {
  const notes = kind === 'quick' ? harp.notes.filter((n) => n.hole >= 4 && n.hole <= 7) : harp.notes
  return {
    kind,
    items: notes.map((n) => ({ ...n, outcome: null, others: [] })),
    index: 0,
    last: null,
    holding: null,
  }
}

export const target = (t: Trial): TrialItem | undefined => t.items[t.index]

export function describeHeard(h: Heard): string {
  if (h.kind === 'two') return `${h.holes.map((hole) => tab({ hole, dir: h.dir })).join('+')}`
  if (h.kind === 'chord') return chordOf(h.midis)?.letter ?? h.midis.map((m) => noteName(m).letter).join('+')
  const cents = 'cents' in h ? ` (${h.cents > 0 ? '+' : ''}${h.cents})` : ''
  if (h.kind === 'note') return h.notes.map(tab).join(' ou ') + cents
  if (h.kind === 'bend') return `${tab(h.from)} dobrada para ${noteName(h.midi).letter}${cents}`
  return h.kind
}

function close(t: Trial, outcome: Outcome, holding: number | null): Trial {
  const items = t.items.map((it, i) => (i === t.index ? { ...it, outcome } : it))
  return { ...t, items, index: t.index + 1, last: null, holding }
}

export function hear(t: Trial, h: Heard): Trial {
  const want = target(t)
  if (!want) return t
  const midi = 'midi' in h ? h.midi : null
  if (midi !== null && midi === t.holding) return t
  if (h.kind === 'note' && midi === want.midi) return close(t, 'ok', midi)
  const items = t.items.map((it, i) => (i === t.index ? { ...it, others: [...it.others, describeHeard(h)] } : it))
  return { ...t, items, last: h, holding: null }
}

export const release = (t: Trial): Trial => (t.holding === null ? t : { ...t, holding: null })
export const markMissed = (t: Trial): Trial => close(t, 'missed', null)
export const skip = (t: Trial): Trial => close(t, 'skipped', null)

export interface Score {
  ok: number
  tried: number
  skipped: number
}

export function score(items: Pick<TrialItem, 'outcome'>[]): Score {
  const count = (o: Outcome) => items.filter((i) => i.outcome === o).length
  const ok = count('ok')
  return { ok, tried: ok + count('missed'), skipped: count('skipped') }
}

export const TARGET_RATE = 0.95
