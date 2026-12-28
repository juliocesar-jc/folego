import { guessOtherHarp, matchFrequency, type Direction, type Harp, type HarpKey, type Match } from '../music/harmonica.ts'
import { matchNote, rangeHz, type Instrument } from '../music/instrument.ts'
import { freqToMidi } from '../music/notes.ts'
import { checkChord } from './chord.ts'
import type { Leak } from './leak.ts'
import { bestVoice, findPeaks, secondVoice, spectrumDb, type Peak, type Voice } from './spectrum.ts'

export const WINDOW = 4096
const VOLUME_WINDOW = 2048
/** Abaixo disto, nenhuma nota explica bem o som. */
const MIN_SCORE = 0.35
/** Um vizinho até este tanto mais fraco (em energia) conta como dois furos; abaixo, é só vazamento. */
const SECOND_RATIO = 0.12

export type Heard =
  | { kind: 'silence' }
  | { kind: 'unclear' }
  | { kind: 'two'; holes: [number, number]; dir: Direction }
  /** Só quando há um acorde pedido. `instead` é outro acorde do exercício que soou no lugar. */
  | { kind: 'chord'; midis: number[]; missing: number[]; extra: number | null; instead?: number[] }
  | Match

/** Acorde que se espera ouvir e os outros do mesmo exercício. */
export interface Wanted {
  chord: number[]
  others: number[][]
}

export interface Reading {
  /** Volume de 0 a 1, para o medidor. */
  level: number
  /** O que aparece na tela, já sem piscadas. */
  heard: Heard
  /** Preenchido uma única vez por nota, quando ela se firma. */
  steady: Heard | null
  /** O volume caiu e voltou: novo ataque, mesmo na mesma nota. */
  attack: boolean
  /** Gaita que combina melhor com o que foi tocado, se não for a escolhida. */
  otherHarp: HarpKey | null
}

const SHOW_MS = 60
const STEADY_MS = 220
/** Por quanto tempo uma leitura diferente é tratada como falha passageira. */
const GLITCH_MS = { silence: 70, unclear: 160, other: 45 }

const keyOf = (h: Heard): string =>
  h.kind === 'chord' ? `chord:${h.midis}:${h.missing}:${h.extra}:${h.instead ?? ''}`
    : h.kind === 'two' ? `two:${h.dir}:${h.holes[0]}` : 'midi' in h ? `${h.kind}:${h.midi}` : h.kind

export function rms(samples: Float32Array): number {
  let sum = 0
  for (const s of samples) sum += s * s
  return Math.sqrt(sum / samples.length)
}

/** Volume mínimo para considerar que há som, a partir do ruído medido no silêncio. */
export const gateFor = (noise: number) => Math.min(Math.max(noise * 2.5, 0.003), 0.03)

export class Listener {
  private current: Heard = { kind: 'silence' }
  private since = 0
  private fired = true
  private shown: Heard = { kind: 'silence' }
  private rival: { key: string; since: number } | null = null
  private peak = 0
  private valley = 0
  private dipped = true
  private lastAttack = 0
  private pitches = new Set<number>()
  private held = { midi: 0, since: 0 }
  private otherHarp: HarpKey | null = null
  private inst: Instrument
  private harp: Harp | null
  private range: [number, number]
  private gate: number
  /** Com um acorde pedido, a pergunta muda de "que nota é?" para "as notas do acorde estão aí?". */
  wanted: Wanted | null = null
  /** Com o som do app saindo pela caixa: apaga a banda antes de procurar a nota. */
  leak: Leak | null = null

  constructor(inst: Instrument, noise: number) {
    this.inst = inst
    this.harp = inst.id === 'gaita' ? inst.harp : null
    this.range = rangeHz(inst)
    this.gate = gateFor(noise)
  }

  /** Classifica uma janela isolada, sem memória. */
  classify(samples: Float32Array, sampleRate: number): { heard: Heard; volume: number; freq?: number } {
    let volume = rms(samples.subarray(samples.length - VOLUME_WINDOW))
    if (volume < this.gate) return { heard: { kind: 'silence' }, volume }

    const binHz = sampleRate / samples.length
    const db = spectrumDb(samples)
    const peaks = findPeaks(this.leak?.clean(db, sampleRate) ?? db, sampleRate)
    if (this.leak) {
      if (!this.leak.mine) return { heard: { kind: 'silence' }, volume: 0 }
      // Só a parte da pessoa conta como ataque: a batida da banda não corta a nota em duas.
      volume *= Math.sqrt(this.leak.share)
    }
    if (this.wanted) return { heard: this.chord(this.wanted, peaks, binHz), volume }
    const voice = bestVoice(peaks, binHz, this.range)
    if (!voice || voice.score < MIN_SCORE) {
      // Dois furos com a mesma força dividem o som: nenhum explica tudo sozinho.
      return { heard: (voice && this.pair(voice, secondVoice(voice, peaks, binHz))) ?? { kind: 'unclear' }, volume }
    }
    const heard = this.pair(voice, secondVoice(voice, peaks, binHz)) ?? matchNote(this.inst, voice.freq)
    return { heard: heard ?? { kind: 'unclear' }, volume, freq: heard?.kind === 'two' ? undefined : voice.freq }
  }

