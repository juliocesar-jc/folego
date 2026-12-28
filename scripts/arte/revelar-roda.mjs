// O pandeiro em camadas do mesmo tamanho, de $ARTE_TMP para src/jam. Uso: node revelar-roda.mjs
import { existsSync, statSync } from 'node:fs'
import sharp from 'sharp'

const from = process.env.ARTE_TMP ?? '/tmp/folego-arte'
const dir = new URL('../../src/jam/', import.meta.url).pathname
for (const layer of ['corpo', 4, 8, 12]) {
  const raw = `${from}/pandeiro-${layer}.png`
  if (!existsSync(raw)) continue
  const file = `${dir}pandeiro-${layer}.webp`
  await sharp(raw).toColourspace('srgb').resize(1080, 1080, { kernel: 'lanczos3' }).webp({ quality: 80, alphaQuality: 90, smartSubsample: true, effort: 6 }).toFile(file)
  console.log(file, (statSync(file).size / 1024).toFixed(1), 'kB')
}
