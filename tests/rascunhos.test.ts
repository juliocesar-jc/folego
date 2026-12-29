import { beforeEach, expect, it, vi } from 'vitest'
import { dropWorkout, keepWorkout, readDraft } from '../src/coach/drafts.ts'
import { blankDraft } from '../src/library/draft.ts'
import { dropDraft, keepDraft, unfinished } from '../src/library/unfinished.ts'

const box = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) })
beforeEach(() => box.clear())

const note = { midi: 60, beats: 1 }
const tune = (n: number) => blankDraft('Escrita por você', Array.from({ length: n }, () => note), 90, { title: '', author: '' })

it('mexer em uma melodia não apaga o rascunho de outra', () => {
  const [half, other] = [tune(4), tune(2)]
  keepDraft(half)
  keepDraft(other)
  expect(unfinished()?.id).toBe(other.id)
  dropDraft(other.id)
  expect(unfinished()?.items).toHaveLength(4)
  // Uma melodia nova só com nome não vira rascunho, nem leva o que havia.
  keepDraft(tune(0))
  expect(unfinished(half.id)?.items).toHaveLength(4)
})

it('o rascunho do formato antigo continua valendo', () => {
  const half = tune(3)
  box.set('folego:rascunho', JSON.stringify(half))
  expect(unfinished()?.id).toBe(half.id)
})

it('abrir um treino não apaga a montagem de outro', () => {
  const [fresh, savedOne] = [{ name: '', blocks: [] }, { id: 'a', name: 'Meu', blocks: [] }]
  keepWorkout({ from: fresh, inst: 'gaita', name: 'Novo', blocks: [] })
  dropWorkout('gaita', savedOne)
  dropWorkout('flauta', fresh)
  expect(readDraft('gaita', fresh)?.name).toBe('Novo')
  expect(readDraft('gaita')?.name).toBe('Novo')
  expect(readDraft('gaita', savedOne)).toBeNull()
  dropWorkout('gaita', fresh)
  expect(readDraft('gaita')).toBeNull()
})
