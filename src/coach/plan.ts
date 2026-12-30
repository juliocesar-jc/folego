import {
  drillById, drillsOf, jamName, lessonById, lessonsOf, SKILLS, themeById, themeLessons, themesOf, type Lesson, type SkillId, type Theme,
} from '../content/lessons.ts'
import { allSongs, everySong, findSong, songById } from '../content/songs.ts'
import type { Instrument, InstrumentId } from '../music/instrument.ts'
import {
  allSkills, daysAway, nextGoal, nextInTheme, nextLesson, keptSongs, nextMode, playerLevel, songReport, trainedDays, type Attempt, type Practice, type SongMode,
} from './progress.ts'
import { dueTempo } from '../practice/tempo.ts'
import { distance, fitOf, knownSkills } from './reach.ts'

/** Só nos treinos montados pela pessoa. */
interface Custom {
  reps?: number
}

export type Block =
  | { kind: 'breath'; seconds: number }
  | { kind: 'lesson'; ref: string; seconds: number }
  /** Com `tempo`, corre com o metrônomo, em batidas por minuto. */
  | ({ kind: 'drill'; ref: string; seconds: number; review?: boolean; tempo?: number } & Custom)
  /** `speed` é a fração do andamento original; sem ela, vale a do modo. */
  /** `review`: já é do repertório e volta para não ser esquecida. */
  | ({ kind: 'song'; ref: string; mode: SongMode; seconds: number; speed?: number; review?: boolean } & Custom)
  | { kind: 'read'; seconds: number }
  | { kind: 'tap'; ref: string; seconds: number }
  | { kind: 'ear'; seconds: number }
  | { kind: 'jam'; ref: string; seconds: number }

export type Focus = { skill: SkillId } | { song: string }

export interface Context {
  attempts: Attempt[]
  practice: Practice[]
  today: string
  goalSong: string | null
  /** Trilha por tema escolhida para o treino do dia. Sem ela, vale a principal. */
  theme?: string | null
  instrument: Instrument
}

export interface Plan {
  title: string
  why: string
  silent: boolean
  blocks: Block[]
}

export const SILENT_KINDS: Block['kind'][] = ['breath', 'read', 'tap', 'ear']
/** Fechamento: resultado e o que vem no próximo treino. */
export const CLOSING = 60

/** Reparte o tempo na proporção dos pesos, em múltiplos de 30 segundos. */
function share(minutes: number, weights: number[]): number[] {
  const total = Math.max(120, minutes * 60 - CLOSING)
  const sum = weights.reduce((a, b) => a + b, 0)
  const parts = weights.map((w) => Math.max(30, Math.floor((total * w) / sum / 30) * 30))
  parts[parts.length - 1]! += Math.max(0, total - parts.reduce((a, b) => a + b, 0))
  return parts
}

const timed = (minutes: number, items: [number, (seconds: number) => Block][]): Block[] => {
  const parts = share(minutes, items.map(([w]) => w))
  return items.map(([, make], i) => make(parts[i]!))
}

/** Exercícios da técnica, do que foi menos treinado para o mais treinado. */
function drillsFor(skill: SkillId, attempts: Attempt[], inst: InstrumentId): string[] {
  const times = (id: string) => attempts.filter((a) => a.ref === id).length
  // Rever um ritmo que ninguém ensinou não é revisão: os de ritmo só voltam depois da lição.
  return drillsOf(inst).filter((d) => d.skill === skill && (!d.rhythm || times(d.id) > 0)).map((d) => d.id).toSorted((a, b) => times(a) - times(b))
}

/** Técnicas para revisar, misturadas: vencidas primeiro, depois as mais fracas. */
export function reviewSkills({ attempts, today, instrument: { id } }: Context): SkillId[] {
  return allSkills(attempts, today, id)
    .filter((s) => s.state !== 'new' && drillsFor(s.id, attempts, id).length > 0)
    .toSorted((a, b) => Number((b.due ?? '') <= today) - Number((a.due ?? '') <= today) || (a.recent ?? 0) - (b.recent ?? 0))
    .map((s) => s.id)
}

/** A música aprendida que mais precisa voltar hoje. A da meta já está no treino. */
export function dueSong(ctx: Context): string | null {
  const goal = goalOf(ctx)
  return keptSongs(ctx.attempts, ctx.instrument.id).find((s) => s.due <= ctx.today && s.id !== goal && findSong(s.id))?.id ?? null
}
const songBlock = (id: string, ctx: Context) => (seconds: number): Block =>
  ({ kind: 'song', ref: id, mode: nextMode(id, ctx.attempts, ctx.instrument.id), seconds })
