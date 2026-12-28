import { soundsReady } from './bank.ts'

let context: AudioContext | null = null

/** Um só contexto de áudio para o app inteiro. Chame a partir de um toque na tela. */
export async function getAudio(): Promise<AudioContext> {
  context ??= new AudioContext({ latencyHint: 'interactive' })
  if (context.state !== 'running') await context.resume()
  await soundsReady()
  return context
}
