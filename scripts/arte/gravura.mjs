// Desenha as gravações (nome, números, letra do tom) com a Archivo do projeto, em preto e branco, para as fotos.
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const out = process.env.ARTE_TMP ?? '/tmp/folego-arte'
mkdirSync(out, { recursive: true })
const font = readFileSync(new URL('../../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', import.meta.url)).toString('base64')
const b = await chromium.launch()
const p = await b.newPage()
await p.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-stretch:62% 125%}</style><canvas></canvas>`)
const draw = (name, w, h, body) => p.evaluate(async ([w, h, body]) => {
  await document.fonts.load('800 80px A'); await document.fonts.load('800 80px A', 'ô')
  const canvas = document.querySelector('canvas')
  canvas.width = w; canvas.height = h
  const c = canvas.getContext('2d')
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h)
  c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'
  // eslint-disable-next-line no-new-func
  new Function('c', 'w', 'h', body)(c, w, h)
  return canvas.toDataURL('image/png')
}, [w, h, body]).then((url) => { writeFileSync(`${out}/${name}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log(name) })

// A tampa cobre 10,2 de largura (u) por 2,41 de fundo (v, frente embaixo).
await draw('gravura-gaita', 8160, 1928, `
  const cm = w / 10.2, x = (n) => w / 2 + (n - 5.5) * 0.76 * cm, y = (d) => h - d * cm
  c.fontStretch = 'expanded'
  c.font = '700 ' + 0.3 * cm + 'px A'
  for (let n = 1; n <= 10; n++) c.fillText(n, x(n), y(0.4))
  c.font = '800 ' + 0.54 * cm + 'px A'
  c.letterSpacing = 0.01 * cm + 'px'
  c.fillText('Fôlego', w / 2, y(1.27))
  c.fillRect(w / 2 - 3.3 * cm, y(1.46), 1.95 * cm, 0.028 * cm)
  c.fillRect(w / 2 + 1.35 * cm, y(1.46), 1.95 * cm, 0.028 * cm)
  c.letterSpacing = '0px'
  c.font = '800 ' + 0.44 * cm + 'px A'
  c.fillText('C', x(10), y(1.72))
`)
// Nome da escaleta: 1,7 por 0,425 na tampa.
await draw('gravura-escaleta', 1600, 400, `
  c.fontStretch = 'expanded'
  c.font = '800 300px A'
  c.fillText('Fôlego', w / 2, 300)
`)
await b.close()
