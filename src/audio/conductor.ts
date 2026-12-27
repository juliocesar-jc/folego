import type { Chord } from '../music/song.ts'
import { click, pluck } from './synth.ts'

export type Backing = 'metronome' | 'band' | 'none'

const ROOTS: Record<string, number> = { C: 48, D: 50, E: 52, F: 53, G: 43, A: 45, B: 47 }

/** O que o relógio precisa saber da música. */
export interface Score {
  beats: number
  beatsPerBar: number
  pulse?: number
  chords: Chord[]
}

export function chordNotes(name: string): { bass: number; tones: number[] } {
  const bass = (ROOTS[name[0]!] ?? 48) + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0)
  const third = name.includes('m') ? 3 : 4
  const tones = [0, third, 7, ...(name.endsWith('7') ? [10] : [])].map((n) => bass + 12 + n)
  return { bass, tones }
}

const AHEAD = 0.25

/** Relógio da música: conta um compasso, depois toca metrônomo ou acompanhamento. */
export class Conductor {
  readonly beat: number
  private start: number
  private master: GainNode
  private timer: ReturnType<typeof setInterval>
  private nextBeat: number
  private context: AudioContext
  private song: Score
  private backing: Backing
  private shift: number

  constructor(context: AudioContext, song: Score, bpm: number, backing: Backing, shift = 0) {
    this.context = context
    this.song = song
    this.backing = backing
    this.shift = shift
    this.beat = 60 / bpm
    this.master = context.createGain()
    this.master.connect(context.destination)
    this.nextBeat = -song.beatsPerBar
    this.start = context.currentTime + 0.15 + song.beatsPerBar * this.beat
    this.timer = setInterval(() => this.schedule(), 60)
    this.schedule()
  }

  /** Posição em segundos no som que a pessoa está ouvindo; negativa durante a contagem. */
  get position(): number {
    return this.context.currentTime - this.start - (this.context.outputLatency || 0)
  }

  get length(): number {
    return this.song.beats * this.beat
  }

  private schedule() {
    const step = this.song.pulse ?? 1
    const bar = this.song.beatsPerBar
    while (this.start + this.nextBeat * this.beat < this.context.currentTime + AHEAD) {
      const n = this.nextBeat
      this.nextBeat += step
      if (n >= this.song.beats - 0.01) return
      const when = Math.max(this.context.currentTime, this.start + n * this.beat)
      const inBar = ((n % bar) + bar) % bar
      // A contagem sempre soa, senão não dá para saber quando entrar.
      if (n < 0 || this.backing === 'metronome') click(this.context, when, inBar < 0.01, this.master)
      if (n >= 0 && this.backing === 'band') this.strum(n, inBar, when)
    }
  }

  private strum(beat: number, inBar: number, when: number) {
    const chord = this.song.chords.find((c) => beat >= c.start - 0.01 && beat < c.start + c.beats - 0.01)
    if (!chord) return
    const { bass, tones } = chordNotes(chord.name)
    const middle = this.song.beatsPerBar === 4 && inBar === 2
    if (inBar === 0 || beat === chord.start || middle) {
      const fifth = middle && beat !== chord.start ? 7 : 0
      pluck(this.context, bass + fifth + this.shift, { when, seconds: this.beat * 1.6, gain: 0.26, to: this.master })
    } else {
      tones.forEach((t, i) => pluck(this.context, t + this.shift, { when: when + i * 0.012, seconds: this.beat * 0.9, gain: 0.07, to: this.master }))
    }
  }

  stop() {
    clearInterval(this.timer)
    this.master.disconnect()
  }
}
