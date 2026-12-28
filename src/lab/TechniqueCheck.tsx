import { useEffect, useRef } from 'react'
import type { Microphone } from '../audio/microphone.ts'
import type { Instrument } from '../music/instrument.ts'
import { tab } from '../music/harmonica.ts'
import { AttackStage } from './AttackStage.tsx'
import { sayAttacks, verdictOf, type Articulation } from './attacks.ts'
import { BendStage } from './BendStage.tsx'
import { goalOf, sayBend, type BendTry } from './bend.ts'
import { VibratoStage } from './VibratoStage.tsx'
import { EVEN, sayWaves, type Waves } from './vibrato.ts'
import './lab.css'

export type Technique = 'bend' | 'vibrato' | 'articulacao'

/** `ok` diz se a técnica saiu; `say` é a frase para repetir na lição; o resto são as medidas. */
export type TechniqueResult = { ok: boolean; say: string } & (
  | { kind: 'bend'; target: string; bend: BendTry }
  | { kind: 'vibrato'; waves: Waves | null }
  | { kind: 'articulacao'; notes: Articulation | null }
)

interface Props {
  kind: Technique
  mic: Microphone
  inst: Instrument
  /** Chamado uma vez, na primeira tentativa que deu certo. */
  onDone: (result: TechniqueResult) => void
  /** Qual bend, na tablatura. Sem isto, o do furo 4, que é o primeiro da trilha. */
  target?: string
}

/** Uma medida do laboratório dentro de outra tela. Ocupa a altura do lugar onde for posta. */
export function TechniqueCheck({ kind, mic, inst, onDone, target }: Props) {
  const over = useRef(false)
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  // Quem saiu da lição no meio da comemoração não quer o resultado depois.
  useEffect(() => () => clearTimeout(wait.current), [])
  const end = (r: TechniqueResult) => {
    if (over.current) return
    over.current = true
    onDone(r)
  }
  const tried = (r: TechniqueResult) => {
    if (over.current) return
    // Um instante para ler a frase e ver o traço que deu certo.
    if (r.ok) wait.current ??= setTimeout(() => end(r), 1800)
  }
  if (kind === 'bend' && inst.id !== 'gaita') return null
  return (
    <div className="lab-check">
      {kind === 'bend' && inst.id === 'gaita' && <BendStage mic={mic} harp={inst.harp} only={target ?? "-4'"}
        onTry={(t, spot) => tried({ kind, target: tab(spot), bend: t, ok: t.verdict === 'chegou', say: sayBend(t, goalOf(inst.harp, spot)).what })} />}
      {kind === 'vibrato' && <VibratoStage mic={mic} inst={inst}
        onTry={(w) => tried({ kind, waves: w, ok: !!w && w.even >= EVEN, say: sayWaves(w, inst.id, 3).what })} />}
      {kind === 'articulacao' && <AttackStage mic={mic} inst={inst}
        onTry={(a) => tried({ kind, notes: a, ok: !!a && verdictOf(a) === 'iguais', say: sayAttacks(a, inst.id).what })} />}
    </div>
  )
}
