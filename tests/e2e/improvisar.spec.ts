import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { playable } from '../../src/jam/field.ts'
import { buildInstrument, type InstrumentId } from '../../src/music/instrument.ts'
import { saved, skipWelcome } from './helpers.ts'

/** O microfone recebe o que o músico de mentira toca, na hora em que a tela pede. */
function musician(shift: number) {
  let context: AudioContext
  let out: AudioNode
  const note = (midi: number, at: number, long: number) => {
    const o = context.createOscillator()
    const g = context.createGain()
    o.type = 'sawtooth'
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(0.16, at + 0.015)
    g.gain.setValueAtTime(0.16, at + long - 0.03)
    g.gain.linearRampToValueAtTime(0, at + long)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + long)
  }
  navigator.mediaDevices.getUserMedia = async () => {
    context = new AudioContext()
    await context.resume()
    const room = context.createMediaStreamDestination()
    out = room
    return room.stream
  }
  Object.assign(window, {
    musician: {
      loop(midis: number[]) {
        midis.concat(midis, midis, midis).forEach((m, i) => note(m, context.currentTime + 0.05 + i * 0.4, 0.34))
      },
      /** Lê a pergunta mostrada na tela e devolve atrasado, como quem tem um aparelho lento. */
      answer(midi: Record<string, number>, spb: number) {
        let last: string | null = ''
        setInterval(() => {
          const phase = document.querySelector('.echo')?.getAttribute('data-phase') ?? ''
          if (phase === last) return
          last = phase
          if (phase !== 'toque') return
          const beats = document.querySelectorAll('.drum li').length
          document.querySelectorAll<HTMLElement>('.talk section:first-child li.say-note').forEach((li, i) => {
            const [at, long] = [li.style.left, li.style.width].map((v) => (parseFloat(v) / 100) * beats * spb)
            note(midi[li.textContent!]! + (i ? shift : 0), context.currentTime + 0.12 + at!, long! * 0.85)
          })
        }, 8)
      },
    },
  })
}

type Musician = { musician: { loop: (m: number[]) => void; answer: (m: Record<string, number>, spb: number) => void } }

async function open(page: Page, settings: Record<string, unknown> = {}, choice: object = {}, shift = 0) {
  await skipWelcome(page, settings)
  await page.addInitScript(musician, shift)
  await page.evaluate((c) => localStorage.setItem('folego:improvisar', JSON.stringify(c)), choice)
  await page.goto('/#/improvisar')
  await page.reload()
  await page.getByRole('heading', { name: 'Improvisar' }).waitFor()
}

const loop = (page: Page, midis: number[]) => page.evaluate((m) => (window as unknown as Musician).musician.loop(m), midis)

async function answers(page: Page, id: InstrumentId, bpm: number) {
  const names = Object.fromEntries(playable(buildInstrument(id, { harp: 'C', flute: 'german', keys: 32 }), true).map((p) => [p.label, p.midi]))
  await page.evaluate(([names, spb]) => (window as unknown as Musician).musician.answer(names, spb), [names, 60 / bpm] as const)
}

const phase = (page: Page, name: string) => page.locator(`.echo[data-phase="${name}"]`).waitFor({ timeout: 20_000 })

test('livre: a banda dá a volta, as notas do acorde mudam e o resumo conta o que foi tocado', async ({ page }) => {
  test.setTimeout(70_000)
  await open(page, { headphones: true })
  await expect(page.getByText('Sua gaita é em Dó, e a banda toca em Sol.')).toBeVisible()
  await page.getByRole('button', { name: 'Baião' }).click()
  await page.getByRole('button', { name: 'Mais rápido' }).click()
  await page.getByRole('button', { name: /^Tocar/ }).click()
  await page.locator('.drum li.now').waitFor()
  await loop(page, [67, 69, 71, 74])
  const word = page.locator('.drum-word strong')
  const first = await word.textContent()
  const before = await page.locator('.tile.chord text').allTextContents()
  await expect(word).not.toHaveText(first!, { timeout: 15_000 })
  expect(await page.locator('.tile.chord text').allTextContents()).not.toEqual(before)
  await expect(page.locator('.tile.on')).not.toHaveCount(0)
  await page.getByRole('button', { name: 'Gravar' }).click()
  await page.getByRole('button', { name: 'Banda' }).click()
  await page.getByRole('button', { name: 'Violão' }).click()
  await expect(page.getByRole('button', { name: 'Violão' })).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  // O resumo só fala do tempo forte depois de quatro deles: em cinco segundos de baião ainda podem faltar.
  await page.waitForTimeout(5000)
  await page.getByRole('button', { name: 'Terminar' }).click()
  await expect(page.getByRole('heading', { name: /Você tocou \d+ notas/ })).toBeVisible()
  await expect(page.getByText(/vezes a nota do tempo forte era do acorde/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ouvir a gravação' })).toBeVisible()
  await page.getByRole('button', { name: 'Mudar o clima' }).click()
  // A escolha fica para a próxima vez.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Baião' })).toHaveAttribute('aria-pressed', 'true')
})

test('livre sem fone: toca baixinho e não faz conta nenhuma', async ({ page }) => {
  await open(page, { headphones: false })
  await page.getByRole('button', { name: /^Tocar/ }).click()
  await expect(page.getByText('Sem fone, a banda toca baixinho')).toBeVisible()
  await page.locator('.drum li.now').waitFor()
  await loop(page, [67, 70, 72, 74])
  await page.waitForTimeout(3000)
  await page.getByRole('button', { name: 'Terminar' }).click()
  await expect(page.getByText('Sem fone, a banda pode se misturar')).toBeVisible()
  await expect(page.getByText(/tempo forte/)).toHaveCount(0)
})

test('pergunta e resposta: devolver certo sobe de nível, mesmo com aparelho atrasado', async ({ page }) => {
  test.setTimeout(100_000)
  await open(page, { headphones: true }, { mode: 'eco' })
  await page.getByRole('button', { name: /^Tocar/ }).click()
  await page.getByRole('button', { name: 'Mostrar notas' }).click()
  await answers(page, 'gaita', 84)
  await phase(page, 'veja')
  await expect(page.locator('.drum-word strong')).toHaveText('Isso!')
  await expect(page.locator('.say-note.yours.ok').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: /Nível 2/ })).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('folego:improvisar')!) as { best: { gaita: number } }).best.gaita)).toBe(2)
})

