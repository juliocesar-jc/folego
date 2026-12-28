import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { chromium, expect, test as base, type Page } from '@playwright/test'
import { shaped, tongued, type Shape } from '../lab-synth.ts'
import { micFrom, saved, skipWelcome } from './helpers.ts'
import { DIR } from './make-audio.ts'

/** Cada medida ouve um som diferente, e o som é uma opção do navegador: por isso um navegador por teste. */
const test = base.extend<{ sound: string }>({
  sound: ['', { option: true }],
  page: async ({ sound, baseURL, viewport }, use) => {
    const browser = await chromium.launch(micFrom(sound))
    const context = await browser.newContext({ ...(baseURL ? { baseURL } : {}), viewport, permissions: ['microphone'] })
    await use(await context.newPage())
    await browser.close()
  },
})

const RATE = 48000
/** Tempo para calibrar e abrir a aba. */
const LEAD = 6

function wav(name: string, shape: Shape) {
  const s = shaped(RATE, shape)
  const out = Buffer.alloc(44 + s.length * 2)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + s.length * 2, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(RATE, 24)
  out.writeUInt32LE(RATE * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(s.length * 2, 40)
  s.forEach((v, i) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2))
  mkdirSync(DIR, { recursive: true })
  // Cada processo de teste passa por aqui: trocar o arquivo de uma vez evita que outro navegador o abra pela metade.
  const draft = `${DIR}${name}.${process.pid}`
  writeFileSync(draft, out)
  renameSync(draft, `${DIR}${name}`)
}

/** O 4 aspirado da gaita em Dó, Ré, que desce até `drop` semitons entre 0,8 e 1,2 s. */
const bend = (t: number, drop: number) => 74 - drop * Math.min(1, Math.max(0, (t - 0.8) / 0.4))
// Primeiro falta meio caminho, depois chega e segura.
wav('lab-bend.wav', {
  seconds: LEAD + 26, noise: 0.01,
  midi: (t) => (t < LEAD + 4 ? bend(t - LEAD, 0.45) : bend(t - LEAD - 5, 0.98)),
  gain: (t) => (t > LEAD && t < LEAD + 3 ? 1 : t > LEAD + 5 && t < LEAD + 9 ? 1 : 0),
})
wav('lab-mao.wav', {
  seconds: LEAD + 26, noise: 0.01, midi: () => 72,
  gain: (t) => (t > LEAD && t < LEAD + 9 ? 10 ** ((2.6 * Math.sin(2 * Math.PI * 5 * t)) / 20) : 0),
})
wav('lab-ar.wav', {
  seconds: LEAD + 26, noise: 0.01, midi: (t) => 81 + 0.22 * Math.sin(2 * Math.PI * 4.5 * t),
  gain: (t) => (t > LEAD && t < LEAD + 9 ? 1 : 0),
})
// Notas repetidas a 72 bpm, sem parar: a pessoa começa quando quiser.
wav('lab-tu.wav', { seconds: LEAD + 40, noise: 0.01, midi: () => 81, gain: tongued(Array.from({ length: 48 }, (_, i) => LEAD - 1 + i * (60 / 72)), 0.55) })

const marks = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('folego:laboratorio') ?? '{}'))
async function open(page: Page, instrument: string, tab: string) {
  await skipWelcome(page, { instrument })
  await page.goto(`/#/laboratorio/${tab}`)
  await page.reload()
  // O navegador de teste às vezes já conta um toque na página, e aí o microfone abre sozinho.
  await page.getByRole('button', { name: 'Ligar o microfone' }).click({ timeout: 3000 }).catch(() => undefined)
}