/** O texto do treino como ele está agora: trocar a música do repertório muda a frase. */
export function whyOf(plan: Plan): string {
  const old = plan.blocks.find((b) => b.kind === 'song' && b.review)
  return old?.kind === 'song' ? `${plan.why} Do seu repertório volta ${songById(old.ref).title}, para não esquecer.` : plan.why
}
const drillBlock = (id: string) => (seconds: number): Block => ({ kind: 'drill', ref: id, seconds })
/** Do nível 2 em diante, revisar o que já sai bem é tocar no tempo. */
const reviewBlock = (id: string, { attempts, instrument }: Context) => (seconds: number): Block => {
  const tempo = playerLevel(attempts, instrument.id) >= 2 ? dueTempo(id, attempts, instrument) : null
  return { kind: 'drill', ref: id, seconds, review: true, ...(tempo ? { tempo } : {}) }
}
const breath = (seconds: number): Block => ({ kind: 'breath', seconds })

/** Músicas da mais acessível para a mais exigente no instrumento em uso. */
export function byReach({ attempts, instrument }: Context) {
  const known = knownSkills(attempts)
  const order = { near: 0, step: 1, far: 2 }
  return allSongs()
    .map((song) => ({ song, ...fitOf(song, instrument) }))
    .filter((s) => s.arrangement.missing === 0)
    .toSorted((a, b) => order[distance(a.needs, known)] - order[distance(b.needs, known)] || a.level - b.level)
    .map((s) => s.song)
}

/** A música escolhida vale até ser aprendida; depois segue a lista da meta e, no fim dela, a próxima ao alcance. */
export function goalOf(ctx: Context): string {
  const learned = (id: string) => songReport(id, ctx.attempts, ctx.instrument.id).learned
  if (ctx.goalSong && !learned(ctx.goalSong)) return ctx.goalSong
  return nextGoal(ctx.attempts, ctx.instrument.id) ?? byReach(ctx).find((s) => !learned(s.id))?.id ?? 'saints'
}

/** A lição do dia: do tema escolhido enquanto ele durar, depois da trilha principal. */
export function dueLesson(ctx: Pick<Context, 'attempts' | 'theme' | 'instrument'>): { lesson: Lesson | null; theme: Theme | null } {
  const theme = ctx.theme ? themeById(ctx.theme) : undefined
  const own = theme?.instrument === ctx.instrument.id ? nextInTheme(ctx.attempts, theme) : null
  return own && theme ? { lesson: own, theme } : { lesson: nextLesson(ctx.attempts, ctx.instrument.id), theme: null }
}

const WARMUP: Record<InstrumentId, string> = { gaita: 'troca-andando', flauta: 'f-sol-la-si', escaleta: 'e-sobe-desce' }
const WEAK: Record<InstrumentId, SkillId> = { gaita: 'aspirar', flauta: 'f-sopro', escaleta: 'e-cinco' }
const LONG: Record<InstrumentId, SkillId> = { gaita: 'respirar', flauta: 'f-sopro', escaleta: 'e-sopro' }
/** Técnicas do modelo de treino de som limpo. */
const CLEAN: Record<InstrumentId, [SkillId, SkillId, SkillId]> = {
  gaita: ['soprar', 'aspirar', 'vizinhos'], flauta: ['f-esquerda', 'f-direita', 'f-articulacao'], escaleta: ['e-cinco', 'e-articulacao', 'e-polegar'],
}
const THE: Record<InstrumentId, string> = { gaita: 'a gaita', flauta: 'a flauta', escaleta: 'a escaleta' }

export function silentPlan(ctx: Context, minutes: number): Plan {
  const song = goalOf(ctx)
  return {
    title: 'Treino silencioso', silent: true,
    why: `Sem tocar ${THE[ctx.instrument.id]}: respiração, leitura, ritmo e escuta no fone.`,
    blocks: timed(minutes, [
      [2, breath], [3, (seconds) => ({ kind: 'read', seconds })],
      [3, (seconds) => ({ kind: 'tap', ref: song, seconds })], [3, (seconds) => ({ kind: 'ear', seconds })],
    ]),
  }
}

