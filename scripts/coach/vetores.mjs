// Passo 3: lê todas as frases das lições com o modelo podado. Rode de novo sempre que mudar uma lição ou uma frase. uso: node vetores.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import { allLines } from '../../src/coach/meaning.ts'
import { DIMS, encode, pool, prepare } from '../../src/coach/pieces.ts'
const dir = new URL('../../public/coach/', import.meta.url)
// O mesmo motor do navegador, para os números saírem iguais. No Node ele não sabe buscar o próprio arquivo.
ort.env.wasm.wasmBinary = readFileSync(new URL('../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url))
ort.env.wasm.numThreads = 1
const read = (n) => readFileSync(new URL(n, dir))
const { pieces, scores } = JSON.parse(read('pedacos.json'))
const known = prepare(pieces, scores)
const session = await ort.InferenceSession.create(Buffer.concat([read('modelo-1.bin'), read('modelo-2.bin')]))
const lines = allLines()
const out = new Int8Array(lines.length * DIMS)
for (let n = 0; n < lines.length; n++) {
  const ids = encode(known, lines[n][1]), tensor = (v) => new ort.Tensor('int64', BigInt64Array.from(v, BigInt), [1, ids.length])
  const { last_hidden_state: h } = await session.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)), token_type_ids: tensor(ids.map(() => 0)) })
  out.set(pool(h.data, ids.length).map((x) => Math.round(x * 127)), n * DIMS)
}
writeFileSync(new URL('frases.bin', dir), out)
const files = Object.fromEntries(['modelo-1.bin', 'modelo-2.bin', 'pedacos.json', 'frases.bin'].map((n) => { const b = read(n); return [n, { size: b.length, sha: createHash('sha256').update(b).digest('hex') }] }))
writeFileSync(new URL('../../src/coach/files.ts', import.meta.url), `/** Feito por scripts/coach/vetores.mjs. */\nexport const LINES = '${createHash('sha256').update(JSON.stringify(lines)).digest('hex')}'\nexport const WASM_SIZE = ${ort.env.wasm.wasmBinary.length}\nexport const FILES = ${JSON.stringify(files, null, 2)} as const\n`)
console.log(lines.length, 'frases')
