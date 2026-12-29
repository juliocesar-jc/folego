// Junta tudo em public/videos.tsv: a curadoria à mão e os originais do Wikidata que passaram na conferência.
// Uso: node scripts/videos/montar.mjs pasta-de-trabalho
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fold, isLesson, refusal } from './regras.mjs'

const dir = process.argv[2]
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')) : [])
// Alguns títulos antigos foram gravados com os acentos trocados.
const mend = (s) => {
  if (!/Ã[\u0080-\u00bf]/.test(s)) return s
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(s, 'latin1')) } catch { return s }
}

// A conferência mais nova vale mais: o que saiu do ar depois some, e o título que mudou é o de agora.
const latest = new Map([...lines(join(dir, 'oembed.tsv')), ...lines(join(dir, 'reconferidos.tsv'))].map((l) => [l[0], l]))
const checked = new Map([...latest.values()].filter((l) => l[1] === '200').map(([id, , title, channel, url]) => [id, { id, title: mend(title), channel, url }]))
// Lidos um a um e recusados: código, música, artista e o motivo.
const banned = new Map(lines('scripts/videos/recusados.tsv').map(([id, song, , why]) => [`${id}\t${song}`, why]))
const refused = []
function fit(kind, song, artist, v) {
  const why = banned.get(`${v.id}\t${song.split('|')[0]}`) ?? refusal(kind, song, artist, v.title, v.channel)
  if (why) refused.push([v.id, kind.toLowerCase(), song.split('|')[0], artist, why, v.title, v.channel].join('\t'))
  return !why
}
// Só some com o começo do endereço: o resto identifica o canal.
const path = (url) => url.replace('https://www.youtube.com/', '')

const channels = new Map()
const rows = []
const taken = new Set()
function add(kind, song, artist, v) {
  const key = `${v.url}\t${v.channel}`
  if (!channels.has(key)) channels.set(key, channels.size)
  const usual = v.title === `${artist} - ${song.split('|')[0]}`
  const type = 'gfe'.includes(kind) && isLesson(v.title) ? kind.toUpperCase() : kind
  rows.push([type, song, artist, v.id, channels.get(key), usual ? '' : v.title].join('\t'))
}

const missing = []
for (const [kind, id, song, artist] of lines('scripts/videos/curadoria.tsv')) {
  const v = checked.get(id)
  if (!v) { missing.push(`${id} ${song}`); continue }
  if (!fit(kind, song, artist, v)) continue
  add(kind, song, artist, v)
  if (kind === 'o') for (const a of artist.split(', ')) taken.add(fold(song.split('|')[0]) + fold(a))
}

// Um original só entra se o título do vídeo tiver o nome da música, e o título ou o canal, o do artista.
const OTHER = /\bcover|karaok|tutorial|lesson|reaction|react\b|\bremix|instrumental|sped up|slowed|nightcore|8d audio|mashup|parody|par[oó]dia|teaser|trailer|behind the scenes|making of|interview|\blive\b|ao vivo|en vivo|unplugged|acoustic|\bdemo\b|full album/i
const score = (v, artist) => (/vevo$|official|oficial| - topic$/i.test(v.channel) || fold(v.channel) === fold(artist) ? 4 : 0) + (/official|oficial/i.test(v.title) ? 2 : 0) - (OTHER.test(v.title) ? 5 : 0)
// Reserva só de canal do artista e sem ser outra versão: quem a recebe acabou de dizer que o primeiro estava errado.
const VARIANT = /\b(live|ao vivo|en vivo|mix|version|ver|edit|performance|footage|preview|first ever|acoustic|dance|extended|u?n?censored|update|sub espanol|alternate|alt|coreografia|choreography|short film|teaser|remix|feat|ft|featuring|duet|dueto|with|someone special)\b/
const NOTE = /\s*\((?:canç|música|single|song|álbum|faixa|hino)[^)]*\)/gi
let unmatched = 0
for (const [, title, artist, ids] of [...lines(join(dir, 'candidatos.tsv')), ...lines(join(dir, 'mb.tsv')).map(([t, a, id]) => ['', t, a, id])]) {
  if (!ids || taken.has(fold(title) + fold(artist))) continue
  const clean = title.replace(NOTE, '')
  const names = [clean, clean.replace(/\([^)]*\)/g, ' '), ...[...clean.matchAll(/\(([^)]+)\)/g)].map((m) => m[1])].map(fold).filter((n) => n.trim())
  const who = artist.split(/,|&| e | and | feat\.? /).map((a) => fold(a).replace(/^ the /, ' ')).filter((a) => a.trim().length > 1)
  const good = ids.split(',').flatMap((id) => checked.get(id) ?? []).filter((v) => {
    const t = fold(v.title)
    const whole = t + fold(v.channel) + fold(v.channel.replace(/vevo$|official$|oficial$/i, '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2'))
    const joined = whole.replaceAll(' ', '')
    if (!names.some((n) => t.includes(n))) return false
    if (!who.some((a) => whole.includes(a) || (a.trim().length > 4 && joined.includes(a.replaceAll(' ', ''))))) return false
    return !OTHER.test(v.title) || OTHER.test(title) || /\blive\b|ao vivo|en vivo|unplugged|acoustic/i.test(v.title)
  }).sort((a, b) => score(b, artist) - score(a, artist)).filter((v) => fit('o', clean, artist, v))
  if (!good[0]) { if (ids.split(',').some((id) => checked.has(id))) unmatched++; continue }
  taken.add(fold(title) + fold(artist))
  // O segundo, quando há, é a reserva de quem marca "Vídeo errado?" na página. A ordem das linhas é a preferência.
  const spare = good.slice(1).find((v) => score(v, artist) >= 4 && !VARIANT.test(fold(v.title)))
  for (const v of [good[0], spare]) if (v) add('o', clean, artist, v)
}

const text = `${[...channels.keys()].map((k) => { const [url, name] = k.split('\t'); return `${path(url)}\t${name}` }).join('\n')}\n\n${rows.join('\n')}\n`
writeFileSync('public/videos.tsv', text)
writeFileSync(join(dir, 'fora.tsv'), `# Candidatos que ficaram de fora e por quê: código, tipo, música, artista, motivo, título, canal. Gerado por montar.mjs.\n${[...new Set(refused)].sort().join('\n')}\n`)
const count = (k) => new Set(rows.filter((r) => r[0].toLowerCase() === k).map((r) => r.split('\t')[1])).size
console.log({ originais: count('o'), gravacoes: count('r'), gaita: count('g'), flauta: count('f'), escaleta: count('e'), canais: channels.size, kb: Math.round(text.length / 1024), semCandidato: unmatched, recusados: new Set(refused).size, semConferencia: missing })
