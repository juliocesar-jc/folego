import { describe, expect, it } from 'vitest'
import { buildHarp, guessOtherHarp, matchFrequency, tab } from '../src/music/harmonica.ts'
import { midiToFreq, noteName } from '../src/music/notes.ts'
import { hear, markMissed, release, score, skip, startTrial, target } from '../src/music/trial.ts'

const c = buildHarp('C')
const at = (midi: number) => matchFrequency(c, midiToFreq(midi))!

describe('gaita', () => {
  it('segue a afinação Richter em Dó', () => {
    const letters = (dir: string) => c.notes.filter((n) => n.dir === dir).map((n) => noteName(n.midi).letter).join(' ')
    expect(letters('blow')).toBe('C E G C E G C E G C')
    expect(letters('draw')).toBe('D G B D F A B D F A')
  })

  it('usa bemóis nas gaitas em Fá e Si bemol', () => {
    expect(buildHarp('Bb').label).toEqual({ name: 'Si♭', letter: 'B♭' })
    expect(buildHarp('F').flats).toBe(true)
  })

  it('escreve a tablatura no padrão da internet', () => {
    expect([tab({ hole: 6, dir: 'blow' }), tab({ hole: 6, dir: 'draw' })]).toEqual(['6', '-6'])
  })

  it('2 aspirado e 3 soprado são a mesma nota', () => {
    const m = at(67)
    expect(m.kind === 'note' && m.notes.map(tab)).toEqual(['-2', '3'])
  })

  it('aceita a nota puxada um pouco para baixo, sem engolir o bend', () => {
    expect(matchFrequency(c, midiToFreq(74 - 0.65))).toMatchObject({ kind: 'note', midi: 74 })
    expect(matchFrequency(c, midiToFreq(73))).toMatchObject({ kind: 'bend', midi: 73, from: { hole: 4, dir: 'draw' } })
  })

  it('recusa sons fora da gaita', () => {
    expect(matchFrequency(c, 90)).toBeNull()
    expect(matchFrequency(c, 5000)).toBeNull()
  })
})

describe('gaita trocada', () => {
  const played = (key: 'D' | 'C', holes: number[]) =>
    buildHarp(key).notes.filter((n) => holes.includes(n.hole)).map((n) => n.midi)

  it('percebe que as notas são de outra gaita', () => {
    expect(guessOtherHarp('C', played('D', [4, 5, 6, 7]))).toBe('D')
  })

  it('não sugere nada com a gaita certa nem com poucas notas', () => {
    expect(guessOtherHarp('C', played('C', [4, 5, 6, 7]))).toBeNull()
    expect(guessOtherHarp('C', played('D', [4, 5]))).toBeNull()
  })
})

describe('teste guiado', () => {
  it('avança com a nota certa e não cobra a nota que ainda soa', () => {
    let t = hear(startTrial(c, 'quick'), at(72))
    expect(target(t)).toMatchObject({ hole: 4, dir: 'draw' })
    t = hear(t, at(72))
    expect(target(t)!.others).toEqual([])
    t = hear(release(t), at(72))
    expect(target(t)!.others).toEqual(['4 (0)'])
  })

  it('erro do app conta contra; pular não conta', () => {
    let t = startTrial(c, 'quick')
    t = skip(markMissed(hear(t, at(72))))
    expect(score(t.items)).toEqual({ ok: 1, tried: 2, skipped: 1 })
  })

  it('termina depois da última nota', () => {
    let t = startTrial(c, 'full')
    for (const item of t.items) t = hear(release(t), at(item.midi))
    expect(target(t)).toBeUndefined()
    expect(score(t.items)).toEqual({ ok: 20, tried: 20, skipped: 0 })
  })
})
