/**
 * De segundos para figuras. Quem canta sozinho acelera e atrasa, então a pulsação acompanha
 * a pessoa: entre muitas leituras possíveis, fica a que dá durações simples nos lugares fortes do compasso.
 */
export interface Timed {
  from: number
  to: number
}

export interface Beats {
  /** Começo e duração de cada nota, em tempos, a partir do primeiro compasso. */
  spots: { start: number; beats: number }[]
  bpm: number
  beatsPerBar: number
}

/** Tudo em doze avos de tempo: cabe semicolcheia e tercina. */
const TICKS = 12
/** Duração entre ataques e quanto ela é rara. */
const SHAPES: [ticks: number, price: number][] = [
  [3, 0.9], [4, 1.9], [6, 0.25], [8, 2.2], [9, 0.8], [12, 0], [18, 0.35], [24, 0.15], [30, 1.6], [36, 0.45], [42, 2.2], [48, 0.5], [60, 1.2], [72, 0.9], [84, 1.8], [96, 1],
]

/** Quanto custa um ataque em cada lugar do tempo. */
function placePrice(tick: number): number {
  const t = ((tick % TICKS) + TICKS) % TICKS
  return t === 0 ? 0 : t === 6 ? 0.35 : t === 3 || t === 9 ? 0.75 : 1.1
}

interface Path {
  tick: number
  beat: number
  cost: number
  back: Path | null
}

const BEAM = 48

function follow(gaps: number[], beat: number): Path {
  let paths: Path[] = [0, 6].map((tick) => ({ tick, beat, cost: tick ? 0.6 : 0, back: null }))
  for (const gap of gaps) {
    const next = new Map<string, Path>()
    for (const p of paths) {
      const ratio = (gap / p.beat) * TICKS
      for (const [ticks, price] of SHAPES) {
        const off = Math.log(ratio / ticks)
        if (Math.abs(off) > 0.5) continue
        const tick = p.tick + ticks
        // O ouvido erra em milissegundos, não em proporção: nota curta tem folga maior.
        const slack = 0.075 + 0.022 / gap
        const cost = p.cost + (off / slack) ** 2 * 0.5 + price * 0.8 + placePrice(tick)
        const pull = Math.max(-0.05, Math.min(0.05, off * Math.min(0.3, 0.16 * Math.sqrt(ticks / TICKS))))
        const now = { tick, beat: Math.max(beat * 0.8, Math.min(beat * 1.25, p.beat * Math.exp(pull))), cost, back: p }
        const name = `${tick % TICKS}:${Math.round(now.beat * 60)}`
        const old = next.get(name)
        if (!old || old.cost > cost) next.set(name, now)
      }
      // Pausa comprida: vale o número inteiro de tempos mais próximo.
      if (ratio > 90) {
        const tick = p.tick + Math.max(TICKS, Math.round(ratio / TICKS) * TICKS)
        next.set(`long${tick}`, { tick, beat: p.beat, cost: p.cost + 1.5, back: p })
      }
    }
    if (!next.size) {
      const p = paths[0]!
      const ticks = Math.max(3, Math.round(((gap / p.beat) * TICKS) / 3) * 3)
      next.set('any', { tick: p.tick + ticks, beat: p.beat, cost: p.cost + 6, back: p })
    }
    paths = [...next.values()].toSorted((a, b) => a.cost - b.cost).slice(0, BEAM)
  }
  return paths[0]!
}

const ticksOf = (path: Path): number[] => {
  const out: number[] = []
  for (let p: Path | null = path; p; p = p.back) out.push(p.tick)
  return out.reverse()
}

/** Compasso e anacruse: notas longas e o fim da música gostam do primeiro tempo. */
function barOf(ticks: number[], lengths: number[]): { per: number; lead: number } {
  const beats = ticks.map((t) => t / TICKS)
  let best = { per: 4, lead: 0, score: -Infinity }
  for (const per of [4, 3, 2]) {
    for (let lead = 0; lead < per; lead += 1) {
      let score = 0
      let weight = 0
      beats.forEach((b, i) => {
        const at = (((b + lead) % per) + per) % per
        const w = Math.min(2.5, lengths[i]!) ** 0.8
        weight += w
        score += w * (at < 0.01 ? 1 : per === 4 && Math.abs(at - 2) < 0.01 ? 0.45 : at % 1 < 0.01 ? 0.1 : -0.15)
        // Nota atravessando a barra é rara.
        if (at + lengths[i]! > per + 0.01 && at > 0.01) score -= 0.5 * w
      })
      const final = (((beats.at(-1)! + lead) % per) + per) % per
      const total = score / weight + (final < 0.01 ? 0.12 : 0) - (per === 2 ? 0.35 : per === 3 ? 0.08 : 0) - (lead ? 0.03 : 0)
      if (total > best.score) best = { per, lead, score: total }
    }
  }
  return best
}

