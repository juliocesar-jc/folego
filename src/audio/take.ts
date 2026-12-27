import tapUrl from './tap.js?url&no-inline'

const loaded = new WeakSet<BaseAudioContext>()

/** Uma gravação em memória, só enquanto a tela está aberta. Nada vai para disco nem para a rede. */
export class Take {
  /** Hora do contexto de áudio em que a primeira amostra entrou. */
  startedAt = 0
  size = 0
  readonly rate: number
  private blocks: Float32Array[] = []
  private source: MediaStreamAudioSourceNode
  private node: AudioWorkletNode

  private constructor(context: AudioContext, stream: MediaStream) {
    this.rate = context.sampleRate
    this.source = context.createMediaStreamSource(stream)
    this.node = new AudioWorkletNode(context, 'tap', { numberOfOutputs: 1 })
    this.node.port.onmessage = ({ data: { block, at } }: MessageEvent<{ block: Float32Array; at: number }>) => {
      if (!this.blocks.length) this.startedAt = at
      this.blocks.push(block)
      this.size += block.length
    }
    this.source.connect(this.node)
    // Sem ligação com a saída, alguns navegadores não chamam o nó. Ele só devolve silêncio.
    this.node.connect(context.destination)
  }

  static async start(context: AudioContext, stream: MediaStream): Promise<Take> {
    if (!loaded.has(context)) {
      await context.audioWorklet.addModule(tapUrl)
      loaded.add(context)
    }
    return new Take(context, stream)
  }

  get seconds() {
    return this.size / this.rate
  }

  /** As últimas amostras, para o desenho ao vivo. */
  tail(count: number): Float32Array | null {
    if (this.size < count) return null
    const out = new Float32Array(count)
    let left = count
    for (let i = this.blocks.length - 1; i >= 0 && left > 0; i--) {
      const block = this.blocks[i]!
      const part = block.subarray(Math.max(0, block.length - left))
      left -= part.length
      out.set(part, left)
    }
    return out
  }

  stop(): Float32Array<ArrayBuffer> {
    this.source.disconnect()
    this.node.disconnect()
    this.node.port.onmessage = null
    const all = new Float32Array(this.size)
    let at = 0
    for (const b of this.blocks) {
      all.set(b, at)
      at += b.length
    }
    return all
  }
}
