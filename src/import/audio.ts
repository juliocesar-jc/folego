import { ImportError } from './tune.ts'

const MAX_BYTES = 80 * 1024 * 1024
/** Quatro minutos já é uma música inteira; mais do que isso só faz esperar. */
export const MAX_SECONDS = 240
/** Taxa em que o motor trabalha: pedir direto nela poupa memória do celular. */
const RATE = 24000

/** Reconhece áudio pelos primeiros bytes: WAV, MP3, M4A, OGG, FLAC, WebM e AIFF. */
export function isAudio(head: Uint8Array): boolean {
  const text = String.fromCharCode(...head.subarray(0, 12))
  return (text.startsWith('RIFF') && text.slice(8) === 'WAVE') || text.startsWith('ID3') || text.startsWith('OggS') || text.startsWith('fLaC')
    || text.slice(4, 8) === 'ftyp' || (text.startsWith('FORM') && text.slice(8, 11) === 'AIF')
    || (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3)
    || (head[0] === 0xff && (head[1]! & 0xe0) === 0xe0)
}

export const looksLikeAudio = async (file: File) => isAudio(new Uint8Array(await file.slice(0, 12).arrayBuffer()))

/** Abre o áudio no próprio aparelho e junta os canais em um só. */
export async function decode(file: File): Promise<{ samples: Float32Array<ArrayBuffer>; rate: number; cut: boolean }> {
  if (file.size > MAX_BYTES) throw new ImportError('Este áudio é grande demais. O limite é 80 MB.')
  let sound: AudioBuffer
  try {
    sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer())
  } catch {
    throw new ImportError('O navegador não conseguiu abrir este áudio. Tente em MP3 ou WAV.')
  }
  const size = Math.min(sound.length, MAX_SECONDS * sound.sampleRate)
  const samples = new Float32Array(size)
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const channel = sound.getChannelData(c)
    for (let i = 0; i < size; i++) samples[i]! += channel[i]! / sound.numberOfChannels
  }
  return { samples, rate: sound.sampleRate, cut: sound.length > size }
}
