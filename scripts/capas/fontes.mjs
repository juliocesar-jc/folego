// Lê a ficha de uma obra no próprio museu e só devolve o que é CC0 ou domínio público declarado.
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

export const TMP = process.env.CAPAS_TMP ?? '/tmp/folego-capas'
const UA = 'art-curation-script/1.0'
for (const d of ['ficha', 'img', 'mini']) mkdirSync(`${TMP}/${d}`, { recursive: true })
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

/** Um pedido por vez em cada servidor, com pausa curta entre eles. */
const lines = new Map()
export function polite(url, { binary = false, gap = 60 } = {}) {
  if (process.env.CAPAS_SEM_REDE) return Promise.reject(new Error('fora do cache'))
  const host = new URL(url).host
  const slow = host.startsWith('upload.wikimedia') ? 4000 : host.includes('wikimedia') ? 400 : host.includes('metmuseum') ? 80 : gap
  const run = async () => {
    for (let go = 0; ; go++) {
      await wait(slow)
      const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) }).catch((e) => ({ ok: false, status: String(e) }))
      if (r.ok && binary) return Buffer.from(await r.arrayBuffer())
      const data = r.ok ? await r.json() : null
      // A busca do Commons responde 200 com um erro dentro quando está cheia.
      if (data && !data.error) return data
      if (r.status === 404 || go > 5) throw new Error(`${r.status} ${url}`)
      await wait(Number(r.headers?.get?.('retry-after') ?? 0) * 1000 || 2000 * 2 ** go)
    }
  }
  // Os museus aguentam poucas conexões ao mesmo tempo sem reclamar.
  const lanes = lines.get(host) ?? Array.from({ length: host.includes('wikimedia') ? 1 : 3 }, () => Promise.resolve())
  lines.set(host, lanes)
  const at = (lanes.turn = ((lanes.turn ?? -1) + 1) % lanes.length)
  const job = lanes[at].then(run)
  lanes[at] = job.catch(() => {})
  return job
}

export const cached = async (kind, name, make) => {
  const file = `${TMP}/${kind}/${name}`
  if (existsSync(file)) return kind === 'ficha' ? JSON.parse(readFileSync(file, 'utf8')) : readFileSync(file)
  const data = await make()
  writeFileSync(file, kind === 'ficha' ? JSON.stringify(data) : data)
  return data
}

const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

