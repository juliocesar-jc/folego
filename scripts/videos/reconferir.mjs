// Pergunta de novo ao oEmbed por todo vídeo publicado: ainda existe, ainda deixa incorporar, e com que título e canal.
// Uso: node scripts/videos/reconferir.mjs pasta-de-trabalho   → pasta/recheck.tsv (retoma de onde parou)
// Só o oEmbed, quatro de cada vez e com folga. A primeira recusa do serviço (429, ou erros seguidos) encerra tudo.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
if (!dir) throw new Error('Diga a pasta de trabalho')
mkdirSync(dir, { recursive: true })
const out = join(dir, 'recheck.tsv')
const done = new Set((existsSync(out) ? readFileSync(out, 'utf8') : '').split('\n').map((l) => l.split('\t')[0]))
const body = readFileSync('public/videos.tsv', 'utf8').split('\n\n')[1]
const queue = [...new Set(body.split('\n').map((l) => l.split('\t')[3]))].filter((id) => id && !done.has(id))
const clean = (s = '') => s.replace(/\s+/g, ' ').trim()
let failures = 0
console.log('a conferir', queue.length)
await Promise.all([0, 1, 2, 3].map(async () => {
  for (let id; (id = queue.shift());) {
    await new Promise((ok) => setTimeout(ok, 800))
    const r = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, format: 'json' })}`,
      { headers: { 'user-agent': 'music-video-index/1.0 (open source script)' }, signal: AbortSignal.timeout(20_000) }).catch(() => null)
    if (r?.status === 429) { console.log('recusado, parando'); process.exit(2) }
    if (!r || r.status >= 500) {
      if (++failures >= 6) { console.log('erros seguidos, parando', r?.status); process.exit(2) }
      queue.push(id)
      await new Promise((ok) => setTimeout(ok, 5000))
      continue
    }
    failures = 0
    if (!r.ok) { appendFileSync(out, `${id}\t${r.status}\n`); continue }
    const v = await r.json()
    appendFileSync(out, `${id}\t200\t${clean(v.title)}\t${clean(v.author_name)}\t${v.author_url ?? ''}\t${v.width}x${v.height}\n`)
  }
}))
console.log('fim')
