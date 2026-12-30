import { describe, expect, it } from 'vitest'
import type { Heard } from '../src/audio/listener.ts'
import { clickGain, gainOf, LEVELS, setLevels } from '../src/audio/volume.ts'
import { dailyPlan, dueSong, focusPlan, reviewSkills, swapBlock, whyOf, type Context } from '../src/coach/plan.ts'
import { keptSongs, lessonAfter, type Attempt } from '../src/coach/progress.ts'
import { lessonById, lessonsOf, themeById } from '../src/content/lessons.ts'
import { isApple } from '../src/install.ts'
import { buildInstrument, INSTRUMENT_IDS } from '../src/music/instrument.ts'
import { timingSay } from '../src/practice/advice.ts'
import { LATENCY, RhythmGrader, rhythmScore } from '../src/practice/rhythm.ts'
import { faster, speedFrom } from '../src/practice/speeds.ts'
import { attemptOf, taskTitle } from '../src/practice/task.ts'
import { dueTempo, pacedOf, temposOf } from '../src/practice/tempo.ts'
import { rhythm, timing, trim as clean, type Played } from './bench/ritmo.ts'

const gear = { harp: 'C', flute: 'german', keys: 32 } as const
const all = INSTRUMENT_IDS.map((id) => buildInstrument(id, gear))
/** Quadros limpos, como se o ouvido nunca errasse: só o relógio está em prova. */
function grade(notes: Played[], played: Played[], window: number, rests = true) {
  const g = new RhythmGrader(notes, 0, window)
  for (let t = -1; t < notes.at(-1)!.to + 1.5; t += 1 / 60) {
    const n = played.findLast((p) => t >= p.from && t < p.to)
    g.push(t + LATENCY, n ? { kind: 'note', midi: n.midi, cents: 0 } as Heard : { kind: 'silence' }, !!n && t - n.from < 1 / 60)
  }
  const verdicts = g.finish()
  const details = g.details(rests, true)
  return { verdicts, details, score: rhythmScore(verdicts, true, 1, details) }
}

describe('exercícios de ritmo', () => {
  it('fecham os compassos, e cada nota tem a sua duração', () => {
    for (const inst of all) {
      expect(rhythm(inst)).toHaveLength(8)
      for (const d of rhythm(inst)) {
        const { notes, beats, beatsPerBar } = pacedOf(d, inst)!
        expect((beats / beatsPerBar) % 1, d.id).toBe(0)
        expect(notes).toHaveLength(d.notes.split(' ').length)
        expect(d.rhythm!.beats.split(' ').filter((t) => !t.startsWith('r'))).toHaveLength(notes.length)
        expect(notes.length, d.id).toBeGreaterThanOrEqual(12)
        for (const n of notes) expect(n.midi, d.id).toBeGreaterThan(0)
        // Nenhuma nota atravessa a barra, para a contagem do desenho fazer sentido.
        for (const n of notes) expect((n.start % beatsPerBar) + n.beats, `${d.id} ${n.start}`).toBeLessThanOrEqual(beatsPerBar + 0.01)
        expect(temposOf(d).length, d.id).toBeGreaterThanOrEqual(3)
      }
    }
  })
  it('a contagem embaixo da nota', () => {
    const of = (id: string) => pacedOf(rhythm(all[0]!).find((d) => d.id === `tg-r-${id}`)!, all[0]!)!.notes.map((n) => n.count)
    expect(of('colcheias').slice(0, 5)).toEqual(['1', '2', '3', 'e', '4'])
    expect(of('seis').slice(0, 6)).toEqual(['1', '2', '3', '4', '1', '3'])
    expect(of('quatro').slice(0, 6)).toEqual(['1', '2', '·', 'e', '·', '3'])
  })
  it('começa sem esperar as notas soltas, e guarda o ritmo como técnica', () => {
    const d = rhythm(all[1]!)[1]!
    expect(dueTempo(d.id, [], all[1]!)).toBe(50)
    expect(attemptOf({ kind: 'drill', ref: d.id, tempo: 50 }, { score: 90, misses: [] }, 0, 'flauta')).toMatchObject({ skill: 'ritmo', tempo: 50, partial: false })
  })
  it('tocado como está escrito vale 100, em todo andamento', () => {
    for (const inst of all) for (const d of rhythm(inst)) for (const tempo of temposOf(d)) {
      const { notes, window } = timing(d, inst, tempo)
      expect(grade(notes, clean(notes), window), `${d.id} ${tempo}`).toMatchObject({ score: 100 })
    }
  })
})

