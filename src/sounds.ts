/** Trechos do teste guiado, só na memória: somem ao fechar o app, a menos que a pessoa baixe. */
export interface Sound {
  harp: string
  asked: string
  heard: string
  sampleRate: number
  samples: Float32Array
}

const LIMIT = 200
const sounds: Sound[] = []

export function keepSound(sound: Sound) {
  sounds.push(sound)
  if (sounds.length > LIMIT) sounds.shift()
}

export const soundCount = () => sounds.length

function toBase64(samples: Float32Array): string {
  const pcm = Int16Array.from(samples, (v) => Math.max(-1, Math.min(1, v)) * 32767)
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

export function downloadSounds() {
  const file = new Blob(
    [JSON.stringify(sounds.map(({ samples, ...rest }) => ({ ...rest, pcm16: toBase64(samples) })))],
    { type: 'application/json' },
  )
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'folego-sons.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}
