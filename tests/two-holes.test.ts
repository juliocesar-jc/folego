import { describe, expect, it } from 'vitest'
import { Listener } from '../src/audio/listener.ts'
import { buildHarp, HARP_KEYS } from '../src/music/harmonica.ts'
import { noise, play } from './play.ts'
import { reed, TIMBRES } from './synth.ts'

describe('dois furos vizinhos', () => {
  for (const [name, timbre] of Object.entries(TIMBRES)) {
    it(`avisa em vez de aceitar a nota (${name})`, () => {
      const wrong: string[] = []
      for (const key of HARP_KEYS) {
        const harp = buildHarp(key)
        harp.notes
          .filter((n) => n.hole < 10)
          .forEach((n, i) => {
            const next = harp.notes.find((m) => m.dir === n.dir && m.hole === n.hole + 1)!
            const audio = reed([{ midi: n.midi }, { midi: next.midi, gain: 0.8 }], 0.5, 48000, timbre, i + 1)
            const kinds = play(new Listener({ id: 'gaita', harp }, noise), audio, 48000).map((h) => h.kind)
            if (kinds.length === 0 || kinds.some((k) => k !== 'two')) wrong.push(`${key} ${n.dir} ${n.hole}: ${kinds}`)
          })
      }
      expect(wrong).toEqual([])
    }, 60_000)
  }
})

