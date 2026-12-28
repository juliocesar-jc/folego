import { describe, expect, it } from 'vitest'
import { chordNotes, type BandNote } from '../src/audio/band.ts'
import { LATENCY } from '../src/practice/rhythm.ts'
import { chordClasses, chordsOf, CLIMAS, homeOf, keyAdvice, keysFor } from '../src/jam/climas.ts'
import { climb, GOOD, gradeAnswer, judgeOwn, type Asked } from '../src/jam/answer.ts'
import { Notebook } from '../src/jam/events.ts'
import { playable, rolesFor } from '../src/jam/field.ts'
import { loopOf } from '../src/jam/loop.ts'
import { groundOf, LEVELS, makePhrase, type Phrase } from '../src/jam/phrases.ts'
import { summarize } from '../src/jam/summary.ts'
import { headline, verdict } from '../src/jam/Talk.tsx'
import { buildHarp, HARP_KEYS } from '../src/music/harmonica.ts'
import { range, type Instrument } from '../src/music/instrument.ts'
import { random } from './synth.ts'

const harps = HARP_KEYS.map((k): Instrument => ({ id: 'gaita', harp: buildHarp(k) }))
const harpC = harps[0]!
const ALL: Instrument[] = [...harps, { id: 'flauta', system: 'german' }, { id: 'flauta', system: 'baroque' }, { id: 'escaleta', keys: 32 }, { id: 'escaleta', keys: 37 }]
const label = (i: Instrument) => (i.id === 'gaita' ? `gaita ${i.harp.key}` : i.id === 'flauta' ? `flauta ${i.system}` : `escaleta ${i.keys}`)

const scoreOf = (c: (typeof CLIMAS)[number]) => ({ beats: c.bars.length * c.beatsPerBar, beatsPerBar: c.beatsPerBar, ...(c.pulse ? { pulse: c.pulse } : {}), chords: chordsOf(c), style: c.style })

describe('a volta sem fim', () => {
  const loops = CLIMAS.map((c) => ({ c, long: c.bars.length * c.beatsPerBar, notes: loopOf(scoreOf(c), 7) }))
  it('tem baixo na cabeça de todo compasso, na fundamental do acorde', () => {
    for (const { c, notes } of loops) {
      for (let bar = 0; bar < c.bars.length * 2; bar++) {
        const low = notes.find((n) => n.who === 'baixo' && Math.abs(n.at - bar * c.beatsPerBar) < 0.01)
        expect(low, `${c.id} ${bar}`).toBeDefined()
        expect((low!.midis[0]! - chordNotes(c.bars[bar % c.bars.length]!).bass - 7) % 12, `${c.id} ${bar}`).toBeCloseTo(0)
      }
    }
  })
  it('o último compasso é tão cheio quanto os outros: a banda não para na emenda', () => {
    const count = (notes: BandNote[], from: number, to: number) => notes.filter((n) => n.at >= from - 0.001 && n.at < to - 0.001).length
    for (const { c, long, notes } of loops) {
      const bars = Array.from({ length: c.bars.length * 2 }, (_, b) => count(notes, b * c.beatsPerBar, (b + 1) * c.beatsPerBar))
      expect(Math.min(...bars), c.id).toBeGreaterThanOrEqual(Math.max(...bars) - 4)
      expect(notes.every((n, i) => n.at >= -0.001 && n.at < long * 2 && (!i || n.at >= notes[i - 1]!.at)), c.id).toBe(true)
    }
  })
  it('o violão volta ao começo sem pular de região', () => {
    for (const { c, notes } of loops) {
      const strums = notes.filter((n) => n.who === 'violao')
      if (!strums.length) continue
      const mean = (n: BandNote) => n.midis.reduce((a, b) => a + b, 0) / n.midis.length
      expect(Math.abs(mean(strums.at(-1)!) - mean(strums[0]!)), c.id).toBeLessThan(7)
      for (const n of strums) for (const m of n.midis) expect(m >= 48 && m <= 82, c.id).toBe(true)
    }
  })
})

