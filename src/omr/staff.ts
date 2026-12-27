import { plane, sample, type Plane } from './image.ts'

/** Distância entre linhas na pauta endireitada, em pixels. */
export const U = 20
/** Espaços guardados acima e abaixo da pauta. */
export const PAD = 6
export const HEIGHT = (4 + 2 * PAD) * U
const INK = 90

export interface Track {
  x0: number
  x1: number
  /** Altura da linha de cima e distância entre linhas, em cada coluna. */
  top: (x: number) => number
  unit: (x: number) => number
  size: number
  slope: number
}

interface Hit {
  x: number
  y: number
  u: number
}

/** Colunas em que aparecem cinco riscos finos igualmente espaçados. */
function crossings({ w, h, d }: Plane): Hit[] {
  const hits: Hit[] = []
  const step = Math.max(1, Math.round(w / 1200))
  const mid: number[] = []
  const thick: number[] = []
  for (let x = 0; x < w; x += step) {
    mid.length = thick.length = 0
    let from = -1
    for (let y = 0; y <= h; y++) {
      const on = y < h && d[y * w + x]! > INK
      if (on && from < 0) from = y
      else if (!on && from >= 0) {
        mid.push((from + y - 1) / 2)
        thick.push(y - from)
        from = -1
      }
    }
    for (let i = 0; i + 4 < mid.length; i++) {
      const u = (mid[i + 4]! - mid[i]!) / 4
      if (u < 5 || u > h / 8) continue
      let good = true
      for (let k = 0; k < 5 && good; k++) good = Math.abs(mid[i + k]! - mid[i]! - k * u) < Math.max(1.3, u * 0.14) && thick[i + k]! < Math.max(4, u * 0.42)
      if (good) hits.push({ x, y: mid[i]!, u })
    }
  }
  return hits
}

const median = (v: number[]) => v.toSorted((a, b) => a - b)[Math.floor(v.length / 2)]!

/** Junta as colunas vizinhas em pautas e acompanha a curva da folha. */
export function findStaves(ink: Plane): Track[] {
  const hits = crossings(ink)
  if (hits.length < 20) return []
  const open: Hit[][] = []
  for (const hit of hits) {
    let best: Hit[] | null = null
    let near = 0.45
    for (const t of open) {
      const last = t[t.length - 1]!
      const gap = hit.x - last.x
      if (gap > 14 * hit.u || Math.abs(hit.u / last.u - 1) > 0.15) continue
      const back = t[Math.max(0, t.length - 30)]!
      const slope = last.x - back.x > 4 * last.u ? (last.y - back.y) / (last.x - back.x) : 0
      const off = Math.abs(hit.y - last.y - slope * gap) / hit.u
      if (off < near + gap / hit.u * 0.03) {
        near = off
        best = t
      }
    }
    if (best) best.push(hit)
    else open.push([hit])
  }
  const all = open.filter((t) => t.length > 12 && t[t.length - 1]!.x - t[0]!.x > 8 * t[0]!.u)
  if (!all.length) return []
  const usual = median(all.flatMap((t) => t.map((p) => p.u)))
  const longest = Math.max(...all.map((t) => t[t.length - 1]!.x - t[0]!.x))
  const good = all
    .filter((t) => {
      const off = Math.abs(median(t.map((p) => p.u)) / usual - 1)
      // A última pauta pode ser curta, mas tem o mesmo tamanho das outras.
      return off < 0.3 && t[t.length - 1]!.x - t[0]!.x > longest * (off < 0.1 ? 0.06 : 0.2)
    })
    .sort((a, b) => b.length - a.length)
  // Uma linha suplementar ou um texto logo ao lado cria uma pauta falsa, deslocada: vale a que tem mais colunas.
  const kept: Hit[][] = []
  for (const t of good) {
    const near = kept.map((o) => ({ o, off: apart(o, t) })).sort((a, b) => a.off - b.off)[0]
    if (!near || near.off > 5.5) kept.push(t)
    // Pedaços da mesma pauta, separados por um trecho cheio de notas.
    else if (near.off < 0.4) near.o.splice(0, near.o.length, ...[...near.o, ...t].sort((a, b) => a.x - b.x))
  }
  return kept
    .map((t) => follow(t, ink))
    .sort((a, b) => a.top(a.x0) - b.top(b.x0))
}

/** Distância na vertical, em espaços da pauta, onde os dois trechos chegam mais perto. */
function apart(a: Hit[], b: Hit[]): number {
  let best = Infinity
  let off = 0
  for (const p of [b[0]!, b[Math.floor(b.length / 2)]!, b[b.length - 1]!]) for (const q of a) if (Math.abs(p.x - q.x) < best) {
    best = Math.abs(p.x - q.x)
    off = Math.abs(p.y - q.y) / q.u
  }
  return off
}

