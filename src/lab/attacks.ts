import type { InstrumentId } from '../music/instrument.ts'
import { db, mean, middle, PUFF, spread, type Point, type Puff } from './voice.ts'

/** Quanto o som cai quando a língua corta o ar, em decibéis. */
const DIP = 4.5
/** Quanto ele volta a subir, e em quanto tempo. Um vibrato de mão sobe o mesmo tanto, só que devagar. */
const RISE = 5
const QUICK = 0.03
/** Clique do metrônomo que vaza da caixa é mais curto que isto; nota, por mais curta, não é. */
const CLICK = 0.045
/** Um diminuendo desce até esta velocidade, em decibéis por segundo, sem contar como corte. */
const FADE = 60
/** Um respingo logo depois da nota, este tanto mais fraco, é a sala devolvendo o som. */
const ECHO = { db: 9, within: 0.12 }

export interface Attack {
  /** Segundos. */
  from: number
  to: number
  /** Força, em decibéis. */
  force: number
}

/** Apaga picos mais curtos que `size` quadros e deixa os vales como estão. */
function shave(list: number[], size: number): number[] {
  const slide = (from: number[], pick: (a: number, b: number) => number, back: number) =>
    from.map((_, i) => {
      let v = from[i]!
      for (let k = i - back; k < i - back + size; k++) if (k >= 0 && k < from.length) v = pick(v, from[k]!)
      return v
    })
  const half = size >> 1
  return slide(slide(list, Math.min, half), Math.max, size - 1 - half)
}

/** Separa as notas de um som em que a altura pode nem mudar: só o volume conta onde a língua tocou. */
export function findAttacks(puffs: Puff[], points: Point[], gate: number): Attack[] {
  const e = shave(puffs.map((p) => db(p.level)), Math.round(CLICK / PUFF))
  const floor = db(gate)
  const quick = Math.round(QUICK / PUFF)
  const raw: { from: number; to: number; peak: number }[] = []
  let open: number | null = null
  let peak = 0
  for (let i = 0; i < e.length; i++) {
    const now = e[i]!
    if (open !== null) {
      peak = Math.max(now, peak - FADE * PUFF)
      if (now > peak - DIP && now > floor) continue
      raw.push({ from: open, to: i, peak })
      open = null
    }
    if (now <= floor) continue
    let low = i
    for (let k = i; k >= Math.max(0, i - quick); k--) if (e[k]! < e[low]!) low = k
    const last = raw.at(-1)
    const valley = Math.max(e[low]!, floor - RISE)
    if (now - valley >= RISE) {
      // O começo é o meio da subida: não depende da força da nota.
      let top = i
      while (top + 1 < e.length && e[top + 1]! > e[top]! && top - i < quick) top++
      const half = Math.max(valley, e[top]! - 16) / 2 + e[top]! / 2
      let from = low
      while (from < top && e[from]! < half) from++
      open = from
      peak = now
    } else if (last && now > last.peak - DIP / 2 && i - last.to > quick) {
      // Voltou devagar: era a mesma nota balançando, não outra.
      raw.pop()
      open = last.from
      peak = now
    }
  }
  if (open !== null) raw.push({ from: open, to: e.length - 1, peak })
  const found = raw.flatMap(({ from, to }) => {
    const [a, b] = [puffs[from]!.at, puffs[to]!.at]
    if (b - a < 0.04) return []
    const inside = points.filter((p) => p.at >= a - 0.01 && p.at <= b + 0.01)
    // Nota tem altura. Sopro, batida na mesa e clique não têm.
    if (inside.length && inside.filter((p) => p.midi !== null).length < inside.length * 0.4) return []
    const loud = puffs.slice(from, to + 1).map((p) => p.level).sort((x, y) => y - x)
    return [{ from: a, to: b, force: db(mean(loud.slice(0, Math.max(3, Math.min(12, loud.length >> 1))))) }]
  })
  return found.filter((n, i) => {
    const before = found[i - 1]
    return !before || n.force > before.force - ECHO.db || n.from - before.to > ECHO.within
  })
}

export interface Grid {
  /** Hora da primeira batida, em segundos, no mesmo relógio das notas. */
  zero: number
  /** Segundos por batida. */
  beat: number
  count: number
}

export type Touch = 'ligadas' | 'soltas' | 'curtas'

export interface Articulation {
  attacks: Attack[]
  wanted: number
  touch: Touch
  /** Quanto do espaço entre dois ataques é som, de 0 a 1. */
  fill: number
  /** De 0 a 1: quanto as notas se parecem em força e tamanho. */
  even: number
  /** Atraso médio em relação ao clique, em segundos. Inclui o do aparelho. */
  lag: number
  /** Distância média de cada nota ao seu lugar, já sem o atraso, em segundos. */
  stray: number
  /** Quanto o andamento mudou do começo ao fim: positivo é atrasar. Em segundos. */
  drift: number
  /** Batida de cada nota, na ordem. */
  beats: number[]
}

/** O aparelho atrasa o som na ida e na volta. Até aqui não dá para dizer que foi a pessoa. */
const DEVICE = 0.2

