import { SIGNATURE } from '../music/harmonize.ts'

/** Grau (1 a 7) e distância da tônica em semitons. O grau decide a letra: Sol maior tem Fá♯, nunca Sol♭. */
export type Step = readonly [degree: number, semitones: number]

export interface Scale {
  id: string
  name: string
  /** Semitons até o tom maior que divide a armadura com ela. */
  parent: number
  steps: readonly Step[]
  /** Para que serve, em uma frase. */
  about: string
}

export const SCALES: readonly Scale[] = [
  { id: 'maior', name: 'maior', parent: 0, steps: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 11]], about: 'A escala da maioria das canções.' },
  { id: 'menor', name: 'menor natural', parent: 3, steps: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]], about: 'A maior começando do sexto grau.' },
  { id: 'harmonica', name: 'menor harmônica', parent: 3, steps: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 8], [7, 11]], about: 'A menor que sobe o sétimo grau para puxar de volta à tônica.' },
  { id: 'melodica', name: 'menor melódica', parent: 3, steps: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 11]], about: 'Menor embaixo, maior em cima. Suave para subir cantando.' },
  { id: 'pentatonica', name: 'pentatônica maior', parent: 0, steps: [[1, 0], [2, 2], [3, 4], [5, 7], [6, 9]], about: 'Cinco notas que nunca brigam entre si. Boa para inventar.' },
  { id: 'pentatonica-menor', name: 'pentatônica menor', parent: 3, steps: [[1, 0], [3, 3], [4, 5], [5, 7], [7, 10]], about: 'A base do blues, do rock e de muito improviso.' },
  { id: 'blues', name: 'de blues', parent: 3, steps: [[1, 0], [3, 3], [4, 5], [5, 6], [5, 7], [7, 10]], about: 'A pentatônica menor com uma nota torta no meio.' },
  { id: 'mixolidio', name: 'mixolídia', parent: 5, steps: [[1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 9], [7, 10]], about: 'A maior com o sétimo grau baixo: baião, folk e gaita em segunda posição.' },
  { id: 'dorico', name: 'dórica', parent: 10, steps: [[1, 0], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 10]], about: 'Uma menor mais clara, comum no folk e na música nordestina.' },
  { id: 'frigio', name: 'frígia', parent: 8, steps: [[1, 0], [2, 1], [3, 3], [4, 5], [5, 7], [6, 8], [7, 10]], about: 'Começa com meio tom: cor de flamenco.' },
  { id: 'lidio', name: 'lídia', parent: 7, steps: [[1, 0], [2, 2], [3, 4], [4, 6], [5, 7], [6, 9], [7, 11]], about: 'A maior com o quarto grau alto: flutua e não pousa.' },
]
export const scaleById = (id: string) => SCALES.find((s) => s.id === id) ?? SCALES[0]!

export type Quality = 'maior' | 'menor' | 'setima'
export const CHORDS: Record<Quality, { name: string; sign: string; parent: number; steps: readonly Step[] }> = {
  maior: { name: 'maior', sign: '', parent: 0, steps: [[1, 0], [3, 4], [5, 7]] },
  menor: { name: 'menor', sign: 'm', parent: 3, steps: [[1, 0], [3, 3], [5, 7]] },
  setima: { name: 'com sétima', sign: '7', parent: 5, steps: [[1, 0], [3, 4], [5, 7], [7, 10]] },
}
export const QUALITIES = Object.keys(CHORDS) as Quality[]

const LETTERS = [['Dó', 'C', 0], ['Ré', 'D', 2], ['Mi', 'E', 4], ['Fá', 'F', 5], ['Sol', 'G', 7], ['Lá', 'A', 9], ['Si', 'B', 11]] as const
const SIGNS: Record<number, string> = { [-1]: '♭', 0: '', 1: '♯' }

export interface Spelled {
  midi: number
  /** 0 é Dó, 6 é Si. */
  letter: number
  /** -1 bemol, 1 sustenido. */
  sign: number
  name: string
  /** Letra da cifra. */
  cipher: string
  /** Degraus da pauta a partir do Dó da oitava zero: é o que diz a linha ou o espaço. */
  place: number
}

const pcOf = (n: number) => ((n % 12) + 12) % 12
const naturalAt = (pc: number) => LETTERS.findIndex((l) => l[2] === pc)

function written(midi: number, letter: number, sign: number): Spelled {
  const [name, cipher, step] = LETTERS[letter]!
  const octave = Math.round((midi - sign - step) / 12)
  return { midi, letter, sign, name: name + SIGNS[sign]!, cipher: cipher + SIGNS[sign]!, place: octave * 7 + letter }
}

/** Uma nota solta, com sustenido ou bemol. */
export function spell(midi: number, flats: boolean): Spelled {
  const pc = pcOf(midi)
  const plain = naturalAt(pc)
  return plain >= 0 ? written(midi, plain, 0) : flats ? written(midi, naturalAt(pcOf(pc + 1)), -1) : written(midi, naturalAt(pc - 1), 1)
}

/** A outra forma de escrever a mesma tecla: Fá♯ também é Sol♭. */
export const twin = (s: Spelled): Spelled | null => (s.sign === 0 ? null : spell(s.midi, s.sign > 0))

/** Bemóis ou sustenidos, o que der menos acidentes. No empate, Mi♭ menor e Fá♯ maior são os nomes de uso. */
const usesFlats = (root: number, parent: number) => {
  const home = pcOf(root + parent)
  return home === 6 ? pcOf(root) === 3 : SIGNATURE[home]! < 0
}

/** As notas de uma escala ou de um acorde a partir de `root`, cada grau com a sua letra. */
export function spellSteps(root: number, { steps, parent }: { steps: readonly Step[]; parent: number }): Spelled[] {
  const flats = usesFlats(root, parent)
  const tonic = spell(root, flats)
  return steps.map(([degree, up]) => {
    const letter = (tonic.letter + degree - 1) % 7
    const sign = ((up + pcOf(root) - LETTERS[letter]![2] + 18) % 12) - 6
    const pc = pcOf(root + up)
    // Dobrado sustenido, ou um Dó♭ no meio do blues, só atrapalha quem está lendo a prancha.
    if (Math.abs(sign) > 1 || (steps.length === 6 && naturalAt(pc) >= 0)) return spell(root + up, flats)
    return written(root + up, letter, sign)
  })
}

/** Nome da tônica como ela se escreve nesta escala: Mi♭ maior, mas Dó♯ menor. */
export const tonicOf = (pc: number, parent: number) => spell(pc, usesFlats(pc, parent))

/** A posição da gaita conta quintas: Sol na gaita em Dó é a segunda. */
export const positionOf = (harp: number, tonic: number) => (pcOf(tonic - harp) * 7) % 12 + 1

/** Onde a nota escrita cai na pauta, em degraus acima da linha de baixo (Mi). A flauta soprano se lê uma oitava abaixo do som. */
export const lineOf = (s: Spelled, flute: boolean) => s.place - (5 * 7 + 2) - (flute ? 7 : 0)
