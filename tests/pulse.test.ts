import { afterEach, expect, test, vi } from 'vitest'
import { Pulse } from '../src/practice/pulse.ts'

afterEach(() => vi.useRealTimers())

test('depois de um travamento, o metrônomo não solta os cliques atrasados todos juntos', () => {
  vi.useFakeTimers()
  const clock = { currentTime: 0 }
  const heard: number[] = []
  const pulse = new Pulse(clock, { bpm: 120, accents: ['strong', 'normal'], parts: 1 }, (when) => heard.push(when - clock.currentTime))
  pulse.start()
  const run = (seconds: number) => { for (let t = 0; t < seconds; t += 0.025) { clock.currentTime += 0.025; vi.advanceTimersByTime(25) } }
  run(2)
  const before = heard.length
  expect(before).toBeGreaterThanOrEqual(4)
  // A página congela por dez segundos: seriam vinte cliques de uma vez.
  clock.currentTime += 10
  vi.advanceTimersByTime(25)
  expect(heard.length - before).toBeLessThanOrEqual(1)
  run(2)
  expect(heard.length - before).toBeGreaterThanOrEqual(4)
  expect(Math.min(...heard)).toBeGreaterThan(-0.06)
  // A contagem continua no lugar certo do compasso.
  expect(pulse.at).toBeCloseTo((clock.currentTime - 0.1) / 0.5, 1)
  pulse.stop()
})