test('pergunta e resposta sem fone: nota errada mostra o que mudar e a frase volta', async ({ page }) => {
  test.setTimeout(80_000)
  await open(page, { headphones: false, instrument: 'flauta' }, { mode: 'eco' }, 4)
  await page.getByRole('button', { name: /^Tocar/ }).click()
  // De ouvido: a altura não aparece antes da resposta.
  await phase(page, 'ouça')
  await expect(page.locator('.say-note.open')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar notas' }).click()
  await answers(page, 'flauta', 84)
  const asked = await page.locator('.talk section:first-child .say-note').allTextContents()
  await phase(page, 'veja')
  await expect(page.locator('.talk-say [role=status]')).toContainText(/nota é mais grave que a sua/)
  await phase(page, 'ouça')
  await expect(page.locator('.drum-word small')).toHaveText('a mesma, outra vez')
  expect(await page.locator('.talk section:first-child .say-note').allTextContents()).toEqual(asked)
  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.locator('.drum-word strong')).toHaveText('Pausa')
  await page.getByRole('button', { name: 'Terminar' }).click()
  await expect(page.getByRole('heading', { name: 'O ouvido está esquentando' })).toBeVisible()
  // Uma frase só ainda não é treino para o histórico.
  expect(await saved(page, 'attempts')).toHaveLength(0)
})

test('responder do seu jeito vale qualquer frase dentro da escala', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page, { headphones: true, instrument: 'escaleta' }, { mode: 'eco', own: true })
  await page.getByRole('button', { name: /^Tocar/ }).click()
  await phase(page, 'toque')
  await loop(page, [64, 62, 60])
  await phase(page, 'veja')
  await expect(page.locator('.drum-word strong')).toHaveText('Coube!')
})

for (const instrument of ['gaita', 'flauta', 'escaleta'] as const) {
  test(`improvisar cabe na tela e passa na acessibilidade: ${instrument}`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect.soft(violations.flatMap((v) => v.nodes.slice(0, 4).map((n) => `${v.id}: ${n.target.join(' ')} ${n.any[0]?.message ?? ''}`)), where).toEqual([])
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0)
    }
    await open(page, { instrument, headphones: true })
    for (const [width, height] of [[390, 844], [844, 390]] as const) {
      await page.setViewportSize({ width, height })
      await check(`escolha ${width}`)
      await page.getByRole('button', { name: /^Tocar/ }).click()
      await page.locator('.drum li.now').waitFor()
      await check(`tocando ${width}`)
      const box = (await page.locator('.marks').boundingBox())!
      expect.soft(box.y + box.height, `instrumento ${width}`).toBeLessThanOrEqual(height)
      await page.getByRole('button', { name: 'Terminar' }).click()
      await check(`fim ${width}`)
      await page.getByRole('button', { name: 'Mudar o clima' }).click()
      await page.getByRole('button', { name: 'Pergunta e resposta' }).click()
      await check(`perguntas ${width}`)
      await page.getByRole('button', { name: /^Tocar/ }).click()
      await phase(page, 'ouça')
      await check(`ouvindo ${width}`)
      await page.getByRole('button', { name: 'Voltar' }).click()
      await page.getByRole('button', { name: 'Com a banda' }).click()
    }
  })
}