describe('para que lado o tempo fugiu', () => {
  const beat = 1
  const notes = [60, 62, 64, 65, 67, 65, 64, 62, 60, 62, 64, 60].map((midi, i) => ({ midi, from: i * beat, to: (i + 1) * beat }))
  const shift = (by: (i: number) => number) => clean(notes).map((n, i) => ({ ...n, from: n.from + by(i) }))
  it('adiantou, atrasou', () => {
    const { details } = grade(notes, shift((i) => (i === 4 ? 0.4 : i === 7 ? -0.35 : 0)), 0.2)
    expect(details[4]).toBe('late')
    expect(details[7]).toBe('early')
    expect(details.filter(Boolean)).toHaveLength(2)
  })
  it('nota longa que acaba cedo perde parte dos pontos; respirar no fim, não', () => {
    const long = [60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ midi, from: i * 3, to: i * 3 + 3 }))
    const cut = grade(long, long.map((n, i) => ({ ...n, to: i % 2 ? n.from + 1 : n.to - 0.7 })), 0.2)
    expect(cut.details).toEqual([null, 'cut', null, 'cut', null, 'cut', null, 'cut'])
    expect(cut.verdicts.every((v) => v === 'ok')).toBe(true)
    expect(cut.score).toBe(85)
    // Nota curta solta antes é articulação, não erro.
    expect(grade(notes.map((n) => ({ ...n, from: n.from / 2, to: n.to / 2 })), notes.map((n) => ({ midi: n.midi, from: n.from / 2, to: n.from / 2 + 0.18 })), 0.15).score).toBe(100)
  })
  it('a última nota também conta, mesmo com o som chegando atrasado', () => {
    const tune = [60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ midi, from: i, to: i + 1 }))
    tune.push({ midi: 60, from: 8, to: 12 })
    const lag = 0.3
    const g = new RhythmGrader(tune, lag)
    // Como na tela: para 0,4 s depois do fim.
    for (let t = -1; t < 12.4; t += 1 / 60) {
      const s = t - LATENCY - lag
      const n = clean(tune).find((p, i) => s >= p.from && s < (i === 8 ? 9 : p.to))
      g.push(t, n ? { kind: 'note', midi: n.midi, cents: 0 } as Heard : { kind: 'silence' }, false)
    }
    g.finish()
    expect(g.details(false, true)[8]).toBe('cut')
  })
  it('som dentro da pausa só conta nos exercícios de ritmo', () => {
    const gaps = notes.map((n) => ({ ...n, from: n.from * 2, to: n.from * 2 + 1 }))
    const over = gaps.map((n, i) => ({ ...n, to: n.to + (i === 3 ? 0.7 : -0.05) }))
    expect(grade(gaps, over, 0.2).details[3]).toBe('over')
    expect(grade(gaps, over, 0.2, false).score).toBe(100)
  })
  it('o conselho fala do lado que mais pesou', () => {
    expect(timingSay({ off: 5, early: 4, late: 1 })).toMatch(/^4 entraram antes da hora/)
    expect(timingSay({ off: 1, late: 1 })).toBe('Uma entrou depois da hora.')
    expect(timingSay({ off: 4, early: 2, late: 2 })).toMatch(/ora antes, ora depois/)
    expect(timingSay({ off: 2, joined: 2 })).toMatch(/emendaram/)
    expect(timingSay({ cut: 1 })).toMatch(/^Uma nota longa acabou cedo/)
    expect(timingSay({ over: 2 })).toMatch(/^2 notas invadiram a pausa/)
    expect(timingSay({ off: 0, early: 0, late: 0, joined: 0, cut: 0, over: 0 })).toBe('')
  })
})

