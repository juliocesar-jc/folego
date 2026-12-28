import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('compasso.wav') })

test('exercício de técnica com metrônomo confere a entrada de cada nota', async ({ page }) => {
  test.setTimeout(75_000)
  await skipWelcome(page)
  await page.getByRole('button', { name: /^Montar do zero/ }).click()
  await page.getByRole('button', { name: 'Exercício de técnica' }).click()
  await page.getByLabel('Exercício').selectOption('limpa-sopro')
  await page.getByLabel('Como tocar').selectOption({ label: 'Com metrônomo, a 72 bpm' })
  await page.getByRole('button', { name: /^Salvar e começar/ }).click()
  await page.waitForTimeout(9_000)
  await page.screenshot({ path: 'test-results/compasso-tocando.png' })
  await expect(page.locator('.score')).toBeVisible({ timeout: 45_000 })
  await page.screenshot({ path: 'test-results/compasso-fim.png' })
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ kind: 'drill', ref: 'limpa-sopro', skill: 'ritmo', tempo: 72 })
  expect(a!.score).toBeGreaterThanOrEqual(85)
  await expect(page.getByRole('button', { name: /^Subir para 84 bpm/ })).toBeVisible()
})
