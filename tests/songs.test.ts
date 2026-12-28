import { describe, expect, test } from 'vitest'
import { fitOf } from '../src/coach/reach.ts'
import { allLessonsOf, drillsOf, instrumentOfDrill, jamById, jamsOf, lessonsOf, SKILLS, skillsOf } from '../src/content/lessons.ts'
import { findSong, GOAL_SONGS, SONGS, songById } from '../src/content/songs.ts'
import { drawAbc, toAbc } from '../src/music/abc.ts'
import { demoOf } from '../src/music/demo.ts'
import { majorOf, SIGNATURE } from '../src/music/harmonize.ts'
import { HARP_KEYS } from '../src/music/harmonica.ts'
import { buildInstrument, INSTRUMENT_IDS, range, type Instrument } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'
import { barsOf, chordName, sliceBars, STYLES } from '../src/music/song.ts'

const gear = { harp: 'C', flute: 'german', keys: 32 } as const
const C = buildInstrument('gaita', gear)
const ALL: Instrument[] = [
  ...HARP_KEYS.map((harp) => buildInstrument('gaita', { ...gear, harp })),
  buildInstrument('flauta', gear), buildInstrument('flauta', { ...gear, flute: 'baroque' }), buildInstrument('escaleta', gear), buildInstrument('escaleta', { ...gear, keys: 37 }),
]
const tabs = (id: string) => fitOf(songById(id), C).arrangement.notes.map((n) => n.label.replace('−', '-')).join(' ')

describe('músicas', () => {
  test('cem músicas, trinta ou mais brasileiras, sem ids repetidos e com origem', () => {
    expect(SONGS.length).toBeGreaterThanOrEqual(100)
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length)
    expect(SONGS.filter((s) => s.style === 'brasileira').length).toBeGreaterThanOrEqual(30)
    for (const s of SONGS) {
      expect(STYLES[s.style], s.id).toBeTruthy()
      expect(s.origin.length, s.id).toBeGreaterThan(3)
      expect(s.chords.length, s.id).toBeGreaterThan(0)
    }
  })
  test('compassos completos e notas sem sobreposição', () => {
    for (const song of SONGS) {
      expect(barsOf(song) * song.beatsPerBar, song.id).toBeCloseTo(song.beats, 5)
      song.notes.forEach((n, i) => {
        const next = song.notes[i + 1]
        if (next) expect(n.start + n.beats, `${song.id} nota ${i}`).toBeLessThanOrEqual(next.start + 1e-6)
      })
    }
  })
  test('tocam inteiras nos três instrumentos, dentro da extensão', () => {
    const lost: string[] = []
    for (const inst of ALL) {
      const [low, high] = range(inst)
      for (const song of SONGS) {
        const { arrangement } = fitOf(song, inst)
        if (arrangement.missing) lost.push(`${inst.id} ${song.id}: ${arrangement.missing}`)
        for (const n of arrangement.notes) if (n.midi < low || n.midi > high) lost.push(`${inst.id} ${song.id} fora: ${n.midi}`)
      }
    }
    expect(lost).toEqual([])
  })
  test('a melodia mantém os intervalos em qualquer instrumento', () => {
    for (const inst of ALL) for (const song of SONGS) {
      const { notes } = fitOf(song, inst).arrangement
      const shift = notes[0]!.midi - song.notes[0]!.midi
      notes.forEach((n, i) => expect(n.midi - song.notes[i]!.midi, `${song.id} ${inst.id}`).toBe(shift))
    }
  })
  test('tablaturas conferidas à mão', () => {
    expect(tabs('saints')).toMatch(/^4 5 -5 6 4 5 -5 6 4 5 -5 6 5 4 5 -4 5 5 -4 4 4 5 6 6 6 -5 5 -5 6 5 4 -4 4$/)
    expect(tabs('ode')).toMatch(/^5 5 -5 6 6 -5 5 -4 4 4 -4 5 5 -4 -4 /)
    expect(tabs('amazing')).toBe('6 7 8 7 8 -8 7 -6 6 6 7 8 7 8 -8 9 8 9 8 7 8 -8 7 -6 6 6 7 8 7 8 -8 7')
    expect(tabs('susanna')).toMatch(/^4 -4 5 6 6 -6 6 5 4 -4 5 5 -4 4 -4 /)
  })
  test('as cinco da meta existem e são do nível certo', () => {
    for (const id of GOAL_SONGS) {
      expect(findSong(id)).toBeDefined()
      expect(fitOf(songById(id), C).level, id).toBeLessThanOrEqual(2)
    }
  })
  test('trecho recomeça do zero', () => {
    const part = sliceBars(songById('saints'), 4, 8)
    expect(part.beats).toBe(16)
    expect(part.notes[0]!.start).toBe(1)
    expect(part.notes.every((n) => n.start < 16)).toBe(true)
  })
  test('quase todas têm partitura', () => {
    const none = SONGS.filter((s) => toAbc(s, fitOf(s, C).arrangement, 'gaita') === null)
    expect(none.map((s) => s.id).length).toBeLessThanOrEqual(5)
  })
})

