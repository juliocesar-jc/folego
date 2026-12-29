import { expect, test, type Page } from '@playwright/test'
import { skipWelcome } from './helpers.ts'

/** Ganchos que forçam o que faz uma contagem parar. O microfone ouve silêncio. */
function faults() {
  const f = { freeze: null as number | true | null, latency: null as number | null, hidden: false }
  const time = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime')!.get!
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { const t = time.call(this) as number; if (f.freeze === true) f.freeze = t; return f.freeze ?? t } })
  const lat = Object.getOwnPropertyDescriptor(AudioContext.prototype, 'outputLatency')?.get
  Object.defineProperty(AudioContext.prototype, 'outputLatency', { configurable: true, get() { return f.latency ?? lat?.call(this) ?? 0 } })
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (f.hidden ? 'hidden' : 'visible') })
  navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream
  Object.assign(window, { faults: f })
}

type Faults = { faults: { freeze: number | true | null; latency: number | null; hidden: boolean } }
const force = (page: Page, change: Partial<Faults['faults']>) =>
  page.evaluate((c) => {
    Object.assign((window as unknown as Faults).faults, c)
    if ('hidden' in c) document.dispatchEvent(new Event('visibilitychange'))
  }, change)

async function open(page: Page, mode: 'eco' | 'livre') {
  await skipWelcome(page, { headphones: true })
  await page.addInitScript(faults)
  await page.evaluate((mode) => localStorage.setItem('folego:improvisar', JSON.stringify({ mode })), mode)
  await page.goto('/#/improvisar')
  await page.reload()
  await page.getByRole('button', { name: /^Tocar/ }).click()
}

/** A primeira vez mede o silêncio da sala antes da contagem. */
const counting = (page: Page) => page.locator('.echo[data-phase="conte"]').waitFor({ timeout: 20_000 })
const again = (page: Page) => page.getByRole('button', { name: 'Tentar de novo' })
const asked = (page: Page) => page.locator('.echo[data-phase="ouça"]').waitFor({ timeout: 15_000 })

test('relógio do som parado: recomeça uma vez, avisa, e o botão resolve', async ({ page }) => {
  await open(page, 'eco')
  await counting(page)
  await force(page, { freeze: true })
  await again(page).waitFor({ timeout: 15_000 })
  await expect(page.getByRole('alert')).toContainText('A contagem travou')
  await force(page, { freeze: null })
  await again(page).click()
  await asked(page)
  await expect(again(page)).toHaveCount(0)
})

test('atraso de saída absurdo não prende a contagem', async ({ page }) => {
  await open(page, 'eco')
  await counting(page)
  await force(page, { latency: 60 })
  await asked(page)
})

test('travamento no meio da contagem: conta de novo e só então pergunta', async ({ page }) => {
  await open(page, 'eco')
  await counting(page)
  await page.waitForTimeout(1500)
  await page.evaluate(() => { const end = performance.now() + 4000; while (performance.now() < end); })
  await expect(page.locator('.echo')).toHaveAttribute('data-phase', 'conte')
  await asked(page)
})

test('tela escondida na contagem: na volta, a contagem recomeça', async ({ page }) => {
  await open(page, 'eco')
  await counting(page)
  await force(page, { hidden: true })
  await page.waitForTimeout(8000)
  await force(page, { hidden: false })
  await expect(page.locator('.drum-word strong')).toHaveText(/^[1-4]$/)
  await expect(page.locator('.echo')).toHaveAttribute('data-phase', 'conte')
  await asked(page)
})

test('com a banda, a contagem parada também avisa', async ({ page }) => {
  await open(page, 'livre')
  await page.getByText('prepare-se').waitFor({ timeout: 20_000 })
  await force(page, { freeze: true })
  await again(page).waitFor({ timeout: 15_000 })
  await force(page, { freeze: null })
  await again(page).click()
  await page.locator('.drum li.now').waitFor({ timeout: 15_000 })
})

test('música no ritmo: a contagem parada avisa, e tentar de novo toca', async ({ page }) => {
  await skipWelcome(page)
  await page.addInitScript(faults)
  await page.goto('/#/musica/mary')
  await page.reload()
  await page.getByRole('button', { name: /^Ritmo lento/ }).click()
  await page.locator('.countin').waitFor({ timeout: 20_000 })
  await force(page, { freeze: true })
  await again(page).waitFor({ timeout: 15_000 })
  await force(page, { freeze: null })
  await again(page).click()
  await expect(page.locator('.countin')).toHaveCount(0, { timeout: 15_000 })
  await expect(page.locator('.legend-line')).toBeVisible()
})

test('música no ritmo: pausar ou esconder a tela na contagem não é contagem travada', async ({ page }) => {
  await skipWelcome(page)
  await page.addInitScript(faults)
  await page.goto('/#/musica/mary')
  await page.reload()
  await page.getByRole('button', { name: /^Ritmo lento/ }).click()
  await page.locator('.countin').waitFor({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Pausar' }).click()
  await page.waitForTimeout(10_000)
  await expect(again(page)).toHaveCount(0)
  await expect(page.getByText('Pausado.')).toBeVisible()
  await page.getByRole('button', { name: 'Recomeçar' }).click()
  await page.locator('.countin').waitFor()
  // Duas idas e voltas seguidas: esconder a tela não gasta as tentativas.
  for (let i = 0; i < 2; i++) {
    await force(page, { hidden: true })
    await page.waitForTimeout(4000)
    await force(page, { hidden: false })
    await page.locator('.countin').waitFor()
  }
  await expect(again(page)).toHaveCount(0)
  await expect(page.locator('.legend-line')).toBeVisible({ timeout: 15_000 })
})
