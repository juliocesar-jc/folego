import { bestShift, wrap, type Arrangement, type PlayNote } from './arrange.ts'
import { fingersFor } from './fingers.ts'
import { playOf, type Instrument, type InstrumentId } from './instrument.ts'
import { findKey } from './harmonize.ts'
import type { Chord, Song, SongNote } from './song.ts'

/** Uma parte tocada pelo app junto da pessoa. */
export interface Voice {
  of: InstrumentId
  notes: { midi: number; start: number; beats: number }[]
}

/** Cânones de verdade: a segunda pessoa entra com a mesma melodia, tantos tempos depois. */
const ROUNDS: Record<string, number> = { row: 6, mice: 12, 'frei-joao': 8 }
export const roundOf = (id: string): number | null => ROUNDS[id] ?? null

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const tonesOf = (c: Chord): number[] => {
  const root = LETTERS[c.name[0]!]! + (c.name[1] === '#' ? 1 : c.name[1] === 'b' ? -1 : 0)
  return [0, c.name.includes('m') ? 3 : 4, 7, ...(c.name.endsWith('7') ? [10] : [])].map((t) => (root + t + 12) % 12)
}
const chordAt = (chords: Chord[], at: number) => chords.find((c) => at >= c.start - 0.01 && at < c.start + c.beats - 0.01)

/** Quanto cada distância abaixo da melodia agrada: terças e sextas cantam juntas, quintas e oitavas soam vazias. */
const BELOW: Record<number, number> = { 3: 0, 4: 0, 8: 0.35, 9: 0.35, 5: 1, 7: 1.1, 6: 1.6, 10: 2.2, 12: 1.7, 15: 1.2, 16: 1.2 }

/**
 * Segunda voz abaixo da melodia, nota contra nota. Procura o caminho mais cantável da música inteira, e não a melhor nota de cada vez.
 * `can` diz se a altura existe no instrumento de quem vai tocá-la.
 */
export function secondVoice(song: Pick<Song, 'id' | 'notes' | 'chords' | 'beats'>, can: (midi: number) => boolean = () => true): SongNote[] {
  const late = roundOf(song.id)
  if (late !== null) return song.notes.filter((n) => n.start + late < song.beats - 0.01).map((n) => ({ midi: n.midi, start: n.start + late, beats: n.beats }))
  const key = findKey(song)
  const scale = new Set((key.minor ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11]).map((s) => (s + key.root) % 12))
  type Step = { midi: number; cost: number; from: number }
  const paths: Step[][] = []
  song.notes.forEach((n, i) => {
    const chord = chordAt(song.chords, n.start)
    const tones = chord ? tonesOf(chord) : null
    const strong = Math.abs(n.start - Math.round(n.start)) < 0.01 && n.beats >= 0.75
    const last = i === song.notes.length - 1
    const steps: Step[] = []
    for (const [distance, taste] of Object.entries(BELOW)) {
      const midi = n.midi - Number(distance)
      if (!can(midi)) continue
      const pc = midi % 12
      let own = taste
      if (tones && !tones.includes(pc)) own += strong || last ? 2 : 0.7
      if (!scale.has(pc)) own += tones?.includes(pc) ? 0.4 : 3
      let best = { cost: own, from: -1 }
      const before = paths[i - 1]
      if (before?.length) {
        best = { cost: Infinity, from: -1 }
        const prior = song.notes[i - 1]!
        before.forEach((b, j) => {
          const move = Math.abs(midi - b.midi)
          let cost = b.cost + own + (move > 7 ? 1 + move * 0.16 : move * 0.09)
          const was = (prior.midi - b.midi) % 12
          const is = (n.midi - midi) % 12
          // Quintas ou oitavas seguidas fazem duas vozes virarem uma.
          if (was === is && (is === 0 || is === 7) && move > 0) cost += 2.5
          // Melodia que repete a nota pede a segunda voz parada também.
          if (prior.midi === n.midi && move > 0) cost += 0.35
          if (cost < best.cost) best = { cost, from: j }
        })
      }
      steps.push({ midi, ...best })
    }
    paths.push(steps)
  })
  const out: SongNote[] = []
  let at = -1
  for (let i = paths.length - 1; i >= 0; i--) {
    const steps = paths[i]!
    if (!steps.length) {
      // Sem nota possível aqui, a voz respira e o caminho recomeça.
      at = -1
      continue
    }
    if (at < 0) at = steps.reduce((b, s, j) => (s.cost < steps[b]!.cost ? j : b), 0)
    const s = steps[at]!
    out.push({ midi: s.midi, start: song.notes[i]!.start, beats: song.notes[i]!.beats })
    at = s.from
  }
  return out.reverse()
}

/** Terceira parte: notas longas do acorde, acima da melodia ou no fundo, andando o mínimo. */
export function longNotes(chords: Chord[], beats: number, centre: number): { midi: number; start: number; beats: number }[] {
  let last = centre
  const out: { midi: number; start: number; beats: number }[] = []
  for (const c of chords) {
    let best = last
    let least = Infinity
    for (const pc of tonesOf(c)) {
      for (let midi = pc; midi < 110; midi += 12) {
        const cost = Math.abs(midi - last) + Math.abs(midi - centre) * 0.5
        if (cost < least) [least, best] = [cost, midi]
      }
    }
    const before = out.at(-1)
    const long = Math.min(c.beats, beats - c.start)
    // Mesma nota no acorde seguinte: segura, até o ar de quatro tempos.
    if (before && before.midi === best && Math.abs(before.start + before.beats - c.start) < 0.01 && before.beats + long <= 4) before.beats += long
    else out.push({ midi: best, start: c.start, beats: long })
    last = best
  }
  return out
}

