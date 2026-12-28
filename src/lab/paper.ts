/** O papel do registrador: a pena desenha à direita e o papel corre para a esquerda. */
export interface Ink {
  ink: string
  soft: string
  ok: string
  line: string
  faint: string
  accent: string
  deep: string
}

export interface View {
  g: CanvasRenderingContext2D
  w: number
  h: number
  c: Ink
  /** Onde cada instante cai no papel. */
  x: (at: number) => number
  from: number
  to: number
}

const NAMES: Record<keyof Ink, string> = { ink: '--ink', soft: '--ink-2', ok: '--ok', line: '--fill-2', faint: '--fill', accent: '--accent', deep: '--deep' }

const still = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)')

export class Paper {
  private inks: Ink | null = null
  private age = 0

  /** Prepara a folha do tamanho certo e limpa. `span` é quanto tempo cabe nela; `pen`, onde a pena fica, de 0 a 1. */
  open(canvas: HTMLCanvasElement | null, now: number, span: number, pen: number, room = 0): View | null {
    if (!canvas) return null
    const { clientWidth: w, clientHeight: h } = canvas
    if (w < 40 || h < 40) return null
    const scale = Math.min(3, devicePixelRatio || 1)
    const [pw, ph] = [Math.round(w * scale), Math.round(h * scale)]
    const g = canvas.getContext('2d')!
    if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph]
    // As cores mudam com a sala; reler a cada quadro custaria um cálculo de estilo.
    if (!this.inks || ++this.age > 90) {
      const css = getComputedStyle(canvas)
      this.inks = Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [k, css.getPropertyValue(v).trim()])) as unknown as Ink
      this.age = 0
    }
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.clearRect(0, 0, w, h)
    g.globalAlpha = 1
    g.lineJoin = g.lineCap = 'round'
    const wide = w - room
    // Com "reduzir movimento", o papel fica parado e quem anda é a pena; no fim da folha, começa outra.
    const from = still?.matches ? Math.floor(now / span) * span : now - span * pen
    return { g, w, h, c: this.inks, x: (at) => ((at - from) / span) * wide, from, to: from + span }
  }
}

export const DISPLAY = "'Mona Sans Variable', system-ui, sans-serif"

export function write({ g }: View, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
  g.font = `600 expanded ${size.toFixed(1)}px ${DISPLAY}`
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillStyle = color
  g.fillText(text, x, y)
}

/** A borda graduada do papel: uma marca por décimo de segundo, comprida no segundo inteiro. */
export function edge({ g, h, c, x, from, to, w }: View) {
  g.fillStyle = c.line
  for (let i = Math.ceil(from * 10); i <= to * 10; i++) {
    const at = x(i / 10)
    if (at > w) break
    g.fillRect(Math.round(at), h - (i % 10 ? 5 : 11), 1.5, i % 10 ? 5 : 11)
  }
}

/** O ponteiro do afinador, deitado: a ponta encosta no papel. */
export function pen({ g, w }: View, tip: number, y: number, color: string, alpha: number) {
  if (alpha <= 0.01) return
  const back = w + 6
  const thick = Math.max(5, Math.min(9, (back - tip) * 0.055))
  g.globalAlpha = alpha
  g.fillStyle = color
  g.beginPath()
  g.moveTo(tip + 3, y - 1.6)
  g.quadraticCurveTo(tip, y, tip + 3, y + 1.6)
  g.lineTo(back, y + thick)
  g.lineTo(back, y - thick)
  g.closePath()
  g.fill()
  g.globalAlpha = 1
}
