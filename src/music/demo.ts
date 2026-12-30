import { drawAbc } from './abc.ts'
import type { Instrument, Play } from './instrument.ts'
import { playsOf } from './plays.ts'

export interface DemoNote {
  play: Play
  /** Começo e duração, em segundos. */
  from: number
  seconds: number
}

/** Uma batida da demonstração, em ms. É também a duração de quem não traz "*". */
const BEAT = 600

/** As notas do exemplo com ritmo. "z*300" é silêncio: só existe aqui, nunca em exercício. */
export function demoOf(inst: Instrument, text: string): DemoNote[] {
  let at = 0
  return text.trim().split(/\s+/).flatMap((token) => {
    const ms = Number(token.split('*').at(-1)) || BEAT
    const seconds = token.includes('*') ? ms / 1000 : BEAT / 1000
    const from = at
    at += seconds
    if (token.startsWith('z')) return []
    const [play] = playsOf(inst, token)
    return play ? [{ play, from, seconds }] : []
  })
}

const TONIC: Record<string, number> = { C: 0, G: 7, D: 2, F: 5, Bb: 10 }

/** A demonstração na pauta. `staff` é o compasso e o tom, como "3/4 G". */
export function demoAbc(inst: Instrument, notes: DemoNote[], staff: string): string | null {
  const [meter = '4/4', key = 'C'] = staff.split(' ')
  const [count, unit] = meter.split('/').map(Number) as [number, number]
  const beats = (s: number) => (s * 1000) / BEAT
  const last = notes.at(-1)
  if (!last) return null
  const line = notes.map(({ play, from, seconds }) => ({ ...play, start: beats(from), beats: beats(seconds) }))
  // O silêncio do fim também se escreve: o compasso fecha com a pausa.
  const bar = (count * 4) / unit
  const total = Math.ceil(beats(last.from + last.seconds) / bar - 0.01) * bar
  return drawAbc({ notes: line, beats: total, beatsPerBar: bar }, inst.id, TONIC[key] ?? 0, unit === 8)
}

/** Uma nota só, para perguntar o nome. Sem compasso nem barra: nada disputa o olhar com ela. */
export function noteAbc(inst: Instrument, play: Play): string {
  // O sinal segue o nome da nota, para a pauta e os botões dizerem a mesma coisa.
  const [letter = 'C', sign = ''] = play.sub
  const natural = play.midi - (sign === '♯' ? 1 : sign === '♭' ? -1 : 0)
  // A flauta soprano soa uma oitava acima do que se escreve.
  const octave = Math.floor(natural / 12) - 1 - (inst.id === 'flauta' ? 1 : 0)
  const name = octave > 4 ? letter.toLowerCase() + "'".repeat(octave - 5) : letter + ','.repeat(4 - octave)
  return `X:1\nL:1/4\nK:C\n${sign === '♯' ? '^' : sign === '♭' ? '_' : ''}${name}4`
}