/** Compara as notas com o clique. Fora da janela dos cliques, nada conta. */
export function measureAttacks(all: Attack[], { zero, beat, count }: Grid): Articulation | null {
  const phase = (t: number) => (2 * Math.PI * (t - zero)) / beat
  const near = all.filter((n) => n.from > zero - beat && n.from < zero + count * beat + DEVICE)
  if (!near.length) return null
  const [x, y] = [mean(near.map((n) => Math.cos(phase(n.from)))), mean(near.map((n) => Math.sin(phase(n.from))))]
  let lag = (Math.atan2(y, x) / (2 * Math.PI)) * beat
  // Meia batida adiantada ou atrasada é a mesma conta; atraso de aparelho só existe para um lado.
  if (lag < -0.35 * beat) lag += beat
  const attacks = near.filter((n) => n.from - zero - lag > -0.5 * beat && n.from - zero - lag < (count - 0.5) * beat)
  if (!attacks.length) return null
  const beats = attacks.map((n) => Math.round((n.from - zero - lag) / beat))
  const off = attacks.map((n, i) => n.from - zero - lag - beats[i]! * beat)
  // Reta pelos desvios: a inclinação diz se correu ou atrasou.
  const [mb, mo] = [mean(beats), mean(off)]
  const across = beats.reduce((s, b) => s + (b - mb) ** 2, 0)
  const slope = across ? beats.reduce((s, b, i) => s + (b - mb) * (off[i]! - mo), 0) / across : 0
  // A última não tem vizinha: o tamanho dela é o que a pessoa quis.
  const room = (i: number) => Math.min(beat * 1.5, i + 1 < attacks.length ? attacks[i + 1]!.from - attacks[i]!.from : beat)
  const inner = attacks.length > 2 ? attacks.slice(0, -1) : attacks
  const fill = middle(inner.map((n, i) => Math.min(1, (n.to - n.from) / room(i))))
  const longs = inner.map((n) => n.to - n.from)
  const uneven = 0.5 * Math.min(1, spread(attacks.map((n) => n.force)) / 5) + 0.5 * Math.min(1, spread(longs) / mean(longs) / 0.5)
  return {
    attacks, wanted: count, fill,
    touch: fill >= 0.8 ? 'ligadas' : fill >= 0.5 ? 'soltas' : 'curtas',
    even: 1 - uneven,
    lag, beats, drift: slope * (count - 1),
    stray: mean(off.map((o) => Math.abs(o - mo))),
  }
}

/** A partir daqui, as notas soam iguais. */
export const ALIKE = 0.66
/** Até aqui, em segundos, o ouvido aceita como junto do clique. */
export const TIGHT = 0.04

export type AttackVerdict = 'iguais' | 'juntas' | 'faltou' | 'sobrou' | 'desiguais' | 'correu' | 'atrasou' | 'fora'

export function verdictOf(a: Articulation): AttackVerdict {
  if (a.attacks.length <= Math.max(1, a.wanted * 0.3)) return 'juntas'
  if (a.attacks.length < a.wanted) return 'faltou'
  if (a.attacks.length > a.wanted) return 'sobrou'
  if (Math.abs(a.drift) > 0.14) return a.drift < 0 ? 'correu' : 'atrasou'
  if (a.stray > TIGHT) return 'fora'
  return a.even >= ALIKE ? 'iguais' : 'desiguais'
}

export const SYLLABLE: Record<InstrumentId, string> = { gaita: 'tu', flauta: 'du', escaleta: 'ta' }
const NUMBER = ['nenhuma', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito']
const word = (n: number) => NUMBER[n] ?? String(n)

/** Uma frase do que aconteceu e o próximo passo. */
export function sayAttacks(a: Articulation | null, inst: InstrumentId): { what: string; how: string } {
  const s = SYLLABLE[inst]
  if (!a) return { what: 'Não ouvi nenhuma nota.', how: `Repita uma nota só, dizendo "${s}" sem voz.` }
  const n = a.attacks.length
  switch (verdictOf(a)) {
    case 'juntas': return { what: n === 1 ? 'Ouvi uma nota só.' : 'As notas grudaram.', how: `A língua precisa cortar o ar em cada batida: "${s} ${s} ${s}".` }
    case 'faltou': return { what: `Ouvi ${word(n)} de ${word(a.wanted)} notas.`, how: 'Alguma grudou ou ficou de fora. Toque de leve com a língua em todas.' }
    case 'sobrou': return { what: `Saíram ${word(n)} notas em ${word(a.wanted)} batidas.`, how: 'É uma por clique. Espere a próxima.' }
    case 'correu': return { what: 'Separadas, mas você correu.', how: 'Deixe o clique chegar primeiro.' }
    case 'atrasou': return { what: 'Separadas, mas foi ficando para trás.', how: 'Baixe o andamento e pense na próxima antes de ela chegar.' }
    case 'fora': return { what: 'Separadas, mas fora do clique.', how: 'Ouça dois compassos antes de entrar e bata o pé.' }
    case 'desiguais': return { what: 'No tempo, mas cada uma de um jeito.', how: 'Mesmo ar em todas. Só a língua se mexe.' }
    case 'iguais': return { what: a.wanted === n ? `${word(n)[0]!.toUpperCase()}${word(n).slice(1)} notas iguais, no tempo.` : 'Notas iguais, no tempo.', how: TOUCH[a.touch] }
  }
}

const TOUCH: Record<Touch, string> = {
  ligadas: 'Saíram ligadas: a língua encosta e o ar não para.',
  soltas: 'Saíram soltas: há um respiro entre uma e outra.',
  curtas: 'Saíram curtas: há mais silêncio que som.',
}

/** Os números, para quem quer. */
export function detailAttacks(a: Articulation): string {
  return `${Math.round(a.stray * 1000)} ms fora do lugar em média, som em ${Math.round(a.fill * 100)}% do tempo`
}
