// obras.txt + retratos.txt -> public/arte/**.webp + src/content/art.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { edges } from './bordas.mjs'
import { cached, polite, record, TMP } from './fontes.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const here = (f) => fileURLToPath(new URL(f, import.meta.url))
const again = process.argv.includes('tudo')
for (const d of ['p', 'autores']) mkdirSync(`${root}public/arte/${d}`, { recursive: true })
mkdirSync(`${TMP}/corte`, { recursive: true })

const rows = (file) => (existsSync(here(file)) ? readFileSync(here(file), 'utf8') : '').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.split('|').map((s) => s.trim()))

/** Aperta o quadrado quando sobrou papel, moldura ou legenda na beira: na parede escura qualquer filete claro salta. */
async function trim(png, as) {
  for (let go = 0; go < 3 && !as; go++) {
    const { width: n } = await sharp(png).metadata()
    const [top, right, bottom, left] = [0, 1, 2, 3]
    const cut = [0, 0, 0, 0]
    for (const e of await edges(png)) cut[e.side] = Math.ceil((e.depth + 0.006) * n)
    if (!cut.some(Boolean)) break
    const w = n - cut[left] - cut[right]
    const h = n - cut[top] - cut[bottom]
    const side = Math.min(w, h)
    // O excesso sai do lado que não tinha sobra, dividido ao meio.
    png = await sharp(png).extract({ left: cut[left] + Math.floor((w - side) / 2), top: cut[top] + Math.floor((h - side) / 2), width: side, height: side }).png({ compressionLevel: 1 }).toBuffer()
  }
  return sharp(png).resize(640, 640).png().toBuffer()
}

/**
 * Recorte "x,y,lado": centro em fração da imagem e lado em fração do menor lado.
 * "*.9" tira 5% de cada borda (moldura, margem do papel) e deixa o sharp procurar o assunto no resto.
 * "!" no fim guarda o recorte como está, sem apertar as bordas.
 */
async function square(buf, crop) {
  const flat = await sharp(buf, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).toColourspace('srgb').resize(2600, 2600, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 1 }).toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = flat.info
  if (!crop || crop[0] === '*') {
    const keep = Number(crop.slice(1) || 1)
    const area = { left: Math.round(w * (1 - keep) / 2), top: Math.round(h * (1 - keep) / 2), width: Math.floor(w * keep), height: Math.floor(h * keep) }
    const inner = await sharp(flat.data).extract(area).png({ compressionLevel: 1 }).toBuffer()
    const cut = Math.min(1280, area.width, area.height)
    return trim(await sharp(inner).resize(cut, cut, { fit: 'cover', position: sharp.strategy.attention }).png({ compressionLevel: 1 }).toBuffer())
  }
  const asIs = crop.endsWith('!')
  const [x, y, s = 1] = crop.replace('!', '').split(',').map(Number)
  const side = Math.floor(Math.min(w, h) * s)
  const left = Math.max(0, Math.min(w - side, Math.round(x * w - side / 2)))
  const top = Math.max(0, Math.min(h - side, Math.round(y * h - side / 2)))
  return trim(await sharp(flat.data).extract({ left, top, width: side, height: side }).png({ compressionLevel: 1 }).toBuffer(), asIs)
}