describe('climas e tons', () => {
  it('a volta tem um tamanho que o pandeiro desenha', () => {
    for (const c of CLIMAS) expect([4, 8, 12]).toContain(c.bars.length)
  })
  it('blues em gaita de Dó começa em Sol, na segunda posição, com casa no 2 aspirado', () => {
    const blues = CLIMAS[0]!
    const [key] = keysFor(blues, harpC)
    expect(key).toEqual({ tonic: 7, name: 'Sol', position: 2 })
    expect(homeOf(harpC, 7).label).toBe('−2')
    expect(keyAdvice(harpC, key!)).toBe('Sua gaita é em Dó, e a banda toca em Sol. É a segunda posição, a do blues: quase tudo aspirando. Sua casa é o 2 aspirado.')
  })
  it('o primeiro tom oferecido serve ao instrumento', () => {
    const nameOf = (id: string, inst: Instrument) => keysFor(CLIMAS.find((c) => c.id === id)!, inst)[0]!.name
    const flute = ALL.find((i) => i.id === 'flauta')!
    const keys = ALL.find((i) => i.id === 'escaleta')!
    expect([nameOf('folk', flute), nameOf('folk', keys)]).toEqual(['Dó', 'Dó'])
    // Só um Si♭: nada de meio furo.
    expect(nameOf('blues', flute)).toBe('Mi')
    expect(nameOf('blues', keys)).toBe('Lá')
    expect(nameOf('celta', harpC)).toBe('Ré')
  })
  it('toda escolha tem casa e notas de cada acorde, sem bend', () => {
    for (const inst of ALL) for (const c of CLIMAS) for (const key of keysFor(c, inst)) {
      const home = homeOf(inst, key.tonic)
      expect(home, `${label(inst)} ${c.id} ${key.name}`).toBeDefined()
      expect(home.spot?.bend ?? 0).toBe(0)
      const plays = playable(inst, false)
      for (const bar of c.bars) {
        const role = rolesFor(c, bar, key.tonic)
        expect(new Set(plays.filter((p) => role(p.midi) === 'chord').map((p) => p.midi % 12)).size, `${label(inst)} ${c.id} ${bar}`).toBeGreaterThanOrEqual(2)
      }
    }
  })
  it('bend só acende para quem faz', () => {
    expect(playable(harpC, false).every((p) => !p.spot?.bend && !p.spot?.over)).toBe(true)
    expect(playable(harpC, true).some((p) => p.spot?.bend)).toBe(true)
    expect(playable(harpC, true).every((p) => !p.spot?.over)).toBe(true)
  })
  it('o destaque muda com o acorde', () => {
    const blues = CLIMAS[0]!
    expect([71, 72, 70, 73].map(rolesFor(blues, 'C7', 7))).toEqual(['chord', 'scale', 'scale', 'scale'])
    expect([71, 72, 76].map(rolesFor(blues, 'F7', 7))).toEqual([null, 'chord', 'chord'])
    expect(chordClasses('G7', 7).sort((a, b) => a - b)).toEqual([0, 2, 6, 9])
  })
})

describe('frases', () => {
  const each = (check: (p: Phrase, level: number, name: string, g: ReturnType<typeof groundOf>, inst: Instrument) => void) => {
    for (const inst of ALL) for (const flavour of ['cinco', 'blues'] as const) for (const bends of inst.id === 'gaita' ? [false, true] : [false]) {
      const g = groundOf(inst, flavour, bends)
      for (let level = 1; level <= LEVELS.length; level++) {
        const rand = random(level * 97 + 5)
        for (let k = 0; k < 60; k++) check(makePhrase(g, level, rand), level, `${label(inst)} ${flavour} ${bends} nível ${level}`, g, inst)
      }
    }
  }
  it('cabem no instrumento, no compasso e no nível', () => {
    each((p, level, name, g, inst) => {
      const spec = LEVELS[level - 1]!
      const [low, high] = range(inst)
      const at = p.notes.map((n) => g.pool.findIndex((x) => x.midi === n.play.midi))
      expect(p.bars, name).toBe(spec.bars)
      expect(Math.max(...at) - Math.min(...at), name).toBeLessThan(spec.span)
      p.notes.forEach((n, i) => {
        expect(n.play.midi >= low && n.play.midi <= high && at[i]! >= 0, name).toBe(true)
        expect(n.start + n.beats, name).toBeLessThanOrEqual(p.notes[i + 1]?.start ?? p.bars * 4)
        if (i) expect(Math.abs(at[i]! - at[i - 1]!), name).toBeLessThanOrEqual(spec.leap)
      })
      // O último tempo é de respirar: a pessoa precisa entrar na cabeça seguinte.
      expect(p.notes.at(-1)!.start + p.notes.at(-1)!.beats, name).toBeLessThanOrEqual(p.bars * 4 - 1)
    })
  })
  it('descansam numa nota do acorde e têm mais de uma altura', () => {
    each((p, _, name, g) => {
      expect(g.rests, name).toContain((((p.notes.at(-1)!.play.midi - g.tonic) % 12) + 12) % 12)
      expect(new Set(p.notes.map((n) => n.play.midi)).size, name).toBeGreaterThan(1)
    })
  })
  it('bend só com permissão, e nota de blues só do nível 7 em diante', () => {
    for (const inst of harps) for (let level = 1; level <= LEVELS.length; level++) {
      const rand = random(level)
      const plain = groundOf(inst, 'blues', false)
      const bent = groundOf(inst, 'blues', true)
      for (let k = 0; k < 40; k++) {
        expect(makePhrase(plain, level, rand).notes.every((n) => !n.play.spot?.bend)).toBe(true)
        const blue = makePhrase(bent, level, rand).notes.some((n) => bent.blue.includes((n.play.midi - bent.tonic + 120) % 12))
        if (level < 7) expect(blue, `${inst.id} ${level}`).toBe(false)
        if (level === 7) expect(blue).toBe(true)
      }
    }
  })
  it('os dois compassos dizem a mesma ideia: ritmo igual', () => {
    const g = groundOf(harpC, 'cinco', false)
    const rand = random(3)
    for (let k = 0; k < 50; k++) {
      const { notes } = makePhrase(g, 6, rand)
      const half = notes.length / 2
      expect(notes.slice(half).map((n) => n.start - 4)).toEqual(notes.slice(0, half).map((n) => n.start))
    }
  })
  it('variam: em trinta sorteios saem muitas frases diferentes, e nunca a mesma em seguida', () => {
    for (const level of [1, 3, 5, 8]) {
      const g = groundOf(harpC, 'cinco', false)
      const rand = random(level)
      let last = ''
      const seen = new Set<string>()
      for (let k = 0; k < 30; k++) {
        const p = makePhrase(g, level, rand, last)
        expect(p.key).not.toBe(last)
        seen.add(last = p.key)
      }
      expect(seen.size, `nível ${level}`).toBeGreaterThan(level === 1 ? 6 : 12)
    }
  })
  it('na flauta, o primeiro nível usa Si, Lá, Sol e vizinhas', () => {
    const g = groundOf(ALL.find((i) => i.id === 'flauta')!, 'cinco', false)
    const rand = random(1)
    for (let k = 0; k < 40; k++) for (const n of makePhrase(g, 1, rand).notes) expect(n.play.midi >= 74 && n.play.midi <= 83).toBe(true)
  })
})