  private chord({ chord, others }: Wanted, peaks: Peak[], binHz: number): Heard {
    const { heard, missing, extra } = checkChord(peaks, chord, binHz, this.range)
    if (!missing.length && extra === null) return { kind: 'chord', midis: heard, missing, extra }
    const instead = others.find((o) => {
      const c = checkChord(peaks, o, binHz, this.range)
      return !c.missing.length && c.extra === null
    })
    if (instead) return { kind: 'chord', midis: instead, missing, extra: null, instead }
    return heard.length ? { kind: 'chord', midis: heard, missing, extra } : { kind: 'unclear' }
  }

  /** O som precisa cair pela metade e voltar a crescer: só variar de volume não é ataque. */
  private hasAttack(volume: number, now: number): boolean {
    this.peak = Math.max(this.peak, volume)
    if (volume < this.peak * 0.5) this.dipped = true
    this.valley = this.dipped ? Math.min(this.valley, volume) : volume
    if (!this.dipped || volume < this.gate || volume < this.valley * 1.6 || now - this.lastAttack < 120) return false
    this.lastAttack = now
    this.dipped = false
    this.peak = volume
    return true
  }

  /** Anota as alturas sustentadas, inclusive as que não existem nesta gaita. */
  private remember(freq: number | undefined, now: number) {
    if (!this.harp) return
    const exact = freq ? freqToMidi(freq) : 0
    const midi = Math.round(exact)
    if (!freq || midi !== this.held.midi || Math.abs(exact - midi) > 0.35) {
      this.held = { midi, since: now }
    } else if (now - this.held.since >= STEADY_MS && !this.pitches.has(midi)) {
      this.pitches.add(midi)
      this.otherHarp = guessOtherHarp(this.harp.key, this.pitches)
    }
  }

  private pair(a: Voice, b: Voice | null): Heard | null {
    if (!this.harp || !b || b.energy < a.energy * SECOND_RATIO) return null
    const [first, second] = [matchFrequency(this.harp, a.freq), matchFrequency(this.harp, b.freq)]
    if (first?.kind !== 'note' || second?.kind !== 'note') return null
    for (const x of first.notes) {
      for (const y of second.notes) {
        if (x.dir === y.dir && Math.abs(x.hole - y.hole) === 1) {
          return { kind: 'two', holes: [Math.min(x.hole, y.hole), Math.max(x.hole, y.hole)], dir: x.dir }
        }
      }
    }
    return null
  }

  push(samples: Float32Array, sampleRate: number, now: number): Reading {
    const { heard, volume, freq } = this.classify(samples, sampleRate)
    this.remember(freq, now)
    const attack = this.hasAttack(volume, now)
    const level = Math.min(1, Math.max(0, (20 * Math.log10(volume / this.gate) + 6) / 40))
    return { level, attack, ...this.track(heard, now), otherHarp: this.otherHarp }
  }

  /** Junta leituras seguidas, ignora falhas curtas e avisa quando a nota se firma. */
  track(heard: Heard, now: number): Pick<Reading, 'heard' | 'steady'> {
    const key = keyOf(heard)
    if (key === keyOf(this.current)) {
      this.current = heard
      this.rival = null
    } else {
      if (this.rival?.key !== key) this.rival = { key, since: now }
      const patience = heard.kind === 'silence' || heard.kind === 'unclear' ? GLITCH_MS[heard.kind] : GLITCH_MS.other
      if (now - this.rival.since >= patience) {
        this.current = heard
        this.since = this.rival.since
        this.fired = false
        this.rival = null
      }
    }
    if (now - this.since >= SHOW_MS) this.shown = this.current

    const sounding = this.current.kind !== 'silence' && this.current.kind !== 'unclear'
    if (sounding && !this.rival && !this.fired && now - this.since >= STEADY_MS) {
      this.fired = true
      return { heard: this.shown, steady: this.current }
    }
    return { heard: this.shown, steady: null }
  }
}
