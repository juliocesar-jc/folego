import { expect, test } from '@playwright/test'
import { micFrom, openPlay } from './helpers.ts'

test.use({ launchOptions: micFrom('erros.wav') })

test('orienta quando saem dois furos ou o furo errado, e aceita a correção', async ({ page }) => {
  await openPlay(page)
  await page.getByRole('button', { name: 'Testar esta gaita' }).click()
  await page.getByRole('button', { name: /Rápido/ }).click()
  await page.screenshot({ path: 'test-results/pedido.png' })
  await expect(page.getByText('Os furos 4 e 5 soaram juntos.')).toBeVisible({ timeout: 15_000 })
  await page.screenshot({ path: 'test-results/dois-furos.png' })
  await expect(page.getByText('Ouvi o furo 6 soprado. Vá 2 furos para a esquerda.')).toBeVisible()
  await expect(page.getByText('2 de 8')).toBeVisible()
})
