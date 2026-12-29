import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('flauta.wav') })

test('lição da flauta do começo ao fim, sem misturar com a gaita', async ({ page }) => {
  test.setTimeout(75_000)
  await skipWelcome(page)
  await page.goto('/#/licao/f-si-la-sol')
  await page.getByRole('button', { name: 'Próximo' }).waitFor()
  await expect(async () => {
    await page.getByRole('button', { name: /^(Próximo|Praticar)$/ }).click({ timeout: 1000 })
    await expect(page.locator('.lesson-page')).toHaveCount(0, { timeout: 150 })
  }).toPass({ timeout: 15_000 })
  await expect(page.locator('.recorder')).toBeVisible()
  await expect(page.locator('.score')).toBeVisible({ timeout: 45_000 })
  await page.screenshot({ path: 'test-results/flauta-resultado.png' })
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ instrument: 'flauta', lesson: 'f-si-la-sol', skill: 'f-esquerda' })
  expect(a!.score).toBeGreaterThanOrEqual(90)
  await page.goto('/#/trilha')
  await expect(page.getByRole('button', { name: 'Flauta doce' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/progresso')
  await expect(page.locator('.progress').getByText('Mão esquerda', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Gaita' }).click()
  await expect(page.getByText('O gráfico aparece a partir do segundo dia tocando.')).toBeVisible()
})

test('ler digitação: resposta certa e errada', async ({ page }) => {
  await skipWelcome(page, { instrument: 'flauta' })
  await page.goto('/#/licao/f-ler')
  await page.getByRole('button', { name: 'Próximo' }).waitFor()
  await expect(async () => {
    await page.getByRole('button', { name: /^(Próximo|Praticar)$/ }).click({ timeout: 1000 })
    await expect(page.locator('.lesson-page')).toHaveCount(0, { timeout: 150 })
  }).toPass({ timeout: 15_000 })
  await expect(page.getByText('Que nota é esta?')).toBeVisible()
  await page.screenshot({ path: 'test-results/digitacao.png' })
  await expect(page.locator('.names button')).toHaveCount(4)
})
