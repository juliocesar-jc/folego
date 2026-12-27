// Vídeos originais que faltam: relações de gravação para YouTube no MusicBrainz (dados centrais em CC0), por artista brasileiro.
// Um pedido a cada 1,5 s. Uso: node scripts/videos/musicbrainz.mjs pasta-de-trabalho   → pasta/mb.tsv (título, artista, código)
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2]
const out = join(dir, 'mb.tsv')
const log = join(dir, 'mb-feitos.txt')
const done = new Set(existsSync(log) ? readFileSync(log, 'utf8').split('\n') : [])
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
async function get(path) {
  for (let turn = 0; turn < 8; turn++) {
    await wait(1500 + turn * 1500)
    const r = await fetch(`https://musicbrainz.org/ws/2/${path}&fmt=json`, { headers: { 'user-agent': 'music-video-index/1.0 (open source script)' } }).catch(() => null)
    if (r?.ok) return r.json()
  }
  return null
}
const ARTISTS = `Legião Urbana;Raul Seixas;Tim Maia;Caetano Veloso;Gilberto Gil;Chico Buarque;Tom Jobim;Djavan;Milton Nascimento;Elis Regina;Gal Costa;Maria Bethânia;Jorge Ben Jor;Os Paralamas do Sucesso;Skank;Titãs;Cazuza;Barão Vermelho;Engenheiros do Hawaii;Capital Inicial;Charlie Brown Jr.;Jota Quest;O Rappa;Los Hermanos;Marisa Monte;Tribalistas;Natiruts;Cidade Negra;Lulu Santos;Rita Lee;Os Mutantes;Zé Ramalho;Alceu Valença;Fagner;Belchior;Luiz Gonzaga;Dominguinhos;Cartola;Adoniran Barbosa;Pixinguinha;Vinicius de Moraes;Toquinho;João Gilberto;Roberto Carlos;Erasmo Carlos;Novos Baianos;Cássia Eller;Ana Carolina;Seu Jorge;Vanessa da Mata;Adriana Calcanhotto;Nando Reis;Almir Sater;Sérgio Reis;Chitãozinho & Xororó;Zezé Di Camargo & Luciano;Leandro & Leonardo;Mamonas Assassinas;RPM;Kid Abelha;Ira!;Ultraje a Rigor;Nenhum de Nós;Cidadão Quem;Zeca Pagodinho;Beth Carvalho;Alcione;Clara Nunes;Martinho da Vila;Ivete Sangalo;Daniela Mercury;Falamansa;Pitty;NX Zero;Biquini Cavadão;Zeca Baleiro;Chico César;Lenine;Oswaldo Montenegro;Guilherme Arantes`.split(';')
for (const name of ARTISTS) {
  if (done.has(name)) continue
  const found = await get(`artist?limit=1&query=${encodeURIComponent(`artist:"${name}" AND country:BR`)}`)
  const id = found?.artists?.[0]?.id
  let hits = 0
  for (let offset = 0; id && offset < 500; offset += 100) {
    const page = await get(`recording?artist=${id}&inc=url-rels&limit=100&offset=${offset}`)
    for (const r of page?.recordings ?? []) for (const { url } of r.relations ?? []) {
      const code = url?.resource?.match(/youtube\.com\/watch\?v=([\w-]{11})/)?.[1]
      if (code) { hits++; appendFileSync(out, `${r.title}\t${name}\t${code}\n`) }
    }
    if (!page || offset + 100 >= page['recording-count']) break
  }
  appendFileSync(log, `${name}\n`)
  console.log(name, hits)
}
