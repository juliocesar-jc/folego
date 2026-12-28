import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('aprender.wav') })

test('acompanha as 26 notas, inclusive as repetidas, e guarda o resultado', async ({ page }) => {
  test.setTimeout(60_000)
  await skipWelcome(page)
  await page.goto('/#/musica/mary')
  await page.getByRole('button', { name: /^Aprender/ }).click()
  await expect(page.locator('.score')).toBeVisible({ timeout: 45_000 })
  await page.screenshot({ path: 'test-results/resultado-aprender.png' })
  // A última nota é o 4 soprado, que também escolhe a primeira opção: não pode valer.
  await page.waitForTimeout(2500)
  await expect(page.locator('.score')).toBeVisible()
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ kind: 'song', ref: 'mary', mode: 'learn', partial: false })
  expect(a!.score).toBeGreaterThanOrEqual(90)
  expect((a!.bars as { marks: number[] }).marks).toHaveLength(8)
  await page.getByRole('button', { name: /Concluir/ }).click()
  await expect(page.getByText(`Melhor nota: ${a!.score}`)).toBeVisible()
})
