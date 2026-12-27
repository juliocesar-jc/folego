import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { micFrom, openPlay, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('escala.wav') })

test('reconhece as 8 notas do teste rápido, sem tocar na tela', async ({ page }) => {
  await openPlay(page)
  await page.getByRole('button', { name: 'Testar esta gaita' }).click()
  await page.getByRole('checkbox', { name: /Guardar os sons/ }).check()
  await page.getByRole('button', { name: /Rápido/ }).click()
  await expect(page.getByRole('heading', { name: 'Reconheci 8 de 8' })).toBeVisible({ timeout: 25_000 })
  await page.screenshot({ path: 'test-results/fim.png' })

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('folego:prova-microfone:2')!))
  expect(saved.C.items.flatMap((i: { others: string[] }) => i.others)).toEqual([])

  await page.getByRole('button', { name: /Ir para a gaita em Ré/ }).click()
  await expect(page.getByText('Gaita em Ré (D)')).toBeVisible()
  await page.goBack()
  await expect(page.getByText('1 de 7 gaitas testadas.')).toBeVisible()
  await page.getByRole('button', { name: 'Ver resultado para copiar' }).click()
  await expect(page.getByText('C: 8 de 8')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar 8 sons do teste' }).click()
  const sounds = JSON.parse(readFileSync(await (await download).path(), 'utf8')) as { asked: string; heard: string }[]
  expect(sounds.map((s) => s.asked)).toEqual(['4', '-4', '5', '-5', '6', '-6', '7', '-7'])
})

test('mostra a nota no modo livre', async ({ page }) => {
  await openPlay(page)
  await expect(page.getByText('−6')).toBeVisible({ timeout: 25_000 })
  await expect(page.locator('.badge-note')).toHaveText('Lá (A)')
  await page.screenshot({ path: 'test-results/livre.png' })
})

test('percebe que a gaita na mão é outra', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/microfone')
  await page.getByRole('radio', { name: /Mi/ }).check()
  await page.getByRole('button', { name: /Tocar com a gaita em Mi/ }).click()
  await expect(page.getByText('Isso soa como a gaita em Dó (C).')).toBeVisible({ timeout: 25_000 })
  await page.screenshot({ path: 'test-results/trocar.png' })
  await page.getByRole('button', { name: 'Trocar para ela' }).click()
  await expect(page.getByText('Gaita em Dó (C)')).toBeVisible()
})
