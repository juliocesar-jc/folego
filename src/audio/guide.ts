import { voicesOf, type Play } from '../music/instrument.ts'
import type { Chord } from '../music/song.ts'
import { chordNotes } from './conductor.ts'
import { pluck, reedNote } from './synth.ts'

const AHEAD = 0.3

export interface GuideSong {
  notes: (Play & { start: number; beats: number })[]
  beats: number
  beatsPerBar: number
  pulse?: number
  chords: Chord[]
  chordShift: number
}

/** Toca a música de exemplo a partir de qualquer ponto, em qualquer velocidade. A posição é contada em tempos. */
export class Guide {
  private context: AudioContext
  private song: GuideSong
  private master: GainNode | null = null
  private timer: ReturnType<typeof setInterval> | undefined
  private zero = 0
  private beat = 1
  private note = 0
  private step = 0
  private from = 0
  private until = 0
  private band = false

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
    return Math.max(this.from, Math.min(this.until, (this.context.currentTime - this.zero - (this.context.outputLatency || 0)) / this.beat))
  }

  get done(): boolean {
    return this.master !== null && this.position >= this.until - 0.001
  }

  play(from: number, until: number, bpm: number, band: boolean) {
    this.pause()
    Object.assign(this, { from, until, band, beat: 60 / bpm })
    this.master = this.context.createGain()
    this.master.connect(this.context.destination)
    this.zero = this.context.currentTime + 0.12 - from * this.beat
    this.note = this.song.notes.findIndex((n) => n.start >= from - 0.01)
    if (this.note < 0) this.note = this.song.notes.length
    const pulse = this.song.pulse ?? 1
    this.step = Math.ceil(from / pulse - 0.01) * pulse
    this.timer = setInterval(() => this.schedule(), 80)
    this.schedule()
  }

  pause() {
    this.from = this.position
    clearInterval(this.timer)
    this.master?.disconnect()
    this.master = null
  }

  private schedule() {
    const { notes, chords, beatsPerBar, pulse = 1, chordShift } = this.song
    const limit = Math.min(this.until - 0.001, (this.context.currentTime + AHEAD - this.zero) / this.beat)
    for (let n = notes[this.note]; n && n.start < limit; n = notes[++this.note]) {
      const voices = voicesOf(n)
      const seconds = Math.min(n.beats, this.until - n.start) * this.beat
      for (const { midi } of voices) reedNote(this.context, midi, { when: this.zero + n.start * this.beat, seconds: Math.max(0.06, seconds - 0.05), gain: 0.2 / Math.sqrt(voices.length), to: this.master! })
    }
    for (; this.step < limit; this.step += pulse) {
      const chord = this.band && chords.find((c) => this.step >= c.start - 0.01 && this.step < c.start + c.beats - 0.01)
      if (!chord) continue
      const { bass, tones } = chordNotes(chord.name)
      const when = this.zero + this.step * this.beat
      if (this.step % beatsPerBar < 0.01 || Math.abs(this.step - chord.start) < 0.01) pluck(this.context, bass + chordShift, { when, seconds: this.beat * 1.6, gain: 0.2, to: this.master! })
      else tones.forEach((t, i) => pluck(this.context, t + chordShift, { when: when + i * 0.012, seconds: this.beat * 0.9, gain: 0.05, to: this.master! }))
    }
  }
}
