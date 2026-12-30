import { drillsOf, lessonsOf, skillsOf, themeLessons, themesOf, type Lesson, type SkillId, type Theme } from '../content/lessons.ts'
import { GOAL_SONGS } from '../content/songs.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Level } from '../music/song.ts'
import { addDays, daysBetween, weekStart } from './days.ts'

export type SongMode = 'learn' | 'slow' | 'play'

/** Acerto por compasso, de 0 a 100. `from` é o primeiro compasso tocado; null é compasso sem nota. */
export interface BarMarks {
  from: number
  marks: (number | null)[]
}

export interface Attempt {
  id: string
  at: number
  day: string
  kind: 'drill' | 'song' | 'read' | 'tap' | 'ear' | 'breath' | 'jam'
  /** Sem valor nos registros antigos, que são todos de gaita. */
  instrument?: InstrumentId
  /** Exercício ou música. */
  ref: string
  mode?: SongMode
  /** De 0 a 100. */
  score: number
  skill?: SkillId
  lesson?: string
  /** Trecho ou versão facilitada: não conta para domínio nem recorde. */
  partial?: boolean
  /** Nota pedida e o que saiu errado, para achar padrões. */
  misses?: string[]
  /** Tocada num recital ou acompanhada de outro instrumento. */
  stage?: 'recital' | 'grupo'
  /** Exercício tocado com o metrônomo, em batidas por minuto. */
  tempo?: number
  /** Só músicas, e só nos registros feitos depois que o mapa existe. */
  bars?: BarMarks
}

export interface Practice {
  id: string
  at: number
  day: string
  seconds: number
  silent: boolean
}

export const PASS = 85
/** Um dia conta para a meta a partir de cinco minutos. */
export const DAY_SECONDS = 300
const INTERVALS = [1, 3, 7, 14, 30]

export type SkillState = 'new' | 'training' | 'mastered' | 'review'

export interface SkillReport {
  id: SkillId
  state: SkillState
  /** Média das três últimas tentativas. */
  recent: number | null
  /** Dia em que a revisão vence. */
  due: string | null
}

export function skillReport(id: SkillId, attempts: Attempt[], today: string): SkillReport {
  // Acertar no tempo prova também a técnica do exercício. Errar ali é questão de ritmo e não a derruba.
  const own = attempts.filter((a) => (a.skill === id || (a.tempo && a.score >= PASS && drillsOf(playedOn(a)).find((d) => d.id === a.ref)?.skill === id)) && !a.partial).toSorted((a, b) => a.at - b.at)
  if (own.length === 0) return { id, state: 'new', recent: null, due: null }

  // Um resultado por dia: o melhor. Repetir no mesmo dia não acelera a revisão.
  const byDay = new Map<string, number>()
  for (const a of own) byDay.set(a.day, Math.max(byDay.get(a.day) ?? 0, a.score))
  let step = 0
  let last = ''
  for (const [day, best] of byDay) {
    step = best >= PASS ? Math.min(step + 1, INTERVALS.length) : Math.max(0, step - 2)
    last = day
  }
  const due = addDays(last, INTERVALS[Math.max(0, step - 1)]!)
  const passedDays = [...byDay.values()].filter((s) => s >= PASS).length
  const recent = Math.round(own.slice(-3).reduce((n, a) => n + a.score, 0) / Math.min(3, own.length))
  const mastered = passedDays >= 2 && step > 0
  return { id, recent, due, state: mastered ? (due <= today ? 'review' : 'mastered') : 'training' }
}

export const playedOn = (a: Attempt): InstrumentId => a.instrument ?? 'gaita'

export const allSkills = (attempts: Attempt[], today: string, inst: InstrumentId = 'gaita'): SkillReport[] =>
  skillsOf(inst).map((id) => skillReport(id, attempts, today))

export type LessonState = 'open' | 'ahead' | 'done' | 'mastered'

const passDays = (lesson: Lesson, attempts: Attempt[]) =>
  new Set(attempts.filter((a) => a.lesson === lesson.id && !a.partial && a.score >= PASS).map((a) => a.day)).size

