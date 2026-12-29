import type { Voice } from '../music/duet.ts'
import type { InstrumentId } from '../music/instrument.ts'
import type { Chord, Style } from '../music/song.ts'
import { chime, hit, pluck, reedNote } from './synth.ts'

/** Levadas que só a banda conhece, para tocar sem música escrita. */
export type BandStyle = Style | 'baiao' | 'samba' | 'reggae' | 'lento' | 'balada'

/** O que a banda precisa saber da música. */
export interface Score {
  beats: number
  beatsPerBar: number
  pulse?: number
  chords: Chord[]
  style?: BandStyle
  /** Outros instrumentos tocando junto: dueto e trio. */
  voices?: Voice[]
}

const ROOTS: Record<string, number> = { C: 48, D: 50, E: 52, F: 53, G: 43, A: 45, B: 47 }

export function chordNotes(name: string): { bass: number; tones: number[] } {
  const bass = (ROOTS[name[0]!] ?? 48) + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0)
  const third = name.includes('m') ? 3 : 4
  const tones = [0, third, 7, ...(name.endsWith('7') ? [10] : [])].map((n) => bass + 12 + n)
  return { bass, tones }
}

/** O que cada músico faz num instante do compasso. `at` e `long` em tempos; `gain` de 0 a 1. */
interface Move {
  at: number
  who: 'baixo' | 'violao' | 'corda' | 'sino' | string
  gain: number
  long?: number
  /** Grau no baixo (0 fundamental, 7 quinta) ou qual corda do acorde no dedilhado. */
  step?: number
  /** Palhetada de baixo para cima. */
  up?: boolean
}

const FORCE: Record<string, number> = { X: 1, x: 0.7, o: 0.42 }

/** "X.oox.oo": cada letra é uma fatia do compasso, do mais forte ao mais fraco. */
function grid(who: string, pattern: string, slice: number, gain: number, swing = 0): Move[] {
  return [...pattern].flatMap((c, i) => {
    const force = FORCE[c]
    // O balanço atrasa só a segunda metade de cada par.
    return force ? [{ at: (i + (i % 2 ? swing : 0)) * slice, who, gain: gain * force }] : []
  })
}

const bass = (at: number, step = 0, long = 1, gain = 0.9): Move => ({ at, who: 'baixo', step, long, gain })
const strum = (at: number, long = 0.8, gain = 0.6, up = false): Move => ({ at, who: 'violao', long, gain, up })
const string = (at: number, step: number, long = 1.4, gain = 0.6): Move => ({ at, who: 'corda', step, long, gain })

type Groove = (bar: number, meter: number, compound: boolean) => Move[]

/** Dedilhado: baixo na cabeça e as cordas do acorde subindo e descendo. */
const picked = (meter: number, compound: boolean, soft = 1): Move[] => {
  const slice = 0.5
  const count = Math.round(meter / slice)
  const wave = compound || meter === 3 ? [0, 1, 2, 3, 2, 1] : [0, 2, 1, 3, 0, 2, 1, 3]
  return [
    bass(0, 0, meter * 0.9, 0.62 * soft),
    ...Array.from({ length: count }, (_, i) => string(i * slice, wave[i % wave.length]!, 1.5, (i === 0 ? 0.62 : i % 2 ? 0.4 : 0.5) * soft)),
  ]
}

const waltz = (bar: number, meter: number): Move[] => [
  bass(0, bar % 2 ? 7 : 0, 1, 0.8),
  ...Array.from({ length: meter - 1 }, (_, i) => strum(i + 1, 0.55, i ? 0.42 : 0.5)),
]

/** Compasso composto: a batida vale uma semínima e meia. */
const lilt = (bar: number, meter: number): Move[] =>
  Array.from({ length: Math.round(meter / 1.5) }, (_, i) => [bass(i * 1.5, i % 2 ? 7 : bar % 2 && !i ? 0 : 0, 0.9, i ? 0.62 : 0.85), strum(i * 1.5 + 1, 0.4, 0.44, true)]).flat()

const repeat = (cell: string, slice: number, meter: number) => {
  const count = Math.round(meter / slice)
  return cell.repeat(Math.ceil(count / cell.length)).slice(0, count)
}

