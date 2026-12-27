import { crc32, deflateSync } from 'node:zlib'
import type { Plane } from '../../src/omr/image.ts'

/** PNG em tons de cinza, só para dar uma folha ao app como se fosse uma foto. */
export function png({ w, h, d }: Plane): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)]
    size.writeUInt32BE(data.length)
    sum.writeUInt32BE(crc32(body))
    return Buffer.concat([size, body, sum])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0)
  head.writeUInt32BE(h, 4)
  head.set([8, 0, 0, 0, 0], 8)
  const rows = Buffer.alloc((w + 1) * h)
  for (let y = 0; y < h; y++) rows.set(d.subarray(y * w, (y + 1) * w), y * (w + 1) + 1)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
