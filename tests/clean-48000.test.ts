import { describe, expect, it } from 'vitest'
import { Listener } from '../src/audio/listener.ts'
import { buildHarp, HARP_KEYS } from '../src/music/harmonica.ts'
import { noise, play } from './play.ts'
import { reed, TIMBRES } from './synth.ts'

describe('notas limpas', () => {
  const rate = 48000
  for (const [name, timbre] of Object.entries(TIMBRES)) {
    it(`reconhece todas as notas das 7 gaitas (${name}, ${rate} Hz)`, () => {
      const wrong: string[] = []
      for (const key of HARP_KEYS) {
        const harp = buildHarp(key)
        harp.notes.forEach((n, i) => {
          const cents = [-30, 0, 25][i % 3]!
          const heard = play(new Listener({ id: 'gaita', harp }, noise), reed([{ midi: n.midi, cents }], 0.5, rate, timbre, i + 1), rate)
          const ok = heard.length === 1 && heard[0]!.kind === 'note' && heard[0]!.midi === n.midi
          if (!ok) wrong.push(`${key} ${n.dir} ${n.hole}: ${JSON.stringify(heard)}`)
        })
      }
      expect(wrong).toEqual([])
    }, 60_000)
  }
})

