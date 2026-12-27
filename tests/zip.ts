import { deflateRawSync } from 'node:zlib'

export interface Inside {
  /** Texto em UTF-8, ou os bytes que o Windows gravaria. */
  name: string | Uint8Array
  data: string | Uint8Array
  packed?: boolean
  /** Tamanho que o índice diz, quando mente. */
  says?: number
  locked?: boolean
}

/** Um zip de verdade, feito à mão, para poder estragar o que for preciso. */
export function zip(files: Inside[]): Uint8Array<ArrayBuffer> {
  const chunks: Buffer[] = []
  const central: Buffer[] = []
  let at = 0
  for (const { name: called, data, packed = true, says, locked } of files) {
    const name = Buffer.from(called as string)
    const raw = Buffer.from(data as string)
    const body = packed ? deflateRawSync(raw) : raw
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(packed ? 8 : 0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(raw.length, 22)
    local.writeUInt16LE(name.length, 26)
    const dir = Buffer.alloc(46)
    dir.writeUInt32LE(0x02014b50, 0)
    dir.writeUInt16LE(locked ? 1 : 0, 8)
    dir.writeUInt16LE(packed ? 8 : 0, 10)
    dir.writeUInt32LE(body.length, 20)
    dir.writeUInt32LE(says ?? raw.length, 24)
    dir.writeUInt16LE(name.length, 28)
    dir.writeUInt32LE(at, 42)
    chunks.push(local, name, body)
    central.push(dir, name)
    at += 30 + name.length + body.length
  }
  const size = central.reduce((n, b) => n + b.length, 0)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(size, 12)
  end.writeUInt32LE(at, 16)
  return new Uint8Array(Buffer.concat([...chunks, ...central, end]))
}
