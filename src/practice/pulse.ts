import { latencyOf } from '../audio/context.ts'

export const SLOWEST = 30
export const FASTEST = 240
export const clampTempo = (bpm: number) => Math.max(SLOWEST, Math.min(FASTEST, Math.round(bpm)))

export type Accent = 'strong' | 'normal' | 'mute'
export type Sound = Accent | 'soft'

export interface Beat {
  bpm: number
  /** Um por batida do compasso. */
  accents: Accent[]
  /** Em quantas partes cada batida se divide. */
  parts: number
}

const AHEAD = 0.12
/** Com a tela apagada o navegador só acorda o app uma vez por segundo: os cliques vão marcados com folga. */
const AHEAD_HIDDEN = 2.5
const TICK_MS = 25

type Clock = Pick<BaseAudioContext, 'currentTime'> & { outputLatency?: number }

/**
 * Metrônomo pelo relógio do áudio: um temporizador comum só decide quando marcar os próximos cliques,
 * e a hora exata de cada um vem da placa de som. A tela lê a mesma hora em `at`.
 */
export class Pulse {
  private clock: Clock
  private sound: (when: number, sound: Sound) => void
  private beat: Beat
  private timer: ReturnType<typeof setInterval> | undefined
  /** Próximo clique a marcar: batida desde o começo, e parte dela. */
  private next = { beat: 0, part: 0, time: 0 }
  /** Batidas já marcadas, com a hora de cada uma. */
  private marks: { beat: number; time: number }[] = []
  /** Hora do último clique marcado. */
  private latest = 0

  constructor(clock: Clock, beat: Beat, sound: (when: number, sound: Sound) => void) {
    this.clock = clock
    this.beat = beat
    this.sound = sound
  }

  get running(): boolean {
    return this.timer !== undefined
  }

  start() {
    this.stop()
    this.next = { beat: 0, part: 0, time: this.clock.currentTime + 0.1 }
    this.marks = []
    this.latest = 0
    this.timer = setInterval(this.schedule, TICK_MS)
    this.schedule()
  }

  stop() {
    clearInterval(this.timer)
    this.timer = undefined
  }

  /** Muda sem parar: o que já está marcado soa, e o próximo clique já vem no andamento novo. */
  set(beat: Beat) {
    const old = this.beat
    this.beat = beat
    if (!this.running) return
    const last = this.marks.at(-1)
    if (last && (old.bpm !== beat.bpm || old.parts !== beat.parts)) {
      const part = 60 / beat.bpm / beat.parts
      const free = Math.max(this.clock.currentTime + 0.02, this.latest + 0.03)
      const passed = Math.max(1, Math.ceil((free - last.time) / part))
      this.next = passed < beat.parts
        ? { beat: last.beat, part: passed, time: last.time + passed * part }
        : { beat: last.beat + 1, part: 0, time: Math.max(free, last.time + 60 / beat.bpm) }
    }
    // Compasso novo começa pela batida forte.
    const { length } = beat.accents
    if (old.accents.length !== length && this.next.beat > 0) this.next = { beat: Math.ceil((this.next.beat + (this.next.part ? 1 : 0)) / length) * length, part: 0, time: this.next.part ? (last?.time ?? 0) + 60 / beat.bpm : this.next.time }
  }

  /** Quantas batidas já soaram, com fração. Negativo antes da primeira. */
  get at(): number {
    const now = this.clock.currentTime - latencyOf(this.clock)
    const i = this.marks.findLastIndex((m) => m.time <= now)
    const from = this.marks[i]
    if (!from) return (now - (this.marks[0]?.time ?? now)) / (60 / this.beat.bpm)
    const to = this.marks[i + 1]
    return from.beat + Math.min(0.999, (now - from.time) / (to ? to.time - from.time : 60 / this.beat.bpm))
  }

  private schedule = () => {
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
    const limit = this.clock.currentTime + (hidden ? AHEAD_HIDDEN : AHEAD)
    while (this.next.time < limit) {
      const { bpm, accents, parts } = this.beat
      const { beat, part, time } = this.next
      if (part === 0) {
        this.marks.push({ beat, time })
        if (this.marks.length > 16) this.marks.shift()
      }
      this.latest = time
      const accent = accents[beat % accents.length] ?? 'normal'
      // Depois de um travamento, o que já passou fica para trás em vez de soar tudo junto.
      if (accent !== 'mute' && time > this.clock.currentTime - 0.05) this.sound(time, part === 0 ? accent : 'soft')
      this.next = { beat: part + 1 < parts ? beat : beat + 1, part: part + 1 < parts ? part + 1 : 0, time: time + 60 / bpm / parts }
    }
  }
}

/** Toques com mais de dois segundos de distância são outra tentativa. */
export const TAP_GAP_MS = 2000

/** O andamento de quem bate na tela. Usa o intervalo do meio, para um toque torto não mudar tudo. */
export function tapTempo(taps: number[]): number | null {
  const last = taps.slice(-9)
  const gaps = last.slice(1).map((t, i) => t - last[i]!)
  if (!gaps.length) return null
  const middle = gaps.toSorted((a, b) => a - b)[gaps.length >> 1]!
  const near = gaps.filter((g) => Math.abs(g - middle) < middle * 0.2)
  return clampTempo(60_000 / (near.reduce((n, g) => n + g, 0) / near.length))
}

const NAMES: [number, string][] = [[45, 'Grave'], [60, 'Largo'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [156, 'Allegro'], [176, 'Vivace'], [200, 'Presto']]
/** O nome italiano que aparece nas partituras. */
export const tempoName = (bpm: number) => NAMES.find(([until]) => bpm < until)?.[1] ?? 'Prestissimo'

/** As marcas da escala do metrônomo, todas à mesma distância. O peso vai para a marca do andamento. */
const SCALE = [40, 46, 52, 58, 66, 76, 88, 100, 116, 132, 152, 176, 208]
/** Posição na escala: 0 é a marca 40, 1 é a 208. Passa um pouco dos dois lados. */
export function scaleAt(bpm: number): number {
  const i = Math.max(0, Math.min(SCALE.length - 2, SCALE.findLastIndex((m) => m <= bpm)))
  const [a, b] = [SCALE[i]!, SCALE[i + 1]!]
  // Acima de 208 a régua acabou: o peso desce só mais um pouco, sem cobrir o eixo.
  return Math.min(1.03, (i + (bpm - a) / (b - a)) / (SCALE.length - 1))
}
