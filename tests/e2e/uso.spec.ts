import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('silencio.wav') })

const position = (page: Page) => page.locator('.strip ol').evaluate((ol) => (ol as HTMLElement).style.getPropertyValue('--at'))
/** O microfone de mentira pode demorar a calibrar; barulho na sala pede uma confirmação. */
async function open(page: Page, stage: string) {
  const go = page.getByRole('button', { name: /^(Ligar o microfone|Continuar assim)$/ })
  await expect(async () => {
    if (await go.count()) await go.first().click({ timeout: 1000 }).catch(() => undefined)
    await expect(page.locator(stage)).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 25_000 })
}

test('escolher o instrumento toca a gravação dele, e nunca um som sintético', async ({ page }) => {
  await page.addInitScript(() => {
    const log = { waves: 0, tones: 0 }
    Object.assign(window, { heardSounds: log })
    const buffer = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...a: []) { log.waves++; return buffer.apply(this, a) }
    const tone = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...a: []) { log.tones++; return tone.apply(this, a) }
  })
  await page.goto('/')
  await page.getByRole('button', { name: /^Flauta/ }).click()
  await expect.poll(() => page.evaluate(() => (window as any).heardSounds.waves), { timeout: 12_000 }).toBeGreaterThan(0)
  expect(await page.evaluate(() => (window as any).heardSounds.tones)).toBe(0)
})

test('voltar é sempre um alvo grande, à vista, e a tecla Esc faz o mesmo', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/musica/saints')
  const back = page.getByRole('button', { name: 'Voltar', exact: true }).first()
  const box = (await back.boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  await page.goto('/#/musicas')
  await page.goto('/#/notas')
  await expect(page.getByRole('heading', { name: 'Notas e escalas' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/notas/)
})

test('pausar congela a música, continuar segue e recomeçar volta ao início', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/musica/saints/slow')
  await open(page, '.rhythm')
  await expect.poll(async () => Number(await position(page)), { timeout: 15_000 }).toBeGreaterThan(-2)
  await page.getByRole('button', { name: 'Pausar' }).click()
  const still = await position(page)
  await page.waitForTimeout(1500)
  expect(await position(page)).toBe(still)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect.poll(async () => Number(await position(page)), { timeout: 12_000 }).toBeGreaterThan(Number(still) + 0.3)
  await page.getByRole('button', { name: 'Recomeçar' }).click()
  await expect.poll(async () => Number(await position(page))).toBeLessThan(-2)
})

test('sair no meio do Aprender guarda o lugar', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/musica/saints/learn')
  await open(page, '.follow')
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Pular nota' }).click()
  await expect(page.getByText('7 de 33')).toBeVisible()
  await page.reload()
  await open(page, '.follow')
  await expect(page.getByText('7 de 33')).toBeVisible()
  await page.getByRole('button', { name: 'Voltar ao começo' }).click()
  await expect(page.getByText('1 de 33')).toBeVisible()
})

test('a montagem de um treino sobrevive a recarregar, desfaz e não reabre depois de salva', async ({ page }) => {
  await skipWelcome(page)
  await page.getByRole('button', { name: /Montar do zero/ }).click()
  const add = (name: string) => page.locator('.tray').getByRole('button', { name }).click()
  await add('Respiração')
  await add('Tocar livre')
  await expect(page.locator('.blocks > li')).toHaveCount(2)
  await page.getByRole('button', { name: /^Tirar/ }).first().click()
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await page.reload()
  await expect(page.locator('.blocks > li')).toHaveCount(2)
  // Abrir outro treino só para olhar não apaga esta montagem.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Personalizar' }).first().click()
  await expect(page.locator('.blocks > li').filter({ hasText: 'When the Saints Go Marching In' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Montar do zero/ }).click()
  await expect(page.locator('.blocks > li').filter({ hasText: 'Tocar livre' })).toBeVisible()
  await page.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Meus treinos' })).toBeVisible()
  expect(await saved(page, 'workouts')).toHaveLength(1)
  await page.getByRole('button', { name: /Montar do zero/ }).click()
  await expect(page.locator('.blocks > li')).toHaveCount(0)
})

test('o voltar do aparelho fecha a janela aberta, e não a tela', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/trilha')
  await page.getByRole('button', { name: /Ler a tablatura/ }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page).toHaveURL(/trilha/)
})

test('o treino montado continua montado para quem abre e desiste', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/')
  await page.getByRole('button', { name: '30 min', exact: true }).click()
  await page.getByRole('button', { name: /^Começar, 30 min/ }).click()
  await expect(page).toHaveURL(/treino/)
  // O Esc abre a confirmação de saída, e não a fecha no mesmo toque.
  await page.keyboard.press('Escape')
  const leave = page.getByRole('dialog').getByRole('button', { name: /^Sair/ })
  await expect(leave).toBeVisible()
  await leave.click()
  await expect(page.getByRole('button', { name: /^Começar, 30 min/ })).toBeVisible()
})

test('no guia, o teclado funciona com a posição em foco e avançar no fim termina a música', async ({ page }) => {
  await skipWelcome(page, { flatHarp: true })
  await page.goto('/#/musica/saints/ver')
  const slider = page.getByRole('slider', { name: 'Posição na música' })
  await expect(slider).toBeVisible({ timeout: 15_000 })
  await slider.focus()
  await page.keyboard.press(' ')
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible()
  const forward = page.getByRole('button', { name: 'Um compasso para a frente' })
  for (let i = 0; i < 24 && (await page.getByRole('button', { name: 'Pausar' }).count()); i++) await forward.click()
  await expect(page.getByRole('button', { name: 'Tocar', exact: true })).toBeVisible()
  expect(Number(await slider.inputValue())).toBeGreaterThan(Number(await slider.getAttribute('max')) - 1)
})

test('perguntar ao coach não alarga a página', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await skipWelcome(page)
  await page.goto('/#/coach')
  const box = page.locator('.ask-page textarea')
  await box.fill('como faz bend')
  await box.press('Enter')
  await expect(page.getByRole('heading', { name: 'como faz bend' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('marcar uma pausa confirma, e um link de amigo cortado avisa', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/ajustes')
  await page.getByRole('button', { name: 'Marcar pausa' }).click()
  await expect(page.getByText('Pausa marcada. Os lembretes voltam')).toBeVisible()
  await page.goto('/#/amigos/abc')
  await expect(page.getByText('Este link não vale mais')).toBeVisible()
  // Uma música apagada explica o que houve, em vez de abrir outra tela.
  await page.goto('/#/musica/minha-que-sumiu')
  await expect(page.getByRole('heading', { name: 'Esta música não está aqui' })).toBeVisible()
})
