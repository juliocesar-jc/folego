import { expect, it } from 'vitest'
import { buildInstrument, type Gear } from '../src/music/instrument.ts'
import { playsOf } from '../src/music/plays.ts'
import { chordName, flatsInKey } from '../src/music/song.ts'

const gear: Gear = { harp: 'C', flute: 'german', keys: 32 }
const harp = buildInstrument('gaita', gear)

it('o bend tem na fita o nome que a lição usa', () => {
  expect(playsOf(harp, "-1' -2' -2'' -3' -4' -6' 10''").map((p) => p.sub)).toEqual(['Ré♭', 'Fá♯', 'Fá', 'Si♭', 'Ré♭', 'Lá♭', 'Si♭'])
})

it('o que é da escala da gaita não vira bemol', () => {
  const name = (key: 'A' | 'E' | 'D' | 'G' | 'F', tab: string) => playsOf(buildInstrument('gaita', { ...gear, harp: key }), tab).map((p) => p.sub).join(' ')
  expect(name('A', "-3'' 10'")).toBe('Fá♯ Sol♯')
  expect(name('E', "-3''")).toBe('Dó♯')
  expect(name('D', "10' -3")).toBe('Dó♯ Dó♯')
  expect(name('G', "10' -3'")).toBe('Fá♯ Fá')
  expect(name('F', "-3'")).toBe('Mi♭')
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
