import { report } from '../errors.ts'
import type { Instrument } from '../music/instrument.ts'
import { getAudio, isHeld, soundFor } from './context.ts'
import { CHORD_WINDOW } from './chord.ts'
import { Leak } from './leak.ts'
import { loudness } from './volume.ts'
import { Listener, rms, WINDOW, type Reading, type Wanted } from './listener.ts'

export type MicProblem = 'denied' | 'missing' | 'insecure' | 'busy'

export class MicError extends Error {
  problem: MicProblem
  constructor(problem: MicProblem) {
    super(problem)
    this.problem = problem
  }
}

let deafUntil = 0
/** O app vai fazer um som: nenhum microfone aberto escuta até ele acabar. */
export function deafen(ms: number) {
  deafUntil = Math.max(deafUntil, performance.now() + ms)
}

export class Microphone {
  noise = 0
  readonly sampleRate: number
  readonly context: AudioContext
  private analyser: AnalyserNode
  private stream: MediaStream
  private buffer = new Float32Array(WINDOW)
  private wide: AnalyserNode
  private wideBuffer = new Float32Array(CHORD_WINDOW)
  private mutedUntil = 0
  private recorder: AnalyserNode
  private lastSound: Float32Array | null = null
  private lastSnap = 0
  /** Só guarda sons quando a pessoa liga essa opção no teste. */
  keepSounds = false

  private constructor(context: AudioContext, stream: MediaStream) {
    this.context = context
    this.stream = stream
    this.sampleRate = context.sampleRate
    this.analyser = context.createAnalyser()
    this.analyser.fftSize = WINDOW
    this.wide = context.createAnalyser()
    this.wide.fftSize = CHORD_WINDOW
    this.recorder = context.createAnalyser()
    this.recorder.fftSize = 32768
    const source = context.createMediaStreamSource(stream)
    source.connect(this.analyser)
    source.connect(this.wide)
    source.connect(this.recorder)
  }

  static async open(): Promise<Microphone> {
    if (!navigator.mediaDevices?.getUserMedia) throw new MicError('insecure')
    let stream: MediaStream
    soundFor('play-and-record')
    try {
      // Os filtros de voz do celular tratam nota longa como ruído e a apagam.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      })
    } catch (e) {
      soundFor('playback')
      const name = e instanceof DOMException ? e.name : ''
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new MicError('denied')
      if (name === 'NotFoundError' || name === 'OverconstrainedError') throw new MicError('missing')
      throw new MicError('busy')
    }
    const context = await getAudio()
    return new Microphone(context, stream)
  }

  get input(): MediaStream {
    return this.stream
  }

  get alive() {
    return this.stream.getAudioTracks().some((t) => t.readyState === 'live')
  }

  onLost(callback: () => void) {
    this.stream.getAudioTracks()[0]?.addEventListener('ended', () => {
      soundFor('playback')
      callback()
    })
  }

  /** Mede o ruído do ambiente. Usa um valor alto da medição para tolerar variações. */
  async measureNoise(ms = 1600): Promise<number> {
    const levels: number[] = []
    const end = performance.now() + ms
    // O início vem zerado até o buffer encher.
    await new Promise((r) => setTimeout(r, 250))
    while (performance.now() < end) {
      this.analyser.getFloatTimeDomainData(this.buffer)
      levels.push(rms(this.buffer))
      await new Promise((r) => setTimeout(r, 50))
    }
    levels.sort((a, b) => a - b)
    this.noise = levels[Math.floor(levels.length * 0.8)] ?? 0
    return this.noise
  }

  /** Últimos 0,7 s de som. */
  snapshot(): Float32Array {
    const samples = new Float32Array(this.recorder.fftSize)
    this.recorder.getFloatTimeDomainData(samples)
    return samples
  }

  /** Último trecho em que havia som, mesmo que já esteja em silêncio. */
  recentSound(): Float32Array {
    return this.lastSound ?? this.snapshot()
  }

  /** Ignora o microfone enquanto o próprio app toca um som. */
  mute(ms: number) {
    this.mutedUntil = performance.now() + ms
  }

  /**
   * `wanted` diz a cada quadro se há um acorde a conferir.
   * `band` é o que o app toca enquanto a pessoa toca sem fone: sai da caixa, entra aqui e precisa ser descontado.
   */
  listen(inst: Instrument, onReading: (r: Reading) => void, { wanted, band }: { wanted?: () => Wanted | null; band?: AudioNode } = {}): () => void {
    const listener = new Listener(inst, this.noise)
    const tap = band && this.context.createAnalyser()
    const played = new Float32Array(WINDOW)
    if (tap) {
      tap.fftSize = WINDOW
      band.connect(tap)
      listener.leak = new Leak()
    }
    let frame = 0
    let failures = 0
    const loop = () => {
      // Marca o próximo quadro antes: um erro neste não pode calar a escuta até a pessoa sair da tela.
      frame = requestAnimationFrame(loop)
      try {
        hear()
        failures = 0
      } catch (e) {
        if (failures++ === 0) report(e)
      }
    }
    const hear = () => {
      const now = performance.now()
      listener.wanted = wanted?.() ?? null
      const [node, samples] = listener.wanted ? [this.wide, this.wideBuffer] : [this.analyser, this.buffer]
      if (now < Math.max(this.mutedUntil, deafUntil)) samples.fill(0)
      else node.getFloatTimeDomainData(samples)
      if (tap) {
        tap.getFloatTimeDomainData(played)
        listener.leak!.play(played, now, loudness())
      }
      const reading = listener.push(samples, this.sampleRate, now)
      if (this.keepSounds && reading.heard.kind !== 'silence' && now - this.lastSnap > 300) {
        this.lastSnap = now
        this.lastSound = this.snapshot()
      }
      onReading(reading)
    }
    const wake = () => document.visibilityState === 'visible' && !isHeld() && void this.context.resume()
    document.addEventListener('visibilitychange', wake)
    loop()
    return () => {
      cancelAnimationFrame(frame)
      if (tap) band.disconnect(tap)
      document.removeEventListener('visibilitychange', wake)
    }
  }
}
