// Fotografa telas: node scripts/telas/fotos.mjs 1440x900 gaita "~hoje" "musicas~musicas" "musica/saints~musica!"
// Cada item é "rota~nome~botões~ms". "!" no nome pega a página inteira, "+" separa botões, e a rota "welcome" é a primeira vez.
import { join } from 'node:path'
import { open, OUT, seed, URL } from './base.mjs'

const [size, instrument, ...list] = process.argv.slice(2)
if (!list.length) throw new Error('Uso: fotos.mjs LARGURAxALTURA gaita|flauta|escaleta "rota~nome" ...')
const { browser, page } = await open(size)
const settings = { welcomed: true, instrument, quietAfter: 24, flatHarp: false }
await seed(page, settings, true)
for (const item of list) {
  const [route, name, click, ms] = item.split('~')
  const first = route === 'welcome'
  await seed(page, { ...settings, welcomed: !first }, false)
  await page.goto(`${URL}/#/${first ? '' : route}`)
  await page.reload()
  await page.locator('h1').first().waitFor({ timeout: 20000 })
  await page.waitForTimeout(500)
  const mic = page.getByRole('button', { name: 'Ligar o microfone' })
  if (await mic.isVisible()) await mic.click()
  for (const label of (click ?? '').split('+').filter(Boolean)) {
    await page.getByRole('button', { name: label }).first().click()
    await page.waitForTimeout(250)
  }
  await page.waitForTimeout(Number(ms || 600))
  const path = join(OUT, `${name.replace('!', '')}.png`)
  await page.screenshot({ path, fullPage: name.endsWith('!') })
  console.log(path)
}
await browser.close()
