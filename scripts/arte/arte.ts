// Fotografa os instrumentos em 3D para as imagens do app. Uso: node scripts/arte/fotografar.mjs
import '@fontsource-variable/gabarito'
import {
  ACESFilmicToneMapping, BoxGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, LatheGeometry,
  Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, Scene, Shape, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
  Box3, type BufferGeometry, type Material,
} from 'three'
import { combGeometry, coverGeometry, engraving, HARP, holeX, roundRect, studio } from '../../src/three/harp.ts'

const mesh = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
  const o = new Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}

function harp(letter: string) {
  const g = new Group()
  const comb = new MeshPhysicalMaterial({ color: '#141a18', roughness: 0.34, specularIntensity: 0.35 })
  const brass = new MeshStandardMaterial({ color: '#efb345', metalness: 1, roughness: 0.34, emissive: '#8a5205', emissiveIntensity: 0.55 })
  const print = engraving(letter)
  const steel = new MeshPhysicalMaterial({ specularIntensity: 0, color: '#ffffff', map: print, metalnessMap: print, metalness: 1, roughness: 0.2, side: 2 })
  const plain = new MeshStandardMaterial({ color: '#e9ebe8', metalness: 1, roughness: 0.24, side: 2 })
  g.add(mesh(combGeometry(), comb))
  for (const s of [1, -1]) {
    g.add(mesh(new BoxGeometry(HARP.width - 0.16, 0.07, HARP.depth - 0.14), brass, 0, s * (HARP.comb / 2 + 0.035), 0))
    const cover = mesh(coverGeometry(), s > 0 ? steel : plain, 0, s * (HARP.comb / 2 + 0.075), 0)
    cover.scale.y = s
    g.add(cover)
    for (const x of [-1, 1]) g.add(mesh(new CylinderGeometry(0.1, 0.12, 0.05, 24), brass, x * (HARP.width / 2 - 0.32), s * (HARP.comb / 2 + 0.12), 0.1))
  }
  const dark = new MeshStandardMaterial({ color: '#030504', roughness: 1 })
  for (let h = 1; h <= 10; h++) g.add(mesh(new BoxGeometry(HARP.hole, 0.44, 0.05), dark, holeX(h), 0, 0.3))
  return g
}

function recorder() {
  const g = new Group()
  const ivory = new MeshPhysicalMaterial({ color: '#f4e6cb', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 })
  const brown = new MeshPhysicalMaterial({ color: '#5a2f1c', roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 })
  const dark = new MeshStandardMaterial({ color: '#1a0e08', roughness: 0.9 })
  const turn = (points: [number, number][], m: Material) => {
    const o = mesh(new LatheGeometry(points.map(([r, x]) => new Vector2(r, x)), 72), m)
    o.rotation.z = -Math.PI / 2
    return o
  }
  // Bico: cortado em rampa por baixo.
  const beak = turn([[0, -6.6], [0.42, -6.6], [0.5, -6.52], [0.56, -6], [0.68, -5], [0.72, -4.7]], brown)
  const p = beak.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, Math.min(1, (-4.7 - p.getY(i)) / 1.9))
    // No espaço do torno, x aponta para cima depois da rotação.
    if (p.getX(i) < 0) p.setX(i, p.getX(i) * (1 - 0.72 * t))
    p.setZ(i, p.getZ(i) * (1 - 0.1 * t))
  }
  beak.geometry.computeVertexNormals()
  g.add(beak)
  g.add(turn([[0.72, -4.7], [0.76, -4.5], [0.76, -3.1], [0.74, -2.9]], ivory))
  g.add(turn([[0.74, -2.92], [0.86, -2.84], [0.9, -2.6], [0.9, -2.2], [0.86, -1.98], [0.7, -1.9]], brown))
  g.add(turn([[0.68, -1.92], [0.66, 0.5], [0.6, 4.0], [0.6, 4.05]], ivory))
  g.add(turn([[0.58, 4.0], [0.74, 4.08], [0.78, 4.25], [0.74, 4.42], [0.62, 4.5]], brown))
  g.add(turn([[0.6, 4.48], [0.57, 5.4], [0.62, 6.0], [0.78, 6.5], [0.8, 6.66], [0.72, 6.72], [0.34, 6.72], [0.32, 6.3]], ivory))
  // Janela do som.
  g.add(mesh(new BoxGeometry(0.34, 0.3, 0.5), dark, -4.2, 0.68, 0))
  const ramp = mesh(new BoxGeometry(0.95, 0.06, 0.5), ivory, -3.6, 0.62, 0)
  ramp.rotation.z = 0.17
  g.add(ramp)
  const radius = (x: number) => (x < 0.5 ? 0.68 - ((x + 1.92) / 2.42) * 0.02 : x < 4 ? 0.66 - ((x - 0.5) / 3.5) * 0.06 : 0.6 - ((x - 4.48) / 0.92) * 0.03)
  const hole = (x: number, r: number, side = 0) => {
    const o = new Group()
    const disc = mesh(new CylinderGeometry(r, r, 0.04, 40), dark, 0, radius(x) - 0.012, 0)
    const rim = mesh(new TorusGeometry(r + 0.012, 0.02, 10, 48), ivory, 0, radius(x) - 0.004, 0)
    rim.rotation.x = Math.PI / 2
    o.add(disc, rim)
    o.rotation.x = side
    o.position.x = x
    return o
  }
  for (const x of [-1.2, -0.4, 0.4, 1.4, 2.2]) g.add(hole(x, 0.15))
  g.add(hole(3.1, 0.12, -0.2), hole(3.16, 0.085, 0.3), hole(5.05, 0.12, -0.2), hole(5.11, 0.085, 0.3))
  return g
}

