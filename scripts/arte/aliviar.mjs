// Versão leve de cada malha pesada, no mesmo arquivo: o índice ganha uma segunda parte, com menos triângulos e os mesmos vértices.
// O app usa a parte leve nas sombras e nos aparelhos mais fracos (src/three/load.ts).
// Uso, em uma pasta com @gltf-transform/core, @gltf-transform/extensions 4.2.1 e meshoptimizer: node aliviar.mjs entrada.glb saida.glb [fração=0.35] [erro=0.02] [peso do relevo=1]
import { statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const near = createRequire(join(process.cwd(), 'x.js'))
const load = (name) => import(pathToFileURL(near.resolve(name)).href)
const [{ NodeIO }, { ALL_EXTENSIONS, EXTMeshoptCompression }, { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier }] = [await load('@gltf-transform/core'), await load('@gltf-transform/extensions'), await load('meshoptimizer')]
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])

const [input, output, part = '0.35', error = '0.02', weight = '1'] = process.argv.slice(2)
const WEIGHT = Number(weight)
/** A grade da escaleta é toda de fendas: simplificada, amassa à vista. A parte leve dela serve só para a sombra. */
const SHADE = /^grade/
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(input)
for (const mesh of doc.getRoot().listMeshes()) {
  const [prim] = mesh.listPrimitives()
  const index = prim.getIndices()
  const was = mesh.getExtras().leve
  const full = Uint32Array.from(index.getArray().subarray(0, was ? was[0] : undefined))
  if (full.length / 3 < 2500) continue
  const at = prim.getAttribute('POSITION')
  const flat = new Float32Array(at.getCount() * 3)
  for (let i = 0, v = []; i < at.getCount(); i++) flat.set(at.getElement(i, v), i * 3)
  const lean = prim.getAttribute('NORMAL')
  const turn = new Float32Array(at.getCount() * 3)
  for (let i = 0, v = []; i < at.getCount(); i++) turn.set(lean.getElement(i, v), i * 3)
  // A inclinação da superfície pesa na escolha: só pela forma, a malha sai certa e o brilho sai amassado, com listras e facetas.
  const goal = (k) => Math.floor((full.length / 3) * k) * 3
  const shade = SHADE.test(mesh.getName())
  const [light, miss] = shade
    ? MeshoptSimplifier.simplify(full, flat, 3, goal(0.22), 0.004, [])
    : MeshoptSimplifier.simplifyWithAttributes(full, flat, 3, turn, 3, [WEIGHT, WEIGHT, WEIGHT], null, goal(Number(part)), Number(error), [])
  const all = new Uint32Array(full.length + light.length)
  all.set(full)
  all.set(light, full.length)
  index.setArray(at.getCount() > 65535 ? all : Uint16Array.from(all))
  mesh.setExtras({ ...mesh.getExtras(), leve: [full.length, light.length], ...(shade && { soSombra: true }) })
  console.log(' ', mesh.getName(), full.length / 3, '->', light.length / 3, 'erro', miss.toFixed(4))
}
// As malhas já passaram pelos filtros com perda: aqui a compressão é exata.
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write(output, doc)
console.log(output, Math.round(statSync(input).size / 1024), 'KB ->', Math.round(statSync(output).size / 1024), 'KB')
