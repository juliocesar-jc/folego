import { expect, test } from 'vitest'
import { fitOf } from '../src/coach/reach.ts'
import { SONGS } from '../src/content/songs.ts'
import { toAbc } from '../src/music/abc.ts'
import { buildInstrument } from '../src/music/instrument.ts'
import { isNote, NOTE_LIMIT } from '../src/store/db.ts'
import { understood } from '../src/store/sync.ts'

const note = { id: '2026-12-28', feel: 'leve', text: 'Respirar antes do verso', updated: 5 }

test('o diário só aceita uma anotação que o app entende', () => {
  expect(isNote(note)).toBe(true)
  expect(isNote({ ...note, feel: null, text: '' })).toBe(true)
  expect(isNote({ ...note, id: 'ontem' })).toBe(false)
  expect(isNote({ ...note, feel: 'toString' })).toBe(false)
  expect(isNote({ ...note, text: 'a'.repeat(NOTE_LIMIT + 1) })).toBe(false)
  expect(understood({ kind: 'note', id: note.id, updated: 5, data: note })).toBe(true)
  expect(understood({ kind: 'note', id: '2026-12-27', updated: 5, data: note })).toBe(false)
})

test('na folha impressa, cada nota tem embaixo o que tocar', () => {
  for (const inst of [buildInstrument('gaita', { harp: 'C', flute: 'german', keys: 32 }), buildInstrument('flauta', { harp: 'C', flute: 'german', keys: 32 })])
    for (const song of SONGS) {
      const { arrangement } = fitOf(song, inst)
      const abc = toAbc(song, arrangement, inst.id, true)
      if (!abc) continue
      const words = abc.split('\n').filter((l) => l.startsWith('w: ')).flatMap((l) => l.slice(3).split(/[ |]+/)).filter((w) => w && w !== '*')
      expect(words.map((w) => w.replaceAll('−', '-').replaceAll('~', ' ')), `${song.id} ${inst.id}`).toEqual(arrangement.notes.map((n) => n.label.replaceAll('−', '-')))
      // Uma palavra para cada nota escrita, contando as ligadas: senão o resto da linha desalinha.
      const lines = abc.split('\n').filter((l) => !/^[A-Za-z]:/.test(l))
      const heads = lines.join(' ').replaceAll(/\(3/g, '').match(/[A-Ga-g][,']*\d+/g)?.length
      const all = abc.split('\n').filter((l) => l.startsWith('w: ')).flatMap((l) => l.slice(3).split(/[ |]+/)).filter(Boolean).length
      expect(all, `${song.id} ${inst.id}`).toBe(heads)
    }
})
