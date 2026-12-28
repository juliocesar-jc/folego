import { expect, test } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('afinador.wav') })

test.describe('afinador', () => {
  test('mostra a nota, quanto falta, e mede a nota longa', async ({ page }) => {
    test.setTimeout(60_000)
    await skipWelcome(page, { instrument: 'flauta' })
    await page.getByRole('button', { name: /^Afinador/ }).click()
    await expect(page.locator('.dial-note')).toContainText('Lá', { timeout: 15_000 })
    await expect.poll(async () => Number((await page.locator('.dial-say b').innerText()).replace('−', '-'))).toBeLessThan(-15)
    await expect(page.getByText('Baixa. Sopre um pouco mais firme.').first()).toBeVisible()
    await page.getByRole('button', { name: 'Nota longa' }).click()
    await expect(page.getByText(/^Sua melhor até agora! Firme como um fio/)).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.long-best')).toContainText('sua melhor nota firme')
    // Treinar nota longa é treino: o tempo conta.
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect.poll(async () => (await saved(page, 'practice')).length).toBe(1)
  })

  test('a nota de referência não entra no microfone', async ({ page }) => {
    await skipWelcome(page, { instrument: 'flauta' })
    await page.goto('/#/afinador')
    await page.reload()
    await page.getByRole('button', { name: 'Ligar o microfone' }).click()
    await page.getByRole('button', { name: /^Ouvir Lá/ }).click({ timeout: 10_000 })
    // O microfone de teste já está tocando um Lá, e mesmo assim a agulha espera.
    await page.waitForTimeout(3000)
    await expect(page.locator('.dial-room')).toHaveAttribute('data-pitch', 'none')
    await expect(page.locator('.dial-note')).toContainText('Lá', { timeout: 6000 })
  })
})

test.describe('metrônomo', () => {
  test('anda, muda, lembra e obedece ao teclado', async ({ page }) => {
    await skipWelcome(page)
    await page.getByRole('button', { name: /^Metrônomo/ }).click()
    const bpm = page.locator('.metro-bpm strong')
    await expect(bpm).toHaveText('80')
    await page.keyboard.press('Space')
    await expect(page.getByRole('button', { name: 'Parar' })).toBeVisible()
    await expect(page.locator('.metro-beats .now')).toHaveCount(1)
    await page.keyboard.press('Shift+ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(bpm).toHaveText('91')
    await page.getByRole('button', { name: '3 tempos' }).click()
    await expect(page.locator('.metro-beats li')).toHaveCount(3)
    await page.getByRole('button', { name: 'Batida 2, normal. Trocar.' }).click()
    await expect(page.getByRole('button', { name: 'Batida 2, muda. Trocar.' })).toBeVisible()
    await page.getByRole('slider', { name: 'Andamento' }).fill('240')
    await expect(bpm).toHaveText('240')
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('t')
      await page.waitForTimeout(480)
    }
    // O relógio do teste atrasa um pouco cada toque.
    await expect.poll(async () => Number(await bpm.innerText())).toBeGreaterThan(95)
    expect(Number(await bpm.innerText())).toBeLessThan(130)
    const kept = await bpm.innerText()
    await page.reload()
    await expect(bpm).toHaveText(kept)
    await expect(page.locator('.metro-beats li')).toHaveCount(3)
  })
})
