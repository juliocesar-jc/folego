import { expect, test, type Page } from '@playwright/test'
import { micFrom, openPlay, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('escala.wav') })

const SIZES = { deitado: [800, 340], pequeno: [640, 300], 'em-pe': [390, 780], computador: [1366, 768] } as const

for (const [name, [width, height]] of Object.entries(SIZES)) {
  test(`nada sai da tela: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const fits = async (screen: string) => {
      await page.screenshot({ path: `test-results/${name}-${screen}.png`, fullPage: true })
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll('button, h1, p, .badge, .harmonica')]
          .filter((e) => {
            const b = e.getBoundingClientRect()
            return b.width > 0 && (b.left < -1 || b.right > innerWidth + 1)
          })
          .map((e) => e.textContent),
      )
      expect(cut, screen).toEqual([])
    }
    /** Ao tocar, tudo precisa caber sem rolar: as mãos estão ocupadas. */
    const fitsHeight = async () => {
      const over = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)?.getBoundingClientRect()
        const [bar, harp] = [box('.dots') ?? box('.bar'), box('.harp-holder')]
        const parts = [...document.querySelectorAll('.stage > *')].map((e) => e.getBoundingClientRect())
        return [
          ...parts.flatMap((p) => [p.top - bar!.bottom, harp!.top - p.bottom]),
          innerHeight - harp!.bottom,
        ]
      })
      for (const gap of over) expect(gap).toBeGreaterThanOrEqual(-1)
    }
    await page.goto('/')
    await page.getByRole('heading', { name: 'Toque, que eu escuto.' }).waitFor()
    await fits('inicio')
    await openPlay(page)
    await fits('livre')
    await fitsHeight()
    await page.getByRole('button', { name: 'Testar esta gaita' }).click()
    await fits('escolha')
    await expect(page.getByRole('checkbox')).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: /Completo/ }).click()
    await page.waitForTimeout(300)
    await fits('teste')
    await fitsHeight()
    for (let i = 0; i < 20; i++) await page.getByRole('button', { name: i % 5 ? 'Pular' : 'O app errou' }).click()
    await fits('resultado')
  })
}

const TABS = ['', 'coach', 'trilha', 'musicas', 'progresso', 'ajustes', 'musica/saints', 'microfone', 'adicionar', 'adicionar/foto', 'adicionar/lote', 'conhecida/Asa%20Branca/Luiz%20Gonzaga/1947', 'montar', 'tema/blues']
/** Telas de treino: cabem sem rolar, porque as mãos estão na gaita. */
const STAGES = ['afinador', 'metronomo', 'improvisar', 'laboratorio', 'musica/saints/subir', 'licao/um-furo', 'licao/dois-aspirado', 'licao/acordes-trem', 'musica/saints/learn', 'musica/susanna/slow', 'treino']

async function check(page: Page, name: string, path: string, stage: boolean, prefix = 'gaita') {
  await page.goto(`/#/${path}`)
  await page.waitForTimeout(stage ? 600 : 250)
  if (await page.getByRole('button', { name: 'Ligar o microfone' }).isVisible()) await page.getByRole('button', { name: 'Ligar o microfone' }).click()
  if (path === 'adicionar/foto') await page.getByRole('heading', { name: 'Fotografar partitura' }).waitFor()
  if (path.startsWith('musica/') && stage) await page.locator('.strip').waitFor()
  await page.screenshot({ path: `test-results/${name}-${prefix}-${path.replaceAll(/[/%]/g, '-') || 'hoje'}.png` })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide, path).toBeLessThanOrEqual(0)
  // Em pé, a escolha do clima rola como página, com o botão de tocar em cima.
  if (!stage || (path === 'improvisar' && await page.evaluate(() => innerHeight > innerWidth))) return
  // Os climas de Improvisar correm de lado na tela baixa: deles, só a altura importa.
  const hidden = await page.evaluate(() => [...document.querySelectorAll('.play > *, .play button, .play h1')].filter((e) => {
    const b = e.getBoundingClientRect()
    return b.width > 0 && !e.classList.contains('strip') && (b.top < -1 || b.bottom > innerHeight + 1 || (!e.closest('.words') && (b.left < -1 || b.right > innerWidth + 1)))
  }).map((e) => `${e.className} ${e.textContent?.slice(0, 30)}`))
  expect(hidden, path).toEqual([])
}

