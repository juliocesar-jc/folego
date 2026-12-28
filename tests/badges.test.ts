import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { badges, bestStreak } from '../src/coach/badges.ts'
import type { Attempt, Practice, Week } from '../src/coach/progress.ts'

const week = (met: boolean, paused = false): Week => ({ start: '2026-01-05', done: met ? 5 : 1, met, paused })
const play = (ref: string, score: number, more: Partial<Attempt> = {}): Attempt => ({ id: ref + score, at: 1, day: '2026-01-05', kind: 'song', ref, mode: 'play', score, ...more })
const day = (n: number, seconds = 600): Practice => ({ id: String(n), at: n, day: `2026-01-${String(n).padStart(2, '0')}`, seconds, silent: false })
const got = (h: Parameters<typeof badges>[0]) => badges(h).filter((b) => b.have >= b.need).map((b) => b.id)

describe('selos', () => {
  it('começa sem nenhum e com ids únicos', () => {
    const all = badges({ attempts: [], practice: [], weeks: [] })
    expect(got({ attempts: [], practice: [], weeks: [] })).toEqual([])
    expect(new Set(all.map((b) => b.id)).size).toBe(all.length)
  })
  it('conta a música só no modo Tocar, inteira e com 80 ou mais', () => {
    const near = [play('a', 79), play('b', 95, { mode: 'slow' }), play('c', 95, { partial: true })]
    expect(got({ attempts: near, practice: [], weeks: [] })).toEqual(['som'])
    expect(got({ attempts: [play('a', 80)], practice: [], weeks: [] })).toContain('musica1')
    expect(got({ attempts: [play('a', 95)], practice: [], weeks: [] })).toContain('estrela')
  })
  it('repetir a mesma música não vira repertório', () => {
    const same = [80, 85, 90, 92, 94].map((s) => play('a', s))
    expect(got({ attempts: same, practice: [], weeks: [] })).not.toContain('musica5')
    expect(got({ attempts: ['a', 'b', 'c', 'd', 'e'].map((r) => play(r, 88)), practice: [], weeks: [] })).toContain('musica5')
  })
  it('recital e dueto contam à parte, e só quando a música saiu', () => {
    const night = play('a', 85, { stage: 'recital' })
    expect(got({ attempts: [night], practice: [], weeks: [] })).toContain('recital')
    expect(got({ attempts: [play('a', 30, { stage: 'recital' })], practice: [], weeks: [] })).not.toContain('recital')
    expect(got({ attempts: Array.from({ length: 5 }, () => play('a', 70, { stage: 'grupo', partial: true })), practice: [], weeks: [] })).toContain('dueto')
  })
  it('cada selo tem a medalha acesa e a apagada', () => {
    for (const { id } of badges({ attempts: [], practice: [], weeks: [] })) for (const end of ['', '-off']) expect(existsSync(new URL(`../src/assets/medalhas/${id}${end}.webp`, import.meta.url)), id + end).toBe(true)
  })
  it('dia curto não conta', () => {
    expect(got({ attempts: [], practice: [1, 2, 3, 4].map((n) => day(n)).concat(day(5, 60)), weeks: [] })).not.toContain('dia5')
    expect(got({ attempts: [], practice: [1, 2, 3, 4, 5].map((n) => day(n)), weeks: [] })).toContain('dia5')
  })
  it('a sequência guarda o melhor resultado e a pausa não quebra', () => {
    expect(bestStreak([week(true), week(true), week(false), week(true)])).toBe(2)
    expect(bestStreak([week(true), week(true), week(false, true), week(true), week(true)])).toBe(4)
  })
})
