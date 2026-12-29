import { useEffect, useRef, useState } from 'react'
import { cue } from '../audio/cues.ts'
import { gateFor, rms } from '../audio/listener.ts'
import type { Microphone } from '../audio/microphone.ts'
import type { Instrument, InstrumentId } from '../music/instrument.ts'

export interface Choice {
  label: string
  act: () => void
}

interface Props {
  options: Choice[]
  /** Sem microfone, só os botões. */
  mic: Microphone | null
  inst: Instrument
  /** Escolhe a primeira opção sozinho depois deste tempo. */
  auto?: number
}

/** Notas que escolhem cada opção: fáceis de tirar em cada instrumento. */
const CUES: Record<InstrumentId, { name: string; matches: (midi: number, inst: Instrument) => boolean }[]> = {
  gaita: [4, 5, 6, 7].map((hole) => ({
    name: String(hole),
    matches: (midi, inst) => inst.id === 'gaita' && inst.harp.notes.some((n) => n.hole === hole && n.dir === 'blow' && n.midi === midi),
  })),
  flauta: ([['Si', 83], ['Lá', 81], ['Sol', 79], ['Dó', 84]] as const).map(([name, want]) => ({ name, matches: (midi) => midi === want })),
  escaleta: ([['Dó', 0], ['Ré', 2], ['Mi', 4], ['Fá', 5]] as const).map(([name, want]) => ({ name, matches: (midi) => midi % 12 === want })),
}
const QUIET_MS = 500

/** Enquanto o app faz um som o microfone fica surdo, e surdo parece silêncio. O som cru diz se a pessoa parou mesmo. */
function reallyQuiet(mic: Microphone): boolean {
  const raw = mic.snapshot()
  return rms(raw.subarray(-Math.round(mic.sampleRate * QUIET_MS / 1000))) < gateFor(mic.noise)
}

/** Botões grandes que também respondem ao instrumento: tocar a nota indicada escolhe. */
export function Choices({ options, mic, inst, auto }: Props) {
  const [left, setLeft] = useState(auto ?? null)
  const cues = CUES[inst.id]
  const latest = useRef(options)
  latest.current = options

  useEffect(() => {
    if (!mic) return
    // A nota que terminou o exercício ainda pode estar soando, e o ouvinte começa
    // em silêncio até reconhecê-la: só vale depois de uma pausa de verdade.
    let armed = false
    let quietSince: number | null = null
    let used = false
    return mic.listen(inst, (r) => {
      const now = performance.now()
      if (r.heard.kind === 'silence') {
        quietSince ??= now
        if (!armed && now - quietSince >= QUIET_MS) {
          armed = reallyQuiet(mic)
          // Ainda soando: confere de novo daqui a pouco, não a cada quadro.
          if (!armed) quietSince = now - QUIET_MS + 100
        }
      } else {
        quietSince = null
        if (armed) setLeft(null)
      }
      const s = r.steady
      if (!armed || used || s?.kind !== 'note') return
      const at = latest.current.findIndex((_, i) => cues[i]?.matches(s.midi, inst))
      if (at < 0) return
      used = true
      // Confirma no ouvido: quem está com o instrumento na boca não olha o botão.
      void cue('certo')
      latest.current[at]!.act()
    })
  }, [mic, inst, cues])

  useEffect(() => {
    if (left === null) return
    if (left <= 0) return latest.current[0]!.act()
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  // Qualquer sinal de que a pessoa está olhando a tela segura a contagem.
  const waiting = left !== null
  useEffect(() => {
    if (!waiting) return
    const hold = () => setLeft(null)
    const signs = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const
    signs.forEach((s) => addEventListener(s, hold, { passive: true }))
    return () => signs.forEach((s) => removeEventListener(s, hold))
  }, [waiting])

  return (
    <div className="choices">
      {options.map((o, i) => (
        <button key={o.label} className={i === 0 ? 'primary' : 'quiet big'} onClick={o.act}>
          {mic && <span className={`blow-key ${inst.id}`} aria-hidden="true">{cues[i]?.name}</span>}
          {o.label}
        </button>
      ))}
      {mic && <p className="hint">Toque no botão ou {inst.id === 'gaita' ? 'sopre o furo indicado' : 'toque a nota indicada'} nele.{left !== null && <span className="auto"> “{options[0]!.label}” começa em {left} s. Toque na tela para esperar.</span>}</p>}
    </div>
  )
}
