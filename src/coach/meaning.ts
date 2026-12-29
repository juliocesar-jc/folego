import { allLessonsOf } from '../content/lessons.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { ELSEWHERE } from './elsewhere.ts'
import { type Found, rankLessons, sure } from './library.ts'
import { PHRASES_OF } from './phrases.ts'
import { DIMS } from './pieces.ts'

const INSTRUMENTS: InstrumentId[] = ['gaita', 'flauta', 'escaleta']

/** O que foi lido de cada lição, na ordem em que os vetores estão em `frases.bin`. */
export const linesOf = (inst: InstrumentId): [lesson: string, text: string][] =>
  allLessonsOf(inst).flatMap((l) => [[l.id, `${l.title}. ${l.goal}`] as [string, string], ...(PHRASES_OF[l.id] ?? '').split('|').filter(Boolean).map((p) => [l.id, p] as [string, string])])
/** Os cartões vêm depois: não ajudam a escolher a lição, só o trecho dela que responde. */
const cardsOf = (inst: InstrumentId): [lesson: string, text: string][] => allLessonsOf(inst).flatMap((l) => l.cards.map((c) => [l.id, `${c.title}. ${c.text}`] as [string, string]))
export const allLines = () => [...INSTRUMENTS.flatMap(linesOf), ...INSTRUMENTS.flatMap(cardsOf), ...ELSEWHERE.map((p) => ['', p] as [string, string])]

export interface Closeness {
  /** Por lição, a semelhança com a frase mais parecida. */
  lessons: Map<string, number>
  /** Por lição, o cartão que mais responde. */
  cards: Map<string, number>
  /** O mesmo, com o que o app não ensina. */
  elsewhere: number
}

export function closeness(inst: InstrumentId, asked: Float32Array, vectors: Int8Array): Closeness {
  const compare = (line: number) => {
    let s = 0
    for (let i = 0; i < DIMS; i++) s += asked[i]! * vectors[line * DIMS + i]!
    return s / 127
  }
  const before = INSTRUMENTS.slice(0, INSTRUMENTS.indexOf(inst))
  let line = before.reduce((n, i) => n + linesOf(i).length, 0)
  const lessons = new Map<string, number>()
  for (const [id] of linesOf(inst)) lessons.set(id, Math.max(lessons.get(id) ?? -1, compare(line++)))
  line = INSTRUMENTS.reduce((n, i) => n + linesOf(i).length, 0) + before.reduce((n, i) => n + cardsOf(i).length, 0)
  const cards = new Map<string, number>()
  for (const l of allLessonsOf(inst)) {
    const scores = l.cards.map(() => compare(line++))
    cards.set(l.id, scores.indexOf(Math.max(...scores)))
  }
  const total = vectors.length / DIMS
  let elsewhere = -1
  for (let i = total - ELSEWHERE.length; i < total; i++) elsewhere = Math.max(elsewhere, compare(i))
  return { lessons, cards, elsewhere }
}

/** Medidos com perguntas que não estão nas lições. Abaixo de FAR, não se parece com nada; sem palavra em comum com as lições, a dúvida pende para “não sei”. */
const FAR = 0.86
const DOUBT = 0.02
const MEANING = 0.7

/** Palavras e sentido juntos: um acerta onde o outro erra. */
export function joinLessons(inst: InstrumentId, asked: string, { lessons: close, cards, elsewhere }: Closeness, max = 3): Found[] {
  const words = rankLessons(inst, asked)
  if (!words.length) return []
  const top = Math.max(...close.values())
  const low = Math.min(...close.values())
  if (top < FAR || elsewhere > top - (sure(words).length ? 0 : DOUBT)) return []
  const most = Math.max(1, words[0]!.score)
  return words
    .map((f) => ({ ...f, card: f.lesson.cards[cards.get(f.lesson.id) ?? 0] ?? f.card, score: (1 - MEANING) * (f.score / most) + MEANING * (((close.get(f.lesson.id) ?? low) - low) / (top - low || 1)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
}
