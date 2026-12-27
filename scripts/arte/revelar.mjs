// Dos PNG do Blender às imagens do app: recorta rente, reduz e grava em WebP. Uso: node scripts/arte/revelar.mjs gaita cena-flauta ...
import { statSync } from 'node:fs'
import sharp from 'sharp'
const from = process.env.ARTE_TMP ?? '/tmp/folego-arte'
const FIELD = { gaita: '#ffc629', flauta: '#0b7554', escaleta: '#a5d6ff' }
const SHADOW = { gaita: [0.72, 1.05, 1.3], flauta: [1.2, 0.9, 0.95], escaleta: [1.15, 0.95, 0.75] }
const out = (name) => new URL(`../../src/assets/${name}.webp`, import.meta.url).pathname
const size = (name) => console.log(name, Math.round(statSync(out(name)).size / 1024), 'kB')
for (const name of process.argv.slice(2)) {
  if (name.startsWith('cena-')) {
    // O fundo é a cor exata do campo: a imagem encosta na página sem emenda. A sombra pende para a cor do campo, não para o cinza.
    const { data, info } = await sharp(`${from}/${name}.png`).toColourspace('srgb').ensureAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true })
    const [field, bend] = [FIELD[name.slice(5)], SHADOW[name.slice(5)]]
    const paint = [1, 3, 5].map((i) => parseInt(field.slice(i, i + 2), 16))
    const rgb = Buffer.alloc(info.width * info.height * 3)
    for (let i = 0; i < info.width * info.height; i++) {
      const a = data[i * 4 + 3] / 255
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(255, Math.round(data[i * 4 + c] * a + paint[c] * (1 - a) ** bend[c]))
    }
    await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toFile(out(name))
    size(name)
    continue
  }
  const { data, info } = await sharp(`${from}/${name}.png`).toColourspace('srgb').ensureAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true })
  let [x0, y0, x1, y1] = [info.width, info.height, 0, 0]
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] < 10) continue
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
  }
  const cut = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }).png().toBuffer()
  for (const [suffix, width] of [['', 1800], ['-mini', 400]]) {
    await sharp(cut).resize(width).webp({ quality: 88, alphaQuality: 95, smartSubsample: true }).toFile(out(name + suffix))
    size(name + suffix)
  }
}
