import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('silencio.wav') })
const clean = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`)).toEqual([])

test('volume: guarda o ajuste e vale depois de recarregar', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/ajustes')
  const click = page.getByRole('slider', { name: 'Metrônomo' })
  await click.focus()
  await page.keyboard.press('Home')
  await expect(click).toHaveValue('0')
  await page.waitForTimeout(400)
  await page.reload()
  await expect(page.getByRole('slider', { name: 'Metrônomo' })).toHaveValue('0')
  await clean(page)
})

test('velocidade: escolhe, lembra e toca nela', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/musica/mary')
  await page.getByRole('radio', { name: '80%' }).check({ force: true })
  await expect(page.getByRole('button', { name: /^Ritmo lento/ })).toContainText('a 80%')
  await clean(page)
  await page.getByRole('button', { name: /^Ritmo lento/ }).click()
  await expect(page).toHaveURL(/vel=0\.8/)
  await page.goBack()
  await page.reload()
  await expect(page.getByRole('radio', { name: '80%' })).toBeChecked()
})

test('lição de ritmo: corre no metrônomo, mostra a contagem e a pausa traz o volume', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/licao/tg-r-colcheias-li')
  await expect(page.getByRole('heading', { name: 'A colcheia' })).toBeVisible()
  await clean(page)
  await page.getByRole('button', { name: 'Já sei isso' }).click()
  const mic = page.getByRole('button', { name: 'Ligar o microfone' })
  await expect(mic.or(page.getByRole('button', { name: 'Pausar' })).first()).toBeVisible()
  if (await mic.isVisible()) await mic.click()
  await expect(page.locator('.cell small').nth(3)).toHaveText('e')
  await expect(page.getByText('50 bpm')).toBeVisible()
  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByRole('slider', { name: 'Metrônomo' })).toBeVisible()
  await clean(page)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('slider', { name: 'Metrônomo' })).toBeHidden()
})

test('treino do dia: a música aprendida volta', async ({ page }) => {
  await skipWelcome(page)
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => { const q = indexedDB.open('folego'); q.onsuccess = () => ok(q.result) })
    const at = Date.now() - 5 * 864e5
    const t = db.transaction(['attempts'], 'readwrite')
    t.objectStore('attempts').put({ id: 'velha', at, day: new Date(at).toLocaleDateString('en-CA'), kind: 'song', mode: 'play', ref: 'mary', instrument: 'gaita', score: 90, misses: [] })
    await new Promise((ok) => { t.oncomplete = ok })
    db.close()
  })
  await page.reload()
  await expect(page.locator('main')).toContainText('Do seu repertório, 4 min')
  await expect(page.getByText(/volta Mary Had a Little Lamb/)).toBeVisible()
})

test('instalar: o convite do navegador vira um botão', async ({ page }) => {
  await skipWelcome(page)
  await page.goto('/#/ajustes')
  await page.getByRole('button', { name: 'Ver como instalar' }).click()
  await clean(page)
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt'), { prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: 'accepted' }) })
    dispatchEvent(e)
  })
  await page.getByRole('button', { name: 'Instalar o app' }).click()
  await expect(page.getByRole('heading', { name: 'Na tela inicial' })).toBeHidden()
})

test('próxima lição: leva para a seguinte sem passar pela trilha', async ({ page }) => {
  await page.clock.install()
  await skipWelcome(page)
  await page.goto('/#/licao/segurar')
  await page.getByRole('button', { name: 'Já sei isso' }).click()
  await expect(page.getByText(/Inspire|Solte/).first()).toBeVisible()
  // A respiração dura minutos: o relógio da página anda por ela.
  await page.clock.fastForward('10:00')
  await page.clock.runFor(1000)
  await page.getByRole('button', { name: /^Próxima lição/ }).click()
  await expect(page).not.toHaveURL(/licao\/segurar$/)
  await expect(page).toHaveURL(/licao\//)
  expect(await saved(page, 'attempts')).toHaveLength(1)
})
