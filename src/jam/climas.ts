import { chordNotes, type BandStyle } from '../audio/band.ts'
import { playOf, usesFlats, type Instrument, type Play } from '../music/instrument.ts'
import { noteName } from '../music/notes.ts'
import { chordName, flatsInKey, type Chord } from '../music/song.ts'

/** Um jeito de tocar junto. Tudo está escrito em Dó e muda de tom na hora de tocar. */
export interface Clima {
  id: string
  /** Como aparece grande, no cartaz. */
  name: string
  /** Uma frase sobre o que esperar. */
  feel: string
  style: BandStyle
  /** Um acorde por compasso. A volta tem 4, 8 ou 12. */
  bars: string[]
  beatsPerBar: number
  pulse?: number
  /** Em semínimas por minuto, como o resto da banda. */
  bpm: number
  /** Semitons acima do tom que combinam a volta inteira. */
  scale: number[]
  /** Tons que servem à gaita, em semitons acima do tom dela. O primeiro é o padrão. */
  harp: number[]
}

const BLUES = [0, 3, 5, 6, 7, 10]
const MINOR = [0, 3, 5, 7, 10]
const MAJOR = [0, 2, 4, 5, 7, 9, 11]
const FIVE = [0, 2, 4, 7, 9]

const clima = (id: string, name: string, bars: string, style: BandStyle, bpm: number, scale: number[], harp: number[], feel: string, meter: Partial<Clima> = {}): Clima =>
  ({ id, name, feel, style, bars: bars.split(' '), beatsPerBar: 4, bpm, scale, harp, ...meter })

