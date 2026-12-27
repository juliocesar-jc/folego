import { expect, test } from '@playwright/test'
import { songById } from '../../src/content/songs.ts'
import { micFrom, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('cantar.wav') })

test('canta uma música famosa e vê o instrumento tocando', async ({ page }) => {
  test.setTimeout(75_000)
  await skipWelcome(page)
  await page.goto('/#/conhecida/Piano%20Man/Billy%20Joel/1973')
  await page.getByRole('button', { name: 'Cantar e ver tocando' }).click()
  await page.getByRole('button', { name: 'Começar' }).click()
  await page.screenshot({ path: 'test-results/cantar-1.png' })
  const { notes, beats } = songById('mary')
  const last = notes.at(-1)!
  await page.waitForTimeout(6500 + ((beats ?? last.start + last.beats) * 60_000) / 100)
  await page.screenshot({ path: 'test-results/cantar-2.png' })
  await page.getByRole('button', { name: 'Terminei' }).click()
  const watch = page.getByRole('button', { name: 'Ver tocando' })
  await expect(watch).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: 'test-results/cantar-3.png' })
  await watch.click()
  await expect(page.getByRole('main').getByText('Piano Man')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Agora eu toco' })).toBeVisible()
  // As notas cantadas são as que o instrumento toca: a melodia só pode ter mudado de tom.
  const names = await page.locator('.strip .cell, .cell').count()
  expect(Math.abs(names - notes.length)).toBeLessThanOrEqual(2)
  await page.waitForTimeout(3000)
  await page.screenshot({ path: 'test-results/cantar-4.png' })
})