/** Levada escrita em dois tempos e repetida até encher o compasso. */
const pairs = (meter: number, cell: (turn: number) => Move[]): Move[] =>
  Array.from({ length: Math.ceil(meter / 2) }, (_, t) => cell(t).map((m) => ({ ...m, at: m.at + t * 2 })).filter((m) => m.at < meter - 0.01)).flat()

const GROOVES: Record<BandStyle, Groove> = {
  folk: (bar, meter, compound) => {
    if (compound) return [...lilt(bar, meter), ...grid('chocalho', repeat('xoo', 0.5, meter), 0.5, 0.42)]
    if (meter === 3) return [...waltz(bar, meter), ...grid('chocalho', 'xoooxo', 0.5, 0.3)]
    return [
      ...Array.from({ length: meter }, (_, i) => (i % 2 ? [strum(i, 0.7, 0.62), strum(i + 0.5, 0.35, 0.3, true)] : [bass(i, i % 4 === 2 ? 7 : 0, 0.9, 0.85)])).flat(),
      ...grid('cajon', repeat('X...', 0.5, meter), 0.5, 0.42),
      ...grid('cajon-estalo', repeat('..x.', 0.5, meter), 0.5, 0.36),
      ...grid('chocalho', repeat('xoxo', 0.5, meter), 0.5, 0.3),
    ]
  },
  brasileira: (bar, meter, compound) => {
    if (compound) return [...lilt(bar, meter), ...grid('pandeiro', repeat('Xoo', 0.5, meter), 0.5, 0.3)]
    if (meter === 3) return [...waltz(bar, meter), ...grid('platinela', 'x.o.o.', 0.5, 0.4)]
    // Choro: o violão responde ao pandeiro, e o baixo prepara o tempo seguinte.
    const turn = Math.floor(meter / 2)
    return Array.from({ length: turn }, (_, t) => {
      const go = (m: Move): Move => ({ ...m, at: m.at + t * 2 })
      return [
        bass(0, 0, 0.7, 0.85), bass(1, 7, 0.7, 0.72), ...((bar * turn + t) % 2 ? [bass(1.75, 7, 0.22, 0.42)] : []),
        strum(0.25, 0.2, 0.4), strum(0.75, 0.4, 0.55, true), strum(1.25, 0.2, 0.4), strum(1.5, 0.3, 0.5, true),
        ...grid('pandeiro', 'X..x..X.', 0.25, 0.34),
        ...grid('platinela', '.oo.oo.o', 0.25, 0.42),
        ...grid('zabumba', 'o...x...', 0.25, 0.34),
      ].map(go)
    }).flat()
  },
  blues: (bar, meter, compound) => {
    if (compound || meter === 3) return [...waltz(bar, meter), ...grid('chimbau', repeat('xoo', 0.5, meter), 0.5, 0.5)]
    const walk = bar % 2 ? [0, 7, 9, 7] : [0, 4, 7, 9]
    return [
      ...Array.from({ length: meter }, (_, i) => bass(i, walk[i % 4]!, 0.85, i % 2 ? 0.7 : 0.88)),
      ...Array.from({ length: meter }, (_, i) => (i % 2 ? [strum(i, 0.3, 0.62), strum(i + 0.66, 0.25, 0.34, true)] : [])).flat(),
      ...grid('chimbau', repeat('xo', 0.5, meter), 0.5, 0.62, 0.32),
      ...grid('cajon', repeat('X..o', 0.5, meter), 0.5, 0.46, 0.32),
      ...grid('cajon-estalo', repeat('..X.', 0.5, meter), 0.5, 0.48),
    ]
  },
  celta: (bar, meter, compound) => {
    if (compound) return [...lilt(bar, meter), ...grid('tambor', repeat('Xoxxoo', 0.5, meter), 0.5, 0.46)]
    if (meter === 3) return [...picked(meter, false), ...grid('tambor', 'X...o.', 0.5, 0.3)]
    return [
      ...Array.from({ length: meter }, (_, i) => (i % 2 ? strum(i, 0.6, 0.5) : bass(i, i % 4 ? 7 : 0, 1.2, 0.8))),
      ...grid('tambor', repeat('X.oox.oo', 0.25, meter), 0.25, 0.42),
    ]
  },
  infantil: (bar, meter, compound) => [
    ...(compound ? lilt(bar, meter) : meter === 3 ? waltz(bar, meter) : Array.from({ length: meter }, (_, i) => (i % 2 ? strum(i, 0.5, 0.5) : bass(i, i % 4 ? 7 : 0, 0.8, 0.75)))),
    ...grid('chocalho', repeat(compound ? 'xoo' : 'xo', 0.5, meter), 0.5, 0.28),
    ...(bar % 2 ? [] : [{ at: 0, who: 'sino', gain: 0.4, step: 2 }]),
  ],
  natal: (bar, meter, compound) => [
    ...picked(meter, compound),
    ...Array.from({ length: Math.round(meter / (compound ? 1.5 : 1)) }, (_, i): Move => ({ at: i * (compound ? 1.5 : 1), who: 'platinela', gain: i ? 0.13 : 0.2 })),
    { at: 0, who: 'sino', gain: 0.5, step: bar % 3 },
  ],
  classica: (_, meter, compound) => picked(meter, compound),
  hinos: (_, meter) => [
    bass(0, 0, meter * 0.95, 0.7),
    ...Array.from({ length: Math.ceil(meter / 2) }, (_, i) => strum(i * 2, Math.min(2, meter - i * 2), i ? 0.42 : 0.52)),
  ],
  dancas: (bar, meter, compound) => [
    ...(compound ? lilt(bar, meter) : [bass(0, 0, 1.5, 0.75), ...Array.from({ length: meter }, (_, i) => strum(i, 0.6, i ? 0.42 : 0.52, i % 2 === 1))]),
    ...grid('tambor', repeat(compound ? 'X.ox.o' : meter === 3 ? 'X..xx.' : 'X..xx.x.', 0.5, meter), 0.5, 0.4),
    ...grid('platinela', repeat(compound ? '..o..o' : '..o.', 0.5, meter), 0.5, 0.4),
  ],
  propria: (bar, meter, compound) => GROOVES.folk(bar, meter, compound),
  // Zabumba no tempo e na última fatia dele, bacalhau respondendo por baixo, triângulo aberto no contratempo.
  baiao: (_, meter) => pairs(meter, (t) => [
    bass(0, 0, 0.7, 0.9), bass(0.75, 7, 0.7, 0.74), ...(t % 2 ? [bass(1.5, 0, 0.45, 0.6)] : []),
    strum(0.5, 0.22, 0.52, true), strum(1, 0.18, 0.3), strum(1.5, 0.3, 0.56, true),
    ...grid('zabumba', 'X..x....', 0.25, 0.5),
    ...grid('bacalhau', '..o.x..o', 0.25, 0.3),
    ...grid('triangulo-fechado', 'xo.oxo.o', 0.25, 0.2),
    ...grid('triangulo', '..X...X.', 0.25, 0.22),
  ]),
  // O surdo pesa no segundo tempo; o violão corre um compasso reto e outro adiantado.
  samba: (bar, meter) => pairs(meter, (t) => [
    bass(0, 0, 0.85, 0.66), bass(1, 7, 0.85, 0.9),
    ...((bar * Math.floor(meter / 2) + t) % 2 ? [strum(0.25, 0.3, 0.46, true), strum(0.75, 0.2, 0.5), strum(1.5, 0.35, 0.54, true)] : [strum(0, 0.3, 0.46), strum(0.75, 0.4, 0.56, true), strum(1.25, 0.2, 0.4)]),
    ...grid('zabumba', 'o...X...', 0.25, 0.48),
    ...grid('pandeiro', 'x..o..x.', 0.25, 0.28),
    ...grid('platinela', 'xooxxoox', 0.25, 0.3),
    ...grid('reco-curto', 'x.xx.x.x', 0.25, 0.14),
  ]),
  // O bumbo só chega no terceiro tempo, e o violão corta seco no contratempo.
  reggae: (bar, meter, compound) => {
    if (compound || meter !== 4) return GROOVES.folk(bar, meter, compound)
    return [
      ...(bar % 2 ? [bass(0, 0, 0.9, 0.95), bass(1, 4, 0.45, 0.66), bass(1.5, 7, 0.9, 0.84), bass(3, 0, 0.45, 0.7)] : [bass(0, 0, 1.3, 0.95), bass(1.5, 7, 0.45, 0.7), bass(2, 0, 1.2, 0.86), bass(3.5, 7, 0.45, 0.6)]),
      ...[0.5, 1.5, 2.5, 3.5].map((at) => strum(at, 0.16, 0.66, true)),
      ...grid('chimbau', 'xoxoxoxo', 0.5, 0.4, 0.14),
      ...grid('cajon', '....X...', 0.5, 0.56),
      ...grid('cajon-estalo', '....X...', 0.5, 0.42),
      ...grid('conga', bar % 2 ? '......oo' : '.......o', 0.5, 0.3),
    ]
  },
  // Blues lento: cada tempo se divide em três.
  lento: (bar, meter, compound) => {
    if (compound || meter !== 4) return GROOVES.blues(bar, meter, compound)
    const third = 1 / 3
    return [
      bass(0, 0, 0.95, 0.9), bass(1, 4, 0.95, 0.7), bass(2, 7, 0.95, 0.84), bass(3, bar % 2 ? 4 : 9, 0.62, 0.7), bass(3 + 2 * third, 7, 0.3, 0.5),
      strum(1, 0.5, 0.56), strum(1 + 2 * third, 0.3, 0.3, true), strum(3, 0.5, 0.58), strum(3 + 2 * third, 0.3, 0.32, true),
      ...grid('chimbau', 'xooxooxooxoo', third, 0.5),
      ...grid('cajon', 'X....oX.....', third, 0.44),
      ...grid('cajon-estalo', '...X.....X..', third, 0.44),
    ]
  },
  balada: (_, meter, compound) => [
    ...picked(meter, compound),
    ...grid('chimbau', repeat('xo', 0.5, meter), 0.5, 0.24),
    ...grid('cajon', repeat('X...', 0.5, meter), 0.5, 0.3),
    ...grid('cajon-estalo', repeat('..x.', 0.5, meter), 0.5, 0.26),
  ],
}