const round = (x: number) => Math.round(x * 1000) / 1000

/** Duração escrita: vai até a próxima nota, a não ser que o silêncio seja claro. */
function spotsOf(notes: Timed[], starts: number[], beat: number): Beats['spots'] {
  return notes.map((n, i) => {
    const start = starts[i]!
    const sounding = (n.to - n.from) / beat
    if (i === notes.length - 1) {
      const size = [1, 1.5, 2, 3, 4].reduce((a, b) => (Math.abs(b - sounding * 1.1) < Math.abs(a - sounding * 1.1) ? b : a))
      return { start: round(start), beats: size }
    }
    const room = starts[i + 1]! - start
    const written = Math.max(0.5, Math.ceil(sounding * 2 - 0.35) / 2)
    return { start: round(start), beats: round(room - written >= 0.5 && sounding < room * 0.6 ? written : room) }
  })
}

/** Sem metrônomo: descobre a pulsação. */
export function findBeats(notes: Timed[]): Beats {
  const gaps = notes.slice(1).map((n, i) => Math.max(0.06, n.from - notes[i]!.from))
  if (!gaps.length) return { spots: notes.map(() => ({ start: 0, beats: 1 })), bpm: 90, beatsPerBar: 4 }
  let best: Path | null = null
  let first = 0.6
  let least = Infinity
  for (let beat = 0.32; beat <= 1.15; beat *= 1.03) {
    const path = follow(gaps, beat)
    // Andamentos comuns primeiro: a metade e o dobro costumam caber igualmente bem.
    const cost = path.cost / gaps.length + 0.55 * Math.log2(beat / 0.6) ** 2
    if (cost < least) {
      least = cost
      best = path
      first = beat
    }
  }
  const ticks = ticksOf(best!)
  const seconds = notes.at(-1)!.from - notes[0]!.from
  const beat = seconds / Math.max(0.25, (ticks.at(-1)! - ticks[0]!) / TICKS) || first
  return written(notes, ticks, beat)
}

function written(notes: Timed[], ticks: number[], beat: number): Beats {
  const lengths = ticks.map((t, i) => (i + 1 < ticks.length ? (ticks[i + 1]! - t) / TICKS : 2))
  const { per, lead } = barOf(ticks, lengths)
  const bar = per === 2 ? 4 : per
  const shift = lead - Math.floor((ticks[0]! / TICKS + lead) / bar) * bar
  const starts = ticks.map((t) => t / TICKS + shift)
  return { spots: spotsOf(notes, starts, beat), bpm: Math.round(Math.max(40, Math.min(220, 60 / beat))), beatsPerBar: bar }
}

/** Com metrônomo: a grade é conhecida. Só falta o atraso fixo da pessoa e do aparelho. */
export function onClick(notes: Timed[], beat: number, zero: number, beatsPerBar: number): Beats {
  const places = notes.map((n) => (n.from - zero) / beat)
  let [x, y] = [0, 0]
  for (const p of places) {
    x += Math.cos(4 * Math.PI * p)
    y += Math.sin(4 * Math.PI * p)
  }
  const late = Math.atan2(y, x) / (4 * Math.PI)
  let last = -Infinity
  const starts = places.map((p) => {
    const at = p - late
    let spot = Math.round(at * 2) / 2
    if (Math.abs(at - spot) > 0.16 || spot <= last) spot = Math.round(at * 4) / 4
    if (spot <= last) spot = last + 0.25
    last = spot
    return spot
  })
  const shift = -Math.floor(starts[0]! / beatsPerBar + 0.001) * beatsPerBar
  return { spots: spotsOf(notes, starts.map((s) => s + shift), beat), bpm: Math.round(60 / beat), beatsPerBar }
}
