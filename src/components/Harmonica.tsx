import type { Direction, Spot } from '../music/harmonica.ts'
import type { Outcome } from '../music/trial.ts'

interface Props {
  letter: string
  /** Furos soando agora. */
  lit?: Spot[]
  /** Furos que a pessoa deve tocar. */
  targets?: Spot[]
  marks?: { hole: number; dir: Direction; outcome: Outcome | null }[]
  label: string
}

const STEP = 84
const x = (hole: number) => 122 + (hole - 1) * STEP

function Air({ spot, shift, scale }: { spot: Spot; shift: number; scale: number }) {
  // Soprar entra na gaita (sobe); aspirar sai dela (desce).
  const up = spot.dir === 'blow'
  return (
    <g className={`air ${spot.dir}`} transform={`translate(${x(spot.hole) + shift} ${212 + 18 * (1 - scale)}) scale(${scale})`}>
      {spot.bend
        // A seta entorta e diz quanto a nota desce, para não parecer a nota solta.
        ? <>
          <path d={up ? 'M-22 38Q-20 10 9 10M-2 0 9 10-2 20' : 'M-22-2Q-20 26 9 26M-2 16 9 26-2 36'} />
          <text className="bend-depth" x="18" y={up ? 40 : 14}>{['', '½', '1', '1½'][spot.bend]}</text>
        </>
        : <path d={up ? 'M0 34V4M-13 16 0 3l13 13' : 'M0 2v30M-13 20 0 33l13-13'} />}
    </g>
  )
}

/** Onde fica cada seta quando o mesmo furo tem mais de uma: soprar, aspirar e, por fim, o bend. */
function place(spot: Spot, all: Spot[]): { shift: number; scale: number } {
  const same = all.filter((o) => o.hole === spot.hole).sort((a, b) => Number(a.dir === 'draw') - Number(b.dir === 'draw') || (a.bend ?? 0) - (b.bend ?? 0))
  if (same.length < 2) return { shift: 0, scale: 1 }
  const at = same.indexOf(spot)
  return same.length === 2 && !same.some((o) => o.bend) ? { shift: at ? 19 : -19, scale: 1 } : { shift: (at - (same.length - 1) / 2) * 27 - 3, scale: 0.6 }
}

export function Harmonica({ letter, lit = [], targets = [], marks, label }: Props) {
  const arrows = [...lit, ...targets.filter((t) => !lit.some((s) => s.hole === t.hole && s.dir === t.dir && (s.bend ?? 0) === (t.bend ?? 0)))]
  return (
    <svg className="harmonica" viewBox="0 0 1000 256" role="img" aria-label={label}>
      <defs>
        <linearGradient id="cover" x2="0" y2="1">
          <stop offset="0" stopColor="#5c6966" />
          <stop offset=".14" stopColor="#8d9995" />
          <stop offset=".34" stopColor="#dfe5e2" />
          <stop offset=".58" stopColor="#ffffff" />
          <stop offset=".86" stopColor="#dde3e0" />
          <stop offset="1" stopColor="#a4afab" />
        </linearGradient>
        <linearGradient id="under" x2="0" y2="1">
          <stop offset="0" stopColor="#7f8b87" />
          <stop offset=".5" stopColor="#c3ccc8" />
          <stop offset="1" stopColor="#4b5754" />
        </linearGradient>
        <linearGradient id="comb" x2="0" y2="1">
          <stop offset="0" stopColor="#2b3431" />
          <stop offset=".12" stopColor="#141a18" />
          <stop offset="1" stopColor="#0a0e0d" />
        </linearGradient>
        <linearGradient id="reed" x2="0" y2="1">
          <stop offset="0" stopColor="#ffdf8f" />
          <stop offset="1" stopColor="#b47a1c" />
        </linearGradient>
        <linearGradient id="slot" x2="0" y2="1">
          <stop offset="0" stopColor="#000" />
          <stop offset="1" stopColor="#1d2623" />
        </linearGradient>
      </defs>
      <path d="M74 170h852l-14 22q-8 13-24 13H112q-16 0-24-13z" fill="url(#under)" />
      <rect x="34" y="162" width="932" height="9" rx="3" fill="url(#reed)" />
      <rect x="26" y="80" width="948" height="84" rx="16" fill="url(#comb)" />
      <path d="M42 81.500h916" stroke="#fff" strokeOpacity=".22" strokeWidth="1.500" />
      <rect x="34" y="72" width="932" height="9" rx="3" fill="url(#reed)" />
      <path d="M44 72q22-2 34-24 16-36 44-41 30-3 378-3t378 3q28 5 44 41 12 22 34 24z" fill="url(#cover)" />
      <path d="M128 8.500q40-3 372-3t372 3" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
      {[58, 942].map((cx) => <circle key={cx} cx={cx} cy="66" r="5" fill="url(#reed)" />)}
      <text x="500" y="32" textAnchor="middle" className="harp-brand">Fôlego</text>
      <text x="878" y="32" textAnchor="middle" className="harp-brand">{letter}</text>

      {Array.from({ length: 10 }, (_, i) => i + 1).map((hole) => {
        const on = lit.find((s) => s.hole === hole)
        const wanted = targets.find((t) => t.hole === hole)
        const of = marks?.filter((m) => m.hole === hole) ?? []
        return (
          <g key={hole} className={`hole ${on ? `on ${on.dir}` : ''} ${wanted ? `wanted ${wanted.dir}` : ''}`}>
            <text x={x(hole)} y="62" textAnchor="middle" className="hole-number">{hole}</text>
            {wanted && <rect className="halo" x={x(hole) - 35} y="87" width="70" height="70" rx="13" />}
            <rect className="slot" x={x(hole) - 27} y="95" width="54" height="54" rx="7" />
            {of.map((m) => (
              <rect
                key={m.dir}
                className={`mark ${m.outcome ?? 'open'}`}
                x={x(hole) - 20}
                y={m.dir === 'blow' ? 101 : 124}
                width="40"
                height="17"
                rx="6"
              />
            ))}
          </g>
        )
      })}
      {arrows.map((s) => <Air key={`${s.dir}${s.hole}${s.bend ?? 0}`} spot={s} {...place(s, arrows)} />)}
    </svg>
  )
}
