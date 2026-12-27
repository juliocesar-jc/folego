import { describe, expect, test } from 'vitest'
import { decide, localTime, type PushLog, type PushState } from '../shared/reminder.ts'
import { validState, validSubscription } from '../worker/validate.ts'

const state: PushState = {
  zone: 'America/Sao_Paulo', time: '19:00', days: [1, 2, 3, 4, 5], goal: 5, minutes: 15, trained: [], pauses: [], focus: 'Nota limpa aspirada',
}
const log: PushLog = { lastDay: null, lastSummary: '2026-12-21', ignored: 0, snoozeDay: null }
/** Horário de Brasília. */
const at = (day: string, time: string) => localTime(new Date(`${day}T${time}:00-03:00`), state.zone)
const kind = (s: Partial<PushState>, l: Partial<PushLog>, day: string, time = '19:00') => decide({ ...state, ...s }, { ...log, ...l }, at(day, time))?.kind ?? null
const days = (...d: number[]) => d.map((n) => `2026-12-${n}`)

test('usa o relógio da pessoa', () => {
  expect(localTime(new Date('2026-12-25T01:30:00Z'), 'America/Sao_Paulo')).toEqual({ day: '2026-12-24', weekday: 4, minutes: 22 * 60 + 30 })
  expect(localTime(new Date('2026-12-25T03:00:00Z'), 'America/Sao_Paulo').minutes).toBe(0)
})

describe('quando avisar', () => {
  test('só na hora marcada', () => {
    expect(kind({}, {}, '2026-12-24', '18:59')).toBeNull()
    expect(kind({}, {}, '2026-12-24')).toBe('daily')
    expect(kind({}, {}, '2026-12-24', '20:00')).toBeNull()
  })
  test('nunca dois no mesmo dia, nem depois de treinar', () => {
    expect(kind({}, { lastDay: '2026-12-24' }, '2026-12-24', '19:15')).toBeNull()
    expect(kind({ trained: days(24) }, {}, '2026-12-24')).toBeNull()
  })
  test('adiado volta às 21h, e só às 21h', () => {
    const l = { lastDay: '2026-12-24', snoozeDay: '2026-12-24' }
    expect(kind({}, l, '2026-12-24', '19:30')).toBeNull()
    expect(kind({}, l, '2026-12-24', '21:00')).toBe('daily')
  })
  test('pausa e meta cumprida silenciam', () => {
    expect(kind({ pauses: [{ from: '2026-12-20', to: '2026-12-30' }] }, {}, '2026-12-24')).toBeNull()
    expect(kind({ goal: 3, trained: days(21, 22, 23) }, {}, '2026-12-24')).toBeNull()
  })
  test('fim de semana só se ainda faltar treino e der tempo', () => {
    expect(kind({ trained: days(21, 22, 23) }, {}, '2026-12-26')).toBe('risk')
    expect(kind({ trained: days(21, 22) }, {}, '2026-12-26')).toBeNull()
    expect(kind({ trained: days(21, 22, 23, 24) }, {}, '2026-12-27')).toBe('risk')
  })
  test('segunda traz o resumo uma vez', () => {
    expect(kind({ trained: days(21, 22) }, {}, '2026-12-28')).toBe('summary')
    expect(kind({}, { lastSummary: '2026-12-28' }, '2026-12-28')).toBe('daily')
  })
  test('vários ignorados: pergunta pelo horário', () => {
    expect(kind({}, { ignored: 4 }, '2026-12-24')).toBe('time')
  })
})

describe('o servidor recusa dados estranhos', () => {
  const sub = (endpoint: string) => ({ endpoint, keys: { p256dh: 'a', auth: 'b' } })
  test('só endereços de serviços de push', () => {
    expect(validSubscription(sub('https://fcm.googleapis.com/fcm/send/x'))).toBe(true)
    for (const bad of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://127.0.0.1/', 'https://fcm.googleapis.com:8080/x', 'x']) {
      expect(validSubscription(sub(bad)), bad).toBe(false)
    }
  })
  test('estado', () => {
    expect(validState(state)).toBe(true)
    for (const bad of [{ zone: 'Marte/Base' }, { time: '25:00' }, { days: [9] }, { trained: ['ontem'] }, { focus: 'x'.repeat(100) }, { goal: 0 }]) {
      expect(validState({ ...state, ...bad }), JSON.stringify(bad)).toBe(false)
    }
  })
})
