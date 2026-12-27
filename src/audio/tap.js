// Roda na linha de áudio do navegador: junta blocos de 128 amostras e entrega de 1024 em 1024.
class Tap extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Float32Array(1024)
    this.size = 0
  }

  process([input]) {
    const samples = input?.[0]
    if (!samples) return true
    this.block.set(samples, this.size)
    this.size += samples.length
    if (this.size >= this.block.length) {
      // currentTime é o começo deste bloco de 128: volta até a primeira amostra do pacote.
      this.port.postMessage({ block: this.block, at: currentTime - (this.size - samples.length) / sampleRate }, [this.block.buffer])
      this.block = new Float32Array(1024)
      this.size = 0
    }
    return true
  }
}
registerProcessor('tap', Tap)
