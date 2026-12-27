import { Listener, WINDOW, type Heard } from '../src/audio/listener.ts'

export const noise = 0.0005

/** Toca o som em janelas de 60 por segundo e devolve as notas que se firmaram. */
export function play(listener: Listener, audio: Float32Array, rate: number, t0 = 0): Heard[] {
  const steady: Heard[] = []
  const padded = new Float32Array(audio.length + WINDOW)
  padded.set(audio, WINDOW)
  for (let end = WINDOW; end <= padded.length; end += Math.round(rate / 60)) {
    const r = listener.push(padded.subarray(end - WINDOW, end), rate, t0 + ((end - WINDOW) / rate) * 1000)
    if (r.steady) steady.push(r.steady)
  }
  return steady
}

