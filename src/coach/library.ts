import type { CoachLesson, ScreenId } from '../../shared/coach.ts'
import { allLessonsOf, lessonsOf } from '../content/lessons.ts'
import type { Card, Lesson } from '../content/types.ts'
import type { InstrumentId } from '../music/instrument.ts'
import { plain } from '../text.ts'

export interface Found {
  lesson: Lesson
  /** O cartão da lição que mais fala do que foi perguntado. */
  card: Card
  score: number
}

const EMPTY = new Set('a o e as os um uma uns umas de do da dos das em no na nos nas por pra para pro com sem que qual quais como quando onde porque se me meu minha meus minhas eu voce ele ela isso isto esse essa este esta mais menos muito pouco ja nao sim ser estar esta estou sou e ao aos ou mas tambem so quero quer consigo conseguir posso pode fazer faco faz fica ficar sai sair toda todo vez hora tocar toco tocando nota notas musica gaita flauta escaleta instrumento treino treinar treina melhor melhorar ajuda favor saem sao feia feias feio feios usar uso usando diferenca entre app ler leio lendo dia dias'.split(' '))
/** Como as pessoas dizem e como as lições escrevem. */
const SAME: [RegExp, string][] = [
  [/^(abafad|sujo|suja|chiad|embolad|rouc)/, 'limpa vizinho labios'], [/^dois$|^vizinh|^esbarr/, 'vizinho furo limpa'], [/^(dobr|afund)/, 'dobrar bend relaxe'],
  [/^(velo|rapid|acelera)/, 'rapido andamento metronomo'], [/^(ritmo|tempo|compasso|metronomo|atras|adiant)/, 'tempo pulso contar metronomo'], [/^(folego|respir|ar$)/, 'ar respirar barriga solto'],
  [/^(partitura|pauta|clave|ler$|leitura)/, 'pauta clave ler'], [/^(improvis|inventar|criar|solo)/, 'improvisar inventar cinco'], [/^(apit|guinch|estrid)/, 'ar sopro furo tampar'], [/^(trem|ondul|balanc)/, 'vibrato'],
  [/^(desafin|afinad|afina)/, 'afinar altura ar'], [/^(limp|lavar|cuid|guard|umid|agua|molha|saliva|cuspe|baba|sec(ar|a|o)$)/, 'cuidar limpar agua secar'], [/^(separ|articul)/, 'lingua comecar'], [/^(profund|bend)/, 'bend'],
  [/^(palheta|trav|empen|quebr)/, 'cuidar limpar palheta'], [/^(colcheia|seminima|minima|semicolch)/, 'batida contar metade'], [/^(wah|ua$)/, 'concha maos'],
  [/^(tampar|tapar|vedar|cobrir)/, 'furo polpa fechar'], [/^dedao/, 'polegar passar'], [/^(mangueira|cano|canudo)/, 'tubo'], [/^(staccato|estacato|picad)/, 'curta lingua destacar'], [/^(legato|ligad|ligar)/, 'ligado ligar'],
  [/^(postura|posicionar|segur)/, 'segurar'], [/^(agud)/, 'agudo polegar fresta'], [/^(germanic)/, 'germanica barroca'], [/^(barulh|silenci|vizinhos|noite)/, 'silencio pulso contar'],
]
/** Frases que, cortadas em palavras, apontariam para outro assunto. */
const PHRASES: [RegExp, string][] = [
  [/\b(primeira|segunda|terceira|quarta|[1-4][aªº]?)( e a?\s*(primeira|segunda|terceira|quarta|[1-4][aªº]?))? posic\w*/g, ' segunda posicao '],
  [/\bbend\w+/g, ' bend '], [/\btongue block\w*/g, ' bloqueio lingua '], [/\bdo (central|do meio)\b/g, ' notado achar '], [/\b(flauta )?(barroca|germanica)\b/g, ' germanica '],
  [/\b(dois|2|varios) (furos|buracos)\b( juntos)?( ao mesmo tempo)?|\b(duas|2|varias) notas\b( juntas)?( ao mesmo tempo)?|\bum (furo|buraco) (so|por vez)\b|\buma nota (so|por vez|limpa|de cada vez)\b|\b(som|nota) limp[oa]\b/g, ' abafada '],
  [/\barticul\w*( (com|usando) a lingua)?/g, ' separar '],
  [/\bao mesmo tempo\b|\bquantos? (tempo|minutos)\b/g, ' '],
]
/** Som abafado tem uma causa em cada instrumento: furo vizinho na gaita, furo mal coberto na flauta, pouco sopro na escaleta. */
const MUFFLED: Record<InstrumentId, string> = { gaita: 'abafada', flauta: 'apito', escaleta: 'forte sopro' }
/** “Dó” é nota; “do” é só ligação. A diferença está no acento, que `plain` tira. */
const clean = (text: string) => plain(text.replace(/(?<!\p{L})dó(?!\p{L})/giu, ' notado '))
const asks = (text: string) => PHRASES.reduce((t, [like, words]) => t.replace(like, words), clean(text))

