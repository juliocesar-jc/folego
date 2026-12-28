import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CoachFacts, CoachRequest } from '../shared/coach.ts'
import { coach, spentThisMonth, validRequest } from '../worker/coach.ts'
import type { Env } from '../worker/env.ts'
import { makeD1 } from './d1.ts'

const facts: CoachFacts = {
  instrument: 'gaita', level: 2, minutes: 15, week: { done: 2, last: 4, goal: 5 },
  skills: [{ name: 'Nota limpa', state: 'em treino', recent: 72 }], misses: [{ note: '−2', times: 6 }], songs: [{ title: 'Ode à Alegria', best: 81 }], marks: ['Vibrato: 4.8 ondas por segundo, regularidade 70%'],
}
const lesson = { id: 'limpa', title: 'Um furo por vez', level: 0, text: 'Lábios soltos.' }
const question: CoachRequest = { kind: 'question', text: 'Por que o 2 aspirado soa abafado?', facts, before: [], lessons: [lesson] }
const say = (text: string, more = {}) => JSON.stringify({ text, lesson: null, screen: null, ...more })
let env: Env
let calls: { body: Record<string, any>; headers: Headers }[]

function claude(reply: string, extra: Record<string, unknown> = {}, usage: Record<string, unknown> = { input_tokens: 1000, output_tokens: 500 }) {
  vi.stubGlobal('fetch', async (_: RequestInfo | URL, init: RequestInit) => {
    calls.push({ body: JSON.parse(String(init.body)), headers: new Headers(init.headers) })
    return Response.json({ id: 'msg', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: reply }], stop_reason: 'end_turn', stop_sequence: null, usage, ...extra })
  })
}

beforeEach(() => {
  calls = []
  env = { DB: makeD1(), ANTHROPIC_API_KEY: 'chave-de-teste' }
})
afterEach(() => vi.unstubAllGlobals())

test('responde e soma o gasto real', async () => {
  claude(say('Relaxe a boca e puxe menos ar.', { lesson: 'limpa' }))
  expect(await coach(env, question)).toEqual({ text: 'Relaxe a boca e puxe menos ar.', lesson: 'limpa', screen: null })
  expect(await spentThisMonth(env.DB)).toBeCloseTo((1000 * 4 + 500 * 20) / 1e6, 5)
  const { body, headers } = calls[0]!
  expect(body).toMatchObject({ model: 'claude-opus-5-6', fallbacks: 'default', output_config: { effort: 'medium' } })
  expect(body).not.toHaveProperty('thinking')
  expect(body).not.toHaveProperty('betas')
  expect(headers.get('anthropic-beta')).toBe('server-side-fallback-2026-07-01')
  // A resposta parte das lições do app e só pode apontar para o que existe.
  expect(body.messages.at(-1).content).toContain('Lábios soltos.')
  expect(body.output_config.format.schema.properties.lesson.anyOf[0].enum).toEqual(['limpa'])
  claude(say('ok'))
  await coach(env, { ...question, lessons: [], facts: { ...facts, instrument: 'flauta' } } as CoachRequest)
  const schema = calls[1]!.body.output_config.format.schema
  expect(schema.properties.lesson).toEqual({ type: 'null' })
  expect(schema.properties.screen.anyOf[0].enum).not.toContain('laboratorio/bend')
})

test('a conversa anterior vai junto, só como texto', async () => {
  claude(say('ok'))
  await coach(env, { ...question, before: [{ me: 'oi', coach: 'olá' }] } as CoachRequest)
  expect(calls[0]!.body.messages.map((m: { role: string }) => m.role)).toEqual(['user', 'assistant', 'user'])
})

