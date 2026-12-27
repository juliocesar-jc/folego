import { describe, expect, test } from 'vitest'
import { addDays, weekStart } from '../src/coach/days.ts'
import { CLOSING, dailyPlan, focusPlan, goalOf, silentPlan, SILENT_KINDS, swapBlock, TEMPLATES, type Context } from '../src/coach/plan.ts'
import {
  frequentMisses, lessonStates, nextGoal, nextLesson, nextMode, skillReport, songReport, trainedDays, weeks, weekStreak, type Attempt, type Practice,
} from '../src/coach/progress.ts'
import { lessonsOf, skillsOf } from '../src/content/lessons.ts'
import { SONGS } from '../src/content/songs.ts'
import { buildInstrument, INSTRUMENT_IDS, type InstrumentId } from '../src/music/instrument.ts'
import { isBlock } from '../src/coach/blocks.ts'

const TODAY = '2026-12-24' // quinta-feira
let id = 0
const attempt = (day: string, a: Partial<Attempt>): Attempt =>
  ({ id: String(id++), at: Date.parse(`${day}T19:00:00`) + id, day, kind: 'drill', ref: 'limpa-sopro', score: 90, ...a })
const practice = (day: string, seconds = 900): Practice => ({ id: String(id++), at: 0, day, seconds, silent: false })
const ctx = (attempts: Attempt[] = [], p: Practice[] = [], inst: InstrumentId = 'gaita'): Context =>
  ({ attempts, practice: p, today: TODAY, goalSong: null, instrument: buildInstrument(inst, { harp: 'C', flute: 'german', keys: 32 }) })
const total = (blocks: { seconds: number }[]) => blocks.reduce((n, b) => n + b.seconds, 0)

test('semana começa na segunda, inclusive na virada do ano', () => {
  expect(weekStart(TODAY)).toBe('2026-12-21')
  expect(weekStart('2027-01-03')).toBe('2026-12-28')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
})

describe('domínio e revisão', () => {
  const s = (...a: [string, number][]) => skillReport('soprar', a.map(([d, score]) => attempt(d, { skill: 'soprar', score })), TODAY)
  test('dois bons resultados no mesmo dia não bastam', () => {
    expect(s([TODAY, 95], [TODAY, 95]).state).toBe('training')
  })
  test('dois dias diferentes dominam, e a revisão vence depois', () => {
    expect(s(['2026-12-22', 90], ['2026-12-23', 90])).toMatchObject({ state: 'mastered', due: '2026-12-26' })
    expect(s(['2026-12-10', 90], ['2026-12-11', 90]).state).toBe('review')
  })
  test('ir mal traz a técnica de volta mais cedo', () => {
    expect(s(['2026-12-20', 90], ['2026-12-21', 90], ['2026-12-23', 40])).toMatchObject({ state: 'training', due: TODAY })
  })
  test('versão facilitada não conta', () => {
    expect(skillReport('soprar', [attempt(TODAY, { skill: 'soprar', partial: true })], TODAY).state).toBe('new')
  })
})

test('travou em uma lição por dias: o coach alterna, sem trancar o nível', () => {
  const stuck = ['2026-12-20', '2026-12-21', '2026-12-22'].map((d) => attempt(d, { lesson: lessonsOf('gaita')[0]!.id, score: 30 }))
  expect(nextLesson(stuck.slice(0, 2))!.id).toBe(lessonsOf('gaita')[0]!.id)
  expect(nextLesson(stuck)!.id).toBe(lessonsOf('gaita')[1]!.id)
})

test('o progresso de um instrumento não vaza para o outro', () => {
  const a = [attempt(TODAY, { kind: 'song', ref: 'saints', mode: 'play', score: 90 })]
  expect(songReport('saints', a, 'flauta').record).toBeNull()
  expect(goalOf(ctx(a, [], 'flauta'))).toBe('saints')
  expect(goalOf(ctx(a))).toBe('ode')
})

test('lições abrem em ordem, e as seguintes ficam à frente', () => {
  expect([...lessonStates([]).values()].slice(0, 3)).toEqual(['open', 'ahead', 'ahead'])
  const done = [attempt(TODAY, { lesson: 'segurar', score: 100 })]
  expect([...lessonStates(done).values()].slice(0, 3)).toEqual(['done', 'open', 'ahead'])
})