/** Quem acompanha cada instrumento: o parceiro da segunda voz e o das notas longas. */
const PARTNERS: Record<InstrumentId, [second: InstrumentId, long: InstrumentId]> = {
  gaita: ['escaleta', 'flauta'], flauta: ['gaita', 'escaleta'], escaleta: ['gaita', 'flauta'],
}
export const partnersOf = (id: InstrumentId) => PARTNERS[id]

export type Part = 'melody' | 'second'

/** Onde cada instrumento soa bem. */
const REACH: Record<InstrumentId, [low: number, high: number]> = { gaita: [55, 96], flauta: [72, 98], escaleta: [53, 88] }

/** A voz inteira muda de oitava para caber no instrumento; uma nota que ainda sobrar muda sozinha. */
function within(of: InstrumentId, notes: Voice['notes']): Voice['notes'] {
  const [low, high] = REACH[of]
  const out = (octave: number) => notes.filter((n) => n.midi + octave < low || n.midi + octave > high).length
  const octave = [0, 12, -12, 24, -24].reduce((best, o) => (out(o) < out(best) ? o : best), 0)
  return notes.map((n) => {
    const midi = n.midi + octave
    return { ...n, midi: midi < low ? midi + 12 : midi > high ? midi - 12 : midi }
  })
}

/** As vozes que o app toca enquanto a pessoa faz `part`. As notas já chegam na altura em que vão soar. */
export function companions(
  player: InstrumentId, part: Part,
  { melody, second, chords, chordShift, beats }: { melody: Voice['notes']; second: Voice['notes']; chords: Chord[]; chordShift: number; beats: number },
  who: { second: boolean; third: boolean } = { second: true, third: false },
): Voice[] {
  const [first, third] = PARTNERS[player]
  const voices: Voice[] = who.second ? [{ of: first, notes: within(first, part === 'melody' ? second : melody) }] : []
  if (who.third && chords.length) {
    const mean = melody.reduce((a, n) => a + n.midi, 0) / Math.max(1, melody.length)
    // A flauta canta por cima; a escaleta, que alcança o grave, segura o fundo.
    const centre = third === 'flauta' ? Math.max(77, Math.min(88, mean + 7)) : 58
    voices.push({ of: third, notes: longNotes(chords, beats, centre - chordShift).map((n) => ({ ...n, midi: n.midi + chordShift })) })
  }
  return voices
}

/** A segunda voz na altura em que o app vai tocá-la, a partir da melodia já arrumada para o instrumento. */
export function secondFor(song: Pick<Song, 'id' | 'chords' | 'beats'>, arranged: { notes: { midi: number; start: number; beats: number }[]; chordShift: number }): Voice['notes'] {
  // A harmonia está no tom escrito: a conta é feita lá e a voz volta para o tom que soa.
  const notes = arranged.notes.map((n) => ({ midi: n.midi - arranged.chordShift, start: n.start, beats: n.beats }))
  return secondVoice({ ...song, notes }).map((n) => ({ ...n, midi: n.midi + arranged.chordShift }))
}

/** O que a pessoa escolheu tocar acompanhada. */
export interface Together {
  part: Part
  /** Dueto tem duas vozes; trio soma as notas longas do terceiro instrumento. */
  trio: boolean
}

/** A segunda voz pronta para a pessoa tocar, na altura em que o instrumento dela a alcança melhor. */
function secondPart(song: Song, inst: Instrument, mine: Arrangement): { notes: PlayNote[]; shift: number } {
  const plain = { ...song, notes: secondVoice(song).map((n) => ({ ...n })), own: true as const }
  const shifts = roundOf(song.id) !== null ? [bestShift(song, inst)] : inst.id === 'gaita' ? [bestShift(song, inst), bestShift(song, inst) + 12, bestShift(plain, inst)] : [bestShift(plain, inst)]
  const tries = [...new Set(shifts)].map((shift) => {
    const play = (midi: number) => {
      const p = playOf(inst, midi + shift, song.cross)
      // Segunda voz com bend seria mais difícil que a melodia.
      return p && !p.spot?.bend && !p.spot?.over ? p : null
    }
    const notes = secondVoice(song, (m) => play(m) !== null).flatMap((n): PlayNote[] => {
      const p = play(n.midi)
      return p ? [{ ...p, start: n.start, beats: n.beats }] : []
    })
    return { notes, shift }
  })
  const best = tries.reduce((b, t) => (t.notes.length > b.notes.length ? t : b))
  if (inst.id === 'escaleta') fingersFor(best.notes).forEach((finger, i) => { best.notes[i]!.finger = finger })
  return best.notes.length ? best : { notes: mine.notes, shift: bestShift(song, inst) }
}

/** A música arrumada para a pessoa tocar com outros instrumentos: a parte dela e as vozes do app. */
export function joined(song: Song, inst: Instrument, mine: Arrangement, { part, trio }: Together): Arrangement {
  const who = { second: true, third: trio }
  if (part === 'melody') return { ...mine, voices: companions(inst.id, part, { ...mine, melody: mine.notes, second: secondFor(song, mine) }, who) }
  const { notes, shift } = secondPart(song, inst, mine)
  const chordShift = wrap(shift)
  const melody = song.notes.map((n) => ({ midi: n.midi + shift, start: n.start, beats: n.beats }))
  return { ...mine, notes, chordShift, missing: 0, voices: companions(inst.id, part, { ...mine, chordShift, melody, second: notes }, who) }
}
