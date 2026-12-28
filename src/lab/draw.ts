import { BAND, offBy, type Goal } from './bend.ts'
import { TIGHT, type Articulation, type Attack, type Grid } from './attacks.ts'
import { edge, Paper, pen, write } from './paper.ts'
import type { By } from './vibrato.ts'
import type { Point, Puff } from './voice.ts'

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

/** Trechos seguidos com nota. Um buraco curto não levanta a pena. */
function runs(points: Point[]): Point[][] {
  const out: Point[][] = []
  let run: Point[] = []
  for (const p of points) {
    if (p.midi === null) continue
    const last = run.at(-1)
    if (last && p.at - last.at > 0.07) {
      out.push(run)
      run = []
    }
    run.push(p)
  }
  if (run.length) out.push(run)
  return out
}

/** Média com os vizinhos: o traço mostra a boca, não o erro da medida. */
const smooth = (run: Point[], of: (p: Point) => number, reach: number) =>
  run.map((_, i) => {
    let [sum, n] = [0, 0]
    for (let k = Math.max(0, i - reach); k <= Math.min(run.length - 1, i + reach); k++, n++) sum += of(run[k]!)
    return sum / n
  })

/** O que a pena guarda entre um quadro e outro. */
export interface PenState {
  /** Onde a pena está, na unidade da medida: a folha pode mudar de tamanho. */
  value: number | null
  heardAt: number
}

/** Quanto a pena leva para sumir depois do silêncio. */
const LINGER = 1.6
const fade = (quiet: number) => clamp(1 - (quiet - LINGER) / 0.4, 0, 1)

/** Segundos de papel no bend. */
export const BEND_SPAN = 6

export interface BendScene {
  goal: Goal
  /** Nome de cada degrau, da nota natural até o alvo. */
  names: string[]
  points: Point[]
  /** Ninguém tocou ainda: o caminho aparece desenhado de leve. */
  hint: boolean
  pen: PenState
}

/** A escada: cada semitom é um degrau mais fundo, o alvo é a faixa verde, e a voz desce por cima. */
export function drawBend(paper: Paper, canvas: HTMLCanvasElement | null, now: number, { goal, names, points, hint, pen: state }: BendScene) {
  const side = canvas ? clamp(canvas.clientWidth * 0.15, 62, 190) : 0
  const v = paper.open(canvas, now, BEND_SPAN, 1, side)
  if (!v) return
  const { g, w, h, c, x } = v
  const steps = goal.natural - goal.target
  const [top, bottom] = [goal.natural + 0.62, goal.target - 0.78]
  const y = (midi: number) => ((top - midi) / (top - bottom)) * h
  const step = y(goal.target) - y(goal.target + 1)
  const paperEnd = w - side

  // Os degraus.
  g.fillStyle = '#000'
  for (let i = 1; i <= steps; i++) {
    g.globalAlpha = 0.17
    g.fillRect(0, y(goal.natural - i + 0.5), w, h)
  }
  g.globalAlpha = 1
  g.fillStyle = c.line
  for (let i = 0; i < steps; i++) g.fillRect(0, Math.round(y(goal.natural - i)) - 1, w, 2)

  // A faixa que vale.
  const [bandTop, bandEnd] = [y(goal.target + BAND / 100), y(goal.target - BAND / 100)]
  const last = points.findLast((p) => p.midi !== null)
  const live = !!last && now - last.at < 0.15
  const inside = live && Math.abs(offBy(last.midi!, goal)) <= BAND
  g.fillStyle = c.ok
  g.globalAlpha = inside ? 0.42 : 0.22
  g.fillRect(0, bandTop, w, bandEnd - bandTop)
  g.globalAlpha = 1
  g.fillRect(0, y(goal.target) - 1, w, 2)
  edge(v)

  // A régua, em passos de dez centésimos quando há espaço.
  const fine = step / 10 > 5 ? 10 : 20
  for (let i = Math.ceil((bottom * 100) / fine); i <= (top * 100) / fine; i++) {
    const at = y((i * fine) / 100)
    const semitone = (i * fine) % 100 === 0
    const near = Math.abs(i * fine - goal.target * 100) <= BAND
    g.fillStyle = near ? c.ok : c.soft
    g.globalAlpha = near || semitone ? 1 : 0.5
    g.fillRect(paperEnd, at - (semitone ? 1.5 : 0.75), side * (semitone ? 0.34 : (i * fine) % 50 === 0 ? 0.22 : 0.13), semitone ? 3 : 1.5)
  }
  g.globalAlpha = 1

  // O caminho a fazer, enquanto ninguém tocou.
  if (hint) {
    const [a, b, e] = [paperEnd * 0.34, paperEnd * 0.56, paperEnd * 0.97]
    g.strokeStyle = c.ink
    g.globalAlpha = 0.22
    g.lineWidth = clamp(h * 0.03, 6, 15)
    g.beginPath()
    g.moveTo(a, y(goal.natural))
    g.lineTo(a + (b - a) * 0.35, y(goal.natural))
    g.bezierCurveTo(b, y(goal.natural), b, y(goal.target), b + (b - a) * 0.65, y(goal.target))
    g.lineTo(e, y(goal.target))
    g.stroke()
    g.globalAlpha = 1
  }

  // Nome dos degraus. O do alvo é o maior.
  let named = 0
  names.forEach((name, i) => {
    const target = i === names.length - 1
    const size = target ? clamp(step * 0.52, 24, 76) : clamp(step * 0.34, 16, 44)
    const at = y(goal.natural - i)
    // Um degrau é escrito acima da própria linha, para o traço passar limpo por ela.
    write(v, name, 16, at - size * 0.62, size, target ? c.ok : c.soft)
    named = Math.max(named, g.measureText(name).width)
  })

  // A voz.
  const thick = clamp(h * 0.03, 6, 15)
  // O papel entra no rolo antes dos nomes: traço nenhum passa por cima deles.
  g.save()
  g.beginPath()
  g.rect(named + 34, 0, w, h)
  g.clip()
  for (const run of runs(points.filter((p) => p.at > v.from - 0.2))) {
    const line = smooth(run, (p) => p.midi!, 2)
    const good = (m: number) => Math.abs(offBy(m, goal)) <= BAND
    let i = 0
    while (i < line.length) {
      const color = good(line[i]!)
      g.strokeStyle = color ? c.ok : c.ink
      g.lineWidth = thick
      g.beginPath()
      g.moveTo(x(run[i]!.at), y(line[i]!))
      let k = i + 1
      for (; k < line.length; k++) {
        g.lineTo(x(run[k]!.at), y(line[k]!))
        if (good(line[k]!) !== color) break
      }
      g.stroke()
      i = Math.max(i + 1, k)
    }
  }
  g.restore()

  if (last) {
    const want = last.midi!
    state.value = state.value === null || !live ? (state.value ?? want) : state.value + (want - state.value) * 0.45
    if (live) state.heardAt = now
    pen(v, Math.min(paperEnd, x(now)), clamp(y(state.value), 4, h - 4), inside ? c.ok : c.ink, fade(now - state.heardAt))
  }
}

