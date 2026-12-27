import { describe, expect, it } from 'vitest'
import { Listener, WINDOW, type Heard } from '../src/audio/listener.ts'
import { buildHarp } from '../src/music/harmonica.ts'
import { noise, play } from './play.ts'
import { reed, TIMBRES } from './synth.ts'

describe('memória entre leituras', () => {
  const harp = buildHarp('C')
  const rate = 48000
  const t = TIMBRES.redondo!

  it('silêncio e ruído não viram nota', () => {
    const hiss = reed([], 1, rate, { ...t, breath: 0.3 }, 7)
    expect(play(new Listener({ id: 'gaita', harp }, noise), hiss, rate)).toEqual([])
  })

  it('trocar para o furo vizinho não vira dois furos', () => {
    const a = reed([{ midi: 72 }], 0.5, rate, t)
    const b = reed([{ midi: 76 }], 0.5, rate, t)
    const joined = new Float32Array(a.length + b.length)
    joined.set(a)
    joined.set(b, a.length)
    const heard = play(new Listener({ id: 'gaita', harp }, noise), joined, rate)
    expect(heard.map((h) => ('midi' in h ? h.midi : h.kind))).toEqual([72, 76])
  })

  it('uma falha curta não conta a mesma nota duas vezes', () => {
    const l = new Listener({ id: 'gaita', harp }, noise)
    const note: Heard = { kind: 'note', midi: 72, notes: [], cents: 0 }
    let fired = 0
    for (let ms = 0; ms < 1000; ms += 16) {
      const glitch = ms > 400 && ms < 500
      if (l.track(glitch ? { kind: 'unclear' } : note, ms).steady) fired++
    }
    expect(fired).toBe(1)
  })

  it('um bend aparece como nota dobrada', () => {
    const heard = play(new Listener({ id: 'gaita', harp }, noise), reed([{ midi: 70 }], 0.5, rate, t), rate)
    expect(heard[0]).toMatchObject({ kind: 'bend', midi: 70, from: { hole: 3, dir: 'draw' } })
  })

  it('a mesma nota repetida com uma pausa curta tem dois ataques', () => {
    const a = reed([{ midi: 72 }], 0.5, rate, t)
    const gap = reed([], 0.08, rate, { ...t, breath: 0.004 })
    const samples = new Float32Array([...a, ...gap, ...a])
    const l = new Listener({ id: 'gaita', harp }, noise)
    let attacks = 0
    for (let end = WINDOW; end <= samples.length; end += Math.round(rate / 60)) {
      if (l.push(samples.subarray(end - WINDOW, end), rate, (end / rate) * 1000).attack) attacks++
    }
    expect(attacks).toBe(2)
  })
})
