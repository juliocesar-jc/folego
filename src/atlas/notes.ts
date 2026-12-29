import { ask } from '../coach/feedback.ts'
import type { PlayNote } from '../music/arrange.ts'
import { chordOf } from '../music/chords.ts'
import { fingersFor } from '../music/fingers.ts'
import { bentNotes, buildHarp, HARP_KEYS, type Harp, type HarpKey, type HarpNote, type Spot } from '../music/harmonica.ts'
import { flatOn, playOf, range, spotPlay, usesFlats, type Instrument, type Play } from '../music/instrument.ts'
import { describeFingering, fingering } from '../music/recorder.ts'
import { CHORDS, positionOf, spell, spellSteps, type Quality, type Scale, type Spelled } from './theory.ts'

export interface AtlasNote { play: Play; spelled: Spelled }

const spotOf = ({ midi: _, ...spot }: HarpNote): Spot => spot
/** Dentro da mesma altura, primeiro o que sai sem técnica. */
const hard = (s?: Spot) => (s?.over ? 9 : s?.bend ?? 0)

/** Todas as notas que o instrumento dá, da mais grave à mais aguda. Na gaita, a mesma nota em dois furos aparece duas vezes. */
export function notesOf(inst: Instrument): AtlasNote[] {
  const flats = usesFlats(inst)
  const [low, high] = range(inst)
  const plays = inst.id === 'gaita'
    ? [...inst.harp.notes, ...bentNotes(inst.harp)].map((n) => spotPlay(inst.harp, spotOf(n)))
    : Array.from({ length: high - low + 1 }, (_, i) => playOf(inst, low + i)).filter((p) => p !== null)
  return plays.sort((a, b) => a.midi - b.midi || hard(a.spot) - hard(b.spot)).map((play) => ({ play, spelled: spell(play.midi, inst.id === 'gaita' ? flatOn(inst.harp, play.spot!, play.midi) : flats) }))
}

const KEYS = [
  'A branca à esquerda das duas pretas', 'A primeira das duas pretas', 'A branca entre as duas pretas', 'A segunda das duas pretas', 'A branca à direita das duas pretas',
  'A branca à esquerda das três pretas', 'A primeira das três pretas', 'A branca entre a primeira e a segunda das três pretas', 'A preta do meio das três',
  'A branca entre a segunda e a terceira das três pretas', 'A última das três pretas', 'A branca à direita das três pretas',
]

/** Como tirar a nota, em uma frase. */
export function howTo(inst: Instrument, play: Play): string {
  if (inst.id === 'gaita') return ask(inst, play)
  if (inst.id === 'escaleta') return `${KEYS[play.midi % 12]!}.`
  const shape = fingering(inst.system, play.midi)
  return shape ? `${describeFingering(shape)}.` : ''
}

export interface Fit {
  harp: Harp
  position: number
  plays: Play[]
  /** O que a escala exige de quem toca. */
  needs: 'nada' | 'bend' | 'overblow'
  cost: number
}

function costOf({ spot }: Play): number {
  const { hole, dir, bend = 0, over } = spot!
  if (over) return 14
  if (bend) return (dir === 'blow' ? 6 : 1.5) + bend
  return hole >= 4 && hole <= 7 ? 0 : hole >= 2 && hole <= 8 ? 0.15 : 0.3
}

/** A oitava mais fácil da escala nesta gaita, com o 2 aspirado no lugar do 3 soprado fora da primeira posição. */
export function fitScale(key: HarpKey, tonic: number, scale: Pick<Scale, 'steps'>): Fit | null {
  const harp = buildHarp(key)
  const inst: Instrument = { id: 'gaita', harp }
  const [low, high] = range(inst)
  const position = positionOf(harp.notes[0]!.midi, tonic)
  let best: Fit | null = null
  for (let root = low; root + 12 <= high; root++) {
    if (root % 12 !== tonic) continue
    const plays = [...scale.steps.map(([, up]) => root + up), root + 12].map((midi) => playOf(inst, midi, position !== 1)).filter((p) => p !== null)
    if (plays.length !== scale.steps.length + 1) continue
    const cost = plays.reduce((sum, p) => sum + costOf(p), 0)
    if (best && best.cost <= cost) continue
    best = { harp, position, plays, cost, needs: plays.some((p) => p.spot!.over) ? 'overblow' : plays.some((p) => p.spot!.bend) ? 'bend' : 'nada' }
  }
  return best
}

/** As gaitas do kit que tocam a escala, da mais fácil à mais difícil. */
export const harpsFor = (tonic: number, scale: Pick<Scale, 'steps'>): Fit[] =>
  HARP_KEYS.map((k) => fitScale(k, tonic, scale)).filter((f) => f !== null).sort((a, b) => a.cost - b.cost || a.position - b.position)

/** Sobe e desce, sem repetir a nota de cima. */
const there = <T,>(up: T[]) => [...up, ...up.slice(0, -1).reverse()]