/** Curva suave por medianas de trechos curtos. */
function follow(t: Hit[], ink: Plane): Track {
  const size = median(t.map((p) => p.u))
  const span = size * 5
  const knots: Hit[] = []
  for (let from = t[0]!.x; from <= t[t.length - 1]!.x; from += span) {
    const part = t.filter((p) => p.x >= from && p.x < from + span)
    if (part.length >= 3) knots.push({ x: part.reduce((s, p) => s + p.x, 0) / part.length, y: median(part.map((p) => p.y)), u: median(part.map((p) => p.u)) })
  }
  if (!knots.length) knots.push(t[Math.floor(t.length / 2)]!)
  const first = knots[0]!
  const last = knots[knots.length - 1]!
  const slope = knots.length > 1 ? (last.y - first.y) / (last.x - first.x) : 0
  const at = (key: 'y' | 'u') => (x: number) => {
    if (knots.length === 1) return first[key]
    let i = 0
    while (i < knots.length - 2 && x > knots[i + 1]!.x) i++
    const [a, b] = [knots[i]!, knots[i + 1]!]
    const f = (x - a.x) / (b.x - a.x)
    // Fora do trecho medido segue a inclinação, sem exagerar a distância entre linhas.
    return key === 'u' ? a.u + (b.u - a.u) * Math.max(0, Math.min(1, f)) : a.y + (b.y - a.y) * f
  }
  const top = at('y')
  const unit = at('u')
  const lined = (x: number) => {
    let sum = 0
    for (let k = 0; k < 5; k++) {
      let best = 0
      for (let o = -1; o <= 1; o++) best = Math.max(best, sample(ink, x, top(x) + k * unit(x) + o * size * 0.08))
      sum += best > INK * 0.8 ? 1 : 0
    }
    return sum >= 4
  }
  const reach = (x: number, dir: 1 | -1) => {
    let end = x
    for (let miss = 0; miss < size * 0.8 && x > 1 && x < ink.w - 2; x += dir) {
      if (lined(x)) {
        end = x
        miss = 0
      } else miss++
    }
    return end
  }
  return { x0: reach(t[0]!.x, -1), x1: reach(t[t.length - 1]!.x, 1), top, unit, size, slope }
}

/** Quanto as hastes caem para o lado no começo da pauta, e quanto isso muda até o fim. */
export type Lean = [number, number]

/** Foto tirada de lado deixa as hastes tortas mesmo com a pauta reta: procura a inclinação que as deixa em pé. */
export function leanOf({ w, d }: Plane): Lean {
  const points: [number, number, number][] = []
  // Só traços finos na vertical: cabeças e barras grossas não dizem nada sobre a inclinação.
  const thin = new Uint8Array(d.length)
  const side = Math.round(U * 0.3)
  for (let y = PAD * U; y < (PAD + 4) * U; y++) for (let x = side; x < w - side; x++) {
    const i = y * w + x
    if (d[i]! - Math.max(d[i - side]!, d[i + side]!) > 28) thin[i] = 1
  }
  const parts = Math.max(1, Math.min(6, Math.floor(w / (U * 14))))
  for (let p = 0; p < parts; p++) {
    // A clave é inclinada por natureza e enganaria a medida.
    const from = Math.max(U * 7, Math.floor((p * w) / parts))
    const to = Math.floor(((p + 1) * w) / parts)
    let best = 0
    let top = -1
    let flat = 0
    for (let s = -0.24; s <= 0.241; s += 0.02) {
      let score = 0
      for (let x = from; x < to; x++) {
        let sum = 0
        for (let k = 0; k < 4; k++) for (const f of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          const y = Math.round((PAD + k + f) * U)
          const sx = Math.round(x + s * (y - (PAD + 2) * U))
          if (sx >= 0 && sx < w && thin[y * w + sx]) sum++
        }
        score += sum > 9 ? (sum - 9) ** 2 : 0
      }
      if (Math.abs(s) < 0.01) flat = score
      if (score > top) {
        top = score
        best = s
      }
    }
    if (top > 60) points.push([(p + 0.5) / parts, top > flat * 1.12 ? best : 0, Math.sqrt(top)])
  }
  if (!points.length) return [0, 0]
  const total = points.reduce((s, q) => s + q[2], 0)
  const mx = points.reduce((s, q) => s + q[0] * q[2], 0) / total
  const my = points.reduce((s, q) => s + q[1] * q[2], 0) / total
  const spread = points.reduce((s, q) => s + q[2] * (q[0] - mx) ** 2, 0)
  const rate = spread > 0.01 * total ? points.reduce((s, q) => s + q[2] * (q[0] - mx) * (q[1] - my), 0) / spread : 0
  const first = my - rate * mx
  return Math.abs(first) < 0.025 && Math.abs(first + rate) < 0.025 ? [0, 0] : [first, rate]
}

/** Recorta uma pauta reta, sempre no mesmo tamanho. `from` devolve o ponto na foto. */
export function straighten(ink: Plane, t: Track, roomUp: number, roomDown: number, lean: Lean = [0, 0]): Plane & { from: (x: number, y: number) => [number, number] } {
  const scale = t.size / U
  const start = t.x0 - t.size
  const w = Math.ceil((t.x1 - t.x0 + 2 * t.size) / scale)
  const out = plane(w, HEIGHT)
  const from = (x: number, y: number): [number, number] => {
    const down = (y / U - PAD) * U - 2 * U
    const sx = start + (x + (lean[0] + (lean[1] * x) / w) * down) * scale
    return [sx, t.top(sx) + (y / U - PAD) * t.unit(sx)]
  }
  const fine = scale > 1.3 ? [-0.25, 0.25] : [0]
  for (let y = 0; y < HEIGHT; y++) {
    const spaces = y / U - PAD
    if (-spaces > roomUp || spaces - 4 > roomDown) continue
    for (let x = 0; x < w; x++) {
      let sum = 0
      for (const oy of fine) for (const ox of fine) {
        const [sx, sy] = from(x + ox, y + oy)
        sum += sample(ink, sx, sy)
      }
      out.d[y * w + x] = sum / (fine.length * fine.length)
    }
  }
  return { ...out, from }
}
