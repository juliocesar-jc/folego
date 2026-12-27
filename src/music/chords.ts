import { noteName, type NoteName } from './notes.ts'

const SHAPES: [steps: string, name: string, sign: string][] = [
  ['0,4,7', '', ''], ['0,3,7', ' menor', 'm'], ['0,4,7,10', ' com sétima', '7'], ['0,4,10', ' com sétima', '7'], ['0,3,6', ' diminuto', 'dim'],
]

/** Nome do acorde formado pelas notas, em qualquer ordem. */
export function chordOf(midis: number[], flats = false): NoteName | null {
  const classes = [...new Set(midis.map((m) => m % 12))]
  for (const root of classes) {
    const steps = classes.map((c) => (c - root + 12) % 12).sort((a, b) => a - b).join()
    const shape = SHAPES.find(([s]) => s === steps)
    if (!shape) continue
    const { name, letter } = noteName(root, flats)
    return { name: `${name}${shape[1] || ' maior'}`, letter: letter + shape[2] }
  }
  return null
}
