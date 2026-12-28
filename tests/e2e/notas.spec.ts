import { expect, test, type Page } from '@playwright/test'
import { saved, skipWelcome } from './helpers.ts'

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } })

/** Um microfone que toca quando o teste manda. */
async function instrumentInHand(page: Page) {
  await page.addInitScript(() => {
    let context: AudioContext
    let out: MediaStreamAudioDestinationNode
    navigator.mediaDevices.getUserMedia = async () => {
      context = new AudioContext()
      out = context.createMediaStreamDestination()
      const air = context.createBuffer(1, context.sampleRate, context.sampleRate)
      air.getChannelData(0).forEach((_, i, all) => (all[i] = (Math.random() * 2 - 1) * 0.0004))
      const noise = new AudioBufferSourceNode(context, { buffer: air, loop: true })
      noise.connect(out)
      noise.start()
      return out.stream
    }
    Object.assign(window, {
      soar: (midi: number, seconds: number) => {
        const at = context.currentTime
        const reed = context.createOscillator()
        reed.setPeriodicWave(context.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08])))
        reed.frequency.value = 440 * 2 ** ((midi - 69) / 12)
        const breath = context.createGain()
        breath.gain.setValueAtTime(0, at)
        breath.gain.linearRampToValueAtTime(0.16, at + 0.02)
        breath.gain.setValueAtTime(0.16, at + seconds - 0.03)
        breath.gain.linearRampToValueAtTime(0, at + seconds)
        reed.connect(breath).connect(out)
        reed.start(at)
        reed.stop(at + seconds + 0.02)
      },
    })
  })
}
const soar = (page: Page, midi: number, seconds = 0.45) => page.evaluate(([m, s]) => (window as unknown as { soar: (m: number, s: number) => void }).soar(m!, s!), [midi, seconds])

async function openAtlas(page: Page, settings: Record<string, unknown>, route = 'notas') {
  await instrumentInHand(page)
  await skipWelcome(page, settings)
  await page.goto(`/#/${route}`)
  await expect(page.getByRole('heading', { name: 'Notas e escalas' })).toBeAttached()
}

const name = (page: Page) => page.locator('.note-name strong')

test('na gaita, a prancha tem naturais, bends e overblows, e troca de gaita sem mudar a sua', async ({ page }) => {
  await openAtlas(page, { instrument: 'gaita' })
  await expect(page.locator('.cell-note')).toHaveCount(39)
  await page.getByRole('button', { name: "Lá −3''", exact: true }).click()
  await expect(name(page)).toHaveText('Lá')
  await page.keyboard.press('ArrowRight')
  await expect(name(page)).not.toHaveText('Lá')
  await page.getByRole('button', { name: 'G, gaita em Sol' }).click()
  await expect(page.locator('.cell-note')).toHaveCount(39)
  await expect.poll(async () => (await saved(page, 'settings')).find((s) => s.key === 'harp')?.value ?? 'C').toBe('C')
})

test('acha a nota pelo som', async ({ page }) => {
  test.setTimeout(60_000)
  await openAtlas(page, { instrument: 'flauta' })
  await page.getByRole('button', { name: 'Achar pelo som' }).click()
  await page.getByText('Toque uma nota: ela aparece aqui.').waitFor({ timeout: 20_000 })
  await page.waitForTimeout(500)
  await soar(page, 81, 0.8)
  await expect(name(page)).toHaveText('Lá')
  await expect(page.getByText('Toque uma nota: ela aparece aqui.')).toHaveCount(0)
})

test('a escala se toca nota a nota, volta para a prancha e não inventa histórico', async ({ page }) => {
  test.setTimeout(80_000)
  await openAtlas(page, { instrument: 'flauta' }, 'notas/escalas')
  await page.getByRole('button', { name: 'Tocar', exact: true }).click()
  await expect(page).toHaveURL(/#\/notas\/escalas\/tocar$/)
  await expect(page.locator('.play.follow')).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(900)
  const up = [72, 74, 76, 77, 79, 81, 83, 84]
  for (const midi of [...up, ...up.slice(0, -1).reverse()]) {
    await soar(page, midi)
    await page.waitForTimeout(600)
  }
  await expect(page.getByText('Limpa do começo ao fim')).toBeVisible({ timeout: 8000 })
  await page.getByRole('button', { name: 'Voltar para a prancha' }).last().click()
  await expect(page).toHaveURL(/#\/notas\/escalas$/)
  await expect.poll(async () => (await saved(page, 'practice')).length).toBeGreaterThan(0)
  expect(await saved(page, 'attempts')).toHaveLength(0)
})

for (const [instrument, wide] of [['gaita', true], ['flauta', false], ['escaleta', true]] as const) {
  test(`a folha de ${instrument} cabe em uma A4, e some com a tela`, async ({ page }) => {
    await openAtlas(page, { instrument })
    await expect(page.locator('.print-sheet')).toBeAttached()
    await expect(page.locator('.print-sheet')).toBeHidden()
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1')
    expect(pdf.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(1)
    const [, w, h] = pdf.match(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!
    expect(Number(w) > Number(h)).toBe(wide)
    await page.goto('/#/hoje')
    await expect(page.getByRole('navigation')).toBeVisible()
    await expect(page.locator('.print-sheet')).toHaveCount(0)
  })
}
