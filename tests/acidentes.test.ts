import { expect, it } from 'vitest'
import { buildInstrument, type Gear } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'
import { chordName, flatsInKey } from '../src/music/song.ts'

const gear: Gear = { harp: 'C', flute: 'german', keys: 32 }
const harp = buildInstrument('gaita', gear)

it('o bend tem na fita o nome que a lição usa', () => {
  expect(playsOf(harp, "-1' -2' -2'' -3' -4' -6' 10''").map((p) => p.sub)).toEqual(['Ré♭', 'Fá♯', 'Fá', 'Si♭', 'Ré♭', 'Lá♭', 'Si♭'])
})

it('dois furos não parecem um número', () => {
  expect(playsOf(harp, '3+4 -2+-3 1+2+3').map((p) => p.label)).toEqual(['3+4', '−2−3', '1+2+3'])
})

it('o acorde se escreve como o tom pede', () => {
  const name = (chord: string, home: string, shift = 0) => chordName(chord, shift, flatsInKey(home, shift))
  expect(name('Bb', 'Dm')).toBe('B♭')
  expect(name('Em', 'C', 2)).toBe('F♯m')
  expect(name('F', 'C', 10)).toBe('E♭')
})
