import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { micFrom, skipWelcome } from './helpers.ts'

test.use({ launchOptions: micFrom('escala.wav'), viewport: { width: 390, height: 780 }, contextOptions: { reducedMotion: 'reduce' } })

const COMMON = ['', 'trilha', 'musicas', 'progresso', 'musica/saints', 'musica/saints/learn', 'musica/saints/slow', 'musica/saints/subir', 'musica/saints/recital', 'afinador', 'metronomo', 'improvisar', 'laboratorio', 'notas', 'leitura', 'coach', 'adicionar', 'adicionar/foto', 'adicionar/lote', 'conhecida/Asa%20Branca/Luiz%20Gonzaga/1947']
const SCREENS = {
  gaita: [...COMMON, 'ajustes', 'microfone', 'montar', 'privacidade', 'termos', 'creditos', 'licao/um-furo', 'tema/blues', 'treino'],
  flauta: [...COMMON, 'licao/f-si', 'licao/tf-pauta', 'tema/pauta'],
  escaleta: [...COMMON, 'licao/e-cinco-notas', 'licao/e-tres-notas', 'licao/te-pauta', 'tema/reggae'],
}

for (const [instrument, paths] of Object.entries(SCREENS)) {
  test(`acessibilidade: ${instrument}`, async ({ page }) => {
    // Vinte telas em sequência, cada uma lida inteira.
    test.setTimeout(110_000)
    const day = new Date().toLocaleDateString('en-CA')
    await skipWelcome(page, { instrument, staff: true }, [{ id: 'a', at: Date.now(), day, kind: 'drill', ref: 'limpa-sopro', skill: 'soprar', score: 90, misses: ['-2'] }])
    for (const path of paths) {
      await page.goto(`/#/${path}`)
      await page.waitForTimeout(300)
      const mic = page.getByRole('button', { name: 'Ligar o microfone' })
      if (await mic.isVisible()) await mic.click()
      // Ao tocar, a tela só aparece depois de medir o ruído da sala.
      if (path === 'afinador') await page.locator('.dial').waitFor()
      if (/learn|slow|subir/.test(path)) await page.locator('.strip').waitFor()
      if (path === 'adicionar/foto') await page.getByRole('heading', { name: 'Fotografar partitura' }).waitFor()
      if (path === 'treino') await page.locator('.play').waitFor()
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      const found = violations.flatMap((v) => v.nodes.slice(0, 4).map((n) => `${v.id}: ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`))
      expect.soft(found, path || 'hoje').toEqual([])
    }
  })
}