const stem = (w: string) => (w.length > 5 ? w.slice(0, 5) : w)

const fullWords = (text: string) => clean(text).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !EMPTY.has(w))

/** As palavras que importam de um texto, sem acento e sem fim de palavra. */
export function wordsOf(text: string): string[] {
  return fullWords(text).map(stem)
}

interface Entry { lesson: Lesson; main: boolean; title: Set<string>; goal: Set<string>; cards: Set<string>[] }
const shelves = new Map<InstrumentId, { entries: Entry[]; rare: Map<string, number>; used: Set<string> }>()
function shelf(inst: InstrumentId) {
  let s = shelves.get(inst)
  if (s) return s
  const trail = new Set(lessonsOf(inst))
  const entries = allLessonsOf(inst).map((lesson): Entry => ({ lesson, main: trail.has(lesson), title: new Set(wordsOf(lesson.title)), goal: new Set(wordsOf(lesson.goal)), cards: lesson.cards.map((c) => new Set(wordsOf(`${c.title} ${c.text}`))) }))
  const rare = new Map<string, number>()
  for (const e of entries) for (const w of new Set([...e.title, ...e.goal, ...e.cards.flatMap((c) => [...c])])) rare.set(w, (rare.get(w) ?? 0) + 1)
  for (const [w, n] of rare) rare.set(w, Math.log(1 + entries.length / n))
  const used = new Set(entries.flatMap(({ lesson: l }) => fullWords([l.title, l.goal, ...l.cards.map((c) => `${c.title} ${c.text}`)].join(' '))))
  shelves.set(inst, (s = { entries, rare, used }))
  return s
}

/** Assunto que nenhuma lição trata: melhor dizer que não sabe do que apontar qualquer uma. */
const OFF_TOPIC = /\b(compr(o|a|ar|ei|ou|ando)|precos?|quanto custa|lojas?|(que|qual|qual a|melhor|melhores) marcas?)\b/
/** Cumprimento não é assunto: sai da pergunta, e o resto dela vale. */
const MANNERS = /\b(obrigad[oa]|valeu|bom dia|boa (tarde|noite)|ola|oi)\b/gi

