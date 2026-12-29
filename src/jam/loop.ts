import { arrangeBand, playBand, type BandNote, type Score } from '../audio/band.ts'
import { latencyOf } from '../audio/context.ts'
import { fadeOut, room } from '../audio/room.ts'
import { click } from '../audio/synth.ts'

/** Quem se liga e desliga na banda. */
export type Player = 'baixo' | 'violao' | 'batida'
export const PLAYERS: { id: Player; name: string }[] = [{ id: 'baixo', name: 'Baixo' }, { id: 'violao', name: 'Violão' }, { id: 'batida', name: 'Percussão' }]
export const playerOf = (who: string): Player => (who === 'baixo' ? 'baixo' : who === 'violao' || who === 'corda' || who === 'sino' ? 'violao' : 'batida')

/** Quantas voltas diferentes a banda toca antes de repetir. */
const TURNS = 2

/**
 * A volta sem emenda. O arranjo comum termina: a banda para na cabeça do último compasso e deixa soar.
 * Aqui ela é escrita com sobra dos dois lados, e só o miolo toca. O violão chega ao fim da volta já perto do começo.
 */
export function loopOf(score: Score, shift = 0): BandNote[] {
  const cycle = score.beats
  const chords = Array.from({ length: TURNS + 2 }, (_, k) => score.chords.map((c) => ({ ...c, start: c.start + k * cycle }))).flat()
  return arrangeBand({ ...score, chords, beats: cycle * (TURNS + 1) + score.beatsPerBar }, shift)
    .filter((n) => n.at >= cycle - 0.001 && n.at < cycle * (TURNS + 1) - 0.001)
    .map((n) => ({ ...n, at: n.at - cycle }))
}

const AHEAD = 0.25
/** Com a tela apagada, o navegador só acorda o app uma vez por segundo. */
const AHEAD_HIDDEN = 2.5

export interface Hit {
  who: Player
  gain: number
  /** Hora do contexto de áudio. */
  when: number
}

interface Options {
  /** Volume da banda, de 0 a 1. */
  volume: number
  muted?: Iterable<Player>
  /** Cliques na contagem de entrada. */
  count?: boolean
}

/** A banda em ciclo, sem fim. O tempo inteiro é contado em semínimas a partir da primeira cabeça. */
export class JamBand {
  readonly out: GainNode
  readonly muted: Set<Player>
  /** O que acabou de ser marcado, para a tela vibrar junto. */
  readonly hits: Hit[] = []
  private context: AudioContext
  private loop: BandNote[] = []
  private score: Score
  private timer: ReturnType<typeof setInterval>
  private next = 0
  private turn = 0
  private counting: number
  /** A contagem sai por aqui: parar a banda cala também os cliques já marcados. */
  private counts: GainNode
  /** Um andamento novo vale dali em diante: a posição de antes continua certa. */
  private anchors: { beat: number; time: number; long: number }[]
  /** Nota marcada até aqui, em semínimas. */
  private written = 0

  constructor(context: AudioContext, score: Score, shift: number, bpm: number, { volume, muted = [], count = true }: Options) {
    this.context = context
    this.score = score
    this.muted = new Set(muted)
    this.out = context.createGain()
    this.out.gain.value = volume
    this.out.connect(room(context))
    this.counts = context.createGain()
    this.counts.connect(room(context))
    this.loop = loopOf(score, shift)
    const long = 60 / bpm
    this.counting = count ? -score.beatsPerBar : 0
    this.anchors = [{ beat: 0, time: context.currentTime + 0.15 + score.beatsPerBar * long, long }]
    this.timer = setInterval(this.schedule, 60)
    this.schedule()
  }

  /** Duração de uma semínima agora, em segundos. */
  get beat(): number {
    return this.anchors.at(-1)!.long
  }

  timeOf(beat: number): number {
    const a = this.anchors.findLast((x) => x.beat <= beat) ?? this.anchors[0]!
    return a.time + (beat - a.beat) * a.long
  }

  /** Onde a música está no ouvido da pessoa, em semínimas. Negativa na contagem. */
  get position(): number {
    return this.beatAt(this.context.currentTime - latencyOf(this.context))
  }

  beatAt(time: number): number {
    const a = this.anchors.findLast((x) => x.time <= time) ?? this.anchors[0]!
    return a.beat + (time - a.time) / a.long
  }

  setTempo(bpm: number) {
    const beat = Math.max(this.written, this.beatAt(this.context.currentTime) + 0.05)
    this.anchors.push({ beat, time: this.timeOf(beat), long: 60 / bpm })
    if (this.anchors.length > 24) this.anchors.splice(1, 1)
  }

  setVolume(volume: number) {
    this.out.gain.setTargetAtTime(volume, this.context.currentTime, 0.06)
  }

  private schedule = () => {
    // Uma ligação ou um alarme param o áudio do aparelho: a banda volta sozinha.
    if (this.context.state !== 'running') void this.context.resume().catch(() => {})
    const now = this.context.currentTime
    const limit = now + (typeof document !== 'undefined' && document.visibilityState === 'hidden' ? AHEAD_HIDDEN : AHEAD)
    const step = this.score.pulse ?? 1
    for (; this.counting < -0.01 && this.timeOf(this.counting) < limit; this.counting += step) {
      // Depois de um travamento, os cliques que já passaram ficam para trás em vez de soar todos juntos.
      if (this.timeOf(this.counting) < now - 0.05) continue
      // A contagem precisa ser ouvida mesmo com a banda baixa.
      click(this.context, Math.max(now, this.timeOf(this.counting)), Math.abs(this.counting + this.score.beatsPerBar) < 0.01, this.counts)
    }
    if (!this.loop.length) return
    const long = this.score.beats * TURNS
    for (;;) {
      const n = this.loop[this.next]!
      const at = this.turn * long + n.at
      const when = this.timeOf(at)
      if (when >= limit) break
      this.written = at + 0.001
      if (++this.next === this.loop.length) {
        this.next = 0
        this.turn++
      }
      const who = playerOf(n.who)
      // Aba que voltou do fundo: o que já passou fica para trás.
      if (when < now - 0.05 || this.muted.has(who)) continue
      playBand(this.context, n, Math.max(now, when), this.beat, this.out)
      this.hits.push({ who, gain: n.gain, when })
      if (this.hits.length > 40) this.hits.shift()
    }
  }

  /** Corta agora. */
  stop() {
    clearInterval(this.timer)
    fadeOut(this.context, this.out, 0.12)
    fadeOut(this.context, this.counts)
  }

  /** Fecha como banda de verdade: um último acorde, na próxima batida, que fica soando. */
  close(chord: string, shift: number) {
    clearInterval(this.timer)
    const beat = Math.ceil(this.written)
    const when = Math.max(this.context.currentTime + 0.03, this.timeOf(beat))
    const last = this.context.createGain()
    last.gain.value = this.out.gain.value
    last.connect(room(this.context))
    const bars = this.score.beatsPerBar
    for (const n of arrangeBand({ ...this.score, beats: bars, chords: [{ name: chord, start: 0, beats: bars }] }, shift)) {
      if (n.at < 0.01 && !this.muted.has(playerOf(n.who))) playBand(this.context, { ...n, long: 4 }, when, 0.7, last)
    }
    setTimeout(() => fadeOut(this.context, this.out, 0.05), Math.max(0, (when - this.context.currentTime) * 1000 - 40))
    setTimeout(() => last.disconnect(), 6000)
  }
}