test('para no teto, mesmo com pedidos ao mesmo tempo, e volta no mês seguinte', async () => {
  claude(say('ok'))
  const now = new Date('2026-12-24T12:00:00Z')
  await env.DB.prepare('INSERT INTO ai_usage VALUES (?, ?)').bind('2026-12', 10e6 - 200_000).run()
  const answers = await Promise.all([coach(env, question, now), coach(env, question, now), coach(env, question, now)])
  expect(answers.filter((a) => 'problem' in a && a.problem === 'limit')).toHaveLength(2)
  expect(await spentThisMonth(env.DB, now)).toBeLessThan(10)
  expect(await coach(env, question, new Date('2027-01-01T12:00:00Z'))).toMatchObject({ text: 'ok' })
})

test('conta as duas tentativas quando outro modelo assume', async () => {
  claude(say('ok'), {}, { input_tokens: 400, output_tokens: 200, iterations: [{ type: 'message', model: 'claude-opus-5-6', input_tokens: 500, output_tokens: 0 }, { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 400, output_tokens: 200 }] })
  await coach(env, question)
  expect(await spentThisMonth(env.DB)).toBeCloseTo((500 * 4 + 400 * 5 + 200 * 25) / 1e6, 5)
})

test('recusa, corte e erro viram mensagens próprias, sem cobrar o que não foi usado', async () => {
  claude('', { stop_reason: 'refusal' })
  expect(await coach(env, question)).toEqual({ problem: 'declined' })
  for (const stop_reason of ['max_tokens', 'schema_enforcement_failed']) {
    claude('{"na', { stop_reason })
    expect(await coach(env, question)).toEqual({ problem: 'busy' })
  }
  const before = await spentThisMonth(env.DB)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', async () => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'x' } }, { status: 401 }))
  expect(await coach(env, question)).toEqual({ problem: 'busy' })
  expect(await spentThisMonth(env.DB)).toBeCloseTo(before, 6)
  expect(JSON.stringify(log.mock.calls)).not.toContain('abafado')
  log.mockRestore()
  expect(await coach({ DB: env.DB }, question)).toEqual({ problem: 'off' })
})

test('treino e melodia pedem formato fixo, dentro das regras da API', async () => {
  const workout = { name: 'Calma', why: 'x', blocks: [{ kind: 'breath', ref: null, mode: null, minutes: 2 }] }
  claude(JSON.stringify(workout))
  expect(await coach(env, { kind: 'workout', text: 'relaxar', facts, options: { drill: [{ id: 'd', name: 'D' }], lesson: [], song: [], jam: [] } })).toEqual({ workout })
  claude(JSON.stringify({ title: 't', why: 'w', bpm: 80, beatsPerBar: 4, notes: [{ note: 'C4', beats: 1 }] }))
  await coach(env, { kind: 'melody', text: 'graves', facts, notes: ['C4', 'D4'] })
  for (const { body } of calls) {
    expect(body.output_config.format.type).toBe('json_schema')
    const walk = (s: any): void => {
      if (!s || typeof s !== 'object') return
      if (s.type === 'object') expect(s).toMatchObject({ additionalProperties: false, required: Object.keys(s.properties) })
      for (const bad of ['minimum', 'maximum', 'maxItems', 'oneOf', 'nullable']) expect(s).not.toHaveProperty(bad)
      Object.values(s).forEach(walk)
    }
    walk(body.output_config.format.schema)
  }
  expect(calls[1]!.body.output_config.format.schema.properties.notes.items.properties.note.enum).toEqual(['C4', 'D4'])
})

test('confere o pedido antes de gastar', () => {
  expect(validRequest(question)).toBe(true)
  expect(validRequest({ ...question, text: 'x'.repeat(601) })).toBe(false)
  expect(validRequest({ ...question, facts: { ...facts, level: 9 } })).toBe(false)
  expect(validRequest({ ...question, facts: null })).toBe(false)
  expect(validRequest({ ...question, lessons: [{ ...lesson, text: 'x'.repeat(901) }] })).toBe(false)
  expect(validRequest({ ...question, facts: { ...facts, marks: [7] } })).toBe(false)
  expect(validRequest({ kind: 'melody', text: 'x', facts, notes: ['H9'] })).toBe(false)
  expect(validRequest({ kind: 'outro', facts })).toBe(false)
})
