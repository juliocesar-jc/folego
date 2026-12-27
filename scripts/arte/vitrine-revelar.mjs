// Dos quadros tratados (.u16) ao que o app carrega: a imagem principal em src/assets e um pacote AVIF por sequência em public/vitrine.
// Uso: node scripts/arte/vitrine-revelar.mjs gaita larga [qualidade]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
const [, , inst, comp, q = '50'] = process.argv
const from = `${process.env.ARTE_TMP ?? '/tmp/folego-arte'}/${inst}-${comp}${process.env.SUFIXO ?? ''}`
const root = new URL('../../', import.meta.url).pathname
const [W, H] = comp === 'larga' ? [1920, 912] : [860, 900]
const info = JSON.parse(readFileSync(`${from}/fim.json`))
const names = readdirSync(from).filter((f) => f.endsWith('.u16')).sort()
const k = W / info.larg
// Só o retângulo que muda entre os quadros vai no pacote: menos memória no aparelho.
const even = (v, up) => (up ? Math.ceil(v / 8) : Math.floor(v / 8)) * 8
const x = Math.max(0, even(info.x0 * k - 4)), y = Math.max(0, even(info.y0 * k - 4))
const w = Math.min(W, even(info.x1 * k + 4, true)) - x, h = Math.min(H, even(info.y1 * k + 4, true)) - y
const seedNoise = (() => { let s = 7; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647); return Float32Array.from({ length: W * H }, () => r() - r()) })()
/** Reduz em 16 bits e só então passa a 8, com um grão fixo que desmancha as faixas do degradê. */
async function frame(name) {
  const raw = readFileSync(`${from}/${name}`), px = new Uint16Array(raw.buffer, raw.byteOffset, raw.length / 2)
  const { data } = await sharp(px, { raw: { width: info.larg, height: info.alt, channels: 3 } }).toColourspace('rgb16').resize(W, H, { kernel: 'lanczos3' }).raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true })
  const wide = new Uint16Array(data.buffer, data.byteOffset, data.length / 2), out = Buffer.alloc(W * H * 3)
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(wide[i * 3 + c] / 257 + seedNoise[i] * 0.5)))
  return sharp(out, { raw: { width: W, height: H, channels: 3 } })
}
const middle = '16.u16'
const main = await (await frame(middle)).webp({ quality: 90, smartSubsample: true, effort: 6 }).toBuffer()
writeFileSync(`${root}src/assets/vitrine-${inst}-${comp}.webp`, main)
if (names.length < 9) { console.log(inst, comp, 'principal', main.length >> 10, 'kB, sem pacote'); process.exit() }
const parts = await Promise.all(names.map(async (n) => (await frame(n)).extract({ left: x, top: y, width: w, height: h }).avif({ quality: Number(q), effort: 6, chromaSubsampling: '4:2:0' }).toBuffer()))
// Cabeçalho: tamanho do JSON (4 bytes), JSON com o recorte e os tamanhos, depois os quadros em fila.
const head = Buffer.from(JSON.stringify({ w: W, h: H, box: [x, y, w, h], sizes: parts.map((p) => p.length) }))
const size = Buffer.alloc(4); size.writeUInt32LE(head.length)
const pack = Buffer.concat([size, head, ...parts])
mkdirSync(`${root}public/vitrine/v2`, { recursive: true })
writeFileSync(`${root}public/vitrine/v2/${inst}-${comp}.pack`, pack)
console.log(inst, comp, 'principal', main.length >> 10, 'kB, pacote', pack.length >> 10, 'kB', names.length, 'quadros, recorte', x, y, w, h)
// A cor em que a imagem termina, nas quatro bordas: a página é pintada com ela.
const WALL = { gaita: '#35111d', flauta: '#0c3334', escaleta: '#17214a' }
const sky = `${root}src/assets/vitrine.json`, all = existsSync(sky) ? JSON.parse(readFileSync(sky)) : {}
all[inst] = { edge: WALL[inst] }
writeFileSync(sky, JSON.stringify(all, null, 2) + '\n')
if (process.env.PROVA) for (const [i, n] of names.entries()) writeFileSync(`${from}/${n.slice(0, 2)}.png`, await sharp(parts[i]).png().toBuffer())
