import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getAudio, latencyOf } from '../src/audio/context.ts'
import { STALLED, watchCount } from '../src/jam/watch.ts'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function screen({ counting = true, longest = 8000 } = {}) {
  const s = { at: -4, counting, visible: true, stuck: 0, step: 0.07 }
  setInterval(() => { s.at += s.step }, 100)
  watchCount({ at: () => s.at, counting: () => s.counting, longest, visible: () => s.visible, onStuck: () => s.stuck++ })
  return s
}

it('contagem andando e acabando no prazo fica em paz', async () => {
  const s = screen()
  await vi.advanceTimersByTimeAsync(5000)
  s.counting = false
  await vi.advanceTimersByTimeAsync(30_000)
  expect(s.stuck).toBe(0)
})

it('número parado na tela avisa uma vez só', async () => {
  const s = screen()
  await vi.advanceTimersByTimeAsync(1000)
  s.step = 0
  await vi.advanceTimersByTimeAsync(STALLED - 600)
  expect(s.stuck).toBe(0)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(s.stuck).toBe(1)
})

it('relógio parado com o atraso de saída oscilando também avisa', async () => {
  const s = screen()
  s.step = 0
  let up = true
  setInterval(() => { s.at += (up = !up) ? 0.3 : -0.3 }, 500)
  await vi.advanceTimersByTimeAsync(STALLED + 1500)
  expect(s.stuck).toBe(1)
})

it('andando devagar demais, a contagem também estoura o prazo', async () => {
  const s = screen({ longest: 6000 })
  s.step = 0.001
  s.at = -60
  setInterval(() => { s.at += 0.03 }, 500)
  await vi.advanceTimersByTimeAsync(7000)
  expect(s.stuck).toBe(1)
})

it('com a tela escondida, o tempo não conta', async () => {
  const s = screen()
  s.visible = false
  s.step = 0
  await vi.advanceTimersByTimeAsync(60_000)
  expect(s.stuck).toBe(0)
})

it('atraso de saída absurdo não segura a contagem', () => {
  expect(latencyOf({ outputLatency: 60 })).toBe(0.6)
  expect(latencyOf({ outputLatency: 0.04 })).toBe(0.04)
  expect(latencyOf({ outputLatency: -1 })).toBe(0)
  expect(latencyOf({})).toBe(0)
  expect(latencyOf({ outputLatency: NaN })).toBe(0)
})

it('o som que nunca responde não segura a tela', async () => {
  vi.stubGlobal('AudioContext', class {
    state = 'suspended'
    currentTime = 0
    resume = () => new Promise<void>(() => {})
    suspend = () => new Promise<void>(() => {})
  })
  vi.stubGlobal('document', { visibilityState: 'visible' })
  // Sem rede no teste: os bancos de som desistem no prazo deles.
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  let opened = false
  void getAudio().then(() => { opened = true })
  await vi.advanceTimersByTimeAsync(8000)
  expect(opened).toBe(true)
})
