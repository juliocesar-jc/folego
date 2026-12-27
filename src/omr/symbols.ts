import { blobs, open, type Blob, type Plane } from './image.ts'
import { HEIGHT, PAD, U } from './staff.ts'

/** Posição na pauta: 0 é a linha de cima (Fá), 8 a de baixo (Mi), de meio em meio espaço. */
export const stepY = (step: number) => (PAD + step / 2) * U
const LINE = 105

export type Sign = 'sharp' | 'flat' | 'natural'

export interface NoteMark {
  kind: 'note'
  x: number
  step: number
  beats: number
  sign?: Sign
  /** Ligada pela barra à seguinte. */
  joined: boolean
  /** Arco até a próxima nota igual. */
  tied: boolean
}
export interface RestMark {
  kind: 'rest'
  x: number
  beats: number
  /** Outra leitura possível do mesmo desenho. */
  other?: number
}
export interface BarMark {
  kind: 'bar'
  x: number
}
export type Mark = NoteMark | RestMark | BarMark

interface Pole {
  /** Altura antes de estender as pontas. */
  raw: number
  x0: number
  x1: number
  y0: number
  y1: number
}

interface Head {
  x: number
  y: number
  step: number
  hollow: boolean
  x0: number
  x1: number
}

export interface StaffReading {
  marks: Mark[]
  key: { count: number; found: boolean }
}

const SHARPS = [0, 3, -1, 2, 5, 1, 4]
const FLATS = [4, 1, 5, 2, 6, 3, 7]

