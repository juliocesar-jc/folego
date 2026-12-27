// Busca candidatas e monta folhas de contato: node garimpo.mjs <nome> <arquivo-de-buscas.json>
// Buscas: [["cma","moon",{type:"Print"}], ["met","ship",{departmentId:21}], ["nga","regex",{kind:"Painting"}], ["wmc","termo"], ["wmc","Nome da categoria",{cat:1}], ["ids","wmc-1,met-2"]]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { cached, CMA_FIELDS, cma, commons, met, ngaAll, old, polite, record, TMP } from './fontes.mjs'

const [name, file, perArg] = process.argv.slice(2)
const searches = JSON.parse(readFileSync(file, 'utf8'))
const hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36)
const seenFile = `${TMP}/vistas.json`
const seen = new Set(existsSync(seenFile) ? JSON.parse(readFileSync(seenFile, 'utf8')) : [])

async function find([src, q, opt = {}]) {
  if (src === 'ids') return Promise.all(q.split(',').map((key) => record(key).catch(() => null)))
  const per = opt.n ?? Number(perArg ?? 40)
  const tag = `busca-${src}-${hash(JSON.stringify([q, opt]))}.json`
  if (src === 'cma') {
    const { n, ...extra } = opt
    const url = new URL('https://openaccess-api.clevelandart.org/api/artworks/')
    url.search = new URLSearchParams({ q, cc0: 1, has_image: 1, limit: per, fields: CMA_FIELDS, ...extra })
    return (await cached('ficha', tag, () => polite(String(url)))).data.map(cma)
  }
  if (src === 'met') {
    const { n, ...extra } = opt
    const url = new URL('https://collectionapi.metmuseum.org/public/collection/v1.1/search')
    url.search = new URLSearchParams({ q, hasImages: true, isPublicDomain: true, limit: per, offset: 0, ...extra })
    const { objectIDs } = await cached('ficha', tag, () => polite(String(url)))
    return Promise.all((objectIDs ?? []).slice(0, per).map((id) => record(`met-${id}`).catch(() => null)))
  }
  if (src === 'nga') {
    const re = new RegExp(q, 'i')
    const by = opt.by && new RegExp(opt.by, 'i')
    return (await ngaAll()).filter((o) => (!opt.kind || o.kind === opt.kind) && (!by || by.test(o.artist)) && re.test(opt.full ? `${o.title} ${o.about}` : o.title)).slice(0, per)
  }
  if (src === 'wmc') {
    // Categoria não passa pela busca do Commons, que vive cheia.
    const from = opt.cat ? `generator=categorymembers&gcmtype=file&gcmlimit=${Math.min(50, per)}${opt.sort ? `&gcmsort=timestamp&gcmdir=${opt.sort}` : ''}&gcmtitle=${encodeURIComponent(`Category:${q}`)}` : `generator=search&gsrnamespace=6&gsrlimit=${Math.min(50, per)}&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}`
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&${from}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=500`
    const { query } = await cached('ficha', tag, () => polite(url))
    return Object.values(query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map(commons)
  }
}

const got = new Map()
const lists = await Promise.all(searches.map((s) => find(s).catch((e) => (console.error(s, e.message), []))))
for (const r of lists.flat()) if (r && !seen.has(r.key) && !got.has(r.key) && (r.key.startsWith('wmc') || old(r))) got.set(r.key, r)

/** Fora as fotos de catálogo cinza e as imagens lavadas, antes de gastar olho. */
async function look(r) {
  try {
    const raw = await cached('mini', `${r.key}.jpg`, async () => sharp(await polite(r.thumb, { binary: true })).resize(400, 400, { fit: 'outside', withoutEnlargement: false }).flatten({ background: '#fff' }).jpeg({ quality: 85 }).toBuffer())
    const { data } = await sharp(raw).resize(32, 32, { fit: 'cover' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
    let sat = 0
    const lum = []
    for (let i = 0; i < data.length; i += 3) {
      sat += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])
      lum.push(0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2])
    }
    const mean = lum.reduce((a, b) => a + b) / lum.length
    const spread = Math.sqrt(lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length)
    return { ...r, raw, score: sat / 1024 + spread }
  } catch (e) { return null }
}
const all = (await Promise.all([...got.values()].map(look))).filter((r) => r && r.score > 62)
const [COLS, ROWS, SIZE] = [9, 6, 164]
mkdirSync(`${TMP}/folhas`, { recursive: true })
const index = []
for (let p = 0; p * COLS * ROWS < all.length; p++) {
  const page = all.slice(p * COLS * ROWS, (p + 1) * COLS * ROWS)
  const layers = await Promise.all(page.map(async (r, i) => {
    const n = p * COLS * ROWS + i + 1
    index[n] = r.key
    const label = Buffer.from(`<svg width="${SIZE}" height="18"><rect width="34" height="18" fill="#fff"/><text x="3" y="14" font-size="14" font-weight="bold" font-family="sans-serif">${n}</text></svg>`)
    return { input: await sharp(r.raw).resize(SIZE, SIZE, { fit: 'cover', position: sharp.strategy.attention }).composite([{ input: label, top: 0, left: 0 }]).png().toBuffer(), left: (i % COLS) * (SIZE + 4), top: Math.floor(i / COLS) * (SIZE + 4) }
  }))
  await sharp({ create: { width: COLS * (SIZE + 4), height: Math.ceil(page.length / COLS) * (SIZE + 4), channels: 3, background: '#111' } }).composite(layers).png().toFile(`${TMP}/folhas/${name}-${p}.png`)
}
if (existsSync(seenFile)) for (const k of JSON.parse(readFileSync(seenFile, 'utf8'))) seen.add(k)
for (const r of all) seen.add(r.key)
writeFileSync(seenFile, JSON.stringify([...seen]))
writeFileSync(`${TMP}/folhas/${name}.json`, JSON.stringify(all.map(({ raw, about, ...r }, i) => ({ n: i + 1, ...r }))))
console.log(name, got.size, 'achadas,', all.length, 'na folha,', Math.ceil(all.length / COLS / ROWS), 'páginas')
