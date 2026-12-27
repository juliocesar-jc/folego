// Fotografa os instrumentos em 3D para as imagens do app. Uso: node scripts/arte/fotografar.mjs
import '@fontsource-variable/gabarito'
import {
  ACESFilmicToneMapping, Box3, BoxGeometry, CylinderGeometry, DirectionalLight, Group, MeshPhysicalMaterial, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { combGeometry, coverGeometry, engraving, HARP, holeX, studio } from '../../src/three/harp.ts'
import { keysOf, melodicaBody } from '../../src/three/melodica.ts'
import { mesh, slab } from '../../src/three/mesh.ts'
import { recorderBody } from '../../src/three/recorder.ts'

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

function melodica() {
  const g = melodicaBody()
  const white = new MeshPhysicalMaterial({ color: '#f1ede2', roughness: 0.4, specularIntensity: 0.4 })
  const black = new MeshPhysicalMaterial({ color: '#0c0e0d', roughness: 0.36, specularIntensity: 0.35 })
  for (const k of keysOf(32)) g.add(k.black ? mesh(slab(k.width, 1.62, 0.26, 0.07, 0.04), black, k.x, 0.74, -0.12) : mesh(slab(k.width, 2.7, 0.2, 0.07, 0.03), white, k.x, 0.56, 0.44))
  return g
}

const SHOTS: Record<string, { make: () => Group; turn: [number, number, number]; size: [number, number]; light?: number }> = {
  gaita: { make: () => harp('C'), turn: [0.5, -0.42, 0.1], size: [1500, 760] },
  flauta: { make: recorderBody, turn: [1.02, -0.3, 0.2], size: [1500, 760] },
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
await document.fonts.load('700 88px "Archivo Variable"')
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
