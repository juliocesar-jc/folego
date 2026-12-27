import { ImportError } from './tune.ts'

/** Uma partitura ou MIDI maior que isto não é música para um instrumento só. */
const LARGEST = 30_000_000
const MOST_ENTRIES = 20_000
const DIRECTORY = 16_000_000

export interface Entry {
  /** Caminho limpo, só para mostrar e tirar o nome: nada é gravado em disco. */
  name: string
  size: number
  read: () => Promise<Uint8Array<ArrayBuffer>>
}

// O zip do Windows em português grava os nomes nesta tabela, e não em UTF-8.
const OEM = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0'
function nameOf(bytes: Uint8Array): string {
  let name: string
  try {
    name = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    name = [...bytes].map((b) => (b < 128 ? String.fromCharCode(b) : OEM[b - 128])).join('')
  }
  return cleanPath(name)
}

/** Tira do caminho o que só serve para sair da pasta ou enganar quem lê. */
export const cleanPath = (path: string) =>
  path.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\\/g, '/').replace(/^[a-z]:/i, '').split('/').filter((p) => p && p !== '.' && p !== '..').map((p) => p.slice(0, 180)).slice(-8).join('/')

/** Lista o que há em um zip sem abrir tudo na memória: lê o índice do fim e, depois, só o que for pedido. */
export async function openZip(file: Blob): Promise<Entry[]> {
  const damaged = () => new ImportError('Este arquivo compactado está danificado.')
  const tailAt = Math.max(0, file.size - 65_557)
  const tail = new DataView(await file.slice(tailAt).arrayBuffer())
  let end = tail.byteLength - 22
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw damaged()
  const count = tail.getUint16(end + 10, true)
  const size = tail.getUint32(end + 12, true)
  const start = tail.getUint32(end + 16, true)
  if (count === 0xffff || start === 0xffffffff || count > MOST_ENTRIES || size > DIRECTORY) throw new ImportError('Este zip tem arquivos demais. Divida em partes e traga uma de cada vez.')
  if (start + size > file.size) throw damaged()
  const view = new DataView(await file.slice(start, start + size).arrayBuffer())
  const entries: Entry[] = []
  let at = 0
  for (let i = 0; i < count; i++) {
    if (at + 46 > view.byteLength || view.getUint32(at, true) !== 0x02014b50) throw damaged()
    const flags = view.getUint16(at + 8, true)
    const method = view.getUint16(at + 10, true)
    const packed = view.getUint32(at + 20, true)
    const full = view.getUint32(at + 24, true)
    const nameLength = view.getUint16(at + 28, true)
    const local = view.getUint32(at + 42, true)
    if (at + 46 + nameLength > view.byteLength) throw damaged()
    const name = nameOf(new Uint8Array(view.buffer, at + 46, nameLength))
    const folder = view.getUint8(at + 46 + nameLength - 1) === 0x2f
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
    if (folder || !name) continue
    entries.push({
      name, size: full,
      read: async () => {
        if (flags & 1) throw new ImportError('Este zip tem senha.')
        if (method !== 0 && method !== 8) throw new ImportError('Este zip usa uma compressão que o app não lê.')
        if (full > LARGEST || packed > LARGEST) throw new ImportError('Grande demais para o app.')
        const head = new DataView(await file.slice(local, local + 30).arrayBuffer())
        if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw damaged()
        const body = local + 30 + head.getUint16(26, true) + head.getUint16(28, true)
        if (body + packed > file.size) throw damaged()
        const part = file.slice(body, body + packed)
        return method === 0 ? new Uint8Array(await part.arrayBuffer()) : inflate(part)
      },
    })
  }
  return entries
}

/** Abre um .mxl, que é um zip comum, sem depender de biblioteca. */
export async function unzip(data: Blob, wanted: RegExp): Promise<Map<string, Uint8Array<ArrayBuffer>>> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>()
  for (const e of (await openZip(data)).filter((f) => wanted.test(f.name)).slice(0, 20)) files.set(e.name, await e.read())
  return files
}

async function inflate(part: Blob): Promise<Uint8Array<ArrayBuffer>> {
  const reader = part.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      // O tamanho anunciado pode mentir: confere durante a leitura.
      if (total > LARGEST) throw new ImportError('Grande demais para o app.')
      chunks.push(value)
    }
  } catch (e) {
    await reader.cancel().catch(() => undefined)
    throw e instanceof ImportError ? e : new ImportError('Este arquivo compactado está danificado.')
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}
