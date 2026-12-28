// Impressos dos objetos: partitura gravada de verdade (abcjs), tablatura, escala do metrônomo, capa e rótulo do disco.
// As melodias foram inventadas aqui. Uso: node scripts/arte/papelaria.mjs [nome...]
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const out = process.env.ARTE_TMP ?? '/tmp/folego-arte'
mkdirSync(out, { recursive: true })
const root = new URL('../../node_modules/', import.meta.url)
const font = readFileSync(new URL('@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', root)).toString('base64')
const b = await chromium.launch()
const p = await b.newPage()
await p.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-stretch:62% 125%}*{margin:0;box-sizing:border-box}body{font-family:A}#p{position:relative;overflow:hidden;transform-origin:0 0}h1{font-weight:850;font-stretch:80%;letter-spacing:-.01em}</style><div id="p"></div>`)
await p.addScriptTag({ path: new URL('abcjs/dist/abcjs-basic-min.js', root).pathname })
const only = process.argv.slice(2)
const INK = '#17201d'

/** Desenha um HTML do tamanho pedido; cada elemento com data-abc vira partitura. */
async function draw(name, w, h, body, bg = '#f8f2e4') {
  if (only.length && !only.includes(name)) return
  await p.setViewportSize({ width: w, height: h })
  await p.evaluate(async ([w, h, body, bg]) => {
    const box = document.querySelector('#p')
    box.style.cssText = `width:${w}px;height:${h}px;background:${bg}`
    box.innerHTML = body
    await document.fonts.load('800 80px A'); await document.fonts.load('500 40px A', 'ô')
    for (const el of box.querySelectorAll('[data-abc]')) {
      window.ABCJS.renderAbc(el, el.dataset.abc, { staffwidth: Number(el.dataset.w), responsive: 'resize', paddingleft: 0, paddingright: 0, paddingtop: 0, paddingbottom: 0, foregroundColor: '#17201d' })
    }
  }, [w, h, body, bg])
  await p.locator('#p').screenshot({ path: `${out}/${name}.png` })
  console.log(name)
}

const abc = (tune) => `X:1\nM:4/4\nL:1/4\nK:C\n${tune}`.replaceAll('\n', '&#10;')
const stave = (tune, w, style = '') => `<div data-abc="${abc(tune)}" data-w="${w}" style="${style}"></div>`

await draw('partitura', 1400, 1500, `<div style="padding:90px 80px"><h1 style="font-size:120px;text-align:center;color:${INK}">Primeiro sopro</h1>
<p style="text-align:right;font-size:36px;margin:20px 0 40px;color:${INK}">Fôlego</p>
${stave('G E G c|B A G2|A F A d|\nc B c2|e d c A|G A B2|\nc G E G|F D C2|]', 330)}</div>`)

await draw('metodo-esq', 1100, 1500, `<div style="padding:90px 80px;color:${INK}"><p style="font-size:44px;font-weight:600">Lição 3</p><h1 style="font-size:150px;line-height:.92;margin:14px 0 46px">Notas<br>longas</h1>
${stave('c4|G4|\nE4|C4|]', 250, 'margin-bottom:50px')}
<div style="display:flex;gap:26px;margin-top:20px">${[1, 0, 1, 1].map((x) => `<i style="width:210px;height:250px;border:9px solid ${INK};background:${x ? '#0b7554' : 'transparent'}"></i>`).join('')}</div>
<p style="font-size:40px;line-height:1.5;margin-top:46px;font-weight:500">Sopre como quem embaça um vidro. O som sai redondo e sem pressa.</p></div>`)
await draw('metodo-dir', 1100, 1500, `<div style="padding:90px 80px">${stave('C D E2|F E D2|\nE F G2|A G E2|\nG A B2|c B G2|\nE D C2|]', 250)}</div>`)

const ROWS = ['4 -4 5 -5', '6 5 -4 4', '-5 5 -4 4', '6 -6 7 -7', '7 6 5 -4', '5 -5 6 6', '-4 5 4']
await draw('tablatura', 1100, 1450, `<div style="padding:250px 90px 0;color:${INK}"><h1 style="font-size:100px;margin-bottom:26px">Valsa do vento</h1>
${ROWS.map((r) => `<div style="display:flex;gap:34px;font:800 104px/1.32 A;font-stretch:75%;border-bottom:5px solid ${INK}2b">${r.split(' ').map((n) => `<span style="width:190px;color:${n[0] === '-' ? '#1866b4' : '#c33d13'}">${n}</span>`).join('')}</div>`).join('')}</div>`)

