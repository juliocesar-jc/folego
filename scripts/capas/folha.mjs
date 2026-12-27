// Folha de contato do que está em public/arte, com fundo e destaque: node folha.mjs saida.png [colunas] [lado] [de] [ate]
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { TMP } from './fontes.mjs'

const [file, cols = 12, side = 160, from = 0, to = 9999] = process.argv.slice(2)
const [COLS, SIZE] = [Number(cols), Number(side)]
const all = JSON.parse(readFileSync(`${TMP}/feitas.json`, 'utf8')).slice(Number(from), Number(to))
const root = fileURLToPath(new URL('../../public/arte/', import.meta.url))
const [W, H] = [SIZE + 14, SIZE + 34]
const layers = await Promise.all(all.map(async ([id, ground, spot], i) => ({
  input: await sharp({ create: { width: W, height: H, channels: 3, background: ground } }).composite([
    { input: await sharp(`${root}${id}.webp`).resize(SIZE, SIZE).toBuffer(), left: 7, top: 7 },
    { input: Buffer.from(`<svg width="${W}" height="24"><text x="7" y="15" font-size="12" font-family="sans-serif" fill="${spot}">${Number(from) + i + 1} ${id}</text></svg>`), left: 0, top: SIZE + 9 },
  ]).png().toBuffer(), left: (i % COLS) * W, top: Math.floor(i / COLS) * H,
})))
await sharp({ create: { width: COLS * W, height: Math.ceil(all.length / COLS) * H, channels: 3, background: '#fff' } }).composite(layers).png().toFile(file)
