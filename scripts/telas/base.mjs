// O que as três ferramentas têm em comum: abrir o app e deixar um histórico de exemplo no navegador de teste.
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

export const URL = process.env.TELAS_URL ?? 'http://localhost:5173'
export const OUT = process.env.TELAS_OUT ?? join(tmpdir(), 'folego-telas')
mkdirSync(OUT, { recursive: true })

const FLAGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']

export async function open(size) {
  const [width, height] = size.split('x').map(Number)
  const browser = await chromium.launch({ args: process.env.TELAS_SOM ? [...FLAGS, `--use-file-for-fake-audio-capture=${process.env.TELAS_SOM}%noloop`] : FLAGS })
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 900 ? 2 : 1, permissions: ['microphone'] })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.log('ERRO', String(e).slice(0, 300)))
  // No WSL a rede às vezes muda no meio da carga e o navegador desiste dos arquivos: vale tentar de novo.
  for (let left = 2; ; left--) {
    await page.goto(`${URL}/`)
    const ok = await page.locator('h1').first().waitFor({ timeout: 15000 }).then(() => true, () => false)
    if (ok) break
    if (!left) throw new Error('O app não abriu em ' + URL)
  }
  return { browser, context, page }
}

/** Grava ajustes e, se pedido, treinos inventados: tela vazia não mostra o desenho. */
export const seed = (page, settings, history) => page.evaluate(async ({ settings, history }) => {
  const db = await new Promise((ok) => { const q = indexedDB.open('folego'); q.onsuccess = () => ok(q.result) })
  const t = db.transaction(['settings', 'attempts', 'practice'], 'readwrite')
  for (const [key, value] of Object.entries(settings)) t.objectStore('settings').put({ key, value })
  const skills = settings.instrument === 'gaita' ? ['soprar', 'aspirar', 'limpa-sopro'] : []
  if (history) [0, 1, 2, 5, 6, 8, 9, 12].forEach((ago, i) => {
    const at = Date.now() - ago * 864e5, day = new Date(at).toLocaleDateString('en-CA'), instrument = settings.instrument
    t.objectStore('practice').put({ id: `p${i}`, at, day, seconds: 500 + i * 90, silent: false })
    skills.forEach((skill, j) => t.objectStore('attempts').put({ id: `a${i}${j}`, at, day, kind: 'drill', ref: 'limpa-sopro', skill, instrument, score: Math.max(50, 94 - i * 4 - j * 3), misses: ['-2'] }))
    t.objectStore('attempts').put({ id: `s${i}`, at, day, kind: 'song', ref: 'saints', mode: i > 3 ? 'learn' : i > 1 ? 'slow' : 'play', instrument, score: 90 - i * 3, misses: ['-5'] })
  })
  await new Promise((ok) => (t.oncomplete = ok))
  db.close()
}, { settings, history })
