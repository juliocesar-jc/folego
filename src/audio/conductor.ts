import { backingOf, playBand, type BandNote, type Score } from './band.ts'
import { latencyOf } from './context.ts'
import { fadeOut, room } from './room.ts'
import { click } from './synth.ts'

export type Backing = 'metronome' | 'band' | 'none'

const AHEAD = 0.25

/** Relógio da música: conta um compasso, depois toca metrônomo ou acompanhamento. */
export class Conductor {
  readonly beat: number
  private start: number
  /** Tudo o que sai daqui: contagem, metrônomo e banda. */
  readonly out: GainNode
  private timer: ReturnType<typeof setInterval>
  private nextBeat: number
  private context: AudioContext
  private song: Score
  private backing: Backing
  private band: BandNote[]
  private next = 0

  constructor(context: AudioContext, song: Score, bpm: number, backing: Backing, shift = 0, volume = 1) {
    this.context = context
    this.song = song
    this.backing = backing
    this.band = backingOf(song, backing === 'band', shift)
    this.beat = 60 / bpm
    this.out = context.createGain()
    this.out.gain.value = volume
    this.out.connect(room(context))
    this.nextBeat = -song.beatsPerBar
    this.start = context.currentTime + 0.15 + song.beatsPerBar * this.beat
    this.timer = setInterval(() => this.schedule(), 60)
    this.schedule()
  }

  /** Posição em segundos no som que a pessoa está ouvindo; negativa durante a contagem. */
  get position(): number {
    return this.context.currentTime - this.start - latencyOf(this.context)
  }

  get length(): number {
    return this.song.beats * this.beat
  }

  private schedule() {
    const step = this.song.pulse ?? 1
    const bar = this.song.beatsPerBar
    const limit = this.context.currentTime + AHEAD
    while (this.start + this.nextBeat * this.beat < limit && this.nextBeat < this.song.beats - 0.01) {
      const n = this.nextBeat
      this.nextBeat += step
      const inBar = ((n % bar) + bar) % bar
      // A contagem sempre soa, senão não dá para saber quando entrar.
      if (n < 0 || this.backing === 'metronome') click(this.context, Math.max(this.context.currentTime, this.start + n * this.beat), inBar < 0.01, this.out)
    }
    for (let n = this.band[this.next]; n && this.start + n.at * this.beat < limit; n = this.band[++this.next]) {
      const when = this.start + n.at * this.beat
      // Aba que voltou do fundo: o que já passou fica para trás, em vez de soar tudo junto.
      if (when > this.context.currentTime - 0.05) playBand(this.context, n, Math.max(this.context.currentTime, when), this.beat, this.out)
    }
  }

  stop() {
    clearInterval(this.timer)
    fadeOut(this.context, this.out)
  }
}
