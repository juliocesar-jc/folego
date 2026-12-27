import { describeFingering, fingering, type FluteSystem } from '../music/recorder.ts'
import type { Play } from '../music/instrument.ts'

interface Props {
  system: FluteSystem
  lit: Play[]
  target?: Play
  label: string
}

const HOLES = [330, 400, 470, 560, 630, 704, 786]

/** Flauta deitada, com o bico à esquerda. Furo cheio pede um dedo. */
export function RecorderView({ system, lit, target, label }: Props) {
  const shown = target ?? lit[0]
  const f = shown ? fingering(system, shown.midi) : null
  const right = target && lit.some((p) => p.midi === target.midi)
  const state = right ? 'right' : target ? 'wanted' : f ? 'on' : ''
  return (
    <svg className={`recorder ${state}`} viewBox="0 0 1000 256" role="img" aria-label={f && shown ? `${label} ${shown.label}: ${describeFingering(f)}.` : label}>
      <defs>
        <linearGradient id="flute" x2="0" y2="1">
          <stop offset="0" stopColor="#c9bb9d" /><stop offset=".12" stopColor="#efe4cc" /><stop offset=".34" stopColor="#fffdf5" />
          <stop offset=".62" stopColor="#efe3c9" /><stop offset="1" stopColor="#9b8763" />
        </linearGradient>
        <linearGradient id="flute-dark" x2="0" y2="1">
          <stop offset="0" stopColor="#4a2413" /><stop offset=".3" stopColor="#b06b48" /><stop offset=".48" stopColor="#7d4226" /><stop offset="1" stopColor="#2f150a" />
        </linearGradient>
      </defs>
      <path d="M28 100q-2-12 14-15l118-23v124L42 146q-14-3-14-18z" fill="url(#flute-dark)" />
      <path d="M160 64q58-4 108 2v116q-50 6-108 2z" fill="url(#flute)" />
      <path d="M196 92h40l8 24h-46z" fill="#2a1409" />
      <path d="M244 116l14 6-14 6h-46v-12z" fill="#d8c9a9" />
      <path d="M264 60q18-7 36 0v128q-18 7-36 0z" fill="url(#flute-dark)" />
      <path d="M300 70q224 0 448 6v96q-224 6-448 6z" fill="url(#flute)" />
      <path d="M746 68q12-6 24 0v112q-12 6-24 0z" fill="url(#flute-dark)" />
      <path d="M770 78q74 4 116 0 40-4 68-22 12-2 12 14v108q0 16-12 14-28-18-68-22-42-4-116 0z" fill="url(#flute)" />
      {HOLES.map((cx, i) => {
        const value = f?.[i + 1] ?? 0
        const double = i >= 5
        return (
          <g key={cx} className={`fhole ${value ? 'closed' : ''}`}>
            {double ? (
              <>
                <circle className="rim" cx={cx - 11} cy="124" r="13" />
                <circle className="rim" cx={cx + 13} cy="124" r="10" />
                {value > 0 && <circle className="finger" cx={cx - 11} cy="124" r="13" />}
                {value === 1 && <circle className="finger" cx={cx + 13} cy="124" r="10" />}
              </>
            ) : (
              <>
                <circle className="rim" cx={cx} cy="124" r="20" />
                {value > 0 && <circle className="finger" cx={cx} cy="124" r="20" />}
              </>
            )}
            <text x={cx} y="54" textAnchor="middle">{i + 1}</text>
          </g>
        )
      })}
      <g className={`fhole thumb ${f?.[0] ? 'closed' : ''}`}>
        <circle className="rim" cx="330" cy="216" r="20" />
        {f?.[0] === 1 && <circle className="finger" cx="330" cy="216" r="20" />}
        {f?.[0] === 0.5 && <path className="finger" d="M310 216a20 20 0 0 0 40 0z" />}
        <text x="362" y="224">polegar, atrás{f?.[0] === 0.5 ? ' (só uma fresta)' : ''}</text>
      </g>
      {shown && <text className="shown" x="964" y="238" textAnchor="end">{shown.label} ({shown.sub})</text>}
    </svg>
  )
}