describe('trilhas', () => {
  test('todo exercício e toda demonstração existem no instrumento', () => {
    for (const inst of ALL) {
      for (const d of drillsOf(inst.id)) expect(playsOf(inst, d.notes).length, `${inst.id} ${d.id}`).toBe(d.notes.trim().split(/\s+/).length)
      for (const l of allLessonsOf(inst.id)) for (const c of l.cards) if (c.demo) expect(demoOf(inst, c.demo).length, `${l.id}: ${c.demo}`).toBe(c.demo.trim().split(/\s+/).filter((t) => !t.startsWith('z')).length)
      for (const j of jamsOf(inst.id)) if (jamById(j.id).notes) expect(playsOf(inst, jamById(j.id).notes).length).toBeGreaterThan(2)
    }
  })
  test('as lições apontam para o que existe, em ordem de nível e com fonte', () => {
    // Sem fonte, só as poucas que são conselho de estudo do app, e não técnica.
    expect(INSTRUMENT_IDS.flatMap(lessonsOf).filter((l) => !l.source).map((l) => l.id).toSorted()).toEqual(['e-achar', 'e-ciranda', 'e-mary', 'e-ode'])
    for (const inst of INSTRUMENT_IDS) {
      const lessons = lessonsOf(inst)
      expect(new Set(lessons.map((l) => l.level)), inst).toEqual(new Set([0, 1, 2, 3, 4, 5]))
      lessons.forEach((l, i) => {
        expect(l.instrument).toBe(inst)
        if (l.source) expect(l.source.url).toMatch(/^https:/)
        if (i) expect(l.level, l.id).toBeGreaterThanOrEqual(lessons[i - 1]!.level)
        const e = l.exercise
        if (e.kind === 'drill') expect(drillsOf(inst).map((d) => d.id), l.id).toContain(e.drill)
        if (e.kind === 'song' || e.kind === 'tap') expect(findSong(e.song), l.id).toBeDefined()
        if (e.kind === 'jam') expect(['improviso', ...jamsOf(inst).map((j) => j.id)], l.id).toContain(e.jam)
      })
    }
  })
  test('todo exercício treina uma técnica conhecida do próprio instrumento', () => {
    for (const inst of INSTRUMENT_IDS) for (const d of drillsOf(inst)) {
      expect(skillsOf(inst) as string[], d.id).toContain(d.skill)
      expect(instrumentOfDrill(d.id)).toBe(inst)
      expect(SKILLS[d.skill as keyof typeof SKILLS].name).toBeTruthy()
    }
  })
  test('tempo e dedo escritos no exercício', () => {
    expect(playsOf(C, "-4*900 5 -3''")).toMatchObject([{ hold: 900, midi: 74 }, { midi: 76 }, { midi: 69, spot: { hole: 3, dir: 'draw', bend: 2 } }])
    expect(playsOf(buildInstrument('escaleta', gear), 'C4@1*2000')).toMatchObject([{ midi: 60, finger: 1, hold: 2000 }])
  })
})

test('o nome embaixo da nota é o mesmo que a pauta escreve', () => {
  const ORDER = 'FCGDAEB'
  let seen = 0
  for (const inst of [buildInstrument('flauta', gear), buildInstrument('escaleta', gear)]) for (const s of SONGS) {
    const { arrangement } = fitOf(s, inst)
    const abc = toAbc(s, arrangement, inst.id)
    if (!abc) continue
    const count = SIGNATURE[majorOf(arrangement.notes)]!
    const key = (l: string) => (ORDER.indexOf(l) < count ? 1 : 6 - ORDER.indexOf(l) < -count ? -1 : 0)
    const letters: string[] = []
    for (const bar of abc.split('\n').slice(4).join(' ').split('|')) {
      const kept = new Map<string, number>()
      for (const [, sign, pitch] of bar.matchAll(/([_^=]?)([A-Ga-g][,']*)\d+/g)) {
        const l = pitch![0]!.toUpperCase()
        if (sign) kept.set(pitch!, sign === '^' ? 1 : sign === '_' ? -1 : 0)
        letters.push(l + ['♭', '', '♯'][(kept.get(pitch!) ?? key(l)) + 1])
      }
    }
    // A nota que atravessa a barra é escrita duas vezes: basta cada nome aparecer na ordem.
    let at = 0
    for (const n of arrangement.notes) {
      const name = n.sub.replace(/\d/g, '')
      while (at < letters.length && letters[at] !== name) at++
      expect(at, `${s.id}, ${inst.id}: ${name}`).toBeLessThan(letters.length)
      at++
      seen++
    }
  }
  expect(seen).toBeGreaterThan(5000)
})

test('a sensível do menor é sustenido, mesmo em tom de bemol', () => {
  const line = (midi: number) => drawAbc({ notes: [{ midi, start: 0, beats: 1, label: '', sub: '', tone: 'note' }], beats: 1, beatsPerBar: 4 }, 'escaleta', midi === 66 ? 10 : 5)!.split('\n').at(-1)
  expect(line(66)).toMatch(/^\^F4/)
  expect(line(61)).toMatch(/^\^C4/)
})

test('a pauta escreve as doze notas em todos os tons', () => {
  const notes = Array.from({ length: 12 }, (_, i) => ({ midi: 60 + i, start: i, beats: 1, label: '', sub: '', tone: 'note' as const }))
  for (let tonic = 0; tonic < 12; tonic++) expect(drawAbc({ notes, beats: 12, beatsPerBar: 4 }, 'escaleta', tonic), String(tonic)).toMatch(/^X:1/)
  const one = (midi: number, tonic: number) => drawAbc({ notes: [{ ...notes[0]!, midi }], beats: 1, beatsPerBar: 4 }, 'escaleta', tonic)!.split('\n').at(-1)
  expect(one(71, 5)).toMatch(/^=B4/)
  expect(one(69, 3)).toMatch(/^=A4/)
  expect(one(65, 2)).toMatch(/^=F4/)
  expect(one(66, 2)).toMatch(/^F4/)
})

test('cifra acompanha o tom da gaita', () => {
  expect(chordName('G7', 0, false)).toBe('G7')
  expect(chordName('C', 10, true)).toBe('B♭')
  expect(chordName('Dm', 4, false)).toBe('F♯m')
})