test('música: recorde só com ela inteira no andamento normal', () => {
  const song = (mode: Attempt['mode'], score: number, partial = false) => attempt(TODAY, { kind: 'song', ref: 'saints', mode, score, partial })
  expect(songReport('saints', [song('play', 99, true), song('slow', 90)])).toMatchObject({ record: null, stars: 0, learned: false })
  expect(songReport('saints', [song('play', 70), song('play', 82)])).toMatchObject({ record: 82, stars: 2, learned: true })
  expect(nextGoal([song('play', 82)])).toBe('ode')
  expect(goalOf({ ...ctx([song('play', 82)]), goalSong: 'saints' })).toBe('ode')
  expect(nextMode('saints', [])).toBe('learn')
  expect(nextMode('saints', [song('learn', 80), song('slow', 80)])).toBe('play')
})

describe('meta da semana', () => {
  test('dia curto não conta, e tempos do mesmo dia somam', () => {
    expect([...trainedDays([practice('2026-12-22', 120), practice('2026-12-23', 200), practice('2026-12-23', 200)])]).toEqual(['2026-12-23'])
  })
  test('sequência ignora pausas e não perde pela semana em andamento', () => {
    const five = (monday: string) => [0, 1, 2, 3, 4].map((n) => practice(addDays(monday, n)))
    const trained = trainedDays([...five('2026-11-30'), ...five('2026-12-14'), practice('2026-12-22')])
    const pause = [{ from: '2026-12-08', to: '2026-12-10' }]
    expect(weekStreak(weeks(trained, 5, pause, TODAY, 8))).toBe(2)
    expect(weekStreak(weeks(trained, 5, [], TODAY, 8))).toBe(1)
  })
})

describe('treino do dia', () => {
  const all = INSTRUMENT_IDS.flatMap(lessonsOf).map((l) => attempt('2026-12-23', { lesson: l.id, score: 100, skill: 'aspirar', instrument: l.instrument }))
  test('cabe no tempo pedido em todos os treinos', () => {
    for (const c of INSTRUMENT_IDS.flatMap((i) => [ctx([], [], i), ctx(all, [practice('2026-12-23')], i)])) {
      for (const minutes of [5, 10, 15, 20, 30, 45]) {
        const plans = [dailyPlan(c, minutes), silentPlan(c, minutes), ...skillsOf(c.instrument.id).map((skill) => focusPlan(c, { skill }, minutes)), focusPlan(c, { song: 'ode' }, minutes), ...TEMPLATES.map((t) => t.build(c, minutes))]
        for (const p of plans) {
          expect(total(p.blocks) + CLOSING, `${p.title} ${minutes}`).toBe(minutes * 60)
          for (const b of p.blocks) expect(isBlock(b, c.instrument.id), JSON.stringify(b)).toBe(true)
        }
      }
    }
  })
  test('começa pela primeira lição e termina na música da meta', () => {
    const blocks = dailyPlan(ctx(), 15).blocks
    expect(blocks.map((b) => b.kind)).toEqual(['breath', 'lesson', 'song'])
    expect(blocks.at(-1)).toMatchObject({ ref: 'saints', mode: 'learn' })
  })
  test('depois de uma semana parado, volta leve e só com o conhecido', () => {
    const p = dailyPlan(ctx(all, [practice('2026-12-10')]), 15)
    expect(p.title).toBe('Retomada leve')
    expect(total(p.blocks)).toBeLessThanOrEqual(8 * 60)
    expect(p.blocks.some((b) => b.kind === 'lesson')).toBe(false)
  })
  test('silencioso nunca pede a gaita', () => {
    for (const b of silentPlan(ctx(), 10).blocks) expect(SILENT_KINDS).toContain(b.kind)
  })
  test('trocar dá a volta em todas as opções', () => {
    let b = dailyPlan(ctx(), 15).blocks.at(-1)!
    const seen = new Set<string>()
    for (const _ of SONGS) {
      b = swapBlock(b, ctx())
      seen.add('ref' in b ? b.ref : '')
    }
    expect(seen.size).toBe(SONGS.length)
  })
})

test('erros que se repetem aparecem, os isolados não', () => {
  const m = [['-2', '-2', '-1'], ['-2'], ['5']].map((misses) => attempt(TODAY, { misses }))
  expect(frequentMisses(m)).toEqual([{ tab: '-2', count: 2 }])
})
