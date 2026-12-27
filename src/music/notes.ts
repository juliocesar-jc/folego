const SHARP = [
  ['Dó', 'C'], ['Dó♯', 'C♯'], ['Ré', 'D'], ['Ré♯', 'D♯'], ['Mi', 'E'], ['Fá', 'F'],
  ['Fá♯', 'F♯'], ['Sol', 'G'], ['Sol♯', 'G♯'], ['Lá', 'A'], ['Lá♯', 'A♯'], ['Si', 'B'],
] as const
const FLAT = [
  ['Dó', 'C'], ['Ré♭', 'D♭'], ['Ré', 'D'], ['Mi♭', 'E♭'], ['Mi', 'E'], ['Fá', 'F'],
  ['Sol♭', 'G♭'], ['Sol', 'G'], ['Lá♭', 'A♭'], ['Lá', 'A'], ['Si♭', 'B♭'], ['Si', 'B'],
] as const

export interface NoteName {
  name: string
  letter: string
}

export function noteName(midi: number, flats = false): NoteName {
  const [name, letter] = (flats ? FLAT : SHARP)[((midi % 12) + 12) % 12]!
  return { name, letter }
}

export const midiToFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const freqToMidi = (freq: number) => 69 + 12 * Math.log2(freq / 440)
