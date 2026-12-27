import { POSTS_LIMIT, type NewPost } from '../../shared/social.ts'
import { weekStart } from '../coach/days.ts'
import { playedOn, playerLevel, starsFor, type Attempt } from '../coach/progress.ts'
import type { InstrumentId } from '../music/instrument.ts'

interface History {
  attempts: Attempt[]
  trained: Set<string>
  goal: number
  /** Quando o perfil nasceu: o que veio antes não vira anúncio. */
  since: number
  /** Músicas do catálogo. As importadas ficam de fora. */
  isPublic: (song: string) => boolean
}

const INSTRUMENTS: InstrumentId[] = ['gaita', 'flauta', 'escaleta']

/** Conquistas que valem contar aos amigos: música aprendida, três estrelas, meta da semana e nível novo. */
export function milestones({ attempts, trained, goal, since, isPublic }: History): NewPost[] {
  const posts: NewPost[] = []
  const inOrder = attempts.toSorted((a, b) => a.at - b.at)
  const best = new Map<string, number>()
  for (const a of inOrder) {
    if (a.kind !== 'song' || a.mode !== 'play' || a.partial || !isPublic(a.ref)) continue
    const stars = starsFor(a.score)
    if (stars < 2 || stars <= (best.get(a.ref) ?? 0)) continue
    best.set(a.ref, stars)
    if (a.at >= since) posts.push({ kind: 'musica', ref: a.ref, value: stars, at: a.at })
  }
  const byWeek = new Map<string, string[]>()
  for (const d of [...trained].toSorted()) byWeek.set(weekStart(d), [...(byWeek.get(weekStart(d)) ?? []), d])
  for (const [week, days] of byWeek) {
    const last = days[goal - 1]
    if (!last) continue
    // O fim do dia em que a meta fechou, no fuso da pessoa.
    const at = new Date(`${last}T23:59:59`).getTime()
    if (at >= since) posts.push({ kind: 'semana', ref: week, value: goal, at })
  }
  const before = attempts.filter((a) => a.at < since)
  const news = inOrder.at(-1)?.at ?? 0
  for (const inst of INSTRUMENTS) {
    if (!attempts.some((a) => a.at >= since && playedOn(a) === inst)) continue
    const mine = (list: Attempt[]) => playerLevel(list.filter((a) => playedOn(a) === inst), inst)
    const now = mine(attempts)
    if (now > mine(before) && now >= 1) posts.push({ kind: 'nivel', ref: inst, value: now, at: news })
  }
  return posts.toSorted((a, b) => b.at - a.at).slice(0, POSTS_LIMIT)
}

export interface Member {
  /** null para quem prefere não mostrar. */
  week: string | null
  days: number
  goal: number
}

/** Cada pessoa soma até a própria meta: ninguém precisa treinar pelos outros. */
export function teamWeek(members: Member[], week: string): { done: number; goal: number } {
  return members.filter((m) => m.week !== null).reduce((t, m) => ({ done: t.done + (m.week === week ? Math.min(m.days, m.goal) : 0), goal: t.goal + m.goal }), { done: 0, goal: 0 })
}
