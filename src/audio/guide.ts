import { voicesOf, type Play } from '../music/instrument.ts'
import { backingOf, playBand, type BandNote, type Score } from './band.ts'
import { latencyOf } from './context.ts'
import { fadeOut, room } from './room.ts'
import { reedNote } from './synth.ts'

const AHEAD = 0.3

export interface GuideSong extends Score {
  notes: (Play & { start: number; beats: number })[]
  chordShift: number
}

export interface Mix {
  melody: number
  band: number
}

/** Toca a música de exemplo a partir de qualquer ponto, em qualquer velocidade. A posição é contada em tempos. */
export class Guide {
  private context: AudioContext
  private song: GuideSong
  private master: GainNode | null = null
  private melody: GainNode | null = null
  private backing: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private zero = 0
  private beat = 1
  private note = 0
  private step = 0
  private from = 0
  private until = 0
  private band: BandNote[] = []
  private levels: Mix = { melody: 1, band: 1 }

  constructor(context: AudioContext, song: GuideSong) {
    this.context = context
    this.song = song
  }

  get playing(): boolean {
    return this.master !== null
  }

  /** Onde a música está no som que a pessoa ouve. */
  get position(): number {
    if (!this.master) return this.from
    return Math.max(this.from, Math.min(this.until, (this.context.currentTime - this.zero - latencyOf(this.context)) / this.beat))
  }

  get done(): boolean {
    return this.master !== null && this.position >= this.until - 0.001
  }

  /** Volume da melodia e da banda, de 0 a 1. Vale na hora, com a música andando. */
  mix(levels: Mix) {
    this.levels = levels
    this.melody?.gain.setTargetAtTime(levels.melody, this.context.currentTime, 0.03)
    this.backing?.gain.setTargetAtTime(levels.band, this.context.currentTime, 0.03)
  }

  play(from: number, until: number, bpm: number, band: boolean) {
    this.pause()
    Object.assign(this, { from, until, beat: 60 / bpm })
    this.band = backingOf(this.song, band, this.song.chordShift)
    const { context } = this
    this.master = context.createGain()
    this.master.connect(room(context))
    this.melody = context.createGain()
    this.melody.gain.value = this.levels.melody
    this.melody.connect(this.master)
    this.backing = context.createGain()
    this.backing.gain.value = this.levels.band
    this.backing.connect(this.master)
    this.zero = context.currentTime + 0.12 - from * this.beat
    const first = (list: number[]) => {
      const i = list.findIndex((at) => at >= from - 0.01)
      return i < 0 ? list.length : i
    }
    this.note = first(this.song.notes.map((n) => n.start))
    this.step = first(this.band.map((n) => n.at))
    this.timer = setInterval(() => this.schedule(), 80)
    this.schedule()
  }

  pause() {
    this.from = this.position
    clearInterval(this.timer)
    if (this.master) fadeOut(this.context, this.master)
    this.master = null
  }

  private schedule() {
    const { notes, beatsPerBar } = this.song
    const limit = Math.min(this.until - 0.001, (this.context.currentTime + AHEAD - this.zero) / this.beat)
    for (let n = notes[this.note]; n && n.start < limit; n = notes[++this.note]) {
      const voices = voicesOf(n)
      const seconds = Math.min(n.beats, this.until - n.start) * this.beat
      // A cabeça do compasso pesa um pouco mais: é o que faz a frase andar.
      const accent = n.start % beatsPerBar < 0.01 ? 1.06 : n.start % 1 < 0.01 ? 0.98 : 0.9
      for (const v of voices) {
        const bend = v.spot?.bend
        reedNote(this.context, v.midi, {
          when: this.zero + n.start * this.beat, seconds: Math.max(0.06, seconds - 0.05),
          gain: (0.2 * accent) / Math.sqrt(voices.length), to: this.melody!, ...(bend ? { bend } : {}),
        })
      }
    }
    for (let n = this.band[this.step]; n && n.at < limit; n = this.band[++this.step]) playBand(this.context, n, this.zero + n.at * this.beat, this.beat, this.backing!)
  }
}
