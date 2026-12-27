/** Lugar da tecla contando só as brancas; as pretas ficam no meio. */
const PLACE = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6]
const place = (midi: number) => Math.floor(midi / 12) * 7 + PLACE[midi % 12]!
const isBlack = (midi: number) => PLACE[midi % 12]! % 1 !== 0
const FINGERS = [1, 2, 3, 4, 5] as const

/** Custo de cada dedo na tecla: polegar e mínimo evitam as pretas, e os dedos fracos trabalham menos. */
const press = (midi: number, f: number) => (isBlack(midi) ? (f === 1 ? 2.2 : f === 5 ? 1.2 : 0) : 0) + (f === 4 ? 0.15 : f === 5 ? 0.3 : 0)

function move(from: number, a: number, to: number, b: number): number {
  const way = place(to) - place(from)
  if (from === to) return a === b ? 0 : 1.6
  if (a === b) return 3 + Math.abs(way) * 0.5
  const up = way > 0
  // Passar o polegar por baixo na subida, ou um dedo por cima dele na descida.
  const [low, high] = up ? [a, b] : [b, a]
  const size = Math.abs(way)
  if (high === 1) return low <= 4 && size <= 1.5 ? 1.5 + (low === 4 ? 0.2 : low === 2 ? 0.3 : 0) + (isBlack(up ? to : from) ? 2 : 0) : 6 + size
  if (high < low) return 7 + size
  const natural = high - low
  return size > natural ? (size - natural) * (low === 1 ? 0.55 : 1.1) : (natural - size) * 0.6
}

/**
 * Dedilhado da mão direita para a melodia inteira: escolhe o caminho em que a mão anda menos.
 * Depois de uma pausa, mudar de posição sai mais barato.
 */
export function fingersFor(notes: { midi: number; start: number; beats: number }[]): number[] {
  if (!notes.length) return []
  let costs: number[] = FINGERS.map((f) => press(notes[0]!.midi, f) + Math.abs(f - 3) * 0.02)
  const path: number[][] = []
  for (let i = 1; i < notes.length; i++) {
    const [last, now] = [notes[i - 1]!, notes[i]!]
    const rest = now.start - last.start - last.beats > 0.4 ? 0.4 : 1
    const from: number[] = []
    costs = FINGERS.map((b) => {
      const ways = FINGERS.map((a, k) => costs[k]! + move(last.midi, a, now.midi, b) * rest)
      const best = ways.indexOf(Math.min(...ways))
      from.push(best)
      return ways[best]! + press(now.midi, b)
    })
    path.push(from)
  }
  let at = costs.indexOf(Math.min(...costs))
  const out = [at + 1]
  for (const from of path.toReversed()) out.push((at = from[at]!) + 1)
  return out.toReversed()
}
