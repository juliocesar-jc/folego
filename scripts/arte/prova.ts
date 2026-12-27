// Prova em tempo real: abre um GLB no three.js, com a luz do app. ?m=gaita&rx=0.5&ry=-0.4&zoom=1&x=0&y=0&cor=ffc629&tecla=60
import { ACESFilmicToneMapping, Box3, Color, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { studio } from '../../src/three/harp.ts'

const q = new URLSearchParams(location.search)
const n = (k: string, d: number) => Number(q.get(k) ?? d)
const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
gl.setSize(innerWidth, innerHeight)
gl.toneMapping = ACESFilmicToneMapping
document.body.append(gl.domElement)
const scene = new Scene()
scene.background = new Color('#' + (q.get('cor') ?? '0c342b'))
scene.environment = studio(gl)
const key = new DirectionalLight('#fff0d6', 2.1)
key.position.set(-5, 9, 7)
scene.add(key)
const { scene: thing } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`../../src/assets/modelos/${q.get('m') ?? 'gaita'}.glb`, import.meta.url).href)
const box = new Box3().setFromObject(thing, true)
let tris = 0
thing.traverse((o) => { if (o instanceof Mesh) { tris += o.geometry.index!.count / 3; if (q.has('semao')) o.material.aoMap = null } })
const nodes = thing.children.map((o) => `${o.name}@${o.position.toArray().map((v) => +v.toFixed(3))}`)
const down = thing.getObjectByName(`tecla-${q.get('tecla')}`)
if (down) down.rotation.x = 0.06
const turn = new Group()
turn.add(thing)
turn.rotation.set(n('rx', 0.5), n('ry', -0.4), n('rz', 0))
scene.add(turn)
const width = box.getSize(new Vector3()).x
const camera = new PerspectiveCamera(20, innerWidth / innerHeight, 0.1, 200)
camera.position.set(n('x', 0), n('y', 0), (width / 2 / Math.tan(Math.PI / 18) / camera.aspect) * 1.1 / n('zoom', 1))
gl.render(scene, camera)
Object.assign(window, { pronto: { box: [box.min.toArray(), box.max.toArray()].map((v) => v.map((x) => +x.toFixed(3))), tris, nodes } })
