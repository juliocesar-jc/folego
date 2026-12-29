/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm'
import { encode, pool, prepare, type Pieces } from './pieces.ts'

/** Transforma a pergunta em um vetor, fora da tela para nada travar. Não escreve texto nenhum. */
export type ToReader = { open: { wasm: ArrayBuffer; model: Uint8Array; pieces: string } } | { id: number; text: string }
export type FromReader = { ready: true } | { id: number; vector: Float32Array } | { id?: number; failed: string }

let session: ort.InferenceSession
let known: Pieces
const post = (m: FromReader) => self.postMessage(m)
const row = (v: number[]) => new ort.Tensor('int64', BigInt64Array.from(v, BigInt), [1, v.length])

self.onmessage = async ({ data }: MessageEvent<ToReader>) => {
  try {
    if ('open' in data) {
      ort.env.wasm.wasmBinary = data.open.wasm
      // Mais de uma linha de trabalho exige um isolamento que bloquearia os vídeos.
      ort.env.wasm.numThreads = 1
      const { pieces, scores } = JSON.parse(data.open.pieces) as { pieces: string[]; scores: number[] }
      known = prepare(pieces, scores)
      session = await ort.InferenceSession.create(data.open.model)
      return post({ ready: true })
    }
    const ids = encode(known, data.text)
    const { last_hidden_state: hidden } = await session.run({ input_ids: row(ids), attention_mask: row(ids.map(() => 1)), token_type_ids: row(ids.map(() => 0)) })
    post({ id: data.id, vector: pool(hidden!.data as Float32Array, ids.length) })
  } catch (e) {
    post({ ...('id' in data ? { id: data.id } : {}), failed: String(e) })
  }
}