/** `first`: só a primeira pauta traz a fórmula de compasso. */
export function readStaff({ w, d }: Plane, first = true): StaffReading {
  const h = HEIGHT
  const on = new Uint8Array(w * h)
  for (let i = 0; i < on.length; i++) on[i] = d[i]! > LINE ? 1 : 0
  const bare = withoutLines(on, w)
  const at = (map: Uint8Array, x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? map[Math.round(y) * w + Math.round(x)]! : 0)
  const { list, label } = blobs(bare, w, h)

  const poles = findPoles(bare, d, w)
  const accents = list.flatMap((b) => {
    const sign = signOf(b, bare, w, label)
    return sign ? [{ ...sign, b }] : []
  })
  const inAccent = (p: Pole) => accents.some(({ b }) => p.x0 >= b.x0 - 1 && p.x1 <= b.x1 + 1 && p.y0 >= b.y0 - 2 && p.y1 <= b.y1 + 2)
  const stems = poles.filter((p) => !inAccent(p))

  const header = readHeader(list, accents, poles, w, first)
  const heads = findHeads(on, bare, d, w, header.end, at)

  // O traço grosso do fim da música deixa um vão ao lado que parece uma cabeça vazia.
  const last = list.filter((b) => b.y1 - b.y0 > U * 3.4 && b.x1 - b.x0 > U * 0.25 && b.area > (b.y1 - b.y0) * (b.x1 - b.x0) * 0.75)
  // Cada cabeça procura a sua haste: à direita e para cima, ou à esquerda e para baixo.
  const notes: (NoteMark & { head: Head; right: number })[] = []
  const owned: Pole[] = []
  const used = { has: (p: Pole) => owned.some((o) => o === p || (Math.abs(o.x0 + o.x1 - p.x0 - p.x1) < U * 0.6 && o.y0 < p.y1 && p.y0 < o.y1)) }
  const taken: Head[] = []
  // As cheias primeiro: o vão de um colchete não vira nota se a haste já tem dona.
  for (const head of heads.toSorted((a, b) => Number(a.hollow) - Number(b.hollow))) {
    const up = stems.find((p) => Math.abs((p.x0 + p.x1) / 2 - head.x1) < U * 0.42 && p.y0 < head.y - U * 1.4 && p.y1 > head.y - U * 0.75 && p.y1 < head.y + U * 1.1)
    const down = stems.find((p) => Math.abs((p.x0 + p.x1) / 2 - head.x0) < U * 0.42 && p.y1 > head.y + U * 1.4 && p.y0 < head.y + U * 0.75 && p.y0 > head.y - U * 1.1)
    const stem = up && down ? (head.y - up.y0 > down.y1 - head.y ? up : down) : (up ?? down)
    if (!stem && !head.hollow) continue
    // Uma semibreve é larga e não encosta em haste nenhuma. Os vãos dos colchetes encostam.
    if (!stem && (head.x1 - head.x0 < U * 1.2 || poles.some((p) => p.x1 > head.x0 - U * 0.3 && p.x0 < head.x1 + U * 0.3 && p.y0 < head.y + U * 0.5 && p.y1 > head.y - U * 0.5))) continue
    if (head.hollow && last.some((b) => b.x0 < head.x1 + U * 0.5 && b.x1 > head.x0 - U * 0.5)) continue
    taken.push(head)
    if (stem) {
      // Acorde: fica a nota de cima, que costuma ser a melodia.
      if (used.has(stem)) {
        const twin = notes.find((n) => Math.abs(n.head.x - head.x) < U * 1.4 && n.head.hollow === head.hollow)
        if (twin && head.step < twin.step) Object.assign(twin, { step: head.step, head })
        if (twin || head.hollow) continue
      }
      owned.push(stem)
    }
    const tails = stem && !head.hollow ? countTails(bare, label, w, stem, head, stem === up) : { count: 0, left: 0, right: 0 }
    const whole = head.hollow && !stem
    let beats = whole ? 4 : head.hollow ? 2 : 1 / 2 ** tails.count
    if (hasDot(list, head)) beats *= 1.5
    notes.push({ kind: 'note', x: head.x, step: head.step, beats, joined: tails.right > 0 && tails.count > 0, tied: false, head, right: tails.right })
  }

  for (const n of notes) {
    // O acidente fica logo à esquerda, na altura da nota.
    const near = accents.filter((a) => a.b.x0 > header.end - U && a.b.x1 < n.head.x0 + U * 0.35 && n.head.x0 - a.b.x1 < U * 1.1 && Math.abs(a.y - n.head.y) < U * 0.45)
    if (near.length) n.sign = near.toSorted((a, b) => b.b.x1 - a.b.x1)[0]!.sign
  }

  const bars = stems.filter((p) => !used.has(p) && p.raw > U * 3.3 && Math.abs(p.y0 - stepY(0)) < U * 0.45 && Math.abs(p.y1 - stepY(8)) < U * 0.45 && p.x0 > header.end - U * 0.5
    && !taken.some((k) => p.x0 > k.x0 - U * 0.45 && p.x1 < k.x1 + U * 0.45 && k.y > p.y0 - U && k.y < p.y1 + U))
  const marks: Mark[] = [
    ...notes.sort((a, b) => a.x - b.x).map(({ head: _, right: __, ...n }, i, all): NoteMark => ({ ...n, joined: n.joined && i + 1 < all.length })),
    ...bars.map((p): BarMark => ({ kind: 'bar', x: (p.x0 + p.x1) / 2 })),
    ...findRests(list, bare, w, label, header.end, taken, stems, accents.map((a) => a.b)),
  ]
  marks.sort((a, b) => a.x - b.x)
  tie(marks, bare, w)
  return { marks, key: header.key }
}

/** Apaga as linhas da pauta só onde nada passa por elas. */
function withoutLines(on: Uint8Array, w: number): Uint8Array {
  const out = on.slice()
  const runs: [number, number, number][] = []
  for (let k = 0; k < 5; k++) for (let x = 0; x < w; x++) {
    const y = stepY(k * 2)
    let c = -1
    for (const o of [0, -1, 1, -2, 2, -3, 3]) if (on[(y + o) * w + x]) {
      c = y + o
      break
    }
    if (c < 0) continue
    let a = c
    let b = c
    while (on[(a - 1) * w + x]) a--
    while (on[(b + 1) * w + x]) b++
    runs.push([x, a, b])
  }
  const usual = runs.map(([, a, b]) => b - a + 1).sort((p, q) => p - q)[Math.floor(runs.length * 0.4)] ?? 3
  for (const [x, a, b] of runs) if (b - a + 1 <= Math.max(usual + 2, usual * 1.5)) for (let y = a; y <= b; y++) out[y * w + x] = 0
  return out
}

