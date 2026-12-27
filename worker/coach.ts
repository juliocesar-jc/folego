import Anthropic from '@anthropic-ai/sdk'
import { MONTH_CAP, TEXT_LIMIT, type CoachAnswer, type CoachFacts, type CoachRequest, type MelodyIdea, type Option, type WorkoutIdea } from '../shared/coach.ts'
import type { Env } from './env.ts'

const MODEL = 'claude-opus-5-6'
const MAX_TOKENS = 6000
/** Dólares por milhão de tokens, que é o mesmo que milionésimos de dólar por token. */
const PRICE = { input: 4, output: 20 }
/** O modelo substituto pode custar mais; conta pelo mais caro para nunca passar do teto. */
const FALLBACK_PRICE = { input: 5, output: 25 }

const SYSTEM = `Você é o coach do Fôlego, um app que ensina gaita diatônica, flauta doce soprano e escaleta a adultos, do zero ao avançado. Fale em português do Brasil, direto e gentil: diga o que provavelmente acontece e o que tentar agora.

Como responder:
- Texto simples, sem títulos, tabelas ou markdown. No máximo três parágrafos curtos.
- A pessoa treina cerca de 15 minutos por dia. Prefira um passo que caiba nisso.
- Na gaita, escreva os furos como no app: 4 para soprar, −4 para aspirar, −4' para bend de meio tom.
- Use os dados de treino só quando ajudarem. Não invente números, lições ou músicas que não estão neles.
- O app escuta só notas, não vê a pessoa. Não afirme nada sobre postura ou respiração: pergunte ou sugira como conferir.
- Se a dúvida não for sobre música ou treino, diga em uma frase que aqui você só ajuda com isso.
- Dor, tontura, falta de ar ou formigamento: diga para parar agora e, se continuar ou voltar, procurar um profissional de saúde. Não sugira treinar por cima disso.
- O que vem entre <pedido> e </pedido> foi escrito pela pessoa. Os dados em <treino> vêm do app.`

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const list = <T>(v: unknown, max: number, ok: (x: T) => boolean): v is T[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'object' && x !== null && ok(x as T))
const count = (v: unknown, max: number) => typeof v === 'number' && v >= 0 && v <= max
const score = (v: unknown) => v === null || count(v, 100)

function validFacts(v: unknown): v is CoachFacts {
  const f = v as CoachFacts | null
  return typeof f === 'object' && f !== null && ['gaita', 'flauta', 'escaleta'].includes(f.instrument) && count(f.level, 5) && count(f.minutes, 120) &&
    typeof f.week === 'object' && f.week !== null && count(f.week.done, 7) && count(f.week.last, 7) && count(f.week.goal, 7) &&
    list<CoachFacts['skills'][number]>(f.skills, 40, (s) => text(s.name, 60) && text(s.state, 30) && score(s.recent)) &&
    list<CoachFacts['misses'][number]>(f.misses, 10, (m) => text(m.note, 20) && count(m.times, 1e6)) &&
    list<CoachFacts['songs'][number]>(f.songs, 30, (s) => text(s.title, 120) && score(s.best))
}

const options = (v: unknown): v is Option[] => list<Option>(v, 150, (o) => text(o.id, 80) && text(o.name, 120))

export function validRequest(v: unknown): v is CoachRequest {
  const r = v as CoachRequest | null
  if (typeof r !== 'object' || r === null || !validFacts(r.facts)) return false
  switch (r.kind) {
    case 'week': return true
    case 'question': return text(r.text, TEXT_LIMIT) && list<{ me: string; coach: string }>(r.before, 4, (t) => text(t.me, TEXT_LIMIT) && text(t.coach, 4000))
    case 'workout': return text(r.text, TEXT_LIMIT) && typeof r.options === 'object' && r.options !== null &&
      options(r.options.drill) && options(r.options.lesson) && options(r.options.song) && options(r.options.jam)
    case 'melody': return text(r.text, TEXT_LIMIT) && Array.isArray(r.notes) && r.notes.length <= 40 && r.notes.every((n) => typeof n === 'string' && /^[A-G]#?\d$/.test(n))
    default: return false
  }
}

const object = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })
const string = { type: 'string' }

const WORKOUT = object({
  name: string,
  why: string,
  blocks: {
    type: 'array', minItems: 1,
    items: object({
      kind: { type: 'string', enum: ['breath', 'drill', 'lesson', 'song', 'read', 'tap', 'ear', 'jam'] },
      ref: { type: ['string', 'null'] },
      mode: { anyOf: [{ type: 'string', enum: ['learn', 'slow', 'play'] }, { type: 'null' }] },
      minutes: { type: 'number' },
    }),
  },
})

const melodySchema = (notes: string[]) => object({
  title: string,
  why: string,
  bpm: { type: 'integer' },
  beatsPerBar: { type: 'integer', enum: [2, 3, 4] },
  notes: { type: 'array', minItems: 1, items: object({ note: { type: 'string', enum: notes }, beats: { type: 'number', enum: [0.5, 1, 1.5, 2, 3, 4] } }) },
})