test.describe('bend', () => {
  test.use({ sound: 'lab-bend.wav' })
  test('diz quanto faltou, reconhece quando chega e guarda no mapa', async ({ page }) => {
    test.setTimeout(60_000)
    await open(page, 'gaita', 'bend')
    await expect(page.getByText('Aspire o 4 limpo e desça meio tom.')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText('Faltou um quarto de tom.')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Seu primeiro! Na nota, e firme.')).toBeVisible({ timeout: 20_000 })
    const { bends } = await marks(page)
    expect(bends["-4'"].held).toBeGreaterThan(2)
    expect(Math.abs(bends["-4'"].off)).toBeLessThanOrEqual(10)
    // Na tela baixa o mapa abre no lugar do papel.
    await page.getByRole('button', { name: 'Mapa' }).click()
    await expect(page.getByRole('button', { name: /^4 aspirado, meio tom abaixo, .*melhor/ })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /^3 aspirado, um tom abaixo/ }).click()
    await expect(page.getByText('Aspire o 3 limpo e desça um tom.')).toBeVisible()
    await page.getByRole('button', { name: 'Voltar' }).click()
    await expect.poll(async () => (await saved(page, 'practice')).length).toBe(1)
  })
})

test.describe('na lição', () => {
  test.use({ sound: 'lab-bend.wav' })
  for (const [name, width, height] of [['deitado', 800, 340], ['em-pe', 390, 844]] as const) {
    test(`o primeiro bend é medido antes do exercício: ${name}`, async ({ page }) => {
      test.setTimeout(60_000)
      await page.setViewportSize({ width, height })
      await skipWelcome(page, { instrument: 'gaita' })
      await page.goto('/#/licao/primeiro-bend')
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Próximo' }).click()
      await page.getByRole('button', { name: 'Praticar' }).click()
      await expect(page.getByText('Faltou um quarto de tom.')).toBeVisible({ timeout: 30_000 })
      await page.screenshot({ path: `test-results/lab-licao-${name}.png` })
      expect(await page.evaluate(() => [...document.querySelectorAll('.play button')].every((b) => b.getBoundingClientRect().bottom <= innerHeight && b.getBoundingClientRect().right <= innerWidth))).toBe(true)
      await expect(page.getByText('Seu primeiro! Na nota, e firme.')).toBeVisible({ timeout: 20_000 })
      // Acertou: o exercício abre sozinho.
      await page.locator('.strip').waitFor({ timeout: 6000 })
    })
  }
  test('quem não quer medir segue direto', async ({ page }) => {
    await skipWelcome(page, { instrument: 'gaita' })
    await page.goto('/#/licao/primeiro-bend')
    await page.getByRole('button', { name: 'Já sei isso' }).click()
    await page.locator('.strip').waitFor({ timeout: 15_000 })
  })
})

test.describe('vibrato', () => {
  test.describe('de mão', () => {
    test.use({ sound: 'lab-mao.wav' })
    test('mede a velocidade e diz que é o volume', async ({ page }) => {
      test.setTimeout(60_000)
      await open(page, 'gaita', 'vibrato')
      await expect(page.getByText('Ondas iguais, no ponto.')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByText('O que muda é o volume: vem da mão.')).toBeVisible()
      await expect(page.locator('.lab-number strong')).toHaveText(/^(4,9|5,0|5,1)$/)
    })
  })
  test.describe('de ar', () => {
    test.use({ sound: 'lab-ar.wav' })
    test('na flauta, mede a altura; e o bend não aparece', async ({ page }) => {
      test.setTimeout(60_000)
      await open(page, 'flauta', 'bend')
      await expect(page.getByRole('button', { name: 'Bend' })).toHaveCount(0)
      await expect(page.getByText('O que muda é a altura, pelo sopro.')).toBeVisible({ timeout: 30_000 })
      await expect(page.locator('.lab-number strong')).toHaveText(/^4,[456]$/)
      await page.getByRole('button', { name: 'Guia mais rápida' }).click()
      await expect(page.locator('.lab-step strong').getByText('4,5')).toBeVisible()
    })
  })
})

test.describe('articulação', () => {
  test.use({ sound: 'lab-tu.wav' })
  test('conta as notas sobre o clique, sem contar o clique', async ({ page }) => {
    test.setTimeout(60_000)
    await open(page, 'flauta', 'articulacao')
    await page.getByRole('button', { name: 'Começar' }).click({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'De novo' })).toBeVisible({ timeout: 25_000 })
    await expect(page.locator('.lab-number strong')).toHaveText('8')
    await expect(page.locator('.lab')).toHaveAttribute('data-good', 'true')
    expect((await marks(page)).attacks.flauta).toBe(72)
  })
})