export const CLIMAS: Clima[] = [
  clima('blues', 'Blues', 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7', 'blues', 96, BLUES, [7, 2], 'Doze compassos, três acordes.'),
  clima('blues-rapido', 'Blues ligeiro', 'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7', 'blues', 126, BLUES, [7, 2], 'O acorde já muda no segundo compasso.'),
  clima('blues-lento', 'Blues lento', 'C7 F7 C7 C7 F7 F7 C7 C7 G7 F7 C7 G7', 'lento', 60, BLUES, [7, 2], 'Tempo de sobra para cada nota.'),
  clima('baiao', 'Baião', 'C7 C7 Bb Bb C7 F Bb C7', 'baiao', 92, [0, 2, 4, 5, 7, 9, 10], [7], 'Zabumba, triângulo e um acorde de surpresa.'),
  clima('choro', 'Choro', 'C A7 Dm G7 Em A7 Dm G7', 'brasileira', 84, MAJOR, [0], 'O acorde muda a cada compasso.'),
  clima('samba', 'Samba', 'C C Dm G7 Dm G7 C A7', 'samba', 98, MAJOR, [0], 'O peso cai no segundo tempo.'),
  clima('folk', 'Folk', 'C F C G C F G C', 'folk', 104, FIVE, [0, 7], 'Cinco notas que nunca brigam com a banda.'),
  clima('celta', 'Jiga celta', 'Cm Cm Bb Bb Cm Cm Bb Cm', 'celta', 156, [0, 2, 3, 5, 7, 9, 10], [2], 'Dois acordes, girando em três.', { beatsPerBar: 3, pulse: 1.5 }),
  clima('dub', 'Reggae', 'Cm Cm Bb Bb', 'reggae', 74, MINOR, [2, 9], 'Dois acordes e muito espaço para o silêncio.'),
  clima('balada', 'Balada', 'Cm Ab Eb Bb Cm Ab Bb Cm', 'balada', 70, MINOR, [9], 'Tom menor, para notas longas.'),
  clima('valsa', 'Valsa', 'C Am Dm G7 C F G7 C', 'folk', 120, MAJOR, [0], 'Três tempos, com o peso no primeiro.', { beatsPerBar: 3 }),
]
export const climaById = (id: string): Clima => CLIMAS.find((c) => c.id === id) ?? CLIMAS[0]!

const mod = (n: number) => ((n % 12) + 12) % 12

/** Notas do acorde, de 0 a 11, já no tom. */
export const chordClasses = (name: string, tonic: number): number[] => chordNotes(name).tones.map((t) => mod(t + tonic))

export const chordsOf = (c: Clima): Chord[] => c.bars.map((name, i) => ({ name, start: i * c.beatsPerBar, beats: c.beatsPerBar }))

/** Batidas do compasso, como a mão conta: na jiga são duas. */
export const pulsesOf = (c: Pick<Clima, 'beatsPerBar' | 'pulse'>) => Math.round(c.beatsPerBar / (c.pulse ?? 1))

/** Nota de alteração pesa conforme o dedo: na flauta, meio furo é o que mais atrapalha. */
const COST: Record<'flauta' | 'escaleta', Record<number, number>> = {
  flauta: { 1: 1.5, 3: 1.5, 6: 0.8, 8: 1.5, 10: 0.6 },
  escaleta: { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 },
}
const HANDY = [0, 9, 2, 7, 4, 5]

export interface Key {
  /** De 0 (Dó) a 11. */
  tonic: number
  name: string
  /** Só na gaita: 1ª, 2ª, 3ª ou 4ª posição. */
  position?: number
}

const POSITION: Record<number, number> = { 0: 1, 7: 2, 2: 3, 9: 4 }

/** Os tons que caem bem no instrumento, do mais fácil ao mais difícil. */
export function keysFor(c: Clima, inst: Instrument): Key[] {
  const flats = usesFlats(inst)
  if (inst.id === 'gaita') {
    const base = mod(inst.harp.notes[0]!.midi)
    return c.harp.map((up) => ({ tonic: mod(base + up), name: noteName(base + up, flats).name, position: POSITION[up]! }))
  }
  const cost = COST[inst.id]
  const chords = new Set(c.bars.flatMap((b) => chordClasses(b, 0)))
  const weigh = (tonic: number) => [...new Set([...c.scale, ...chords])].reduce((n, s) => n + (cost[mod(s + tonic)] ?? 0) * (c.scale.includes(s) ? 1 : 0.1), 0)
  return HANDY.map((tonic, i) => ({ tonic, cost: weigh(tonic) + i * 0.12 }))
    .sort((a, b) => a.cost - b.cost).slice(0, 4)
    .map(({ tonic }) => ({ tonic, name: noteName(tonic, flats).name }))
}

/** A nota de repouso mais confortável: onde a frase começa e termina. */
export function homeOf(inst: Instrument, tonic: number): Play {
  const aim = inst.id === 'gaita' ? inst.harp.notes[0]!.midi + 9 : inst.id === 'flauta' ? 79 : 69
  const near = Array.from({ length: 13 }, (_, i) => aim - 6 + i).filter((m) => mod(m) === tonic)
  const plays = near.flatMap((m) => {
    const play = playOf(inst, m, true)
    return play && !play.spot?.bend && !play.spot?.over ? [play] : []
  })
  // Sem nota natural por perto, serve a primeira que existir no instrumento.
  return plays[0] ?? Array.from({ length: 48 }, (_, i) => aim - 6 + i).flatMap((m) => (mod(m) === tonic ? playOf(inst, m, true) ?? [] : [])).find((p) => !p.spot?.bend && !p.spot?.over)!
}

const spoken = (p: Play) => (p.spot ? `${p.spot.hole} ${p.spot.dir === 'blow' ? 'soprado' : 'aspirado'}` : p.label)

/** O que a pessoa precisa saber do tom antes de tocar, em uma ou duas frases. */
export function keyAdvice(inst: Instrument, key: Key): string {
  const home = homeOf(inst, key.tonic)
  if (inst.id !== 'gaita') return `Comece e termine no ${home.label}: é a nota em que tudo descansa.`
  const own = inst.harp.label.name
  const where = `Sua casa é o ${spoken(home)}.`
  if (key.position === 1) return `Sua gaita é em ${own}, e a banda também. ${where}`
  const how = key.position === 2 ? 'É a segunda posição, a do blues: quase tudo aspirando.' : key.position === 3 ? 'É a terceira posição, de som menor.' : 'É a quarta posição, bem melancólica.'
  return `Sua gaita é em ${own}, e a banda toca em ${key.name}. ${how} ${where}`
}

export const nameOf = (bar: string, tonic: number, home: string) => chordName(bar, tonic, flatsInKey(home, tonic))