/** "ahead" pode ser aberta, mas o app avisa o que falta antes. */
export const lessonStates = (attempts: Attempt[], inst: InstrumentId = 'gaita') => statesOf(lessonsOf(inst), attempts, nextLesson(attempts, inst))
/** Uma lição da trilha principal que já foi feita conta também no tema. */
export const themeStates = (attempts: Attempt[], theme: Theme) => statesOf(themeLessons(theme), attempts, nextInTheme(attempts, theme))

function statesOf(list: Lesson[], attempts: Attempt[], next: Lesson | null): Map<string, LessonState> {
  const states = new Map<string, LessonState>()
  for (const lesson of list) {
    const days = passDays(lesson, attempts)
    if (days > 0) states.set(lesson.id, days >= 2 ? 'mastered' : 'done')
    else states.set(lesson.id, lesson.id === next?.id ? 'open' : 'ahead')
  }
  return states
}

/** Dias tentando a mesma lição antes de o coach variar com outra do mesmo nível. */
const PATIENCE = 3

/**
 * A primeira lição que falta. Técnicas como o bend levam semanas: depois de alguns
 * dias na mesma, o coach alterna com a seguinte do nível em vez de travar.
 */
export const nextLesson = (attempts: Attempt[], inst: InstrumentId = 'gaita'): Lesson | null =>
  nextOf(lessonsOf(inst), attempts, (l, first) => l.level === first.level)
/** Em um curso curto a ordem importa mais: só a lição seguinte entra na alternância. */
export const nextInTheme = (attempts: Attempt[], theme: Theme): Lesson | null => {
  const list = themeLessons(theme)
  return nextOf(list, attempts, (l, first) => list.indexOf(l) - list.indexOf(first) < 2)
}

function nextOf(list: Lesson[], attempts: Attempt[], near: (l: Lesson, first: Lesson) => boolean): Lesson | null {
  const missing = list.filter((l) => passDays(l, attempts) === 0)
  const first = missing[0]
  if (!first) return null
  const tried = (l: Lesson) => new Set(attempts.filter((a) => a.lesson === l.id).map((a) => a.day)).size
  if (tried(first) < PATIENCE) return first
  return missing.filter((l) => near(l, first)).toSorted((a, b) => Math.floor(tried(a) / PATIENCE) - Math.floor(tried(b) / PATIENCE))[0]!
}

/** A lição que vem depois desta, pulando as que já foram feitas. Dentro de um tema, continua nele. */
export function lessonAfter(lesson: Lesson, attempts: Attempt[], following?: string): Lesson | null {
  const themes = themesOf(lesson.instrument).filter((t) => t.lessons.includes(lesson.id))
  const main = lessonsOf(lesson.instrument)
  const theme = themes.find((t) => t.id === following) ?? (main.includes(lesson) ? undefined : themes[0])
  const list = theme ? themeLessons(theme) : main
  const rest = list.slice(list.indexOf(lesson) + 1)
  return rest.find((l) => passDays(l, attempts) === 0) ?? null
}

export const playerLevel = (attempts: Attempt[], inst: InstrumentId = 'gaita'): Level => {
  const missing = lessonsOf(inst).find((l) => passDays(l, attempts) === 0)
  return missing ? missing.level : 5
}

export interface SongReport {
  /** Melhor nota tocando a música inteira no andamento normal. */
  record: number | null
  stars: number
  learned: boolean
  slow: number | null
  learn: number | null
}

export const starsFor = (score: number) => (score >= 95 ? 3 : score >= 80 ? 2 : score >= 60 ? 1 : 0)

/** A nota que põe a música no repertório. */
export const LEARNED = 80

export function songReport(id: string, attempts: Attempt[], inst: InstrumentId = 'gaita'): SongReport {
  const best = (mode: SongMode) => {
    const scores = attempts.filter((a) => a.kind === 'song' && a.ref === id && a.mode === mode && !a.partial && playedOn(a) === inst).map((a) => a.score)
    return scores.length ? Math.max(...scores) : null
  }
  const record = best('play')
  return { record, stars: starsFor(record ?? 0), learned: (record ?? 0) >= LEARNED, slow: best('slow'), learn: best('learn') }
}

