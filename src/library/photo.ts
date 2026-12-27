import type { Plane } from '../omr/image.ts'
import type { ReadBar } from '../omr/read.ts'
import type { Item } from './draft.ts'

/** Lado maior da imagem que o leitor recebe. Mais do que isso só gasta tempo e memória. */
const LONGEST = 2400
const SMALLEST = 1500

export interface Picture {
  canvas: HTMLCanvasElement
  plane: Plane
}

/** Abre a foto já virada como a câmera marcou, com mais voltas de 90 graus se a pessoa pedir. */
export async function openPicture(file: Blob, turns: number): Promise<Picture> {
  const bitmap = await createImageBitmap(file)
  const long = Math.max(bitmap.width, bitmap.height)
  const scale = long > LONGEST ? LONGEST / long : long < SMALLEST ? Math.min(2, SMALLEST / long) : 1
  const [w, h] = [Math.round(bitmap.width * scale), Math.round(bitmap.height * scale)]
  const side = turns % 2 === 1
  const canvas = document.createElement('canvas')
  canvas.width = side ? h : w
  canvas.height = side ? w : h
  const pen = canvas.getContext('2d', { willReadFrequently: true })!
  // Imagem com fundo transparente é papel branco.
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.translate(canvas.width / 2, canvas.height / 2)
  pen.rotate((turns * Math.PI) / 2)
  pen.drawImage(bitmap, -w / 2, -h / 2, w, h)
  bitmap.close()
  const { data } = pen.getImageData(0, 0, canvas.width, canvas.height)
  const d = new Uint8Array(canvas.width * canvas.height)
  for (let i = 0; i < d.length; i++) d[i] = data[i * 4]! * 0.299 + data[i * 4 + 1]! * 0.587 + data[i * 4 + 2]! * 0.114
  return { canvas, plane: { w: canvas.width, h: canvas.height, d } }
}

/** Completa com pausa os compassos curtos, para um erro de leitura não desalinhar o resto da música. */
export function itemsFrom(bars: ReadBar[], beatsPerBar: number): Item[] {
  return bars.flatMap((bar, i) => {
    const items: Item[] = bar.notes.map(({ midi, beats }) => ({ midi, beats }))
    const short = beatsPerBar - bar.total
    if (short < 0.05 || short >= beatsPerBar) return items
    // A anacruse começa no fim do compasso.
    return i === 0 ? [{ midi: null, beats: short }, ...items] : [...items, { midi: null, beats: short }]
  })
}
