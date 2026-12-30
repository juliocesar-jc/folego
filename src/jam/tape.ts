import { latencyOf } from '../audio/context.ts'

/** Grava a pessoa junto com a banda, só na memória do aparelho. Nada é enviado nem guardado sem ela pedir. */
export class Tape {
  private recorder: MediaRecorder
  private chunks: Blob[] = []
  private nodes: AudioNode[]

  /**
   * De fone, o microfone não ouve a banda: as duas entram na mistura, com a banda atrasada o mesmo tanto que
   * o som leva até o ouvido e de volta. Sem fone, ela já está no microfone.
   */
  constructor(context: AudioContext, input: MediaStream, band: AudioNode | null, lag: number) {
    const mix = context.createMediaStreamDestination()
    const mic = context.createMediaStreamSource(input)
    mic.connect(mix)
    this.nodes = [mic]
    if (band) {
      const late = context.createDelay(1)
      late.delayTime.value = Math.max(0, Math.min(0.9, latencyOf(context) + Math.min(0.2, context.baseLatency || 0) + Math.max(0, lag)))
      const soft = context.createGain()
      soft.gain.value = 0.7
      band.connect(soft).connect(late).connect(mix)
      this.nodes.push(soft, late)
      this.unplug = () => band.disconnect(soft)
    }
    this.recorder = new MediaRecorder(mix.stream)
    this.recorder.addEventListener('dataavailable', (e) => this.chunks.push(e.data))
    this.recorder.start()
  }

  private unplug = () => {}

  static get possible() {
    return typeof MediaRecorder !== 'undefined'
  }

  stop(): Promise<Blob> {
    return new Promise((ok) => {
      this.recorder.addEventListener('stop', () => {
        this.unplug()
        this.nodes.forEach((n) => n.disconnect())
        ok(new Blob(this.chunks, { type: this.recorder.mimeType }))
      }, { once: true })
      if (this.recorder.state === 'inactive') ok(new Blob(this.chunks))
      else this.recorder.stop()
    })
  }
}

const EXTENSION: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' }
export function download(audio: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(audio)
  link.download = `${name}.${EXTENSION[audio.type.split(';')[0]!] ?? 'audio'}`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
