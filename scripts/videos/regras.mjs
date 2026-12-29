// Regras que recusam um vídeo só pelo título e pelo canal. O que elas não pegam fica em recusados.tsv, caso a caso.

export const fold = (s) => ` ${s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, ' and ').replace(/['’´`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `

const LESSON = /\b(lessons?|tutorials?|tutoriel|tuto|aulas?|apostila|cifra|partitura|sheet music|passo a passo|play along|jam along|how to play|como (se )?tocar|aprend\w*|learn|easy tabs|tablatura facil)\b/
/** Valem para qualquer tipo de vídeo. */
const ANY = [
  ['reação ou análise, e não a música', /\b(reaction|reacting|reagindo|reagiu)\b/],
  ['conversa sobre a música, e não a música', /\b(making of|behind the scenes|bastidores|interview|entrevista|discusses|how \w+( \w+)? wrote)\b/],
  ['várias músicas no mesmo vídeo', /\b(medley|megamix|pot ?pourri|full album|album completo|as melhores|parts? 1 2|1 2)\b/],
]
const ORIGINAL = [
  ['karaokê ou base sem voz', /\b(karaoke|playback|backing track)\b/],
  ['versão de outra pessoa', /\b(cover|tribute(?! video)|tributo|in the style of|made popular)\b/],
  ['aula ou partitura no lugar da gravação', LESSON],
  ['trecho, e não a música inteira', /\b(short ver|short version preview|teaser|trailer|snippet)\b/],
  ['outra versão, e não a gravação da música', /\b(japanese ver|japanese version|jpn ver|piano version|sped up|slowed|nightcore|8d audio)\b/],
]
/** O que denuncia outro instrumento em um vídeo que devia ser de gaita, flauta doce ou escaleta. */
const OTHER = {
  g: /\b(chromatic|cromatica|gaita de fole|bagpipes?|gaita ponto|gaita gaucha|acordeon|accordion|sanfona|tremolo)\b/,
  f: /\b(tin whistle|penny whistle|transversal|transverse|traversa|ocarina|pan flute|flauta de pan|native american flute)\b/,
  e: /\b(accordion|acordeon|sanfona|harmonium)\b/,
}
/** O título ou o canal precisa dizer o instrumento: sem isso, não há como saber o que se ouve. */
const OWN = {
  g: /gaita|harmonic|armonic|harmonik|harp|하모니카/,
  f: /flaut|flute|recorder|flauto|리코더/,
  e: /escaleta|melodic|pianic|pianika|melodion|hose/,
}

/**
 * Por que este vídeo não serve, ou null. `kind` é o tipo do arquivo (o, r, g, f, e).
 * O nome da música e o do artista saem do título antes, para "Bill Medley" não virar um medley.
 */
export function refusal(kind, song, artist, title, channel) {
  const names = [...song.split('|'), ...artist.split(/,| e /)].map(fold).filter((n) => n.trim())
  let rest = fold(title)
  for (const n of names) rest = rest.replaceAll(n, ' ')
  const k = kind.toLowerCase()
  const rules = k === 'o' || k === 'r' ? [...ANY, ...ORIGINAL] : ANY
  const hit = rules.find(([, pattern]) => pattern.test(rest))
  if (hit) return hit[0]
  if (!OWN[k]) return null
  if (OTHER[k].test(rest)) return 'outro instrumento'
  return OWN[k].test(fold(`${title} ${channel}`)) ? null : 'o título e o canal não dizem o instrumento'
}

export const isLesson = (title) => LESSON.test(fold(title)) || /\b(notas|notes|tabs? facil)\b/.test(fold(title))
