// Desenho das 14 medalhas em cores chapadas. Cada troca de cor vira um filete de latão e cada área LATAO vira relevo (blender/objetos/medalhas.py).
// Uso: node scripts/arte/medalhas.mjs [id...]  → medalha-<id>.png e medalha-<id>.json (contorno)
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const out = process.env.ARTE_TMP ?? '/tmp/folego-arte'
mkdirSync(out, { recursive: true })
const font = readFileSync(new URL('../../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', import.meta.url)).toString('base64')

const LATAO = '#ff00ff'
const VERDE = '#0a7350', MATA = '#0b4a38', VERMELHO = '#b81f2d', AZUL = '#1f5cae', NOITE = '#1d2d5c', LARANJA = '#e2601c', AMARELO = '#ffc21f', CREME = '#fdf3dc', CEU = '#8fcaf6', MENTA = '#9fdcc0', LILAS = '#7b68bd', VINHO = '#7d1322'
const { PI, cos, sin, abs } = Math
const rad = (d) => d * PI / 180
const pt = (r, a, cx = 500, cy = 500) => [cx + r * cos(rad(a)), cy + r * sin(rad(a))]
const poly = (pts) => 'M' + pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L') + 'Z'
/** Contorno polar: r(ângulo). */
const polar = (f, n = 720) => poly(Array.from({ length: n }, (_, i) => pt(f(i * 360 / n), i * 360 / n - 90)))
const circle = (r) => polar(() => r)
const lobes = (n, r, amp, sharp = 1) => polar((a) => r - amp + amp * 2 * abs(cos(rad(a * n / 2))) ** sharp - amp * 0.4)
/** Polígono de cantos redondos: arcos em curva quadrática. */
const round = (pts, r) => {
  const d = pts.map((p, i) => {
    const [a, b] = [pts.at(i - 1), pts[(i + 1) % pts.length]]
    const to = (q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r / l, 0.49); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k] }
    return `${to(a).join(' ')}Q${p.join(' ')} ${to(b).join(' ')}`
  })
  return `M${d.join('L')}Z`
}
const ngon = (n, r, corner, turn = 0) => round(Array.from({ length: n }, (_, i) => pt(r, i * 360 / n - 90 + turn)), corner)
const star = (r, k = 0.46, cx = 500, cy = 500, turn = 0) => round(Array.from({ length: 10 }, (_, i) => pt(i % 2 ? r * k : r, i * 36 - 90 + turn, cx, cy)), r * 0.07)
const f = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
const line = (d, w, color = LATAO, cap = 'round') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"/>`
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
const times = (n, g) => Array.from({ length: n }, (_, i) => g(i)).join('')
const turn = (a, body, cx = 500, cy = 500) => `<g transform="rotate(${a} ${cx} ${cy})">${body}</g>`
/** Colcheia: cabeça deitada, haste e bandeira. */
const note = (x, y, s, color) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="62" ry="44" transform="rotate(-22)" fill="${color}"/>${f('M34 -10V-262h26V-10Z', color)}${f('M46 -262h16c10 62 86 78 92 158 3 40-14 66-34 92 12-66-14-108-74-122Z', color)}</g>`
const petal = (len, w) => `M500 500C${500 - w} ${500 - len * 0.45} ${500 - w * 0.75} ${500 - len} 500 ${500 - len}S${500 + w} ${500 - len * 0.45} 500 500Z`

const shield = 'M500 62C610 112 740 128 862 122C884 128 890 142 888 162C890 470 838 760 500 940C162 760 110 470 112 162C110 142 116 128 138 122C260 128 390 112 500 62Z'
const drop = 'M500 40C560 130 900 300 900 580C900 800 722 950 500 950S100 800 100 580C100 300 440 130 500 40Z'
const watch = (() => {
  const r = 402, cy = 552
  const a = Array.from({ length: 640 }, (_, i) => pt(r, -90 + 13 + i * (334 / 639), 500, cy))
  return `M${a.map((p) => p.join(' ')).join('L')}L438 132Q404 128 404 96V74Q404 42 440 42H560Q596 42 596 74V96Q596 128 562 132Z`
})()

const MEDALS = {
  // O primeiro som: a gaita no horizonte e a onda nascendo como sol.
  som: { shape: circle(452), field: NOITE, art: () => [[372, AZUL], [302, CEU], [232, AMARELO], [162, LARANJA]].map(([r, c]) => dot(500, 600, r, c)).join('') + times(9, (i) => turn(-80 + i * 20, line('M500 268V212', 15, LATAO), 500, 600)) + f('M0 640H1000V1000H0Z', VERDE)
    + f(round([[236, 560], [764, 560], [764, 740], [236, 740]], 46), LATAO) + times(6, (i) => f(`M${288 + i * 73} 640h50v52h-50Z`, NOITE)) },
  // Cinco dias: o metrônomo e cinco batidas.
  dia5: { shape: ngon(5, 480, 190), field: NOITE, art: () => f('M150 1000L330 700H670L850 1000Z', NOITE) + f('M414 178H586L716 690H284Z', AMARELO) + f('M438 250H562L640 590H360Z', CREME) + line('M500 610L606 262', 26) + turn(17, f('M456 376H544L526 444H474Z', LATAO), 500, 610) + dot(500, 610, 30, LATAO) + times(5, (i) => dot(292 + i * 104, 786, 36, i === 4 ? VERMELHO : LARANJA)) },
  // A primeira música inteira: a nota nasce como sol.
  musica1: { shape: lobes(8, 452, 24, 0.8), field: VERMELHO, art: () => times(16, (i) => f(`M500 500L${pt(620, i * 22.5 - 95).join(' ')}L${pt(620, i * 22.5 - 85).join(' ')}Z`, i % 2 ? LARANJA : LARANJA)) + dot(500, 500, 268, AMARELO) + note(462, 602, 1.12, LATAO) },
  // Sete pétalas, sete dias.
  semana1: { shape: polar((a) => 372 + 92 * abs(cos(rad(a * 3.5))) ** 0.7), field: MATA, art: () => times(7, (i) => turn(i * 360 / 7, f(petal(424, 150), [AMARELO, LARANJA, VERMELHO, LILAS, AZUL, CEU, MENTA][i]) + line(`M500 330V160`, 11))) + dot(500, 500, 148, LATAO) + dot(500, 500, 112, CREME) + times(7, (i) => dot(...pt(66, i * 360 / 7 - 90), 15, LATAO)) + dot(500, 500, 24, LATAO) },
  // Três estrelas no escudo.
  estrela: { shape: shield, field: NOITE, art: () => f('M0 0H1000V330C700 250 300 250 0 330Z', AZUL) + f(star(196, 0.47, 500, 570), LATAO) + f(star(112, 0.47, 288, 356, -12), AMARELO) + f(star(112, 0.47, 712, 356, 12), AMARELO) },
  // Cinco partituras em leque.
  musica5: { shape: ngon(8, 478, 130, 22.5), field: MATA, art: () => times(5, (i) => turn(-42 + i * 21, f('M424 262Q424 240 446 240H554Q576 240 576 262V700H424Z', [CEU, LARANJA, CREME, VERMELHO, AMARELO][i]), 500, 800)) + note(489, 438, 0.44, LATAO) + dot(500, 800, 118, LATAO) + dot(500, 800, 76, VERDE) + f(star(48, 0.47, 500, 802), LATAO) },
  // O ouvido e a onda que chega.
  ouvido: { shape: ngon(4, 498, 190), field: LILAS, art: () => [[400, NOITE], [342, LILAS], [292, CEU], [234, LILAS]].map(([r, c]) => f(`M620 500L${pt(r + 60, 142, 620, 500).join(' ')}A${r + 60} ${r + 60} 0 0 1 ${pt(r + 60, 218, 620, 500).join(' ')}Z`, c)).join('') + f('M430 452C420 310 500 226 602 230C716 234 774 330 752 440C736 520 676 546 664 622C652 706 604 770 534 762C478 756 452 716 456 668Z', CREME) + line('M502 440C500 356 548 306 606 310C666 314 696 368 682 428C670 482 610 494 606 560C604 612 578 640 542 634', 28) + line('M560 446C566 400 608 388 624 420', 24) },
  // Sem partitura: o pássaro larga a pauta.
  livre: { shape: lobes(4, 458, 26, 0.55), field: CEU, art: () => dot(690, 330, 128, AMARELO) + f('M0 700C160 620 300 640 440 700S760 780 1000 660V1000H0Z', AZUL) + f('M0 800C160 730 300 750 440 800S760 870 1000 770V1000H0Z', NOITE) + f('M196 520C300 500 360 470 420 400C446 300 520 210 640 168C612 250 610 320 628 384C704 372 766 390 812 440C760 442 724 460 690 500C630 580 520 620 420 596C360 600 300 628 236 676C262 616 280 580 300 556C262 552 228 542 196 520Z', CREME) + line('M430 408C480 440 560 440 628 390', 13) + dot(716, 428, 13, LATAO) },
  // Vinte contas na borda, a planta que pegou.
  dia20: { shape: polar((a) => 446 + 16 * abs(cos(rad(a * 10))) ** 0.6), field: MENTA, art: () => f(`${circle(470)}${circle(352)}`, MATA, 'fill-rule="evenodd"') + times(20, (i) => dot(...pt(402, i * 18 - 90), 25, i % 5 ? AMARELO : LARANJA)) + line('M500 690V300', 20) + [[610, 1], [610, -1], [500, 1], [500, -1], [402, 1], [402, -1]].map(([y, s], i) => f(`M500 ${y}C${500 + s * 30} ${y - 96} ${500 + s * (170 - i * 9)} ${y - 118} ${500 + s * (196 - i * 14)} ${y - 128}C${500 + s * (196 - i * 12)} ${y - 40} ${500 + s * 110} ${y + 6} 500 ${y}Z`, i % 2 ? VERDE : '#11905f')).join('') + f('M500 320C452 280 456 214 500 172C544 214 548 280 500 320Z', AMARELO) + f('M386 660H614L584 800H416Z', LARANJA) + f(round([[366, 626], [634, 626], [634, 684], [366, 684]], 16), LATAO) },
  // Um mês: quatro folhas, quatro luas.
  semana4: { shape: (() => { const q = [[500, 290], [710, 500], [500, 710], [290, 500]]; return { union: q.map(([x, y]) => [x, y, 232]).concat([[500, 500, 200]]) } })(), field: NOITE, art: () => [[500, 290], [710, 500], [500, 710], [290, 500]].map(([x, y], i) => dot(x, y, 160, AZUL) + [f(`M${x} ${y - 112}A112 112 0 0 1 ${x} ${y + 112}A150 150 0 0 0 ${x} ${y - 112}Z`, AMARELO), f(`M${x} ${y - 112}A112 112 0 0 1 ${x} ${y + 112}Z`, AMARELO), f(`M${x} ${y - 112}A112 112 0 0 1 ${x} ${y + 112}A150 150 0 0 1 ${x} ${y - 112}Z`, AMARELO), dot(x, y, 112, CREME)][i]).join('') + dot(500, 500, 62, LATAO) },
  // Os três instrumentos, cada um no seu campo.
  trio: { shape: { union: [[500, 306, 254], [316, 640, 254], [684, 640, 254], [500, 530, 200]] }, field: NOITE, art: () => dot(500, 306, 226, AMARELO) + dot(316, 640, 226, VERDE) + dot(684, 640, 226, CEU) + f(polar(() => 96), NOITE).replace('/>', ' transform="translate(0 30)"/>') + f(star(66, 0.47, 500, 530), LATAO)
    + f(round([[338, 236], [662, 236], [662, 356], [338, 356]], 30), LATAO) + times(6, (i) => f(`M${366 + i * 46} 300h32v34h-32Z`, NOITE))
    + turn(38, f(round([[166, 604], [430, 604], [430, 676], [166, 676]], 26), CREME) + f('M410 590h44v100h-44Z', LATAO) + times(4, (i) => dot(212 + i * 48, 640, 13, NOITE)), 316, 640)
    + f(round([[534, 560], [834, 560], [834, 716], [534, 716]], 22), VERMELHO) + f('M556 608h256v108h-256Z', CREME) + times(4, (i) => line(`M${607 + i * 51} 608v108`, 9)) + [0, 1, 3].map((i) => f(`M${592 + i * 51} 600h30v66h-30Z`, NOITE)).join('') },
  // Dez horas no relógio de bolso.
  hora10: { shape: watch, field: VINHO, art: () => f(`${polar(() => 372)}`, VINHO, 'transform="translate(0 52)"') + dot(500, 552, 300, CREME) + f(`M500 552L500 252A300 300 0 1 1 ${pt(300, 210, 500, 552).join(' ')}Z`, LARANJA) + times(12, (i) => turn(i * 30, f('M489 214h22v44h-22Z', LATAO), 500, 552)) + dot(500, 552, 168, CREME) + line(`M500 552L${pt(176, 210, 500, 552).join(' ')}`, 34) + line('M500 552V330', 24) + dot(500, 552, 40, LATAO) + f('M400 0H600V120H400Z', LATAO) },
  // A roda em volta do fogo.
  musica20: { shape: lobes(10, 454, 22, 0.7), field: MATA, art: () => dot(500, 500, 214, NOITE) + times(10, (i) => turn(i * 36, f('M414 262C414 186 446 158 500 158S586 186 586 262Z', [AMARELO, VERMELHO, CEU, LARANJA, MENTA][i % 5]) + dot(500, 118, 42, CREME))) + f('M500 344C540 420 610 440 604 536C600 604 556 640 500 640S400 604 396 536C392 480 430 462 440 410C462 430 470 440 474 462C496 430 504 392 500 344Z', LARANJA) + f('M506 452C526 496 560 516 554 566C550 602 528 620 500 620S450 602 448 568C446 536 470 526 476 496C488 504 494 512 496 522C506 500 508 476 506 452Z', AMARELO) + line('M420 676L580 640M420 640L580 676', 26) },
  // Cem dias: o número e o louro.
  dia100: { shape: polar((a) => 420 + 58 * (1 - abs(((a / 30) % 1) - 0.5) * 2) ** 0.9 * -1 + 40), field: VERMELHO, art: () => dot(500, 500, 372, VINHO) + dot(500, 500, 336, CREME) + [-1, 1].map((s) => times(7, (i) => { const a = 90 + s * (26 + i * 20.5), [x, y] = pt(290, a); return `<g transform="translate(${x} ${y}) rotate(${a + (s > 0 ? 200 : -20) + 90})">${f('M0 -58C36 -26 36 26 0 58C-36 26 -36 -26 0 -58Z', i % 2 ? VERDE : '#11905f')}</g>` })).join('') + `<text x="500" y="598" text-anchor="middle" font-size="300" font-weight="900" fill="${LATAO}" style="font-family:A;font-stretch:66%" letter-spacing="6">100</text>` + f(star(56, 0.47, 500, 262), LATAO) },
}

const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1200, height: 1200 } })
await p.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:100 900;font-stretch:62% 125%}*{margin:0}</style><div id="b"></div>`)
const only = process.argv.slice(2)
for (const [id, m] of Object.entries(MEDALS)) {
  if (only.length && !only.includes(id)) continue
  await p.evaluate(async (svg) => { document.querySelector('#b').innerHTML = svg; await document.fonts.load('900 80px A') },
    `<svg viewBox="0 0 1000 1000" width="1200" height="1200" style="display:block" shape-rendering="crispEdges" text-rendering="geometricPrecision"><rect width="1000" height="1000" fill="${m.field}"/>${m.art()}</svg>`)
  await p.screenshot({ path: `${out}/medalha-${id}.png` })
  // O contorno segue como campo: círculos somados ou polígono fino.
  const shape = typeof m.shape === 'string'
    ? { path: await p.evaluate((d) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); const l = e.getTotalLength(); return Array.from({ length: 900 }, (_, i) => { const q = e.getPointAtLength(l * i / 900); return [q.x, q.y] }) }, m.shape) }
    : m.shape
  writeFileSync(`${out}/medalha-${id}.json`, JSON.stringify(shape))
  console.log(id)
}
await b.close()