function melodica() {
  const g = new Group()
  const body = new MeshPhysicalMaterial({ color: '#c02a14', roughness: 0.5, specularIntensity: 0.3 })
  const white = new MeshPhysicalMaterial({ color: '#f1ede2', roughness: 0.4, specularIntensity: 0.4 })
  const black = new MeshPhysicalMaterial({ color: '#0c0e0d', roughness: 0.36, specularIntensity: 0.35 })
  const dark = new MeshStandardMaterial({ color: '#0b0d0c', roughness: 0.8 })
  const slab = (w: number, h: number, d: number, r: number, bevel: number) => {
    const geo = new ExtrudeGeometry(roundRect(new Shape(), w, h, r), { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 12 })
    geo.rotateX(-Math.PI / 2)
    return geo
  }
  g.add(mesh(slab(13.6, 4.1, 0.9, 0.7, 0.12), body, 0, -0.5, 0))
  g.add(mesh(slab(12.3, 2.85, 0.1, 0.12, 0.02), dark, 0, 0.5, 0.42))
  const whites = 19
  const w = 12.1 / whites
  for (let i = 0; i < whites; i++) g.add(mesh(slab(w - 0.05, 2.7, 0.2, 0.07, 0.03), white, (i - (whites - 1) / 2) * w, 0.56, 0.44))
  for (let i = 0; i < whites - 1; i++) {
    if ([2, 6].includes((i + 3) % 7)) continue
    g.add(mesh(slab(w * 0.52, 1.62, 0.26, 0.07, 0.04), black, (i + 0.5 - (whites - 1) / 2) * w, 0.74, -0.12))
  }
  for (let i = 0; i < 9; i++) g.add(mesh(new BoxGeometry(0.62, 0.04, 0.09), dark, -4.2 + i * 1.05, 0.53, -1.58))
  // Bocal curto.
  const curve = new CatmullRomCurve3([new Vector3(-6.7, 0, -0.9), new Vector3(-7.3, 0, -0.9), new Vector3(-7.9, 0.12, -0.8), new Vector3(-8.5, 0.35, -0.6)])
  g.add(mesh(new TubeGeometry(curve, 40, 0.3, 24), black))
  const tip = mesh(new CapsuleGeometry(0.33, 0.5, 8, 24), black, -8.7, 0.42, -0.53)
  tip.rotation.z = Math.PI / 2 - 0.35
  g.add(tip)
  return g
}

const SHOTS: Record<string, { make: () => Group; turn: [number, number, number]; size: [number, number]; light?: number }> = {
  gaita: { make: () => harp('C'), turn: [0.5, -0.42, 0.1], size: [1500, 760] },
  flauta: { make: recorder, turn: [1.02, -0.3, 0.2], size: [1500, 760] },
  escaleta: { make: melodica, turn: [0.92, -0.34, 0.14], size: [1500, 860], light: 0.62 },
}

const shot = new URLSearchParams(location.search).get('foto') ?? 'gaita'
const { make, turn, size: [w, h], light = 1 } = SHOTS[shot]!
const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
gl.setPixelRatio(1)
gl.setSize(w * 2, h * 2)
gl.toneMapping = ACESFilmicToneMapping
gl.toneMappingExposure = 1.05
gl.outputColorSpace = SRGBColorSpace
gl.shadowMap.enabled = true
gl.shadowMap.type = PCFSoftShadowMap
document.body.append(gl.domElement)
await document.fonts.load('700 88px "Gabarito Variable"')
const scene = new Scene()
scene.environment = studio(gl)
scene.environmentIntensity = 0.95 * light
const key = new DirectionalLight('#fff0d6', 2.1 * light)
key.position.set(-5, 9, 7)
key.castShadow = true
key.shadow.mapSize.set(4096, 4096)
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 })
key.shadow.bias = -0.0004
key.shadow.normalBias = 0.03
scene.add(key)
const thing = make()
thing.rotation.set(...turn)
scene.add(thing)
const box = new Box3().setFromObject(thing, true)
const center = box.getCenter(new Vector3())
const dims = box.getSize(new Vector3())
const camera = new PerspectiveCamera(20, w / h, 1, 200)
const tan = Math.tan((camera.fov * Math.PI) / 360)
camera.position.copy(center).add(new Vector3(0, 0, Math.max(dims.y / 2 / tan, dims.x / 2 / tan / (w / h)) * 1.04 + dims.z / 2))
camera.lookAt(center)
await new Promise((ok) => setTimeout(ok, 200))
gl.render(scene, camera)
// Corta as sobras transparentes, para a tela poder alinhar pelo instrumento.
const copy = document.createElement('canvas')
copy.width = w * 2
copy.height = h * 2
const paint = copy.getContext('2d')!
paint.drawImage(gl.domElement, 0, 0)
const { data } = paint.getImageData(0, 0, w * 2, h * 2)
let [x0, y0, x1, y1] = [w * 2, h * 2, 0, 0]
for (let y = 0; y < h * 2; y++) {
  for (let x = 0; x < w * 2; x++) {
    if (data[(y * w * 2 + x) * 4 + 3]! < 8) continue
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
}
const small = (width: number) => {
  const c = document.createElement('canvas')
  c.width = width
  c.height = Math.round((width * (y1 - y0)) / (x1 - x0))
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  x.drawImage(copy, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height)
  return c.toDataURL('image/webp', 0.9)
}
Object.assign(window, { pronto: { grande: small(1400), pequena: small(360) } })
