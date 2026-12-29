/** A gravação da última melodia escutada, só na memória: não é salva, não sai do aparelho e some ao fechar o app. */
export interface Recording {
  samples: Float32Array
  rate: number
}

let kept: { id: string; recording: Recording } | null = null

export const keepRecording = (id: string, recording: Recording) => { kept = { id, recording } }
export const recordingOf = (id: string): Recording | null => (kept?.id === id ? kept.recording : null)

/** Um pouco antes e depois, para a consoante não sumir. */
const PAD = 0.05
/** Microfone grava baixo: o trecho sobe até perto do volume do instrumento, sem passar de oito vezes. */
const PEAK = 0.7
const LOUDEST = 8

/** O trecho pronto para tocar, já nivelado e sem estalo nas pontas. */
export function clip({ samples, rate }: Recording, [from, to]: [number, number]): Float32Array<ArrayBuffer> {
  const a = Math.max(0, Math.floor((from - PAD) * rate))
  const b = Math.min(samples.length, Math.ceil((to + PAD) * rate))
  const out = Float32Array.from(samples.subarray(a, Math.max(a, b)))
  const peak = out.reduce((top, v) => Math.max(top, Math.abs(v)), 0)
  const gain = peak ? Math.min(LOUDEST, PEAK / peak) : 1
  const fade = Math.max(1, Math.min(out.length >> 1, Math.round(0.012 * rate)))
  for (let i = 0; i < out.length; i++) out[i]! *= gain * Math.min(1, i / fade, (out.length - 1 - i) / fade)
  return out
}
