import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { micFrom, saved, skipWelcome } from './helpers.ts'
import { DIR } from './make-audio.ts'

test.use({ launchOptions: micFrom('subida.wav') })

const past = (marks: (number | null)[], from = 0) => ({ id: `m${from}`, at: Date.now() - 1000, day: '2026-01-01', kind: 'song', ref: 'mary', mode: 'slow', instrument: 'gaita', score: 78, bars: { from, marks } })
const MARKS = [100, 90, 95, 40, 55, 90, 100, 100]
const bar = (page: Page, n: number) => page.getByRole('option', { name: new RegExp(`^Compasso ${n},`) })

test.describe('mapa da música', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('mostra o mais difícil, escolhe por toque, arrasto e teclado, e leva ao treino do trecho', async ({ page }) => {
    await skipWelcome(page, {}, [past(MARKS)])
    await page.goto('/#/musica/mary')
    await expect(page.getByRole('heading', { name: 'O mais difícil está nos compassos 4 e 5' })).toBeVisible()
    await expect(bar(page, 4)).toHaveAccessibleName('Compasso 4, precisão 40')

    await bar(page, 2).click()
    await expect(page.getByRole('heading', { name: 'Compasso 2', exact: true })).toBeVisible()
    await bar(page, 2).click()
    await expect(bar(page, 2)).toHaveAttribute('aria-selected', 'false')

    // A página desliza até os botões depois de uma escolha: espera parar e volta ao topo.
    await page.waitForTimeout(900)
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    // O mapa não pode andar na página durante o arrasto.
    const [from, to] = [await bar(page, 2).boundingBox(), await bar(page, 6).boundingBox()]
    await page.mouse.move(from!.x + 9, from!.y + 60)
    await page.mouse.down()
    await page.mouse.move(to!.x + 9, to!.y + 60, { steps: 12 })
    // Quem para no meio do gesto para olhar não pode ver a página fugir do dedo.
    await page.waitForTimeout(700)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await page.mouse.up()
    await expect(page.getByRole('heading', { name: 'Compassos 2 a 6' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)

    await page.getByRole('listbox', { name: 'Compassos da música' }).focus()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(page.getByRole('heading', { name: 'Compassos 1 e 2' })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Treinar o mais difícil' }).click()
    await expect(page).toHaveURL(/musica\/mary\/slow\/de=3&ate=5/)
  })

  test('ouve só o trecho, com o ponteiro no mapa', async ({ page }) => {
    await skipWelcome(page, {}, [past(MARKS)])
    await page.goto('/#/musica/mary')
    await bar(page, 3).click()
    await page.getByRole('button', { name: 'Ouvir', exact: true }).click()
    await expect(page.locator('.sounding')).toHaveAttribute('data-bar', '2')
    // Um compasso a 92 dura menos de três segundos: para sozinho.
    await expect(page.locator('.sounding')).toHaveCount(0, { timeout: 5000 })
    await expect(page.getByRole('button', { name: 'Ouvir', exact: true })).toBeVisible()
  })
})

test.describe('subida de andamento', () => {
  test('sobe sozinha até o andamento normal, sem tocar na tela', async ({ page }) => {
    test.setTimeout(90_000)
    await skipWelcome(page)
    await page.goto('/#/musica/mary')
    await bar(page, 1).click()
    await page.getByRole('button', { name: 'Subir o andamento' }).click()
    await expect(page.getByRole('img', { name: 'Degrau 2 de 6, 55 bpm' })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('img', { name: 'Degrau 3 de 6, 64 bpm' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Chegou ao andamento normal')).toBeVisible({ timeout: 60_000 })
    const passes = await saved(page, 'attempts')
    expect(passes.length).toBeGreaterThanOrEqual(5)
    for (const p of passes) expect(p).toMatchObject({ mode: 'slow', partial: true, bars: { from: 0 } })
  })
})

test.describe('antes e depois', () => {
  test('toca as duas juntas, troca sem parar, e apaga', async ({ page }) => {
    await skipWelcome(page)
    const audio = readFileSync(`${DIR}aprender.wav`).toString('base64')
    await page.evaluate(async (audio) => {
      const blob = new Blob([Uint8Array.from(atob(audio), (c) => c.charCodeAt(0))], { type: 'audio/wav' })
      const db = await new Promise<IDBDatabase>((ok) => {
        const q = indexedDB.open('folego')
        q.onsuccess = () => ok(q.result)
      })
      const t = db.transaction('recordings', 'readwrite')
      ;[62, 91].forEach((score, i) => t.objectStore('recordings').put({ id: `r${i}`, at: Date.now() - (30 - i * 29) * 864e5, song: 'mary', score, audio: blob, lead: 6 }))
      await new Promise((ok) => (t.oncomplete = ok))
      db.close()
    }, audio)
    await page.goto('/#/musica/mary')
    const box = page.locator('.takes')
    await expect(box.locator('.take-wave')).toHaveCount(4)
    await box.getByRole('button', { name: 'Ouvir' }).click()
    const at = () => box.getByRole('slider', { name: 'Posição na música' }).evaluate((e: HTMLInputElement) => Number(e.value))
    await expect.poll(at).toBeGreaterThan(0.5)
    const before = await at()
    await box.getByRole('button', { name: 'Antes', exact: true }).click()
    await expect(box.locator('.take-lane.heard')).toContainText('Antes')
    await expect(box.getByRole('button', { name: 'Pausar' })).toBeVisible()
    await expect.poll(at).toBeGreaterThan(before)
    await box.getByRole('button', { name: 'Pausar' }).click()
    page.on('dialog', (d) => void d.accept())
    await box.getByText('Todas as 2 gravações').click()
    await box.getByRole('button', { name: /^Apagar/ }).first().click()
    await expect(page.getByRole('heading', { name: 'Sua gravação' })).toBeVisible()
    expect(await saved(page, 'recordings')).toHaveLength(1)
  })
})