describe('músicas aprendidas voltam ao treino', () => {
  let n = 0
  const made = (ref: string, day: string, score = 90, extra: Partial<Attempt> = {}): Attempt => ({ id: `${n}`, at: ++n, day, kind: 'song', mode: 'play', ref, score, instrument: 'gaita', ...extra })
  const ctx = (attempts: Attempt[], today: string): Context => ({ attempts, practice: [], today, goalSong: 'saints', instrument: all[0]! })
  it('três dias depois, e cada vez mais longe', () => {
    expect(keptSongs([made('mary', '2026-12-01')], 'gaita')).toEqual([{ id: 'mary', due: '2026-12-04' }])
    expect(keptSongs([made('mary', '2026-12-01'), made('mary', '2026-12-04')], 'gaita')[0]!.due).toBe('2026-12-11')
    expect(keptSongs([made('mary', '2026-12-01'), made('mary', '2026-12-04', 50)], 'gaita')[0]!.due).toBe('2026-12-07')
    expect(keptSongs([made('mary', '2026-12-01', 60), made('ode', '2026-12-01', 95, { partial: true }), made('ode', '2026-12-01', 95, { mode: 'slow' })], 'gaita')).toEqual([])
    expect(keptSongs([made('mary', '2026-12-01')], 'flauta')).toEqual([])
  })
  it('entra um bloco no treino, e a música do dia continua a da meta', () => {
    const list = [made('mary', '2026-12-01'), made('ode', '2026-12-02')]
    expect(dueSong(ctx(list, '2026-12-03'))).toBeNull()
    const plan = dailyPlan(ctx(list, '2026-12-06'), 15)
    const songs = plan.blocks.filter((b) => b.kind === 'song')
    expect(songs).toMatchObject([{ ref: 'mary', mode: 'play', review: true }, { ref: 'saints' }])
    expect(whyOf(plan)).toMatch(/Do seu repertório volta Mary/)
    // Trocou a música, trocou o texto.
    expect(whyOf({ ...plan, blocks: plan.blocks.map((b) => swapBlock(b, ctx(list, '2026-12-06'))) })).toMatch(/volta Ode/)
    expect(plan.blocks.reduce((t, b) => t + b.seconds, 60)).toBe(15 * 60)
    expect(swapBlock(songs[0]!, ctx(list, '2026-12-06'))).toMatchObject({ ref: 'ode', review: true })
    expect(swapBlock(songs[0]!, ctx(list.slice(0, 1), '2026-12-06'))).toMatchObject({ ref: 'saints', mode: 'learn' })
    expect(dailyPlan(ctx(list, '2026-12-06'), 5).blocks.some((b) => b.kind === 'song' && b.review)).toBe(false)
  })
  it('ritmo só volta para revisão depois de ensinado', () => {
    const slow = [made('mary', '2026-12-01', 90, { mode: 'slow', skill: 'ritmo' })]
    expect(reviewSkills(ctx(slow, '2026-12-10'))).not.toContain('ritmo')
    const taught = [...slow, made('tg-r-segurar', '2026-12-02', 90, { kind: 'drill', skill: 'ritmo', tempo: 50 })]
    expect(reviewSkills(ctx(taught, '2026-12-10'))).toContain('ritmo')
    const first = focusPlan(ctx([], '2026-12-10'), { skill: 'ritmo' }, 15).blocks
    expect(first.map((b) => b.kind)).toEqual(['breath', 'drill', 'tap', 'song'])
    expect(first[1]).not.toHaveProperty('review')
  })
})

describe('próxima lição', () => {
  const done = (lesson: string): Attempt => ({ id: lesson, at: 1, day: '2026-12-01', kind: 'drill', ref: 'x', score: 95, lesson })
  it('segue a trilha, pula as feitas e respeita o tema', () => {
    const [a, b, c] = lessonsOf('gaita')
    expect(lessonAfter(a!, [])!.id).toBe(b!.id)
    expect(lessonAfter(a!, [done(b!.id)])!.id).toBe(c!.id)
    expect(lessonAfter(lessonsOf('gaita').at(-1)!, [])).toBeNull()
    const theme = themeById('tg-ritmo')!
    expect(lessonAfter(lessonById(theme.lessons[0]!)!, [])!.id).toBe(theme.lessons[1])
    expect(lessonAfter(lessonById(theme.lessons.at(-1)!)!, [])).toBeNull()
  })
})

it('volume: o padrão não muda nada, e o metrônomo tem o dele', () => {
  expect([gainOf(LEVELS.all), clickGain()]).toEqual([1, 1])
  setLevels({ all: 1, click: 0 })
  expect(clickGain()).toBe(0)
  setLevels(LEVELS)
})
it('velocidade: só as da lista, e o degrau de cima', () => {
  expect([speedFrom('vel=0.8'), speedFrom('vel=0.83'), speedFrom(''), faster(0.6), faster(1)]).toEqual([0.8, undefined, undefined, 0.7, null])
  expect(taskTitle({ kind: 'song', ref: 'mary', mode: 'slow', speed: 0.8 })).toMatch(/ritmo lento, a 80%$/)
})
it('reconhece iPhone e iPad, inclusive o que se diz Mac', () => {
  expect([isApple('Mozilla (iPhone; CPU)', 5), isApple('Mozilla (Macintosh; Intel)', 5), isApple('Mozilla (Macintosh; Intel)', 0), isApple('Mozilla (Linux; Android 15)', 5)]).toEqual([true, true, false, false])
})