export function dailyPlan(ctx: Context, minutes: number): Plan {
  const inst = ctx.instrument.id
  const song = goalOf(ctx)
  const review = reviewSkills(ctx)
  const away = daysAway(trainedDays(ctx.practice), ctx.today)
  if (away !== null && away > 7 && review.length) {
    const known = everySong().find((s) => songReport(s.id, ctx.attempts, inst).learned)?.id ?? song
    return {
      title: 'Retomada leve', silent: false,
      why: `Faz ${away} dias desde o último treino. Hoje é curto e só com o que você já conhece.`,
      blocks: timed(Math.min(minutes, 8), [
        [2, breath], [3, (seconds) => ({ kind: 'drill', ref: drillsFor(review[0]!, ctx.attempts, inst)[0]!, seconds, review: true })], [3, songBlock(known, ctx)],
      ]),
    }
  }

  const { lesson, theme } = dueLesson(ctx)
  // A primeira lição já traz a respiração: fazer duas vezes seguidas cansa antes de tocar.
  const items: [number, (s: number) => Block][] = lesson?.exercise.kind === 'breath' ? [] : [[2, breath]]
  // A revisão varia do que a lição do dia já vai treinar.
  const fresh = lesson?.exercise.kind === 'drill' ? drillById(lesson.exercise.drill).skill : null
  const old = minutes >= 10 ? dueSong(ctx) : null
  // Em dez minutos não cabem as duas revisões: a música que venceu passa na frente da técnica.
  const picks = old && minutes < 15 ? [] : review.filter((s) => s !== fresh).slice(0, minutes >= 20 ? 2 : 1)
  if (old) items.push([3, (seconds) => ({ kind: 'song', ref: old, mode: 'play', seconds, review: true })])
  for (const skill of picks) items.push([3 / picks.length, reviewBlock(drillsFor(skill, ctx.attempts, inst)[0]!, ctx)])
  const weakest = review.find((s) => !picks.includes(s)) ?? WEAK[inst]
  items.push(
    lesson
      ? [lesson.exercise.kind === 'breath' ? 3 : 5, (seconds) => ({ kind: 'lesson', ref: lesson.id, seconds })]
      : [5, drillBlock(drillsFor(weakest, ctx.attempts, inst)[0]!)],
    [4, songBlock(song, ctx)],
  )
  return {
    title: 'Treino do dia', silent: false,
    why: lesson && theme
      ? `Antes dela, uma lição de ${theme.name}: ${lesson.title}.`
      : lesson
      ? `Antes dela, uma lição nova: ${lesson.title.toLowerCase()}.`
      : `Antes dela, um reforço em ${SKILLS[weakest].name.toLowerCase()}.`,
    blocks: timed(minutes, items),
  }
}

const JAM_OF: Partial<Record<SkillId, string>> = { improviso: 'menor', 'e-acordes': 'e-acordes', 'e-improviso': 'e-livre' }

export function focusPlan(ctx: Context, focus: Focus, minutes: number): Plan {
  const inst = ctx.instrument.id
  if ('song' in focus) {
    const { title } = songById(focus.song)
    return {
      title: `Foco: ${title}`, silent: false, why: 'Aquecimento curto e o resto do tempo na música.',
      blocks: timed(minutes, [[1, breath], [2, drillBlock(WARMUP[inst])], [6, songBlock(focus.song, ctx)]]),
    }
  }
  const ids = drillsFor(focus.skill, ctx.attempts, inst).slice(0, 4)
  const jam = JAM_OF[focus.skill]
  return {
    title: `Foco: ${SKILLS[focus.skill].name}`, silent: false, why: SKILLS[focus.skill].tip,
    blocks: focus.skill === 'ritmo'
      ? timed(minutes, [[1, breath], [3, ids[0] ? reviewBlock(ids[0], ctx) : drillBlock(drillsOf(inst).find((d) => d.rhythm)!.id)], [2, (seconds) => ({ kind: 'tap', ref: goalOf(ctx), seconds })],
          [5, (seconds) => ({ kind: 'song', ref: goalOf(ctx), mode: 'slow', seconds })]])
      : jam && !ids.length
        ? timed(minutes, [[1, breath], [5, (seconds) => ({ kind: 'jam', ref: jam, seconds })]])
        : timed(minutes, [[1, breath], ...ids.map((id): [number, (s: number) => Block] => [3, drillBlock(id)]), [2, jam ? (seconds) => ({ kind: 'jam', ref: jam, seconds }) : songBlock(goalOf(ctx), ctx)]]),
  }
}

export interface Template {
  id: string
  name: string
  minutes: number
  text: string
  build: (ctx: Context, minutes: number) => Plan
}