/** Traços verticais finos e compridos: hastes e barras de compasso. */
function findPoles(bare: Uint8Array, d: Uint8Array, w: number): Pole[] {
  const tall = new Uint8Array(bare.length)
  // Haste clara demais para o corte: na média de um espaço inteiro ela ainda é mais escura que os dois lados.
  const near = Math.round(U * 0.28)
  const half = Math.round(U * 0.45)
  for (let x = near; x < w - near; x++) {
    let sum = 0
    const ridge = (y: number) => (y < 0 || y >= HEIGHT ? 0 : Math.min(90, Math.max(-60, d[y * w + x]! - Math.max(d[y * w + x - near]!, d[y * w + x + near]!))))
    for (let y = -half; y < HEIGHT; y++) {
      sum += ridge(y + half) - ridge(y - half - 1)
      if (y >= 0 && sum / (2 * half + 1) > 24) tall[y * w + x] = 1
    }
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < HEIGHT; y++) {
    if (!bare[y * w + x]) continue
    let end = y
    // Uma falha de até dois pontos não quebra a haste.
    while (end + 1 < HEIGHT && (bare[(end + 1) * w + x] || bare[(end + 2) * w + x] || bare[(end + 3) * w + x])) end++
    if (end - y > U * 1.25) for (let k = y; k <= end; k++) tall[k * w + x] = 1
    y = end
  }
  return blobs(tall, w, HEIGHT).list
    .filter((b) => b.y1 - b.y0 > U * 1.9 && b.area / (b.y1 - b.y0 + 1) < U * 0.5)
    .map(({ x0, x1, y0, y1, cx }): Pole => {
      // Vai até onde a tinta termina: a ponta costuma entrar na barra ou na cabeça.
      const raw = y1 - y0
      const ink = (y: number) => [-1, 0, 1].some((o) => bare[y * w + Math.round(cx) + o])
      // Só a espessura de uma barra: logo abaixo pode haver letra de música.
      for (let k = 0; k < U * 0.55 && y0 > 1 && ink(y0 - 1); k++) y0--
      for (let k = 0; k < U * 0.55 && y1 < HEIGHT - 2 && ink(y1 + 1); k++) y1++
      return { x0, x1, y0, y1, raw }
    })
}

/** Sustenido, bemol ou bequadro, pela forma da mancha. */
function signOf(b: Blob, bare: Uint8Array, w: number, label: Int32Array): { sign: Sign; y: number } | null {
  const bw = (b.x1 - b.x0 + 1) / U
  const bh = (b.y1 - b.y0 + 1) / U
  if (bw < 0.45 || bw > 1.35 || bh < 1.9 || bh > 3.4) return null
  const cols: { len: number; y0: number; y1: number }[] = []
  for (let x = b.x0; x <= b.x1; x++) {
    let len = 0
    let y0 = b.y1
    let y1 = b.y0
    for (let y = b.y0; y <= b.y1; y++) if (label[y * w + x] === b.id && bare[y * w + x]) {
      len++
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
    cols.push({ len: len / U, y0, y1 })
  }
  const n = cols.length
  const best = (from: number, to: number) => cols.slice(Math.floor(from * n), Math.ceil(to * n)).reduce((a, c) => (c.len > a.len ? c : a))
  const left = best(0, 0.5)
  const right = best(0.5, 1)
  const height = b.y1 - b.y0 + 1
  const middle = (b.y0 + b.y1) / 2
  // Bemol: haste só à esquerda e barriga na metade de baixo.
  let upper = 0
  let lower = 0
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0 + Math.floor(n * 0.45); x <= b.x1; x++) if (label[y * w + x] === b.id) {
    if (y < b.y0 + height * 0.42) upper++
    else lower++
  }
  if (left.len > bh * 0.75 && upper < lower * 0.12 && lower > U * U * 0.08 && bh < 3) return { sign: 'flat', y: b.y1 - U * 0.52 }
  if (left.len > bh * 0.55 && right.len > bh * 0.55) {
    // Bequadro: a haste esquerda sobe e a direita desce. No sustenido as duas passam dos dois lados.
    const drop = (right.y0 - left.y0) / U
    const tail = (right.y1 - left.y1) / U
    if (drop > 0.42 && tail > 0.42) return { sign: 'natural', y: middle }
    if (bw > 0.7 && left.len > bh * 0.64 && right.len > bh * 0.64) return { sign: 'sharp', y: middle }
  }
  return null
}

