import { ImportError } from './tune.ts'

const LIMIT = 30_000_000

/** Abre um .mxl, que é um zip comum, sem depender de biblioteca. */
export async function unzip(data: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const view = new DataView(data)
  let end = data.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new ImportError('Este arquivo compactado está danificado.')
  const files = new Map<string, Uint8Array>()
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) break
    const method = view.getUint16(at + 10, true)
    const packed = view.getUint32(at + 20, true)
    const size = view.getUint32(at + 24, true)
    const [nameLength, extra, comment] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true)]
    const local = view.getUint32(at + 42, true)
    const name = new TextDecoder().decode(new Uint8Array(data, at + 46, nameLength))
    at += 46 + nameLength + extra + comment
    if (!/\.(xml|musicxml)$/i.test(name)) continue
    if (size > LIMIT) throw new ImportError('Esta partitura é grande demais para o app.')
    const body = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const bytes = new Uint8Array(data, body, packed)
    files.set(name, method === 0 ? bytes : await inflate(bytes))
  }
  return files
}

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    // O tamanho anunciado pode mentir: confere durante a leitura.
    if (total > LIMIT) throw new ImportError('Esta partitura é grande demais para o app.')
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}
