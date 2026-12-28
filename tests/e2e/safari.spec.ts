import { expect, test } from '@playwright/test'
import { skipWelcome } from './helpers.ts'

/** O motor do Safari com a tela de um iPhone. Não substitui o aparelho, mas acusa o que nem abriria nele. */
const SCREENS = ['', 'trilha', 'tema/blues', 'musicas', 'progresso', 'ajustes', 'musica/saints', 'musica/saints/recital', 'afinador', 'metronomo', 'improvisar', 'laboratorio', 'notas', 'leitura', 'adicionar', 'creditos', 'licao/um-furo']

test('todas as telas abrem no motor do Safari, sem erro e sem sair da largura', async ({ page }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await skipWelcome(page)
  for (const path of SCREENS) {
    await page.goto(`/#/${path}`)
    await page.locator('h1').filter({ visible: true }).first().waitFor()
    await page.waitForTimeout(300)
    await page.screenshot({ path: `test-results/iphone-${path.replaceAll('/', '-') || 'hoje'}.png` })
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path || 'hoje').toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})

test('o som dos instrumentos abre no Safari, com o atraso medido', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/musica/saints')
  // Abre os arquivos como o app abre: sem isso, a música tocaria muda ou com o timbre de reserva.
  const long = await page.evaluate(async () => Promise.all(['gaita', 'flauta', 'escaleta', 'violao', 'banda', 'sinais', 'plateia'].map(async (id) => {
    const file = await (await fetch(`/som/v1/${id}.mp3`)).arrayBuffer()
    return (await new OfflineAudioContext(1, 1, 44100).decodeAudioData(file)).duration
  })))
  for (const s of long) expect(s).toBeGreaterThan(5)
})
