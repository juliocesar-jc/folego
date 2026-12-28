import { HOP } from '../audio/contour.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { db, mean, spread, type Point } from './voice.ts'

/** Ondas por segundo que ainda são vibrato. */
export const SLOW = 1.5
export const FAST = 9
/** Menos que isto, o ouvido não percebe a onda. Centésimos e decibéis, para cada lado. */
const LEAST = { pitch: 6, volume: 0.8 }
/** Quanto a onda precisa explicar do que a nota se mexeu. Baixo de propósito: onda desigual também é onda. */
const SHARE = 0.22
/** O ataque e o fim da nota se mexem por conta própria. */
const EDGE = { start: 0.25, end: 0.08 }
/** A altura é medida em janelas: ondas rápidas chegam um pouco achatadas, e isto as devolve. */
const SPAN = 0.036

export type By = 'altura' | 'volume' | 'dois'

export interface Waves {
  /** Ondas por segundo. */
  rate: number
  /** Quanto a altura sobe e desce, em centésimos para cada lado. */
  cents: number
  /** Quanto o volume cai entre o topo e o fundo da onda, de 0 a 1. */
  dip: number
  /** De 0 a 1: quanto uma onda se parece com a outra. */
  even: number
  /** O que o ouvido percebe balançar. */
  by: By
  /** Tempo medido. */
  seconds: number
}

/** O maior trecho sem buraco, com as falhas curtas preenchidas. */
function solid(points: Point[]): { midi: number[]; volume: number[] } {
  let best: Point[] = []
  let run: Point[] = []
  let gap = 0
  for (const p of points) {
    if (p.midi === null) {
      gap++
      // Até cinco quadros perdidos, a reta entre os dois lados serve.
      if (gap > 5) run = []
      else if (run.length) run.push(p)
      continue
    }
    gap = 0
    run.push(p)
    if (run.length > best.length) best = [...run]
  }
  const midi: number[] = []
  let last = 0
  best.forEach((p, i) => {
    if (p.midi === null) return
    for (let k = last + 1; k < i; k++) midi[k] = midi[last]! + ((p.midi - midi[last]!) * (k - last)) / (i - last)
    midi[i] = p.midi
    last = i
  })
  return { midi, volume: best.map((p) => db(p.level)) }
}

/** Tira a subida ou descida lenta da nota inteira: sobra só o balanço. */
function flatten(list: number[]): number[] {
  const n = list.length
  const xs = list.map((_, i) => (2 * i) / (n - 1) - 1)
  // Polinômios de Legendre são quase independentes: um ajuste por vez basta.
  const shapes = [() => 1, (x: number) => x, (x: number) => (3 * x * x - 1) / 2, (x: number) => (5 * x ** 3 - 3 * x) / 2]
  let rest = list
  for (const shape of shapes) {
    const s = xs.map(shape)
    const k = rest.reduce((a, v, i) => a + v * s[i]!, 0) / s.reduce((a, v) => a + v * v, 0)
    rest = rest.map((v, i) => v - k * s[i]!)
  }
  return rest
}

/** Força de uma frequência no sinal, com janela suave. */
function strength(list: number[], hz: number): number {
  let [re, im, sum] = [0, 0, 0]
  for (let i = 0; i < list.length; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / list.length)
    const a = 2 * Math.PI * hz * i * HOP
    re += w * list[i]! * Math.cos(a)
    im += w * list[i]! * Math.sin(a)
    sum += w
  }
  return (2 * Math.hypot(re, im)) / sum
}

function dominant(list: number[]): number | null {
  let best = 0
  let top = 0
  const all: number[] = []
  for (let hz = SLOW - 0.2; hz <= FAST + 0.2; hz += 0.05) {
    const s = strength(list, hz)
    all.push(s)
    if (s > top) [top, best] = [s, all.length - 1]
  }
  // Sem topo de verdade, é só a nota derivando ou o ruído da medida.
  if (best < 3 || best > all.length - 4) return null
  return SLOW - 0.2 + best * 0.05
}

/** Segue a onda ciclo a ciclo: a janela de dois ciclos anula a altura média e só deixa o balanço. */
function cycles(list: number[], hz: number): { size: number[]; rate: number[] } | null {
  const half = Math.round(1 / hz / HOP)
  const step = Math.max(1, Math.round(half / 2))
  const size: number[] = []
  const phase: number[] = []
  for (let c = half; c + half < list.length; c += step) {
    let [re, im, sum] = [0, 0, 0]
    for (let i = c - half; i <= c + half; i++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * (i - c)) / half)
      const a = 2 * Math.PI * hz * i * HOP
      re += w * list[i]! * Math.cos(a)
      im -= w * list[i]! * Math.sin(a)
      sum += w
    }
    size.push((2 * Math.hypot(re, im)) / sum)
    phase.push(Math.atan2(im, re))
  }
  if (size.length < 3) return null
  const rate = phase.slice(2).map((p, i) => {
    const turn = p - phase[i]!
    return hz + Math.atan2(Math.sin(turn), Math.cos(turn)) / (2 * Math.PI * 2 * step * HOP)
  })
  return { size, rate }
}

interface Wave {
  rate: number
  size: number
  even: number
}

