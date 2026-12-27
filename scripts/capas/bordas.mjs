// Procura sobra de papel ou moldura: faixa na borda da capa bem diferente do que vem logo depois dela.
// gerar.mjs usa para apertar o recorte; sozinho, lista as capas que ainda têm borda suspeita.
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const N = 320
/** Lados (0 cima, 1 direita, 2 baixo, 3 esquerda) com sobra, e a profundidade em fração do lado. */
export async function edges(image) {
  const px = await sharp(image).resize(N, N).removeAlpha().raw().toBuffer()
  const at = (side, d, t) => {
    const [x, y] = [[t, d], [N - 1 - d, t], [t, N - 1 - d], [d, t]][side]
    const i = (y * N + x) * 3
    return [px[i], px[i + 1], px[i + 2]]
  }
  return [0, 1, 2, 3].flatMap((side) => {
    // Cada linha paralela à borda: a cor média e o quanto ela varia.
    const rows = Array.from({ length: 36 }, (_, d) => {
      const all = Array.from({ length: N }, (_, t) => at(side, d, t))
      const mean = [0, 1, 2].map((c) => all.reduce((n, p) => n + p[c], 0) / N)
      return { mean, noise: Math.sqrt(all.reduce((n, p) => n + mean.reduce((m, v, c) => m + (p[c] - v) ** 2, 0), 0) / N) }
    })
    let step = 0
    let deep = 0
    for (let d = 0; d < 34; d++) {
      const jump = Math.hypot(...rows[d + 1].mean.map((v, c) => v - rows[d].mean[c])) + (d ? Math.hypot(...rows[d].mean.map((v, c) => v - rows[d - 1].mean[c])) : 0)
      if (jump > step) [step, deep] = [jump, d + 1]
    }
    const flat = rows.slice(0, deep).reduce((n, r) => n + r.noise, 0) / deep
    const score = step / (8 + flat)
    return step > 22 && score > 0.9 ? [{ side, depth: deep / N, step, score }] : []
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../../public/arte/', import.meta.url))
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.webp')))
    for (const e of await edges(dir + f)) console.log(f.slice(0, -5), ['cima', 'direita', 'baixo', 'esquerda'][e.side], `${(e.depth * 100).toFixed(1)}%`, e.score.toFixed(1))
}
