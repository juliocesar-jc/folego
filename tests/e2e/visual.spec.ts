import { expect, test } from '@playwright/test'
import { skipWelcome } from './helpers.ts'

/**
 * Compara cada tela com a foto aprovada em tests/e2e/fotos. Se a mudança for de propósito, olhe a tela e depois:
 * npx playwright test visual --update-snapshots
 */
test.use({ contextOptions: { reducedMotion: 'reduce' } })

const NOW = new Date('2027-03-10T15:00:00')
const day = (back: number) => new Date(NOW.getTime() - back * 86_400_000).toLocaleDateString('en-CA')
/** Três semanas de treino, para as telas aparecerem como ficam em uso. */
const HISTORY = Array.from({ length: 18 }, (_, i) => ({
  id: `v${i}`, at: NOW.getTime() - (18 - i) * 86_400_000, day: day(18 - i), kind: 'song', ref: i % 3 ? 'saints' : 'ode', mode: i % 2 ? 'play' : 'slow', skill: 'ritmo', score: 62 + i * 2, instrument: 'gaita',
}))

const PHONE = { width: 390, height: 844 }
const DESK = { width: 1366, height: 768 }
const SHOTS: [name: string, path: string, instrument: string, size: { width: number; height: number }][] = [
  ['hoje-celular', '', 'gaita', PHONE],
  ['hoje-computador', '', 'escaleta', DESK],
  ['trilha-celular', 'trilha', 'flauta', PHONE],
  ['trilha-computador', 'trilha', 'gaita', DESK],
  ['tema-celular', 'tema/reggae', 'escaleta', PHONE],
  ['musicas-celular', 'musicas', 'escaleta', PHONE],
  ['musicas-computador', 'musicas', 'gaita', DESK],
  ['musica-celular', 'musica/saints', 'gaita', PHONE],
  ['musica-computador', 'musica/greensleeves', 'flauta', DESK],
  ['programa-celular', 'musica/ode/recital', 'flauta', PHONE],
  ['progresso-celular', 'progresso', 'gaita', PHONE],
  ['ajustes-computador', 'ajustes', 'gaita', DESK],
  ['improvisar-computador', 'improvisar', 'gaita', DESK],
  ['notas-celular', 'notas', 'flauta', PHONE],
]

for (const [name, path, instrument, size] of SHOTS) {
  test(`foto: ${name}`, async ({ page }) => {
    await page.setViewportSize(size)
    // Só a data fica parada: os relógios das animações continuam andando.
    await page.clock.setFixedTime(NOW)
    await skipWelcome(page, { instrument }, HISTORY)
    await page.goto(`/#/${path}`)
    await page.locator('h1').filter({ visible: true }).first().waitFor()
    // Só as imagens dentro da tela: as das fileiras que rolam para o lado nem começam a carregar.
    await page.waitForFunction(async () => {
      await document.fonts.ready
      const seen = [...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 })
      return seen.every((i) => i.complete)
    })
    await expect(page).toHaveScreenshot(`${name}.png`, { maxDiffPixelRatio: 0.02, threshold: 0.25, timeout: 20_000 })
  })
}