/** O trecho em que a onda existe: ninguém entra na nota já ondulando, e no fim ela morre. */
function alive(size: number[]): [number, number] {
  const least = 0.4 * (size.toSorted((a, b) => b - a)[Math.floor(size.length * 0.2)] ?? 0)
  let best: [number, number] = [0, 0]
  let from = 0
  for (let i = 0; i <= size.length; i++) {
    if (i < size.length && size[i]! >= least) continue
    if (i - from > best[1] - best[0]) best = [from, i]
    from = i + 1
  }
  return best
}

/** `least` é o que o ouvido percebe, na mesma unidade da lista. */
function waveOf(list: number[], least: number): Wave | null {
  const flat = flatten(list)
  const guess = dominant(flat)
  if (!guess) return null
  const all = cycles(flat, guess)
  if (!all) return null
  const [from, to] = alive(all.size)
  const size = all.size.slice(from, to)
  const rates = all.rate.slice(from, Math.max(from + 1, to - 2))
  // Duas ondas é acaso; três já é um gesto.
  if (((to - from) * 0.5) < 2.4 && list.length * HOP > 1.5) return null
  const rate = mean(rates)
  const deep = mean(size)
  const power = mean(flat.map((v) => v * v))
  if (rate < SLOW || rate > FAST || deep < least || mean(all.size.map((s) => (s * s) / 2)) < SHARE * power) return null
  const even = Math.max(0, 1 - 0.5 * Math.min(1, spread(rates) / rate / 0.3) - 0.5 * Math.min(1, spread(size) / deep / 0.8))
  return { rate, size: deep, even }
}

/**
 * Mede as ondas de uma nota. Nota lisa ou curta demais devolve null.
 * Na flauta doce, quem sopra mais forte também sobe a altura. Se só o volume balança, é a sala, não o sopro.
 */
export function measureWaves(points: Point[], inst: InstrumentId): Waves | null {
  const first = points[0]?.at ?? 0
  const end = points.at(-1)?.at ?? 0
  const { midi, volume } = solid(points.filter((p) => p.at - first >= EDGE.start && end - p.at >= EDGE.end))
  // Menos de duas ondas lentas não é um padrão.
  if (midi.length * HOP < 0.75) return null
  const pitch = waveOf(midi.map((m) => m * 100), LEAST.pitch)
  const loud = waveOf(volume, LEAST.volume)
  const cents = pitch ? pitch.size / Math.max(0.5, Math.sin(Math.PI * pitch.rate * SPAN) / (Math.PI * pitch.rate * SPAN)) : 0
  const swing = loud?.size ?? 0
  // As duas medidas na mesma régua: quantas vezes acima do que se percebe.
  const [byPitch, byVolume] = [cents / LEAST.pitch, swing / LEAST.volume]
  if (inst === 'flauta' ? !pitch : !pitch && !loud) return null
  const lead = byPitch >= byVolume ? pitch! : loud!
  return {
    rate: lead.rate,
    cents,
    dip: 1 - 10 ** ((-2 * swing) / 20),
    even: lead.even,
    by: byPitch > byVolume * 2 ? 'altura' : byVolume > byPitch * 2 ? 'volume' : 'dois',
    seconds: midi.length * HOP,
  }
}

/** A partir daqui, as ondas soam iguais. Gaitistas gravados em estúdio ficam entre 0,65 e 0,8. */
export const EVEN = 0.62

/** O que balança, dito pelo que a pessoa está fazendo. */
export function sourceOf(by: By, inst: InstrumentId): string {
  if (by === 'volume') return inst === 'gaita' ? 'O que muda é o volume: vem da mão.' : 'O que muda é o volume, quase nada a altura.'
  if (by === 'altura') return inst === 'gaita' ? 'O que muda é a altura: vem da garganta.' : 'O que muda é a altura, pelo sopro.'
  return inst === 'gaita' ? 'Altura e volume balançam juntos: vem do ar.' : 'Altura e volume balançam juntos, pelo sopro.'
}

const HOW: Record<InstrumentId, string> = {
  gaita: 'Abra e feche a mão de trás, devagar, com os pulsos encostados.',
  flauta: 'Empurre o ar em ondas pequenas, com a barriga.',
  escaleta: 'Empurre o ar em ondas pequenas, com a barriga.',
}

/** Uma frase do que aconteceu e o próximo passo. `seconds` é o tamanho da nota, para quem não fez onda. */
export function sayWaves(w: Waves | null, inst: InstrumentId, seconds: number): { what: string; how: string } {
  if (!w) return seconds < 1.2
    ? { what: 'Curta demais para medir.', how: 'Segure a nota por três segundos ou mais.' }
    : { what: 'Ainda sem ondas que se repitam.', how: HOW[inst] }
  const what = w.even >= EVEN ? (w.rate < 3 ? 'Ondas iguais e lentas.' : w.rate <= 7 ? 'Ondas iguais, no ponto.' : 'Ondas iguais e rápidas.') : 'As ondas saíram, mas desiguais.'
  return { what, how: w.even >= EVEN ? sourceOf(w.by, inst) : 'Siga a guia mais devagar até ficarem do mesmo tamanho.' }
}

const oneDigit = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Os números, para quem quer. */
export function detailWaves(w: Waves): string {
  return [`${oneDigit(w.rate)} ondas por segundo`, w.cents ? `${Math.round(w.cents)} centésimos para cada lado` : '', w.dip ? `volume cai ${Math.round(w.dip * 100)}%` : ''].filter(Boolean).join(', ')
}