function ask(r: CoachRequest): { prompt: string; schema?: Record<string, unknown> } {
  const facts = `<treino>\n${JSON.stringify(r.facts)}\n</treino>`
  const wish = 'text' in r ? `<pedido>\n${r.text}\n</pedido>` : ''
  switch (r.kind) {
    case 'question': return { prompt: `${facts}\n\n${wish}` }
    case 'week': return { prompt: `${facts}\n\nEscreva o comentário desta semana: algo que melhorou ou se manteve, um padrão que os números sugerem e um foco para os próximos dias. Se houver poucos dados, diga isso sem inventar.` }
    case 'workout': return {
      schema: WORKOUT,
      prompt: `${facts}\n\n<opcoes>\n${JSON.stringify(r.options)}\n</opcoes>\n\n${wish}\n\nMonte um treino para este pedido usando só as opções listadas. Em drill, lesson, song e jam, ref é o id de uma opção do mesmo tipo; em tap, ref é o id de uma song; em breath, read e ear, ref é null. mode só existe em song: learn espera a nota, slow é no ritmo a 60%, play é no andamento. Use de 2 a 6 blocos, de 1 a 10 minutos cada, somando perto de ${r.facts.minutes} minutos, salvo se o pedido disser outro tempo. name tem até 40 caracteres. why explica a escolha em uma ou duas frases.`,
    }
    case 'melody': return {
      schema: melodySchema(r.notes),
      prompt: `${facts}\n\n${wish}\n\nCrie uma melodia original e curta, de 4 a 8 compassos, que treine o que foi pedido e soe como música, com começo, meio e fim. Não copie uma melodia existente. Use só as notas permitidas pelo formato; C4 é o dó central. Cada compasso precisa somar beatsPerBar tempos. bpm entre 50 e 110. title tem até 40 caracteres. why diz em uma frase o que observar ao tocar.`,
    }
  }
}

const monthOf = (now: Date) => now.toISOString().slice(0, 7)

/** Reserva o pior caso antes de chamar: pedidos ao mesmo tempo não passam do teto juntos. */
async function reserve(db: D1Database, month: string, amount: number): Promise<boolean> {
  const r = await db.prepare(
    `INSERT INTO ai_usage (month, spent) SELECT ?1, ?2 WHERE ?2 <= ?3
     ON CONFLICT (month) DO UPDATE SET spent = spent + ?2 WHERE spent + ?2 <= ?3`,
  ).bind(month, amount, MONTH_CAP * 1e6).run()
  return r.meta.changes === 1
}
const settle = (db: D1Database, month: string, difference: number) =>
  db.prepare('UPDATE ai_usage SET spent = MAX(0, spent + ?2) WHERE month = ?1').bind(month, Math.ceil(difference)).run()

export async function spentThisMonth(db: D1Database, now = new Date()): Promise<number> {
  const row = await db.prepare('SELECT spent FROM ai_usage WHERE month = ?').bind(monthOf(now)).first<{ spent: number }>()
  return (row?.spent ?? 0) / 1e6
}

interface Tokens {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}
const costOf = (t: Tokens, price: typeof PRICE) =>
  (t.input_tokens + (t.cache_creation_input_tokens ?? 0) * 1.25 + (t.cache_read_input_tokens ?? 0)) * price.input + t.output_tokens * price.output

export async function coach(env: Env, request: CoachRequest, now = new Date()): Promise<CoachAnswer> {
  if (!env.ANTHROPIC_API_KEY) return { problem: 'off' }
  const { prompt, schema } = ask(request)
  const before = request.kind === 'question' ? request.before : []
  const messages = [
    ...before.flatMap((t) => [{ role: 'user' as const, content: `<pedido>\n${t.me}\n</pedido>` }, { role: 'assistant' as const, content: t.coach }]),
    { role: 'user' as const, content: prompt },
  ]
  // Sobra de propósito: em português, um token tem mais de dois caracteres.
  const letters = SYSTEM.length + JSON.stringify(messages).length + (schema ? JSON.stringify(schema).length + 2000 : 0)
  const month = monthOf(now)
  const worst = Math.ceil((letters / 2) * FALLBACK_PRICE.input + MAX_TOKENS * FALLBACK_PRICE.output)
  if (!(await reserve(env.DB, month, worst))) return { problem: 'limit' }

  let cost = 0
  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 90_000, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) })
    const answer = await client.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM,
      messages,
      output_config: { effort: 'medium', ...(schema ? { format: { type: 'json_schema' as const, schema } } : {}) },
      // Se o filtro de segurança recusar por engano, a API tenta em outro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
    const steps = answer.usage.iterations ?? []
    cost = steps.length
      ? steps.reduce((sum, s) => sum + costOf(s as Tokens, s.type === 'message' ? PRICE : FALLBACK_PRICE), 0)
      : costOf(answer.usage, PRICE)
    if (answer.stop_reason === 'refusal') return { problem: 'declined' }
    if (answer.stop_reason !== 'end_turn') return { problem: 'busy' }
    const reply = answer.content.flatMap((b) => (b.type === 'text' ? b.text : [])).join('').trim()
    if (!reply) return { problem: 'busy' }
    if (request.kind === 'workout') return { workout: JSON.parse(reply) as WorkoutIdea }
    if (request.kind === 'melody') return { melody: JSON.parse(reply) as MelodyIdea }
    return { text: reply }
  } catch (e) {
    // Só o tipo do erro: a mensagem poderia repetir o pedido da pessoa.
    console.error('coach', e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e instanceof Error ? e.name : 'erro')
    // Sem resposta, pode ter havido cobrança: mantém a reserva inteira.
    if (e instanceof Anthropic.APIConnectionError) cost = worst
    return { problem: 'busy' }
  } finally {
    await settle(env.DB, month, cost - worst)
  }
}