/** Uma batida da banda, já com a nota decidida. */
export interface BandNote {
  at: number
  who: string
  gain: number
  long: number
  midis: number[]
  up?: boolean
  /** Instrumento de uma voz do dueto. */
  of?: InstrumentId
}

/** Põe o acorde na região do violão com o menor movimento de mão possível. */
export function voicing(name: string, shift: number, last: number[]): number[] {
  const { tones } = chordNotes(name)
  const centre = last.length ? last.reduce((a, b) => a + b, 0) / last.length : 59
  const classes = tones.map((t) => (((t + shift) % 12) + 12) % 12)
  const near = classes.map((c) => {
    let m = c + 48
    while (m < centre - 6) m += 12
    while (m > centre + 6) m -= 12
    return Math.max(50, Math.min(69, m)) === m ? m : m < 50 ? m + 12 : m - 12
  })
  const set = [...new Set(near)].sort((a, b) => a - b)
  // Três notas soam magras num violão: dobra a mais grave uma oitava acima.
  if (set.length < 4) set.push(set[0]! + 12)
  return set
}

const CHORDAL = new Set(['baixo', 'violao', 'corda', 'sino'])

/** A música inteira para a banda, em ordem. */
export function arrangeBand({ beats, beatsPerBar, pulse = 1, chords, style = 'folk' }: Score, shift = 0): BandNote[] {
  const compound = Math.abs(pulse - 1.5) < 0.01
  const groove = GROOVES[style]
  const out: BandNote[] = []
  let last: number[] = []
  let known: Chord | undefined
  const chordAt = (at: number) => chords.find((c) => at >= c.start - 0.01 && at < c.start + c.beats - 0.01)
  const bars = Math.ceil(beats / beatsPerBar - 0.01)
  for (let bar = 0; bar < bars; bar++) {
    const moves = [...groove(bar, beatsPerBar, compound)]
    // Acorde que troca no meio do compasso pede um baixo ali, mesmo que a levada não tivesse.
    for (const c of chords) {
      const at = c.start - bar * beatsPerBar
      if (at > 0.01 && at < beatsPerBar - 0.01 && !moves.some((m) => m.who === 'baixo' && Math.abs(m.at - at) < 0.13)) moves.push(bass(at, 0, 1, 0.75))
    }
    const final = bar === bars - 1
    for (const m of moves.sort((a, b) => a.at - b.at)) {
      const at = bar * beatsPerBar + m.at
      if (at >= beats - 0.01) continue
      const chord = chordAt(at)
      // Sem acorde é silêncio combinado: a banda espera junto com a melodia.
      if (!chord) continue
      // No último compasso a banda para na cabeça e deixa soar.
      if (final && m.at > 0.01 && (m.who === 'violao' || !CHORDAL.has(m.who))) continue
      if (chord !== known) {
        last = voicing(chord.name, shift, last)
        known = chord
      }
      const base = { at, who: m.who, gain: m.gain, long: final ? beatsPerBar : (m.long ?? 1) }
      if (m.who === 'baixo') {
        const fresh = Math.abs(at - chord.start) < 0.13
        const third = chord.name.includes('m') ? 3 : 4
        const step = fresh ? 0 : m.step === 4 ? third : (m.step ?? 0)
        let midi = chordNotes(chord.name).bass + shift + step
        while (midi > 45) midi -= 12
        while (midi < 33) midi += 12
        out.push({ ...base, midis: [midi] })
      } else if (m.who === 'violao') out.push({ ...base, midis: last, ...(m.up ? { up: true } : {}) })
      else if (m.who === 'corda' || m.who === 'sino') {
        const midi = last[(m.step ?? 0) % last.length]!
        out.push({ ...base, midis: [m.who === 'sino' ? midi + 24 : midi] })
      } else out.push({ ...base, midis: [] })
    }
  }
  return out
}

