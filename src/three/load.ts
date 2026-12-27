import { use } from 'react'
import { Material, Mesh, Texture, type Object3D } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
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