/** Segundos de papel no vibrato. */
const WAVE_SPAN = 4
/** A pena fica antes do fim: a guia que vem aí já aparece. */
const WAVE_PEN = 0.74

export interface WaveScene {
  points: (Point & { good?: boolean })[]
  /** Ondas por segundo da guia. */
  guide: number
  /** O que a guia balança. */
  by: By
  pen: PenState
}

/**
 * Uma fita: o meio dela é a altura e a grossura é o volume. Vibrato de garganta serpenteia,
 * vibrato de mão engorda e afina. O olho separa os dois antes de qualquer número.
 */
export function drawWaves(paper: Paper, canvas: HTMLCanvasElement | null, now: number, { points, guide, by, pen: state }: WaveScene) {
  const v = paper.open(canvas, now, WAVE_SPAN, WAVE_PEN)
  if (!v) return
  const { g, w, h, c, x, from, to } = v
  const mid = h * 0.49
  const y = (cents: number) => mid - (clamp(cents, -95, 95) / 100) * h * 0.46
  const body = h * 0.085

  g.fillStyle = c.line
  for (const k of [-50, 50]) g.fillRect(0, Math.round(y(k)), w, 1)
  for (const k of [-50, 50]) write(v, k > 0 ? '+50' : '−50', w - 16, y(k) - Math.sign(k) * 15, clamp(h * 0.045, 13, 20), c.soft, 'right')
  edge(v)

  // A guia corre junto com o papel, atrás da fita e à frente da pena.
  const ribbon = (list: { at: number; cents: number; half: number }[]) => {
    g.beginPath()
    list.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x(p.at), y(p.cents) - p.half))
    for (let i = list.length - 1; i >= 0; i--) g.lineTo(x(list[i]!.at), y(list[i]!.cents) + list[i]!.half)
    g.closePath()
    g.fill()
  }
  const ghost: { at: number; cents: number; half: number }[] = []
  for (let at = from; at <= to + 0.02; at += 1 / guide / 24) {
    const s = Math.sin(2 * Math.PI * guide * at)
    ghost.push({ at, cents: by === 'volume' ? 0 : 27 * s, half: by === 'altura' ? body * 0.95 : body * (1.15 + 0.68 * s) })
  }
  g.fillStyle = c.ink
  g.globalAlpha = 0.17
  ribbon(ghost)
  g.globalAlpha = 1

  let tip: number | null = null
  for (const run of runs(points.filter((p) => p.at > from - 1.2))) {
    const pitch = smooth(run, (p) => p.midi! * 100, 1)
    const loud = smooth(run, (p) => p.level, 1)
    // O centro é a média de quase um segundo: a nota pode derivar que a fita continua no meio do papel.
    const centre = smooth(run, (p) => p.midi! * 100, 40)
    const usual = smooth(run, (p) => p.level, 40)
    const list = run.map((p, i) => {
      const born = clamp((p.at - run[0]!.at) / 0.12, 0.15, 1)
      return { at: p.at, cents: pitch[i]! - centre[i]!, half: clamp(body * (loud[i]! / usual[i]!) ** 2.1 * born, 2.5, h * 0.3), good: (p as { good?: boolean }).good ?? false }
    })
    // A ponta afina em arco, para a fita não acabar num corte.
    for (let k = 0; k < Math.min(5, list.length); k++) list[list.length - 1 - k]!.half *= Math.sqrt(1 - (1 - k / 5) ** 2) + 0.12 * (1 - k / 5)
    let i = 0
    while (i < list.length - 1) {
      let k = i + 1
      while (k < list.length - 1 && list[k]!.good === list[i]!.good) k++
      g.fillStyle = list[i]!.good ? c.ok : c.ink
      ribbon(list.slice(i, k + 1))
      i = k
    }
    const end = list.at(-1)!
    if (now - end.at < 0.15) tip = end.cents
  }
  if (tip !== null) {
    state.value = state.value === null || now - state.heardAt > 0.3 ? tip : state.value + (tip - state.value) * 0.6
    state.heardAt = now
  }
  if (state.value !== null) pen(v, x(now) + 5, y(state.value), c.ink, fade(now - state.heardAt))
}