interface Accent {
  sign: Sign
  y: number
  b: Blob
}

/** Clave, armadura e fórmula de compasso: onde a música começa de fato. */
function readHeader(list: Blob[], accents: Accent[], poles: Pole[], w: number, first: boolean): { end: number; key: StaffReading['key'] } {
  const clef = list.find((b) => b.x0 < U * 5 && b.y1 - b.y0 > U * 4.5 && b.x1 - b.x0 > U * 1.2 && b.x1 - b.x0 < U * 4)
  let end = clef ? clef.x1 + 1 : Math.min(w, U * 1.2)
  let count = 0
  const row = accents.filter((a) => a.b.x0 > end - U * 0.4).sort((a, b) => a.b.x0 - b.b.x0)
  for (const a of row) {
    if (a.b.x0 - end > U * (count ? 0.9 : 1.6) || a.sign === 'natural') break
    const order = a.sign === 'sharp' ? SHARPS : FLATS
    const same = count === 0 || Math.sign(count) === (a.sign === 'sharp' ? 1 : -1)
    const want = order[Math.abs(count)]
    if (!same || want === undefined || Math.abs(stepY(want) - a.y) > U * 0.4) break
    count += a.sign === 'sharp' ? 1 : -1
    end = a.b.x1 + 1
  }
  if (!first) return { end, key: { count, found: clef !== undefined } }
  // Uma haste na beirada da mancha é de nota, não de número.
  const stemmed = (b: Blob) => poles.some((p) => p.y1 - p.y0 > U * 2.3 && p.y0 >= b.y0 - 3 && p.y1 <= b.y1 + 3 && p.x0 >= b.x0 - 1 && p.x1 <= b.x1 + 1 && (p.x0 - b.x0 < U * 0.2 || b.x1 - p.x1 < U * 0.2))
  // Números empilhados, ou um só símbolo no meio da pauta.
  const inside = list.filter((b) => b.x0 > end - 2 && b.x0 < end + U * 2.2 && b.y0 > stepY(-1) && b.y1 < stepY(9) && b.area > U * U * 0.3)
  const upper = inside.filter((b) => b.y1 < stepY(4.9) && b.y1 - b.y0 > U * 1.3 && b.y0 < stepY(1.2) && !stemmed(b))
  const lower = inside.filter((b) => b.y0 > stepY(3.1) && b.y1 - b.y0 > U * 1.3 && b.y1 > stepY(6.8) && !stemmed(b))
  const pair = upper.flatMap((u) => lower.filter((l) => Math.abs(l.cx - u.cx) < U * 0.7).map((l) => [u, l] as const))[0]
  // Números que se tocam, ou quebrados em pedaços: juntos eles ocupam a pauta de cima a baixo, sem uma haste comprida.
  const whole = inside.flatMap((b) => {
    const group = inside.filter((o) => Math.min(o.x1, b.x1) - Math.max(o.x0, b.x0) > (o.x1 - o.x0) * 0.6)
    const [x0, x1] = [Math.min(...group.map((o) => o.x0)), Math.max(...group.map((o) => o.x1))]
    const tall = Math.max(...group.map((o) => o.y1)) - Math.min(...group.map((o) => o.y0))
    const long = poles.some((p) => p.raw > U * 2.7 && p.x0 >= x0 - 1 && p.x1 <= x1 + 1)
    return tall > U * 3.4 && x1 - x0 > U && x1 - x0 < U * 2.4 && !long && group.reduce((s, o) => s + o.area, 0) > U * U * 1.7 ? [{ x1 }] : []
  })[0]
  const common = inside.find((b) => b.y1 - b.y0 > U * 1.6 && b.y1 - b.y0 < U * 2.4 && b.x1 - b.x0 > U * 1.35 && Math.abs((b.y0 + b.y1) / 2 - stepY(4)) < U * 0.35 && !stemmed(b) && b.x1 - b.x0 < U * 2.2)
  if (pair) end = Math.max(pair[0].x1, pair[1].x1) + 1
  else if (whole) end = whole.x1 + 1
  else if (common) end = common.x1 + 1
  return { end, key: { count, found: clef !== undefined } }
}

