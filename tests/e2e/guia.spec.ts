import { expect, test } from '@playwright/test'
import { skipWelcome } from './helpers.ts'

const PLAY = { gaita: /Sopre|Aspire/, flauta: /Agora/, escaleta: /com o dedo/ } as const

for (const [instrument, words] of Object.entries(PLAY)) {
  test(`o instrumento em 3D toca uma música do acervo: ${instrument}`, async ({ page }) => {
    // Sem placa de vídeo, o navegador de teste desenha em software: qualidade mínima e mais folga.
    test.setTimeout(80_000)
    await page.addInitScript(() => localStorage.setItem('qualidade3d', '2'))
    await skipWelcome(page, { instrument, flatHarp: false })
    await page.goto('/#/musicas')
    await page.getByRole('searchbox').fill('schubert')
    await page.getByRole('list', { name: 'Músicas' }).getByRole('button', { name: /Nível/ }).first().click()
    await page.getByRole('button', { name: 'Ver tocando' }).click()
    await expect(page.locator('.stage3d canvas')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('.say')).toHaveText(words)
    const slider = page.getByRole('slider', { name: 'Posição na música' })
    await page.getByRole('button', { name: 'Tocar', exact: true }).click()
    await expect.poll(async () => Number(await slider.inputValue()), { timeout: 20_000 }).toBeGreaterThan(1)
    await page.getByRole('button', { name: 'Pausar' }).click()
    const stopped = await slider.inputValue()
    await page.waitForTimeout(400)
    expect(await slider.inputValue()).toBe(stopped)
    await page.getByRole('button', { name: 'Um compasso para a frente' }).click()
    expect(Number(await slider.inputValue())).toBeGreaterThan(Number(stopped))
    await page.getByRole('group', { name: 'Velocidade' }).getByRole('button', { name: '80%' }).click()
    await expect(page.getByRole('button', { name: '80%' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Repetir trecho' }).click()
    await expect(page.locator('.seek .looped')).toBeVisible()
    await page.getByRole('button', { name: 'Agora eu toco' }).click()
    await expect(page).toHaveURL(/\/learn$/)
  })
}

test('uma música do acervo abre direto pelo endereço e fica guardada para depois', async ({ page, context }) => {
  await skipWelcome(page)
  await page.goto('/#/musicas')
  await page.getByRole('searchbox').fill('schubert')
  await page.getByRole('list', { name: 'Músicas' }).getByRole('button', { name: /Nível/ }).first().click()
  await page.getByRole('button', { name: 'Ver tocando' }).waitFor()
  const title = await page.getByRole('heading', { level: 1 }).textContent()
  await context.route('**/acervo/**', (r) => r.abort())
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: title! })).toBeVisible()
})
