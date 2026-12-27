import {
  BackSide, BufferGeometry, CanvasTexture, Color, ExtrudeGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, BoxGeometry, Path,
  PMREMGenerator, Scene, Shape, SRGBColorSpace, type Texture, type WebGLRenderer,
} from 'three'

/**
 * Medidas da gaita, em centímetros: as mesmas de scripts/arte/blender/gaita.py. A frente (furos) olha para +z.
 * `plate` é a espessura do latão, `cover` a altura da tampa acima dele e `mouth` a altura do furo.
 */
export const HARP = { width: 10.2, depth: 2.7, comb: 0.66, plate: 0.1, cover: 0.62, step: 0.76, hole: 0.52, mouth: 0.5 }
const FRONT = HARP.depth / 2
export const holeX = (hole: number) => (hole - 5.5) * HARP.step

/** Retângulo de cantos redondos, centrado. */
export function roundRect<T extends Path>(path: T, w: number, h: number, r: number, cx = 0, cy = 0): T {
  const [x, y] = [cx - w / 2, cy - h / 2]
  path.moveTo(x + r, y)
  path.lineTo(x + w - r, y)
  path.quadraticCurveTo(x + w, y, x + w, y + r)
  path.lineTo(x + w, y + h - r)
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  path.lineTo(x + r, y + h)
  path.quadraticCurveTo(x, y + h, x, y + h - r)
  path.lineTo(x, y + r)
  path.quadraticCurveTo(x, y, x + r, y)
  return path
}

/** Corpo da gaita com os dez furos abertos de verdade. */
export function combGeometry(): BufferGeometry {
  const face = roundRect(new Shape(), HARP.width, HARP.comb, 0.14)
  for (let hole = 1; hole <= 10; hole++) face.holes.push(roundRect(new Path(), HARP.hole, 0.44, 0.06, holeX(hole)))
  const g = new ExtrudeGeometry(face, { depth: HARP.depth - 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 6 })
  g.translate(0, 0, -FRONT + 0.06)
  return g
}

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (t: number) => Math.max(0, Math.min(1, t))

/** Altura da tampa estampada: aba plana nas pontas, subida curva na frente e crista perto do meio. */
function coverHeight(x: number, v: number): number {
  const rise = 1 - (1 - clamp(v / 0.6)) ** 2.3
  const fall = 1 - 0.16 * clamp((v - 0.6) / 0.4) ** 2
  const ends = ease(clamp((HARP.width / 2 - 0.42 - Math.abs(x)) / 0.72))
  return HARP.cover * rise * fall * ends + 0.02
}

export function coverGeometry(): BufferGeometry {
  const [cols, rows] = [150, 34]
  const [w, z0, z1] = [HARP.width - 0.24, FRONT - 0.26, -FRONT + 0.05]
  // A gravação segue o comprimento da curva, para os números não esticarem.
  const length = [0]
  for (let r = 1; r <= rows; r++) {
    const [a, b] = [(r - 1) / rows, r / rows]
    length.push(length[r - 1]! + Math.hypot(coverHeight(0, b) - coverHeight(0, a), (z1 - z0) / rows))
  }
  const [at, uv, index]: number[][] = [[], [], []]
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = (c / cols - 0.5) * w
      const v = r / rows
      at!.push(x, coverHeight(x, v), z0 + (z1 - z0) * v)
      uv!.push(c / cols, length[r]! / length[rows]!)
      if (r < rows && c < cols) {
        const i = r * (cols + 1) + c
        index!.push(i, i + 1, i + cols + 1, i + 1, i + cols + 2, i + cols + 1)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(at!, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv!, 2))
  g.setIndex(index!)
  g.computeVertexNormals()
  return g
}

/** Metal da tampa com os números e o nome gravados. Serve também de máscara: tinta não reflete como metal. */
export function engraving(letter: string, font = '"Archivo Variable", sans-serif'): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 640
  const c = canvas.getContext('2d')!
  const draw = () => {
    c.fillStyle = '#f3f4f2'
    c.fillRect(0, 0, 2048, 640)
    c.fillStyle = '#17201d'
    const x = (hole: number) => 1024 + (holeX(hole) / (HARP.width - 0.24)) * 2048
    c.textAlign = 'center'
    c.font = `700 88px ${font}`
    for (let hole = 1; hole <= 10; hole++) c.fillText(String(hole), x(hole), 560)
    c.font = `600 116px ${font}`
    c.fillText('Fôlego', 1024, 330)
    c.font = `700 96px ${font}`
    c.fillText(letter, x(10) - 10, 326)
  }
  draw()
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  // A fonte pode chegar depois do primeiro desenho.
  void document.fonts.load(`700 88px ${font}`).then(() => {
    draw()
    t.needsUpdate = true
  }, () => {})
  return t
}

/** Estúdio com luzes em faixa: é o reflexo delas que faz o metal parecer metal. */
export function studio(gl: WebGLRenderer): Texture {
  const scene = new Scene()
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, power: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }))
    m.position.set(x, y, z)
    scene.add(m)
  }
  const room = new Mesh(new BoxGeometry(24, 24, 24), new MeshBasicMaterial({ color: '#1d2a26', side: BackSide }))
  scene.add(room)
  add(16, 0.2, 5, 0, 9, 3, '#fff6e6', 9)
  add(13, 1.6, 0.2, 0, 5.2, 11, '#ffffff', 5)
  add(0.2, 9, 5, -11, 2, 3, '#ffe2b0', 3.4)
  add(0.2, 7, 4, 11, 1, 2, '#d8efff', 3.4)
  add(18, 0.2, 9, 0, -10, 4, '#e8c489', 1.1)
  const maker = new PMREMGenerator(gl)
  const { texture } = maker.fromScene(scene, 0.025)
  maker.dispose()
  scene.traverse((o) => o instanceof Mesh && (o.geometry.dispose(), (o.material as MeshBasicMaterial).dispose()))
  return texture
}
