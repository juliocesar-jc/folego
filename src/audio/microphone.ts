import type { Instrument } from '../music/instrument.ts'
import { getAudio } from './context.ts'
import { Listener, rms, WINDOW, type Reading } from './listener.ts'

export type MicProblem = 'denied' | 'missing' | 'insecure' | 'busy'

export class MicError extends Error {
  problem: MicProblem
  constructor(problem: MicProblem) {
    super(problem)
    this.problem = problem
  }
}

export class Microphone {
  noise = 0
  readonly sampleRate: number
  readonly context: AudioContext
  private analyser: AnalyserNode
  private stream: MediaStream
  private buffer = new Float32Array(WINDOW)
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
    this.recorder = context.createAnalyser()
    this.recorder.fftSize = 32768
    const source = context.createMediaStreamSource(stream)
    source.connect(this.analyser)
    source.connect(this.recorder)
  }

  static async open(): Promise<Microphone> {
    if (!navigator.mediaDevices?.getUserMedia) throw new MicError('insecure')
    let stream: MediaStream
    try {
      // Os filtros de voz do celular tratam nota longa como ruído e a apagam.
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      })
    } catch (e) {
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
    this.stream.getAudioTracks()[0]?.addEventListener('ended', callback)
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

  listen(inst: Instrument, onReading: (r: Reading) => void): () => void {
    const listener = new Listener(inst, this.noise)
    let frame = 0
    const loop = () => {
      const now = performance.now()
      if (now < this.mutedUntil) this.buffer.fill(0)
      else this.analyser.getFloatTimeDomainData(this.buffer)
      const reading = listener.push(this.buffer, this.sampleRate, now)
      if (this.keepSounds && reading.heard.kind !== 'silence' && now - this.lastSnap > 300) {
        this.lastSnap = now
        this.lastSound = this.snapshot()
      }
      onReading(reading)
      frame = requestAnimationFrame(loop)
    }
    const wake = () => document.visibilityState === 'visible' && void this.context.resume()
    document.addEventListener('visibilitychange', wake)
    loop()
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', wake)
    }
  }
}
