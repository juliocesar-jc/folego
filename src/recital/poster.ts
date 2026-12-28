import type { Artwork } from '../library/artwork.ts'

export interface Night {
  title: string
  author: string
  /** "Gaita em Dó (C)". */
  instrument: string
  /** Quem tocou, se a pessoa quiser assinar. */
  name: string
  at: number
  score: number
}

/** A proporção de um cartaz impresso, de A4 a A2. */
export const [W, H] = [1080, 1528]
const EDGE = 84

const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image()
  i.onload = () => ok(i)
  i.onerror = no
  i.src = src
})

/** Quebra o texto e diminui a letra até caber em poucas linhas. */
export function fitLines(measure: (text: string, size: number) => number, text: string, width: number, from: number, most = 2): { size: number; lines: string[] } {
  for (let size = from; ; size -= 4) {
    const lines: string[] = []
    for (const word of text.split(' ')) {
      const longer = lines.length ? `${lines.at(-1)} ${word}` : word
      if (lines.length && measure(longer, size) <= width) lines[lines.length - 1] = longer
      else lines.push(word)
    }
    if ((lines.length <= most && lines.every((l) => measure(l, size) <= width)) || size <= 40) {
      const cut = lines.length > most
      return { size, lines: lines.slice(0, most).map((l, i) => (cut && i === most - 1 ? `${l}…` : l)) }
    }
  }
}

/** O cartaz da noite, desenhado no aparelho: a obra da capa, a música, o instrumento e a data. */
export async function drawPoster(canvas: HTMLCanvasElement, night: Night, art: Artwork): Promise<void> {
  const g = canvas.getContext('2d')!
  canvas.width = W
  canvas.height = H
  const face = (size: number, weight = 600, wide = true) => `${weight} ${wide ? 'expanded ' : ''}${size}px 'Mona Sans Variable', system-ui, sans-serif`
  // Sem isto, o primeiro cartaz sairia com a letra do sistema.
  await Promise.all([document.fonts.load(face(80), 'Fôlego'), document.fonts.load(face(30, 430, false), 'Fôlego')]).catch(() => undefined)
  const work = await image(`/arte/${art.id}.webp`).catch(() => null)

  g.fillStyle = art.ground
  g.fillRect(0, 0, W, H)
  const side = W - EDGE * 2
  // A obra inteira, de ponta a ponta: ela já é quadrada, então nada da pintura fica de fora.
  g.imageSmoothingQuality = 'high'
  if (work) g.drawImage(work, 0, 0, W, W)

  g.fillStyle = '#fff'
  g.textBaseline = 'alphabetic'
  const wide = (t: string, s: number) => {
    g.font = face(s)
    return g.measureText(t).width
  }
  // Título de uma linha pode ser maior; o de duas divide a mesma faixa com o autor.
  const one = fitLines(wide, night.title, side, 88)
  const { size, lines } = one.lines.length > 1 ? fitLines(wide, night.title, side, 72) : one
  g.font = face(size)
  g.letterSpacing = `${-size * 0.025}px`
  let y = W + 48 + size * 0.82
  for (const line of lines) {
    g.fillText(line, EDGE - size * 0.04, y)
    y += size * 1.02
  }
  g.letterSpacing = '0px'
  g.globalAlpha = 0.84
  g.font = face(32, 480, false)
  y += 40 - size * 0.72
  g.fillText(night.author, EDGE, y, side)
  g.globalAlpha = 1

  // Rodapé: quem, com o quê e quando.
  const base = H - 66
  g.fillStyle = art.spot
  g.fillRect(EDGE, base - 112, side, 5)
  g.fillStyle = '#fff'
  g.font = face(34)
  const date = new Date(night.at).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
  g.fillText(night.name.trim() || night.instrument, EDGE, base - 48, side * 0.62)
  g.font = face(28, 460, false)
  g.globalAlpha = 0.84
  g.fillText(night.name.trim() ? `${night.instrument}, ${date}` : date, EDGE, base - 4, side * 0.66)
  g.globalAlpha = 1
  g.textAlign = 'right'
  g.font = face(34)
  g.fillText('Fôlego', W - EDGE, base - 48)
  g.font = face(28, 460, false)
  g.globalAlpha = 0.84
  g.fillText('Recital', W - EDGE, base - 4)
  g.globalAlpha = 1
  g.textAlign = 'left'
}

export const posterFile = (canvas: HTMLCanvasElement, title: string) => new Promise<File>((ok, no) => canvas.toBlob(
  (b) => (b ? ok(new File([b], `recital-${title.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').toLowerCase()}.png`, { type: 'image/png' })) : no(new Error('sem imagem'))), 'image/png',
))