/** Uma letra a mais, a menos ou duas invertidas. Uma letra diferente não conta: “filme” não é “firme”. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length === b.length) return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
  return a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
}

/** Procura nas lições do instrumento. Vale para a pessoa e para a IA, que responde a partir delas. */
export function findLessons(inst: InstrumentId, heard: string, max = 3): Found[] {
  const said = heard.replace(MANNERS, ' ')
  const asked = asks(said).replace(/\b(abafad|sujo|suja|chiad|rouc)\w*/g, MUFFLED[inst])
  const whole = fullWords(asked)
  const near = asked.split(/[^\p{L}\p{N}]+/u).flatMap((w) => SAME.flatMap(([like, words]) => (like.test(w) ? words.split(' ').map(stem) : [])))
  if (OFF_TOPIC.test(plain(said))) return []
  const { entries, rare, used } = shelf(inst)
  // Um erro de digitação vale como a palavra parecida que as lições usam.
  const own = whole.map((w) => stem(near.length || rare.has(stem(w)) || w.length < 5 ? w : [...used].find((r) => oneOff(w, r)) ?? w))
  const wanted = new Map<string, number>([...near.map((w) => [w, 0.6] as const), ...own.map((w) => [w, 1] as const)])
  if (!wanted.size) return []
  // Metade das palavras não existe em nenhuma lição: o assunto é outro.
  if (!near.length && own.filter((w) => !rare.has(w)).length * 2 >= own.length) return []
  const weigh = (has: Set<string>) => [...wanted].reduce((sum, [w, v]) => sum + (has.has(w) ? v * (rare.get(w) ?? 0) : 0), 0)
  // Das lições que trazem o assunto no nome, a primeira é onde ele é ensinado; as outras já contam com ele.
  const says = (e: Entry) => own.reduce((sum, w) => sum + (e.title.has(w) ? (rare.get(w) ?? 0) : 0), 0)
  const most = Math.max(0, ...entries.filter((e) => e.main).map(says))
  const origin = most ? entries.find((e) => e.main && says(e) >= most * 0.99)?.lesson : undefined
  const found = entries.map(({ lesson, main, title, goal, cards }): Found => {
    // “O primeiro bend” fala mais de bend do que “Do sopro direto ao bend”.
    const share = (has: Set<string>) => [...has].filter((w) => wanted.has(w)).length / (has.size || 1)
    const inCards = cards.map(weigh)
    const best = Math.max(0, ...inCards)
    return { lesson, card: lesson.cards[inCards.indexOf(best)] ?? lesson.cards[0]!, score: (2 * weigh(title) * (0.6 + 0.9 * share(title)) + 1.4 * weigh(goal) + best + 0.3 * (inCards.reduce((a, b) => a + b, 0) - best)) / (1 + 0.12 * lesson.level) * (main ? 1.35 : 1) * (lesson === origin ? 2 : 1) }
  })
  const list = found.filter((f) => f.score > 2.4).sort((a, b) => b.score - a.score || a.lesson.level - b.lesson.level)
  return list.filter((f) => f.score > list[0]!.score * 0.45).slice(0, max)
}

/** O que a IA recebe de cada lição. */
export const toCoach = ({ lesson }: Pick<Found, 'lesson'>): CoachLesson => ({
  id: lesson.id, title: lesson.title, level: lesson.level,
  text: lesson.cards.map((c) => `${c.title}. ${c.text}`).join(' ').slice(0, 900),
})

const DOORS: [RegExp, ScreenId][] = [
  [/bend|dobr|meio tom/, 'laboratorio/bend'], [/vibrat|tremol|ondul/, 'laboratorio/vibrato'], [/articul|lingua|separar|staccat|ataque|\bta ta\b|\btu tu\b/, 'laboratorio/articulacao'],
  [/improvis|inventar|\bsolos?\b|blues|banda|\bjam\b/, 'improvisar'], [/partitura|pauta|primeira vista|\bler\b|leitura|clave/, 'leitura'], [/desafin|afina|longa|firme/, 'afinador'],
  [/metronom|ritmo|andamento|veloc|rapid|aceler|\btempo/, 'metronomo'], [/escala|acorde|digita|quais notas|onde fica|tecla|sustenid|bemol/, 'notas'],
]
/** Queixa do corpo não se resolve com técnica: a resposta é parar. */
export const aboutHealth = (said: string) => /\b(dor|dores|doi|doem|doendo|doeu|doeram|dolorid\w*|tont\w*|formig\w*|dormen\w*|sangr\w*|machuc\w*|desmai\w*|enjo\w*)\b|falta de ar/.test(plain(said))

/** Quanto treinar é rotina, não técnica: a resposta sai da meta da pessoa. */
export const aboutTime = (said: string) => /quant[oa]s? (tempo|minutos|horas|vezes)\b.*(\b(trein|pratic|estud)|\b(devo|preciso|tenho que) tocar|\btoc\w* por (dia|semana))/.test(plain(said))

/** “E na flauta?” só faz sentido com a pergunta de antes. “Obrigado” não. */
export const followsUp = (said: string) => /^(e|mas|na|no|nas|nos|com|para|pra)\b/.test(plain(said).trim())

/** A tela do app que serve para a pergunta. */
export function screenFor(inst: InstrumentId, asked: string): ScreenId | null {
  const text = asks(asked)
  const id = DOORS.find(([like]) => like.test(text))?.[1] ?? null
  return id === 'laboratorio/bend' && inst !== 'gaita' ? null : id
}