const inLine = (plays: Play[]): PlayNote[] => plays.map((p, start) => ({ ...p, start, beats: 1 }))
/** O nome segue o tom, como na pauta. */
const named = (inst: Instrument, play: Play, s: Spelled): Play => (inst.id === 'gaita' ? { ...play, sub: s.name } : { ...play, label: s.name, sub: s.cipher })

export interface Line {
  notes: PlayNote[]
  spelled: Spelled[]
}

type Shape = Pick<Scale, 'steps' | 'parent'>

/** Uma oitava da escala, para cima e para baixo, na região mais confortável. */
export function scaleLine(inst: Instrument, tonic: number, scale: Shape): Line {
  if (inst.id === 'gaita') {
    const fit = fitScale(inst.harp.key, tonic, scale)
    return fit ? line(inst, fit.plays, spellUp(fit.plays[0]!.midi, scale)) : { notes: [], spelled: [] }
  }
  // Na escaleta, a oitava do meio; na flauta, a mais grave, que é onde as mãos começam.
  const from = inst.id === 'escaleta' ? 60 : range(inst)[0]
  const spelled = spellUp(from + ((tonic - from) % 12 + 12) % 12, scale)
  return line(inst, spelled.map((s) => playOf(inst, s.midi)!), spelled)
}

/** Os graus e a tônica de cima, escrita como a de baixo. */
function spellUp(root: number, of: Shape): Spelled[] {
  const up = spellSteps(root, of)
  return [...up, { ...up[0]!, midi: root + 12, place: up[0]!.place + 7 }]
}

function line(inst: Instrument, plays: Play[], up: Spelled[]): Line {
  const notes = inLine(there(plays.map((p, i) => named(inst, p, up[i]!))))
  if (inst.id === 'escaleta') fingersFor(notes).forEach((finger, i) => { notes[i]!.finger = finger })
  return { notes, spelled: there(up) }
}

export const PITCHES = Array.from({ length: 12 }, (_, i) => i)

/** Flauta: o acorde nota por nota, subindo até a oitava. */
export const arpeggio = (inst: Instrument, root: number, quality: Quality): Line => scaleLine(inst, root, CHORDS[quality])

/** Notas separadas e, no fim, todas juntas. */
function together(inst: Instrument, voices: Play[], spelled: Spelled[], name: string, letter: string): Line {
  const label = inst.id === 'gaita' ? `${voices[0]!.tone === 'draw' ? '−' : ''}${voices.map((v) => v.spot!.hole).join(voices.at(-1)!.spot!.hole === 10 ? ' ' : '')}` : letter
  const all: PlayNote = { midi: voices[0]!.midi, label, sub: inst.id === 'gaita' ? letter : name, tone: voices[0]!.tone, chord: voices, start: voices.length, beats: 2 }
  return { notes: [...inLine(voices), all], spelled }
}

/** Escaleta: posição fundamental na oitava do meio, com a mão que alcança todas as notas. */
export function keyboardChord(inst: Instrument, root: number, quality: Quality): Line {
  const spelled = spellSteps(60 + root, CHORDS[quality])
  const fingers = spelled.length === 4 ? [1, 2, 3, 5] : [1, 3, 5]
  const voices = spelled.map((s, i) => ({ ...named(inst, playOf(inst, s.midi)!, s), finger: fingers[i]! }))
  return together(inst, voices, spelled, `${spelled[0]!.name} ${CHORDS[quality].name}`, spelled[0]!.cipher + CHORDS[quality].sign)
}

export interface HarpChord {
  id: string
  name: string
  letter: string
  dir: 'blow' | 'draw'
  /** Primeiro e último furo de cada lugar em que ele sai. */
  places: [number, number][]
}

/** Os acordes que a gaita já traz prontos: furos vizinhos, soprando ou aspirando. */
export function harpChords(harp: Harp): HarpChord[] {
  const found = new Map<string, HarpChord>()
  const three = new Set<string>()
  for (const size of [3, 4]) for (const dir of ['blow', 'draw'] as const) for (let hole = 1; hole + size <= 11; hole++) {
    const midis = harp.notes.filter((n) => n.dir === dir && n.hole >= hole && n.hole < hole + size).map((n) => n.midi)
    const name = chordOf(midis, harp.flats)
    if (!name) continue
    const id = `${dir}-${name.letter}`
    // Com quatro furos, só vale o que três não dão: a sétima.
    if (size === 4 && three.has(id)) continue
    if (size === 3) three.add(id)
    const old = found.get(id)
    if (old) old.places.push([hole, hole + size - 1])
    else found.set(id, { id, name: name.name, letter: name.letter, dir, places: [[hole, hole + size - 1]] })
  }
  return [...found.values()]
}

export function harpChordLine(inst: Extract<Instrument, { id: 'gaita' }>, chord: HarpChord, place: number): Line {
  const [from, to] = chord.places[place] ?? chord.places[0]!
  const voices = Array.from({ length: to - from + 1 }, (_, i) => spotPlay(inst.harp, { hole: from + i, dir: chord.dir }))
  return together(inst, voices, voices.map((v) => spell(v.midi, inst.harp.flats)), chord.name, chord.letter)
}
