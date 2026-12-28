import { expect, test, type Page } from '@playwright/test'
import { dayKey } from '../../src/coach/days.ts'
import { buildInstrument } from '../../src/music/instrument.ts'
import { BPM, daily, type Phrase } from '../../src/reading/phrase.ts'
import { saved, setting, skipWelcome } from './helpers.ts'

test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] } })

declare global { interface Window { soar: (midi: number, seconds: number, wait?: number) => void } }

/** Um microfone que toca quando o teste manda: a frase só existe depois que a tela abre. */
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
    window.soar = (midi, seconds, wait = 0) => {
      const at = context.currentTime + wait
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
    }
  })
}

/** Depois de recarregar, o navegador às vezes ainda lembra do toque e o microfone abre sozinho. */
async function micOn(page: Page) {
  const ask = page.getByRole('button', { name: 'Ligar o microfone' })
  await expect(ask.or(page.locator('.read-wall, .calibrate')).first()).toBeVisible({ timeout: 15_000 })
  if (await ask.isVisible()) await ask.click({ timeout: 1500 }).catch(() => undefined)
  await expect(page.locator('.read-wall')).toBeVisible({ timeout: 20_000 })
}

async function openReading(page: Page, settings: Record<string, unknown>, reading?: object) {
  await instrumentInHand(page)
  if (reading) await page.addInitScript((r) => localStorage.getItem('folego:leitura') ?? localStorage.setItem('folego:leitura', JSON.stringify(r)), reading)
  await skipWelcome(page, settings)
  await page.goto('/#/leitura')
  await page.reload()
  await micOn(page)
}

const flute = buildInstrument('flauta', { harp: 'C', flute: 'german', keys: 32 })
const playAll = async (page: Page, phrase: Phrase, slip = -1) => {
  for (const [i, n] of phrase.notes.entries()) {
    if (i === slip) {
      await page.evaluate((m) => window.soar(m, 0.45), n.midi + 5)
      await expect(page.locator('.read-say')).toContainText('Ouvi')
      await page.waitForTimeout(300)
    }
    await page.evaluate((m) => window.soar(m, 0.4), n.midi)
    await page.waitForTimeout(560)
  }
}

test('a frase do dia espera cada nota, marca o tropeço na pauta e fica feita hoje', async ({ page }) => {
  test.setTimeout(80_000)
  await openReading(page, { instrument: 'flauta' })
  await page.getByRole('button', { name: 'Frase do dia' }).click()
  const phrase = daily(flute, 1, dayKey(new Date()))
  await expect(page.locator('.read-wall .abcjs-note')).toHaveCount(phrase.notes.length)
  await expect(page.getByRole('img', { name: /^Frase em Sol maior/ })).toBeVisible()
  await page.getByRole('button', { name: 'Tocar' }).click()
  await expect(page.locator('.read-count')).toBeVisible()
  await expect(page.locator('.read-count')).toHaveCount(0, { timeout: 8000 })
  await playAll(page, phrase, 2)
  await expect(page.getByRole('heading', { name: `${phrase.notes.length - 1} de ${phrase.notes.length} de primeira` })).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.read-wall .note-ring.off')).toHaveCount(1)

  // O app toca, a nota anda na pauta, e o próprio som não escolhe nenhum botão.
  await page.getByRole('button', { name: 'Ouvir como era' }).click()
  await expect(page.locator('.read-wall .abcjs-note.now')).toHaveCount(1)
  await page.getByRole('button', { name: 'Parar' }).click()
  await expect(page.locator('.read-wall .abcjs-note.now')).toHaveCount(0)

  // Próxima frase soprando: a nota do primeiro botão é o Si.
  await page.waitForTimeout(1400)
  await page.evaluate(() => window.soar(83, 0.6))
  await expect(page.getByRole('button', { name: 'Outra frase' })).toBeVisible()
  await expect(page.getByRole('button', { name: /feita hoje/ })).toBeVisible()
  await page.reload()
  await micOn(page)
  await expect(page.getByRole('button', { name: /feita hoje/ })).toBeVisible({ timeout: 20_000 })
  // Conta como tempo de treino, e não inventa tentativa no histórico.
  await expect.poll(async () => (await saved(page, 'practice')).length).toBeGreaterThan(0)
  expect(await saved(page, 'attempts')).toHaveLength(0)
})

test('no tempo, duas frases boas sobem o nível', async ({ page }) => {
  test.setTimeout(80_000)
  await openReading(page, { instrument: 'flauta' }, { pace: 'tempo', look: 'tab', levels: { flauta: { level: 1, run: 1 } }, day: { date: '', of: {} } })
  await page.getByRole('button', { name: 'Frase do dia' }).click()
  const phrase = daily(flute, 1, dayKey(new Date()))
  const beat = 60 / BPM[1]
  await page.getByRole('button', { name: 'Tocar' }).click()
  await page.waitForFunction(() => document.querySelector('.read-count')?.textContent === '1', null, { polling: 'raf' })
  await page.evaluate(({ notes, beat }) => {
    for (const n of notes) window.soar(n.midi, n.beats * beat - 0.09, beat - 0.05 + n.start * beat)
  }, { notes: phrase.notes, beat })
  await expect(page.getByRole('heading', { name: /Leu tudo de primeira|certas/ })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Você subiu para o nível 2.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nível 2' })).toBeVisible()
})

test('em silêncio, o tempo passa e nada conta como certo', async ({ page }) => {
  test.setTimeout(60_000)
  await openReading(page, { instrument: 'escaleta' }, { pace: 'tempo', look: 'tab', levels: {}, day: { date: '', of: {} } })
  await page.getByRole('button', { name: 'Tocar' }).click()
  await expect(page.getByRole('heading', { name: /^0 de \d+ certas$/ })).toBeVisible({ timeout: 35_000 })
  await expect(page.locator('.note-ring.missed').first()).toBeVisible()
})

test('a gaita lê por furos, pela pauta ou pelos dois, e lembra', async ({ page }) => {
  await openReading(page, { instrument: 'gaita' })
  await expect(page.locator('.tab-wall')).toBeVisible()
  await page.getByRole('button', { name: 'Nível 1' }).click()
  await page.getByRole('button', { name: 'Os dois' }).click()
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(page.locator('.read-wall .abcjs-lyric').first()).toBeAttached()
  const before = await page.getByRole('img', { name: /^Frase em/ }).getAttribute('aria-label')
  await page.getByRole('button', { name: 'Outra frase' }).click()
  await expect(page.getByRole('img', { name: /^Frase em/ })).not.toHaveAttribute('aria-label', before!)
  await page.getByRole('button', { name: 'Nível 1' }).click()
  await page.getByRole('button', { name: /^3/ }).click()
  await expect.poll(() => setting(page, 'reading').then((r) => r.levels?.gaita?.level)).toBe(3)
  await page.reload()
  await micOn(page)
  await expect(page.getByRole('button', { name: 'Nível 3' })).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.read-wall .abcjs-lyric').first()).toBeAttached()
})
