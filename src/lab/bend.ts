import { bendsOf, midiOn, tab, type Direction, type Harp, type Spot } from '../music/harmonica.ts'
import { spotPlay } from '../music/instrument.ts'
import { mean, middle, spread, type Point } from './voice.ts'

/** Centésimos para cada lado em que o bend vale. É o mesmo rigor do exercício de bends afinados. */
export const BAND = 20
/** Tempo dentro da faixa para o bend contar como alcançado, em segundos. */
export const HELD = 0.5
/** Tropeço curto fora da faixa que não zera a contagem. */
const SLIP = 0.06

export interface BendSpot extends Spot {
  bend: number
}

export interface Goal {
  spot: BendSpot
  /** A nota sem dobrar e a nota pedida, em semitons MIDI. */
  natural: number
  target: number
  /** O fundo físico: a palheta de trás. Nenhum bend desce além dela. */
  floor: number
}

/** Todos os bends da gaita, do furo 1 ao 10. */
export const BENDS: BendSpot[] = Array.from({ length: 10 }, (_, i) => i + 1).flatMap((hole) =>
  (['draw', 'blow'] as const).flatMap((dir) => Array.from({ length: bendsOf(hole, dir) }, (_, i) => ({ hole, dir, bend: i + 1 }))))

/** A ordem em que costumam sair: primeiro o 4, os graves depois, os soprados por último. */
export const PATH = ["-4'", "-6'", "-3'", "-1'", "-2'", "-2''", "-3''", "-3'''", "8'", "9'", "10'", "10''"]

export const sameSpot = (a: Spot, b: Spot) => tab(a) === tab(b)
export const bendAt = (name: string): BendSpot | undefined => BENDS.find((b) => tab(b) === name)
const other = (dir: Direction): Direction => (dir === 'draw' ? 'blow' : 'draw')

export function goalOf(harp: Harp, spot: BendSpot): Goal {
  return {
    spot,
    natural: midiOn(harp, { hole: spot.hole, dir: spot.dir }),
    target: midiOn(harp, spot),
    floor: midiOn(harp, { hole: spot.hole, dir: other(spot.dir) }),
  }
}

/** Onde procurar a voz. Folga para cima por causa da gaita afinada um pouco alta; para baixo, até a outra palheta. */
export const rangeOf = (g: Goal): [number, number] => [g.floor - 0.8, g.natural + 0.8]

/** "4 aspirado" */
export const holeName = (s: Spot) => `${s.hole} ${s.dir === 'draw' ? 'aspirado' : 'soprado'}`
export const noteOf = (harp: Harp, s: Spot) => spotPlay(harp, s).sub
/** Meio tom, um tom, um tom e meio. */
export const dropName = (bend: number) => ['', 'meio tom', 'um tom', 'um tom e meio'][bend] ?? ''

/** Distância até o alvo em centésimos: positivo é acima, ainda falta descer. */
export const offBy = (midi: number, g: Goal) => (midi - g.target) * 100

export interface Hold {
  /** Segundos na faixa agora, sem interrupção. */
  now: number
  /** O melhor trecho. */
  best: number
  /** Desvio médio no melhor trecho, em centésimos. */
  off: number
}

/** Quanto tempo a voz ficou dentro da faixa do alvo. */
export function holdOf(points: Point[], g: Goal): Hold {
  let from: number | null = null
  let last = 0
  let inside: number[] = []
  let best = { long: 0, off: 0 }
  for (const p of points) {
    if (p.midi !== null && Math.abs(offBy(p.midi, g)) <= BAND) {
      if (from === null || p.at - last > SLIP) [from, inside] = [p.at, []]
      last = p.at
      inside.push(offBy(p.midi, g))
      if (last - from > best.long) best = { long: last - from, off: mean(inside) }
    }
  }
  const end = points.at(-1)?.at ?? 0
  return { now: from !== null && end - last <= SLIP ? last - from : 0, best: best.long, off: best.off }
}

export type BendVerdict = 'chegou' | 'soltou' | 'faltou' | 'passou' | 'parado' | 'outro'

export interface BendTry {
  verdict: BendVerdict
  /** Tempo do melhor trecho na faixa, em segundos. */
  held: number
  /** Onde a nota pousou, em centésimos a partir do alvo. Positivo é acima. */
  off: number
  /** Duração da nota inteira. */
  seconds: number
}

/** O ataque escorrega sozinho: não conta como descida. */
const ATTACK = 0.12
/** Uma parada de verdade: a nota fica neste vão por este tempo. */
const STILL = { cents: 14, points: 18 }

