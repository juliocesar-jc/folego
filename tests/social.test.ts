import { describe, expect, test } from 'vitest'
import { NICK, validPost } from '../shared/social.ts'
import type { Attempt } from '../src/coach/progress.ts'
import { milestones, teamWeek } from '../src/social/milestones.ts'

const at = (day: string, hour = 12) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime()
const song = (ref: string, score: number, day: string, more: Partial<Attempt> = {}): Attempt => ({ id: `${ref}${score}${day}`, at: at(day), day, kind: 'song', ref, mode: 'play', score, ...more })
const base = { trained: new Set<string>(), goal: 3, since: at('2026-12-21', 0), isPublic: (id: string) => !id.startsWith('minha-') }

describe('conquistas', () => {
  test('música conta ao aprender e nas três estrelas, uma vez cada', () => {
    const posts = milestones({ ...base, attempts: [song('ode', 70, '2026-12-21'), song('ode', 84, '2026-12-22'), song('ode', 88, '2026-12-23'), song('ode', 97, '2026-12-24')] })
    expect(posts.map((p) => [p.ref, p.value])).toEqual([['ode', 3], ['ode', 2]])
    expect(posts.every(validPost)).toBe(true)
  })
  test('não anuncia o passado, música importada, modo lento nem trecho', () => {
    expect(milestones({ ...base, attempts: [
      song('ode', 90, '2026-12-20'), song('ode', 91, '2026-12-22'), song('minha-1', 99, '2026-12-22'), song('saints', 99, '2026-12-22', { mode: 'slow' }), song('saints', 99, '2026-12-22', { partial: true }),
    ] })).toEqual([])
  })
  test('meta da semana sai no dia em que fecha', () => {
    const trained = new Set(['2026-12-21', '2026-12-22', '2026-12-24', '2026-12-26', '2026-12-15', '2026-12-16', '2026-12-17'])
    const posts = milestones({ ...base, trained, attempts: [] })
    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({ kind: 'semana', ref: '2026-12-21', value: 3, at: new Date('2026-12-24T23:59:59').getTime() })
  })
})

test('a turma soma até a meta de cada um e deixa de fora quem não mostra', () => {
  const week = '2026-12-21'
  expect(teamWeek([{ week, days: 7, goal: 5 }, { week: '2026-12-14', days: 5, goal: 3 }, { week: null, days: 0, goal: 5 }], week)).toEqual({ done: 5, goal: 8 })
})

test('apelido aceita nomes comuns e recusa endereços e enfeites', () => {
  for (const ok of ['Jô', 'Ana Clara', 'gaita_7', 'João-Pé']) expect(NICK.test(ok), ok).toBe(true)
  for (const no of ['a', ' Ana', 'ana@exemplo.test', 'site.com', '<b>oi</b>', 'x'.repeat(25), 'oi\u202Eoi']) expect(NICK.test(no), no).toBe(false)
})