/** Dias até ouvir de novo uma música aprendida: cada volta bem tocada abre o espaço. */
const KEEP = [3, 7, 14, 30, 60]

/** Músicas já aprendidas, da mais esquecida para a mais fresca, com o dia em que vale voltar a cada uma. */
export function keptSongs(attempts: Attempt[], inst: InstrumentId): { id: string; due: string }[] {
  const days = new Map<string, Map<string, number>>()
  for (const a of attempts.toSorted((x, y) => x.at - y.at)) {
    if (a.kind !== 'song' || a.mode !== 'play' || a.partial || playedOn(a) !== inst) continue
    const own = days.get(a.ref) ?? new Map<string, number>()
    days.set(a.ref, own.set(a.day, Math.max(own.get(a.day) ?? 0, a.score)))
  }
  return [...days].flatMap(([id, own]) => {
    if (Math.max(...own.values()) < LEARNED) return []
    let step = 0
    let last = ''
    for (const [day, best] of own) {
      step = best >= LEARNED ? Math.min(step + 1, KEEP.length) : Math.max(0, step - 2)
      last = day
    }
    return [{ id, due: addDays(last, KEEP[Math.max(0, step - 1)]!) }]
  }).toSorted((a, b) => a.due.localeCompare(b.due))
}

/** Primeira música da meta que ainda não foi aprendida. */
export const nextGoal = (attempts: Attempt[], inst: InstrumentId = 'gaita'): string | null =>
  GOAL_SONGS.find((id) => !songReport(id, attempts, inst).learned) ?? null

/** Modo que faz sentido treinar agora. */
export function nextMode(id: string, attempts: Attempt[], inst: InstrumentId = 'gaita'): SongMode {
  const r = songReport(id, attempts, inst)
  // Quem já toca no ritmo não precisa voltar atrás só porque pulou uma etapa.
  if ((r.record ?? 0) >= 80 || (r.slow ?? 0) >= 80) return 'play'
  return (r.learn ?? 0) >= 80 ? 'slow' : 'learn'
}

export function trainedDays(practice: Practice[]): Set<string> {
  const total = new Map<string, number>()
  for (const p of practice) total.set(p.day, (total.get(p.day) ?? 0) + p.seconds)
  return new Set([...total].filter(([, s]) => s >= DAY_SECONDS).map(([day]) => day))
}

export interface Pause {
  from: string
  to: string
}

export interface Week {
  start: string
  done: number
  met: boolean
  /** Semana com pausa avisada: não conta como perdida. */
  paused: boolean
}

export function weeks(trained: Set<string>, goal: number, pauses: Pause[], today: string, count: number): Week[] {
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(weekStart(today), -7 * (count - 1 - i))
    const end = addDays(start, 6)
    const done = [...trained].filter((d) => d >= start && d <= end).length
    return { start, done, met: done >= goal, paused: pauses.some((p) => p.from <= end && p.to >= start) }
  })
}

/** Semanas cumpridas em seguida. Pausas não contam nem quebram; a semana atual só soma. */
export function weekStreak(all: Week[]): number {
  let streak = 0
  for (const [i, w] of all.toReversed().entries()) {
    if (w.met) streak++
    else if (i !== 0 && !w.paused) break
  }
  return streak
}

export const daysAway = (trained: Set<string>, today: string): number | null => {
  const last = [...trained].filter((d) => d < today).toSorted().at(-1)
  return last ? daysBetween(last, today) : null
}

/** Erros que mais se repetem nas últimas tentativas, como "-2" sair dobrada. */
export function frequentMisses(attempts: Attempt[], limit = 3): { tab: string; count: number }[] {
  const count = new Map<string, number>()
  for (const a of attempts.toSorted((x, y) => y.at - x.at).slice(0, 30)) {
    for (const m of new Set(a.misses)) count.set(m, (count.get(m) ?? 0) + 1)
  }
  return [...count].filter(([, n]) => n >= 2).toSorted((a, b) => b[1] - a[1]).slice(0, limit).map(([tab, n]) => ({ tab, count: n }))
}