describe('caderno de notas', () => {
  it('separa por altura, por silêncio e por ataque, e ignora falha curta', () => {
    const book = new Notebook()
    const feed = (from: number, to: number, midi: number | null, attack = false) => {
      for (let t = from; t < to - 1e-6; t += 0.016) book.push(t, midi, attack && t === from)
    }
    feed(0, 0.4, 67)
    feed(0.4, 0.45, null)
    feed(0.45, 0.8, 67)
    feed(0.8, 1.2, 67, true)
    feed(1.2, 1.5, 69)
    feed(1.5, 1.8, null)
    feed(1.8, 1.83, 71)
    feed(1.83, 2.2, null)
    book.close()
    expect(book.notes.map((n) => n.midi)).toEqual([67, 67, 69])
    expect(book.notes[1]!.from).toBeCloseTo(0.8, 1)
  })
})

describe('resposta', () => {
  const beat = 60 / 84
  const asked: Asked[] = [72, 74, 76, 72].map((midi, i) => ({ midi, from: i * beat, to: (i + 0.9) * beat }))
  const reply = (shift: number, midis = asked.map((n) => n.midi)) => midis.map((midi, i) => ({ midi, from: asked[Math.min(i, 3)]!.from + shift, to: asked[Math.min(i, 3)]!.to + shift }))
  it('atraso igual em todas as notas não tira ponto', () => {
    for (const lag of [0, 0.2, 0.4, -0.12]) {
      const a = gradeAnswer(asked, reply(lag), beat, true)
      expect(a.score).toBe(100)
      expect(a.offset).toBeCloseTo(lag)
    }
    expect(LATENCY).toBeGreaterThan(0)
  })
  it('atraso desencontrado conta como fora do tempo', () => {
    const a = gradeAnswer(asked, reply(0).map((n, i) => ({ ...n, from: n.from + [0, 0.3, 0, -0.32][i]! })), beat, true)
    expect(a.verdicts.filter((v) => v === 'off').length).toBe(2)
    expect(gradeAnswer(asked, reply(0).map((n, i) => ({ ...n, from: n.from + [0, 0.3, 0, -0.32][i]! })), beat, false).score).toBe(100)
  })
  it('aponta a nota trocada e a que faltou', () => {
    expect(gradeAnswer(asked, reply(0, [72, 77, 76, 72]), beat, true).verdicts).toEqual(['ok', 'wrong', 'ok', 'ok'])
    expect(gradeAnswer(asked, reply(0).filter((_, i) => i !== 2), beat, true).verdicts).toEqual(['ok', 'ok', 'missed', 'ok'])
    expect(gradeAnswer(asked, [], beat, true)).toMatchObject({ score: 0, verdicts: ['missed', 'missed', 'missed', 'missed'] })
  })
  it('aceita outra oitava, e uma nota de procura não pesa', () => {
    expect(gradeAnswer(asked, reply(0, [84, 86, 88, 84]), beat, true)).toMatchObject({ score: 100, octave: 12 })
    const search = [{ midi: 71, from: -0.3, to: -0.15 }, ...reply(0)]
    expect(gradeAnswer(asked, search, beat, true)).toMatchObject({ score: 100, extra: 1 })
  })
  it('notas iguais em seguida se emparelham na ordem', () => {
    const same: Asked[] = [67, 67, 69].map((midi, i) => ({ midi, from: i * beat, to: (i + 0.9) * beat }))
    expect(gradeAnswer(same, same.slice(1), beat, true).verdicts.filter((v) => v === 'missed').length).toBe(1)
  })
  it('do seu jeito: vale o que cabe na escala', () => {
    const five = [0, 2, 4, 7, 9]
    expect(judgeOwn(reply(0), 0, five, [0, 4, 7])).toEqual({ notes: 4, inside: 4, rested: true, good: true })
    expect(judgeOwn(reply(0, [73, 75, 72, 74]), 0, five, [0, 4, 7])).toMatchObject({ inside: 2, rested: false, good: false })
    expect(judgeOwn([], 0, five, [0]).good).toBe(false)
  })
  it('três boas sobem, duas fracas descem, e os extremos seguram', () => {
    let c = { level: 1, run: 0 }
    for (const good of [true, true, true]) c = climb(c, good, 8)
    expect(c).toEqual({ level: 2, run: 0 })
    c = climb(climb(c, false, 8), false, 8)
    expect(c.level).toBe(1)
    expect(climb({ level: 1, run: -2 }, false, 8).level).toBe(1)
    expect(climb({ level: 8, run: 3 }, true, 8).level).toBe(8)
  })
})

