import { expect, test } from '@playwright/test'
import { saved, skipWelcome } from './helpers.ts'

/** Um navegador em que o microfone nunca abre, como quando outro app está usando. */
const noMic = () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('', 'NotReadableError')) }

test('treino sem microfone pula o bloco, e a anotação do fim volta no treino seguinte', async ({ page }) => {
  await page.addInitScript(noMic)
  await skipWelcome(page, { minutes: 5 })
  await page.getByRole('button', { name: /^Começar/ }).click()
  const skip = page.getByRole('button', { name: 'Pular este bloco' })
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Sair do treino' }).click()
    await skip.click()
  }
  await expect(page.getByRole('heading', { name: 'Preciso do microfone' })).toBeVisible()
  await skip.click()

  await expect(page.getByRole('heading', { name: 'Treino feito' })).toBeVisible()
  await page.getByRole('button', { name: 'No ponto' }).click()
  await page.getByLabel('O que vale lembrar no próximo treino?').fill('Boca mais solta')
  // Sem botão de salvar: sair da tela guarda.
  await page.getByRole('button', { name: 'Concluir' }).click()
  await expect.poll(() => saved(page, 'notes')).toMatchObject([{ feel: 'no-ponto', text: 'Boca mais solta' }])
  await expect(page.locator('.last-note')).toHaveCount(0)

  await page.clock.setFixedTime(new Date(Date.now() + 864e5))
  await page.reload()
  await expect(page.locator('.last-note')).toHaveText('Ontem, você anotou: Boca mais solta')
})

test('a música vai para uma folha de papel, e a página volta ao normal depois', async ({ page }) => {
  await page.addInitScript(() => { window.print = () => { document.documentElement.dataset.printed = '1' } })
  await skipWelcome(page)
  await page.goto('/#/musica/saints')
  await page.getByRole('button', { name: 'Imprimir com tablatura' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-printed', '1')
  await page.emulateMedia({ media: 'print' })
  const paper = page.locator('.print-song')
  await expect(paper).toBeVisible()
  await expect(paper.locator('.abcjs-lyric').first()).toHaveText('4')
  await expect(page.locator('#root')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))
  await expect(paper).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: /Saints/ })).toBeVisible()
})
