// O metrônomo do palco em três camadas do mesmo tamanho: corpo com a sombra, haste e peso. Uso: node scripts/arte/revelar-palco.mjs
import { mkdirSync, statSync } from 'node:fs'
import sharp from 'sharp'

const from = process.env.ARTE_TMP ?? '/tmp/folego-arte'
const dir = new URL('../../src/assets/palco/', import.meta.url).pathname
mkdirSync(dir, { recursive: true })
const SIDE = 1400
/** Recorte, em partes da foto. Mudou aqui, refaça as medidas de src/components/Pendulum.tsx. */
const [LEFT, TOP, WIDTH, HEIGHT] = [0.17, 0.02, 0.68, 0.96].map((n) => Math.round(n * SIDE))

const raw = (file) => sharp(`${from}/${file}.png`).resize(SIDE, SIDE).toColourspace('srgb').ensureAlpha().raw({ depth: 'uchar' }).toBuffer()

/** A sombra vira preto transparente, como nos outros objetos: serve a qualquer parede. */
async function withShadow() {
  const [piece, floor] = await Promise.all([raw('metronomo-corpo'), raw('metronomo-corpo-sombra')])
  const light = Float32Array.from({ length: SIDE * SIDE }, (_, i) => (floor[i * 4 + 3] < 250 ? 1 : (floor[i * 4 + 1] / 255) ** 2.2))
  const open = [...light.filter((l, i) => i % 97 === 0 && l < 1)].sort((a, b) => a - b).at(-40)
  const out = Buffer.alloc(SIDE * SIDE * 4)
  for (let i = 0; i < SIDE * SIDE; i++) {
    const [x, y, p] = [i % SIDE, Math.floor(i / SIDE), i * 4]
    const edge = Math.min(x - LEFT, y - TOP, LEFT + WIDTH - 1 - x, TOP + HEIGHT - 1 - y) / SIDE
    const fade = Math.min(1, Math.max(0, edge / 0.06))
    const dark = Math.max(0, 1 - light[i] / open - 0.04) / 0.96
    const s = Math.min(1, dark) * 0.85 * fade * fade * (3 - 2 * fade)
    const a = piece[p + 3] / 255
    const all = a + s * (1 - a)
    if (all <= 0) continue
    for (let c = 0; c < 3; c++) out[p + c] = Math.round((piece[p + c] * a) / all)
    out[p + 3] = Math.round(all * 255)
  }
  return out
}

for (const [name, pixels] of [['corpo', await withShadow()], ['haste', await raw('metronomo-haste')], ['peso', await raw('metronomo-peso')]]) {
  const file = `${dir}metronomo-${name}.webp`
  await sharp(pixels, { raw: { width: SIDE, height: SIDE, channels: 4 } }).extract({ left: LEFT, top: TOP, width: WIDTH, height: HEIGHT })
    .webp({ quality: 84, alphaQuality: 92, smartSubsample: true, effort: 6 }).toFile(file)
  console.log(name, (statSync(file).size / 1024).toFixed(1), 'kB')
}
