import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('silencio.wav'), viewport: { width: 390, height: 844 } })

const MARKS = [100, 90, 95, 40, 55, 90, 100, 100]
const PLAYED = { id: 'm0', at: Date.now() - 1000, day: '2026-01-01', kind: 'song', ref: 'mary', mode: 'slow', instrument: 'gaita', score: 78, misses: [], bars: { from: 0, marks: MARKS } }

/** Uma peça do navegador que várias telas usam passa a falhar quando o teste pede. */
const breakable = (page: Page) => page.addInitScript(() => {
  const Real = window.ResizeObserver
  window.ResizeObserver = class extends Real {
    constructor(f: ResizeObserverCallback) {
      if (sessionStorage.getItem('quebra')) throw new TypeError('defeito "do diário da Ana"')
      super(f)
    }
  }
})

test('uma tela que quebra avisa, salva os dados e deixa sair; o resto do app continua', async ({ page }) => {
  const told: Record<string, string>[] = []
  await page.route('**/api/errors', async (r) => {
    told.push(r.request().postDataJSON())
    await r.fulfill({ json: { ok: true } })
  })
  await breakable(page)
  await skipWelcome(page, {}, [PLAYED])
  await page.evaluate(() => sessionStorage.setItem('quebra', '1'))
  await page.goto('/#/musica/mary')
  await expect(page.getByRole('heading', { name: 'Esta tela parou' })).toBeVisible()
  await page.screenshot({ path: 'test-results/quebrou.png' })

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar cópia dos dados' }).click()])
  const copy = JSON.parse(await (await import('node:fs/promises')).readFile(await file.path(), 'utf8'))
  expect(copy).toMatchObject({ app: 'folego', attempts: [{ id: 'm0' }] })

  await expect.poll(() => told.length).toBeGreaterThan(0)
  expect(told[0]!.screen).toBe('musica')
  expect(told[0]!.message).toBe('TypeError: defeito "…"')
  expect(told[0]!.stack).toMatch(/\.js:\d+:\d+/)
  expect(JSON.stringify(told)).not.toMatch(/Ana|mary|localhost/)

  await page.evaluate(() => sessionStorage.removeItem('quebra'))
  await page.getByRole('button', { name: 'Voltar ao início' }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
  await expect(page.getByText('Esta tela parou')).toBeHidden()
})

test('quando nem o app abre, ainda dá para levar os dados', async ({ page }) => {
  await skipWelcome(page, {}, [PLAYED])
  // Quebra fora de qualquer tela, no esqueleto do app.
  await page.addInitScript(() => { window.requestIdleCallback = () => { throw new Error('sem isto nada abre') } })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Esta tela parou' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Recarregar' })).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar cópia dos dados' }).click()])
  expect(file.suggestedFilename()).toMatch(/^folego-.*\.json$/)
})

test('vídeo, trecho e música tocam um de cada vez', async ({ page }) => {
  await page.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({
    contentType: 'text/html',
    body: `<script>
      const say = (o) => parent.postMessage(JSON.stringify(o), '*')
      window.said = []
      addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.event === 'listening') say({ event: 'onReady' }); if (m.func === 'pauseVideo') said.push(m.func) })
      window.start = () => say({ event: 'onStateChange', info: 1 })
    </script>`,
  }))
  await skipWelcome(page, {}, [PLAYED])
  await page.goto('/#/musica/mary')
  await page.getByRole('option', { name: /^Compasso 1,/ }).click()
  const excerpt = page.getByRole('button', { name: 'Ouvir', exact: true })
  await excerpt.click()
  const pause = page.getByRole('button', { name: 'Parar', exact: true })
  await expect(pause).toBeVisible()
  await page.getByRole('button', { name: /^Tocar no YouTube/ }).click()
  await expect(pause).toBeHidden()

  const video = () => page.frames().find((f) => f.url().includes('youtube-nocookie'))!
  const paused = () => video().evaluate(() => (window as unknown as { said: string[] }).said.length)
  await expect.poll(paused).toBe(0)
  await excerpt.click()
  await expect.poll(paused).toBe(1)
  await expect(pause).toBeVisible()
  // O vídeo recomeçou por conta própria: a vez volta a ser dele.
  await video().evaluate(() => (window as unknown as { start: () => void }).start())
  await expect(pause).toBeHidden()
})

test('improvisar sem tocar não conclui a lição', async ({ page }) => {
  await skipWelcome(page, { headphones: true })
  await page.goto('/#/licao/doze-compassos')
  await page.getByRole('button', { name: 'Já sei isso' }).click()
  await page.getByRole('button', { name: 'Terminar' }).click()
  await expect(page.getByText('Ainda foi pouco')).toBeVisible()
  await page.screenshot({ path: 'test-results/pouco.png' })
  await page.getByRole('button', { name: 'Tocar de novo' }).click()
  await expect(page.getByText('de 12 notas')).toBeVisible()
  await page.screenshot({ path: 'test-results/base.png' })
  await page.getByRole('button', { name: 'Terminar' }).click()
  await page.getByRole('button', { name: 'Sair sem concluir' }).click()
  expect(await saved(page, 'attempts')).toEqual([])
})

test('sem microfone, a base toca do mesmo jeito e vale o tempo', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('não', 'NotAllowedError')) })
  await skipWelcome(page)
  await page.goto('/#/licao/doze-compassos')
  await page.getByRole('button', { name: 'Já sei isso' }).click()
  await page.getByRole('button', { name: 'Tocar sem microfone' }).click()
  await expect(page.getByText(/^Para valer: 0:0[1-9] de 1:00$/)).toBeVisible({ timeout: 15_000 })
})
