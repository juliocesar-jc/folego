import { use } from 'react'
import { Material, Mesh, Source, Texture, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Quality } from './quality.ts'
import handUrl from '../assets/maos/mao.glb?url'

/** Só entram os modelos que existem na pasta: sem o arquivo, o instrumento é montado por código. */
const FILES = import.meta.glob<string>('../assets/modelos/*.glb', { query: '?url', import: 'default', eager: true })
export type ModelName = 'gaita' | 'flauta' | 'escaleta' | 'escaleta-37'

const cache = new Map<string, Promise<Object3D | null>>()

function load(url: string | undefined): Promise<Object3D | null> {
  const key = url ?? ''
  let wait = cache.get(key)
  if (!wait) {
    wait = url ? new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then((g) => g.scene) : Promise.resolve(null)
    // Uma queda de rede não pode condenar o 3D até recarregar a página.
    wait.catch(() => cache.delete(key))
    cache.set(key, wait)
  }
  return wait
}

const loadModel = (name: ModelName) => load(FILES[`../assets/modelos/${name}.glb`])
export const useModel = (name: ModelName) => use(loadModel(name))
export const useHand = () => use(load(handUrl))!

/** Começa os dois downloads juntos, em vez de um esperar o outro. */
export const preload = (name: ModelName, hands: boolean) => {
  void loadModel(name).catch(() => {})
  if (hands) void load(handUrl).catch(() => {})
}

/**
 * Cada malha pesada traz no mesmo índice uma parte leve, com os mesmos vértices (scripts/arte/aliviar.mjs).
 * A sombra usa sempre a leve; à vista, só quando `light`, menos nas que amassam (`soSombra`).
 */
export function lighten(root: Object3D, light: boolean) {
  root.traverse((o) => {
    const part = o.userData.leve as [number, number] | undefined
    if (!(o instanceof Mesh) || !part) return
    const g = o.geometry
    const thin = () => g.setDrawRange(...part)
    const show = light && !o.userData.soSombra ? thin : () => g.setDrawRange(0, part[0])
    show()
    Object.assign(o, { onBeforeShadow: thin, onAfterShadow: show })
  })
}

const small = new WeakMap<Texture, Texture>()
/** Cópia menor de uma textura, feita uma vez: um celular simples não precisa da inteira na memória de vídeo. */
export function shrink(t: Texture | null, side: number): Texture | null {
  const image = t?.image as { width: number; height: number } & CanvasImageSource | undefined
  if (!t || !image || Math.max(image.width, image.height) <= side) return t
  let copy = small.get(t)
  if (!copy) {
    const canvas = document.createElement('canvas')
    const k = side / Math.max(image.width, image.height)
    Object.assign(canvas, { width: Math.round(image.width * k), height: Math.round(image.height * k) })
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    copy = t.clone()
    copy.source = new Source(canvas)
    copy.needsUpdate = true
    small.set(t, copy)
  }
  return copy
}

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const

/** Prepara a cópia de um modelo para o nível do aparelho. Os materiais viram outros: o arquivo lido fica intacto. */
export function fit(root: Object3D, { light, texture, rich }: Pick<Quality, 'light' | 'texture' | 'rich'>) {
  lighten(root, light)
  if (!light && rich) return root
  const made = new Map<Material, Material>()
  root.traverse((o) => {
    if (!(o instanceof Mesh) || Array.isArray(o.material)) return
    let m = made.get(o.material)
    if (!m) {
      m = (o.material as Material).clone()
      made.set(o.material, m)
      const all = m as Material & Partial<Record<(typeof MAPS)[number], Texture | null>>
      for (const k of MAPS) if (all[k]) all[k] = shrink(all[k], texture)
      if (!rich) Object.assign(all, { clearcoat: 0, sheen: 0, normalMap: null })
    }
    o.material = m
  })
  return root
}

/** Solta a memória da placa de vídeo. O arquivo lido continua guardado para a próxima vez. */
export function free(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return
    o.geometry.dispose()
    for (const m of [o.material].flat() as Material[]) {
      for (const value of Object.values(m)) if (value instanceof Texture) value.dispose()
      m.dispose()
    }
  })
}
