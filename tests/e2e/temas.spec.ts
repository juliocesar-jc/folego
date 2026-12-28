import { expect, test } from '@playwright/test'
import { saved, skipWelcome } from './helpers.ts'

test('escolher um tema muda a lição do treino, e soltar devolve a principal', async ({ page }) => {
  await skipWelcome(page, { instrument: 'gaita' })
  await page.goto('/#/trilha')
  await page.getByRole('button', { name: /Blues de 12 compassos/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Blues de 12 compassos' })).toBeVisible()
  await page.getByRole('button', { name: 'Pôr no treino do dia' }).click()
  await expect(page.getByRole('button', { name: 'No treino do dia' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#/')
  await expect(page.getByText('uma lição de Blues de 12 compassos')).toBeVisible()
  await page.goto('/#/tema/blues')
  await page.getByRole('button', { name: 'No treino do dia' }).click()
  await page.goto('/#/')
  await expect(page.getByText('uma lição de Blues de 12 compassos')).toHaveCount(0)
})

test('ler na pauta: dez notas, resultado e progresso do tema', async ({ page }) => {
  test.setTimeout(60_000)
  await skipWelcome(page, { instrument: 'flauta' })
  await page.goto('/#/tema/pauta')
  await page.getByRole('button', { name: /^Começar/ }).click()
  await expect(page.locator('.notation svg')).toBeVisible()
  await page.getByRole('button', { name: 'Já sei isso' }).click()
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} de 10`)).toBeVisible()
    for (const name of ['Sol', 'Lá', 'Si']) {
      await page.locator('.names').getByRole('button', { name, exact: true }).click()
      if (await page.getByRole('status').getByText('Isso!').isVisible()) break
    }
  }
  await expect(page.getByRole('button', { name: 'Concluir' })).toBeVisible()
  await page.screenshot({ path: 'test-results/pauta-resultado.png' })
  const [a] = await saved(page, 'attempts')
  expect(a).toMatchObject({ kind: 'read', lesson: 'tf-pauta', instrument: 'flauta' })
})
