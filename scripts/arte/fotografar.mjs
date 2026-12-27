// Gera src/assets/{gaita,flauta,escaleta}.webp. Precisa do app aberto com `npm run dev`.
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.error(String(e)))
for (const name of process.argv.slice(2).length ? process.argv.slice(2) : ['gaita', 'flauta', 'escaleta']) {
  await p.goto(`http://localhost:5173/scripts/arte/index.html?foto=${name}`)
  await p.waitForFunction(() => window.pronto, null, { timeout: 90_000 })
  const { grande, pequena } = await p.evaluate(() => window.pronto)
  for (const [suffix, data] of [['', grande], ['-mini', pequena]]) {
    const bytes = Buffer.from(data.split(',')[1], 'base64')
    writeFileSync(new URL(`../../src/assets/${name}${suffix}.webp`, import.meta.url), bytes)
    console.log(name + suffix, Math.round(bytes.length / 1024), 'kB')
  }
}
await b.close()
