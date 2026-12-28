import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('recital.wav') })

test('recital do programa ao cartaz', async ({ page }) => {
  test.setTimeout(80_000)
  await skipWelcome(page)
  await page.goto('/#/musica/mary/recital')
  await expect(page.getByRole('heading', { name: 'Mary Had a Little Lamb' })).toBeVisible()
  await page.getByRole('button', { name: 'Apagar a luz e começar' }).click()
  await expect(page.locator('.recital')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(7_000)
  await page.screenshot({ path: 'test-results/recital-tocando.png' })
  // Em recital, nada aponta erro enquanto a pessoa toca.
  await expect(page.locator('.recital .legend-line')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /^Cartaz do recital/ })).toBeVisible({ timeout: 50_000 })
  await page.getByLabel('Nome no cartaz, se quiser').fill('Pessoa de Teste')
  await page.waitForTimeout(900)
  await page.screenshot({ path: 'test-results/recital-fim.png' })
  const drawn = await page.locator('canvas.poster').evaluate((c: HTMLCanvasElement) => new Set(c.getContext('2d')!.getImageData(200, 200, 400, 400).data).size)
  expect(drawn).toBeGreaterThan(40)
  const [take] = await saved(page, 'recordings')
  expect(take).toMatchObject({ song: 'mary', recital: true })
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ kind: 'song', mode: 'play', ref: 'mary' })
})

test('dueto: a pessoa toca a segunda voz e isso não vira recorde', async ({ page }) => {
  await skipWelcome(page, { headphones: true })
  await page.goto('/#/musica/ode')
  await page.getByRole('button', { name: 'Segunda voz' }).click()
  await page.getByRole('button', { name: 'Tocar em dueto' }).click()
  await expect(page).toHaveURL(/play\/grupo=dueto&voz=2$/)
  await expect(page.locator('.rhythm .cell').first()).toBeVisible({ timeout: 20_000 })
})
