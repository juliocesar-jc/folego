import { describe, expect, test } from 'vitest'
import { isBlock } from '../src/coach/blocks.ts'
import { dailyPlan, dueLesson, swapBlock, type Context } from '../src/coach/plan.ts'
import { lessonStates, nextInTheme, nextLesson, playerLevel, themeStates, type Attempt } from '../src/coach/progress.ts'
import { ART } from '../src/content/art.ts'
import { allLessonsOf, drillById, drillsOf, jamsOf, lessonsOf, themeById, themeLessons, themesOf } from '../src/content/lessons.ts'
import { findSong } from '../src/content/songs.ts'
import { demoAbc, demoOf, noteAbc } from '../src/music/demo.ts'
import { buildInstrument, INSTRUMENT_IDS, type InstrumentId } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'

const TODAY = '2026-12-24'
const build = (inst: InstrumentId) => buildInstrument(inst, { harp: 'C', flute: 'german', keys: 32 })
let n = 0
const pass = (lesson: string, score = 95, day = TODAY): Attempt => ({ id: String(n++), at: n, day, kind: 'drill', ref: 'x', score, lesson })
const ctx = (attempts: Attempt[], theme: string | null, inst: InstrumentId = 'gaita'): Context =>
  ({ attempts, practice: [], today: TODAY, goalSong: null, theme, instrument: build(inst) })

describe('trilhas por tema', () => {
  test('quatro ou mais por instrumento, com 6 a 10 lições, a maioria novas', () => {
    const ids = INSTRUMENT_IDS.flatMap(themesOf).map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const inst of INSTRUMENT_IDS) {
      const main = new Set(lessonsOf(inst).map((l) => l.id))
      expect(themesOf(inst).length).toBeGreaterThanOrEqual(4)
      for (const t of themesOf(inst)) {
        const list = themeLessons(t)
        expect(list.length, t.id).toBe(t.lessons.length)
        expect(list.length, t.id).toBeGreaterThanOrEqual(6)
        expect(list.length, t.id).toBeLessThanOrEqual(10)
        expect(list.filter((l) => !main.has(l.id)).length / list.length, t.id).toBeGreaterThan(0.5)
        for (const l of list) expect(l.instrument, l.id).toBe(inst)
        for (const s of t.songs) expect(findSong(s), `${t.id} ${s}`).toBeDefined()
        expect(ART.some((a) => a.id === t.art), t.art).toBe(true)
        expect(t.able.length).toBeGreaterThanOrEqual(3)
      }
    }
  })
  test('lições e exercícios têm id e título únicos, e nenhum fica sem uso nos temas', () => {
    const all = INSTRUMENT_IDS.flatMap(allLessonsOf)
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length)
    expect(all.length).toBeGreaterThanOrEqual(255)
    for (const inst of INSTRUMENT_IDS) {
      const titles = allLessonsOf(inst).map((l) => l.title)
      expect(titles.filter((t, i) => titles.indexOf(t) !== i), inst).toEqual([])
      const drills = drillsOf(inst).map((d) => d.id)
      expect(new Set(drills).size).toBe(drills.length)
      const inThemes = new Set(themesOf(inst).flatMap((t) => t.lessons))
      const main = new Set(lessonsOf(inst).map((l) => l.id))
      expect(allLessonsOf(inst).filter((l) => !main.has(l.id) && !inThemes.has(l.id)).map((l) => l.id)).toEqual([])
    }
  })
  test('as lições só de tema apontam para o que existe', () => {
    for (const inst of INSTRUMENT_IDS) for (const l of allLessonsOf(inst)) {
      const e = l.exercise
      if (l.source) expect(l.source.url, l.id).toMatch(/^https:/)
      if (e.kind === 'drill') expect(drillById(e.drill).id, l.id).toBe(e.drill)
      if (e.kind === 'song' || e.kind === 'tap') expect(findSong(e.song), l.id).toBeDefined()
      if (e.kind === 'jam') expect(jamsOf(inst).map((j) => j.id), l.id).toContain(e.jam)
      if (e.kind === 'read' && e.notes) for (const p of playsOf(build(inst), e.notes)) expect(noteAbc(build(inst), p), l.id).toBeTruthy()
    }
  })
  test('toda pauta de lição fecha os compassos', () => {
    for (const inst of INSTRUMENT_IDS) for (const l of allLessonsOf(inst)) for (const c of l.cards) if (c.staff) {
      const notes = demoOf(build(inst), c.demo!)
      expect(demoAbc(build(inst), notes, c.staff), `${l.id} ${c.title}`).toBeTruthy()
      const [count, unit] = c.staff.split(' ')[0]!.split('/').map(Number) as [number, number]
      const beats = c.demo!.split(' ').reduce((n, t) => n + (Number(t.split('*')[1]) || 600) / 600, 0)
      expect((Math.round(beats * 100) / 100) % ((count * 4) / unit), `${l.id} ${c.title}`).toBeCloseTo(0, 5)
    }
  })
  test('a flauta é escrita uma oitava abaixo do que soa', () => {
    expect(demoAbc(build('flauta'), demoOf(build('flauta'), 'G5 F#5*1800'), '4/4 G')).toContain('K:G\nG4 F12')
    const ask = (inst: InstrumentId, note: string) => noteAbc(build(inst), playsOf(build(inst), note)[0]!).split('\n').at(-1)
    expect([ask('flauta', 'F#5'), ask('flauta', 'Bb5'), ask('escaleta', 'Bb4'), ask('escaleta', 'C6'), ask('escaleta', 'A3')]).toEqual(['^F4', '_B4', '_B4', "c'4", 'A,4'])
    expect(playsOf(build('flauta'), 'F#5 Gb5 G5').map((p) => p.label)).toEqual(['Fá♯', 'Sol♭', 'Sol'])
    expect(demoAbc(build('escaleta'), demoOf(build('escaleta'), 'C4*1200 z*600 Bb4'), '4/4 C')).toContain('C8 z4')
  })
})