/** Onde a nota descansou mais fundo. Um mergulho rápido não é descanso. */
function restOf(points: { at: number; off: number }[]): number {
  let deepest: number | null = null
  for (let i = 0; i + STILL.points <= points.length; i++) {
    const part = points.slice(i, i + STILL.points)
    if (part.at(-1)!.at - part[0]!.at > 0.3) continue
    const offs = part.map((p) => p.off)
    if (spread(offs) < STILL.cents && (deepest === null || mean(offs) < deepest)) deepest = middle(offs)
  }
  // Nunca parou: vale um ponto baixo, mas não o mais baixo de todos.
  return deepest ?? points.map((p) => p.off).toSorted((a, b) => a - b)[Math.floor(points.length * 0.15)] ?? 0
}

/** Lê um fôlego inteiro. Nota curta demais para dizer algo devolve null. */
export function measureBend(points: Point[], g: Goal): BendTry | null {
  const start = points[0]?.at ?? 0
  const seconds = (points.at(-1)?.at ?? 0) - start
  const heard = points.flatMap((p) => (p.midi !== null && p.at - start > ATTACK ? [{ at: p.at, off: offBy(p.midi, g) }] : []))
  if (seconds < 0.35 || heard.length < 16) return null
  const { best: held, off } = holdOf(points, g)
  if (held >= HELD) return { verdict: 'chegou', held, off, seconds }
  const rest = restOf(heard)
  const natural = (g.natural - g.target) * 100
  const touched = heard.some((p) => Math.abs(p.off) <= BAND)
  const verdict: BendVerdict = rest > natural + 55 || rest < (g.floor - g.target) * 100 - 30 ? 'outro'
    : rest < -BAND ? 'passou'
      : rest > natural - 30 ? 'parado'
        : touched ? 'soltou' : 'faltou'
  return { verdict, held, off: rest, seconds }
}

/** Uma distância que se entende sem régua. */
export function farName(cents: number): string {
  const c = Math.abs(cents)
  return c < 32 ? 'um fio' : c < 65 ? 'um quarto de tom' : c < 125 ? 'meio tom' : c < 170 ? 'quase um tom' : 'mais de um tom'
}

/** O que a boca faz para descer mais e para descer menos. Nos soprados o ponto fica na frente. */
const MOVE: Record<Direction, { more: string; less: string; start: string }> = {
  draw: {
    more: 'Recue mais a língua, de "i" para "u", sem puxar mais forte.',
    less: 'Recue menos a língua e pare um pouco antes.',
    start: 'Lábios parados: quem se mexe é a língua, de "i" para "u".',
  },
  blow: {
    more: 'Leve a língua mais à frente e diminua o espaço na boca, sem soprar mais forte.',
    less: 'Abra um pouco de espaço atrás dos dentes.',
    start: 'Sopre leve e aproxime a língua dos dentes, como em "si".',
  },
}

/** Uma frase do que aconteceu e, se preciso, o próximo gesto. */
export function sayBend(t: BendTry, g: Goal): { what: string; how: string } {
  const move = MOVE[g.spot.dir]
  switch (t.verdict) {
    case 'chegou': return {
      what: t.held >= 2 ? 'Na nota, e firme.' : 'Chegou na nota.',
      how: t.held < 2 ? 'Agora segure até dois segundos.' : Math.abs(t.off) > 9 ? `Dá para centrar: está um fio ${t.off > 0 ? 'alta' : 'baixa'}.` : '',
    }
    case 'soltou': return { what: 'Encostou na nota e escapou.', how: 'Achou o lugar, congele a língua ali.' }
    case 'faltou': return { what: `Faltou ${farName(t.off)}.`, how: move.more }
    case 'passou': return { what: `Passou ${farName(t.off)}.`, how: move.less }
    case 'parado': return { what: 'A nota ainda não desceu.', how: move.start }
    case 'outro': return { what: 'Esse som é de outro furo.', how: `Procure o ${holeName(g.spot)}.` }
  }
}

/** Os números, para quem quer. */
export function detailBend(t: BendTry): string {
  if (t.verdict === 'outro') return ''
  const cents = Math.round(Math.abs(t.off))
  const place = cents <= 2 ? 'no centro' : `${cents} centésimos ${t.off > 0 ? 'acima' : 'abaixo'}`
  return `${place[0]!.toUpperCase()}${place.slice(1)}`
}
