import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('ritmo.wav') })

test('confere cada nota contra o metrônomo', async ({ page }) => {
  test.setTimeout(75_000)
  await skipWelcome(page)
  await page.goto('/#/musica/mary')
  await page.getByRole('button', { name: /^Ritmo lento/ }).click()
  await page.waitForTimeout(12_000)
  await page.screenshot({ path: 'test-results/ritmo-tocando.png' })
  await expect(page.locator('.score')).toBeVisible({ timeout: 50_000 })
  await page.screenshot({ path: 'test-results/resultado-ritmo.png' })
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ mode: 'slow', skill: 'ritmo' })
  expect(a!.score).toBeGreaterThanOrEqual(85)
  // O mapa guarda um número por compasso, aparece no resultado e fica na página da música.
  const { from, marks } = a!.bars as { from: number; marks: number[] }
  expect(from).toBe(0)
  expect(marks).toHaveLength(8)
  await expect(page.getByRole('img', { name: /^Precisão por compasso/ })).toBeVisible()
  await page.getByRole('button', { name: 'Sair da música' }).click()
  await expect(page.getByRole('option', { name: `Compasso 3, precisão ${marks[2]}` })).toBeVisible()
})
