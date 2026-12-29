/** Corta o texto nos pedaços que o modelo conhece, pelo caminho mais provável (Unigram, o mesmo cálculo do SentencePiece). */
export interface Pieces {
  score: number[]
  id: Map<string, number>
  longest: number
  /** O custo de um pedaço desconhecido: mais que qualquer conhecido. */
  unknown: number
}
const START = 0
const END = 2
const UNKNOWN = 3

export function prepare(pieces: string[], score: number[]): Pieces {
  const id = new Map<string, number>()
  // Os quatro primeiros são sinais, não texto.
  pieces.forEach((p, i) => i > UNKNOWN && id.set(p, i))
  return { score, id, longest: pieces.reduce((n, p) => Math.max(n, p.length), 0), unknown: score.reduce((a, b) => Math.min(a, b), 0) - 10 }
}

export function cut({ score, id, longest, unknown }: Pieces, text: string): number[] {
  const chars = [...`▁${text.normalize('NFKC').trim().replace(/\s+/g, '▁')}`]
  const best = new Float64Array(chars.length + 1).fill(-Infinity)
  const from = new Int32Array(chars.length + 1)
  const token = new Int32Array(chars.length + 1)
  best[0] = 0
  for (let i = 0; i < chars.length; i++) {
    let piece = ''
    for (let j = i; j < chars.length && piece.length < longest; j++) {
      piece += chars[j]!
      const known = id.get(piece)
      if (known === undefined && j > i) continue
      const s = best[i]! + (known === undefined ? unknown : score[known]!)
      if (s > best[j + 1]!) {
        best[j + 1] = s
        from[j + 1] = i
        token[j + 1] = known ?? UNKNOWN
      }
    }
  }
  const out: number[] = []
  for (let j = chars.length; j > 0; j = from[j]!) if (token[j] !== UNKNOWN || out[0] !== UNKNOWN) out.unshift(token[j]!)
  return [START, ...out, END]
}

/** Tamanho do vetor de cada frase. */
export const DIMS = 384

/** O que o modelo recebe. O prefixo faz parte do jeito como ele foi treinado. */
export const encode = (pieces: Pieces, text: string) => cut(pieces, `query: ${text.toLowerCase()}`).slice(0, 128)

/** A média dos pedaços, com comprimento 1: a semelhança de duas frases vira uma multiplicação. */
export function pool(hidden: ArrayLike<number>, count: number): Float32Array {
  const v = new Float32Array(DIMS)
  for (let t = 0; t < count; t++) for (let i = 0; i < DIMS; i++) v[i]! += hidden[t * DIMS + i]!
  const size = Math.hypot(...v)
  return v.map((x) => x / size)
}
