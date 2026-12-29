import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import { beforeAll, expect, it } from 'vitest'
import { FILES, LINES, WASM_SIZE } from '../src/coach/files.ts'
import { allLines, closeness, joinLessons } from '../src/coach/meaning.ts'
import { cut, DIMS, encode, pool, prepare, type Pieces } from '../src/coach/pieces.ts'
import type { InstrumentId } from '../src/music/instrument.ts'

const file = (name: string) => readFileSync(new URL(`../public/coach/${name}`, import.meta.url))
let known: Pieces
let session: ort.InferenceSession
const lines = new Int8Array(file('frases.bin'))
beforeAll(async () => {
  const { pieces, scores } = JSON.parse(file('pedacos.json').toString()) as { pieces: string[]; scores: number[] }
  known = prepare(pieces, scores)
  ort.env.wasm.wasmBinary = readFileSync(new URL('../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', import.meta.url))
  ort.env.wasm.numThreads = 1
  session = await ort.InferenceSession.create(Buffer.concat([file('modelo-1.bin'), file('modelo-2.bin')]))
}, 30_000)

const ask = async (inst: InstrumentId, text: string) => {
  const ids = encode(known, text)
  const row = (v: number[]) => new ort.Tensor('int64', BigInt64Array.from(v, BigInt), [1, v.length])
  const { last_hidden_state: h } = await session.run({ input_ids: row(ids), attention_mask: row(ids.map(() => 1)), token_type_ids: row(ids.map(() => 0)) })
  return joinLessons(inst, text, closeness(inst, pool(h!.data as Float32Array, ids.length), lines)).map((f) => f.lesson.id)
}

it('os vetores guardados são das lições de hoje (se falhar: node scripts/coach/vetores.mjs)', () => {
  const now = allLines()
  expect(createHash('sha256').update(JSON.stringify(now)).digest('hex')).toBe(LINES)
  expect(lines.length).toBe(now.length * DIMS)
  for (const [name, { size, sha }] of Object.entries(FILES)) {
    expect(file(name).length, name).toBe(size)
    expect(createHash('sha256').update(file(name)).digest('hex'), name).toBe(sha)
    // A hospedagem recusa arquivo maior.
    expect(size).toBeLessThan(25 * 1024 * 1024)
  }
  expect(ort.env.wasm.wasmBinary!.byteLength).toBe(WASM_SIZE)
})

it('corta qualquer texto, inclusive emoji, outro alfabeto e vazio', () => {
  for (const text of ['', '   ', '🎵🎵', '你好', 'á'.repeat(600), 'DÓ sustenido?!']) {
    const ids = encode(known, text)
    expect(ids[0]).toBe(0)
    expect(ids.length).toBeLessThanOrEqual(128)
    expect(ids.every((i) => i >= 0 && i < 30_000)).toBe(true)
  }
  expect(cut(known, 'boca')).toEqual(cut(known, '  boca '))
})

it('acha pelo sentido o que as palavras não acham, e admite quando não sabe', async () => {
  expect(await ask('gaita', 'minha boca pega mais de um quadradinho')).toContain('um-furo')
  expect(await ask('gaita', 'cuspe entrou dentro dela')).toContain('g-cuidar')
  expect(await ask('flauta', 'não consigo alcançar o último furo com o mindinho')).toContain('f-re-e-do')
  expect(await ask('escaleta', 'junta água dentro')).toContain('e-cuidar')
  for (const inst of ['gaita', 'flauta', 'escaleta'] as const) for (const said of ['receita de bolo de cenoura', 'qual a capital da França?']) expect(await ask(inst, said), said).toEqual([])
})
