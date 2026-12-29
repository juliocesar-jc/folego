import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { useSyncExternalStore } from 'react'
import type { InstrumentId } from '../music/instrument.ts'
import { FILES, WASM_SIZE } from './files.ts'
import type { Found } from './library.ts'
import { closeness, joinLessons } from './meaning.ts'
import type { FromReader, ToReader } from './understand.worker.ts'

/** A IA do coach: um modelo pequeno que acha a lição pelo sentido da pergunta, dentro do aparelho. */
export type Reader =
  | { is: 'off'; problem?: string }
  | { is: 'downloading'; at: number }
  | { is: 'on' }

const STORE = 'folego-coach'
const KEY = 'folego:coach'
/** Até aqui, uma lição nova atualiza a IA sem perguntar: é menos que uma foto. */
const SMALL = 2_000_000

interface File { name: string; url: string; size: number }
const LIST: File[] = [
  ...Object.entries(FILES).map(([name, { size, sha }]) => ({ name, url: `/coach/${name}?v=${sha.slice(0, 12)}`, size })),
  { name: 'wasm', url: wasmUrl, size: WASM_SIZE },
]
export const MEGABYTES = Math.round(LIST.reduce((n, f) => n + f.size, 0) / 1e6)

const wanted = () => localStorage.getItem(KEY) === '1'
let now: Reader = { is: typeof localStorage !== 'undefined' && wanted() ? 'on' : 'off' }
const watchers = new Set<() => void>()
const change = (next: Reader) => {
  now = next
  for (const w of watchers) w()
}
export const useReader = (): Reader => useSyncExternalStore((w) => (watchers.add(w), () => watchers.delete(w)), () => now)

let stop: AbortController | null = null

const absent = async (cache: Cache) => {
  const found = await Promise.all(LIST.map((f) => cache.match(f.url)))
  return LIST.filter((_, i) => !found[i])
}

async function fetchAll(cache: Cache, files: File[], signal: AbortSignal, onStep: (at: number) => void) {
  const total = files.reduce((n, f) => n + f.size, 0)
  let done = 0
  await Promise.all(files.map(async ({ url, size }) => {
    const r = await fetch(url, { signal })
    if (!r.ok || !r.body) throw new Error('rede')
    const parts: Uint8Array<ArrayBuffer>[] = []
    let got = 0
    const body = r.body.getReader()
    for (let p = await body.read(); !p.done; p = await body.read()) {
      parts.push(p.value as Uint8Array<ArrayBuffer>)
      got += p.value.length
      onStep((done += p.value.length) / total)
    }
    // Uma página de erro no lugar do arquivo chega com outro tamanho.
    if (got !== size) throw new Error('rede')
    await cache.put(url, new Response(new Blob(parts)))
  }))
}

/** Baixa o que falta e liga. O que já veio fica guardado se a conexão cair no meio. */
export async function turnOn(): Promise<void> {
  if (now.is === 'downloading') return
  const mine = (stop = new AbortController())
  change({ is: 'downloading', at: 0 })
  try {
    const cache = await caches.open(STORE)
    const files = await absent(cache)
    let shown = 0
    await fetchAll(cache, files, mine.signal, (at) => {
      if (mine.signal.aborted || at - shown < 0.01) return
      change({ is: 'downloading', at: (shown = at) })
    })
    if (mine.signal.aborted) return
    localStorage.setItem(KEY, '1')
    change({ is: 'on' })
    void open().catch(() => undefined)
  } catch (e) {
    if (mine.signal.aborted) return
    mine.abort()
    const full = e instanceof DOMException && e.name === 'QuotaExceededError'
    change({ is: 'off', problem: full ? 'Faltou espaço no aparelho.' : 'A conexão caiu. O que já baixou ficou guardado: toque de novo para continuar.' })
  }
}

export function cancel() {
  stop?.abort()
  change({ is: 'off' })
}

export async function turnOff(): Promise<void> {
  stop?.abort()
  localStorage.removeItem(KEY)
  shut()
  change({ is: 'off' })
  await caches.delete(STORE)
}

let worker: Worker | null = null
let opening: Promise<Int8Array> | null = null
let next = 1
const waiting = new Map<number, { ok: (v: Float32Array) => void; no: (e: Error) => void }>()

function shut() {
  worker?.terminate()
  worker = null
  opening = null
  for (const w of waiting.values()) w.no(new Error('fechada'))
  waiting.clear()
}

/** Carrega na memória. Chamado ao abrir a tela, para a primeira resposta não esperar. */
export function open(): Promise<Int8Array> {
  return (opening ??= load().catch((e: unknown) => {
    shut()
    throw e
  }))
}

async function load(): Promise<Int8Array> {
  const cache = await caches.open(STORE)
  const missing = await absent(cache)
  if (missing.length) {
    // O navegador apagou os arquivos, ou o app mudou de modelo: a pessoa decide se baixa de novo.
    if (missing.reduce((n, f) => n + f.size, 0) > SMALL) {
      if (navigator.onLine) {
        localStorage.removeItem(KEY)
        change({ is: 'off' })
      }
      throw new Error('falta baixar')
    }
    await fetchAll(cache, missing, AbortSignal.timeout(20_000), () => undefined)
  }
  // As versões antigas só ocupam espaço.
  const current = new Set(LIST.map((f) => new URL(f.url, location.href).href))
  for (const r of await cache.keys()) if (!current.has(r.url)) await cache.delete(r)
  const bytes = async (name: string) => (await cache.match(LIST.find((f) => f.name === name)!.url))!.arrayBuffer()
  const [a, b, pieces, lines, wasm] = await Promise.all(['modelo-1.bin', 'modelo-2.bin', 'pedacos.json', 'frases.bin', 'wasm'].map(bytes))
  const model = new Uint8Array(a!.byteLength + b!.byteLength)
  model.set(new Uint8Array(a!))
  model.set(new Uint8Array(b!), a!.byteLength)
  const w = (worker = new Worker(new URL('./understand.worker.ts', import.meta.url), { type: 'module', name: 'folego-coach' }))
  await new Promise<void>((ok, no) => {
    w.onerror = () => no(new Error('parou'))
    w.onmessage = ({ data }: MessageEvent<FromReader>) => {
      if ('ready' in data) return ok()
      if (!('vector' in data) && data.id === undefined) return no(new Error(data.failed))
      const w = waiting.get(data.id!)
      waiting.delete(data.id!)
      if ('vector' in data) w?.ok(data.vector)
      else w?.no(new Error(data.failed))
    }
    w.postMessage({ open: { wasm: wasm!, model, pieces: new TextDecoder().decode(pieces) } } satisfies ToReader, [wasm!, model.buffer])
  })
  w.onerror = shut
  return new Int8Array(lines!)
}

/** As lições pelo sentido e pelas palavras. null quando a IA não está pronta: a busca comum responde. */
export async function understand(inst: InstrumentId, text: string, max?: number): Promise<Found[] | null> {
  if (now.is !== 'on') return null
  try {
    const answer = (async () => {
      const lines = await open()
      const vector = await new Promise<Float32Array>((ok, no) => {
        const id = next++
        waiting.set(id, { ok, no })
        worker!.postMessage({ id, text } satisfies ToReader)
      })
      return joinLessons(inst, text, closeness(inst, vector, lines), max)
    })()
    // Aparelho lento ou arquivo estragado não deixa a pessoa sem resposta.
    return await Promise.race([answer, new Promise<never>((_, no) => setTimeout(() => no(new Error('demorou')), 15_000))])
  } catch {
    return null
  }
}