// Cor em OKLab: distância e clareza parecidas com as do olho.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)
function toLab(...rgb) {
  const [r, g, b] = rgb.map((c) => lin(c / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function toRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
function hex(L, C, h) {
  for (let c = C; ; c -= 0.003) {
    const rgb = toRgb([L, Math.max(0, c) * Math.cos(h), Math.max(0, c) * Math.sin(h)])
    if (c <= 0 || rgb.every((v) => v > -0.001 && v < 1.001)) return `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, gam(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('')}`
  }
}
const lum = (h) => [1, 3, 5].reduce((n, i, k) => n + [0.2126, 0.7152, 0.0722][k] * lin(parseInt(h.slice(i, i + 2), 16) / 255), 0)
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

/**
 * Fundo: o matiz mais marcante da obra, não a média (a média de quase toda pintura é marrom).
 * Papel envelhecido e verniz puxam tudo para o ocre, então matiz pardo e apagado pesa menos.
 */
const WALLS = [
  { deg: 14, L: 0.31, C: 0.1 }, // vinho
  { deg: 40, L: 0.355, C: 0.09 }, // terracota queimada
  { deg: 160, L: 0.325, C: 0.062 }, // verde garrafa
  { deg: 215, L: 0.335, C: 0.062 }, // petróleo
  { deg: 262, L: 0.305, C: 0.085 }, // azul noite
  { deg: 332, L: 0.31, C: 0.085 }, // ameixa
]
async function colours(png) {
  const data = await sharp(png).resize(96, 96).removeAlpha().raw().toBuffer()
  const BINS = 36
  const weight = Array(BINS).fill(0)
  const chroma = Array(BINS).fill(0)
  const light = Array(BINS).fill(0)
  const px = []
  for (let i = 0; i < data.length; i += 3) {
    const [L, a, b] = toLab(data[i], data[i + 1], data[i + 2])
    px.push(L)
    const C = Math.hypot(a, b)
    if (C < 0.035 || L < 0.12) continue
    const h = Math.atan2(b, a)
    const deg = ((h * 180) / Math.PI + 360) % 360
    const dull = deg > 34 && deg < 128 ? 0.3 * Math.min(2.2, (C / 0.12) ** 2) : deg <= 34 || deg > 345 ? 0.6 : 1
    const w = C ** 1.6 * dull
    const bin = Math.floor(deg / (360 / BINS))
    weight[bin] += w
    chroma[bin] += w * C
    light[bin] += w * L
  }
  const at = (list, i) => list[(i + BINS) % BINS]
  const peaks = weight.map((_, i) => {
    const w = at(weight, i - 1) + at(weight, i) + at(weight, i + 1)
    const sum = (list) => at(list, i - 1) + at(list, i) + at(list, i + 1)
    return { w, C: w ? sum(chroma) / w : 0, L: w ? sum(light) / w : 0, deg: (i + 0.5) * (360 / BINS) }
  }).sort((a, b) => b.w - a.w)
  // Oliva, mostarda e verniz escurecidos viram lama: vale o próximo matiz da obra (o céu, o telhado) e, sem ele, o vizinho limpo.
  const muddy = (p) => p.deg > 62 && p.deg < 132
  const varnish = (p) => p.deg > 34 && p.deg <= 62 && p.C < 0.12
  const strong = (p, share) => p.w > peaks[0].w * share
  const main = { ...(peaks.find((p) => !muddy(p) && !varnish(p) && strong(p, 0.1)) ?? peaks.find((p) => !muddy(p) && strong(p, 0.04)) ?? peaks[0]) }
  if (muddy(main)) main.deg = main.deg < 100 ? 42 : 155
  const turn = (from, to) => ((to - from + 540) % 360) - 180
  const gap = (p) => Math.abs(turn(p.deg, main.deg))
  // Obra quase sem cor: azul-noite.
  if (main.w < 0.25) main.deg = 262
  const rad = (deg) => (deg * Math.PI) / 180
  // Parede de museu: o matiz da obra anda até perto do tom de parede vizinho, que dá a clareza e a sobriedade.
  const wall = WALLS.reduce((a, b) => (Math.abs(turn(main.deg, b.deg)) < Math.abs(turn(main.deg, a.deg)) ? b : a))
  const tone = main.deg + turn(main.deg, wall.deg) * 0.7
  let L = wall.L + Math.max(-0.02, Math.min(0.025, (main.L - 0.5) * 0.12))
  let ground
  do { ground = hex(L, wall.C, rad(tone)); L -= 0.005 } while (contrast(ground, '#ffffff') < 8)
  // Destaque: de preferência um segundo matiz da obra, bem longe do primeiro.
  const other = peaks.filter((p) => gap(p) >= 40 && p.w > main.w * 0.05)[0] ?? main
  let bright = Math.max(other.L, 0.74)
  let spot
  do { spot = hex(bright, Math.max(0.07, Math.min(0.15, other.C * 1.2)), rad(other.deg)); bright += 0.01 } while (contrast(spot, ground) < 4.5 && bright < 0.97)
  const foot = px.slice(Math.floor(px.length * 2 / 3))
  return { ground, spot, low: foot.reduce((n, l) => n + l, 0) / foot.length > 0.6 ? 1 : 0 }
}

/** Corta uma vez e guarda; mudar a chave ou o recorte em obras.txt refaz. */
async function picture(r, key, crop, id, sizes, grey = false) {
  const cut = `${TMP}/corte/${id}~${key}~${crop.replace(/[^\d.*!]/g, '_').replace('*', 'auto')}.png`
  const fresh = !existsSync(cut)
  const png = fresh ? await square(await cached('img', key, () => polite(r.image, { binary: true })), crop) : readFileSync(cut)
  if (fresh) writeFileSync(cut, png)
  for (const [file, size, quality, most] of sizes) {
    if (!fresh && !again && existsSync(file)) continue
    // Pincelada miúda pesa muito: baixa a qualidade só nessas, até caber.
    let webp
    for (let q = quality; ; q -= 5) {
      webp = await sharp(png).resize(size, size).greyscale(grey).webp({ quality: q, effort: 6, smartSubsample: true }).toBuffer()
      if (webp.length <= most || q <= 50) break
    }
    writeFileSync(file, webp)
  }
  return png
}

const MUSEUMS = []
const museum = (name) => { const at = MUSEUMS.indexOf(name); return at < 0 ? MUSEUMS.push(name) - 1 : at }
const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
// As fichas vêm em inglês: "mid 19th century" vira "meados do séc. XIX".
const ROMAN = { 12: 'XII', 13: 'XIII', 14: 'XIV', 15: 'XV', 16: 'XVI', 17: 'XVII', 18: 'XVIII', 19: 'XIX', 20: 'XX' }
const PART = { early: 'início do ', mid: 'meados do ', late: 'fim do ' }
const when = (y) => String(y).replace(/^(ca?\.|about|around|circa|probably)\s*/i, 'c. ').replace(/\s*\(.*$/, '').replace(/\s+and\s+.*$/, '')
  .replace(/^(?:after|begun|possibly) (\d{4})$/, 'c. $1').replace(/^(\d{4}s?) or (?:later|after)$/, 'c. $1').replace(/^early or mid-(\d+)s$/, 'c. $1').replace(/^(?:(early|mid|late)[- ])?(\d\d)th[- ]century$/i, (_, part, n) => `${PART[part?.toLowerCase()] ?? ''}séc. ${ROMAN[n]}`)
  .replace(/^(early|mid|late)[- ](\d{4})s$/i, 'c. $2').replace(/^(\d{4})s$/, 'c. $1').replace(/[.,;]+$/, '')
const NAMES = existsSync(here('nomes.json')) ? JSON.parse(readFileSync(here('nomes.json'), 'utf8')) : {}
const person = (a) => NAMES[a] ?? a.replace(/\s*\(.*$/, '').trim()

const bad = []
async function each(list, job) {
  let next = 0
  const out = []
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (next < list.length) {
      const at = next++
      try {
        const r = await record(list[at][0])
        if (!r) throw new Error('sem licença livre na ficha')
        out[at] = await job(r, list[at])
      } catch (e) { bad.push(`${list[at][1]}: ${e.message}`) }
    }
  }))
  return out.filter(Boolean)
}

const works = await each(rows('obras.txt'), async (r, [key, id, title, styles, tags = '', crop = '', year = '', artist = '', house = '']) => {
  const png = await picture(r, key, crop, id, [[`${root}public/arte/${id}.webp`, 640, 72, 38e3], [`${root}public/arte/p/${id}.webp`, 200, 66, 7e3]])
  const c = await colours(png)
  return [id, title, artist || person(r.artist), year || when(r.year), house || r.museum, r.url, styles, tags, c.ground, c.spot, c.low]
})
const faces = await each(rows('retratos.txt'), async (r, [key, id, name, crop = '', credit = '', tone = '']) => {
  await picture(r, key, crop, id, [[`${root}public/arte/autores/${id}.webp`, 480, 76, 40e3]], tone === 'cinza')
  return { id, name, credit: credit || [r.artist, r.year].filter(Boolean).join(', '), url: r.url }
})

const lines = works.map(([id, work, artist, year, house, url, styles, tags, ground, spot, low]) => `  [${[id, work, artist, year].map(q).join(', ')}, ${museum(house)}, ${q(url)}, ${q(styles)}, ${q(tags)}, ${q(ground)}, ${q(spot)}, ${low}],`)
writeFileSync(`${root}src/content/art.ts`, `import type { Style } from '../music/song.ts'

/** Gerado por scripts/capas/gerar.mjs a partir de obras.txt: não edite à mão. Só obras CC0 ou em domínio público. */
export interface Artwork {
  /** Nome do arquivo em /arte (640 px) e /arte/p (200 px). */
  id: string
  work: string
  /** Vazio quando a obra é anônima. */
  artist: string
  year: string
  museum: string
  /** Ficha da obra, com a licença. */
  url: string
  shelves: Shelf[]
  /** Assuntos, para casar com o título da música. */
  about: string[]
  /** O matiz mais marcante da obra, escurecido: fundo de tela para texto branco. */
  ground: string
  /** Segunda cor da obra, viva, para destaque sobre o fundo. */
  spot: string
  /** O terço de baixo da capa é claro ou escuro. */
  low: 'light' | 'dark'
}

/** "moderna" é a estante das músicas famosas que ainda não têm notas. */
export type Shelf = Style | 'moderna'

const SHELVES: Record<string, Shelf> = { i: 'infantil', b: 'brasileira', f: 'folk', c: 'classica', e: 'celta', u: 'blues', n: 'natal', h: 'hinos', d: 'dancas', p: 'propria', m: 'moderna' }
const MUSEUMS = [${MUSEUMS.map(q).join(', ')}]

type Row = [id: string, work: string, artist: string, year: string, museum: number, url: string, shelves: string, about: string, ground: string, spot: string, low: 0 | 1]
const ROWS: Row[] = [
${lines.join('\n')}
]

export const ART: Artwork[] = ROWS.map(([id, work, artist, year, museum, url, shelves, about, ground, spot, low]) => ({
  id, work, artist, year, museum: MUSEUMS[museum]!, url, shelves: [...shelves].map((s) => SHELVES[s]!), about: about ? about.split(' ') : [], ground, spot, low: low ? 'light' : 'dark',
}))

/** Nome curto do autor e o arquivo do retrato em /arte/autores. */
export const PORTRAITS: Record<string, string> = {
${faces.map((f) => `  ${q(f.name)}: ${q(f.id)},`).join('\n')}
}
`)
writeFileSync(`${TMP}/feitas.json`, JSON.stringify(works.map((w) => [w[0], w[8], w[9]])))
writeFileSync(`${TMP}/rostos.json`, JSON.stringify(faces))

// Capa que saiu da lista sai da pasta.
if (!bad.length) {
  const keep = new Set([...works.map((w) => w[0]), ...faces.map((f) => f.id)].map((id) => `${id}.webp`))
  for (const d of ['', 'p/', 'autores/']) for (const f of readdirSync(`${root}public/arte/${d}`)) if (f.endsWith('.webp') && !keep.has(f)) rmSync(`${root}public/arte/${d}${f}`)
}
console.log(works.length, 'obras,', faces.length, 'retratos')
if (bad.length) console.log(bad.join('\n'))
