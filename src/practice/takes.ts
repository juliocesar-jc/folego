/** Duas gravações na mesma linha do tempo. Fora do React: quem manda no tempo é o relógio do áudio. */
import { latencyOf } from '../audio/context.ts'
import { exit } from '../audio/volume.ts'

/** Trecho que se ouve antes da primeira nota, para o começo não vir cortado. */
export const RUN_UP = 0.4
const FADE = 0.03
/** Volume médio para onde as duas vão: comparar com volumes diferentes engana o ouvido, que prefere a mais alta. */
const LEVEL = 0.11

export interface Take {
  sound: AudioBuffer
  /** Segundo da gravação em que a música começa. */
  lead: number
  gain: number
}

/** A mistura em mono, sem copiar quando já é um canal só. */
function mono(sound: AudioBuffer): Float32Array {
  const first = sound.getChannelData(0)
  if (sound.numberOfChannels === 1) return first
  const second = sound.getChannelData(1)
  return first.map((v, i) => (v + second[i]!) / 2)
}

/** Volume que deixa a gravação na altura da outra, sem estourar os picos. */
export function gainFor(samples: Float32Array): number {
  let peak = 0
  const blocks: number[] = []
  for (let from = 0; from < samples.length; from += 4096) {
    let sum = 0
    const to = Math.min(samples.length, from + 4096)
    for (let i = from; i < to; i++) {
      sum += samples[i]! ** 2
      peak = Math.max(peak, Math.abs(samples[i]!))
    }
    blocks.push(sum / (to - from))
  }
  // Só a parte com som conta: pausas longas fariam a gravação parecer baixa.
  const loud = blocks.toSorted((a, b) => b - a).slice(0, Math.max(1, Math.ceil(blocks.length / 2)))
  const level = Math.sqrt(loud.reduce((n, v) => n + v, 0) / loud.length)
  return level < 1e-4 ? 1 : Math.min(12, LEVEL / level, 0.95 / peak)
}

/** A gravação já desenhada: o pico de cada fatia, de 0 a 1, entre dois instantes da música. */
export function wave(samples: Float32Array, rate: number, from: number, to: number, count: number, gain = 1): number[] {
  const size = ((to - from) * rate) / count
  return Array.from({ length: count }, (_, k) => {
    const start = Math.max(0, Math.floor(from * rate + k * size))
    const end = Math.min(samples.length, Math.floor(from * rate + (k + 1) * size))
    let peak = 0
    for (let i = start; i < end; i++) peak = Math.max(peak, Math.abs(samples[i]!))
    return Math.min(1, peak * gain)
  })
}

export async function openTake(context: BaseAudioContext, audio: Blob, lead: number): Promise<Take & { samples: Float32Array }> {
  const sound = await context.decodeAudioData(await audio.arrayBuffer())
  const samples = mono(sound)
  return { sound, samples, lead, gain: gainFor(samples) }
}

/** Toca todas juntas e deixa ouvir uma: trocar é só abrir um volume e fechar o outro. */
export class Together {
  private context: AudioContext
  private takes: Take[]
  private playing: { source: AudioBufferSourceNode; volume: GainNode }[] = []
  private zero = 0
  private from = -RUN_UP
  readonly length: number

  constructor(context: AudioContext, takes: Take[], length: number) {
    this.context = context
    this.takes = takes
    this.length = length
  }

  get running(): boolean {
    return this.playing.length > 0
  }

  /** Onde a música está, em segundos desde a primeira nota. */
  get position(): number {
    if (!this.running) return this.from
    return Math.max(this.from, Math.min(this.length, this.context.currentTime - this.zero - latencyOf(this.context)))
  }

  get done(): boolean {
    return this.running && this.position >= this.length - 0.01
  }

  play(from: number, heard: number) {
    this.pause()
    this.from = Math.max(-RUN_UP, from)
    const start = this.context.currentTime + 0.06
    this.zero = start - this.from
    this.playing = this.takes.map((t, i) => {
      const source = this.context.createBufferSource()
      source.buffer = t.sound
      const volume = this.context.createGain()
      volume.gain.value = i === heard ? t.gain : 0
      source.connect(volume).connect(exit(this.context))
      const at = t.lead + this.from
      // Gravação que começou tarde demais entra no lugar dela, e não adiantada.
      if (at >= 0) source.start(start, at)
      else source.start(start - at)
      return { source, volume }
    })
  }

  hear(which: number) {
    const now = this.context.currentTime
    this.playing.forEach(({ volume }, i) => {
      volume.gain.cancelScheduledValues(now)
      volume.gain.setTargetAtTime(i === which ? this.takes[i]!.gain : 0, now, FADE / 3)
    })
  }

  pause() {
    this.from = this.position
    for (const { source, volume } of this.playing) {
      source.stop()
      volume.disconnect()
    }
    this.playing = []
  }
}
