// Confere cada vídeo no oEmbed público do YouTube: existe, pode ser incorporado, e qual é o título e o canal.
// Uso: node scripts/videos/conferir.mjs pasta-de-trabalho   lê candidatos.tsv (originais) e busca.json (covers), grava oembed.tsv
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, limit = '1000'] = process.argv.slice(2)
const file = join(dir, 'oembed.tsv')
const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8') : '')
const done = new Set(read('oembed.tsv').split('\n').map((l) => l.split('\t')[0]))
const covers = JSON.parse(read('busca.json') || '[]').map((v) => v.id)
const extra = read('extras.txt').split(/\s+/)
const originals = read('candidatos.tsv').split('\n').filter(Boolean).flatMap((l) => l.split('\t')[3].split(',').slice(0, 2))
const queue = [...new Set([...covers, ...extra, ...originals])].filter((v) => /^[\w-]{11}$/.test(v) && !done.has(v)).slice(0, Number(limit))
const clean = (s = '') => s.replace(/\s+/g, ' ').trim()
let slow = 0
// Quatro de cada vez, com folga: perto de quatro pedidos por segundo.
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let id; (id = queue.shift());) {
    await new Promise((ok) => setTimeout(ok, 350 + slow))
    const r = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, format: 'json' })}`).catch(() => null)
    if (!r || r.status === 429 || r.status >= 500) { slow = Math.min(20_000, slow + 2000); console.log('espera', r?.status); if (slow >= 20_000) process.exit(1); continue }
    slow = Math.max(0, slow - 200)
    // 400 e 404: não existe; 401 e 403: privado ou sem permissão de incorporar.
    if (!r.ok) { appendFileSync(file, `${id}\t${r.status}\n`); continue }
    const v = await r.json()
    appendFileSync(file, `${id}\t200\t${clean(v.title)}\t${clean(v.author_name)}\t${v.author_url ?? ''}\t${v.width}x${v.height}\n`)
  }
}))
console.log('conferidos', read('oembed.tsv').split('\n').length - 1)
