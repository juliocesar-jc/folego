import { expect, test } from '@playwright/test'
import { micFrom } from './helpers.ts'

test.use({ launchOptions: micFrom('inicio.wav') })

test('toca as primeiras notas antes de configurar qualquer coisa', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Gaita/ }).click()
  await page.getByRole('button', { name: 'Tocar as primeiras notas' }).click()
  await expect(page.getByRole('heading', { name: /Você acabou de tocar/ })).toBeVisible({ timeout: 25_000 })
  await page.getByRole('button', { name: 'Ver o meu treino' }).click()
  await expect(page.getByRole('heading', { name: /^(Hoje tem|Treino silencioso)/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /^(Hoje tem|Treino silencioso)/ })).toBeVisible()
})