/** Uma tela de cada tipo nos outros dois instrumentos. */
const OTHERS = {
  flauta: ['trilha', 'tema/pauta', 'musicas', 'progresso', 'licao/f-si', 'licao/tf-pauta', 'musica/ode/learn', 'musica/ode/slow'],
  escaleta: ['trilha', 'tema/reggae', 'licao/e-cinco-notas', 'licao/te-pauta', 'licao/e-criar', 'licao/e-tres-notas', 'musica/saints/learn', 'musica/saints/slow'],
}
for (const [name, [width, height]] of Object.entries(SIZES)) {
  for (const [instrument, paths] of Object.entries(OTHERS)) {
    test(`telas de ${instrument}: ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await skipWelcome(page, { instrument })
      for (const path of paths) await check(page, name, path, path.startsWith('licao') || path.split('/').length > 2, instrument)
    })
  }
}

for (const [name, [width, height]] of Object.entries(SIZES)) {
  test(`telas do coach: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const day = new Date().toLocaleDateString('en-CA')
    const old = new Date(Date.now() - 864e5).toLocaleDateString('en-CA')
    await skipWelcome(page, {}, [old, day].flatMap((d, i) => ['soprar', 'aspirar'].map((skill, j) => ({
      id: `${i}${j}`, at: Date.now() - 1e6, day: d, kind: 'drill', ref: 'limpa-sopro', skill, score: 70 + i * 20, misses: ['-2'],
    }))))
    for (const path of [...TABS, ...STAGES]) await check(page, name, path, STAGES.includes(path))
  })
}

for (const [instrument, lesson, cards] of [['gaita', 'acordes-trem', 3], ['escaleta', 'e-tres-notas', 3], ['escaleta', 'e-duas-vozes', 1]] as const) {
  test(`acordes na fita e no instrumento: ${lesson}`, async ({ page }) => {
    await skipWelcome(page, { instrument })
    for (const [width, height] of [SIZES.deitado, SIZES['em-pe']]) {
      await page.setViewportSize({ width, height })
      await page.goto(`/#/licao/${lesson}`)
      await page.reload()
      for (let i = 0; i < cards; i++) await page.getByRole('button', { name: 'Próximo' }).click()
      await page.getByRole('button', { name: 'Praticar' }).click()
      await page.locator('.strip').waitFor()
      await page.screenshot({ path: `test-results/acorde-${lesson}-${width}.png` })
      const cut = await page.evaluate(() => [...document.querySelectorAll('.strip .cell')].filter((c) => {
        const box = c.getBoundingClientRect()
        return [...c.children].filter((e) => e.textContent).some((e) => {
          const r = document.createRange()
          r.selectNodeContents(e)
          const t = r.getBoundingClientRect()
          return t.right > box.right || t.bottom > box.bottom + 1 || t.top < box.top - 1
        })
      }).map((c) => c.textContent))
      expect(cut, `texto cortado em ${width}`).toEqual([])
      if (instrument !== 'gaita') continue
      // Os três furos pedidos precisam aparecer: contorno e seta inteiros na tela.
      const seen = await page.evaluate(() => [...document.querySelectorAll('.halo, .harmonica .air')].filter((e) => {
        const b = e.getBoundingClientRect()
        return b.width > 5 && b.height > 5 && b.bottom <= innerHeight && b.right <= innerWidth
      }).length)
      expect(seen, `furos visíveis em ${width}`).toBe(6)
    }
  })
}