/** Fora da pauta, uma nota só existe com a linha suplementar atravessando. Letra de música não tem. */
function ledger(d: Uint8Array, w: number, step: number, x0: number, x1: number): boolean {
  if (step > -2 && step < 10) return true
  const line = step < 0 ? -2 : 10
  const count = (from: number, to: number, y: number) => {
    let n = 0
    const gap = Math.round(U * 0.3)
    for (let x = from; x <= to; x++) {
      if (x < 0 || x >= w) continue
      const line = Math.max(d[y * w + x]!, d[(y - 1) * w + x]!, d[(y + 1) * w + x]!)
      if (line > 30 && line > (d[(y - gap) * w + x]! + d[(y + gap) * w + x]!) / 2 + 22) n++
    }
    return n / (to - from + 1)
  }
  const last = step < 0 ? step + (step % 2 ? 1 : 0) : step - (step % 2)
  for (const s of new Set([line, last])) {
    const y = stepY(s)
    const reach = Math.round(U * 0.2)
    if (count(x0 - reach, x0 - 2, y) < 0.6 || count(x1 + 2, x1 + reach, y) < 0.6) return false
  }
  return true
}

function findHeads(on: Uint8Array, bare: Uint8Array, d: Uint8Array, w: number, start: number, at: (m: Uint8Array, x: number, y: number) => number): Head[] {
  const heads: Head[] = []
  const place = (x: number, y: number, x0: number, x1: number, hollow: boolean) => {
    const step = Math.round((y / U - PAD) * 2)
    if (step < -8 || step > 15 || Math.abs(stepY(step) - y) > U * 0.27) return
    if (x0 < start || !ledger(d, w, step, x0, x1)) return
    if (heads.some((o) => Math.abs(o.x - x) < U * 0.7 && Math.abs(o.y - y) < U * 0.45)) return
    heads.push({ x, y, step, hollow, x0, x1 })
  }

  // Cheias: o que sobra depois de apagar tudo que é mais fino que uma cabeça.
  for (const b of blobs(open(on, w, HEIGHT, U * 0.33), w, HEIGHT).list) {
    const bw = (b.x1 - b.x0 + 1) / U
    const bh = (b.y1 - b.y0 + 1) / U
    if (bw < 0.75 || bw > 1.75 || bh < 0.65 || bh > 1.3 || b.area / (b.x1 - b.x0 + 1) / (b.y1 - b.y0 + 1) < 0.6) continue
    // Pedaço de barra que encostou em uma linha: a tinta grossa continua para os lados.
    const thick = (x: number) => {
      let best = 0
      let run = 0
      for (let y = b.y0 - 2; y <= b.y1 + 2; y++) {
        run = at(bare, x, y) ? run + 1 : 0
        best = Math.max(best, run)
      }
      return best > U * 0.3
    }
    if ([b.x0 - U * 0.3, b.x0 - U * 0.45, b.x1 + U * 0.3, b.x1 + U * 0.45].filter(thick).length >= 2) continue
    place((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, b.x0, b.x1, false)
  }

  // Vazias: um furo claro, do tamanho certo, com contorno em volta.
  for (const map of [bare, on]) {
    const white = new Uint8Array(map.length)
    for (let i = 0; i < map.length; i++) white[i] = map[i] ? 0 : 1
    // Um furo não passa pela diagonal do contorno.
    for (const b of blobs(thin(white, w), w, HEIGHT).list) {
      const bw = (b.x1 - b.x0 + 1) / U
      const bh = (b.y1 - b.y0 + 1) / U
      if (bw < 0.3 || bw > 1.25 || bh < 0.2 || bh > 0.97 || b.area < U * U * 0.07) continue
      // O vão entre duas barras é um retângulo; o de uma cabeça é oval.
      if (b.area / (b.x1 - b.x0 + 1) / (b.y1 - b.y0 + 1) > 0.87) continue
      const x = (b.x0 + b.x1) / 2
      const y = (b.y0 + b.y1) / 2
      let ring = 0
      let out = 0
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * 2 * Math.PI
        // Há tinta logo depois do furo e papel um pouco além dela.
        let hit = false
        for (let r = 0.5; r < 1.75; r += 0.08) {
          if (at(map, x + Math.cos(a) * ((b.x1 - b.x0) / 2 + 2) * r, y + Math.sin(a) * ((b.y1 - b.y0) / 2 + 2) * r)) hit = true
        }
        if (hit) ring++
        if (at(bare, x + Math.cos(a) * U * 1.02, y + Math.sin(a) * U * 0.78)) out++
      }
      if (ring < 22 || out > 9) continue
      const edge = (dir: 1 | -1) => {
        let e = dir > 0 ? b.x1 : b.x0
        while (Math.abs(e - x) < U * 1.1 && (at(map, e + dir, y) || Math.abs(e - x) < (b.x1 - b.x0) / 2 + 1)) e += dir
        return e
      }
      const [x0, x1] = [edge(-1), edge(1)]
      if (x1 - x0 < U * 0.85 || x1 - x0 > U * 2.1) continue
      place((x0 + x1) / 2, y, Math.max(x0, x - U * 0.95), Math.min(x1, x + U * 0.95), true)
    }
  }
  return heads.sort((a, b) => a.x - b.x || a.y - b.y)
}

