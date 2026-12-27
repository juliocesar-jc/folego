// Índice de músicas conhecidas, com dados CC0 do Wikidata: só título, artista, autores e ano. Nenhuma nota ou letra.
// Uso: node scripts/catalogo/gerar.mjs   (as respostas ficam em .cache, então dá para interromper e continuar)
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const HERE = new URL('.', import.meta.url).pathname
const CACHE = `${HERE}.cache/`
const OUT = `${HERE}../../public/catalogo.tsv`
mkdirSync(CACHE, { recursive: true })

const SONG = 'VALUES ?t { wd:Q7366 wd:Q134556 wd:Q105543609 } ?s wdt:P31 ?t'
// No Brasil, muita música está cadastrada só como faixa.
const TRACK = SONG.replace('Q7366', 'Q7366 wd:Q55850593 wd:Q7302866 wd:Q108352496')
// Fatias por fama, medida pelo número de Wikipédias, para cada consulta caber no limite de 60 s.
const FAME = ['?l >= 12', '?l >= 7 && ?l < 12', '?l >= 5 && ?l < 7', '?l = 4', '?l = 3', '?l = 2']
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function ask(name, query) {
  const file = `${CACHE}${name}.tsv`
  let text = existsSync(file) ? readFileSync(file, 'utf8') : ''
  for (let turn = 0; !text && turn < 6; turn++) {
    if (turn) await sleep(6000 * turn)
    const r = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST', body: new URLSearchParams({ query }), signal: AbortSignal.timeout(70_000),
      headers: { accept: 'text/tab-separated-values', 'user-agent': 'song-index-builder/1.0' },
    }).catch(() => null)
    const got = r?.ok ? await r.text().catch(() => '') : ''
    // Uma consulta que estoura o tempo responde 200 e termina com o erro no meio do texto.
    if (!got || /java\.|TimeoutException/.test(got.slice(-3000))) { console.log(name, 'de novo', r?.status); continue }
    text = got
    writeFileSync(file, text)
    console.log(name, text.split('\n').length - 2)
  }
  if (!text) throw new Error(`${name}: sem resposta`)
  return text.split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'))
}

/** O serviço aceita poucas consultas ao mesmo tempo. */
async function pool(jobs, size = 3) {
  const queue = [...jobs]
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await queue.shift()() }))
}

const id = (uri = '') => uri.match(/Q\d+/)?.[0]
const text = (v = '') => v.replace(/^"|"(@[\w-]+|\^\^.*)?$/g, '').replace(/\\"/g, '"').replace(/\s+/g, ' ').trim()
const songs = new Map()
const song = (q) => songs.get(q) ?? songs.set(q, { fame: 0, by: new Set(), wrote: new Set(), year: 9999, br: false }).get(q)

await pool([
  ...FAME.map((f, i) => async () => {
    for (const [s, l] of await ask(`ids-${i}`, `SELECT ?s ?l WHERE { ${SONG} ; wikibase:sitelinks ?l . FILTER(${f}) }`)) song(id(s)).fame = Number(text(l).match(/\d+/)[0])
  }),
  // Música brasileira entra mesmo sem página em outras línguas.
  ...['?s wdt:P175 ?p . ?p wdt:P27 wd:Q155', '?s wdt:P86 ?p . ?p wdt:P27 wd:Q155', '?s wdt:P175 ?p . ?p wdt:P495 wd:Q155', '?s wdt:P407 wd:Q5146 ; wdt:P495 wd:Q155', '?s wdt:P495 wd:Q155', '?s wdt:P407 wd:Q750553'].map((w, i) => async () => {
    for (const [s] of await ask(`faixas-br-${i}`, `SELECT DISTINCT ?s WHERE { ${TRACK} . ${w} }`)) song(id(s)).br = true
  }),
])
console.log(songs.size, 'músicas para completar')

// O nome do lote leva um resumo do conteúdo: se a lista mudar, a resposta guardada não serve mais.
const tag = (v) => createHash('sha1').update(v).digest('hex').slice(0, 8)
const all = [...songs.keys()].sort()
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n).map((q) => `wd:${q}`).join(' '))
const LABELS = ['pt-br', 'pt', 'en', 'mul']
const labels = (v) => LABELS.map((l, i) => `OPTIONAL { ${v} rdfs:label ?l${i} . FILTER(LANG(?l${i}) = "${l}") }`).join(' ')
const names = new Map()
const readNames = (rows) => { for (const [q, ...l] of rows) names.set(id(q), l.map(text).find(Boolean) ?? '') }