const TEMPI = [40, 46, 52, 58, 66, 76, 88, 100, 116, 132, 152, 176, 208]
await draw('escala', 700, 1700, `<svg viewBox="0 0 700 1700" width="700" height="1700" style="font-family:A">
${TEMPI.map((t, i) => { const y = 150 + i * 118, e = i % 2; return `<path d="M${e ? 390 : 60} ${y}h250" stroke="${INK}" stroke-width="9"/><text x="${e ? 400 : 300}" y="${y - 20}" text-anchor="${e ? 'start' : 'end'}" font-size="82" font-weight="750" fill="${INK}" style="font-stretch:75%">${t}</text>` }).join('')}
<path d="M350 60v1600" stroke="${INK}" stroke-width="7"/></svg>`, '#f3e8cc')

// Capa: ondas de som em duas tintas, como o cartaz do app.
const rings = Array.from({ length: 9 }, (_, i) => `<circle cx="300" cy="1130" r="${1180 - i * 130}" fill="${['#0f4a4d', '#f1e6cf', '#a8341f'][i % 3]}"/>`).join('')
await draw('capa-disco', 1400, 1400, `<svg viewBox="0 0 1400 1400" width="1400" height="1400" style="font-family:A">${rings}<circle cx="300" cy="1130" r="86" fill="#f1e6cf"/>
<text x="1320" y="205" text-anchor="end" font-size="190" font-weight="900" fill="#f1e6cf" style="font-stretch:75%">Fôlego</text></svg>`, '#0f4a4d')
await draw('rotulo-disco', 900, 900, `<svg viewBox="0 0 900 900" width="900" height="900" style="font-family:A"><rect width="900" height="900" fill="#a8341f"/><circle cx="450" cy="450" r="400" fill="none" stroke="#fff3d1" stroke-width="10"/>
<text x="450" y="300" text-anchor="middle" font-size="140" font-weight="900" fill="#fff3d1" style="font-stretch:80%">Fôlego</text><text x="450" y="690" text-anchor="middle" font-size="64" font-weight="700" fill="#fff3d1">33</text><path d="M130 450h170M600 450h170" stroke="#fff3d1" stroke-width="10"/></svg>`)

await draw('pauta', 1500, 1300, `<div style="padding:110px 90px">${stave('G A c2|e d c2|\nA c d2|z4|\nz4|z4|]', 340)}</div>`)

// Prancha dobrável: a escala da flauta germânica, furo por furo. Primeiro o polegar, depois os sete da frente.
const HOLES = [['Dó', 'xxxxxxxx'], ['Ré', 'xxxxxxxo'], ['Mi', 'xxxxxxoo'], ['Fá', 'xxxxxooo'], ['Sol', 'xxxxoooo'], ['Lá', 'xxxooooo'], ['Si', 'xxoooooo'], ['Dó', 'xoxooooo']]
await draw('digitacao', 2400, 1400, `<svg viewBox="0 0 2400 1400" width="2400" height="1400" style="font-family:A">
${HOLES.map(([name, holes], i) => {
  const x = 150 + i * 300
  return `${[...holes].map((h, k) => `<circle cx="${x - (k ? 0 : 74)}" cy="${k ? 330 + k * 128 : 330 + 74}" r="${k ? 45 : 34}" fill="${h === 'x' ? '#0f4a4d' : 'none'}" stroke="${INK}" stroke-width="9"/>`).join('')}
<text x="${x}" y="230" text-anchor="middle" font-size="150" font-weight="850" fill="${i === 4 ? '#c33d13' : INK}" style="font-stretch:78%">${name}</text>`
}).join('')}</svg>`)

// Mostrador do medidor: arco de escala, com a zona boa no meio.
const at = (deg, r) => [600 + r * Math.sin(deg * Math.PI / 180), 900 - r * Math.cos(deg * Math.PI / 180)].map((v) => v.toFixed(1)).join(' ')
const band = (a, b, r) => `M${at(a, r)}A${r} ${r} 0 0 1 ${at(b, r)}`
await draw('mostrador', 1200, 800, `<svg viewBox="0 0 1200 800" width="1200" height="800" style="font-family:A">
<path d="${band(-46, 46, 600)}" fill="none" stroke="${INK}" stroke-width="10"/><path d="${band(-9, 9, 570)}" fill="none" stroke="#0b7554" stroke-width="46"/>
${Array.from({ length: 21 }, (_, i) => { const d = -45 + i * 4.5, big = i % 5 === 0; return `<path d="M${at(d, 600)}L${at(d, big ? 672 : 640)}" stroke="${INK}" stroke-width="${big ? 14 : 8}"/>` }).join('')}
${[-50, -25, 0, 25, 50].map((n) => { const [x, y] = at(n * 0.9, 728).split(' '); return `<text x="${x}" y="${Number(y) + 22}" text-anchor="middle" font-size="78" font-weight="800" fill="${INK}" style="font-stretch:75%">${Math.abs(n)}</text>` }).join('')}
</svg>`, '#f6e6bf')

await b.close()
