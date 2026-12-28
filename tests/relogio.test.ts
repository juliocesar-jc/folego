import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { keepAlive } from '../src/audio/context.ts'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function clock() {
  const c = {
    currentTime: 0, state: 'running', moving: true, calls: [] as string[],
    suspend: async () => { c.calls.push('desliga'); c.state = 'suspended' },
    resume: async () => { c.calls.push('liga'); c.state = 'running'; c.moving = true },
  }
  setInterval(() => { if (c.moving && c.state === 'running') c.currentTime += 0.05 }, 50)
  return c
}
const guard = (c: ReturnType<typeof clock>, visible = () => true) => keepAlive(c as unknown as AudioContext, visible)

it('relógio andando fica em paz', async () => {
  const c = clock()
  guard(c)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(c.calls).toEqual([])
})

it('parado com cara de rodando: desliga, liga e volta a andar', async () => {
  const c = clock()
  guard(c)
  await vi.advanceTimersByTimeAsync(3000)
  c.moving = false
  const at = c.currentTime
  await vi.advanceTimersByTimeAsync(2500)
  expect(c.calls).toEqual(['desliga', 'liga'])
  expect(c.currentTime).toBeGreaterThan(at)
})

it('suspenso pelo aparelho: só liga. Com a tela apagada, espera', async () => {
  const c = clock()
  let visible = false
  const stop = guard(c, () => visible)
  await vi.advanceTimersByTimeAsync(1000)
  c.state = 'suspended'
  await vi.advanceTimersByTimeAsync(5000)
  expect(c.calls).toEqual([])
  visible = true
  await vi.advanceTimersByTimeAsync(1000)
  expect(c.calls).toEqual(['liga'])
  stop()
})
