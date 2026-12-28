import type { Played } from './events.ts'
import type { Hit } from './loop.ts'

export interface Lane {
  from: number
  to: number
  name: string
  /** Alturas do acorde que o instrumento tem. */
  midis: number[]
}

export interface Scene {
  /** Tempo de agora, em semínimas. */
  at: number
  beatsPerBar: number
  lanes: Lane[]
  notes: Played[]
  sounding: Played | null
  hits: Hit[]
  /** Hora do contexto de áudio, para as cordas. */
  now: number
  /** Com fone, a nota que pousa no acorde acende o caminho. */
  judge: boolean
  still: boolean
}

/** O agora fica depois do meio: dá para ver a frase que acabou de sair e o acorde que vem. */
const NOW = 0.6
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Papel que corre: a linha é da pessoa, as faixas são as notas do acorde, e as cordas embaixo são a banda. */
export class Trail {
  private low = 60
  private high = 84
  private set = false

  draw(canvas: HTMLCanvasElement, s: Scene, home: number) {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    const scale = devicePixelRatio || 1
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
    }
    const g = canvas.getContext('2d')!
    const css = getComputedStyle(canvas)
    const [ink, ink2, accent, up] = ['--ink', '--ink-2', '--accent', '--wall-top'].map((v) => css.getPropertyValue(v).trim())
    g.setTransform(scale, 0, 0, scale, 0, 0)
    g.clearRect(0, 0, w, h)

    const heard = [...s.notes.slice(-12), ...(s.sounding ? [s.sounding] : [])]
    const want = [Math.min(home - 5, ...heard.map((n) => n.midi - 3)), Math.max(home + 12, ...heard.map((n) => n.midi + 3))]
    const ease = this.set ? 0.06 : 1
    this.set = true
    this.low = mix(this.low, want[0]!, ease)
    this.high = mix(this.high, want[1]!, ease)

    const head = Math.max(20, Math.min(34, h * 0.14))
    const strings = Math.max(26, Math.min(58, h * 0.17))
    const floor = h - strings - 8
    const row = (floor - head - 10) / (this.high - this.low)
    const y = (midi: number) => floor - (midi - this.low) * row
    const span = Math.max(8, Math.min(12, w / 70))
    const x = (beat: number) => w * NOW + ((beat - s.at) / span) * w
    const thick = Math.max(5, Math.min(13, row * 1.5))

    g.textBaseline = 'middle'
    g.font = `600 ${Math.round(head * 0.72)}px "Mona Sans Variable", sans-serif`
    for (const lane of s.lanes) {
      const [a, b] = [x(lane.from), x(lane.to)]
      if (b < 0 || a > w) continue
      const current = s.at >= lane.from && s.at < lane.to
      const past = s.at >= lane.to
      g.fillStyle = current ? ink! : ink2!
      g.globalAlpha = past ? 0.4 : 1
      g.fillText(lane.name, Math.max(a + 8, 2), head * 0.5)
      g.globalAlpha = 1
      g.fillStyle = up!
      g.fillRect(a, head, 1.5, floor - head)
      for (const m of lane.midis) {
        if (m < this.low - 0.5 || m > this.high + 0.5) continue
        const on = s.judge && current && s.sounding?.midi === m
        g.globalAlpha = on ? 1 : past ? 0.08 : current ? 0.3 : 0.15
        g.fillStyle = on ? accent! : ink!
        g.beginPath()
        g.roundRect(a + 5, y(m) - thick / 2, Math.max(2, b - a - 8), thick, thick / 2)
        g.fill()
      }
      g.globalAlpha = 1
    }

    // A linha de quem toca: nota perto de nota se liga, e o desenho da frase aparece.
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = g.fillStyle = ink!
    let last: Played | null = null
    for (const n of [...s.notes, ...(s.sounding ? [s.sounding] : [])]) {
      const [a, b] = [x(n.from), x(Math.max(n.to, n.from + 0.08))]
      if (b < 0) { last = n; continue }
      const old = Math.max(0.35, 1 - Math.max(0, s.at - n.to) / (span * 0.8))
      g.globalAlpha = old
      if (last && n.from - last.to < 0.3) {
        g.lineWidth = 2.5
        g.beginPath()
        g.moveTo(x(last.to), y(last.midi))
        g.bezierCurveTo(mix(x(last.to), a, 0.6), y(last.midi), mix(x(last.to), a, 0.4), y(n.midi), a, y(n.midi))
        g.stroke()
      }
      g.lineWidth = thick * 0.9
      g.beginPath()
      g.moveTo(a, y(n.midi))
      g.lineTo(b, y(n.midi))
      g.stroke()
      last = n
    }
    g.globalAlpha = 1
    g.fillStyle = ink2!
    g.fillRect(x(s.at) - 1, head, 2, floor - head)
    if (s.sounding) {
      g.fillStyle = ink!
      g.beginPath()
      g.arc(x(s.at), y(s.sounding.midi), thick * 1.25, 0, 7)
      g.fill()
    }
    this.strings(g, s, w, h, strings, accent!, ink2!)
  }

  /** Uma corda grossa para o baixo e três finas para o violão. Só vibra quem tocou agora. */
  private strings(g: CanvasRenderingContext2D, s: Scene, w: number, h: number, tall: number, accent: string, dim: string) {
    const force = (who: Hit['who']) => {
      const hit = s.hits.findLast((x) => x.who === who && x.when <= s.now)
      return hit ? Math.exp(-(s.now - hit.when) * (who === 'baixo' ? 2.6 : 4)) * hit.gain : 0
    }
    const string = (y: number, thick: number, power: number, waves: number, rate: number) => {
      g.strokeStyle = power > 0.08 ? accent : dim
      g.globalAlpha = 0.35 + Math.min(0.65, power * 1.1)
      g.lineWidth = thick
      g.beginPath()
      const swing = s.still ? 0 : power * tall * 0.2 * Math.cos(s.now * rate)
      for (let i = 0; i <= 48; i++) {
        const t = i / 48
        const at = y + Math.sin(Math.PI * t) * Math.sin(Math.PI * t * waves) * swing
        if (i) g.lineTo(t * w, at)
        else g.moveTo(t * w, at)
      }
      g.stroke()
      g.globalAlpha = 1
    }
    const guitar = force('violao')
    for (let k = 0; k < 3; k++) string(h - tall + 4 + k * tall * 0.19, 1.3 + k * 0.35, guitar * (1 - k * 0.12), 5 + k, 58 + k * 9)
    string(h - tall * 0.15 - 2, 4, force('baixo'), 3, 34)
  }
}