// Cleveland Museum of Art
export const CMA_FIELDS = 'id,share_license_status,title,creation_date,creation_date_latest,creators,technique,type,department,images,url,culture'
export function cma(o) {
  if (o.share_license_status !== 'CC0' || !o.images?.web) return null
  const c = o.creators?.[0]
  return {
    key: `cma-${o.id}`, title: strip(o.title), artist: c ? c.description.replace(/\s*\(.*$/, '') : '', death: Number(c?.death_year) || null, year: o.creation_date ?? '', last: o.creation_date_latest,
    medium: o.technique ?? '', museum: 'Cleveland Museum of Art', url: o.url, thumb: o.images.web.url, image: (o.images.print ?? o.images.web).url, license: 'CC0', culture: o.culture?.[0] ?? '',
  }
}

// Metropolitan Museum of Art
export function met(o) {
  if (o.isPublicDomain !== true || !o.primaryImageSmall) return null
  return {
    key: `met-${o.objectID}`, title: strip(o.title), artist: o.artistDisplayName || '', death: Number(o.artistEndDate) || null, year: o.objectDate ?? '', last: o.objectEndDate,
    medium: o.medium ?? '', museum: 'The Metropolitan Museum of Art', url: o.objectURL, thumb: o.primaryImageSmall, image: o.primaryImage || o.primaryImageSmall, license: 'CC0', culture: o.culture || o.artistNationality || '',
  }
}

// Wikimedia Commons: só licença escrita como domínio público ou CC0
export function commons(page) {
  const i = page.imageinfo?.[0]
  const m = i?.extmetadata
  if (!m || !/^(Public domain|CC0|PDM|CC0 1\.0)/i.test(m.LicenseShortName?.value ?? '')) return null
  return {
    key: `wmc-${page.pageid}`, title: strip(m.ObjectName?.value ?? page.title.replace(/^File:|\.\w+$/g, '')), artist: strip(m.Artist?.value ?? ''), death: null, year: strip(m.DateTimeOriginal?.value ?? ''), last: null,
    medium: '', museum: strip(m.Credit?.value ?? '').slice(0, 80) || 'Wikimedia Commons', url: i.descriptionurl, thumb: i.thumburl, // Os tamanhos prontos do Commons; o original pesa no servidor deles e é cortado depressa.
    image: i.width > 1280 ? i.thumburl.replace(/\/\d+px-/, '/1280px-') : i.width > 960 ? i.thumburl.replace(/\/\d+px-/, '/960px-') : i.url, license: m.LicenseShortName.value, culture: '', file: page.title,
  }
}

// National Gallery of Art: tabelas abertas em CSV (github.com/NationalGalleryOfArt/opendata), na pasta TMP/nga
export async function* csv(file) {
  let head = null
  let row = []
  let cell = ''
  let quoted = false
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    if (quoted) cell += '\n'
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (quoted) {
        if (c !== '"') cell += c
        else if (line[i + 1] === '"') cell += line[++i]
        else quoted = false
      } else if (c === '"') quoted = true
      else if (c === ',') { row.push(cell); cell = '' } else cell += c
    }
    if (quoted) continue
    row.push(cell)
    cell = ''
    if (!head) head = row
    else yield Object.fromEntries(head.map((h, i) => [h, row[i]]))
    row = []
  }
}
let nga = null
export function ngaAll() {
  return (nga ??= (async () => {
    const file = `${TMP}/nga/resumo.json`
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
    const pics = new Map()
    for await (const p of csv(`${TMP}/nga/published_images.csv`)) if (p.openaccess === '1' && p.viewtype === 'primary' && Number(p.width) >= 800) pics.set(p.depictstmsobjectid, p)
    const death = new Map()
    for await (const c of csv(`${TMP}/nga/constituents.csv`)) death.set(c.constituentid, Number(c.endyear) || null)
    const artist = new Map()
    for await (const c of csv(`${TMP}/nga/objects_constituents.csv`)) if (c.roletype === 'artist' && !artist.has(c.objectid)) artist.set(c.objectid, death.get(c.constituentid) ?? null)
    const all = []
    for await (const o of csv(`${TMP}/nga/objects.csv`)) {
      const p = pics.get(o.objectid)
      if (!p) continue
      all.push({
        key: `nga-${o.objectid}`, title: strip(o.title), artist: o.attribution, death: artist.get(o.objectid) ?? null, year: o.displaydate, last: Number(o.endyear) || null, medium: o.medium,
        museum: 'National Gallery of Art, Washington', url: `https://www.nga.gov/artworks/${o.objectid}`, thumb: `${p.iiifurl}/full/!500,500/0/default.jpg`, image: `${p.iiifurl}/full/!2000,2000/0/default.jpg`, license: 'CC0', culture: '',
        kind: o.classification, sub: o.subclassification, about: p.assistivetext,
      })
    }
    writeFileSync(file, JSON.stringify(all))
    return all
  })())
}

/** A ficha pela chave: "met-45434", "cma-152499", "nga-1234" ou "wmc-999". */
export async function record(key) {
  const [src, id] = key.split('-')
  if (src === 'nga') return (await ngaAll()).find((o) => o.key === key) ?? null
  if (src === 'cma') return cma(await cached('ficha', `${key}.json`, async () => (await polite(`https://openaccess-api.clevelandart.org/api/artworks/${id}`)).data))
  if (src === 'met') return met(await cached('ficha', `${key}.json`, () => polite(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`)))
  if (src === 'wmc') return commons(await cached('ficha', `${key}.json`, async () => (await polite(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=500&pageids=${id}`)).query.pages[id]))
  throw new Error(key)
}
/** Morto até 1955, ou anônimo de obra antiga. */
export const old = (r) => (r.death ? r.death <= 1955 : (r.last ?? 9999) <= 1900 || (!r.artist && (r.last ?? 9999) <= 1925)) && (r.last ?? 0) <= 1945