export interface AttackScene {
  grid: Grid
  puffs: Puff[]
  attacks: Attack[]
  /** Depois da tomada: as notas vão para o lugar, sem o atraso do aparelho. */
  result: Articulation | null
  /** Batidas que faltam para entrar; null fora da contagem. */
  count: number | null
  running: boolean
}

/** Oito moldes, um por batida. Cada nota enche o seu com a forma que teve: comprimento, força, começo e fim. */
export function drawAttacks(paper: Paper, canvas: HTMLCanvasElement | null, now: number, { grid, puffs, attacks, result, count, running }: AttackScene) {
  const v = paper.open(canvas, now, 1, 1)
  if (!v) return
  const { g, w, h, c } = v
  const margin = clamp(w * 0.035, 14, 60)
  const cell = (w - 2 * margin) / grid.count
  const lag = result?.lag ?? 0
  const x = (at: number) => margin + ((at - lag - grid.zero) / grid.beat) * cell
  const mid = h * 0.46
  const tall = Math.min(h * 0.38, cell * 2.3)
  const number = clamp(h * 0.075, 13, 30)

  const beatNow = running && count === null ? Math.floor((now - grid.zero) / grid.beat) : -1
  for (let i = 0; i < grid.count; i++) {
    const left = margin + i * cell
    // A linha do clique, e o molde que começa nela.
    g.fillStyle = i === beatNow ? c.accent : c.line
    g.fillRect(left - 1, mid - tall * 1.12, 2, tall * 2.24)
    g.fillStyle = c.faint
    g.beginPath()
    g.roundRect(left, mid - tall * 0.62, cell * 0.86, tall * 1.24, Math.min(cell * 0.24, 22))
    g.fill()
    write(v, String(i + 1), left + 1, h - number * 0.95, number, i === beatNow ? c.accent : c.soft, 'left')
  }

  const loudest = Math.max(1e-4, ...attacks.map((n) => 10 ** (n.force / 20)))
  attacks.forEach((n) => {
    const at = result?.attacks.indexOf(n) ?? -1
    const off = at >= 0 && result ? Math.abs(n.from - lag - grid.zero - result.beats[at]! * grid.beat) : null
    g.fillStyle = off !== null && off <= TIGHT * 1.5 ? c.ok : c.ink
    g.globalAlpha = result && at < 0 ? 0.35 : 1
    const inside = puffs.filter((p) => p.at >= n.from - 0.012 && p.at <= n.to + 0.004)
    if (inside.length < 2) return
    const [start, end, round] = [x(inside[0]!.at), x(inside.at(-1)!.at), Math.min(cell * 0.24, 22)]
    const half = inside.map((p, k) => {
      const near = inside.slice(Math.max(0, k - 1), k + 2)
      // Os cantos seguem a curva do molde; o resto é a força medida.
      const edge = clamp(Math.min(x(p.at) - start, end - x(p.at)) / round, 0, 1)
      const full = tall * 0.62
      return Math.max(1.5, Math.min((near.reduce((s, q) => s + q.level, 0) / near.length / loudest) * full, full - round * (1 - Math.sqrt(1 - (1 - edge) ** 2))))
    })
    g.beginPath()
    inside.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](x(p.at), mid - half[k]!))
    for (let k = inside.length - 1; k >= 0; k--) g.lineTo(x(inside[k]!.at), mid + half[k]!)
    g.closePath()
    g.fill()
  })
  g.globalAlpha = 1

  if (running && count === null && x(now) < w - margin) {
    const at = Math.max(10, x(now))
    g.fillStyle = c.ink
    g.beginPath()
    g.moveTo(at - 9, 0)
    g.lineTo(at + 9, 0)
    g.lineTo(at + 1.2, mid - tall * 0.72)
    g.lineTo(at - 1.2, mid - tall * 0.72)
    g.closePath()
    g.fill()
  }
  if (count !== null) write(v, String(count), w / 2, mid, Math.min(h * 0.62, 260), c.ink, 'center')
}
