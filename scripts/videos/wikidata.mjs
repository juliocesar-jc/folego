// Vídeos originais: a propriedade P1651 (código do vídeo no YouTube) da Wikidata, CC0, cruzada com public/catalogo.tsv.
// Uso: node scripts/videos/wikidata.mjs pasta-de-trabalho   → pasta/candidatos.tsv
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) throw new Error('Diga a pasta de trabalho')
mkdirSync(join(dir, 'wd'), { recursive: true })
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
const tag = (v) => createHash('sha1').update(v).digest('hex').slice(0, 8)

async function ask(name, query) {
  const file = join(dir, 'wd', `${name}-${tag(query)}.tsv`)
  if (existsSync(file)) return rowsOf(readFileSync(file, 'utf8'))
  for (let turn = 0; turn < 6; turn++) {
    await wait(1500 * (turn + 1))
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST', body: new URLSearchParams({ query }),
      headers: { accept: 'text/tab-separated-values', 'user-agent': 'music-video-index/1.0 (open source script)' },
    }).catch(() => null)
    const text = r?.ok ? await r.text() : ''
    if (!text || /java\.|TimeoutException/.test(text.slice(-3000))) { console.log(name, 'de novo', r?.status); continue }
    writeFileSync(file, text)
    return rowsOf(text)
  }
  throw new Error(`${name}: sem resposta`)
}
const rowsOf = (t) => t.split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'))
const id = (uri = '') => uri.match(/Q\d+/)?.[0]
const text = (v = '') => v.replace(/^"|"(@[\w-]+|\^\^.*)?$/g, '').replace(/\\"/g, '"').replace(/\s+/g, ' ').trim()

const songs = new Map()
for (const [k, p] of [['interpretes', 'P175'], ['autores', 'P86']]) {
  for (const [s, y, o] of await ask(k, `SELECT ?s ?y ?p WHERE { ?s wdt:P1651 ?y . ?s wdt:${p} ?p }`)) {
    const it = songs.get(id(s)) ?? songs.set(id(s), { videos: new Set(), people: new Set() }).get(id(s))
    it.videos.add(text(y))
    if (id(o)) it.people.add(id(o))
  }
}
console.log(songs.size, 'obras com vídeo')

const names = new Map()
const LABELS = ['pt-br', 'pt', 'en', 'mul']
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
const all = [...new Set([...songs.keys(), ...[...songs.values()].flatMap((s) => [...s.people])])].sort()
const jobs = chunks(all, 1500)
await Promise.all([0, 1].map(async () => {
  for (let job; (job = jobs.shift());) {
    const labels = LABELS.map((l, i) => `OPTIONAL { ?s rdfs:label ?l${i} . FILTER(LANG(?l${i}) = "${l}") }`).join(' ')
    for (const [q, ...l] of await ask('nomes', `SELECT ?s ?l0 ?l1 ?l2 ?l3 WHERE { VALUES ?s { ${job.map((q) => `wd:${q}`).join(' ')} } ${labels} }`)) names.set(id(q), [...new Set(l.map(text).filter(Boolean))])
  }
}))

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const byTitle = new Map()
readFileSync(new URL('../../public/catalogo.tsv', import.meta.url), 'utf8').split('\n').forEach((l, rank) => {
  const [title, artist, author] = l.split('\t')
  const k = fold(title)
  byTitle.set(k, [...(byTitle.get(k) ?? []), { rank, title, artist, who: ` ${[artist, author].join(' e ').split(/ e |, /).map(fold).filter(Boolean).join(' ')} ` }])
})
const out = new Map()
for (const [q, s] of songs) {
  const people = [...s.people].flatMap((p) => names.get(p) ?? []).map(fold).filter(Boolean)
  for (const t of names.get(q) ?? []) for (const c of byTitle.get(fold(t)) ?? []) {
    if (!people.some((p) => c.who.includes(` ${p} `))) continue
    const row = out.get(c.rank) ?? out.set(c.rank, { ...c, videos: new Set() }).get(c.rank)
    for (const v of s.videos) if (/^[\w-]{11}$/.test(v)) row.videos.add(v)
  }
}
const rows = [...out.values()].filter((r) => r.videos.size).sort((a, b) => a.rank - b.rank)
writeFileSync(join(dir, 'candidatos.tsv'), rows.map((r) => [r.rank, r.title, r.artist, [...r.videos].slice(0, 4).join(',')].join('\t')).join('\n'))
console.log(rows.length, 'músicas do catálogo com vídeo na Wikidata')
