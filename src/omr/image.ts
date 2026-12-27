/** Imagem em um canal. Na entrada, 0 é preto; depois de `inkOf`, 255 é tinta. */
export interface Plane {
  w: number
  h: number
  d: Uint8Array
}

export const plane = (w: number, h: number): Plane => ({ w, h, d: new Uint8Array(w * h) })

/** Valor entre pixels. Fora da folha é papel. */
export function sample({ w, h, d }: Plane, x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) return 0
  const fx = x - x0
  const fy = y - y0
  const i = y0 * w + x0
  return (d[i]! * (1 - fx) + d[i + 1]! * fx) * (1 - fy) + (d[i + w]! * (1 - fx) + d[i + w + 1]! * fx) * fy
}

/**
 * Tira sombra e papel amarelado: cada região é comparada com o próprio papel em volta.
 * Devolve quanto de tinta há em cada ponto.
 */
export function inkOf({ w, h, d }: Plane): Plane {
  const size = Math.max(12, Math.round(Math.min(w, h) / 40))
  const cols = Math.ceil(w / size) + 1
  const rows = Math.ceil(h / size) + 1
  const paper = new Float32Array(cols * rows)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const count = new Uint16Array(64)
    let total = 0
    for (let y = Math.max(0, (r - 1) * size); y < Math.min(h, (r + 1) * size); y += 2) for (let x = Math.max(0, (c - 1) * size); x < Math.min(w, (c + 1) * size); x += 2) {
      count[d[y * w + x]! >> 2]!++
      total++
    }
    let left = total * 0.2
    let bin = 63
    while (bin > 0 && (left -= count[bin]!) > 0) bin--
    paper[r * cols + c] = Math.max(16, bin * 4 + 2)
  }
  const out = plane(w, h)
  const dark = new Uint32Array(256)
  for (let y = 0; y < h; y++) {
    const gy = y / size
    const r = Math.floor(gy)
    const fy = gy - r
    for (let x = 0; x < w; x++) {
      const gx = x / size
      const c = Math.floor(gx)
      const fx = gx - c
      const i = r * cols + c
      const local = (paper[i]! * (1 - fx) + paper[i + 1]! * fx) * (1 - fy) + (paper[i + cols]! * (1 - fx) + paper[i + cols + 1]! * fx) * fy
      const ink = Math.max(0, Math.min(255, 255 - (d[y * w + x]! * 255) / local))
      out.d[y * w + x] = ink
      dark[Math.round(ink)]!++
    }
  }
  // A tinta mais escura da folha vira 255, para caneta clara e cópia fraca lerem igual.
  let left = w * h * 0.005
  let top = 255
  while (top > 60 && (left -= dark[top]!) > 0) top--
  for (let i = 0; i < out.d.length; i++) out.d[i] = Math.min(255, (out.d[i]! * 255) / top)
  return out
}

/** Realça o que é fino: foto fora de foco deixa linha e haste cinza, mas elas continuam mais escuras que a volta. */
export function sharpen({ w, h, d }: Plane, radius: number, gain: number): Plane {
  const out = plane(w, h)
  const sums = new Float32Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += d[y * w + x]!
      sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1]! + row
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [a, b, c, e] = [Math.max(0, x - radius), Math.max(0, y - radius), Math.min(w, x + radius + 1), Math.min(h, y + radius + 1)]
    const mean = (sums[e * (w + 1) + c]! - sums[b * (w + 1) + c]! - sums[e * (w + 1) + a]! + sums[b * (w + 1) + a]!) / ((c - a) * (e - b))
    const v = d[y * w + x]!
    out.d[y * w + x] = Math.max(0, Math.min(255, v + gain * (v - mean)))
  }
  return out
}

/** Gira em volta do centro. Ângulo em radianos, com a folha crescendo para caber. */
export function rotate(p: Plane, angle: number): Plane & { back: (x: number, y: number) => [number, number] } {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const w = Math.ceil(p.w * Math.abs(cos) + p.h * Math.abs(sin))
  const h = Math.ceil(p.w * Math.abs(sin) + p.h * Math.abs(cos))
  const out = plane(w, h)
  const back = (x: number, y: number): [number, number] => {
    const dx = x - w / 2
    const dy = y - h / 2
    return [p.w / 2 + dx * cos - dy * sin, p.h / 2 + dx * sin + dy * cos]
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [sx, sy] = back(x, y)
    out.d[y * w + x] = sample(p, sx, sy)
  }
  return { ...out, back }
}

export interface Blob {
  x0: number
  y0: number
  x1: number
  y1: number
  area: number
  cx: number
  cy: number
  id: number
}

/** Manchas ligadas, também na diagonal. `label` diz a qual mancha cada ponto pertence. */
export function blobs(on: Uint8Array, w: number, h: number): { list: Blob[]; label: Int32Array } {
  const label = new Int32Array(w * h)
  const list: Blob[] = []
  const stack: number[] = []
  for (let start = 0; start < on.length; start++) {
    if (!on[start] || label[start]) continue
    const id = list.length + 1
    const b: Blob = { x0: w, y0: h, x1: 0, y1: 0, area: 0, cx: 0, cy: 0, id }
    label[start] = id
    stack.push(start)
    while (stack.length) {
      const i = stack.pop()!
      const x = i % w
      const y = (i - x) / w
      b.area++
      b.cx += x
      b.cy += y
      b.x0 = Math.min(b.x0, x)
      b.x1 = Math.max(b.x1, x)
      b.y0 = Math.min(b.y0, y)
      b.y1 = Math.max(b.y1, y)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const n = ny * w + nx
        if (on[n] && !label[n]) {
          label[n] = id
          stack.push(n)
        }
      }
    }
    b.cx /= b.area
    b.cy /= b.area
    list.push(b)
  }
  return { list, label }
}

/** Encolhe e cresce com um disco: some tudo que é mais fino que ele. */
export function open(on: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const disc: number[] = []
  const r = Math.floor(radius)
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= radius * radius) disc.push(y * w + x)
  const core = new Uint8Array(on.length)
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
    const i = y * w + x
    if (on[i] && disc.every((o) => on[i + o])) core[i] = 1
  }
  const out = new Uint8Array(on.length)
  for (let i = 0; i < core.length; i++) if (core[i]) for (const o of disc) out[i + o] = 1
  return out
}
