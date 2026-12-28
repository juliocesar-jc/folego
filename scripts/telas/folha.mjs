// Junta imagens lado a lado para comparar: node scripts/telas/folha.mjs saida.png 1800 600 antes.png depois.png
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const [out, width, height, ...files] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: Number(width), height: 100 } })
const images = files.map((f) => `<img style="height:${Number(height)}px" src="data:image/png;base64,${readFileSync(f).toString('base64')}">`)
await page.setContent(`<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:10px;padding:10px;align-items:flex-start">${images.join('')}`)
await page.waitForTimeout(200)
await page.screenshot({ path: out, fullPage: true })
await browser.close()
