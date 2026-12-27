// Objetos e medalhas: junta a foto da peça com a foto da sombra e grava os WebP. Uso: node scripts/arte/revelar-objetos.mjs [medalhas] nome...
import { mkdirSync, statSync } from 'node:fs'
import sharp from 'sharp'
const from = process.env.ARTE_TMP ?? '/tmp/folego-arte'
const preview = process.env.ARTE_PROVA
const medals = process.argv[2] === 'medalhas'
const names = process.argv.slice(medals ? 3 : 2)
const dir = preview ?? new URL(`../../src/assets/${medals ? 'medalhas' : 'objetos'}/`, import.meta.url).pathname
mkdirSync(dir, { recursive: true })
const SIDE = medals ? 640 : 1280
const SIZES = medals ? [['', 320, 80]] : [['', 640, 82], ['-mini', 160, 82]]
// Sombra só em preto transparente: serve a qualquer parede e nunca vira halo claro.
const INK = [0, 0, 0], DEPTH = 0.85

const raw = (file) => sharp(`${from}/${file}.png`).resize(SIDE, SIDE).toColourspace('srgb').ensureAlpha().raw({ depth: 'uchar' }).toBuffer()
for (const name of names) {
  const [piece, floor] = await Promise.all([raw(name), raw(`${name}-sombra`)])
  // O chão sem sombra é o ponto mais claro; o resto é quanta luz falta.
  const light = Float32Array.from({ length: SIDE * SIDE }, (_, i) => floor[i * 4 + 3] < 250 ? 1 : (floor[i * 4 + 1] / 255) ** 2.2)
  const open = [...light.filter((l, i) => i % 97 === 0 && l < 1)].sort((a, b) => a - b).at(-40)
  const out = Buffer.alloc(SIDE * SIDE * 4)
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const i = y * SIDE + x, p = i * 4
    // Some antes da borda do quadro, para nunca aparecer um corte reto.
    const edge = Math.min(x, y, SIDE - 1 - x, SIDE - 1 - y) / SIDE
    const fade = Math.min(1, Math.max(0, edge / 0.075)), soft = fade * fade * (3 - 2 * fade)
    const dark = Math.max(0, 1 - light[i] / open - 0.04) / 0.96
    const s = Math.min(1, dark) * DEPTH * soft
    const a = piece[p + 3] / 255, all = a + s * (1 - a)
    if (all <= 0) continue
    for (let c = 0; c < 3; c++) out[p + c] = Math.round((piece[p + c] * a + INK[c] * s * (1 - a)) / all)
    out[p + 3] = Math.round(all * 255)
  }
  for (const [suffix, side, quality] of SIZES) {
    const file = `${dir}/${name}${suffix}.webp`
    await sharp(out, { raw: { width: SIDE, height: SIDE, channels: 4 } }).resize(side, side, { kernel: 'lanczos3' }).sharpen(side < 200 ? { sigma: 0.6 } : { sigma: 0.4 })
      .webp({ quality, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile(file)
    console.log(name + suffix, (statSync(file).size / 1024).toFixed(1), 'kB')
  }
}