/** Tudo o que o app toca junto: a banda, se pedida, e as vozes do dueto. */
export function backingOf(song: Score, band: boolean, shift = 0): BandNote[] {
  const voices = (song.voices ?? []).flatMap((v, i) => v.notes.map((n): BandNote => ({ at: n.start, who: 'voz', gain: i ? 0.55 : 1, long: n.beats, midis: [n.midi], of: v.of })))
  return [...(band ? arrangeBand(song, shift) : []), ...voices].sort((a, b) => a.at - b.at)
}

/** A banda inteira fica atrás de quem toca. */
const LEVEL = 0.52

/** Toca uma batida da banda na hora marcada. */
export function playBand(context: BaseAudioContext, note: BandNote, when: number, beat: number, to: AudioNode) {
  if (note.who === 'voz') return reedNote(context, note.midis[0]!, { when, seconds: Math.max(0.06, note.long * beat - 0.05), gain: 0.15 * note.gain, to, of: note.of! })
  const n = { ...note, gain: note.gain * LEVEL }
  if (n.who === 'baixo') {
    pluck(context, n.midis[0]!, { when, seconds: n.long * beat, gain: 0.2 * n.gain, to, with: 'banda' })
    // O alto-falante do celular não chega no contrabaixo: o violão dobra uma oitava acima, bem de leve.
    pluck(context, n.midis[0]! + 12, { when, seconds: n.long * beat, gain: 0.055 * n.gain, to })
  } else if (n.who === 'violao') {
    const strings = n.up ? [...n.midis].reverse() : n.midis
    strings.forEach((m, i) => pluck(context, m, { when: when + i * (n.up ? 0.008 : 0.013), seconds: n.long * beat, gain: 0.115 * n.gain, to }))
  } else if (n.who === 'corda') pluck(context, n.midis[0]!, { when, seconds: n.long * beat, gain: 0.13 * n.gain, to })
  else if (n.who === 'sino') chime(context, n.midis[0]!, { when, gain: 0.4 * n.gain, to })
  else hit(context, 'banda', n.who, { when, gain: 0.62 * n.gain, to })
}
