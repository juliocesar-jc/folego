import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { plane, sample, type Plane } from '../../src/omr/image.ts'

/** Página guardada em tons de cinza: largura e altura nos 8 primeiros bytes. */
export function page(name: string): Plane {
  const b = gunzipSync(readFileSync(new URL(`${name}.gray.gz`, import.meta.url)))
  return { w: b.readUInt32LE(0), h: b.readUInt32LE(4), d: new Uint8Array(b.subarray(8)) }
}

export interface Shot {
  degrees?: number
  /** O quanto a parte de baixo da folha está mais perto da câmera. */
  tilt?: number
  bend?: number
  shade?: number
  noise?: number
}

/** Imita uma foto de celular: folha torta, curva, com sombra, fora de foco e com ruído. */
export function shoot(p: Plane, { degrees = 0, tilt = 0, bend = 0, shade = 0, noise = 0 }: Shot): Plane {
  let seed = 1
  const random = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
  const o = plane(p.w + 160, p.h + 160)
  const angle = (degrees * Math.PI) / 180
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const inside = (x: number, y: number) => (x < 1 || y < 1 || x > p.w - 2 || y > p.h - 2 ? 255 : sample(p, x, y))
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const [u, v] = [x / o.w - 0.5, y / o.h - 0.5]
    const X = u * (1 + tilt * v) * o.w
    const Y = (v + tilt * v * v * 0.5) * o.h + bend * p.w * Math.sin((u + 0.5) * Math.PI)
    const paper = 1 - shade * (0.5 + u * 0.6 + v * 0.5)
    const [sx, sy] = [X * c - Y * s + p.w / 2, X * s + Y * c + p.h / 2]
    // Quatro pontos vizinhos fazem o desfoque.
    const ink = (inside(sx - 1, sy - 1) + inside(sx + 1, sy - 1) + inside(sx - 1, sy + 1) + inside(sx + 1, sy + 1)) / 4
    o.d[y * o.w + x] = Math.max(0, Math.min(255, (ink * 0.8 + 40) * paper * 0.95 + noise * (random() + random() + random() + random() - 2)))
  }
  return o
}