describe('resumo', () => {
  const folk = CLIMAS.find((c) => c.id === 'folk')!
  it('conta o que foi tocado, sem inventar', () => {
    // C F C G: Dó no tempo forte de C, Dó no de F, Ré (de fora) no de C, Ré no de G.
    const notes = [[72, 0, 1], [74, 1.2, 1.8], [72, 4, 5], [74, 8, 9], [74, 12, 13]].map(([midi, from, to]) => ({ midi: midi!, from: from!, to: to! }))
    const s = summarize(notes, folk, 0, 32)
    expect(s).toMatchObject({ notes: 5, turns: 1, favourites: [72, 74].sort((a) => (a === 74 ? -1 : 1)), strong: { sounding: 4, landed: 3 } })
    expect(s.phrase.length).toBe(2)
    expect(s.bars[0]).toBe(1)
    expect(s.bars[4]).toBe(0)
  })
  it('sem notas, tudo é zero', () => {
    expect(summarize([], folk, 0, 10)).toMatchObject({ notes: 0, turns: 0, favourites: [], phrase: [], strong: { sounding: 0, landed: 0 } })
  })
})

describe('o que se diz depois da resposta', () => {
  const ground = groundOf(harpC, 'cinco', false)
  const plays = [ground.pool[ground.home]!, ground.pool[ground.home + 1]!, ground.pool[ground.home]!]
  const phrase = { notes: plays.map((play, start) => ({ play, start, beats: 1 })), bars: 1, key: 'x' }
  const beat = 0.7
  const asked = plays.map((p, i) => ({ midi: p.midi, from: i * beat, to: (i + 0.9) * beat }))
  const result = (played: typeof asked) => {
    const graded = gradeAnswer(asked, played, beat, false)
    return { played, graded, own: null, good: graded.score >= GOOD }
  }
  it('igual é igual, e atraso constante não muda nada', () => {
    const late = result(asked.map((n) => ({ ...n, from: n.from + 0.15, to: n.to + 0.15 })))
    expect(headline(late, phrase)).toEqual(['Isso!', null])
    expect(verdict(late, phrase, false)).toBe('Igual à pergunta.')
  })
  it('aponta a nota trocada e para que lado ela fica', () => {
    const wrong = result(asked.map((n, i) => (i === 1 ? { ...n, midi: n.midi + 3 } : n)))
    expect(headline(wrong, phrase)[0]).not.toBe('Isso!')
    expect(verdict(wrong, phrase, false)).toBe('A 2ª nota é mais grave que a sua.')
  })
  it('silêncio não vira erro', () => {
    expect(headline(result([]), phrase)[0]).toBe('Silêncio')
  })
})
