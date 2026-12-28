import { CanvasTexture, NoColorSpace, SRGBColorSpace } from 'three'
import { holeX } from './harp.ts'

const [W, H] = [2560, 608]
/** Largura e fundo que a tampa cobre no mapa, em centímetros. */
const [WIDE, DEEP] = [10.2, 2.41]

type Paint = (c: CanvasRenderingContext2D) => void

function layer(base: string, ink: string, paint: Paint, part = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = W * part
  canvas.height = H * part
  const c = canvas.getContext('2d')!
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  texture.anisotropy = 8
  // O desenho é sempre nas medidas inteiras.
  c.scale(part, part)
  const draw = () => {
    c.fillStyle = base
    c.fillRect(0, 0, W, H)
    c.fillStyle = ink
    paint(c)
    texture.needsUpdate = true
  }
  draw()
  return { texture, draw }
}

/** Relevo da gravação: a borda de cada letra desce para dentro do aço e pega a luz. */
function slopes(paint: Paint) {
  const [w, h] = [W / 2, H / 2]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const texture = new CanvasTexture(canvas)
  texture.flipY = false
  texture.anisotropy = 8
  const draw = () => {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.filter = 'none'
    c.fillStyle = '#fff'
    c.fillRect(0, 0, w, h)
    c.filter = 'blur(1.1px)'
    c.fillStyle = '#000'
    c.scale(0.5, 0.5)
    paint(c)
    const image = c.getImageData(0, 0, w, h)
    const high = Uint8Array.from({ length: w * h }, (_, i) => image.data[i * 4]!)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const dx = (high[i + (x < w - 1 ? 1 : 0)]! - high[i - (x ? 1 : 0)]!) / 255
        const dy = (high[i + (y < h - 1 ? w : 0)]! - high[i - (y ? w : 0)]!) / 255
        const long = Math.hypot(dx, dy, 0.8)
        image.data.set([128 - (dx / long) * 127, 128 + (dy / long) * 127, 128 + (0.8 / long) * 127, 255], i * 4)
      }
    }
    c.putImageData(image, 0, 0)
    texture.needsUpdate = true
  }
  draw()
  return { texture, draw }
}

/** Gravação da tampa em três mapas: cor, metal e relevo. O fundo das letras é esmalte escuro, rebaixado no aço. */
export function engraving(letter: string, small = false) {
  const cm = W / WIDE
  const x = (hole: number) => W / 2 + holeX(hole) * cm
  const y = (depth: number) => H - depth * (H / DEEP)
  const font = (weight: number, size: number) => `${weight} ${size * cm}px "Archivo Variable", sans-serif`
  const paint: Paint = (c) => {
    c.textAlign = 'center'
    c.fontStretch = 'expanded'
    c.font = font(750, 0.36)
    for (let hole = 1; hole <= 10; hole++) c.fillText(String(hole), x(hole), y(0.36))
    c.font = font(800, 0.5)
    c.fillText('Fôlego', W / 2, y(1.22))
    c.font = font(800, 0.44)
    c.fillText(letter, x(10), y(1.22))
    c.fillRect(W / 2 - 3.05 * cm, y(1.38), 1.8 * cm, 0.045 * cm)
    c.fillRect(W / 2 + 1.25 * cm, y(1.38), 1.8 * cm, 0.045 * cm)
  }
  const color = layer('#eef0f0', '#0d1412', paint, small ? 0.5 : 1)
  color.texture.colorSpace = SRGBColorSpace
  // Metade do tamanho basta: aqui não há contorno fino para ler. Verde é aspereza e azul é metal: aço polido no fundo, esmalte fosco nas letras.
  const metal = layer('rgb(0, 46, 255)', 'rgb(0, 150, 0)', paint, 0.5)
  const relief = slopes(paint)
  metal.texture.colorSpace = relief.texture.colorSpace = NoColorSpace
  const all = [color, metal, relief]
  return {
    color: color.texture, metal: metal.texture, relief: relief.texture,
    // A fonte pode chegar depois do primeiro desenho.
    ready: document.fonts.load(`800 40px "Archivo Variable"`, 'Fô1').then(() => all.forEach((l) => l.draw())),
    dispose: () => all.forEach((l) => l.texture.dispose()),
  }
}