/** Separa regiões claras que só se tocam pela quina. */
function thin(white: Uint8Array, w: number): Uint8Array {
  const out = white.slice()
  for (let i = w; i < white.length - w - 1; i++) {
    if (white[i] && white[i + w + 1] && !white[i + 1] && !white[i + w]) out[i] = 0
    if (white[i + 1] && white[i + w] && !white[i] && !white[i + w + 1]) out[i + 1] = 0
  }
  return out
}

/** Quantas barras ou colchetes saem da ponta da haste, de cada lado. */
function countTails(bare: Uint8Array, label: Int32Array, w: number, stem: Pole, head: Head, up: boolean): { count: number; left: number; right: number } {
  const tip = up ? stem.y0 : stem.y1
  const dir = up ? 1 : -1
  const reach = Math.min(Math.abs(head.y - tip) - U * 0.85, U * 2.6)
  // Barra e colchete são a mesma mancha da haste. Letra de música logo abaixo, não.
  const own = new Set<number>()
  for (let y = stem.y0; y <= stem.y1; y++) for (let x = stem.x0; x <= stem.x1; x++) if (label[y * w + x]) own.add(label[y * w + x]!)
  const side = (which: 1 | -1) => {
    const seen: number[] = []
    for (const off of [0.24, 0.32, 0.4]) {
      const x = Math.round((which > 0 ? stem.x1 : stem.x0) + which * off * U)
      if (x < 0 || x >= w) continue
      let count = 0
      let run = 0
      for (let k = -Math.round(U * 1.1); k <= reach + U * 0.5; k++) {
        const y = Math.round(tip + dir * k)
        const ink = y >= 0 && y < HEIGHT && k <= reach && bare[y * w + x] && own.has(label[y * w + x]!)
        if (ink) run++
        else {
          if (run >= U * 0.2) count += run > U * 1.05 ? 2 : 1
          run = 0
        }
      }
      seen.push(count)
    }
    return seen.sort((a, b) => a - b)[1] ?? 0
  }
  const left = side(-1)
  const right = side(1)
  return { count: Math.min(4, Math.max(left, right)), left, right }
}

/** Ponto de aumento: à direita, no espaço da nota ou no logo acima. */
function hasDot(list: Blob[], head: Head): boolean {
  return list.some((b) => {
    const bw = (b.x1 - b.x0 + 1) / U
    const bh = (b.y1 - b.y0 + 1) / U
    const y = head.step % 2 ? stepY(head.step) : stepY(head.step - 1)
    return bw > 0.2 && bw < 0.62 && bh > 0.2 && bh < 0.62 && b.area > bw * bh * U * U * 0.6
      && b.cx > head.x1 + U * 0.12 && b.cx < head.x1 + U * 1.25 && Math.abs(b.cy - y) < U * 0.32
  })
}