describe('o treino segue o tema', () => {
  const theme = themeById('folk')!
  test('sem tema, nada muda', () => {
    expect(dueLesson(ctx([], null))).toEqual({ lesson: nextLesson([], 'gaita'), theme: null })
    expect(dueLesson(ctx([], 'folk', 'flauta')).theme).toBeNull()
    expect(dueLesson(ctx([], 'sumiu')).theme).toBeNull()
  })
  test('com tema, a lição do dia vem dele até acabar', () => {
    const c = ctx([], 'folk')
    const block = dailyPlan(c, 15).blocks.find((b) => b.kind === 'lesson')!
    expect(block.ref).toBe(theme.lessons[0])
    expect(dailyPlan(c, 15).why).toContain(theme.name)
    expect(isBlock({ ...block, ref: 'tg-saltos-li' }, 'gaita')).toBe(true)
    expect(swapBlock(block, c)).toMatchObject({ ref: theme.lessons[1] })
    const done = theme.lessons.map((id) => pass(id))
    expect(nextInTheme(done, theme)).toBeNull()
    expect(dueLesson(ctx(done, 'folk')).lesson!.id).toBe(nextLesson(done, 'gaita')!.id)
  })
  test('lição de tema trocada na trilha principal continua no tema dela', () => {
    expect(swapBlock({ kind: 'lesson', ref: 'tg-saltos-li', seconds: 60 }, ctx([], null))).toMatchObject({ ref: 'vibrato-maos' })
    expect(swapBlock({ kind: 'lesson', ref: 'segurar', seconds: 60 }, ctx([], 'folk'))).toMatchObject({ ref: lessonsOf('gaita')[1]!.id })
  })
  test('três dias na mesma: alterna só com a seguinte', () => {
    const stuck = ['2026-12-20', '2026-12-21', '2026-12-22'].map((d) => pass(theme.lessons[0]!, 30, d))
    expect(nextInTheme(stuck, theme)!.id).toBe(theme.lessons[1])
  })
  test('o que é só do tema não mexe na trilha principal nem no nível', () => {
    const done = [pass('tg-saltos-li'), pass('tg-river')]
    expect(playerLevel(done)).toBe(0)
    expect(lessonStates(done).has('tg-saltos-li')).toBe(false)
    expect(themeStates(done, theme).get('tg-river')).toBe('done')
    expect(themeStates([pass('acordes-trem')], theme).get('acordes-trem')).toBe('done')
  })
})
