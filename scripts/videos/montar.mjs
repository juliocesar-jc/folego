// Junta tudo em public/videos.tsv: a curadoria à mão e os originais do Wikidata que passaram na conferência.
// Uso: node scripts/videos/montar.mjs pasta-de-trabalho
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const lines = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')) : [])
const fold = (s) => ` ${s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/['’´`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
// Alguns títulos antigos foram gravados com os acentos trocados.
const mend = (s) => {
  if (!/Ã[\u0080-\u00bf]/.test(s)) return s
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(s, 'latin1')) } catch { return s }
}

const checked = new Map(lines(join(dir, 'oembed.tsv')).filter((l) => l[1] === '200').map(([id, , title, channel, url]) => [id, { id, title: mend(title), channel, url }]))
// Só some com o começo do endereço: o resto identifica o canal.
const path = (url) => url.replace('https://www.youtube.com/', '')

const channels = new Map()
const rows = []
const taken = new Set()
const LESSON = /lesson|tutorial|\baulas?\b|how to|como (se )?tocar|c[oó]mo tocar|aprend|\blearn|play.?along|jam along|\btuto\b|easy tabs|tablatura f[aá]cil|\bnotas\b|\bnotes\b|partitura|sheet music|passo a passo|tutoriel/i
function add(kind, song, artist, v) {
  const key = `${v.url}\t${v.channel}`
  if (!channels.has(key)) channels.set(key, channels.size)
  const usual = v.title === `${artist} - ${song.split('|')[0]}`
  const type = 'gfe'.includes(kind) && LESSON.test(v.title) ? kind.toUpperCase() : kind
  rows.push([type, song, artist, v.id, channels.get(key), usual ? '' : v.title].join('\t'))
}

const missing = []
for (const [kind, id, song, artist] of lines('scripts/videos/curadoria.tsv')) {
  const v = checked.get(id)
  if (!v) { missing.push(`${id} ${song}`); continue }
  add(kind, song, artist, v)
  if (kind === 'o') for (const a of artist.split(', ')) taken.add(fold(song.split('|')[0]) + fold(a))
}

// Um original só entra se o título do vídeo tiver o nome da música, e o título ou o canal, o do artista.
const OTHER = /\bcover|karaok|tutorial|lesson|reaction|react\b|\bremix|instrumental|sped up|slowed|nightcore|8d audio|mashup|parody|par[oó]dia|teaser|trailer|behind the scenes|making of|interview|\blive\b|ao vivo|en vivo|unplugged|acoustic|\bdemo\b|full album/i
const score = (v, artist) => (/vevo$|official|oficial| - topic$/i.test(v.channel) || fold(v.channel) === fold(artist) ? 4 : 0) + (/official|oficial/i.test(v.title) ? 2 : 0) - (OTHER.test(v.title) ? 5 : 0)
const NOTE = /\s*\((?:canç|música|single|song|álbum|faixa|hino)[^)]*\)/gi
let refused = 0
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
  }).sort((a, b) => score(b, artist) - score(a, artist))
  if (!good[0]) { if (ids.split(',').some((id) => checked.has(id))) refused++; continue }
  taken.add(fold(title) + fold(artist))
  add('o', clean, artist, good[0])
}

const text = `${[...channels.keys()].map((k) => { const [url, name] = k.split('\t'); return `${path(url)}\t${name}` }).join('\n')}\n\n${rows.join('\n')}\n`
writeFileSync('public/videos.tsv', text)
const count = (k) => new Set(rows.filter((r) => r[0].toLowerCase() === k).map((r) => r.split('\t')[1])).size
console.log({ originais: count('o'), gravacoes: count('r'), gaita: count('g'), flauta: count('f'), escaleta: count('e'), canais: channels.size, kb: Math.round(text.length / 1024), recusados: refused, semConferencia: missing })
