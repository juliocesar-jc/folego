// Filma as trocas de aba quadro a quadro: node scripts/telas/trocas.mjs [1280x800] [Músicas Hoje ...]
// Meça na versão final (npm run build && npm run preview, com TELAS_URL): a de desenvolvimento é mais lenta.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { open, OUT, seed } from './base.mjs'

const [size = '1280x800', ...names] = process.argv.slice(2)
const out = join(OUT, 'trocas')
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const { browser, context, page } = await open(size)
await seed(page, { welcomed: true, instrument: 'gaita', quietAfter: 24 }, true)
await page.reload()
await page.waitForTimeout(6000)
const cdp = await context.newCDPSession(page)
let frames = []
cdp.on('Page.screencastFrame', (f) => {
  frames.push({ at: f.metadata.timestamp, data: f.data })
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1 })
let n = 0
for (const name of names.length ? names : ['Músicas', 'Hoje', 'Trilha', 'Músicas', 'Progresso', 'Músicas']) {
  await page.waitForTimeout(700)
  frames = []
  const ms = await page.evaluate(async (name) => {
    const link = [...document.querySelectorAll('nav a, nav button, [role=tab]')].filter((a) => a.checkVisibility()).find((a) => a.textContent.trim().startsWith(name))
    if (!link) return null
    const t = performance.now()
    link.click()
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
    return Math.round(performance.now() - t)
  }, name)
  await page.waitForTimeout(1100)
  const step = `${String(++n).padStart(2, '0')}-${name.normalize('NFD').replace(/[^a-z]/gi, '')}`
  const start = frames[0]?.at ?? 0
  frames.slice(0, 14).forEach((f, i) => writeFileSync(join(out, `${step}-${String(i).padStart(2, '0')}-${Math.round((f.at - start) * 1000)}.jpg`), Buffer.from(f.data, 'base64')))
  console.log(step, ms === null ? 'aba não encontrada' : `${ms} ms`)
}
console.log(out)
await browser.close()
