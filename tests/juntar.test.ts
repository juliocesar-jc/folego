import { expect, it } from 'vitest'
import { DEFAULTS, fits } from '../src/store/db.ts'
import { joinChoice, joinMarks, joinReading, RESTORED, same } from '../src/store/merge.ts'
import { joined, understood } from '../src/store/sync.ts'

const bend = (held: number) => ({ held, off: 0 })

it('de duas versões das marcas, cada recorde fica com o melhor e a regulagem, com a mais nova', () => {
  const a = { bends: { "-4'": bend(3), "-2'": bend(1) }, attacks: { gaita: 100 }, bpm: { gaita: 100 } }
  const b = { bends: { "-4'": bend(2), "-6'": bend(1) }, attacks: { gaita: 80, flauta: 90 }, bpm: { gaita: 72 } }
  expect(joinMarks(a, b)).toMatchObject({ bends: { "-4'": bend(3), "-2'": bend(1), "-6'": bend(1) }, attacks: { gaita: 100, flauta: 90 }, bpm: { gaita: 72 } })
})

it('leitura: o nível é o mais novo, e a frase do dia guarda a melhor nota', () => {
  const at = (level: number, date: string, score: number) => ({ levels: { flauta: { level, run: 0 } }, day: { date, of: { flauta: { level: 2, score } } } })
  expect(joinReading(at(4, '2026-12-28', 90), at(3, '2026-12-28', 70))).toMatchObject({ levels: { flauta: { level: 3 } }, day: { of: { flauta: { score: 90 } } } })
  expect(joinReading(at(4, '2026-12-28', 90), at(3, '2026-12-20', 70)).day.date).toBe('2026-12-28')
  // Quem vem de uma versão antiga não perde o que tinha escolhido.
  expect(joinReading({ pace: 'tempo', look: 'pauta' }, undefined)).toMatchObject({ pace: 'tempo', look: 'pauta' })
})

it('Improvisar: o clima é o último, o melhor nível não desce', () => {
  expect(joinChoice({ clima: 'blues', best: { gaita: 5 }, tempos: { blues: 90 } }, { clima: 'baiao', best: { gaita: 2 } })).toMatchObject({ clima: 'baiao', best: { gaita: 5 }, tempos: { blues: 90 } })
  expect(() => joinChoice(3, null)).not.toThrow()
  expect(joinChoice({ best: { flauta: 99 }, tempos: { blues: 'x' } }, { best: { gaita: 2 } })).toMatchObject({ best: { gaita: 2 }, tempos: {} })
  expect(joinChoice({ best: { flauta: 99 } }, {}).best).toEqual({})
})

it('dois aparelhos chegam ao mesmo resultado e param de trocar', () => {
  const phone = { key: 'lab', value: { bends: { "-4'": bend(3) } }, updated: 10 }
  const pc = { key: 'lab', value: { bends: { "-2'": bend(2) } }, updated: 20 }
  const first = joined('lab', phone, pc)
  expect(first.back).toBe(true)
  expect(first.row.updated).toBe(21)
  const second = joined('lab', pc, first.row)
  expect(second.back).toBe(false)
  expect(same(second.row.value, first.row.value)).toBe(true)
  // O que volta para quem mandou não gera outra viagem.
  expect(joined('lab', first.row, first.row).back).toBe(false)
})

it('restaurar soma favoritas e vídeos, e o que está aqui vence', () => {
  const fav = (title: string, at: number) => ({ title, artist: 'X', at })
  expect(RESTORED.favorites!([fav('A', 1), fav('B', 1), { ruim: 1 }], [fav('A', 9)])).toEqual([fav('A', 9), fav('B', 1)])
  expect(RESTORED.favorites!(null, undefined)).toBeNull()
  const video = (title: string) => ({ id: 'abcdefghijk', title, channel: '', channelUrl: '' })
  expect(RESTORED.videos!({ a: video('arquivo'), b: video('b'), c: { id: 'javascript:1' } }, { a: video('meu') })).toEqual({ a: video('meu'), b: video('b') })
})

it('só entra preferência que esta versão conhece', () => {
  expect(fits('goal', 5)).toBe(true)
  expect(fits('goal', '5')).toBe(false)
  expect(fits('themes', null)).toBe(false)
  expect(fits('toString', 1)).toBe(false)
  for (const [key, bad] of Object.entries({ pauses: [null], instrument: 'violino', keys: 5, goal: 99, wishes: [1], videos: { a: 1 }, favorites: 'x', jam: [] })) expect(fits(key, bad), key).toBe(false)
  for (const [key, usual] of Object.entries(DEFAULTS)) expect(fits(key, usual), key).toBe(true)
  expect(fits('pauses', [{ from: '2026-12-01', to: '2026-12-08' }])).toBe(true)
  expect(understood({ kind: 'setting', id: 'lab', updated: 1, data: { key: 'lab', value: {}, updated: 1 } })).toBe(true)
  expect(understood({ kind: 'setting', id: 'lag', updated: 1, data: { key: 'lag', value: 1, updated: 1 } })).toBe(false)
  expect(Object.keys(DEFAULTS)).toEqual(expect.arrayContaining(['lab', 'reading', 'jam']))
})