function findRests(list: Blob[], bare: Uint8Array, w: number, label: Int32Array, start: number, heads: Head[], stems: Pole[], accents: Blob[]): RestMark[] {
  return list.flatMap((b): RestMark[] => {
    const bw = (b.x1 - b.x0 + 1) / U
    const bh = (b.y1 - b.y0 + 1) / U
    const x = (b.x0 + b.x1) / 2
    const mid = (b.y0 + b.y1) / 2
    if (b.x0 < start || accents.includes(b)) return []
    if (heads.some((k) => k.x > b.x0 - U * 0.5 && k.x < b.x1 + U * 0.5 && k.y > b.y0 - U * 0.5 && k.y < b.y1 + U * 0.5)) return []
    if (stems.some((p) => p.x0 >= b.x0 - 1 && p.x1 <= b.x1 + 1 && p.y0 >= b.y0 - 2 && p.y1 <= b.y1 + 2 && p.y1 - p.y0 > U * 2.4)) return []
    const dotted = hasDot(list, { x, y: stepY(3), step: 3, hollow: false, x0: b.x0, x1: b.x1 }) ? 1.5 : 1
    const solid = b.area / (bw * bh * U * U)
    if (bh > 0.28 && bh < 0.8 && bw > 0.8 && bw < 1.8 && solid > 0.75) {
      if (Math.abs(mid - stepY(2.5)) < U * 0.24) return [{ kind: 'rest', x, beats: 4 }]
      if (Math.abs(mid - stepY(3.5)) < U * 0.24) return [{ kind: 'rest', x, beats: 2 * dotted }]
      return []
    }
    if (Math.abs(mid - stepY(4)) > U * 0.85 || bw < 0.5 || bw > 1.7) return []
    if (bh > 1.2 && bh < 2.15) return [{ kind: 'rest', x, beats: 0.5 * dotted }]
    if (bh >= 2.15 && bh < 3.6) {
      // A semicolcheia termina em um risco fino; a semínima, em um gancho largo.
      let wide = 0
      let rows = 0
      for (let y = Math.round(b.y0 + (b.y1 - b.y0) * 0.68); y <= b.y0 + (b.y1 - b.y0) * 0.9; y++) {
        let n = 0
        for (let k = b.x0; k <= b.x1; k++) if (label[y * w + k] === b.id && bare[y * w + k]) n++
        wide += n
        rows++
      }
      const quarter = wide / rows > U * 0.32
      return [{ kind: 'rest', x, beats: (quarter ? 1 : 0.25) * dotted, other: (quarter ? 0.25 : 1) * dotted }]
    }
    return []
  })
}

/** Arco fino que cobre todo o vão entre duas notas iguais: as duas soam como uma. */
function tie(marks: Mark[], bare: Uint8Array, w: number) {
  const notes = marks.filter((m): m is NoteMark => m.kind === 'note')
  for (let i = 0; i < notes.length; i++) {
    const a = notes[i]!
    const b = notes[i + 1]
    // Na última nota da pauta, o arco segue até a borda e continua na linha de baixo.
    const next = b?.x ?? w - U * 0.6
    if ((b && (a.step !== b.step || b.sign)) || marks.some((m) => m.kind === 'rest' && m.x > a.x && m.x < next)) continue
    const from = Math.round(a.x + U * 0.75)
    const to = Math.round(next - U * 0.75)
    if (to - from < U * (b ? 0.6 : 2)) continue
    for (const dir of [1, -1]) {
      let covered = 0
      for (let x = from; x <= to; x++) {
        let run = 0
        let arc = false
        for (let k = U * 0.35; k < U * 1.75; k++) {
          const ink = bare[Math.round(stepY(a.step) + dir * k) * w + x]
          if (ink) run++
          else {
            if (run > 0 && run < U * 0.42) arc = true
            run = 0
          }
        }
        if (arc) covered++
      }
      if (covered / (to - from + 1) > 0.75) a.tied = true
    }
  }
}