export const TEMPLATES: Template[] = [
  {
    id: 'aquecer', name: 'Aquecimento rápido', minutes: 5, text: 'Respiração e notas longas',
    build: (ctx, m) => ({
      title: 'Aquecimento rápido', silent: false, why: 'Para dias corridos. Cinco minutos já contam para a meta.',
      blocks: timed(m, [[1, breath], [3, drillBlock(drillsFor(LONG[ctx.instrument.id], ctx.attempts, ctx.instrument.id)[0]!)]]),
    }),
  },
  {
    id: 'limpa', name: 'Nota limpa', minutes: 10, text: 'Som firme, sem pressa',
    build: (ctx, m) => ({
      title: 'Nota limpa', silent: false, why: 'Uma nota de cada vez, com começo claro e som firme.',
      blocks: timed(m, [
        [1, breath],
        ...CLEAN[ctx.instrument.id].map((s): [number, (n: number) => Block] => [3, drillBlock(drillsFor(s, ctx.attempts, ctx.instrument.id)[0]!)]),
      ]),
    }),
  },
  {
    id: 'musica', name: 'Dia de música', minutes: 15, text: 'Quase tudo tocando',
    build: (ctx, m) => {
      const goal = goalOf(ctx)
      const other = byReach(ctx).find((s) => s.id !== goal && !songReport(s.id, ctx.attempts, ctx.instrument.id).learned) ?? songById('mary')
      return {
        title: 'Dia de música', silent: false, why: 'A música da meta e mais uma para variar.',
        blocks: timed(m, [[1, breath], [5, songBlock(goal, ctx)], [4, songBlock(other.id, ctx)]]),
      }
    },
  },
  { id: 'silencio', name: 'Silencioso', minutes: 10, text: 'Para tocar sem barulho', build: silentPlan },
]

/** Troca um bloco por outro do mesmo tipo, sempre em volta da lista. */
export function swapBlock(block: Block, ctx: Context): Block {
  const inst = ctx.instrument.id
  const next = <T extends { id: string }>(list: T[], id: string) => list[(list.findIndex((x) => x.id === id) + 1) % list.length]!.id
  switch (block.kind) {
    case 'song': {
      if (!block.review) return { ...block, ref: next(byReach(ctx), block.ref) }
      // Troca por outra que a pessoa já sabe. Sem outra, vira a música da meta.
      const known = keptSongs(ctx.attempts, inst).filter((s) => findSong(s.id))
      return known.length > 1 ? { ...block, ref: next(known, block.ref) } : songBlock(goalOf(ctx), ctx)(block.seconds)
    }
    case 'tap': return { ...block, ref: next(byReach(ctx), block.ref) }
    case 'drill': {
      // O andamento era daquele exercício: o outro começa no passo da pessoa.
      const { tempo: _, ...rest } = block
      return { ...rest, ref: next(drillsOf(inst), block.ref) }
    }
    case 'lesson': {
      // Troca dentro do tema de onde a lição veio. As da trilha principal só ficam nele se a pessoa o segue.
      const has = (t: Theme) => t.lessons.includes(block.ref)
      const main = lessonsOf(inst)
      const theme = themesOf(inst).find((t) => t.id === ctx.theme && has(t)) ?? (main.some((l) => l.id === block.ref) ? undefined : themesOf(inst).find(has))
      return { ...block, ref: next(theme ? themeLessons(theme) : main, block.ref) }
    }
    case 'breath': return { kind: 'drill', ref: drillsFor(LONG[inst], ctx.attempts, inst)[0]!, seconds: block.seconds }
    case 'read': return { kind: 'ear', seconds: block.seconds }
    case 'ear': return { kind: 'read', seconds: block.seconds }
    case 'jam': return { kind: 'song', ref: goalOf(ctx), mode: 'slow', seconds: block.seconds }
  }
}

const MODE: Record<SongMode, string> = { learn: 'aprender', slow: 'ritmo lento', play: 'tocar' }

export function describeBlock(b: Block): { label: string; title: string } {
  switch (b.kind) {
    case 'breath': return { label: 'Aquecimento', title: 'Respiração' }
    case 'lesson': return { label: 'Técnica', title: lessonById(b.ref)?.title ?? 'Lição' }
    case 'drill': return { label: b.review ? 'Revisão' : 'Técnica', title: `${drillById(b.ref).title}${b.tempo ? `, a ${b.tempo} bpm` : ''}` }
    case 'song': return { label: b.review ? 'Do seu repertório' : `Música, ${MODE[b.mode]}`, title: songById(b.ref).title }
    case 'read': return { label: 'Leitura', title: 'Ler e encontrar a nota' }
    case 'tap': return { label: 'Ritmo', title: `Bater ${songById(b.ref).title}` }
    case 'jam': return { label: 'Tocar livre', title: jamName(b.ref) }
    case 'ear': return { label: 'Escuta', title: 'Mais aguda ou mais grave' }
  }
}