await pool(chunks(all, 1500).flatMap((v) => [
  async () => readNames(await ask(`nomes-${tag(v)}`, `SELECT ?s ?l0 ?l1 ?l2 ?l3 WHERE { VALUES ?s { ${v} } ${labels('?s')} }`)),
  async () => {
    for (const [s, k, o] of await ask(`dados-${tag(v)}`, `SELECT ?s ?k ?o WHERE { VALUES ?s { ${v} } VALUES ?k { wdt:P175 wdt:P86 wdt:P577 wdt:P571 } ?s ?k ?o }`)) {
      const it = song(id(s))
      if (/P175>/.test(k)) it.by.add(id(o))
      else if (/P86>/.test(k)) it.wrote.add(id(o))
      else { const y = Number(/^"?(\d{4})-/.exec(o)?.[1]); // 1500 e 1800 costumam ser só o século.
        if (y > 1000 && (y % 100 || y >= 1900)) it.year = Math.min(it.year, y) }
    }
  },
]))

const died = new Map()
const people = [...new Set([...songs.values()].flatMap((s) => [...s.by, ...s.wrote]))].filter(Boolean).sort()
await pool(chunks(people, 1500).flatMap((v) => [
  async () => readNames(await ask(`pessoas-${tag(v)}`, `SELECT ?s ?l0 ?l1 ?l2 ?l3 WHERE { VALUES ?s { ${v} } ${labels('?s')} }`)),
  async () => { for (const [p, d] of await ask(`mortes-${tag(v)}`, `SELECT ?p ?d WHERE { VALUES ?p { ${v} } ?p wdt:P570 ?d }`)) { const y = Number(/^"?(\d{4})-/.exec(d)?.[1]); if (y) died.set(id(p), Math.max(y, died.get(id(p)) ?? 0)) } },
]))

// Regra geral no Brasil: 70 anos contados do 1º de janeiro seguinte à morte do último autor.
const FREE_UNTIL = new Date().getFullYear() - 71
const seen = new Set()
const rows = []
for (const [q, s] of [...songs].sort((a, b) => b[1].fame + (b[1].br ? 3 : 0) - a[1].fame - (a[1].br ? 3 : 0) || (a[0] < b[0] ? -1 : 1))) {
  const title = names.get(q)
  const list = (set) => [...set].map((p) => names.get(p)).filter(Boolean)
  const by = list(s.by), wrote = list(s.wrote)
  if (!title || (!by.length && !wrote.length && s.fame < 2)) continue
  const artist = (by.length ? by : wrote).slice(0, 2).join(' e ')
  const key = `${title}|${artist}`.toLowerCase()
  if (seen.has(key)) continue
  seen.add(key)
  const free = s.wrote.size > 0 && [...s.wrote].every((p) => died.get(p) <= FREE_UNTIL)
  const author = by.length ? wrote.slice(0, 3).filter((n) => n !== artist).join(', ') : ''
  rows.push([title, artist, author, s.year < 9999 ? s.year : '', `${free ? 'L' : ''}${s.br ? 'B' : ''}`].join('\t'))
}
writeFileSync(OUT, rows.join('\n'))
console.log(rows.length, 'músicas,', rows.filter((r) => r.endsWith('B')).length, 'brasileiras,', (Buffer.byteLength(rows.join('\n')) / 1e6).toFixed(1), 'MB')
