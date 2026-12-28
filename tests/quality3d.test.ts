import { beforeEach, describe, expect, it, vi } from 'vitest'
import { stepOf } from '../src/three/beat.tsx'
import { keysOf } from '../src/three/melodica.ts'
import { openOf } from '../src/three/MelodicaModel.tsx'
import { forget, judge, qualityOf, startLevel } from '../src/three/quality.ts'

const phone = (memory: number | undefined, touch = true) => {
  vi.stubGlobal('localStorage', { getItem: () => null })
  vi.stubGlobal('navigator', { deviceMemory: memory })
  vi.stubGlobal('matchMedia', () => ({ matches: touch }))
}

describe('nível do 3D', () => {
  beforeEach(() => {
    forget()
    phone(8)
  })

  it('fica onde está quando os quadros fluem', () => {
    expect(judge(0, 1 / 60, null)).toBe(0)
  })

  it('desce um degrau por vez e só no último troca pelo desenho', () => {
    expect(judge(0, 0.09, null)).toBe(1)
    expect(judge(1, 0.08, 0.09)).toBe(2)
    expect(judge(2, 0.07, 0.08)).toBeNull()
  })

  it('no nível mais simples, lento mas usável continua em 3D', () => {
    expect(judge(2, 0.04, 0.09)).toBe(2)
  })

  it('volta ao nível de antes quando a tela está presa em 30 quadros por economia', () => {
    expect(judge(0, 1 / 30, null)).toBe(1)
    expect(judge(1, 1 / 30, 1 / 30)).toBe(0)
    expect(judge(0, 1 / 30, null)).toBe(0)
  })

  it('a próxima tela começa no nível que o aparelho aguentou', () => {
    judge(0, 0.09, null)
    expect(startLevel()).toBe(1)
  })

  it('celular com pouca memória começa um degrau abaixo; computador e quem não informa, no melhor', () => {
    phone(3)
    expect(startLevel()).toBe(1)
    forget()
    phone(3, false)
    expect(startLevel()).toBe(0)
    forget()
    phone(undefined)
    expect(startLevel()).toBe(0)
  })

  it('cada degrau pesa menos que o anterior', () => {
    const [a, b, c] = [0, 1, 2].map(qualityOf)
    expect(a!.pixels).toBeGreaterThan(b!.pixels)
    expect(b!.pixels).toBeGreaterThan(c!.pixels)
    expect(a!.shadow).toBeGreaterThan(b!.shadow)
    expect(c!.shadow).toBe(0)
    expect([a!.light, b!.light, c!.light]).toEqual([false, true, true])
  })
})

describe('tempo da cena', () => {
  it('a volta de uma pausa conta como um quadro só, e um quadro lento não vira salto', () => {
    expect(stepOf(5)).toBeCloseTo(1 / 60)
    expect(stepOf(0.2)).toBeCloseTo(1 / 12)
    expect(stepOf(0.016)).toBeCloseTo(0.016)
  })
})

describe('nome na tecla acesa', () => {
  const keys = keysOf(32)
  const at = (note: number) => keys.find((k) => k.midi % 12 === note && k.midi > 60)!
  it('fica no meio do trecho livre entre as pretas', () => {
    expect(openOf(at(0), keys)).toBeLessThan(0)
    expect(openOf(at(4), keys)).toBeGreaterThan(0)
    expect(Math.abs(openOf(at(2), keys))).toBeLessThan(0.1)
    expect(openOf(at(1), keys)).toBe(0)
  })
})
